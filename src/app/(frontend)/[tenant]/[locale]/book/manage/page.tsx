import config from '@payload-config'
import { CalendarDays, Clock, Users } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { relId } from '@/access/roles'
import { ChosenSummary } from '@/components/booking/ChosenSummary'
import { DatePartyPicker } from '@/components/booking/DatePartyPicker'
import { ModifyForm } from '@/components/booking/ModifyForm'
import { CancelForm } from '@/components/CancelForm'
import { format } from '@/i18n/messages'
import { formatDay } from '@/lib/format'
import { getSite } from '@/lib/site'
import { bookingOptions } from '@/reservations/options'
import { verifyCancelToken } from '@/reservations/token'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false } }

type Props = {
  params: Promise<{ tenant: string; locale: string }>
  searchParams: Promise<{ token?: string; date?: string; other?: string; guests?: string }>
}

/** Reached from the signed link in every guest email: see, change or cancel the booking. */
export default async function ManagePage({ params, searchParams }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const query = await searchParams
  const token = typeof query.token === 'string' ? query.token : ''
  const { t } = site
  const id = verifyCancelToken(token)
  const payload = await getPayload({ config })
  // Server rights are fine here: the signed token proves the visitor received this booking's email.
  const reservation = id ? await payload.findByID({ collection: 'reservations', id, depth: 0, disableErrors: true }) : null
  const valid =
    reservation &&
    relId(reservation.tenant) === site.tenant.id &&
    (reservation.status === 'pending' || reservation.status === 'confirmed')
  const past = valid && (!reservation.startsAt || new Date(reservation.startsAt) <= new Date())

  const shell = (children: React.ReactNode) => (
    <div className="container-site max-w-3xl py-12 sm:py-20">
      <h1 className="text-[clamp(2.5rem,10vw,4.5rem)] leading-[0.95]">{t.manage.title}</h1>
      {children}
    </div>
  )
  // Also what a guest sees after cancelling without JavaScript (the form posts and the page reloads).
  if (reservation?.status === 'cancelled' && relId(reservation.tenant) === site.tenant.id)
    return shell(
      <p role="status" className="mt-8 rounded-[2rem] border border-line bg-surface p-6 text-lg sm:p-10">
        {t.cancel.done}
      </p>,
    )
  if (!valid) return shell(<p className="mt-8 rounded-[2rem] border border-line bg-surface p-6 text-lg sm:p-10">{t.cancel.invalid}</p>)
  if (past) return shell(<p className="mt-8 rounded-[2rem] border border-line bg-surface p-6 text-lg sm:p-10">{t.cancel.tooLate}</p>)

  const options = await bookingOptions(site, query, { guests: reservation.partySize }, reservation.id)
  const keep = `token=${encodeURIComponent(token)}`

  return shell(
    <>
      <section aria-labelledby="current" className="mt-8 rounded-[2rem] border border-line bg-surface p-6 sm:p-8">
        <h2 id="current" className="kicker font-sans text-brand-ink">
          {t.manage.yourBooking}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-lg font-semibold">
          <li className="inline-flex items-center gap-2 first-letter:uppercase">
            <CalendarDays aria-hidden className="size-5 text-brand-ink" /> {formatDay(reservation.day, site.locale, 'full')}
          </li>
          <li className="inline-flex items-center gap-2 tabular-nums">
            <Clock aria-hidden className="size-5 text-brand-ink" /> {reservation.time}
          </li>
          <li className="inline-flex items-center gap-2 tabular-nums">
            <Users aria-hidden className="size-5 text-brand-ink" />
            <span className="sr-only">{t.book.guests} :</span> {reservation.partySize}
          </li>
        </ul>
        <p className="mt-3 text-ink-soft">{reservation.status === 'pending' ? t.manage.statusPending : t.manage.statusConfirmed}</p>
      </section>

      <section aria-labelledby="modify" className="mt-12">
        <h2 id="modify" className="text-3xl">
          {t.manage.modify}
        </h2>
        {options.date ? (
          <>
            <ChosenSummary site={site} date={options.date} guests={options.guests} changeHref={`?${keep}&guests=${options.guests}`} />
            {options.hasFreeSlot ? (
              <ModifyForm
                key={`${options.date}-${options.guests}`}
                token={token}
                day={options.date}
                partySize={options.guests}
                currentTime={options.date === reservation.day ? reservation.time : undefined}
                groups={options.groups}
                t={{ book: t.book, manage: t.manage }}
              />
            ) : (
              <p role="status" className="mt-8 rounded-2xl border border-dashed border-line-strong/50 p-6 text-lg">
                {t.book.noSlots}
              </p>
            )}
          </>
        ) : (
          <DatePartyPicker site={site} options={options} hidden={{ token }} />
        )}
      </section>

      <section aria-labelledby="cancel" className="mt-16 border-t border-line pt-10">
        <h2 id="cancel" className="text-3xl">
          {t.manage.cancelTitle}
        </h2>
        <div className="mt-2">
          <CancelForm
            token={token}
            t={t.cancel}
            question={format(t.cancel.question, {
              date: formatDay(reservation.day, site.locale, 'full'),
              time: reservation.time,
              partySize: reservation.partySize,
            })}
          />
        </div>
      </section>
    </>,
  )
}
