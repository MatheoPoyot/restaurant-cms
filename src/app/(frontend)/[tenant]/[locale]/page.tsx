import { notFound } from 'next/navigation'

import { DefaultHome } from '@/components/site/home/DefaultHome'
import { HOME_LAYOUTS } from '@/components/site/home'
import type { HomeData } from '@/components/site/home/types'
import { servicesOnDay } from '@/lib/hours'
import { jsonLd } from '@/lib/jsonLd'
import { restaurantJsonLd } from '@/lib/schemaOrg'
import { asMedia, cityOf, directionsUrl, getSite } from '@/lib/site'
import type { Dish, Media } from '@/payload-types'
import { dayInZone } from '@/reservations/slots'

export const revalidate = 60

export default async function HomePage({ params }: { params: Promise<{ tenant: string; locale: string }> }) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { payload, settings: s } = site
  const query = { locale: site.locale, overrideAccess: false } as const
  const now = new Date()

  const [events, news, menus] = await Promise.all([
    payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'event' }, eventStart: { greater_than_equal: now.toISOString() } },
      sort: 'eventStart',
      limit: 3,
      depth: 0,
      ...query,
    }),
    payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'news' } },
      sort: '-publishedAt',
      limit: 3,
      depth: 1,
      ...query,
    }),
    // Depth 2: menu → dishes → their photo.
    payload.find({ collection: 'menus', where: { tenant: { equals: site.tenant.id } }, sort: 'order', limit: 1, depth: 2, ...query }),
  ])

  const signature = (menus.docs[0]?.sections ?? [])
    .flatMap((section) => section.dishes ?? [])
    .filter((d): d is Dish => typeof d === 'object' && d.available !== false)
    .slice(0, 6)
  const gallery = (s.gallery ?? []).filter((m): m is Media => typeof m === 'object')
  const data: HomeData = {
    site,
    now,
    events: events.docs,
    news: news.docs,
    signature,
    gallery,
    // The first gallery picture already illustrates « La maison »: the mosaic shows the others.
    mosaic: s.about && gallery[0] ? gallery.slice(1) : gallery,
    cover: asMedia(s.cover),
    booking: Boolean(s.reservations?.enabled),
    today: servicesOnDay(s.services ?? [], s.closures ?? [], dayInZone(now, s.timezone)),
    directions: directionsUrl(s),
    kicker: [s.cuisine, cityOf(s.address)].filter(Boolean).join(' · '),
  }
  // Each theme brings its own page structure; the others share the printed-menu layout.
  const Layout = HOME_LAYOUTS[s.theme ?? 'printed'] ?? DefaultHome

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(restaurantJsonLd(site)) }} />
      <Layout {...data} />
    </>
  )
}
