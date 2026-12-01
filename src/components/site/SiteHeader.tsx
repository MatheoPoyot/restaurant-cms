import Link from 'next/link'

import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { MediaImage } from '@/components/MediaImage'
import { asMedia, navLinks, type Site } from '@/lib/site'

import { MobileMenu } from './MobileMenu'
import { NavLinks } from './NavLinks'

export function SiteHeader({ site }: { site: Site }) {
  const { t, base, settings, tenant, locale } = site
  const links = navLinks(site)
  const logo = asMedia(settings.logo)
  const cta = settings.reservations?.enabled ? { href: `${base}/book`, label: t.bookCta } : undefined
  const languages = <LanguageSwitcher locales={settings.enabledLocales} current={locale} label={t.language} />

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="container-site flex h-16 items-center justify-between gap-4 xl:max-w-7xl">
        <Link href={base} className="flex min-h-11 min-w-0 items-center gap-3">
          {logo ? (
            <MediaImage media={logo} size="thumbnail" sizes="40px" className="size-10 shrink-0 rounded-full object-cover" />
          ) : null}
          <span className="truncate font-display text-xl leading-tight whitespace-nowrap sm:text-2xl">{tenant.name}</span>
        </Link>
        <nav aria-label={t.mainNav} className="hidden xl:block">
          <NavLinks links={links} home={base} />
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden xl:block">{languages}</div>
          {cta ? (
            <Link href={cta.href} className="btn hidden min-h-11 px-5 lg:inline-flex">
              {cta.label}
            </Link>
          ) : null}
          <div className="xl:hidden">
            <MobileMenu
              name={tenant.name}
              links={links}
              home={base}
              labels={{ open: t.actions.openMenu, close: t.actions.closeMenu, nav: t.mainNav }}
              languages={languages}
              cta={cta}
              phone={settings.phone}
            />
          </div>
        </div>
      </div>
    </header>
  )
}
