import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { EventRow, NewsCard } from '@/components/site/PostItems'
import { SectionHeading } from '@/components/site/SectionHeading'
import { format } from '@/i18n/messages'
import { getSite } from '@/lib/site'

export const revalidate = 60

type Props = { params: Promise<{ tenant: string; locale: string }>; searchParams: Promise<{ page?: string }> }

const PER_PAGE = 12

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  return site ? { title: site.t.news.title } : {}
}

export default async function NewsPage({ params, searchParams }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const raw = (await searchParams).page
  const page = raw === undefined ? 1 : Number(raw)
  if (!Number.isInteger(page) || page < 1) notFound()
  const { t } = site
  const now = new Date().toISOString()
  const common = { locale: site.locale, overrideAccess: false } as const
  const [events, news] = await Promise.all([
    // Upcoming events only head the first page.
    site.payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'event' }, eventStart: { greater_than_equal: now } },
      sort: 'eventStart',
      limit: 10,
      depth: 0,
      ...common,
    }),
    site.payload.find({
      collection: 'posts',
      where: { tenant: { equals: site.tenant.id }, kind: { equals: 'news' } },
      sort: '-publishedAt',
      limit: PER_PAGE,
      page,
      depth: 1,
      ...common,
    }),
  ])
  if (page > 1 && !news.docs.length) notFound()
  const upcoming = page === 1 ? events.docs : []
  const pageHref = (n: number) => (n === 1 ? `${site.base}/news` : `${site.base}/news?page=${n}`)

  return (
    <div className="container-site py-12 sm:py-20">
      <h1 className="text-[clamp(2.75rem,11vw,6rem)] leading-[0.92]">{t.news.title}</h1>
      {!upcoming.length && !news.docs.length ? <p className="mt-8 text-lg">{t.news.empty}</p> : null}

      <div className="sections mt-12 space-y-20 sm:mt-16 sm:space-y-28">
        {upcoming.length ? (
          <section aria-labelledby="events" className="reveal">
            <SectionHeading id="events" title={t.upcomingEvents} />
            <ul className="divide-y divide-line">
              {upcoming.map((post) => (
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
                <NewsCard key={post.id} post={post} site={site} featured={page === 1 && i === 0 && news.docs.length > 2} />
              ))}
            </div>
            {news.totalPages > 1 ? (
              <nav aria-label={t.news.pages} className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
                {news.prevPage ? (
                  <Link href={pageHref(news.prevPage)} rel="prev" className="btn-outline">
                    <ArrowLeft aria-hidden className="size-4" /> {t.news.newer}
                  </Link>
                ) : (
                  <span />
                )}
                <p className="text-ink-soft tabular-nums">
                  {format(t.news.pageOf, { page, total: news.totalPages })}
                </p>
                {news.nextPage ? (
                  <Link href={pageHref(news.nextPage)} rel="next" className="btn-outline">
                    {t.news.older} <ArrowRight aria-hidden className="size-4" />
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  )
}
