import type { Metadata } from 'next'
import { Inter, Lora, Playfair_Display, Poppins } from 'next/font/google'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { MediaImage } from '@/components/MediaImage'
import type { FontKey } from '@/fields/options'
import { readableTextColor } from '@/lib/contrast'
import { asMedia, getSite, type Site } from '@/lib/site'

import '../../styles.css'

// next/font downloads the files at build time and serves them from our domain (no Google request).
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-heading-family', display: 'swap', preload: false })
const lora = Lora({ subsets: ['latin'], variable: '--font-heading-family', display: 'swap', preload: false })
const inter = Inter({ subsets: ['latin'], variable: '--font-heading-family', display: 'swap', preload: false })
const poppins = Poppins({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-heading-family', display: 'swap', preload: false })
const HEADING_FONTS: Record<FontKey, { variable: string }> = { playfair, lora, inter, poppins }

type Params = Promise<{ tenant: string; locale: string }>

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

function Header({ site }: { site: Site }) {
  const { t, base, settings, tenant } = site
  const logo = asMedia(settings.logo)
  const links = [
    { href: base, label: t.nav.home },
    { href: `${base}/menu`, label: t.nav.menu },
    ...(settings.reservations?.enabled ? [{ href: `${base}/book`, label: t.nav.book }] : []),
    { href: `${base}/news`, label: t.nav.news },
    { href: `${base}/info`, label: t.nav.info },
    ...site.navPages.map((p) => ({ href: `${base}/${p.slug}`, label: p.title })),
  ]
  const nav = (
    <ul className="flex flex-col gap-4 md:flex-row md:gap-6">
      {links.map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="hover:underline">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  )
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="container-site flex items-center justify-between gap-4 py-4">
        <Link href={base} className="flex items-center gap-3 font-heading text-xl font-bold">
          {logo ? <MediaImage media={logo} size="thumbnail" sizes="48px" className="h-12 w-12 rounded-full object-cover" /> : null}
          <span>{tenant.name}</span>
        </Link>
        <nav aria-label={t.mainNav} className="hidden md:block">
          {nav}
        </nav>
        <div className="flex items-center gap-4">
          <LanguageSwitcher locales={settings.enabledLocales} current={site.locale} label={t.language} />
          {/* No-JS mobile menu */}
          <details className="relative md:hidden">
            <summary className="cursor-pointer list-none rounded-md border border-stone-300 px-3 py-1" aria-label={t.mainNav}>
              ☰
            </summary>
            <nav aria-label={t.mainNav} className="absolute right-0 z-10 mt-2 w-56 rounded-lg border bg-white p-4 shadow-lg">
              {nav}
            </nav>
          </details>
        </div>
      </div>
    </header>
  )
}

function Footer({ site }: { site: Site }) {
  const { settings, tenant, t, base } = site
  return (
    <footer className="mt-16 bg-stone-900 py-10 text-stone-200">
      <div className="container-site grid gap-6 md:grid-cols-3">
        <div>
          <p className="font-heading text-lg font-bold text-white">{tenant.name}</p>
          {settings.address ? <p className="mt-2 whitespace-pre-line">{settings.address}</p> : null}
        </div>
        <div className="space-y-1">
          {settings.phone ? (
            <p>
              <a href={`tel:${settings.phone.replace(/\s/g, '')}`} className="hover:underline">
                {settings.phone}
              </a>
            </p>
          ) : null}
          {settings.email ? (
            <p>
              <a href={`mailto:${settings.email}`} className="hover:underline">
                {settings.email}
              </a>
            </p>
          ) : null}
        </div>
        <div>
          <Link href={`${base}/info`} className="hover:underline">
            {t.info.hours}
          </Link>
        </div>
      </div>
    </footer>
  )
}

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Params }) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  // Unknown restaurant: the page itself calls notFound(), which renders not-found.tsx with a 404 status.
  if (!site) {
    return (
      <html lang="fr" className={body.variable}>
        <body className="bg-stone-50 font-sans text-stone-900">{children}</body>
      </html>
    )
  }
  const brand = site.settings.primaryColor ?? '#7c2d12'
  const theme = { '--brand': brand, '--brand-contrast': readableTextColor(brand) } as CSSProperties
  const heading = HEADING_FONTS[site.settings.font ?? 'playfair']
  return (
    <html lang={site.locale} className={`${body.variable} ${heading.variable}`}>
      <body style={theme} className="flex min-h-screen flex-col bg-stone-50 font-sans text-stone-900">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-2">
          {site.t.skipToContent}
        </a>
        <Header site={site} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer site={site} />
      </body>
    </html>
  )
}
