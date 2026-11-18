'use client'

import { NavGroup } from '@payloadcms/ui'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

/** Extra sidebar entries, styled like Payload's own collection links. */
export function ToolLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname()
  return (
    <NavGroup label="Outils">
      {links.map((link) => {
        const active = pathname === link.href
        return (
          <Link key={link.href} href={link.href} className="nav__link" aria-current={active ? 'page' : undefined} prefetch={false}>
            {active ? <div className="nav__link-indicator" /> : null}
            <span className="nav__link-label">{link.label}</span>
          </Link>
        )
      })}
    </NavGroup>
  )
}
