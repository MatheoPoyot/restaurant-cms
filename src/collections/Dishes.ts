import type { CollectionConfig } from 'payload'

import { activeTenant, editorContentAccess, enforceTenantRole, hiddenBelow } from '@/access/roles'
import { ALLERGENS, DIETS } from '@/fields/options'

const priceFields = [
  { name: 'label', label: 'Libellé (ex. Verre, Bouteille)', type: 'text', localized: true },
  // Display only, never used in arithmetic, so a decimal number is enough.
  { name: 'amount', label: 'Prix (€)', type: 'number', required: true, min: 0 },
] as const

export const Dishes: CollectionConfig = {
  slug: 'dishes',
  labels: { singular: 'Plat', plural: 'Plats' },
  admin: { group: 'Carte', hidden: hiddenBelow('editor'), useAsTitle: 'name', defaultColumns: ['name', 'available', 'updatedAt'] },
  access: editorContentAccess(activeTenant),
  hooks: { beforeChange: [enforceTenantRole('editor')] },
  fields: [
    { name: 'name', label: 'Nom', type: 'text', required: true, localized: true },
    { name: 'description', label: 'Description', type: 'textarea', localized: true },
    { name: 'image', label: 'Photo', type: 'upload', relationTo: 'media' },
    {
      name: 'prices',
      label: 'Prix',
      type: 'array',
      labels: { singular: 'Prix', plural: 'Prix' },
      minRows: 1,
      required: true,
      fields: [{ type: 'row', fields: [...priceFields] }],
    },
    {
      name: 'extras',
      label: 'Suppléments',
      type: 'array',
      labels: { singular: 'Supplément', plural: 'Suppléments' },
      fields: [{ type: 'row', fields: [...priceFields] }],
    },
    { name: 'allergens', label: 'Allergènes', type: 'select', hasMany: true, options: [...ALLERGENS] },
    { name: 'diets', label: 'Régimes', type: 'select', hasMany: true, options: [...DIETS] },
    {
      name: 'available',
      label: 'Disponible',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar', description: 'Décochez pour masquer le plat sans le supprimer.' },
    },
  ],
}
