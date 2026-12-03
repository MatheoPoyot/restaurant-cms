import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionBeforeDeleteHook,
  CollectionConfig,
  Field,
} from 'payload'
import { Forbidden } from 'payload'

import { hiddenBelow, isSuperAdmin, relId, ROLES, tenantsWithRole } from '@/access/roles'
import type { User } from '@/payload-types'

type TenantRow = NonNullable<User['tenants']>[number]

/** Added to each row of the plugin's `tenants` array (see payload.config.ts). */
export const tenantRoleField: Field = {
  name: 'role',
  label: 'Rôle',
  type: 'select',
  required: true,
  defaultValue: 'staff',
  options: [
    { label: 'Personnel de salle', value: ROLES[0] },
    { label: 'Éditeur / manager', value: ROLES[1] },
    { label: 'Propriétaire', value: ROLES[2] },
  ],
}

const rowKey = (row: TenantRow) => `${relId(row.tenant)}:${row.role}`

/** Restaurants whose row was added, removed or had its role changed. */
export const changedTenantIds = (before: TenantRow[] = [], after: TenantRow[] = []): number[] => {
  const beforeKeys = new Set(before.map(rowKey))
  const afterKeys = new Set(after.map(rowKey))
  return [
    ...before.filter((row) => !afterKeys.has(rowKey(row))),
    ...after.filter((row) => !beforeKeys.has(rowKey(row))),
  ]
    .map((row) => relId(row.tenant))
    .filter((id): id is number => id !== undefined)
}

const userTenantIds = (user?: Pick<User, 'tenants'> | null) =>
  (user?.tenants ?? []).map((row) => relId(row.tenant)).filter((id): id is number => id !== undefined)

/**
 * Privilege-escalation guard (the multi-tenant plugin does not validate the users' tenants array):
 * - an owner only manages accounts that belong exclusively to restaurants they own,
 * - every membership added, removed or changed must be on a restaurant the actor owns,
 *   so nobody can attach themselves (or anyone) to another restaurant.
 */
const guardUserChanges: CollectionBeforeChangeHook<User> = ({ data, originalDoc, operation, req }) => {
  const actor = req.user as User | null
  if (!actor || isSuperAdmin(actor)) return data
  const owned = tenantsWithRole(actor, 'owner')
  const isSelf = operation === 'update' && originalDoc?.id === actor.id

  if (!isSelf && !userTenantIds(originalDoc).every((id) => owned.includes(id)))
    throw new Forbidden(req.t)

  if (data.tenants !== undefined) {
    const changed = changedTenantIds(originalDoc?.tenants ?? [], data.tenants ?? [])
    if (!changed.every((id) => owned.includes(id))) throw new Forbidden(req.t)
  }
  return data
}

const guardUserDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const actor = req.user as User | null
  if (!actor || isSuperAdmin(actor)) return
  const target = await req.payload.findByID({ collection: 'users', id, depth: 0, req })
  const owned = tenantsWithRole(actor, 'owner')
  if (target.id === actor.id || !userTenantIds(target).every((t) => owned.includes(t)))
    throw new Forbidden(req.t)
}

/**
 * The account created through Payload's "create first user" screen becomes the platform super-admin;
 * otherwise a fresh production database (no seed) would have nobody able to create restaurants.
 * Payload only allows that screen while the users table is empty.
 */
export const firstUserIsSuperAdmin: CollectionAfterChangeHook<User> = async ({ doc, operation, req }) => {
  if (operation !== 'create' || doc.isSuperAdmin) return doc
  const { totalDocs } = await req.payload.count({ collection: 'users', req })
  if (totalDocs !== 1) return doc
  return req.payload.update({ collection: 'users', id: doc.id, data: { isSuperAdmin: true }, req })
}

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Utilisateur', plural: 'Utilisateurs' },
  admin: { group: 'Restaurant', hidden: hiddenBelow('owner'), useAsTitle: 'email', defaultColumns: ['email', 'name', 'tenants'] },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
    tokenExpiration: 8 * 60 * 60,
    cookies: { secure: process.env.NODE_ENV === 'production', sameSite: 'Lax' },
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (isSuperAdmin(user)) return true
      const owned = tenantsWithRole(user, 'owner')
      const self = { id: { equals: user.id } }
      return owned.length ? { or: [self, { 'tenants.tenant': { in: owned } }] } : self
    },
    create: ({ req: { user } }) => isSuperAdmin(user) || tenantsWithRole(user, 'owner').length > 0,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (isSuperAdmin(user)) return true
      const owned = tenantsWithRole(user, 'owner')
      const self = { id: { equals: user.id } }
      return owned.length ? { or: [self, { 'tenants.tenant': { in: owned } }] } : self
    },
    delete: ({ req: { user } }) => {
      if (!user) return false
      if (isSuperAdmin(user)) return true
      const owned = tenantsWithRole(user, 'owner')
      return owned.length ? { 'tenants.tenant': { in: owned } } : false
    },
  },
  hooks: {
    beforeChange: [guardUserChanges],
    afterChange: [firstUserIsSuperAdmin],
    beforeDelete: [guardUserDelete],
  },
  fields: [
    { name: 'name', label: 'Nom', type: 'text' },
    {
      name: 'isSuperAdmin',
      label: 'Super-admin de la plateforme',
      type: 'checkbox',
      defaultValue: false,
      saveToJWT: true,
      access: {
        create: ({ req: { user } }) => isSuperAdmin(user as User),
        update: ({ req: { user } }) => isSuperAdmin(user as User),
      },
      admin: { position: 'sidebar' },
    },
  ],
}
