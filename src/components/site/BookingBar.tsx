'use client'

import { CalendarDays } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/** Booking call-to-action pinned in the thumb zone on phones; hidden on the booking pages themselves. */
export function BookingBar({ href, label, status }: { href: string; label: string; status: ReactNode }) {
  const pathname = usePathname()
  if (pathname.startsWith(href)) return null
  return (
    <div id="booking-bar" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_-20px_rgba(28,24,20,0.35)] lg:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="min-w-0 text-sm">{status}</div>
        <Link href={href} className="btn shrink-0 px-5">
          <CalendarDays aria-hidden className="size-4" />
          {label}
        </Link>
      </div>
    </div>
  )
}
