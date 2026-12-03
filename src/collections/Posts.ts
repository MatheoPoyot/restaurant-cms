import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'

import { editorContentAccess, enforceTenantRole, hiddenBelow, publishedInActiveTenant } from '@/access/roles'
import { previewUrl } from '@/lib/preview'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Actu / événement', plural: 'Actus & événements' },
  admin: { group: 'Contenu', hidden: hiddenBelow('editor'), livePreview: { url: previewUrl('/news') }, useAsTitle: 'title', defaultColumns: ['title', 'kind', 'publishedAt', '_status'] },
  defaultSort: '-publishedAt',
  access: editorContentAccess(publishedInActiveTenant),
  hooks: { beforeChange: [enforceTenantRole('editor')] },
  // Autosave feeds the admin live preview while the editor types.
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 20 },
  // A slug only has to be unique inside one restaurant.
  indexes: [{ fields: ['tenant', 'slug'], unique: true }],
  fields: [
    { name: 'title', label: 'Titre', type: 'text', required: true, localized: true },
    slugField({ disableUnique: true }),
    {
      name: 'kind',
      label: 'Type',
      type: 'radio',
      required: true,
      defaultValue: 'news',
      options: [
        { label: 'Actualité', value: 'news' },
        { label: 'Événement', value: 'event' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      type: 'row',
      admin: { condition: (data) => data?.kind === 'event' },
      fields: [
        { name: 'eventStart', label: 'Début', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'eventEnd', label: 'Fin', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
    { name: 'excerpt', label: 'Résumé', type: 'textarea', localized: true },
    { name: 'cover', label: 'Image', type: 'upload', relationTo: 'media' },
    { name: 'content', label: 'Contenu', type: 'richText', localized: true },
    {
      name: 'publishedAt',
      label: 'Date de publication',
      type: 'date',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: { position: 'sidebar' },
    },
  ],
}
