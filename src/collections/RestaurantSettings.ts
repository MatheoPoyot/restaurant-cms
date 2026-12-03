import { randomBytes } from 'node:crypto'

import type { CollectionConfig, FieldAccess } from 'payload'

import { activeTenant, enforceTenantRole, hiddenBelow, isSuperAdmin, relId, tenantCreate, tenantRead, tenantsWithRole, tenantWrite } from '@/access/roles'
import { FONTS, THEMES, WEEKDAYS } from '@/fields/options'
import { validateCloses, validateDay, validateHexColor, validateLastSeating, validateTime, validateTimezone } from '@/fields/validators'
import { LOCALE_LABELS, LOCALES } from '@/i18n/locales'
import type { User } from '@/payload-types'

const localeOptions = LOCALES.map((value) => ({ label: LOCALE_LABELS[value], value }))

// Field access only returns booleans, so the role is checked against the document's restaurant.
const ownerOfDoc: FieldAccess = ({ req: { user }, doc }) =>
  isSuperAdmin(user as User) || tenantsWithRole(user as User, 'owner').includes(relId(doc?.tenant) ?? -1)
const staffOnly: FieldAccess = ({ req: { user } }) => Boolean(user)

export const RestaurantSettings: CollectionConfig = {
  slug: 'restaurant-settings',
  labels: { singular: 'Réglages du restaurant', plural: 'Réglages du restaurant' },
  admin: { group: 'Restaurant', hidden: hiddenBelow('owner'), useAsTitle: 'tagline' },
  access: {
    read: tenantRead(activeTenant),
    create: tenantCreate('owner'),
    update: tenantWrite('owner'),
    delete: ({ req: { user } }) => isSuperAdmin(user),
  },
  hooks: {
    beforeChange: [
      enforceTenantRole('owner'),
      ({ data, originalDoc }) => {
        // Clearing the token in the admin and saving issues a new secret calendar link.
        const sent = data.reservations && 'icalToken' in data.reservations
        const cleared = sent && !data.reservations.icalToken
        if (cleared || (!sent && !originalDoc?.reservations?.icalToken)) {
          data.reservations = { ...data.reservations, icalToken: randomBytes(24).toString('base64url') }
        }
        return data
      },
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Identité',
          fields: [
            {
              name: 'cuisine',
              label: 'Type de cuisine (ex. Bistrot lyonnais)',
              type: 'text',
              localized: true,
              maxLength: 60,
            },
            { name: 'tagline', label: 'Accroche', type: 'text', localized: true },
            { name: 'about', label: 'Présentation', type: 'textarea', localized: true },
            { name: 'logo', label: 'Logo', type: 'upload', relationTo: 'media' },
            { name: 'cover', label: 'Photo de couverture', type: 'upload', relationTo: 'media' },
            {
              name: 'primaryColor',
              label: 'Couleur principale',
              type: 'text',
              defaultValue: '#7c2d12',
              validate: validateHexColor,
            },
            {
              name: 'theme',
              label: 'Thème du site',
              type: 'select',
              required: true,
              defaultValue: 'printed',
              options: [...THEMES],
            },
            {
              name: 'font',
              label: 'Police des titres',
              type: 'select',
              defaultValue: 'playfair',
              options: [...FONTS],
            },
            { name: 'gallery', label: 'Galerie', type: 'upload', relationTo: 'media', hasMany: true },
          ],
        },
        {
          label: 'Contact',
          fields: [
            { name: 'address', label: 'Adresse', type: 'textarea' },
            { name: 'phone', label: 'Téléphone', type: 'text' },
            { name: 'email', label: 'Email public', type: 'email' },
            {
              type: 'row',
              fields: [
                { name: 'latitude', label: 'Latitude', type: 'number', min: -90, max: 90 },
                { name: 'longitude', label: 'Longitude', type: 'number', min: -180, max: 180 },
              ],
            },
          ],
        },
        {
          label: 'Horaires',
          fields: [
            {
              name: 'timezone',
              label: 'Fuseau horaire',
              type: 'text',
              required: true,
              defaultValue: 'Europe/Paris',
              validate: validateTimezone,
            },
            {
              name: 'services',
              label: 'Services',
              type: 'array',
              labels: { singular: 'Service', plural: 'Services' },
              fields: [
                { name: 'label', label: 'Nom (ex. Midi)', type: 'text', localized: true, required: true },
                { name: 'days', label: 'Jours', type: 'select', hasMany: true, required: true, options: [...WEEKDAYS] },
                {
                  type: 'row',
                  fields: [
                    { name: 'opens', label: 'Ouverture', type: 'text', required: true, validate: validateTime },
                    { name: 'lastSeating', label: 'Dernière réservation', type: 'text', required: true, validate: validateLastSeating },
                    {
                      name: 'closes',
                      label: 'Fermeture',
                      type: 'text',
                      required: true,
                      validate: validateCloses,
                      admin: { description: 'Avant l’ouverture = le lendemain (ex. 19:00 → 01:00).' },
                    },
                  ],
                },
              ],
            },
            {
              name: 'closures',
              label: 'Fermetures exceptionnelles',
              type: 'array',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'from', label: 'Du (AAAA-MM-JJ)', type: 'text', required: true, validate: validateDay },
                    { name: 'to', label: 'Au (AAAA-MM-JJ)', type: 'text', required: true, validate: validateDay },
                  ],
                },
                { name: 'reason', label: 'Motif', type: 'text', localized: true },
              ],
            },
          ],
        },
        {
          label: 'Langues',
          fields: [
            {
              name: 'enabledLocales',
              label: 'Langues du site',
              type: 'select',
              hasMany: true,
              required: true,
              defaultValue: ['fr'],
              options: localeOptions,
            },
            {
              name: 'defaultLocale',
              label: 'Langue par défaut',
              type: 'select',
              required: true,
              defaultValue: 'fr',
              options: localeOptions,
              validate: (value: unknown, { siblingData }: { siblingData: { enabledLocales?: string[] } }) =>
                siblingData.enabledLocales?.includes(value as string) || 'Doit faire partie des langues du site.',
            },
          ],
        },
        {
          label: 'Réservations',
          fields: [
            {
              name: 'reservations',
              type: 'group',
              label: false,
              fields: [
                { name: 'enabled', label: 'Réservation en ligne activée', type: 'checkbox', defaultValue: true },
                {
                  name: 'mode',
                  label: 'Mode',
                  type: 'radio',
                  required: true,
                  defaultValue: 'manual',
                  options: [
                    { label: 'Demande à valider par le restaurant', value: 'manual' },
                    { label: 'Confirmation automatique selon la capacité', value: 'auto' },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'slotMinutes',
                      label: 'Durée d’un créneau',
                      type: 'select',
                      required: true,
                      defaultValue: '30',
                      options: [
                        { label: '15 min', value: '15' },
                        { label: '30 min', value: '30' },
                        { label: '1 h', value: '60' },
                      ],
                    },
                    {
                      name: 'capacityPerSlot',
                      label: 'Couverts max par créneau',
                      type: 'number',
                      min: 1,
                      defaultValue: 20,
                      admin: { condition: (_, siblingData) => siblingData?.mode === 'auto' },
                    },
                    { name: 'maxPartySize', label: 'Couverts max par réservation', type: 'number', min: 1, max: 50, defaultValue: 8, required: true },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'minNoticeHours', label: 'Délai minimum (heures)', type: 'number', min: 0, defaultValue: 2, required: true },
                    { name: 'maxDaysAhead', label: 'Réservable jusqu’à (jours)', type: 'number', min: 1, max: 365, defaultValue: 60, required: true },
                  ],
                },
                {
                  name: 'notificationEmail',
                  label: 'Email qui reçoit les nouvelles réservations',
                  type: 'email',
                  access: { read: staffOnly },
                },
                {
                  name: 'icalToken',
                  label: 'Jeton du calendrier iCal',
                  type: 'text',
                  access: { read: ownerOfDoc },
                  admin: {
                    description:
                      'Lien d’abonnement : /api/reservations/ical?token=<jeton>. Videz ce champ puis enregistrez pour révoquer l’ancien lien.',
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
