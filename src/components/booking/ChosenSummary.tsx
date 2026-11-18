import { CalendarDays, Pencil, Users } from 'lucide-react'
import Link from 'next/link'

import { formatDay } from '@/lib/format'
import type { Site } from '@/lib/site'

/** "Thursday 20 November · 2 guests — Change": the step 1 choice, folded once made. */
export function ChosenSummary({ site, date, guests, changeHref }: { site: Site; date: string; guests: number; changeHref: string }) {
  const { t, locale } = site
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
      <p className="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold">
        <span className="inline-flex items-center gap-2 first-letter:uppercase">
          <CalendarDays aria-hidden className="size-5 text-brand-ink" />
          {formatDay(date, locale, 'full')}
        </span>
        <span className="inline-flex items-center gap-2 tabular-nums">
          <Users aria-hidden className="size-5 text-brand-ink" />
          <span className="sr-only">{t.book.guests} :</span>
          {guests}
        </span>
      </p>
      <Link href={changeHref} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
        <Pencil aria-hidden className="size-4" /> {t.book.change}
      </Link>
    </div>
  )
}
