import config from '@payload-config'
import { createLocalReq, getPayload, type TaskConfig } from 'payload'
import { describe, expect, it } from 'vitest'

import { jobs } from '@/jobs'
import { allow } from '@/lib/rateLimit'

const run = Math.random().toString(36).slice(2, 8)

describe('rate limit in Postgres', () => {
  it('keeps the window in payload.kv, and the nightly job only wipes rate-limit keys', async () => {
    const payload = await getPayload({ config })
    expect(await allow(payload.kv, `int-${run}`, 1, 60_000)).toBe(true)
    expect(await allow(payload.kv, `int-${run}`, 1, 60_000)).toBe(false)
    await payload.kv.set(`other-${run}`, { kept: true })

    const nightly = jobs.tasks!.find((t) => t.slug === 'anonymizeReservations') as TaskConfig
    await (nightly.handler as (args: unknown) => Promise<unknown>)({ input: {}, req: await createLocalReq({}, payload) })

    expect(await payload.kv.has(`rl:int-${run}`)).toBe(false)
    expect(await payload.kv.get(`other-${run}`)).toEqual({ kept: true })
    await payload.kv.delete(`other-${run}`)
  })
})
