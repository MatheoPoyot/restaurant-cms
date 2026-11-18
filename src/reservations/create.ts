import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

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
  constructor(public code: 'closed' | 'party' | 'slot') {
    super(code)
  }
}

type Booking = { tenant: Tenant; settings: RestaurantSetting }

/** Active restaurant by slug, with its settings (server rights; callers only pass the public slug). */
export async function findActiveTenant(payload: Payload, slug: string): Promise<Booking | null> {
  const tenants = await payload.find({
    collection: 'tenants',
    where: { slug: { equals: slug }, status: { equals: 'active' } },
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

/** Covers already booked per start time for one day (pending + confirmed). */
export async function coversByTime(payload: Payload, tenantId: number, day: string, req?: { transactionID?: number | string }) {
  const { docs } = await payload.find({
    collection: 'reservations',
    where: { tenant: { equals: tenantId }, day: { equals: day }, status: { in: [...HOLDS_TABLE] } },
    select: { time: true, partySize: true },
    pagination: false,
    depth: 0,
    req,
  })
  const covers = new Map<string, number>()
  for (const r of docs) covers.set(r.time, (covers.get(r.time) ?? 0) + r.partySize)
  return covers
}

/**
 * Creates an online booking after checking the restaurant's rules.
 * In automatic mode the capacity check and the insert run under a Postgres advisory lock on
 * (restaurant, day, time), so two simultaneous requests cannot both take the last seats.
 */
export async function createOnlineReservation(
  payload: Payload,
  { tenant, settings }: Booking,
  input: ReservationInput,
  now = new Date(),
): Promise<Reservation> {
  const rules = settings.reservations
  if (!rules?.enabled) throw new ReservationError('closed')
  if (input.partySize > (rules.maxPartySize ?? 8)) throw new ReservationError('party')
  if (!slotsForDay(input.day, rulesFromSettings(settings), now).includes(input.time)) throw new ReservationError('slot')

  const auto = rules.mode === 'auto'
  const transactionID = await payload.db.beginTransaction()
  if (transactionID == null) throw new Error('Database transactions are required')
  const req = { transactionID }
  try {
    if (auto) {
      const db = (payload.db as unknown as PostgresAdapter).sessions[transactionID].db
      await db.execute(sql`select pg_advisory_xact_lock(${tenant.id}::int, hashtext(${`${input.day} ${input.time}`}))`)
      const taken = (await coversByTime(payload, tenant.id, input.day, req)).get(input.time) ?? 0
      if (taken + input.partySize > (rules.capacityPerSlot ?? 0)) throw new ReservationError('slot')
    }
    const doc = await payload.create({
      collection: 'reservations',
      data: {
        tenant: tenant.id,
        ...input,
        status: auto ? 'confirmed' : 'pending',
        source: 'online',
      },
      req,
    })
    await payload.db.commitTransaction(transactionID)
    return doc
  } catch (err) {
    await payload.db.rollbackTransaction(transactionID)
    throw err
  }
}
