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
      <ul className="flex gap-2 text-sm">
        {locales.map((locale) => {
          const href = [...parts.slice(0, 2), locale, ...parts.slice(3)].join('/')
          return (
            <li key={locale}>
              <Link
                href={href}
                hrefLang={locale}
                lang={locale}
                aria-current={locale === current ? 'true' : undefined}
                className={locale === current ? 'font-bold underline' : 'hover:underline'}
                title={LOCALE_LABELS[locale]}
              >
                {locale.toUpperCase()}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
