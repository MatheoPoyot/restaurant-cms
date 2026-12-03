import config from '@payload-config'
import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { getPayload } from 'payload'

import { MediaImage } from '@/components/MediaImage'
import { getMessages } from '@/i18n/messages'
import { headingFont } from '@/lib/fonts'
import { asMedia, cityOf } from '@/lib/site'
import { brandVars } from '@/lib/theme'

// Queries the database: render on request, not at `next build` (the CI build has no database).
export const dynamic = 'force-dynamic'

export default async function PlatformHome() {
  const payload = await getPayload({ config })
  // Public read rules: only active restaurants come back.
  const { docs } = await payload.find({ collection: 'restaurant-settings', depth: 1, limit: 100, locale: 'fr', overrideAccess: false })
  const restaurants = docs
    .filter((s) => typeof s.tenant === 'object' && s.tenant)
    .sort((a, b) => (a.tenant as { name: string }).name.localeCompare((b.tenant as { name: string }).name))
  const t = getMessages('fr').platform

  return (
    <main className="container-site py-14 sm:py-24">
      <p className="kicker text-ink-soft">Restaurant CMS</p>
      <h1 className="mt-3 text-[clamp(3rem,13vw,8rem)] leading-[0.88]">{t.title}</h1>

      {restaurants.length ? (
        <ul className="mt-12 grid gap-x-8 gap-y-14 sm:mt-16 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((s, i) => {
            const tenant = s.tenant as { slug: string; name: string }
            const cover = asMedia(s.cover)
            const brand = s.primaryColor ?? '#7c2d12'
            return (
              <li key={s.id} className={`brand-scope group relative ${headingFont(s.font).variable}`} style={brandVars(brand, s.theme ?? 'printed')}>
                <div className="overflow-hidden rounded-[1.75rem] bg-night">
                  {cover ? (
                    <MediaImage
                      media={cover}
                      size="card"
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      // Only the first card is the LCP on phones: a second eager image would compete with it.
                      priority={i === 0}
                      className="img-zoom aspect-[4/5] w-full object-cover"
                    />
                  ) : (
                    <div className="aspect-[4/5]" style={{ background: brand }} />
                  )}
                </div>
                <p className="kicker mt-5 text-brand-ink">{[s.cuisine, cityOf(s.address)].filter(Boolean).join(' · ')}</p>
                <h2 className="mt-2 flex items-start justify-between gap-4 text-4xl leading-none">
                  <Link href={`/${tenant.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
                    {tenant.name}
                  </Link>
                  <ArrowUpRight aria-hidden className="size-6 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </h2>
                {s.tagline ? <p className="mt-3 text-ink-soft">{s.tagline}</p> : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-10 text-lg">{t.empty}</p>
      )}
    </main>
  )
}
