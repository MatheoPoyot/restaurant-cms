'use server'

import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload, ValidationError } from 'payload'

import { validatePhone } from '@/fields/validators'
import { isLocale } from '@/i18n/locales'
import { format, getMessages, type Messages } from '@/i18n/messages'
import { formatDay } from '@/lib/format'
import { allow } from '@/lib/rateLimit'
import { verifyTurnstile } from '@/lib/turnstile'
import { relId } from '@/access/roles'
import { createOnlineReservation, findActiveTenant, modifyOnlineReservation, ReservationError } from '@/reservations/create'
import { verifyCancelToken, verifyClaimToken } from '@/reservations/token'
import { claimOffer, joinWaitlist } from '@/reservations/waitlist'

export type BookingValues = { name: string; email: string; phone: string; notes: string; time: string }
export type BookingField = keyof Messages['book']['fieldErrors']
export type BookingState =
  | { status: 'idle' }
  | { status: 'success'; confirmed: boolean; recap?: string }
  | { status: 'error'; error: keyof Messages['book']['errors']; fields?: BookingField[]; values: BookingValues }

const field = (form: FormData, key: string, max: number): string => {
  const value = form.get(key)
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Anti-abuse checks shared by the public forms: rate limit per IP, then Turnstile.
 * X-Real-IP is set by Nginx; the app port only listens on 127.0.0.1, so clients cannot forge it.
 */
async function guardPublicForm(form: FormData, scope: string): Promise<'rateLimit' | 'captcha' | null> {
  const ip = (await headers()).get('x-real-ip') ?? 'unknown'
  const { kv } = await getPayload({ config })
  if (!(await allow(kv, `${scope}:${ip}`, 5, 10 * 60_000))) return 'rateLimit'
  if (!(await verifyTurnstile(form.get('cf-turnstile-response'), ip))) return 'captcha'
  return null
}

/** Public booking form. Everything in `form` is untrusted, including the hidden fields. */
export async function submitBooking(_prev: BookingState, form: FormData): Promise<BookingState> {
  const values: BookingValues = {
    name: field(form, 'name', 100),
    email: field(form, 'email', 254),
    phone: field(form, 'phone', 20),
    notes: field(form, 'notes', 500),
    time: field(form, 'time', 5),
  }
  const fail = (error: keyof Messages['book']['errors']): BookingState => ({ status: 'error', error, values })

  // Honeypot filled = bot: pretend it worked so it does not retry.
  if (field(form, 'website', 200)) return { status: 'success', confirmed: false }

  // Field errors first (cheap, no external call), so the guest can fix everything at once.
  const fields: BookingField[] = []
  if (!values.name) fields.push('name')
  if (!EMAIL.test(values.email)) fields.push('email')
  if (values.phone && validatePhone(values.phone) !== true) fields.push('phone')
  if (!/^\d{2}:\d{2}$/.test(values.time)) fields.push('time')
  if (fields.length) return { status: 'error', error: 'invalid', fields, values }

  // Hidden fields: only a tampered form gets here with bad values.
  const locale = field(form, 'locale', 5)
  const day = field(form, 'day', 10)
  const partySize = Number(field(form, 'partySize', 3))
  const valid =
    isLocale(locale) && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isInteger(partySize) && partySize >= 1 && partySize <= 50
  if (!valid) return fail('invalid')

  const blocked = await guardPublicForm(form, 'booking')
  if (blocked) return fail(blocked)

  const payload = await getPayload({ config })
  const booking = await findActiveTenant(payload, field(form, 'tenant', 100))
  if (!booking) return fail('closed')
  try {
    const doc = await createOnlineReservation(payload, booking, {
      day,
      time: values.time,
      partySize,
      name: values.name,
      email: values.email,
      phone: values.phone || undefined,
      notes: values.notes || undefined,
      locale,
    })
    const recap = format(getMessages(locale).email.details, {
      partySize,
      date: formatDay(day, locale, 'full'),
      time: values.time,
    })
    return { status: 'success', confirmed: doc.status === 'confirmed', recap }
  } catch (err) {
    // 'locked' only concerns changes to an existing booking.
    if (err instanceof ReservationError) return fail(err.code === 'locked' ? 'server' : err.code)
    if (err instanceof ValidationError) return fail('invalid')
    payload.logger.error({ err }, 'Online booking failed')
    return fail('server')
  }
}

export type CancelState = 'idle' | 'done' | 'invalid' | 'tooLate'

/** Cancels a booking from the signed link in the guest's email (POST only, see cancel/page.tsx). */
export async function cancelBooking(_prev: CancelState, form: FormData): Promise<CancelState> {
  const id = verifyCancelToken(form.get('token'))
  if (!id) return 'invalid'
  const payload = await getPayload({ config })
  // Server rights are fine here: the signed token proves the visitor received this booking's email.
  const reservation = await payload.findByID({ collection: 'reservations', id, depth: 0, disableErrors: true })
  if (!reservation || reservation.status === 'cancelled' || reservation.status === 'declined') return 'invalid'
  if (!reservation.startsAt || new Date(reservation.startsAt) <= new Date()) return 'tooLate'
  await payload.update({ collection: 'reservations', id, data: { status: 'cancelled' } })
  return 'done'
}

export type ModifyError = keyof Messages['book']['errors'] | 'locked' | 'time'
export type ModifyState =
  | { status: 'idle' }
  | { status: 'success'; confirmed: boolean; recap: string }
  | { status: 'error'; error: ModifyError }

/** Change of day, time or covers from the signed link in the guest's email. */
export async function modifyBooking(_prev: ModifyState, form: FormData): Promise<ModifyState> {
  const fail = (error: ModifyError): ModifyState => ({ status: 'error', error })
  const id = verifyCancelToken(form.get('token'))
  if (!id) return fail('locked')
  const day = field(form, 'day', 10)
  const time = field(form, 'time', 5)
  const partySize = Number(field(form, 'partySize', 3))
  if (!/^\d{2}:\d{2}$/.test(time)) return fail('time')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(partySize) || partySize < 1 || partySize > 50) return fail('invalid')

  const payload = await getPayload({ config })
  if (!(await allow(payload.kv, `manage:${id}`, 10, 10 * 60_000))) return fail('rateLimit')
  // Server rights are fine here: the signed token proves the visitor received this booking's email.
  const reservation = await payload.findByID({ collection: 'reservations', id, depth: 0, disableErrors: true })
  const booking = reservation && (await findActiveTenant(payload, relId(reservation.tenant)!))
  if (!reservation || !booking) return fail('locked')
  try {
    const doc = await modifyOnlineReservation(payload, booking, reservation, { day, time, partySize })
    const locale = isLocale(doc.locale) ? doc.locale : 'fr'
    const recap = format(getMessages(locale).email.details, { partySize, date: formatDay(day, locale, 'full'), time })
    return { status: 'success', confirmed: doc.status === 'confirmed', recap }
  } catch (err) {
    if (err instanceof ReservationError) return fail(err.code)
    payload.logger.error({ err }, 'Booking change failed')
    return fail('server')
  }
}

export type WaitlistField = 'name' | 'email' | 'time'
export type WaitlistState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'error'; error: keyof Messages['book']['errors']; fields?: WaitlistField[]; values: { name: string; email: string; time: string } }

/** "Tell me if a table frees up" on a full slot (automatic mode only). Same protections as booking. */
export async function joinWaitlistAction(_prev: WaitlistState, form: FormData): Promise<WaitlistState> {
  const values = { name: field(form, 'name', 100), email: field(form, 'email', 254), time: field(form, 'time', 5) }
  const fail = (error: keyof Messages['book']['errors'], fields?: WaitlistField[]): WaitlistState => ({ status: 'error', error, fields, values })
  if (field(form, 'website', 200)) return { status: 'success' } // honeypot

  const fields: WaitlistField[] = []
  if (!values.name) fields.push('name')
  if (!EMAIL.test(values.email)) fields.push('email')
  if (!/^\d{2}:\d{2}$/.test(values.time)) fields.push('time')
  if (fields.length) return fail('invalid', fields)

  const locale = field(form, 'locale', 5)
  const day = field(form, 'day', 10)
  const partySize = Number(field(form, 'partySize', 3))
  if (!isLocale(locale) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(partySize) || partySize < 1 || partySize > 50) return fail('invalid')
  const blocked = await guardPublicForm(form, 'waitlist')
  if (blocked) return fail(blocked)

  const payload = await getPayload({ config })
  const booking = await findActiveTenant(payload, field(form, 'tenant', 100))
  if (!booking) return fail('closed')
  try {
    await joinWaitlist(payload, booking, { day, time: values.time, partySize, name: values.name, email: values.email, locale })
    return { status: 'success' }
  } catch (err) {
    if (err instanceof ReservationError) return fail(err.code === 'locked' ? 'server' : err.code)
    payload.logger.error({ err }, 'Waitlist join failed')
    return fail('server')
  }
}

export type ClaimState = { status: 'idle' } | { status: 'success'; recap: string } | { status: 'error'; error: 'locked' | 'slot' | 'server' }

/** Confirms a held waitlist offer from the signed link in the offer email. */
export async function claimAction(_prev: ClaimState, form: FormData): Promise<ClaimState> {
  const id = verifyClaimToken(form.get('token'))
  if (!id) return { status: 'error', error: 'locked' }
  const payload = await getPayload({ config })
  const entry = await payload.findByID({ collection: 'waitlist', id, depth: 0, disableErrors: true })
  const booking = entry && (await findActiveTenant(payload, relId(entry.tenant)!))
  if (!entry || !booking) return { status: 'error', error: 'locked' }
  try {
    const reservation = await claimOffer(payload, booking, id)
    const locale = isLocale(reservation.locale) ? reservation.locale : 'fr'
    const recap = format(getMessages(locale).email.details, {
      partySize: reservation.partySize,
      date: formatDay(reservation.day, locale, 'full'),
      time: reservation.time,
    })
    return { status: 'success', recap }
  } catch (err) {
    if (err instanceof ReservationError) return { status: 'error', error: err.code === 'slot' ? 'slot' : 'locked' }
    payload.logger.error({ err }, 'Waitlist claim failed')
    return { status: 'error', error: 'server' }
  }
}
