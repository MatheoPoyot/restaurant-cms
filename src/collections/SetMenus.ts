import type { CollectionConfig } from 'payload'

import { activeTenant, editorContentAccess, enforceTenantRole, hiddenBelow } from '@/access/roles'
import { validateDay } from '@/fields/validators'

export const SetMenus: CollectionConfig = {
  slug: 'set-menus',
  labels: { singular: 'Formule', plural: 'Formules' },
  admin: { group: 'Carte', hidden: hiddenBelow('editor'), useAsTitle: 'name', defaultColumns: ['name', 'price', 'validUntil'] },
  defaultSort: 'order',
  access: editorContentAccess(activeTenant),
  hooks: { beforeChange: [enforceTenantRole('editor')] },
  fields: [
    { name: 'name', label: 'Nom (ex. Menu du jour)', type: 'text', required: true, localized: true },
    { name: 'description', label: 'Description', type: 'textarea', localized: true },
    { name: 'price', label: 'Prix (€)', type: 'number', required: true, min: 0 },
    {
      name: 'courses',
      label: 'Plats au choix',
      type: 'array',
      labels: { singular: 'Étape', plural: 'Étapes' },
      fields: [
        { name: 'title', label: 'Étape (ex. Entrée)', type: 'text', required: true, localized: true },
        { name: 'choices', label: 'Choix', type: 'relationship', relationTo: 'dishes', hasMany: true },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'validFrom', label: 'Valable du (AAAA-MM-JJ)', type: 'text', validate: validateDay },
        { name: 'validUntil', label: 'Au (AAAA-MM-JJ)', type: 'text', validate: validateDay },
      ],
    },
    { name: 'order', label: 'Ordre d’affichage', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
  ],
}
