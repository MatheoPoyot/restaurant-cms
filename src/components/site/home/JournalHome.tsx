import { ArrowRight, Clock, MapPin, Phone } from 'lucide-react'
import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { OpenStatus } from '@/components/site/OpenStatus'
import { EventRow, NewsCard } from '@/components/site/PostItems'
import { SectionHeading } from '@/components/site/SectionHeading'
import { asMedia, cityOf, statusText, telHref } from '@/lib/site'

import { priceLine, smCols } from './shared'
import type { HomeData } from './types'

const TILT = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2'] as const

/** Brasserie theme, "La Gazette": newspaper masthead, framed photo, chalkboard of the day, polaroids. */
export function JournalHome({ site, now, events, news, signature, gallery, mosaic, cover, booking, today, directions }: HomeData) {
  const { settings: s, t, base } = site
  const status = statusText(site, now)
  const dateLine = new Intl.DateTimeFormat(site.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: s.timezone }).format(now)
  const featured = signature.find((d) => asMedia(d.image))
  const featuredPhoto = asMedia(featured?.image)

  return (
    <div className="sections pb-16 sm:pb-24">
      <section aria-labelledby="masthead" className="container-site pt-6 text-center sm:pt-10">
        <div className="flex flex-col items-center justify-between gap-1 border-y border-ink py-2 text-sm sm:flex-row">
          <p className="first-letter:uppercase">{[cityOf(s.address), dateLine].filter(Boolean).join(' · ')}</p>
          <OpenStatus status={status} />
        </div>
        {s.cuisine ? <p className="kicker mt-8 text-brand-ink sm:mt-12">{s.cuisine}</p> : null}
        <h1 id="masthead" className="mt-3 text-[clamp(2.75rem,12vw,8rem)] leading-[0.92]">
          {site.tenant.name}
        </h1>
        {s.tagline ? <p className="journal-rule mx-auto mt-6 max-w-2xl py-3 text-lg italic sm:text-xl">{s.tagline}</p> : null}
      </section>

      {cover ? (
        <figure className="container-site mt-8 sm:mt-12">
          <div className="journal-frame">
            <MediaImage media={cover} size="hero" sizes="(min-width: 1152px) 1100px, 100vw" priority className="aspect-[4/3] w-full object-cover sm:aspect-[21/9]" />
          </div>
          <figcaption className="mt-2 text-center text-sm text-ink-soft italic">{cover.alt}</figcaption>
        </figure>
      ) : null}

      <div className="container-site mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        {/* On phones the pinned bottom bar is the booking CTA. */}
        {booking ? (
          <Link href={`${base}/book`} className="btn hidden lg:inline-flex">
            {t.bookCta}
          </Link>
        ) : null}
        <Link href={`${base}/menu`} className="btn-outline">
          {t.nav.menu} <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>

      <ul aria-label={t.info.title} className="container-site mt-12 grid divide-y divide-line border-y-4 border-double border-ink sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <li>
          <Link href={`${base}/info`} className="flex min-h-18 flex-col items-center justify-center gap-1 py-4 text-center hover:bg-surface">
            <span className="kicker inline-flex items-center gap-2 text-ink-soft">
              <Clock aria-hidden className="size-4" /> {t.info.today}
            </span>
            <span className="font-semibold tabular-nums">{today.length ? today.map((sv) => `${sv.opens}–${sv.closes}`).join(' · ') : t.info.closedDay}</span>
          </Link>
        </li>
        {directions ? (
          <li>
            <a href={directions} rel="noopener" className="flex min-h-18 flex-col items-center justify-center gap-1 py-4 text-center hover:bg-surface">
              <span className="kicker inline-flex items-center gap-2 text-ink-soft">
                <MapPin aria-hidden className="size-4" /> {t.actions.directions}
              </span>
              <span className="font-semibold">{s.address?.split('\n')[0]}</span>
            </a>
          </li>
        ) : null}
        {s.phone ? (
          <li>
            <a href={telHref(s.phone)} className="flex min-h-18 flex-col items-center justify-center gap-1 py-4 text-center hover:bg-surface">
              <span className="kicker inline-flex items-center gap-2 text-ink-soft">
                <Phone aria-hidden className="size-4" /> {t.actions.call}
              </span>
              <span className="font-semibold tabular-nums">{s.phone}</span>
            </a>
          </li>
        ) : null}
      </ul>

      {signature.length ? (
        <section aria-labelledby="slate" className="on-dark mt-16 border-y border-line bg-night text-cream sm:mt-24 dark:bg-surface">
          <div className="container-site grid gap-12 py-14 sm:py-20 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <p className="kicker text-cream/75 first-letter:uppercase">{dateLine}</p>
              <h2 id="slate" className="mt-3 text-[clamp(2.25rem,8vw,4rem)]">
                {t.home.taste}
              </h2>
              <ul className="mt-8">
                {signature.map((d) => (
                  <li key={d.id} className="border-b border-dashed border-cream/30 py-5">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="dish-name font-sans text-lg font-semibold sm:text-xl">{d.name}</h3>
                      <p className="shrink-0 font-semibold tabular-nums">{priceLine(d, site)}</p>
                    </div>
                    {d.description ? <p className="mt-1 text-cream/80">{d.description}</p> : null}
                  </li>
                ))}
              </ul>
              <Link href={`${base}/menu`} className="btn-outline mt-10">
                {t.seeAll} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
            {featuredPhoto && featured ? (
              <figure className="lg:col-span-5">
                <div className="border-[3px] border-double border-cream/60 p-2">
                  <MediaImage media={featuredPhoto} size="card" sizes="(min-width: 1024px) 40vw, 100vw" className="aspect-[4/3] w-full object-cover lg:aspect-[4/5]" />
                </div>
                <figcaption className="mt-2 text-center text-sm text-cream/80 italic">{featured.name}</figcaption>
              </figure>
            ) : null}
          </div>
        </section>
      ) : null}

      {s.about ? (
        <section aria-labelledby="about" className="container-site mt-16 sm:mt-24">
          <SectionHeading id="about" title={t.home.about} />
          <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start">
            <p className="journal-columns dropcap text-lg leading-relaxed whitespace-pre-line lg:col-span-8">{s.about}</p>
            {gallery[0] ? (
              <figure className="lg:col-span-4">
                <div className="journal-frame">
                  <MediaImage media={gallery[0]} size="card" sizes="(min-width: 1024px) 33vw, 100vw" className="aspect-[4/5] w-full object-cover" />
                </div>
                <figcaption className="mt-2 text-center text-sm text-ink-soft italic">{gallery[0].alt}</figcaption>
              </figure>
            ) : null}
          </div>
        </section>
      ) : null}

      {events.length || news.length ? (
        <div className={`container-site mt-16 grid gap-16 sm:mt-24 ${events.length && news.length ? 'lg:grid-cols-2 lg:gap-12' : ''}`}>
          {events.length ? (
            <section aria-labelledby="events">
              <SectionHeading id="events" title={t.upcomingEvents} more={{ href: `${base}/news`, label: t.seeAll }} />
              <ul className="divide-y divide-line">
                {events.map((post) => (
                  <EventRow key={post.id} post={post} site={site} />
                ))}
              </ul>
            </section>
          ) : null}
          {news.length ? (
            <section aria-labelledby="news">
              <SectionHeading id="news" title={t.latestNews} more={{ href: `${base}/news`, label: t.seeAll }} />
              <div className="mt-8 grid gap-10">
                {news.slice(0, 2).map((post) => (
                  <NewsCard key={post.id} post={post} site={site} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {mosaic.length ? (
        <section aria-labelledby="gallery" className="container-site mt-16 sm:mt-24">
          <SectionHeading id="gallery" title={t.home.gallery} more={{ href: `${base}/info`, label: t.seeAll }} />
          <ul className={`mt-10 grid grid-cols-2 gap-5 sm:gap-8 ${smCols(mosaic.length)}`}>
            {mosaic.slice(0, 4).map((m, i) => (
              <li key={m.id} className={`polaroid ${TILT[i % TILT.length]}`}>
                <MediaImage media={m} size="card" sizes="(min-width: 640px) 33vw, 50vw" className="aspect-square w-full object-cover" />
                <p className="mt-3 text-center text-sm italic">{m.alt}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {booking ? (
        <section aria-labelledby="book-cta" className="container-site mt-20 sm:mt-28">
          <div className="journal-coupon px-6 py-12 text-center sm:py-16">
            <h2 id="book-cta" className="text-[clamp(2.25rem,8vw,4rem)]">
              {t.book.title}
            </h2>
            <OpenStatus status={status} className="mt-4 justify-center" />
            <p className="mt-8">
              <Link href={`${base}/book`} className="btn">
                {t.bookCta} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </p>
          </div>
        </section>
      ) : null}
    </div>
  )
}
