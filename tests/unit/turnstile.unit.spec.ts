import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { verifyTurnstile } from '@/lib/turnstile'

const answer = (success: boolean) => new Response(JSON.stringify({ success }))

describe('verifyTurnstile', () => {
  beforeEach(() => vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret'))
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('accepts a valid token and refuses an invalid one without retrying', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(answer(true)).mockResolvedValueOnce(answer(false))
    vi.stubGlobal('fetch', fetch)
    expect(await verifyTurnstile('token')).toBe(true)
    expect(await verifyTurnstile('token')).toBe(false)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('retries once after a network error, then fails closed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce(answer(true)))
    expect(await verifyTurnstile('token')).toBe(true)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    expect(await verifyTurnstile('token')).toBe(false)
  })

  it('refuses missing tokens, and fails closed in production without a secret', async () => {
    expect(await verifyTurnstile('')).toBe(false)
    vi.stubEnv('TURNSTILE_SECRET_KEY', '')
    vi.stubEnv('NODE_ENV', 'production')
    expect(await verifyTurnstile('token')).toBe(false)
  })
})
