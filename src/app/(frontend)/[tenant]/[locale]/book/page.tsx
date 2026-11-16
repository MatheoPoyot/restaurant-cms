import { CalendarDays, Pencil, Users } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { AutoSubmitForm } from '@/components/AutoSubmitForm'
import { BookingForm, type SlotGroup } from '@/components/BookingForm'
import { OpenStatus } from '@/components/site/OpenStatus'
import { formatDay } from '@/lib/format'
import { getSite, statusText, telHref } from '@/lib/site'
import { coversByTime } from '@/reservations/create'
import { addDays, dayInZone, rulesFromSettings, slotsForDay, weekdayOf } from '@/reservations/slots'

// Availability changes with every booking: never cache this page.
export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ tenant: string; locale: string }>
  searchParams: Promise<{ date?: string; other?: string; guests?: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  return site ? { title: site.t.book.title } : {}
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const pick = (value?: string) => (typeof value === 'string' && DAY.test(value) ? value : undefined)

export default async function BookPage({ params, searchParams }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { t, settings } = site
  const rules = settings.reservations

  if (!rules?.enabled) {
    return (
      <div className="container-site max-w-2xl py-16 sm:py-24">
        <h1 className="text-[clamp(2.75rem,11vw,5rem)] leading-[0.95]">{t.book.title}</h1>
        <p className="mt-6 text-lg">{t.book.disabled}</p>
        {settings.phone ? (
          <a href={telHref(settings.phone)} className="btn mt-8">
            {t.actions.call} · {settings.phone}
          </a>
        ) : null}
      </div>
    )
  }

  const slotRules = rulesFromSettings(settings)
  const today = dayInZone(new Date(), settings.timezone)
  const lastDay = addDays(today, rules.maxDaysAhead)
  const maxParty = rules.maxPartySize
  const query = await searchParams
  const date = pick(query.other) ?? pick(query.date)
  const guests = Math.min(Math.max(Number.parseInt(query.guests ?? '2', 10) || 2, 1), maxParty)

  // Quick picks: the next 7 days that actually have a free slot (closed days never show up).
  const quickDays: string[] = []
  for (let i = 0; i <= Math.min(rules.maxDaysAhead, 30) && quickDays.length < 7; i++) {
    const day = addDays(today, i)
    if (slotsForDay(day, slotRules).length) quickDays.push(day)
  }
  const dayLabel = (day: string) =>
    day === today
      ? t.info.today
      : day === addDays(today, 1)
        ? new Intl.RelativeTimeFormat(site.locale, { numeric: 'auto' }).format(1, 'day') // "demain", "tomorrow"…
        : new Intl.DateTimeFormat(site.locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
            new Date(`${day}T12:00:00Z`),
          )

  let groups: SlotGroup[] = []
  if (date) {
    const times = slotsForDay(date, slotRules)
    const covers = rules.mode === 'auto' ? await coversByTime(site.payload, site.tenant.id, date) : new Map<string, number>()
    const services = (settings.services ?? []).filter((s) => s.days.includes(weekdayOf(date))).sort((a, b) => a.opens.localeCompare(b.opens))
    groups = services
      .map((service) => ({
        label: service.label,
        slots: times
          .filter((time) => service.opens <= time && time <= service.lastSeating)
          .map((time) => ({ time, full: rules.mode === 'auto' && (covers.get(time) ?? 0) + guests > (rules.capacityPerSlot ?? 0) })),
      }))
      .filter((g) => g.slots.length)
  }
  const hasFreeSlot = groups.some((g) => g.slots.some((s) => !s.full))
  const step = date ? 2 : 1

  return (
    <div className="container-site max-w-3xl py-12 sm:py-20">
      <h1 className="text-[clamp(2.75rem,11vw,5rem)] leading-[0.95]">{t.book.title}</h1>
      <OpenStatus status={statusText(site)} className="mt-4 text-ink-soft" />

      <ol className="mt-8 grid grid-cols-2 gap-2" aria-label={t.book.title}>
        {[t.book.step1, t.book.step2].map((label, i) => (
          <li
            key={label}
            aria-current={step === i + 1 ? 'step' : undefined}
            className={`border-t-4 pt-3 text-sm font-semibold ${step >= i + 1 ? 'border-brand text-ink' : 'border-line text-ink-soft'}`}
          >
            <span className="kicker block text-ink-soft">{String(i + 1).padStart(2, '0')}</span>
            {label}
          </li>
        ))}
      </ol>

      {date ? (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
          <p className="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold">
            <span className="inline-flex items-center gap-2 first-letter:uppercase">
              <CalendarDays aria-hidden className="size-5 text-brand-ink" />
              {formatDay(date, site.locale, 'full')}
            </span>
            <span className="inline-flex items-center gap-2 tabular-nums">
              <Users aria-hidden className="size-5 text-brand-ink" />
              <span className="sr-only">{t.book.guests} :</span>
              {guests}
            </span>
          </p>
          <Link href={`?guests=${guests}`} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
            <Pencil aria-hidden className="size-4" /> {t.book.change}
          </Link>
        </div>
      ) : (
        /* Step 1 is a plain GET form: works without JavaScript and keeps the choice in the URL. */
        <AutoSubmitForm method="get" className="mt-8 space-y-8">
          <fieldset>
            <legend className="font-semibold">{t.book.guests}</legend>
            {maxParty <= 10 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => (
                  <label key={n} className="chip">
                    <input type="radio" name="guests" value={n} defaultChecked={n === guests} className="sr-only" />
                    {n}
                  </label>
                ))}
              </div>
            ) : (
              <select name="guests" defaultValue={guests} aria-label={t.book.guests} className="field max-w-40">
                {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            )}
          </fieldset>

          <fieldset>
            <legend className="font-semibold">{t.book.date}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {quickDays.map((day) => (
                <label key={day} className="chip">
                  <input type="radio" name="date" value={day} className="sr-only" />
                  <span className="first-letter:uppercase">{dayLabel(day)}</span>
                </label>
              ))}
            </div>
            <details className="mt-4">
              <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{t.book.otherDate}</summary>
              <label htmlFor="other" className="sr-only">
                {t.book.otherDate}
              </label>
              <input id="other" name="other" type="date" min={today} max={lastDay} className="field max-w-xs" />
            </details>
          </fieldset>

          <button type="submit" className="btn w-full sm:w-auto">
            {t.book.showSlots}
          </button>
        </AutoSubmitForm>
      )}

      {date ? (
        hasFreeSlot ? (
          <BookingForm
            key={`${date}-${guests}`}
            tenant={site.tenant.slug}
            locale={site.locale}
            day={date}
            partySize={guests}
            groups={groups}
            t={t.book}
            siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          />
        ) : (
          <p role="status" className="mt-8 rounded-2xl border border-dashed border-line-strong/50 p-6 text-lg">
            {t.book.noSlots}{' '}
            <Link href={`?guests=${guests}`} className="font-semibold underline underline-offset-4">
              {t.book.change}
            </Link>
          </p>
        )
      ) : null}

      <p className="mt-10 text-sm text-ink-soft">
        {t.book.errors.party}
        {settings.phone ? (
          <>
            {' '}
            <a href={telHref(settings.phone)} className="font-semibold whitespace-nowrap text-ink underline underline-offset-4">
              {settings.phone}
            </a>
          </>
        ) : null}
      </p>
    </div>
  )
}
