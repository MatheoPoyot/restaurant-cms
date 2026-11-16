import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { BookingForm } from '@/components/BookingForm'
import { getSite } from '@/lib/site'
import { coversByTime } from '@/reservations/create'
import { addDays, dayInZone, rulesFromSettings, slotsForDay } from '@/reservations/slots'

// Availability changes with every booking: never cache this page.
export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ tenant: string; locale: string }>
  searchParams: Promise<{ date?: string; guests?: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  return site ? { title: site.t.book.title } : {}
}

export default async function BookPage({ params, searchParams }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { t, settings } = site
  const rules = settings.reservations

  if (!rules?.enabled) {
    return (
      <div className="container-site py-12">
        <h1 className="text-4xl font-bold">{t.book.title}</h1>
        <p className="mt-6">{t.book.disabled}</p>
      </div>
    )
  }

  const today = dayInZone(new Date(), settings.timezone)
  const lastDay = addDays(today, rules.maxDaysAhead)
  const maxParty = rules.maxPartySize
  const query = await searchParams
  const date = typeof query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? query.date : undefined
  const guests = Math.min(Math.max(Number.parseInt(query.guests ?? '2', 10) || 2, 1), maxParty)

  let slots: { time: string; full: boolean }[] = []
  if (date) {
    const times = slotsForDay(date, rulesFromSettings(settings))
    const covers = rules.mode === 'auto' ? await coversByTime(site.payload, site.tenant.id, date) : new Map<string, number>()
    slots = times.map((time) => ({
      time,
      full: rules.mode === 'auto' && (covers.get(time) ?? 0) + guests > (rules.capacityPerSlot ?? 0),
    }))
  }

  return (
    <div className="container-site max-w-3xl py-12">
      <h1 className="text-4xl font-bold">{t.book.title}</h1>

      {/* Step 1 is a plain GET form: works without JavaScript and keeps the choice in the URL. */}
      <form method="get" className="mt-8 grid items-end gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="date" className="block font-medium">
            {t.book.date}
          </label>
          <input id="date" name="date" type="date" required min={today} max={lastDay} defaultValue={date} className="field" />
        </div>
        <div>
          <label htmlFor="guests" className="block font-medium">
            {t.book.guests}
          </label>
          <select id="guests" name="guests" defaultValue={guests} className="field">
            {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn">
          {t.book.showSlots}
        </button>
      </form>

      {date ? (
        slots.some((s) => !s.full) ? (
          <BookingForm
            key={`${date}-${guests}`}
            tenant={site.tenant.slug}
            locale={site.locale}
            day={date}
            partySize={guests}
            slots={slots}
            t={t.book}
            siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          />
        ) : (
          <p role="status" className="mt-8">
            {t.book.noSlots}
          </p>
        )
      ) : null}
      <p className="mt-6 text-sm text-stone-600">{t.book.errors.party}</p>
    </div>
  )
}
