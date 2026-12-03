import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'

import { enforceTenantRole, hiddenBelow, relId, tenantRead, tenantWrite } from '@/access/roles'
import { offerEmail } from '@/email/reservationEmail'
import { validateDay, validateTime } from '@/fields/validators'
import { LOCALE_LABELS, LOCALES } from '@/i18n/locales'
import type { Waitlist as WaitlistEntry } from '@/payload-types'
import { loadTenantContext, serverUrl } from '@/reservations/context'
import { claimToken } from '@/reservations/token'

/** E-mails the guest when a table is offered to them (status → offered). */
const emailOffer: CollectionAfterChangeHook<WaitlistEntry> = async ({ doc, previousDoc, req }) => {
  if (doc.status !== 'offered' || previousDoc?.status === 'offered') return doc
  try {
    const { tenant } = await loadTenantContext(req, relId(doc.tenant)!)
    const claimUrl = `${serverUrl()}/${tenant.slug}/${doc.locale ?? 'fr'}/book/claim?token=${claimToken(doc.id)}`
    await req.payload.sendEmail({ to: doc.email, ...offerEmail(doc, tenant.name, claimUrl) })
  } catch (err) {
    req.payload.logger.error({ err, entry: doc.id }, 'Waitlist offer email failed')
  }
  return doc
}

export const Waitlist: CollectionConfig = {
  slug: 'waitlist',
  labels: { singular: 'Demande en attente', plural: 'Liste d’attente' },
  admin: { group: 'Salle',
    hidden: hiddenBelow('staff'),
    useAsTitle: 'name',
    defaultColumns: ['day', 'time', 'partySize', 'name', 'status'],
  },
  defaultSort: 'createdAt',
  access: {
    // Never public: guests join through a server action that validates everything first.
    read: tenantRead(false),
    create: () => false,
    update: tenantWrite('staff'),
    delete: tenantWrite('owner'),
  },
  hooks: {
    beforeChange: [enforceTenantRole('staff')],
    afterChange: [emailOffer],
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'day', label: 'Date (AAAA-MM-JJ)', type: 'text', required: true, index: true, validate: validateDay },
        { name: 'time', label: 'Heure souhaitée', type: 'text', required: true, validate: validateTime },
        { name: 'partySize', label: 'Couverts', type: 'number', required: true, min: 1, max: 50 },
      ],
    },
    {
      name: 'status',
      label: 'Statut',
      type: 'select',
      required: true,
      index: true,
      defaultValue: 'waiting',
      options: [
        { label: 'En attente', value: 'waiting' },
        { label: 'Place proposée', value: 'offered' },
        { label: 'Réservée', value: 'booked' },
        { label: 'Expirée', value: 'expired' },
        { label: 'Annulée', value: 'cancelled' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'name', label: 'Nom', type: 'text', required: true, maxLength: 100 },
    { name: 'email', label: 'Email', type: 'email', required: true },
    {
      name: 'locale',
      label: 'Langue du client',
      type: 'select',
      defaultValue: 'fr',
      options: LOCALES.map((value) => ({ label: LOCALE_LABELS[value], value })),
      admin: { position: 'sidebar' },
    },
    { name: 'offerExpiresAt', label: 'Place gardée jusqu’à', type: 'date', index: true, admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'reservation', label: 'Réservation créée', type: 'relationship', relationTo: 'reservations', admin: { position: 'sidebar', readOnly: true } },
  ],
}
