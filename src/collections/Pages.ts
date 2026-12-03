import type { CollectionConfig, TextFieldSingleValidation } from 'payload'
import { slugField } from 'payload'
import { text } from 'payload/shared'

import { editorContentAccess, enforceTenantRole, hiddenBelow, publishedInActiveTenant } from '@/access/roles'
import { previewUrl } from '@/lib/preview'

// Pages live at /<restaurant>/<locale>/<slug>, next to these built-in routes.
export const RESERVED_PAGE_SLUGS = ['menu', 'book', 'news', 'info']

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  admin: { group: 'Contenu', hidden: hiddenBelow('editor'), livePreview: { url: previewUrl('') }, useAsTitle: 'title', defaultColumns: ['title', 'slug', 'showInNav', '_status'] },
  defaultSort: 'order',
  access: editorContentAccess(publishedInActiveTenant),
  hooks: { beforeChange: [enforceTenantRole('editor')] },
  // Autosave feeds the admin live preview while the editor types.
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 20 },
  indexes: [{ fields: ['tenant', 'slug'], unique: true }],
  fields: [
    { name: 'title', label: 'Titre', type: 'text', required: true, localized: true },
    slugField({
      disableUnique: true,
      overrides: (row) => {
        const slug = row.fields.find((f) => 'name' in f && f.name === 'slug')
        if (slug && slug.type === 'text')
          slug.validate = ((value, options) =>
            RESERVED_PAGE_SLUGS.includes(value as string)
              ? 'Ce slug est réservé.'
              : text(value, options)) satisfies TextFieldSingleValidation
        return row
      },
    }),
    { name: 'content', label: 'Contenu', type: 'richText', localized: true },
    { name: 'showInNav', label: 'Afficher dans le menu', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
    {
      name: 'showOnBooking',
      label: 'Afficher sur la page réservation',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'En encart sous le formulaire (ex. privatisation, groupes).' },
    },
    { name: 'order', label: 'Ordre', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
  ],
}
