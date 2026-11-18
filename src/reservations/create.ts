import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload, Where } from 'payload'

import type { Locale } from '@/i18n/locales'
import type { Reservation, RestaurantSetting, Tenant } from '@/payload-types'

import { rulesFromSettings, slotsForDay } from './slots'

export type ReservationInput = {
  day: string
  time: string
  partySize: number
  name: string
  email: string
  phone?: string
  notes?: string
  locale: Locale
}

export class ReservationError extends Error {
  // locked: the booking can no longer be changed (past, cancelled, declined…)
  constructor(public code: 'closed' | 'party' | 'slot' | 'locked') {
    super(code)
  }
}

export type TransactionReq = { transactionID: number | string }

export type Booking = { tenant: Tenant; settings: RestaurantSetting }

/** Active restaurant by public slug or id, with its settings (server rights). */
export async function findActiveTenant(payload: Payload, slugOrId: string | number): Promise<Booking | null> {
  const tenants = await payload.find({
    collection: 'tenants',
    where: { [typeof slugOrId === 'number' ? 'id' : 'slug']: { equals: slugOrId }, status: { equals: 'active' } },
    limit: 1,
    depth: 0,
  })
  const tenant = tenants.docs[0]
  if (!tenant) return null
  const settings = await payload.find({
    collection: 'restaurant-settings',
    where: { tenant: { equals: tenant.id } },
    limit: 1,
    depth: 0,
  })
  return settings.docs[0] ? { tenant, settings: settings.docs[0] } : null
}

/** Statuses that occupy seats: guests who arrived still sit at their table. */
export const HOLDS_TABLE = ['pending', 'confirmed', 'seated'] as const

/**
 * Seats taken per start time for one day: bookings that hold a table, plus waitlist offers still
 * being held for someone. `exclude` leaves out a booking being changed or an offer being claimed.
 */
export async function coversByTime(
  payload: Payload,
  tenantId: number,
  day: string,
  req?: Partial<TransactionReq>,
  exclude: { reservation?: number; offer?: number } = {},
) {
  const notId = (id?: number): Where => (id === undefined ? {} : { id: { not_equals: id } })
  const [{ docs: bookings }, { docs: offers }] = await Promise.all([
    payload.find({
      collection: 'reservations',
      where: { tenant: { equals: tenantId }, day: { equals: day }, status: { in: [...HOLDS_TABLE] }, ...notId(exclude.reservation) },
      select: { time: true, partySize: true },
      pagination: false,
      depth: 0,
      req,
    }),
    payload.find({
      collection: 'waitlist',
      where: {
        tenant: { equals: tenantId },
        day: { equals: day },
        status: { equals: 'offered' },
        offerExpiresAt: { greater_than: new Date().toISOString() },
        ...notId(exclude.offer),
      },
      select: { time: true, partySize: true },
      pagination: false,
      depth: 0,
      req,
    }),
  ])
  const covers = new Map<string, number>()
  for (const r of [...bookings, ...offers]) covers.set(r.time, (covers.get(r.time) ?? 0) + r.partySize)
  return covers
}

/**
 * Runs `fn` in a transaction holding a Postgres advisory lock on (restaurant, day, time), so two
 * requests for the same slot are serialized and cannot both take its last seats.
 */
export async function withSlotLock<T>(
  payload: Payload,
  tenantId: number,
  day: string,
  time: string,
  fn: (req: TransactionReq) => Promise<T>,
): Promise<T> {
  const transactionID = await payload.db.beginTransaction()
  if (transactionID == null) throw new Error('Database transactions are required')
  try {
    const db = (payload.db as unknown as PostgresAdapter).sessions[transactionID].db
    await db.execute(sql`select pg_advisory_xact_lock(${tenantId}::int, hashtext(${`${day} ${time}`}))`)
    const result = await fn({ transactionID })
    await payload.db.commitTransaction(transactionID)
    return result
  } catch (err) {
    await payload.db.rollbackTransaction(transactionID)
    throw err
  }
}

type Slot = { day: string; time: string; partySize: number }

/** The restaurant's rules: online booking on, group size, and an existing slot for that day. */
export function assertBookable(settings: RestaurantSetting, slot: Slot, now: Date) {
  const rules = settings.reservations
  if (!rules?.enabled) throw new ReservationError('closed')
  if (slot.partySize > (rules.maxPartySize ?? 8)) throw new ReservationError('party')
  if (!slotsForDay(slot.day, rulesFromSettings(settings), now).includes(slot.time)) throw new ReservationError('slot')
}

/** Automatic mode only: the slot still has room for `slot.partySize` (call inside withSlotLock). */
async function assertCapacity(payload: Payload, booking: Booking, slot: Slot, req: TransactionReq, excludeId?: number) {
  const taken = (await coversByTime(payload, booking.tenant.id, slot.day, req, { reservation: excludeId })).get(slot.time) ?? 0
  if (taken + slot.partySize > (booking.settings.reservations?.capacityPerSlot ?? 0)) throw new ReservationError('slot')
}

/** Creates an online booking after checking the restaurant's rules (and capacity in automatic mode). */
export async function createOnlineReservation(
  payload: Payload,
  booking: Booking,
  input: ReservationInput,
  now = new Date(),
): Promise<Reservation> {
  assertBookable(booking.settings, input, now)
  const auto = booking.settings.reservations?.mode === 'auto'
  return withSlotLock(payload, booking.tenant.id, input.day, input.time, async (req) => {
    if (auto) await assertCapacity(payload, booking, input, req)
    return payload.create({
      collection: 'reservations',
      data: { tenant: booking.tenant.id, ...input, status: auto ? 'confirmed' : 'pending', source: 'online' },
      req,
    })
  })
}

/**
 * Guest-side change of day, time or covers, from the signed link. Same rules as a new booking; the
 * booking's own covers do not count against the new slot. In manual mode the restaurant confirms again.
 */
export async function modifyOnlineReservation(
  payload: Payload,
  booking: Booking,
  reservation: Reservation,
  change: Slot,
  now = new Date(),
): Promise<Reservation> {
  const active = reservation.status === 'pending' || reservation.status === 'confirmed'
  if (!active || !reservation.startsAt || new Date(reservation.startsAt) <= now) throw new ReservationError('locked')
  const same = change.day === reservation.day && change.time === reservation.time && change.partySize === reservation.partySize
  if (same) return reservation
  assertBookable(booking.settings, change, now)
  const auto = booking.settings.reservations?.mode === 'auto'
  return withSlotLock(payload, booking.tenant.id, change.day, change.time, async (req) => {
    if (auto) await assertCapacity(payload, booking, change, req, reservation.id)
    return payload.update({
      collection: 'reservations',
      id: reservation.id,
      data: { ...change, status: auto ? 'confirmed' : 'pending' },
      context: { modified: true },
      req,
    })
  })
}
