import { inMemoryKVAdapter } from 'payload'
import { describe, expect, it } from 'vitest'

import { changedTenantIds, firstUserIsSuperAdmin } from '@/collections/Users'
import { hiddenBelow } from '@/access/roles'
import { validateTenantSlug } from '@/collections/Tenants'
import { customerEmail, escapeHtml } from '@/email/reservationEmail'
import { validatePhone, validateTime } from '@/fields/validators'
import { jsonLd } from '@/lib/jsonLd'
import { allow } from '@/lib/rateLimit'

process.env.PAYLOAD_SECRET ||= 'unit-test-secret'
const { cancelToken, claimToken, verifyCancelToken, verifyClaimToken } = await import('@/reservations/token')

describe('cancel token', () => {
  it('round-trips and rejects tampering', () => {
    const token = cancelToken(42)
    expect(verifyCancelToken(token)).toBe(42)
    const [, sig] = token.split('.')
    expect(verifyCancelToken(`43.${sig}`)).toBeNull()
    // Always a different character: the last one alone was already 'A' one time in 16.
    const tampered = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1)
    expect(verifyCancelToken(`42.${tampered}`)).toBeNull()
    expect(verifyCancelToken('42')).toBeNull()
    expect(verifyCancelToken(undefined)).toBeNull()
  })
  it('keeps purposes apart: a cancel link cannot claim a waitlist offer', () => {
    expect(verifyClaimToken(claimToken(7))).toBe(7)
    expect(verifyClaimToken(cancelToken(7))).toBeNull()
    expect(verifyCancelToken(claimToken(7))).toBeNull()
  })
})

describe('changedTenantIds (privilege-escalation guard)', () => {
  const row = (tenant: number, role: 'owner' | 'editor' | 'staff') => ({ tenant, role })
  it('reports added, removed and re-roled memberships only', () => {
    expect(changedTenantIds([row(1, 'owner')], [row(1, 'owner')])).toEqual([])
    expect(changedTenantIds([row(1, 'owner')], [row(1, 'owner'), row(2, 'staff')])).toEqual([2])
    expect(changedTenantIds([row(1, 'owner'), row(2, 'staff')], [row(1, 'owner')])).toEqual([2])
    expect(changedTenantIds([row(1, 'staff')], [row(1, 'owner')])).toEqual([1, 1])
  })
  it('treats populated and raw tenant ids the same', () => {
    expect(changedTenantIds([{ tenant: { id: 1 } as never, role: 'owner' }], [row(1, 'owner')])).toEqual([])
  })
})

describe('validators', () => {
  it('re-implements required, since a custom validate replaces the default one', () => {
    expect(validateTime('', { required: true })).not.toBe(true)
    expect(validateTime('', { required: false })).toBe(true)
    expect(validateTime('24:00')).not.toBe(true)
    expect(validateTime('19:30')).toBe(true)
    expect(validatePhone('+33 1 23 45 67 89')).toBe(true)
    expect(validatePhone('<script>')).not.toBe(true)
  })
  it('keeps restaurant slugs from shadowing app routes', () => {
    expect(validateTenantSlug('le-bistrot')).toBe(true)
    expect(validateTenantSlug('admin')).not.toBe(true)
    expect(validateTenantSlug('Le Bistrot')).not.toBe(true)
    expect(validateTenantSlug('-bad')).not.toBe(true)
  })
})

describe('output escaping', () => {
  it('escapes guest input in emails', () => {
    const { html } = customerEmail('confirmed', { name: '<img src=x onerror=alert(1)>', day: '2026-11-20', time: '19:30', partySize: 2, locale: 'fr' }, 'Bistrot', 'https://x.test/?a=1&b=2')
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img')
    expect(html).toContain('a=1&amp;b=2')
    expect(escapeHtml(`"'&`)).toBe('&quot;&#39;&amp;')
  })
  it('cannot close the JSON-LD script tag', () => {
    expect(jsonLd({ name: '</script><script>alert(1)</script>' })).not.toContain('</script>')
  })
})

describe('rate limit', () => {
  it('allows max calls per window, then blocks until it slides', async () => {
    const kv = inMemoryKVAdapter().init({} as never)
    const key = `t-${Math.random()}`
    for (let i = 0; i < 3; i++) expect(await allow(kv, key, 3, 1000, 0)).toBe(true)
    expect(await allow(kv, key, 3, 1000, 500)).toBe(false)
    expect(await allow(kv, key, 3, 1000, 1001)).toBe(true)
    expect(await kv.keys()).toEqual([`rl:${key}`])
  })
})

describe('first account bootstrap', () => {
  const run = (totalDocs: number, operation: 'create' | 'update' = 'create') => {
    const updates: unknown[] = []
    const req = {
      payload: {
        count: async () => ({ totalDocs }),
        update: async (args: { data: unknown }) => (updates.push(args.data), { id: 1, isSuperAdmin: true }),
      },
    }
    return firstUserIsSuperAdmin({ doc: { id: 1, isSuperAdmin: false }, operation, req } as never).then(() => updates)
  }
  it('promotes only the very first account', async () => {
    expect(await run(1)).toEqual([{ isSuperAdmin: true }])
    expect(await run(2)).toEqual([])
    expect(await run(1, 'update')).toEqual([])
  })
})

describe('admin sidebar per role', () => {
  const user = (role?: 'owner' | 'editor' | 'staff', isSuperAdmin = false) => ({
    user: { id: 1, isSuperAdmin, tenants: role ? [{ tenant: 1, role }] : [] },
  })
  it('shows each collection only to the roles that work with it', () => {
    const visible = (min: Parameters<typeof hiddenBelow>[0], u: ReturnType<typeof user>) => !hiddenBelow(min)(u)
    expect(visible('staff', user('staff'))).toBe(true) // reservations
    expect(visible('editor', user('staff'))).toBe(false) // dishes, menus, media…
    expect(visible('editor', user('editor'))).toBe(true)
    expect(visible('owner', user('editor'))).toBe(false) // settings, team
    expect(visible('owner', user('owner'))).toBe(true)
    expect(visible('super-admin', user('owner'))).toBe(false) // restaurants
    expect(visible('super-admin', user(undefined, true))).toBe(true)
    expect(visible('staff', user())).toBe(false) // account without any restaurant
  })
})
