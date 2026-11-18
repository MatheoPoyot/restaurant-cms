import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

/** "N° 02 — À goûter" with an optional "see all" link. Numbering comes from the CSS counter. */
export function SectionHeading({ title, id, more }: { title: string; id?: string; more?: { href: string; label: string } }) {
  return (
    <div className="section-heading flex items-end justify-between gap-4 border-b border-ink pb-4">
      <div>
        <p className="section-number kicker text-brand-ink" aria-hidden />
        <h2 id={id} className="mt-2 text-[clamp(2rem,7vw,3.25rem)]">
          {title}
        </h2>
      </div>
      {more ? (
        <Link href={more.href} className="group inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold">
          <span className="underline decoration-1 underline-offset-4 group-hover:decoration-2">{more.label}</span>
          <ArrowRight aria-hidden className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  )
}
