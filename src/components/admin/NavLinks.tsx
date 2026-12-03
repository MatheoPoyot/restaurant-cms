'use client'

import {
  BookOpen,
  CalendarDays,
  ChartLine,
  ConciergeBell,
  FileText,
  Hourglass,
  Image,
  LayoutDashboard,
  ListChecks,
  type LucideIcon,
  Newspaper,
  Settings,
  Store,
  Users,
  UtensilsCrossed,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavSection = { label: string; links: { href: string; label: string; icon: string }[] }

// Icons are picked here: components cannot cross from the server Nav to this client component.
const ICONS: Record<string, LucideIcon> = {
  service: ConciergeBell,
  stats: ChartLine,
  reservations: CalendarDays,
  waitlist: Hourglass,
  dishes: UtensilsCrossed,
  menus: BookOpen,
  'set-menus': ListChecks,
  posts: Newspaper,
  pages: FileText,
  media: Image,
  'restaurant-settings': Settings,
  users: Users,
  tenants: Store,
}

/** Sidebar links with icons; the current page is highlighted and announced (aria-current). */
export function NavLinks({ home, sections }: { home: string; sections: NavSection[] }) {
  const pathname = usePathname()
  const isActive = (href: string) => (href === home ? pathname === home : pathname === href || pathname.startsWith(`${href}/`))
  const item = (href: string, label: string, Icon: LucideIcon) => (
    <li key={href}>
      <Link href={href} className="resto-nav__link" aria-current={isActive(href) ? 'page' : undefined}>
        <Icon aria-hidden className="resto-nav__icon" />
        <span>{label}</span>
      </Link>
    </li>
  )
  return (
    <div className="resto-nav__sections">
      <ul className="resto-nav__list">{item(home, 'Tableau de bord', LayoutDashboard)}</ul>
      {sections.map((section) => (
        <div key={section.label} className="resto-nav__section">
          <p className="resto-nav__label">{section.label}</p>
          <ul className="resto-nav__list">{section.links.map((link) => item(link.href, link.label, ICONS[link.icon] ?? FileText))}</ul>
        </div>
      ))}
    </div>
  )
}
