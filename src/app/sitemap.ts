import config from '@payload-config'
import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'

import { serverUrl } from '@/reservations/context'

// Queries the database: render on request, not at `next build` (the CI build has no database).
export const dynamic = 'force-dynamic'

/** Every public URL of every active restaurant, in each language it publishes. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayload({ config })
  const base = serverUrl()
  const publicRead = { overrideAccess: false, depth: 0, pagination: false } as const
  const [{ docs: settings }, { docs: posts }, { docs: pages }] = await Promise.all([
    payload.find({ collection: 'restaurant-settings', select: { tenant: true, enabledLocales: true, reservations: true }, depth: 1, overrideAccess: false, pagination: false }),
    payload.find({ collection: 'posts', select: { tenant: true, slug: true, updatedAt: true }, ...publicRead }),
    payload.find({ collection: 'pages', select: { tenant: true, slug: true, updatedAt: true }, ...publicRead }),
  ])

  return settings.flatMap((s) => {
    if (typeof s.tenant !== 'object' || !s.tenant) return []
    const tenant = s.tenant
    const paths = [
      '',
      '/menu',
      '/news',
      '/info',
      ...(s.reservations?.enabled ? ['/book'] : []),
      ...posts.filter((p) => p.tenant === tenant.id).map((p) => `/news/${p.slug}`),
      ...pages.filter((p) => p.tenant === tenant.id).map((p) => `/${p.slug}`),
    ]
    return s.enabledLocales.flatMap((locale) =>
      paths.map((path) => ({
        url: `${base}/${tenant.slug}/${locale}${path}`,
        alternates: { languages: Object.fromEntries(s.enabledLocales.map((l) => [l, `${base}/${tenant.slug}/${l}${path}`])) },
      })),
    )
  })
}
