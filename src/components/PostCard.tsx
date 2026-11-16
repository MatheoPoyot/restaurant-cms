import Link from 'next/link'

import { MediaImage } from '@/components/MediaImage'
import { formatDate, formatDateTime } from '@/lib/format'
import { asMedia, type Site } from '@/lib/site'
import type { Post } from '@/payload-types'

export function PostCard({ post, site }: { post: Post; site: Site }) {
  const tz = site.settings.timezone
  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
      <MediaImage media={asMedia(post.cover)} size="card" sizes="(min-width: 768px) 33vw, 100vw" className="aspect-[4/3] w-full object-cover" />
      <div className="p-5">
        <p className="text-sm text-stone-600">
          {post.kind === 'event' && post.eventStart
            ? `${site.t.news.event} · ${formatDateTime(post.eventStart, site.locale, tz)}`
            : formatDate(post.publishedAt, site.locale, tz)}
        </p>
        <h3 className="mt-1 text-xl font-bold">
          <Link href={`${site.base}/news/${post.slug}`} className="hover:underline">
            {post.title}
          </Link>
        </h3>
        {post.excerpt ? <p className="mt-2 text-stone-700">{post.excerpt}</p> : null}
      </div>
    </article>
  )
}
