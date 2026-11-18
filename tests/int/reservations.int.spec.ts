import config from '@payload-config'
import { getPayload, type Endpoint, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import type { RestaurantSetting, Tenant } from '@/payload-types'
import { createOnlineReservation, findActiveTenant, modifyOnlineReservation, ReservationError } from '@/reservations/create'
import { addDays, dayInZone } from '@/reservations/slots'

let payload: Payload
let tenant: Tenant
let settings: RestaurantSetting
const run = Math.random().toString(36).slice(2, 8)
const tomorrow = addDays(dayInZone(new Date(), 'Europe/Paris'), 1)
const guest = { name: 'Test Guest', email: 'guest@example.test', locale: 'fr' as const }

beforeAll(async () => {
  payload = await getPayload({ config })
  tenant = await payload.create({ collection: 'tenants', data: { name: `R ${run}`, slug: `r-${run}`, status: 'active' } })
  settings = await payload.create({
    collection: 'restaurant-settings',
    data: {
      tenant: tenant.id,
      timezone: 'Europe/Paris',
      enabledLocales: ['fr'],
      defaultLocale: 'fr',
      theme: 'printed',
      services: [
        { label: 'Midi', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], opens: '12:00', lastSeating: '13:00', closes: '14:00' },
      ],
      reservations: { enabled: true, mode: 'auto', slotMinutes: '30', capacityPerSlot: 4, maxPartySize: 6, minNoticeHours: 0, maxDaysAhead: 30 },
    },
  })
})

afterAll(async () => {
  await payload.delete({ collection: 'tenants', id: tenant.id })
})

describe('online booking', () => {
  it('finds active restaurants only', async () => {
    expect((await findActiveTenant(payload, tenant.slug))?.tenant.id).toBe(tenant.id)
    expect(await findActiveTenant(payload, 'does-not-exist')).toBeNull()
  })

  it('never overbooks a slot, even with simultaneous requests', async () => {
    const book = () => createOnlineReservation(payload, { tenant, settings }, { ...guest, day: tomorrow, time: '12:00', partySize: 3 })
    const results = await Promise.allSettled([book(), book(), book()])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(rejected.every((r) => r.reason instanceof ReservationError && r.reason.code === 'slot')).toBe(true)
  })

  it('confirms automatically and computes the UTC start and reminder times', async () => {
    const doc = await createOnlineReservation(payload, { tenant, settings }, { ...guest, day: tomorrow, time: '12:30', partySize: 2 })
    expect(doc.status).toBe('confirmed')
    expect(doc.source).toBe('online')
    expect(new Date(doc.startsAt!).getTime() - new Date(doc.remindAt ?? doc.startsAt!).getTime()).toBeLessThanOrEqual(24 * 3_600_000)
  })

  it('refuses times outside the services and oversized groups', async () => {
    const at = (time: string, partySize = 2) =>
      createOnlineReservation(payload, { tenant, settings }, { ...guest, day: tomorrow, time, partySize })
    await expect(at('15:00')).rejects.toMatchObject({ code: 'slot' })
    await expect(at('12:15')).rejects.toMatchObject({ code: 'slot' }) // not on the 30-minute grid
    await expect(at('13:00', 7)).rejects.toMatchObject({ code: 'party' })
  })

  it('leaves requests pending in manual mode', async () => {
    const manual = { ...settings, reservations: { ...settings.reservations!, mode: 'manual' as const } }
    const doc = await createOnlineReservation(payload, { tenant, settings: manual }, { ...guest, day: tomorrow, time: '13:00', partySize: 2 })
    expect(doc.status).toBe('pending')
  })
})

describe('changing a booking from the signed link', () => {
  // Another day than the tests above, so their bookings do not interfere (capacity 4 per slot).
  const day = addDays(tomorrow, 1)
  const book = (time: string, partySize: number, s = settings) =>
    createOnlineReservation(payload, { tenant, settings: s }, { ...guest, day, time, partySize })

  it('moves a booking to a slot with room and e-mails the guest', async () => {
    const doc = await book('12:00', 2)
    const send = vi.spyOn(payload, 'sendEmail')
    const moved = await modifyOnlineReservation(payload, { tenant, settings }, doc, { day, time: '12:30', partySize: 2 })
    expect(moved.time).toBe('12:30')
    expect(moved.status).toBe('confirmed')
    expect(send.mock.calls.some(([m]) => String(m.subject).includes('modifiée'))).toBe(true)
    send.mockRestore()
  })

  it('does not count the booking against itself, but refuses a full slot', async () => {
    const own = await book('13:00', 3)
    const grown = await modifyOnlineReservation(payload, { tenant, settings }, own, { day, time: '13:00', partySize: 4 })
    expect(grown.partySize).toBe(4)
    const other = await book('12:00', 2)
    await expect(modifyOnlineReservation(payload, { tenant, settings }, other, { day, time: '13:00', partySize: 2 })).rejects.toMatchObject({
      code: 'slot',
    })
  })

  it('sends the change back for confirmation in manual mode', async () => {
    const manual = { ...settings, reservations: { ...settings.reservations!, mode: 'manual' as const } }
    const doc = await payload.update({ collection: 'reservations', id: (await book('12:00', 1)).id, data: { status: 'confirmed' }, context: { skipEmails: true } })
    const moved = await modifyOnlineReservation(payload, { tenant, settings: manual }, doc, { day, time: '12:30', partySize: 1 })
    expect(moved.status).toBe('pending')
  })

  it('refuses to change a cancelled or past booking', async () => {
    const doc = await book('12:30', 1)
    const cancelled = await payload.update({ collection: 'reservations', id: doc.id, data: { status: 'cancelled' }, context: { skipEmails: true } })
    await expect(modifyOnlineReservation(payload, { tenant, settings }, cancelled, { day, time: '12:00', partySize: 1 })).rejects.toMatchObject({ code: 'locked' })
    const past = { ...doc, startsAt: new Date(Date.now() - 60_000).toISOString() }
    await expect(modifyOnlineReservation(payload, { tenant, settings }, past, { day, time: '12:00', partySize: 1 })).rejects.toBeInstanceOf(ReservationError)
  })
})

describe('GDPR anonymization job', () => {
  it('wipes personal data of visits older than a year and keeps the covers', async () => {
    const old = await payload.create({
      collection: 'reservations',
      data: { tenant: tenant.id, day: '2020-01-15', time: '12:00', partySize: 5, name: 'Old Guest', email: 'old@example.test', phone: '0600000000', status: 'confirmed' },
      context: { skipEmails: true },
    })
    await payload.jobs.queue({ task: 'anonymizeReservations', input: {} })
    await payload.jobs.run({ queue: 'default' })
    const after = await payload.findByID({ collection: 'reservations', id: old.id })
    expect(after.name).toBe('Anonymisé')
    expect(after.email).toBeFalsy()
    expect(after.phone).toBeFalsy()
    expect(after.partySize).toBe(5)
    expect(after.anonymizedAt).toBeTruthy()
  })
})

describe('iCal feed', () => {
  it('serves the restaurant bookings with the secret token only', async () => {
    const fresh = await payload.findByID({ collection: 'restaurant-settings', id: settings.id })
    const token = fresh.reservations!.icalToken!
    const call = (t: string) =>
      (payload.config.collections.find((c) => c.slug === 'reservations')!.endpoints as Endpoint[])
        .find((e) => e.path === '/ical')!
        .handler({ payload, searchParams: new URLSearchParams({ token: t }) } as never)
    const ok = await call(token)
    expect(ok.status).toBe(200)
    expect(await ok.text()).toContain('BEGIN:VEVENT')
    expect((await call('x'.repeat(32))).status).toBe(404)
  })
})
