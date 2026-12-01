import { ArrowRight, Clock, MapPin, Phone } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { MediaImage } from '@/components/MediaImage'
import { DishRow } from '@/components/site/DishRow'
import { OpenStatus } from '@/components/site/OpenStatus'
import { EventRow, NewsCard } from '@/components/site/PostItems'
import { SectionHeading } from '@/components/site/SectionHeading'
import { servicesOnDay } from '@/lib/hours'
import { jsonLd } from '@/lib/jsonLd'
import { restaurantJsonLd } from '@/lib/schemaOrg'
import { asMedia, cityOf, directionsUrl, getSite, statusText, telHref } from '@/lib/site'
import type { Dish, Media } from '@/payload-types'
import { dayInZone } from '@/reservations/slots'

export const revalidate = 60

export default async function HomePage({ params }: { params: Promise<{ tenant: string; locale: string }> }) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { payload, settings: s, t, base } = site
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
    .slice(0, 5)
  const gallery = (s.gallery ?? []).filter((m): m is Media => typeof m === 'object')
  const cover = asMedia(s.cover)
  // The first gallery picture already illustrates « La maison »: the mosaic shows the others.
  const mosaic = s.about && gallery[0] ? gallery.slice(1) : gallery
  const booking = s.reservations?.enabled
  const today = servicesOnDay(s.services ?? [], s.closures ?? [], dayInZone(now, s.timezone))
  const directions = directionsUrl(s)
  const kicker = [s.cuisine, cityOf(s.address)].filter(Boolean).join(' · ')

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(restaurantJsonLd(site)) }} />

      <section
        // Phones: hero + pinned booking bar fill exactly one screen, so nothing hides behind the bar.
        className={`on-dark relative isolate flex items-end overflow-hidden bg-night text-cream sm:min-h-[38rem] lg:min-h-[46rem] ${booking ? 'min-h-[calc(100svh-4rem-5.25rem)]' : 'min-h-[calc(100svh-4rem)]'}`}
      >
        {cover ? (
          <MediaImage media={cover} size="hero" sizes="100vw" priority className="absolute inset-0 -z-20 size-full object-cover" />
        ) : null}
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night via-night/60 to-night/10" />
        <div aria-hidden className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-night/85 via-night/45 to-transparent lg:block" />
        <div className="container-site pt-28 pb-10 sm:pb-16 lg:pb-20">
          {kicker ? <p className="kicker text-cream/80">{kicker}</p> : null}
          <h1 className="mt-4 text-[clamp(3.25rem,15vw,9rem)] leading-[0.88]">{site.tenant.name}</h1>
          {s.tagline ? <p className="mt-5 max-w-xl text-lg text-cream/90 sm:text-xl">{s.tagline}</p> : null}
          <OpenStatus status={statusText(site, now)} className="mt-6 text-[0.9375rem]" />
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {/* On phones the pinned bottom bar is the booking CTA: one primary action per screen. */}
            {booking ? (
              <Link href={`${base}/book`} className="btn hidden lg:inline-flex">
                {t.bookCta}
              </Link>
            ) : null}
            <Link href={`${base}/menu`} className="btn-outline">
              {t.nav.menu} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <section aria-label={t.info.title} className="border-b border-line bg-surface">
        <ul className="container-site grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <li>
            <Link href={`${base}/info`} className="flex min-h-18 items-center gap-4 py-4 transition hover:bg-paper/60 sm:px-6">
              <Clock aria-hidden className="size-5 shrink-0 text-brand-ink" />
              <span>
                <span className="kicker block text-ink-soft">{t.info.today}</span>
                <span className="font-semibold tabular-nums">
                  {today.length ? today.map((sv) => `${sv.opens}–${sv.closes}`).join(' · ') : t.info.closedDay}
                </span>
              </span>
            </Link>
          </li>
          {directions ? (
            <li>
              <a href={directions} rel="noopener" className="flex min-h-18 items-center gap-4 py-4 transition hover:bg-paper/60 sm:px-6">
                <MapPin aria-hidden className="size-5 shrink-0 text-brand-ink" />
                <span className="min-w-0">
                  <span className="kicker block text-ink-soft">{t.actions.directions}</span>
                  <span className="block truncate font-semibold">{s.address?.split('\n')[0]}</span>
                </span>
              </a>
            </li>
          ) : null}
          {s.phone ? (
            <li>
              <a href={telHref(s.phone)} className="flex min-h-18 items-center gap-4 py-4 transition hover:bg-paper/60 sm:px-6">
                <Phone aria-hidden className="size-5 shrink-0 text-brand-ink" />
                <span>
                  <span className="kicker block text-ink-soft">{t.actions.call}</span>
                  <span className="font-semibold tabular-nums">{s.phone}</span>
                </span>
              </a>
            </li>
          ) : null}
        </ul>
      </section>

      <div className="sections container-site space-y-20 py-16 sm:space-y-28 sm:py-24">
        {s.about ? (
          <section aria-labelledby="about" className="reveal grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <SectionHeading id="about" title={t.home.about} />
              <p className="dropcap mt-8 max-w-[60ch] text-lg leading-relaxed whitespace-pre-line sm:text-xl">{s.about}</p>
            </div>
            {gallery[0] ? (
              <MediaImage
                media={gallery[0]}
                size="card"
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="aspect-[4/5] w-full rounded-3xl object-cover sm:aspect-[16/10] lg:col-span-5 lg:aspect-[4/5]"
              />
            ) : null}
          </section>
        ) : null}

        {signature.length ? (
          <section aria-labelledby="taste" className="reveal">
            <SectionHeading id="taste" title={t.home.taste} more={{ href: `${base}/menu`, label: t.seeAll }} />
            <ul className="divide-y divide-line lg:columns-2 lg:gap-16 lg:divide-y-0 [&>li]:break-inside-avoid lg:[&>li]:border-b lg:[&>li]:border-line">
              {signature.map((dish) => (
                <DishRow key={dish.id} dish={dish} site={site} compact />
              ))}
            </ul>
          </section>
        ) : null}

        {events.docs.length ? (
          <section aria-labelledby="events" className="reveal">
            <SectionHeading id="events" title={t.upcomingEvents} more={{ href: `${base}/news`, label: t.seeAll }} />
            <ul className="divide-y divide-line">
              {events.docs.map((post) => (
                <EventRow key={post.id} post={post} site={site} />
              ))}
            </ul>
          </section>
        ) : null}

        {news.docs.length ? (
          <section aria-labelledby="news" className="reveal">
            <SectionHeading id="news" title={t.latestNews} more={{ href: `${base}/news`, label: t.seeAll }} />
            <div className="mt-8 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {news.docs.map((post) => (
                <NewsCard key={post.id} post={post} site={site} featured={news.docs.length === 1} />
              ))}
            </div>
          </section>
        ) : null}

        {mosaic.length > 1 ? (
          <section aria-labelledby="gallery" className="reveal">
            <SectionHeading id="gallery" title={t.home.gallery} more={{ href: `${base}/info`, label: t.seeAll }} />
            {/* Mosaic with a large first picture once there are enough of them, otherwise an even grid. */}
            <ul className={`mt-8 grid grid-cols-2 gap-3 sm:gap-4 ${mosaic.length >= 4 ? 'sm:grid-cols-4' : mosaic.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
              {mosaic.slice(0, 5).map((m, i) => {
                const big = i === 0 && mosaic.length >= 5
                // Odd count on the 2-column phone grid: the first picture takes the full width.
                const wide = !big && i === 0 && Math.min(mosaic.length, 5) % 2 === 1
                return (
                  <li key={m.id} className={big ? 'col-span-2 row-span-2' : wide ? 'col-span-2 sm:col-span-1' : ''}>
                    <MediaImage
                      media={m}
                      size={big ? 'hero' : 'card'}
                      sizes={big ? '(min-width: 640px) 50vw, 100vw' : '(min-width: 640px) 33vw, 50vw'}
                      className={`size-full rounded-2xl object-cover ${wide ? 'aspect-[2/1] sm:aspect-square' : 'aspect-square'}`}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}

        {booking ? (
          <section className="reveal rounded-3xl bg-brand px-6 py-12 text-center text-brand-contrast sm:px-12 sm:py-16 [&_:focus-visible]:outline-brand-contrast">
            <h2 className="text-[clamp(2.25rem,8vw,4rem)]">{t.book.title}</h2>
            <OpenStatus status={statusText(site, now)} className="mt-4 justify-center" />
            <p className="mt-8">
              <Link
                href={`${base}/book`}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-paper px-7 font-semibold text-ink transition hover:bg-surface active:scale-[0.98]"
              >
                {t.bookCta} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </p>
          </section>
        ) : null}
      </div>
    </>
  )
}
