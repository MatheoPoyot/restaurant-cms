import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { isLocale, type Locale } from '@/i18n/locales'
import { getMessages, type Messages } from '@/i18n/messages'
import type { Media, Page, RestaurantSetting, Tenant } from '@/payload-types'

export type Site = {
  payload: Payload
  tenant: Tenant
  settings: RestaurantSetting
  locale: Locale
  t: Messages
  base: string
  navPages: Pick<Page, 'id' | 'title' | 'slug'>[]
}

/**
 * Everything a public page needs, or null (=> 404) if the restaurant is unknown, suspended or does
 * not publish this language. Every query runs with `overrideAccess: false` and no user, so the
 * collections' public access rules are the single source of truth for what visitors can read.
 */
export const getSite = cache(async (slug: string, locale: string): Promise<Site | null> => {
  if (!isLocale(locale)) return null
  const payload = await getPayload({ config })
  const { docs: tenants } = await payload.find({
    collection: 'tenants',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: false,
  })
  const tenant = tenants[0]
  if (!tenant) return null

  const [{ docs: settings }, { docs: navPages }] = await Promise.all([
    payload.find({
      collection: 'restaurant-settings',
      where: { tenant: { equals: tenant.id } },
      limit: 1,
      depth: 1,
      locale,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'pages',
      where: { tenant: { equals: tenant.id }, showInNav: { equals: true } },
      select: { title: true, slug: true },
      sort: 'order',
      limit: 10,
      locale,
      overrideAccess: false,
    }),
  ])
  const setting = settings[0]
  if (!setting || !setting.enabledLocales.includes(locale)) return null

  return { payload, tenant, settings: setting, locale, t: getMessages(locale), base: `/${tenant.slug}/${locale}`, navPages }
})

/** Payload returns either an id or the populated document; pages only care about the latter. */
export const asMedia = (value: number | Media | null | undefined): Media | undefined =>
  value && typeof value === 'object' ? value : undefined

