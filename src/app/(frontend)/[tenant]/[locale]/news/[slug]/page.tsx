import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { MediaImage } from '@/components/MediaImage'
import { RichText } from '@/components/RichText'
import { formatDate, formatDateTime } from '@/lib/format'
import { asMedia, getSite, type Site } from '@/lib/site'

export const revalidate = 60

type Props = { params: Promise<{ tenant: string; locale: string; slug: string }> }

const getPost = cache(async (site: Site, slug: string) => {
  const { docs } = await site.payload.find({
    collection: 'posts',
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
  return {
    title: post.meta?.title || post.title,
    description: post.meta?.description || post.excerpt || undefined,
    openGraph: { images: asMedia(post.meta?.image ?? post.cover)?.url ? [asMedia(post.meta?.image ?? post.cover)!.url!] : undefined },
  }
}

export default async function PostPage({ params }: Props) {
  const { tenant, locale, slug } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const post = await getPost(site, slug)
  if (!post) notFound()
  const tz = site.settings.timezone
  return (
    <article className="container-site max-w-3xl py-12">
      <Link href={`${site.base}/news`} className="underline">
        ← {site.t.back}
      </Link>
      <h1 className="mt-6 text-4xl font-bold">{post.title}</h1>
      <p className="mt-2 text-stone-600">
        {post.kind === 'event' && post.eventStart
          ? `${site.t.news.event} · ${formatDateTime(post.eventStart, site.locale, tz)}${post.eventEnd ? ` → ${formatDateTime(post.eventEnd, site.locale, tz)}` : ''}`
          : formatDate(post.publishedAt, site.locale, tz)}
      </p>
      <MediaImage media={asMedia(post.cover)} size="hero" priority sizes="(min-width: 768px) 768px, 100vw" className="mt-8 w-full rounded-2xl" />
      <div className="mt-8">
        <RichText data={post.content} />
      </div>
    </article>
  )
}
