import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { formatDate } from '@/lib/format'
import { asMedia, type Site } from '@/lib/site'
import type { Post } from '@/payload-types'

const part = (iso: string, locale: string, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(new Date(iso))

/** Event with a calendar tile: big day number, month, then title and time. */
export function EventRow({ post, site }: { post: Post; site: Site }) {
  const tz = site.settings.timezone
  const start = post.eventStart ?? post.publishedAt
  return (
    <li>
      <Link href={`${site.base}/news/${post.slug}`} className="group flex gap-5 py-5 sm:gap-8">
        <span className="flex w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand py-3 text-brand-contrast sm:w-20">
          <span className="font-display text-3xl leading-none tabular-nums sm:text-4xl">{part(start, site.locale, tz, { day: 'numeric' })}</span>
          <span className="kicker mt-1 text-[0.6875rem]">{part(start, site.locale, tz, { month: 'short' }).replace('.', '')}</span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="kicker text-ink-soft">{part(start, site.locale, tz, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}</p>
          <h3 className="mt-1 text-2xl leading-tight group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
            {post.title}
          </h3>
          {post.excerpt ? <p className="mt-1 text-ink-soft">{post.excerpt}</p> : null}
        </div>
        <ArrowRight aria-hidden className="mt-2 hidden size-5 shrink-0 transition group-hover:translate-x-1 sm:block" />
      </Link>
    </li>
  )
}

/** News card: image, date, title, excerpt. `featured` spans wider with a bigger title. */
export function NewsCard({ post, site, featured = false }: { post: Post; site: Site; featured?: boolean }) {
  const cover = asMedia(post.cover)
  return (
    <article className={`group relative ${featured ? 'sm:col-span-2' : ''}`}>
      {cover ? (
        <div className="overflow-hidden rounded-2xl bg-line">
          <MediaImage
            media={cover}
            size={featured ? 'hero' : 'card'}
            sizes={featured ? '(min-width: 1024px) 66vw, 100vw' : '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'}
            className={`img-zoom w-full object-cover ${featured ? 'aspect-[16/10]' : 'aspect-[3/2]'}`}
          />
        </div>
      ) : null}
      <p className="kicker mt-4 text-ink-soft">{formatDate(post.publishedAt, site.locale, site.settings.timezone)}</p>
      <h3 className={`mt-2 leading-tight ${featured ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>
        <Link href={`${site.base}/news/${post.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
          {post.title}
        </Link>
      </h3>
      {post.excerpt ? <p className="mt-2 max-w-[60ch] text-ink-soft">{post.excerpt}</p> : null}
    </article>
  )
}
