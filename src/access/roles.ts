import type { Access, CollectionBeforeChangeHook, Where } from 'payload'
import { Forbidden } from 'payload'

import type { User } from '@/payload-types'

// Ordered from least to most powerful: a higher role includes every right of the lower ones.
export const ROLES = ['staff', 'editor', 'owner'] as const
export type Role = (typeof ROLES)[number]

type Rel = number | { id: number } | null | undefined
export const relId = (value: Rel): number | undefined =>
  value && typeof value === 'object' ? value.id : (value ?? undefined)

export const isSuperAdmin = (user?: User | null): boolean => Boolean(user?.isSuperAdmin)

/** IDs of the restaurants where `user` has at least the `min` role. */
export const tenantsWithRole = (user: User | null | undefined, min: Role): number[] =>
  (user?.tenants ?? [])
    .filter((row) => ROLES.indexOf(row.role) >= ROLES.indexOf(min))
    .map((row) => relId(row.tenant))
    .filter((id): id is number => id !== undefined)

/** Public visitors only see content of active restaurants. */
export const activeTenant: Where = { 'tenant.status': { equals: 'active' } }

/**
 * Read access for restaurant-scoped content.
 * Anonymous visitors get `publicWhere` (or nothing), staff see their restaurants.
 * The multi-tenant plugin additionally ANDs `tenant in <user's restaurants>` for logged-in users.
 */
export const tenantRead =
  (publicWhere: Where | false): Access =>
  ({ req: { user } }) => {
    if (!user) return publicWhere
    if (isSuperAdmin(user)) return true
    const ids = tenantsWithRole(user, 'staff')
    return ids.length ? { tenant: { in: ids } } : false
  }

/** Update/delete access: documents of restaurants where the user has at least `min`. */
export const tenantWrite =
  (min: Role): Access =>
  ({ req: { user } }) => {
    if (!user) return false
    if (isSuperAdmin(user)) return true
    const ids = tenantsWithRole(user, min)
    return ids.length ? { tenant: { in: ids } } : false
  }

/** Create access only says "may create somewhere"; `enforceTenantRole` checks the final tenant. */
export const tenantCreate =
  (min: Role): Access =>
  ({ req: { user } }) =>
    isSuperAdmin(user) || tenantsWithRole(user, min).length > 0

/**
 * The plugin checks that the tenant is one the user belongs to, not which role they have there.
 * This runs after defaults are applied, so it sees the real tenant even when the client omitted it.
 */
export const enforceTenantRole =
  (min: Role): CollectionBeforeChangeHook =>
  ({ data, originalDoc, req: { user } }) => {
    // No user: anonymous requests were already refused by create/update access, so this is trusted
    // server code (seed, jobs, the public reservation action).
    if (!user || isSuperAdmin(user)) return data
    const tenant = relId(data.tenant ?? originalDoc?.tenant)
    if (tenant === undefined || !tenantsWithRole(user, min).includes(tenant)) throw new Forbidden()
    return data
  }

/** Published drafts of active restaurants (collections with `versions.drafts`). */
export const publishedInActiveTenant: Where = { and: [activeTenant, { _status: { equals: 'published' } }] }

/** Standard access for content edited by editors and owners. */
export const editorContentAccess = (publicWhere: Where | false) => ({
  read: tenantRead(publicWhere),
  create: tenantCreate('editor'),
  update: tenantWrite('editor'),
  delete: tenantWrite('editor'),
})

/**
 * Admin sidebar and dashboard: show a collection only to users who work with it, i.e. who have at
 * least `min` in some restaurant (super-admins see everything). Display only: the access rules above
 * still decide what can be read or written, through the admin and the API alike.
 */
export const hiddenBelow =
  (min: Role | 'super-admin') =>
  ({ user }: { user: unknown }): boolean => {
    const u = user as User | null
    if (isSuperAdmin(u)) return false
    return min === 'super-admin' || tenantsWithRole(u, min).length === 0
  }
