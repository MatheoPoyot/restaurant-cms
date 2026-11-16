import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { isLocale, type Locale } from '@/i18n/locales'
import { format, getMessages, type Messages } from '@/i18n/messages'
import { weekdayName } from '@/lib/format'
import { openingStatus } from '@/lib/hours'
import type { Media, Page, RestaurantSetting, Tenant } from '@/payload-types'
import { addDays, dayInZone, weekdayOf } from '@/reservations/slots'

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


export type NavLink = { href: string; label: string }

/** Main navigation of a restaurant site, in display order. */
export const navLinks = ({ t, base, settings, navPages }: Site): NavLink[] => [
  { href: base, label: t.nav.home },
  { href: `${base}/menu`, label: t.nav.menu },
  ...(settings.reservations?.enabled ? [{ href: `${base}/book`, label: t.nav.book }] : []),
  { href: `${base}/news`, label: t.nav.news },
  { href: `${base}/info`, label: t.nav.info },
  ...navPages.map((p) => ({ href: `${base}/${p.slug}`, label: p.title })),
]

/** "69001 Lyon" on the last address line → "Lyon". */
export const cityOf = (address?: string | null): string | undefined =>
  address?.trim().split('\n').pop()?.replace(/^\d{4,5}\s*/, '').trim() || undefined

/** "Ouvert · jusqu'à 14:30" / "Fermé · ouvre demain à 12:00", in the visitor's language. */
export function statusText(site: Site, now = new Date()): { open: boolean; label: string; detail?: string } {
  const { t, settings, locale } = site
  const status = openingStatus(settings.services ?? [], settings.closures ?? [], settings.timezone, now)
  if (status.open) return { open: true, label: t.status.open, detail: format(t.status.until, { time: status.until }) }
  if (!status.next) return { open: false, label: t.status.closed }
  const today = dayInZone(now, settings.timezone)
  const { day, time } = status.next
  const detail =
    day === today
      ? format(t.status.opensToday, { time })
      : day === addDays(today, 1)
        ? format(t.status.opensTomorrow, { time })
        : format(t.status.opensOn, { day: weekdayName(weekdayOf(day), locale), time })
  return { open: false, label: t.status.closed, detail }
}

/** Opens the phone's maps app with directions (universal link, iOS and Android). */
export const directionsUrl = ({ latitude, longitude, address }: RestaurantSetting): string | undefined =>
  latitude != null && longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
    : address
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address.replace(/\n/g, ', '))}`
      : undefined

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`
