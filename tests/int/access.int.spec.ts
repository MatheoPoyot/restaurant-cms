import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Tenant, User } from '@/payload-types'

import { ensureFirstAccount } from './bootstrap'

// Every call below goes through the Local API with `overrideAccess: false` and a user,
// which runs exactly the same access functions and hooks as a REST request from that user.
let payload: Payload
const DEFAULT_RULES = { mode: 'manual', slotMinutes: '30', maxPartySize: 8, minNoticeHours: 2, maxDaysAhead: 60 } as const
const run = Math.random().toString(36).slice(2, 8)
const password = 'test-password-123'
let A: Tenant
let B: Tenant
let suspended: Tenant
const users: Record<string, User> = {}

/** What Payload puts on req.user after login. */
const as = (u: User) => ({ ...u, collection: 'users' as const })

async function makeUser(key: string, tenants: { tenant: number; role: 'owner' | 'editor' | 'staff' }[]) {
  users[key] = await payload.create({ collection: 'users', data: { email: `${key}-${run}@test.local`, password, tenants } })
}

beforeAll(async () => {
  payload = await getPayload({ config })
  await ensureFirstAccount(payload, 'access')
  A = await payload.create({ collection: 'tenants', data: { name: `A ${run}`, slug: `a-${run}`, status: 'active' } })
  B = await payload.create({ collection: 'tenants', data: { name: `B ${run}`, slug: `b-${run}`, status: 'active' } })
  suspended = await payload.create({ collection: 'tenants', data: { name: `S ${run}`, slug: `s-${run}`, status: 'suspended' } })
  await makeUser('ownerA', [{ tenant: A.id, role: 'owner' }])
  await makeUser('editorA', [{ tenant: A.id, role: 'editor' }])
  await makeUser('staffA', [{ tenant: A.id, role: 'staff' }])
  await makeUser('ownerB', [{ tenant: B.id, role: 'owner' }])
  await makeUser('editorAstaffB', [
    { tenant: A.id, role: 'editor' },
    { tenant: B.id, role: 'staff' },
  ])
  for (const t of [A, B, suspended]) {
    await payload.create({ collection: 'dishes', data: { tenant: t.id, name: `dish ${t.slug}`, prices: [{ amount: 10 }] } })
    await payload.create({
      collection: 'restaurant-settings',
      data: { tenant: t.id, timezone: 'Europe/Paris', enabledLocales: ['fr'], defaultLocale: 'fr', theme: 'printed', reservations: DEFAULT_RULES },
    })
  }
  await payload.create({
    collection: 'reservations',
    data: { tenant: B.id, day: '2030-01-10', time: '20:00', partySize: 2, name: 'Guest B', email: 'b@example.test', status: 'confirmed' },
    context: { skipEmails: true },
  })
})

afterAll(async () => {
  for (const t of [A, B, suspended]) await payload.delete({ collection: 'tenants', id: t.id })
  await payload.delete({ collection: 'users', where: { email: { like: `-${run}@test.local` } } })
})

const dishOf = async (t: Tenant) =>
  (await payload.find({ collection: 'dishes', where: { tenant: { equals: t.id } }, limit: 1 })).docs[0]

describe('restaurant isolation', () => {
  it('an editor only sees the dishes of their restaurant', async () => {
    const { docs } = await payload.find({ collection: 'dishes', user: as(users.editorA), overrideAccess: false, limit: 100 })
    expect(docs.length).toBeGreaterThan(0)
    expect(docs.every((d) => (typeof d.tenant === 'object' ? d.tenant?.id : d.tenant) === A.id)).toBe(true)
  })

  it('an editor cannot modify another restaurant’s dish', async () => {
    const dishB = await dishOf(B)
    await expect(
      payload.update({ collection: 'dishes', id: dishB.id, data: { name: 'hacked' }, user: as(users.editorA), overrideAccess: false }),
    ).rejects.toThrow()
  })

  it('staff never see another restaurant’s reservations', async () => {
    const { docs } = await payload.find({ collection: 'reservations', user: as(users.staffA), overrideAccess: false })
    expect(docs).toHaveLength(0)
  })
})

describe('roles inside a restaurant', () => {
  it('staff cannot create dishes, editors can', async () => {
    const data = { tenant: A.id, name: 'new', prices: [{ amount: 5 }] }
    await expect(payload.create({ collection: 'dishes', data, user: as(users.staffA), overrideAccess: false })).rejects.toThrow()
    const ok = await payload.create({ collection: 'dishes', data, user: as(users.editorA), overrideAccess: false })
    expect(ok.id).toBeDefined()
  })

  it('a role in one restaurant does not carry over to another one', async () => {
    // editor in A, only staff in B: the plugin accepts B (member), our hook rejects the role.
    await expect(
      payload.create({
        collection: 'dishes',
        data: { tenant: B.id, name: 'x', prices: [{ amount: 1 }] },
        user: as(users.editorAstaffB),
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('only owners edit the restaurant settings, and only they read the calendar token', async () => {
    const settings = (await payload.find({ collection: 'restaurant-settings', where: { tenant: { equals: A.id } } })).docs[0]
    await expect(
      payload.update({ collection: 'restaurant-settings', id: settings.id, data: { tagline: 'x' }, user: as(users.editorA), overrideAccess: false }),
    ).rejects.toThrow()
    const asEditor = await payload.findByID({ collection: 'restaurant-settings', id: settings.id, user: as(users.editorA), overrideAccess: false })
    expect(asEditor.reservations?.icalToken).toBeUndefined()
    const asOwner = await payload.findByID({ collection: 'restaurant-settings', id: settings.id, user: as(users.ownerA), overrideAccess: false })
    expect(asOwner.reservations?.icalToken).toMatch(/^[\w-]{32}$/)
  })
})

describe('privilege escalation', () => {
  it('an owner cannot attach themselves to another restaurant', async () => {
    await expect(
      payload.update({
        collection: 'users',
        id: users.ownerA.id,
        data: { tenants: [{ tenant: A.id, role: 'owner' }, { tenant: B.id, role: 'owner' }] },
        user: as(users.ownerA),
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('a non-owner cannot change their own memberships', async () => {
    const updated = await payload
      .update({
        collection: 'users',
        id: users.staffA.id,
        data: { tenants: [{ tenant: A.id, role: 'owner' }] },
        user: as(users.staffA),
        overrideAccess: false,
      })
      .catch(() => null)
    const fresh = await payload.findByID({ collection: 'users', id: users.staffA.id })
    expect(updated === null || fresh.tenants?.[0]?.role === 'staff').toBe(true)
    expect(fresh.tenants?.[0]?.role).toBe('staff')
  })

  it('an owner cannot create an account in another restaurant', async () => {
    await expect(
      payload.create({
        collection: 'users',
        data: { email: `intruder-${run}@test.local`, password, tenants: [{ tenant: B.id, role: 'owner' }] },
        user: as(users.ownerA),
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('an owner cannot grant super-admin', async () => {
    const created = await payload.create({
      collection: 'users',
      data: { email: `new-${run}@test.local`, password, isSuperAdmin: true, tenants: [{ tenant: A.id, role: 'staff' }] },
      user: as(users.ownerA),
      overrideAccess: false,
    })
    expect((await payload.findByID({ collection: 'users', id: created.id })).isSuperAdmin).toBe(false)
  })

  it('an owner cannot take over an account shared with another restaurant', async () => {
    await expect(
      payload.update({
        collection: 'users',
        id: users.editorAstaffB.id,
        data: { password: 'taken-over-123' },
        user: as(users.ownerA),
        overrideAccess: false,
      }),
    ).rejects.toThrow()
    await expect(
      payload.delete({ collection: 'users', id: users.editorAstaffB.id, user: as(users.ownerA), overrideAccess: false }),
    ).rejects.toThrow()
  })

  it('an owner manages accounts that only belong to their restaurant', async () => {
    const updated = await payload.update({
      collection: 'users',
      id: users.editorA.id,
      data: { name: 'Renamed' },
      user: as(users.ownerA),
      overrideAccess: false,
    })
    expect(updated.name).toBe('Renamed')
  })
})

describe('public visitors', () => {
  it('see dishes of active restaurants only, and never reservations or users', async () => {
    const dishes = await payload.find({ collection: 'dishes', overrideAccess: false, limit: 1000 })
    const tenantIds = dishes.docs.map((d) => (typeof d.tenant === 'object' ? d.tenant?.id : d.tenant))
    expect(tenantIds).toContain(A.id)
    expect(tenantIds).not.toContain(suspended.id)
    await expect(payload.find({ collection: 'reservations', overrideAccess: false })).rejects.toThrow()
    await expect(payload.find({ collection: 'users', overrideAccess: false })).rejects.toThrow()
  })
})

describe('deleting a restaurant', () => {
  it('removes its content and the memberships, keeps the accounts', async () => {
    const doomed = await payload.create({ collection: 'tenants', data: { name: `D ${run}`, slug: `d-${run}`, status: 'active' } })
    await payload.create({ collection: 'dishes', data: { tenant: doomed.id, name: 'gone', prices: [{ amount: 1 }] } })
    const member = await payload.update({
      collection: 'users',
      id: users.editorAstaffB.id,
      data: { tenants: [...(users.editorAstaffB.tenants ?? []), { tenant: doomed.id, role: 'owner' }] },
    })
    expect(member.tenants).toHaveLength(3)

    await payload.delete({ collection: 'tenants', id: doomed.id })

    expect((await payload.count({ collection: 'dishes', where: { tenant: { equals: doomed.id } } })).totalDocs).toBe(0)
    expect((await payload.findByID({ collection: 'users', id: member.id, depth: 0 })).tenants).toHaveLength(2)
  })
})
