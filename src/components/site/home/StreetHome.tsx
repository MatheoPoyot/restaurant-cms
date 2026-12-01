import { ArrowRight, Clock, MapPin, Phone } from 'lucide-react'
import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { OpenStatus } from '@/components/site/OpenStatus'
import { EventRow, NewsCard } from '@/components/site/PostItems'
import { SectionHeading } from '@/components/site/SectionHeading'
import { formatPrice } from '@/lib/format'
import { asMedia, cityOf, statusText, telHref } from '@/lib/site'

import { smCols } from './shared'
import type { HomeData } from './types'

const TILT = ['-rotate-1', 'rotate-2', 'rotate-1', '-rotate-2'] as const

/** Street theme, neo-brutalist: color-block hero, tape band, chunky photo cards with price stickers. */
export function StreetHome({ site, now, events, news, signature, gallery, mosaic, cover, booking, today, directions, kicker }: HomeData) {
  const { settings: s, t, base } = site
  const status = statusText(site, now)
  // An even number of cards keeps the 2-column phone grid full.
  const cards = signature.slice(0, signature.length >= 6 ? 6 : 4)
  const tape = [s.cuisine, s.tagline, cityOf(s.address)].filter(Boolean)

  return (
    <div className="sections pb-16 sm:pb-24">
      <section
        aria-labelledby="hero"
        className="border-b-[3px] border-ink bg-brand text-brand-contrast [&_:focus-visible]:outline-brand-contrast"
      >
        <div className="container-site grid gap-10 py-10 sm:py-14 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-20">
          <div className="lg:col-span-7">
            {kicker ? <p className="kicker">{kicker}</p> : null}
            <h1 id="hero" className="mt-3 text-[clamp(3.5rem,17vw,9.5rem)] leading-[0.85]">
              {site.tenant.name}
            </h1>
            {s.tagline ? <p className="mt-6 max-w-xl text-xl font-semibold sm:text-2xl">{s.tagline}</p> : null}
            <OpenStatus status={status} className="mt-5" />
            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              {booking ? (
                <Link href={`${base}/book`} className="btn hidden bg-paper! text-ink! lg:inline-flex">
                  {t.bookCta}
                </Link>
              ) : null}
              <Link href={`${base}/menu`} className="btn-outline">
                {t.nav.menu} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
          {cover ? (
            <div className="lg:col-span-5">
              <div className="street-card rotate-2 overflow-hidden">
                <MediaImage media={cover} size="hero" sizes="(min-width: 1024px) 40vw, 100vw" priority className="aspect-[4/3] w-full object-cover lg:aspect-[4/5]" />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {tape.length ? (
        // Static on purpose: an endless marquee would need a pause control (WCAG 2.2.2).
        <div aria-hidden className="overflow-hidden py-6">
          <p className="street-tape -mx-4 -rotate-2 py-3 font-display text-2xl whitespace-nowrap uppercase sm:text-3xl">
            {[...tape, ...tape, ...tape].map((item, i) => (
              <span key={i} className="mx-5">
                {item} <span className="ml-5">✕</span>
              </span>
            ))}
          </p>
        </div>
      ) : null}

      <ul aria-label={t.info.title} className="container-site mt-6 grid gap-5 sm:grid-cols-3">
        <li>
          <Link href={`${base}/info`} className="street-tile bg-surface">
            <Clock aria-hidden className="size-6 shrink-0" />
            <span>
              <span className="kicker block">{t.info.today}</span>
              <span className="font-semibold tabular-nums">{today.length ? today.map((sv) => `${sv.opens}–${sv.closes}`).join(' · ') : t.info.closedDay}</span>
            </span>
          </Link>
        </li>
        {directions ? (
          <li>
            <a href={directions} rel="noopener" className="street-tile bg-brand text-brand-contrast focus-visible:outline-ink">
              <MapPin aria-hidden className="size-6 shrink-0" />
              <span className="min-w-0">
                <span className="kicker block">{t.actions.directions}</span>
                <span className="block truncate font-semibold">{s.address?.split('\n')[0]}</span>
              </span>
            </a>
          </li>
        ) : null}
        {s.phone ? (
          <li>
            <a href={telHref(s.phone)} className="street-tile bg-ink text-paper">
              <Phone aria-hidden className="size-6 shrink-0" />
              <span>
                <span className="kicker block">{t.actions.call}</span>
                <span className="font-semibold tabular-nums">{s.phone}</span>
              </span>
            </a>
          </li>
        ) : null}
      </ul>

      {cards.length ? (
        <section aria-labelledby="taste" className="container-site mt-16 sm:mt-24">
          <SectionHeading id="taste" title={t.home.taste} more={{ href: `${base}/menu`, label: t.seeAll }} />
          <ul className={`mt-10 grid grid-cols-2 gap-4 sm:gap-6 ${cards.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
            {cards.map((d) => {
              const photo = asMedia(d.image)
              return (
                <li key={d.id} className="street-card group relative flex flex-col overflow-hidden bg-surface">
                  {photo ? (
                    <MediaImage media={photo} size="card" sizes="(min-width: 1024px) 25vw, 50vw" className="img-zoom aspect-square w-full border-b-[3px] border-ink object-cover" />
                  ) : null}
                  <div className="p-3 sm:p-5">
                    <h3 className="dish-name text-2xl sm:text-3xl">
                      <Link href={`${base}/menu`} className="after:absolute after:inset-0">
                        {d.name}
                      </Link>
                    </h3>
                    {d.description ? <p className="mt-1 line-clamp-2 text-sm text-ink-soft sm:text-base">{d.description}</p> : null}
                  </div>
                  <p className="street-sticker absolute top-2 right-2 sm:top-3 sm:right-3">{formatPrice(d.prices[0]?.amount ?? 0, site.locale)}</p>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {s.about ? (
        <section aria-labelledby="about" className="container-site mt-16 sm:mt-24">
          <div className="street-card grid overflow-hidden bg-surface lg:grid-cols-2">
            {gallery[0] ? (
              <MediaImage media={gallery[0]} size="card" sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[4/3] size-full border-b-[3px] border-ink object-cover lg:border-r-[3px] lg:border-b-0" />
            ) : null}
            <div className="p-6 sm:p-10">
              <h2 id="about" className="text-[clamp(2.25rem,8vw,3.5rem)]">
                {t.home.about}
              </h2>
              <p className="dropcap mt-6 text-lg leading-relaxed whitespace-pre-line">{s.about}</p>
            </div>
          </div>
        </section>
      ) : null}

      {events.length ? (
        <section aria-labelledby="events" className="container-site mt-16 sm:mt-24">
          <SectionHeading id="events" title={t.upcomingEvents} more={{ href: `${base}/news`, label: t.seeAll }} />
          <ul className="street-card mt-8 divide-y-[3px] divide-ink bg-surface px-5 sm:px-8">
            {events.map((post) => (
              <EventRow key={post.id} post={post} site={site} />
            ))}
          </ul>
        </section>
      ) : null}

      {news.length ? (
        <section aria-labelledby="news" className="container-site mt-16 sm:mt-24">
          <SectionHeading id="news" title={t.latestNews} more={{ href: `${base}/news`, label: t.seeAll }} />
          <div className="mt-8 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
            {news.map((post) => (
              <NewsCard key={post.id} post={post} site={site} featured={news.length === 1} />
            ))}
          </div>
        </section>
      ) : null}

      {mosaic.length ? (
        <section aria-labelledby="gallery" className="container-site mt-16 sm:mt-24">
          <SectionHeading id="gallery" title={t.home.gallery} more={{ href: `${base}/info`, label: t.seeAll }} />
          <ul className={`mt-10 grid grid-cols-2 gap-5 sm:gap-8 ${smCols(mosaic.length)}`}>
            {mosaic.slice(0, 4).map((m, i) => (
              <li key={m.id} className={`street-card overflow-hidden ${TILT[i % TILT.length]}`}>
                <MediaImage media={m} size="card" sizes="(min-width: 640px) 33vw, 50vw" className="aspect-square w-full object-cover" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {booking ? (
        <section aria-labelledby="book-cta" className="container-site mt-20 sm:mt-28">
          <div className="street-card bg-brand px-6 py-12 text-center text-brand-contrast sm:py-16 [&_:focus-visible]:outline-brand-contrast">
            <h2 id="book-cta" className="text-[clamp(2.5rem,10vw,5rem)]">
              {t.book.title}
            </h2>
            <OpenStatus status={status} className="mt-4 justify-center" />
            <p className="mt-8">
              <Link href={`${base}/book`} className="btn bg-paper! text-ink!">
                {t.bookCta} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </p>
          </div>
        </section>
      ) : null}
    </div>
  )
}
