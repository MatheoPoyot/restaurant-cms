import { NavHamburger, NavWrapper } from '@payloadcms/next/client'
import { Logout } from '@payloadcms/ui'
import { RenderServerComponent } from '@payloadcms/ui/elements/RenderServerComponent'
import { EntityType, groupNavItems } from '@payloadcms/ui/shared'
import type { ServerProps } from 'payload'

import { hiddenBelow } from '@/access/roles'

import { Brand } from './graphics'
import { NavLinks, type NavSection } from './NavLinks'

// Section order of the sidebar; collections get their section from `admin.group`.
const ORDER = ['Salle', 'Carte', 'Contenu', 'Restaurant', 'Plateforme']

/** Custom screens, placed in a section and shown from a minimum role (same rule as the collections). */
const TOOLS = [
  { section: 'Salle', href: '/admin/service', label: 'Service du jour', icon: 'service', min: 'staff' as const },
  { section: 'Salle', href: '/admin/stats', label: 'Statistiques', icon: 'stats', min: 'owner' as const },
]

type NavProps = ServerProps & {
  visibleEntities: { collections: string[]; globals: string[] }
  viewType?: string
  documentSubViewType?: string
}

/**
 * Sidebar of the back-office, replacing Payload's DefaultNav: same building blocks (groupNavItems,
 * NavWrapper for the open/close behaviour, the multi-tenant selector rendered from beforeNav,
 * Payload's Logout), laid out as sections with icons and the custom screens in place.
 */
export function Nav(props: NavProps) {
  const { payload, permissions, i18n, user, visibleEntities } = props
  if (!payload?.config) return null
  const { collections } = payload.config

  const groups = groupNavItems(
    collections
      .filter(({ slug }) => visibleEntities.collections.includes(slug))
      .map((entity) => ({ type: EntityType.collection, entity })),
    permissions!,
    i18n,
  )
  const sections: NavSection[] = ORDER.map((label) => ({
    label,
    links: [
      ...TOOLS.filter((tool) => tool.section === label && !hiddenBelow(tool.min)({ user })).map(({ href, label: text, icon }) => ({
        href,
        label: text,
        icon,
      })),
      ...(groups
        .find((g) => g.label === label)
        ?.entities.map((e) => ({ href: `/admin/collections/${e.slug}`, label: typeof e.label === 'string' ? e.label : e.slug, icon: e.slug })) ?? []),
    ],
  })).filter((section) => section.links.length)

  const serverProps = { i18n, locale: props.locale, params: props.params, payload, permissions, searchParams: props.searchParams, user }
  // The multi-tenant plugin puts its restaurant selector in beforeNav; it needs the view type, as in DefaultNav.
  const tenantSelector = RenderServerComponent({
    clientProps: { viewType: props.viewType, documentSubViewType: props.documentSubViewType },
    Component: payload.config.admin.components.beforeNav,
    importMap: payload.importMap,
    serverProps,
  })

  return (
    <NavWrapper baseClass="nav">
      <nav className="nav__wrap resto-nav" aria-label="Navigation principale">
        <Brand />
        <div className="resto-nav__tenant">{tenantSelector}</div>
        <NavLinks home="/admin" sections={sections} />
        <div className="nav__controls resto-nav__controls">
          <Logout />
        </div>
      </nav>
      <div className="nav__header">
        <div className="nav__header-content">
          <NavHamburger baseClass="nav" />
        </div>
      </div>
    </NavWrapper>
  )
}
