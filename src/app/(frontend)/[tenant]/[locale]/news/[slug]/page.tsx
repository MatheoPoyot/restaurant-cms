import { ArrowLeft, CalendarDays } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { LivePreviewListener } from '@/components/LivePreviewListener'
import { draftReader } from '@/lib/draft'
import { serverUrl } from '@/reservations/context'

import { MediaImage } from '@/components/MediaImage'
import { RichText } from '@/components/RichText'
import { formatDate, formatDateTime } from '@/lib/format'
import { asMedia, getSite, type Site } from '@/lib/site'

export const revalidate = 60

type Props = { params: Promise<{ tenant: string; locale: string; slug: string }> }

const getPost = cache(async (site: Site, slug: string) => {
  const reader = await draftReader()
  const { docs } = await site.payload.find({
    collection: 'posts',
    // Draft mode: the editor's latest draft, read with their own rights.
    ...(reader ? { draft: true, user: reader } : {}),
    where: { tenant: { equals: site.tenant.id }, slug: { equals: slug } },
    limit: 1,
    depth: 1,
    locale: site.locale,
    overrideAccess: false,
  })
  return docs[0]
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, locale, slug } = await params
  const site = await getSite(tenant, locale)
  const post = site && (await getPost(site, slug))
  if (!post) return {}
  const image = asMedia(post.meta?.image ?? post.cover)?.url
  return {
    title: post.meta?.title || post.title,
    description: post.meta?.description || post.excerpt || undefined,
    openGraph: { images: image ? [image] : undefined },
  }
}

export default async function PostPage({ params }: Props) {
  const { tenant, locale, slug } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const post = await getPost(site, slug)
  if (!post) notFound()
  const reader = await draftReader()
  const tz = site.settings.timezone
  const cover = asMedia(post.cover)
  const isEvent = post.kind === 'event' && post.eventStart

  return (
    <article className="pb-8">
      {reader ? <LivePreviewListener serverURL={serverUrl()} /> : null}
      <header className="container-site max-w-3xl pt-10 sm:pt-16">
        <Link href={`${site.base}/news`} className="inline-flex min-h-11 items-center gap-2 font-semibold">
          <ArrowLeft aria-hidden className="size-4" /> {site.t.back}
        </Link>
        <p className="kicker mt-8 text-brand-ink">{isEvent ? site.t.news.event : formatDate(post.publishedAt, site.locale, tz)}</p>
        <h1 className="mt-3 text-[clamp(2.5rem,9vw,4.75rem)] leading-[0.95]">{post.title}</h1>
        {isEvent ? (
          <p className="mt-6 inline-flex items-start gap-3 rounded-2xl border border-line bg-surface px-5 py-4 font-semibold">
            <CalendarDays aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-ink" />
            <span>
              {formatDateTime(post.eventStart!, site.locale, tz)}
              {post.eventEnd ? <span className="font-normal text-ink-soft"> → {formatDateTime(post.eventEnd, site.locale, tz)}</span> : null}
            </span>
          </p>
        ) : null}
        {post.excerpt ? <p className="mt-6 text-xl leading-relaxed text-ink-soft">{post.excerpt}</p> : null}
      </header>
      {cover ? (
        <div className="mx-auto mt-10 max-w-5xl sm:px-8">
          <MediaImage media={cover} size="hero" priority sizes="(min-width: 1024px) 64rem, 100vw" className="aspect-[16/10] w-full object-cover sm:rounded-[2rem]" />
        </div>
      ) : null}
      <div className="container-site mt-10 max-w-3xl [&_.prose>p:first-of-type]:dropcap">
        <RichText data={post.content} />
      </div>
    </article>
  )
}
