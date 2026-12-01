import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { OpenStatus } from '@/components/site/OpenStatus'
import { EventRow, NewsCard } from '@/components/site/PostItems'
import { asMedia, statusText, telHref } from '@/lib/site'

import { priceLine, smCols } from './shared'
import type { HomeData } from './types'

/** Section title of the zen layout: a quiet label, a hairline, an optional link. */
function ZenHeading({ id, title, more }: { id: string; title: string; more?: { href: string; label: string } }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 id={id} className="text-[clamp(2rem,6vw,3.25rem)]">
        {title}
      </h2>
      {more ? (
        <Link href={more.href} className="group inline-flex min-h-11 shrink-0 items-center gap-1.5 text-ink-soft hover:text-ink">
          {more.label} <ArrowRight aria-hidden className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  )
}

/** Minimal theme, "Zen": split hero with a vertical label, numbered bowls, one big sentence, lots of air. */
export function ZenHome({ site, now, events, news, signature, gallery, cover, booking, today, directions, kicker }: HomeData) {
  const { settings: s, t, base } = site
  const status = statusText(site, now)

  return (
    <div>
      <section aria-labelledby="hero" className="container-site grid gap-10 pt-6 pb-16 sm:pt-14 lg:grid-cols-12 lg:items-end lg:gap-16 lg:pb-24">
        {cover ? (
          <div className="lg:order-2 lg:col-span-6">
            <MediaImage media={cover} size="hero" sizes="(min-width: 1024px) 50vw, 100vw" priority className="aspect-[4/3] w-full object-cover lg:aspect-[4/5]" />
          </div>
        ) : null}
        <div className="flex gap-8 lg:order-1 lg:col-span-6">
          {kicker ? <p className="kicker hidden text-brand-ink [writing-mode:vertical-rl] sm:block">{kicker}</p> : null}
          <div>
            {kicker ? <p className="kicker text-brand-ink sm:hidden">{kicker}</p> : null}
            <h1 id="hero" className="mt-3 text-[clamp(3rem,12vw,6.5rem)] leading-[0.95] sm:mt-0">
              {site.tenant.name}
            </h1>
            {s.tagline ? <p className="mt-6 max-w-md text-xl text-ink-soft">{s.tagline}</p> : null}
            <OpenStatus status={status} className="mt-6" />
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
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
        </div>
      </section>

      <dl aria-label={t.info.title} className="container-site grid border-y border-line sm:grid-cols-3">
        <div className="border-b border-line py-5 sm:border-b-0">
          <dt className="kicker text-ink-soft">{t.info.today}</dt>
          <dd className="mt-1 font-semibold tabular-nums">
            <Link href={`${base}/info`} className="inline-flex min-h-11 items-center hover:underline">
              {today.length ? today.map((sv) => `${sv.opens}–${sv.closes}`).join(' · ') : t.info.closedDay}
            </Link>
          </dd>
        </div>
        {directions ? (
          <div className="border-b border-line py-5 sm:border-b-0 sm:pl-8">
            <dt className="kicker text-ink-soft">{t.actions.directions}</dt>
            <dd className="mt-1 font-semibold">
              <a href={directions} rel="noopener" className="inline-flex min-h-11 items-center hover:underline">
                {s.address?.split('\n')[0]}
              </a>
            </dd>
          </div>
        ) : null}
        {s.phone ? (
          <div className="py-5 sm:pl-8">
            <dt className="kicker text-ink-soft">{t.actions.call}</dt>
            <dd className="mt-1 font-semibold tabular-nums">
              <a href={telHref(s.phone)} className="inline-flex min-h-11 items-center hover:underline">
                {s.phone}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>

      {signature.length ? (
        <section aria-labelledby="taste" className="container-site grid gap-8 py-16 sm:py-24 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <ZenHeading id="taste" title={t.home.taste} more={{ href: `${base}/menu`, label: t.seeAll }} />
          </div>
          <ol className="divide-y divide-line border-y border-line lg:col-span-8">
            {signature.map((d, i) => {
              const photo = asMedia(d.image)
              return (
                <li key={d.id} className="flex items-center gap-4 py-6 sm:gap-8">
                  <span aria-hidden className="hidden w-9 shrink-0 font-display text-2xl text-ink-soft tabular-nums sm:block">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {photo ? <MediaImage media={photo} size="thumbnail" sizes="112px" className="size-16 shrink-0 rounded-full object-cover sm:size-28" /> : null}
                  <div className="min-w-0 flex-1">
                    <h3 className="dish-name text-xl sm:text-2xl">{d.name}</h3>
                    {d.description ? <p className="mt-1 text-ink-soft">{d.description}</p> : null}
                  </div>
                  <p className="shrink-0 self-start pt-1 font-semibold tabular-nums">{priceLine(d, site)}</p>
                </li>
              )
            })}
          </ol>
        </section>
      ) : null}

      {s.about ? (
        <section aria-labelledby="about" className="bg-surface">
          <div className="container-site grid gap-6 py-20 sm:py-32 lg:grid-cols-12">
            <h2 id="about" className="kicker text-brand-ink lg:col-span-3 lg:pt-3">
              {t.home.about}
            </h2>
            <p className="font-display text-[clamp(1.75rem,4.5vw,3rem)] leading-tight whitespace-pre-line lg:col-span-9">{s.about}</p>
          </div>
        </section>
      ) : null}

      {gallery.length ? (
        <section aria-labelledby="gallery" className="container-site py-16 sm:py-24">
          <ZenHeading id="gallery" title={t.home.gallery} more={{ href: `${base}/info`, label: t.seeAll }} />
          {/* Phones: a swipeable strip; larger screens: a quiet grid. Focusable so keyboards can scroll it. */}
          <ul
            tabIndex={0}
            aria-label={t.home.gallery}
            className={`mt-10 -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 ${smCols(gallery.length)}`}
          >
            {gallery.slice(0, 4).map((m) => (
              <li key={m.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
                <MediaImage media={m} size="card" sizes="(min-width: 640px) 33vw, 80vw" className="aspect-[3/4] w-full object-cover" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {events.length || news.length ? (
        <div className="container-site grid gap-16 border-t border-line py-16 sm:py-24 lg:grid-cols-2">
          {events.length ? (
            <section aria-labelledby="events">
              <ZenHeading id="events" title={t.upcomingEvents} more={{ href: `${base}/news`, label: t.seeAll }} />
              <ul className="mt-6 divide-y divide-line">
                {events.map((post) => (
                  <EventRow key={post.id} post={post} site={site} />
                ))}
              </ul>
            </section>
          ) : null}
          {news.length ? (
            <section aria-labelledby="news">
              <ZenHeading id="news" title={t.latestNews} more={{ href: `${base}/news`, label: t.seeAll }} />
              <div className="mt-8 grid gap-10">
                {news.slice(0, 1).map((post) => (
                  <NewsCard key={post.id} post={post} site={site} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {booking ? (
        <section aria-labelledby="book-cta" className="border-t border-line">
          <div className="container-site py-20 text-center sm:py-28">
            <h2 id="book-cta" className="text-[clamp(2.25rem,7vw,4.5rem)]">
              {t.book.title}
            </h2>
            <OpenStatus status={status} className="mt-4 justify-center" />
            <p className="mt-10">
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
