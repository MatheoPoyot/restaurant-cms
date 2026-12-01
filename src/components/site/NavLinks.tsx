'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import type { NavLink } from '@/lib/site'

/** Navigation links with the current page marked (aria-current + underline). */
export function NavLinks({ links, home, sheet = false, onNavigate }: { links: NavLink[]; home: string; sheet?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname()
  const isCurrent = (href: string) => (href === home ? pathname === home : pathname === href || pathname.startsWith(`${href}/`))

  if (sheet) {
    return (
      <ol className="divide-y divide-line border-y border-line">
        {links.map((link, i) => (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onNavigate}
              aria-current={isCurrent(link.href) ? 'page' : undefined}
              className="group flex min-h-16 items-baseline gap-4 py-3 aria-[current=page]:text-brand-ink"
            >
              <span className="kicker w-7 shrink-0 text-ink-soft tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              <span className="font-display text-[1.75rem] leading-tight transition group-hover:translate-x-1">{link.label}</span>
            </Link>
          </li>
        ))}
      </ol>
    )
  }

  return (
    <ul className="flex items-center gap-1">
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            aria-current={isCurrent(link.href) ? 'page' : undefined}
            className="relative inline-flex min-h-11 items-center px-2.5 text-[0.9375rem] whitespace-nowrap font-medium text-ink-soft transition hover:text-ink aria-[current=page]:text-ink after:absolute after:inset-x-2.5 after:bottom-2 after:h-0.5 after:origin-left after:scale-x-0 after:bg-brand after:transition after:duration-300 hover:after:scale-x-100 aria-[current=page]:after:scale-x-100"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
