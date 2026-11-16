import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { EventRow, NewsCard } from '@/components/site/PostItems'
import { SectionHeading } from '@/components/site/SectionHeading'
import { getSite } from '@/lib/site'

export const revalidate = 60

type Props = { params: Promise<{ tenant: string; locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  return site ? { title: site.t.news.title } : {}
}

export default async function NewsPage({ params }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { t } = site
  const now = new Date().toISOString()
  const common = { locale: site.locale, overrideAccess: false } as const
  const [events, news] = await Promise.all([
    site.payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'event' }, eventStart: { greater_than_equal: now } },
      sort: 'eventStart',
      limit: 10,
      depth: 0,
      ...common,
    }),
    // shortcut: the 30 latest news without pagination; add ?page= once a restaurant has more.
    site.payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'news' } },
      sort: '-publishedAt',
      limit: 30,
      depth: 1,
      ...common,
    }),
  ])

  return (
    <div className="container-site py-12 sm:py-20">
      <h1 className="text-[clamp(2.75rem,11vw,6rem)] leading-[0.92]">{t.news.title}</h1>
      {!events.docs.length && !news.docs.length ? <p className="mt-8 text-lg">{t.news.empty}</p> : null}

      <div className="sections mt-12 space-y-20 sm:mt-16 sm:space-y-28">
        {events.docs.length ? (
          <section aria-labelledby="events" className="reveal">
            <SectionHeading id="events" title={t.upcomingEvents} />
            <ul className="divide-y divide-line">
              {events.docs.map((post) => (
                <EventRow key={post.id} post={post} site={site} />
              ))}
            </ul>
          </section>
        ) : null}

        {news.docs.length ? (
          <section aria-labelledby="news" className="reveal">
            <SectionHeading id="news" title={t.latestNews} />
            <div className="mt-8 grid gap-12 sm:grid-cols-2 lg:grid-cols-3">
              {news.docs.map((post, i) => (
                <NewsCard key={post.id} post={post} site={site} featured={i === 0 && news.docs.length > 2} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}
