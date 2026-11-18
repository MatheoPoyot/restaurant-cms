import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { LivePreviewListener } from '@/components/LivePreviewListener'
import { draftReader } from '@/lib/draft'
import { serverUrl } from '@/reservations/context'

import { RichText } from '@/components/RichText'
import { asMedia, getSite, type Site } from '@/lib/site'

export const revalidate = 60

type Props = { params: Promise<{ tenant: string; locale: string; pageSlug: string }> }

const getPage = cache(async (site: Site, slug: string) => {
  const reader = await draftReader()
  const { docs } = await site.payload.find({
    collection: 'pages',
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
  const { tenant, locale, pageSlug } = await params
  const site = await getSite(tenant, locale)
  const page = site && (await getPage(site, pageSlug))
  if (!page) return {}
  const image = asMedia(page.meta?.image)?.url
  return { title: page.meta?.title || page.title, description: page.meta?.description || undefined, openGraph: { images: image ? [image] : undefined } }
}

export default async function FreePage({ params }: Props) {
  const { tenant, locale, pageSlug } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const page = await getPage(site, pageSlug)
  if (!page) notFound()
  const reader = await draftReader()
  return (
    <article className="container-site max-w-3xl py-12 sm:py-20">
      {reader ? <LivePreviewListener serverURL={serverUrl()} /> : null}
      <p className="kicker text-brand-ink">{site.tenant.name}</p>
      <h1 className="mt-3 text-[clamp(2.75rem,11vw,5.5rem)] leading-[0.92]">{page.title}</h1>
      <div className="mt-10 border-t border-ink pt-10 [&_.prose>p:first-of-type]:dropcap">
        <RichText data={page.content} />
      </div>
    </article>
  )
}
