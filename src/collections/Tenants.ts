import type { CollectionBeforeDeleteHook, CollectionConfig } from 'payload'

import { hiddenBelow, isSuperAdmin, relId } from '@/access/roles'

// Restaurants are served at /<slug>, so a slug must never shadow an app route or a root file.
export const RESERVED_TENANT_SLUGS = [
  'admin',
  'api',
  'media',
  'next',
  'preview',
  '_next',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
]

export const validateTenantSlug = (value: unknown): true | string => {
  if (typeof value !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value))
    return 'Uniquement des minuscules, chiffres et tirets (ex. le-petit-bistrot).'
  if (RESERVED_TENANT_SLUGS.includes(value)) return 'Ce slug est réservé.'
  return true
}

/** Collections whose documents belong to one restaurant (multi-tenant plugin), in safe deletion order. */
export const TENANT_SCOPED = [
  'waitlist', // references reservations: deleted first
  'reservations',
  'posts',
  'pages',
  'set-menus',
  'menus',
  'dishes',
  'restaurant-settings',
  'media',
] as const

/**
 * Deleting a restaurant deletes its content and memberships first. The plugin's own cleanup runs
 * after the row is gone, which Postgres refuses (users_tenants.tenant_id is NOT NULL).
 */
const cleanupBeforeDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const tenantId = Number(id)
  for (const collection of TENANT_SCOPED) {
    await req.payload.delete({ collection, where: { tenant: { equals: tenantId } }, req })
  }
  const { docs } = await req.payload.find({
    collection: 'users',
    where: { 'tenants.tenant': { equals: tenantId } },
    depth: 0,
    pagination: false,
    req,
  })
  for (const user of docs) {
    await req.payload.update({
      collection: 'users',
      id: user.id,
      data: { tenants: (user.tenants ?? []).filter((row) => relId(row.tenant) !== tenantId) },
      req,
    })
  }
}

export const Tenants: CollectionConfig = {
  slug: 'tenants',
  labels: { singular: 'Restaurant', plural: 'Restaurants' },
  admin: { group: 'Plateforme', hidden: hiddenBelow('super-admin'), useAsTitle: 'name', defaultColumns: ['name', 'slug', 'status'] },
  access: {
    // Logged-in users are further limited to their own restaurants by the multi-tenant plugin.
    read: ({ req: { user } }) => (user ? true : { status: { equals: 'active' } }),
    create: ({ req: { user } }) => isSuperAdmin(user),
    update: ({ req: { user } }) => isSuperAdmin(user),
    delete: ({ req: { user } }) => isSuperAdmin(user),
  },
  hooks: { beforeDelete: [cleanupBeforeDelete] },
  fields: [
    { name: 'name', label: 'Nom', type: 'text', required: true },
    {
      name: 'slug',
      label: 'Adresse du site (slug)',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: validateTenantSlug,
      admin: { description: 'Le site public sera accessible sur /<slug>.' },
    },
    {
      name: 'status',
      label: 'Statut',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Actif', value: 'active' },
        { label: 'Suspendu', value: 'suspended' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
