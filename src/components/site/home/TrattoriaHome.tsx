import { ArrowRight, Clock, MapPin, Phone } from 'lucide-react'
import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { OpenStatus } from '@/components/site/OpenStatus'
import { EventRow, NewsCard } from '@/components/site/PostItems'
import { asMedia, statusText, telHref } from '@/lib/site'

import { priceLine, smCols } from './shared'
import type { HomeData } from './types'

/** Centered italic section title between two short rules, with an optional link underneath. */
function TrattoriaHeading({ id, title, more }: { id: string; title: string; more?: { href: string; label: string } }) {
  return (
    <div className="text-center">
      <div aria-hidden className="mx-auto flex max-w-xs items-center gap-4 text-brand-ink">
        <span className="h-px flex-1 bg-current opacity-40" />
        <span className="size-1.5 rotate-45 bg-current" />
        <span className="h-px flex-1 bg-current opacity-40" />
      </div>
      <h2 id={id} className="mt-5 text-[clamp(2.25rem,7vw,3.75rem)] italic">
        {title}
      </h2>
      {more ? (
        <Link href={more.href} className="group mt-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-ink">
          <span className="underline decoration-1 underline-offset-4 group-hover:decoration-2">{more.label}</span>
          <ArrowRight aria-hidden className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  )
}

/** Trattoria theme: warm cream, arched photos, an italic serif, a menu that reads like a trattoria board. */
export function TrattoriaHome({ site, now, events, news, signature, gallery, mosaic, cover, booking, today, directions, kicker }: HomeData) {
  const { settings: s, t, base } = site
  const status = statusText(site, now)

  return (
    <div className="pb-16 sm:pb-24">
      <section aria-labelledby="hero" className="container-site grid items-center gap-10 pt-8 pb-14 sm:pt-12 lg:grid-cols-12 lg:gap-16 lg:pt-16 lg:pb-24">
        <div className="lg:col-span-6">
          {kicker ? <p className="kicker text-brand-ink">{kicker}</p> : null}
          <h1 id="hero" className="mt-4 text-[clamp(3rem,11vw,6.5rem)] leading-[0.95]">
            {site.tenant.name}
          </h1>
          {s.tagline ? <p className="mt-5 max-w-lg font-display text-2xl text-ink-soft italic sm:text-3xl">{s.tagline}</p> : null}
          <OpenStatus status={status} className="mt-6" />
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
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
        </div>
        {cover ? (
          <div className="lg:col-span-6">
            {/* Arched like a trattoria window. */}
            <MediaImage media={cover} size="hero" sizes="(min-width: 1024px) 50vw, 100vw" priority className="aspect-[4/5] w-full rounded-t-full rounded-b-3xl object-cover sm:aspect-[5/4] lg:aspect-[4/5]" />
          </div>
        ) : null}
      </section>

      <ul aria-label={t.info.title} className="container-site grid gap-6 border-y border-line py-8 sm:grid-cols-3">
        <li>
          <Link href={`${base}/info`} className="group flex min-h-11 items-center gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-contrast">
              <Clock aria-hidden className="size-5" />
            </span>
            <span>
              <span className="block text-sm text-ink-soft">{t.info.today}</span>
              <span className="font-semibold tabular-nums group-hover:underline">{today.length ? today.map((sv) => `${sv.opens}–${sv.closes}`).join(' · ') : t.info.closedDay}</span>
            </span>
          </Link>
        </li>
        {directions ? (
          <li>
            <a href={directions} rel="noopener" className="group flex min-h-11 items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-contrast">
                <MapPin aria-hidden className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm text-ink-soft">{t.actions.directions}</span>
                <span className="block truncate font-semibold group-hover:underline">{s.address?.split('\n')[0]}</span>
              </span>
            </a>
          </li>
        ) : null}
        {s.phone ? (
          <li>
            <a href={telHref(s.phone)} className="group flex min-h-11 items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-contrast">
                <Phone aria-hidden className="size-5" />
              </span>
              <span>
                <span className="block text-sm text-ink-soft">{t.actions.call}</span>
                <span className="font-semibold tabular-nums group-hover:underline">{s.phone}</span>
              </span>
            </a>
          </li>
        ) : null}
      </ul>

      {signature.length ? (
        <section aria-labelledby="taste" className="container-site mt-20 sm:mt-28">
          <TrattoriaHeading id="taste" title={t.home.taste} more={{ href: `${base}/menu`, label: t.seeAll }} />
          <ul className="mx-auto mt-12 grid max-w-5xl gap-x-16 gap-y-2 lg:grid-cols-2">
            {signature.map((d) => {
              const photo = asMedia(d.image)
              return (
                <li key={d.id} className="flex items-center gap-5 border-b border-line py-5">
                  {photo ? <MediaImage media={photo} size="thumbnail" sizes="96px" className="size-20 shrink-0 rounded-full object-cover sm:size-24" /> : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline">
                      <h3 className="dish-name text-xl sm:text-2xl">{d.name}</h3>
                      <span aria-hidden className="leader" />
                      <p className="shrink-0 font-semibold text-brand-ink tabular-nums">{priceLine(d, site)}</p>
                    </div>
                    {d.description ? <p className="mt-1 text-ink-soft">{d.description}</p> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {s.about ? (
        <section aria-labelledby="about" className="mt-20 bg-surface sm:mt-28">
          <div className="container-site grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-12 lg:gap-16">
            {gallery[0] ? (
              <div className="lg:col-span-5">
                <MediaImage media={gallery[0]} size="card" sizes="(min-width: 1024px) 40vw, 100vw" className="mx-auto aspect-[4/5] w-full max-w-md rounded-t-full rounded-b-3xl object-cover" />
              </div>
            ) : null}
            <div className="lg:col-span-7">
              <p className="kicker text-brand-ink">{kicker}</p>
              <h2 id="about" className="mt-3 text-[clamp(2.25rem,7vw,3.75rem)] italic">
                {t.home.about}
              </h2>
              <p className="dropcap mt-6 max-w-[58ch] text-lg leading-relaxed whitespace-pre-line sm:text-xl">{s.about}</p>
            </div>
          </div>
        </section>
      ) : null}

      {events.length ? (
        <section aria-labelledby="events" className="container-site mt-20 sm:mt-28">
          <TrattoriaHeading id="events" title={t.upcomingEvents} more={{ href: `${base}/news`, label: t.seeAll }} />
          <ul className="mx-auto mt-10 max-w-3xl divide-y divide-line border-y border-line">
            {events.map((post) => (
              <EventRow key={post.id} post={post} site={site} />
            ))}
          </ul>
        </section>
      ) : null}

      {news.length ? (
        <section aria-labelledby="news" className="container-site mt-20 sm:mt-28">
          <TrattoriaHeading id="news" title={t.latestNews} more={{ href: `${base}/news`, label: t.seeAll }} />
          <div className={`mx-auto mt-10 grid gap-10 ${news.length === 1 ? 'max-w-3xl' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
            {news.map((post) => (
              <NewsCard key={post.id} post={post} site={site} />
            ))}
          </div>
        </section>
      ) : null}

      {mosaic.length ? (
        <section aria-labelledby="gallery" className="container-site mt-20 sm:mt-28">
          <TrattoriaHeading id="gallery" title={t.home.gallery} more={{ href: `${base}/info`, label: t.seeAll }} />
          <ul className={`mt-10 grid grid-cols-2 gap-4 sm:gap-6 ${smCols(mosaic.length)}`}>
            {mosaic.slice(0, 4).map((m) => (
              <li key={m.id}>
                <MediaImage media={m} size="card" sizes="(min-width: 640px) 33vw, 50vw" className="aspect-[4/5] w-full rounded-3xl object-cover" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {booking ? (
        <section aria-labelledby="book-cta" className="container-site mt-20 sm:mt-28">
          <div className="rounded-3xl bg-brand px-6 py-14 text-center text-brand-contrast sm:py-20 [&_:focus-visible]:outline-brand-contrast">
            <h2 id="book-cta" className="text-[clamp(2.25rem,7vw,4rem)] italic">
              {t.book.title}
            </h2>
            <OpenStatus status={status} className="mt-4 justify-center" />
            <p className="mt-8">
              <Link href={`${base}/book`} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-paper px-7 font-semibold text-ink transition hover:bg-surface active:scale-[0.98]">
                {t.bookCta} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </p>
          </div>
        </section>
      ) : null}
    </div>
  )
}
