import type { Payload } from 'payload'

import type { Locale } from '@/i18n/locales'
import type { Reservation, Waitlist as Entry } from '@/payload-types'

import { assertBookable, type Booking, coversByTime, ReservationError, withSlotLock } from './create'
import { rulesFromSettings, slotsForDay } from './slots'

// The waitlist only exists in automatic mode: in manual mode no slot is ever "full".
// A freed table is offered to one request at a time and held for it during HOLD_MINUTES.
export const HOLD_MINUTES = 30

type JoinInput = { day: string; time: string; partySize: number; name: string; email: string; locale: Locale }

/** Adds a guest to the waitlist of a full slot (no duplicate for the same email and slot). */
export async function joinWaitlist(payload: Payload, booking: Booking, input: JoinInput, now = new Date()): Promise<Entry> {
  if (booking.settings.reservations?.mode !== 'auto') throw new ReservationError('closed')
  assertBookable(booking.settings, input, now)
  const { docs } = await payload.find({
    collection: 'waitlist',
    where: {
      tenant: { equals: booking.tenant.id },
      day: { equals: input.day },
      time: { equals: input.time },
      email: { equals: input.email },
      status: { in: ['waiting', 'offered'] },
    },
    limit: 1,
    depth: 0,
  })
  if (docs[0]) return docs[0]
  const entry = await payload.create({ collection: 'waitlist', data: { tenant: booking.tenant.id, ...input, status: 'waiting' }, depth: 0 })
  // Seats may already be free (a cancellation in the meantime): let the queue check right away.
  await payload.jobs.queue({ task: 'offerWaitlist', input: { tenant: booking.tenant.id, day: input.day, time: input.time } })
  return entry
}

/**
 * Offers freed seats at (day, time) to the oldest waiting request that fits, holding them for
 * HOLD_MINUTES. Returns the offered entry, or null when there is nothing (more) to offer.
 */
export async function offerNext(payload: Payload, booking: Booking, day: string, time: string, now = new Date()): Promise<Entry | null> {
  const rules = booking.settings.reservations
  if (rules?.mode !== 'auto') return null
  // Past slots, or too close to service: nothing worth offering.
  if (!slotsForDay(day, rulesFromSettings(booking.settings), now).includes(time)) return null
  return withSlotLock(payload, booking.tenant.id, day, time, async (req) => {
    const taken = (await coversByTime(payload, booking.tenant.id, day, req)).get(time) ?? 0
    const free = (rules.capacityPerSlot ?? 0) - taken
    if (free <= 0) return null
    const { docs } = await payload.find({
      collection: 'waitlist',
      where: {
        tenant: { equals: booking.tenant.id },
        day: { equals: day },
        time: { equals: time },
        status: { equals: 'waiting' },
        partySize: { less_than_equal: free },
      },
      sort: 'createdAt',
      limit: 1,
      depth: 0,
      req,
    })
    if (!docs[0]) return null
    return payload.update({
      collection: 'waitlist',
      id: docs[0].id,
      data: { status: 'offered', offerExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60_000).toISOString() },
      depth: 0,
      req,
    })
  })
}

/** Turns a held offer into a confirmed booking. Re-checked under the slot lock: one claim wins. */
export async function claimOffer(payload: Payload, booking: Booking, entryId: number, now = new Date()): Promise<Reservation> {
  const first = await payload.findByID({ collection: 'waitlist', id: entryId, depth: 0 })
  return withSlotLock(payload, booking.tenant.id, first.day, first.time, async (req) => {
    const entry = await payload.findByID({ collection: 'waitlist', id: entryId, depth: 0, req })
    if (entry.status !== 'offered' || !entry.offerExpiresAt || new Date(entry.offerExpiresAt) <= now) throw new ReservationError('locked')
    assertBookable(booking.settings, entry, now)
    const taken = (await coversByTime(payload, booking.tenant.id, entry.day, req, { offer: entry.id })).get(entry.time) ?? 0
    if (taken + entry.partySize > (booking.settings.reservations?.capacityPerSlot ?? 0)) throw new ReservationError('slot')
    const reservation = await payload.create({
      collection: 'reservations',
      data: {
        tenant: booking.tenant.id,
        day: entry.day,
        time: entry.time,
        partySize: entry.partySize,
        name: entry.name,
        email: entry.email,
        locale: entry.locale ?? 'fr',
        status: 'confirmed',
        source: 'online',
      },
      req,
    })
    await payload.update({ collection: 'waitlist', id: entry.id, data: { status: 'booked', reservation: reservation.id }, depth: 0, req })
    return reservation
  })
}
