import type { CollectionConfig } from 'payload'

import { activeTenant, editorContentAccess, enforceTenantRole, hiddenBelow } from '@/access/roles'
import { WEEKDAYS } from '@/fields/options'
import { validateTime } from '@/fields/validators'

export const Menus: CollectionConfig = {
  slug: 'menus',
  labels: { singular: 'Carte', plural: 'Cartes' },
  admin: { group: 'Carte', hidden: hiddenBelow('editor'), useAsTitle: 'title', defaultColumns: ['title', 'order', 'updatedAt'] },
  defaultSort: 'order',
  access: editorContentAccess(activeTenant),
  hooks: { beforeChange: [enforceTenantRole('editor')] },
  fields: [
    { name: 'title', label: 'Titre (ex. Carte du midi)', type: 'text', required: true, localized: true },
    { name: 'description', label: 'Description', type: 'textarea', localized: true },
    {
      type: 'collapsible',
      label: 'Quand cette carte est servie',
      admin: { description: 'Laisser vide = servie à tout moment.' },
      fields: [
        { name: 'days', label: 'Jours', type: 'select', hasMany: true, options: [...WEEKDAYS] },
        {
          type: 'row',
          fields: [
            { name: 'from', label: 'De', type: 'text', validate: validateTime },
            { name: 'until', label: 'À', type: 'text', validate: validateTime },
          ],
        },
      ],
    },
    {
      name: 'sections',
      label: 'Rubriques',
      type: 'array',
      labels: { singular: 'Rubrique', plural: 'Rubriques' },
      fields: [
        { name: 'title', label: 'Titre (ex. Entrées)', type: 'text', required: true, localized: true },
        { name: 'dishes', label: 'Plats', type: 'relationship', relationTo: 'dishes', hasMany: true },
      ],
    },
    { name: 'order', label: 'Ordre d’affichage', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
  ],
}
