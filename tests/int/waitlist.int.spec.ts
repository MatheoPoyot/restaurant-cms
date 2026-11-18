import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { RestaurantSetting, Tenant } from '@/payload-types'
import { createOnlineReservation, ReservationError } from '@/reservations/create'
import { addDays, dayInZone } from '@/reservations/slots'
import { claimOffer, joinWaitlist } from '@/reservations/waitlist'

let payload: Payload
let tenant: Tenant
let settings: RestaurantSetting
const run = Math.random().toString(36).slice(2, 8)
const day = addDays(dayInZone(new Date(), 'Europe/Paris'), 1)
const booking = () => ({ tenant, settings })
const guest = (name: string, time: string, partySize: number) => ({ day, time, partySize, name, email: `${name}-${run}@example.test`, locale: 'fr' as const })
const book = (time: string, partySize: number) => createOnlineReservation(payload, booking(), guest('booked', time, partySize))
const cancel = (id: number) => payload.update({ collection: 'reservations', id, data: { status: 'cancelled' }, context: { skipEmails: true } })
const entry = (id: number) => payload.findByID({ collection: 'waitlist', id, depth: 0 })
// Runs queued jobs twice: a job may queue another one (expiry → offer).
const runJobs = async () => {
  await payload.jobs.run({ queue: 'default' })
  await payload.jobs.run({ queue: 'default' })
}

beforeAll(async () => {
  payload = await getPayload({ config })
  tenant = await payload.create({ collection: 'tenants', data: { name: `W ${run}`, slug: `w-${run}`, status: 'active' } })
  settings = await payload.create({
    collection: 'restaurant-settings',
    data: {
      tenant: tenant.id,
      timezone: 'Europe/Paris',
      enabledLocales: ['fr'],
      defaultLocale: 'fr',
      theme: 'printed',
      services: [{ label: 'Midi', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], opens: '12:00', lastSeating: '13:00', closes: '14:00' }],
      reservations: { enabled: true, mode: 'auto', slotMinutes: '30', capacityPerSlot: 4, maxPartySize: 6, minNoticeHours: 0, maxDaysAhead: 30 },
    },
  })
})

afterAll(async () => {
  await payload.delete({ collection: 'tenants', id: tenant.id })
})

describe('waitlist', () => {
  let first: number
  let second: number

  it('offers freed seats to the oldest request that fits and holds them', async () => {
    const full = await book('12:00', 4)
    first = (await joinWaitlist(payload, booking(), guest('ana', '12:00', 3))).id
    second = (await joinWaitlist(payload, booking(), guest('bob', '12:00', 2))).id
    await runJobs()
    expect((await entry(first)).status).toBe('waiting') // still full

    await cancel(full.id)
    await runJobs()
    const offered = await entry(first)
    expect(offered.status).toBe('offered')
    expect(new Date(offered.offerExpiresAt!).getTime()).toBeGreaterThan(Date.now() + 25 * 60_000)
    expect((await entry(second)).status).toBe('waiting') // 1 seat left, Bob needs 2

    // The held seats are not up for grabs.
    await expect(book('12:00', 2)).rejects.toMatchObject({ code: 'slot' })
  })

  it('does not add the same guest twice for one slot', async () => {
    const again = await joinWaitlist(payload, booking(), guest('bob', '12:00', 2))
    expect(again.id).toBe(second)
  })

  it('turns the offer into a confirmed booking, only once', async () => {
    const reservation = await claimOffer(payload, booking(), first)
    expect(reservation.status).toBe('confirmed')
    expect(reservation.partySize).toBe(3)
    expect((await entry(first)).status).toBe('booked')
    await expect(claimOffer(payload, booking(), first)).rejects.toBeInstanceOf(ReservationError)
  })

  it('expires an unclaimed offer and moves on to the next request', async () => {
    const a = await book('12:30', 2)
    await book('12:30', 2)
    const cleo = (await joinWaitlist(payload, booking(), guest('cleo', '12:30', 2))).id
    const dan = (await joinWaitlist(payload, booking(), guest('dan', '12:30', 2))).id
    await cancel(a.id)
    await runJobs()
    expect((await entry(cleo)).status).toBe('offered')
    expect((await entry(dan)).status).toBe('waiting')

    await payload.update({ collection: 'waitlist', id: cleo, data: { offerExpiresAt: new Date(Date.now() - 1000).toISOString() } })
    await payload.jobs.queue({ task: 'expireWaitlistOffers', input: {} })
    await runJobs()
    expect((await entry(cleo)).status).toBe('expired')
    expect((await entry(dan)).status).toBe('offered')

    // Two simultaneous claims of the same offer: exactly one booking.
    const results = await Promise.allSettled([claimOffer(payload, booking(), dan), claimOffer(payload, booking(), dan)])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
  })
})
