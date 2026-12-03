import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionConfig,
  Endpoint,
} from 'payload'

import { enforceTenantRole, hiddenBelow, relId, tenantCreate, tenantRead, tenantWrite } from '@/access/roles'
import { customerEmail, staffEmail, type CustomerEmailKind } from '@/email/reservationEmail'
import { validateDay, validatePhone, validateTime } from '@/fields/validators'
import { LOCALE_LABELS, LOCALES } from '@/i18n/locales'
import type { Reservation } from '@/payload-types'
import { loadTenantContext, manageUrl, serverUrl } from '@/reservations/context'
import { buildIcs } from '@/reservations/ics'
import { HOLDS_TABLE } from '@/reservations/create'
import { zonedToUtc } from '@/reservations/slots'

const DAY_MS = 24 * 3_600_000

/** Keeps the UTC start time (used for sorting, reminders and GDPR expiry) in sync with day + time. */
const computeTimes: CollectionBeforeChangeHook<Reservation> = async ({ data, originalDoc, operation, req }) => {
  const day = data.day ?? originalDoc?.day
  const time = data.time ?? originalDoc?.time
  const moved = operation === 'create' || day !== originalDoc?.day || time !== originalDoc?.time
  const tenantId = relId(data.tenant ?? originalDoc?.tenant)
  if (!moved || !day || !time || tenantId === undefined) return data

  const { settings } = await loadTenantContext(req, tenantId)
  const startsAt = zonedToUtc(day, time, settings?.timezone ?? 'Europe/Paris')
  const remindAt = new Date(startsAt.getTime() - DAY_MS)
  data.startsAt = startsAt.toISOString()
  // Booked less than 24 h ahead: the confirmation email is enough, no reminder.
  data.remindAt = remindAt.getTime() > Date.now() ? remindAt.toISOString() : null
  data.reminderSentAt = null
  return data
}

const EMAIL_FOR_STATUS: Partial<Record<Reservation['status'], CustomerEmailKind>> = {
  pending: 'received',
  confirmed: 'confirmed',
  declined: 'declined',
  cancelled: 'cancelled',
}

/** Emails the guest on every status change, and the team on each new online booking. */
const sendEmails: CollectionAfterChangeHook<Reservation> = async ({ doc, previousDoc, operation, req, context }) => {
  if (context.skipEmails) return doc
  const statusChanged = operation === 'create' || doc.status !== previousDoc?.status
  // A guest-side change (day, time, covers) is announced even when the status stays the same.
  const modified = Boolean(context.modified)
  if (!statusChanged && !modified) return doc

  try {
    const { tenant, settings } = await loadTenantContext(req, relId(doc.tenant)!)
    const locale = doc.locale ?? 'fr'
    // Undoing a "seated" / "no-show" click during service must not re-send a confirmation email.
    const undo = previousDoc?.status === 'seated' || previousDoc?.status === 'no-show'
    const kind = modified ? 'modified' : undo ? undefined : EMAIL_FOR_STATUS[doc.status]
    if (kind && doc.email) {
      await req.payload.sendEmail({ to: doc.email, ...customerEmail(kind, doc, tenant.name, manageUrl(tenant.slug, locale, doc.id)) })
    }
    const notify = settings?.reservations?.notificationEmail
    if (((operation === 'create' && doc.source === 'online') || modified) && notify) {
      const adminUrl = `${serverUrl()}/admin/collections/reservations/${doc.id}`
      await req.payload.sendEmail({ to: notify, ...staffEmail(doc, tenant.name, adminUrl, modified) })
    }
  } catch (err) {
    // Never lose a booking because the mail server is down.
    req.payload.logger.error({ err, reservation: doc.id }, 'Reservation email failed')
  }
  return doc
}

const holdsTable = (status?: string | null) => (HOLDS_TABLE as readonly string[]).includes(status ?? '')
const offerSeats = (r: Pick<Reservation, 'tenant' | 'day' | 'time'>, req: Parameters<CollectionAfterDeleteHook>[0]['req']) =>
  req.payload.jobs.queue({ task: 'offerWaitlist', input: { tenant: relId(r.tenant)!, day: r.day, time: r.time }, req })

/**
 * Seats freed at a slot (cancelled, declined, no-show, moved or fewer covers) go to the waitlist.
 * Queued in the same transaction, so the job only runs once the change is committed and visible.
 */
const releaseSeats: CollectionAfterChangeHook<Reservation> = async ({ doc, previousDoc, operation, req }) => {
  if (operation !== 'update' || !previousDoc || !holdsTable(previousDoc.status)) return doc
  const moved = doc.day !== previousDoc.day || doc.time !== previousDoc.time
  if (!holdsTable(doc.status) || moved || doc.partySize < previousDoc.partySize) await offerSeats(previousDoc, req)
  return doc
}

const releaseSeatsOnDelete: CollectionAfterDeleteHook<Reservation> = async ({ doc, req }) => {
  if (holdsTable(doc.status)) await offerSeats(doc, req)
}

/** Secret calendar feed: GET /api/reservations/ical?token=... */
const icalEndpoint: Endpoint = {
  path: '/ical',
  method: 'get',
  handler: async (req) => {
    const token = req.searchParams.get('token') ?? ''
    if (token.length < 20) return new Response('Not found', { status: 404 })

    const settings = await req.payload.find({
      collection: 'restaurant-settings',
      where: { 'reservations.icalToken': { equals: token } },
      limit: 1,
      depth: 1,
    })
    const setting = settings.docs[0]
    const tenant = setting && typeof setting.tenant === 'object' ? setting.tenant : undefined
    if (!tenant) return new Response('Not found', { status: 404 })

    const { docs } = await req.payload.find({
      collection: 'reservations',
      where: {
        tenant: { equals: tenant.id },
        status: { in: ['pending', 'confirmed'] },
        startsAt: { greater_than_equal: new Date(Date.now() - DAY_MS).toISOString() },
      },
      sort: 'startsAt',
      limit: 1000,
      depth: 0,
    })
    const ics = buildIcs(
      tenant.name,
      docs.map((r) => ({
        uid: `reservation-${r.id}@restaurant-cms`,
        start: new Date(r.startsAt!),
        end: new Date(new Date(r.startsAt!).getTime() + 2 * 3_600_000),
        summary: `${r.name} – ${r.partySize} pers.${r.status === 'pending' ? ' (à confirmer)' : ''}`,
        description: [r.phone, r.notes].filter(Boolean).join('\n'),
      })),
    )
    return new Response(ics, {
      headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, no-store' },
    })
  },
}

export const Reservations: CollectionConfig = {
  slug: 'reservations',
  labels: { singular: 'Réservation', plural: 'Réservations' },
  admin: { group: 'Salle',
    hidden: hiddenBelow('staff'),
    useAsTitle: 'name',
    defaultColumns: ['day', 'time', 'name', 'partySize', 'status'],
    listSearchableFields: ['name', 'email', 'phone'],
  },
  // Most recent and upcoming first: history piles up over time.
  defaultSort: '-startsAt',
  access: {
    // Never public: guests book through the server action, which validates everything first.
    read: tenantRead(false),
    create: tenantCreate('staff'),
    update: tenantWrite('staff'),
    delete: tenantWrite('owner'),
  },
  endpoints: [icalEndpoint],
  hooks: {
    beforeChange: [enforceTenantRole('staff'), computeTimes],
    afterChange: [sendEmails, releaseSeats],
    afterDelete: [releaseSeatsOnDelete],
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'day', label: 'Date (AAAA-MM-JJ)', type: 'text', required: true, index: true, validate: validateDay },
        { name: 'time', label: 'Heure (HH:MM)', type: 'text', required: true, validate: validateTime },
        { name: 'partySize', label: 'Couverts', type: 'number', required: true, min: 1, max: 50 },
      ],
    },
    {
      name: 'status',
      label: 'Statut',
      type: 'select',
      required: true,
      index: true,
      defaultValue: 'confirmed',
      options: [
        { label: 'En attente', value: 'pending' },
        { label: 'Confirmée', value: 'confirmed' },
        { label: 'Refusée', value: 'declined' },
        { label: 'Annulée', value: 'cancelled' },
        { label: 'Arrivée', value: 'seated' },
        { label: 'Absent (no-show)', value: 'no-show' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'name', label: 'Nom', type: 'text', required: true, maxLength: 100 },
    {
      type: 'row',
      fields: [
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'phone', label: 'Téléphone', type: 'text', validate: validatePhone },
      ],
    },
    { name: 'notes', label: 'Remarque', type: 'textarea', maxLength: 500 },
    {
      name: 'locale',
      label: 'Langue du client',
      type: 'select',
      defaultValue: 'fr',
      options: LOCALES.map((value) => ({ label: LOCALE_LABELS[value], value })),
      admin: { position: 'sidebar' },
    },
    {
      name: 'source',
      label: 'Origine',
      type: 'select',
      defaultValue: 'staff',
      options: [
        { label: 'Site web', value: 'online' },
        { label: 'Saisie par l’équipe', value: 'staff' },
      ],
      admin: { position: 'sidebar', readOnly: true },
    },
    { name: 'startsAt', type: 'date', index: true, admin: { hidden: true } },
    { name: 'remindAt', type: 'date', index: true, admin: { hidden: true } },
    { name: 'reminderSentAt', label: 'Rappel envoyé le', type: 'date', admin: { position: 'sidebar', readOnly: true } },
    { name: 'anonymizedAt', label: 'Anonymisée le', type: 'date', admin: { position: 'sidebar', readOnly: true } },
  ],
}
