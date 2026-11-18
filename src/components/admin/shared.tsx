import { DefaultTemplate } from '@payloadcms/next/templates'
import { getTenantFromCookie } from '@payloadcms/plugin-multi-tenant/utilities'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { isSuperAdmin, type Role, tenantsWithRole } from '@/access/roles'
import type { User } from '@/payload-types'

export type AdminUser = User & { collection: 'users' }

/** Logged-in user of a custom admin view, or a redirect to the login page. */
export function requireUser({ initPageResult }: AdminViewServerProps, path: string): AdminUser {
  const user = initPageResult.req.user as AdminUser | null
  if (!user) redirect(`/admin/login?redirect=${encodeURIComponent(path)}`)
  return user
}

/** The restaurant picked in the sidebar selector, if the user has at least `min` there. */
export async function currentTenant({ initPageResult }: AdminViewServerProps, user: AdminUser, min: Role): Promise<number | undefined> {
  const { req } = initPageResult
  const allowed = isSuperAdmin(user)
    ? (await req.payload.find({ collection: 'tenants', depth: 0, pagination: false, user, overrideAccess: false })).docs.map((t) => t.id)
    : tenantsWithRole(user, min)
  const selected = getTenantFromCookie(req.headers, 'number')
  return typeof selected === 'number' && allowed.includes(selected) ? selected : allowed[0]
}

/** Payload's admin chrome (sidebar, header) around a custom view. */
export function AdminPage({ props, user, className, children }: { props: AdminViewServerProps; user: AdminUser; className: string; children: ReactNode }) {
  const { initPageResult, params, searchParams } = props
  const { req, permissions, locale, visibleEntities } = initPageResult
  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter className={className}>{children}</Gutter>
    </DefaultTemplate>
  )
}
