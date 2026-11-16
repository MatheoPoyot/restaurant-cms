import Link from 'next/link'
import { notFound } from 'next/navigation'

import { MediaImage } from '@/components/MediaImage'
import { PostCard } from '@/components/PostCard'
import { jsonLd } from '@/lib/jsonLd'
import { restaurantJsonLd } from '@/lib/schemaOrg'
import { asMedia, getSite } from '@/lib/site'

export const revalidate = 60

export default async function HomePage({ params }: { params: Promise<{ tenant: string; locale: string }> }) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { payload, settings, t, base } = site
  const now = new Date().toISOString()

  const [events, news] = await Promise.all([
    payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'event' }, eventStart: { greater_than_equal: now } },
      sort: 'eventStart',
      limit: 3,
      depth: 1,
      locale: site.locale,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'news' } },
      sort: '-publishedAt',
      limit: 3,
      depth: 1,
      locale: site.locale,
      overrideAccess: false,
    }),
  ])
  const cover = asMedia(settings.cover)

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(restaurantJsonLd(site)) }} />
      <section className="relative isolate overflow-hidden bg-stone-900 text-white">
        {cover ? (
          <MediaImage media={cover} size="hero" priority className="absolute inset-0 -z-10 h-full w-full object-cover opacity-50" />
        ) : null}
        <div className="container-site py-28 md:py-40">
          <h1 className="text-4xl font-bold md:text-6xl">{site.tenant.name}</h1>
          {settings.tagline ? <p className="mt-4 max-w-2xl text-xl">{settings.tagline}</p> : null}
          <div className="mt-8 flex flex-wrap gap-4">
            {settings.reservations?.enabled ? (
              <Link href={`${base}/book`} className="btn">
                {t.bookCta}
              </Link>
            ) : null}
            <Link href={`${base}/menu`} className="rounded-full border border-white px-6 py-3 font-semibold hover:bg-white/10">
              {t.nav.menu}
            </Link>
          </div>
        </div>
      </section>

      {settings.about ? (
        <section className="container-site py-16">
          <p className="max-w-3xl whitespace-pre-line text-lg leading-relaxed">{settings.about}</p>
        </section>
      ) : null}

      {[
        { title: t.upcomingEvents, docs: events.docs },
        { title: t.latestNews, docs: news.docs },
      ].map((block) =>
        block.docs.length ? (
          <section key={block.title} className="container-site py-10">
            <div className="flex items-baseline justify-between">
              <h2 className="text-3xl font-bold">{block.title}</h2>
              <Link href={`${base}/news`} className="underline">
                {t.seeAll}
              </Link>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {block.docs.map((post) => (
                <PostCard key={post.id} post={post} site={site} />
              ))}
            </div>
          </section>
        ) : null,
      )}
    </>
  )
}
