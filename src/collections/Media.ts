import path from 'path'

import type { CollectionConfig } from 'payload'

import { activeTenant, editorContentAccess, enforceTenantRole, hiddenBelow } from '@/access/roles'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Image', plural: 'Images' },
  admin: { group: 'Contenu', hidden: hiddenBelow('editor') },
  access: editorContentAccess(activeTenant),
  hooks: { beforeChange: [enforceTenantRole('editor')] },
  upload: {
    // Absolute in Docker (a mounted volume); defaults to ./media at the project root in dev.
    staticDir: process.env.MEDIA_DIR || path.resolve(process.cwd(), 'media'),
    // No SVG: an uploaded SVG can carry scripts (stored XSS).
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
    resizeOptions: { width: 2000, withoutEnlargement: true },
    formatOptions: { format: 'webp', options: { quality: 80 } },
    imageSizes: [
      { name: 'thumbnail', width: 400, formatOptions: { format: 'webp' } },
      { name: 'card', width: 800, formatOptions: { format: 'webp' } },
      { name: 'hero', width: 1600, formatOptions: { format: 'webp' } },
    ],
  },
  fields: [
    {
      name: 'alt',
      label: 'Texte alternatif',
      type: 'text',
      required: true,
      localized: true,
      admin: { description: 'Décrit l’image pour les lecteurs d’écran et le référencement.' },
    },
  ],
}
