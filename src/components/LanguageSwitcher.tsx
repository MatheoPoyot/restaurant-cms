'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { LOCALE_LABELS, type Locale } from '@/i18n/locales'

/** Links to the current page in the restaurant's other languages (/<tenant>/<locale>/...). */
export function LanguageSwitcher({ locales, current, label }: { locales: Locale[]; current: Locale; label: string }) {
  const pathname = usePathname()
  if (locales.length < 2) return null
  const parts = pathname.split('/')
  return (
    <nav aria-label={label}>
      <ul className="flex items-center gap-1">
        {locales.map((locale) => (
          <li key={locale}>
            <Link
              href={[...parts.slice(0, 2), locale, ...parts.slice(3)].join('/')}
              hrefLang={locale}
              lang={locale}
              aria-current={locale === current ? 'true' : undefined}
              title={LOCALE_LABELS[locale]}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[0.8125rem] font-semibold tracking-wider text-ink-soft uppercase transition hover:text-ink aria-[current=true]:bg-ink aria-[current=true]:text-paper"
            >
              {locale}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
