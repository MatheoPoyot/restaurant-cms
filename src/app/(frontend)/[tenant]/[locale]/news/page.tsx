import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PostCard } from '@/components/PostCard'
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
  // shortcut: shows the 30 latest posts without pagination; add ?page= once a restaurant has more.
  const { docs } = await site.payload.find({
    collection: 'posts',
    where: { tenant: { equals: site.tenant.id } },
    sort: '-publishedAt',
    limit: 30,
    depth: 1,
    locale: site.locale,
    overrideAccess: false,
  })
  return (
    <div className="container-site py-12">
      <h1 className="text-4xl font-bold">{site.t.news.title}</h1>
      {docs.length ? (
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {docs.map((post) => (
            <PostCard key={post.id} post={post} site={site} />
          ))}
        </div>
      ) : (
        <p className="mt-6">{site.t.news.empty}</p>
      )}
    </div>
  )
}
