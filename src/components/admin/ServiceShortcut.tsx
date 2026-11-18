import Link from 'next/link'
import type { ServerProps } from 'payload'

import { hiddenBelow } from '@/access/roles'

/** Dashboard shortcut: during service, the floor team lands one tap away from today's bookings. */
export function ServiceShortcut({ user }: ServerProps) {
  if (hiddenBelow('staff')({ user })) return null
  return (
    <Link href="/admin/service" className="service-shortcut">
      <span>Service du jour</span>
      <span aria-hidden>→</span>
    </Link>
  )
}
