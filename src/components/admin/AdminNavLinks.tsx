import type { ServerProps } from 'payload'

import { hiddenBelow } from '@/access/roles'

import { ToolLinks } from './ToolLinks'

/** Sidebar links to the custom admin screens, for the roles that use them. */
export function AdminNavLinks({ user }: ServerProps) {
  const links = [
    { href: '/admin/service', label: 'Service du jour', min: 'staff' as const },
    { href: '/admin/stats', label: 'Statistiques', min: 'owner' as const },
  ]
    .filter((link) => !hiddenBelow(link.min)({ user }))
    .map(({ href, label }) => ({ href, label }))
  return links.length ? <ToolLinks links={links} /> : null
}
