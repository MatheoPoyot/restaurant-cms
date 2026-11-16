import type { Weekday } from '@/fields/options'
import type { Dish, Menu, SetMenu } from '@/payload-types'
import { serverUrl } from '@/reservations/context'

import { asMedia, type Site } from './site'

const SCHEMA_DAYS: Record<Weekday, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
}

const absolute = (path?: string | null) => (path ? `${serverUrl()}${path}` : undefined)

/** schema.org Restaurant: lets search engines show hours, address and the booking link. */
export function restaurantJsonLd(site: Site) {
  const s = site.settings
  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: site.tenant.name,
    url: absolute(site.base),
    description: s.tagline ?? undefined,
    image: absolute(asMedia(s.cover)?.url),
    telephone: s.phone ?? undefined,
    email: s.email ?? undefined,
    address: s.address ?? undefined,
    geo: s.latitude != null && s.longitude != null ? { '@type': 'GeoCoordinates', latitude: s.latitude, longitude: s.longitude } : undefined,
    hasMenu: absolute(`${site.base}/menu`),
    acceptsReservations: Boolean(s.reservations?.enabled),
    openingHoursSpecification: (s.services ?? []).map((service) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: service.days.map((d) => SCHEMA_DAYS[d]),
      opens: service.opens,
      closes: service.closes,
    })),
  }
}

const dishItem = (dish: number | Dish) =>
  typeof dish === 'object'
    ? {
        '@type': 'MenuItem',
        name: dish.name,
        description: dish.description ?? undefined,
        offers: dish.prices.map((p) => ({ '@type': 'Offer', price: p.amount, priceCurrency: 'EUR', name: p.label ?? undefined })),
      }
    : null

export function menuJsonLd(site: Site, menus: Menu[], setMenus: SetMenu[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    name: site.t.menu.title,
    url: absolute(`${site.base}/menu`),
    hasMenuSection: [
      ...setMenus.map((m) => ({
        '@type': 'MenuSection',
        name: m.name,
        offers: { '@type': 'Offer', price: m.price, priceCurrency: 'EUR' },
      })),
      ...menus.map((menu) => ({
        '@type': 'MenuSection',
        name: menu.title,
        hasMenuSection: (menu.sections ?? []).map((section) => ({
          '@type': 'MenuSection',
          name: section.title,
          hasMenuItem: (section.dishes ?? []).map(dishItem).filter(Boolean),
        })),
      })),
    ],
  }
}
