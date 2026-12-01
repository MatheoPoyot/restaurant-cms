import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import { BookingBar } from '@/components/site/BookingBar'
import { OpenStatus } from '@/components/site/OpenStatus'
import { SiteFooter } from '@/components/site/SiteFooter'
import { SiteHeader } from '@/components/site/SiteHeader'
import { bodyFont, headingFont } from '@/lib/fonts'
import { asMedia, getSite, statusText } from '@/lib/site'
import { brandVars, PAPER, PAPER_DARK } from '@/lib/theme'

import '../../styles.css'

type Params = Promise<{ tenant: string; locale: string }>

// viewport-fit=cover exposes the safe-area insets used by the bottom booking bar.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: PAPER },
    { media: '(prefers-color-scheme: dark)', color: PAPER_DARK },
  ],
  viewportFit: 'cover',
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) return {}
  const cover = asMedia(site.settings.cover)
  return {
    metadataBase: new URL(process.env.SERVER_URL ?? 'http://localhost:3000'),
    title: { default: site.tenant.name, template: `%s | ${site.tenant.name}` },
    description: site.settings.tagline ?? undefined,
    alternates: {
      languages: Object.fromEntries(site.settings.enabledLocales.map((l) => [l, `/${site.tenant.slug}/${l}`])),
    },
    openGraph: { siteName: site.tenant.name, locale, images: cover?.url ? [cover.url] : undefined },
  }
}

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Params }) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  // Unknown restaurant: the page itself calls notFound(), which renders not-found.tsx with a 404 status.
  if (!site) {
    return (
      <html lang="fr" className={bodyFont.variable}>
        <body className="min-h-dvh bg-paper font-sans text-ink">{children}</body>
      </html>
    )
  }

  const booking = site.settings.reservations?.enabled

  return (
    <html lang={site.locale} className={`${bodyFont.variable} ${headingFont(site.settings.font).variable}`}>
      <body
        data-site-theme={site.settings.theme ?? 'printed'}
        data-heading-font={site.settings.font ?? 'playfair'}
        style={brandVars(site.settings.primaryColor ?? '#7c2d12', site.settings.theme ?? 'printed')}
        className="brand-scope flex min-h-dvh flex-col bg-paper font-sans text-ink"
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-paper"
        >
          {site.t.skipToContent}
        </a>
        <SiteHeader site={site} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter site={site} />
        {booking ? (
          <BookingBar href={`${site.base}/book`} label={site.t.nav.book} status={<OpenStatus status={statusText(site)} />} />
        ) : null}
      </body>
    </html>
  )
}
