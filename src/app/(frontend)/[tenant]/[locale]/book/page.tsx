import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BookingForm } from '@/components/BookingForm'
import { ChosenSummary } from '@/components/booking/ChosenSummary'
import { DatePartyPicker } from '@/components/booking/DatePartyPicker'
import { WaitlistForm } from '@/components/booking/WaitlistForm'
import { RichText } from '@/components/RichText'
import { OpenStatus } from '@/components/site/OpenStatus'
import { getSite, statusText, telHref } from '@/lib/site'
import { bookingOptions } from '@/reservations/options'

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

  const query = await searchParams
  const [options, { docs: extras }] = await Promise.all([
    bookingOptions(site, query),
    // Pages the restaurant chose to show here, e.g. private hire.
    site.payload.find({
      collection: 'pages',
      where: { tenant: { equals: site.tenant.id }, showOnBooking: { equals: true } },
      select: { title: true, content: true },
      sort: 'order',
      limit: 3,
      locale: site.locale,
      overrideAccess: false,
    }),
  ])
  const { date, guests, groups, hasFreeSlot } = options
  const fullTimes = groups.flatMap((g) => g.slots.filter((s) => s.full).map((s) => s.time))
  const step = date ? 2 : 1

  return (
    <div className="container-site max-w-3xl py-12 sm:py-20">
      <h1 className="page-title text-[clamp(2.75rem,11vw,5rem)] leading-[0.95]">{t.book.title}</h1>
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

      {date ? <ChosenSummary site={site} date={date} guests={guests} changeHref={`?guests=${guests}`} /> : <DatePartyPicker site={site} options={options} />}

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

      {date && fullTimes.length ? (
        <WaitlistForm
          key={`waitlist-${date}-${guests}`}
          tenant={site.tenant.slug}
          locale={site.locale}
          day={date}
          partySize={guests}
          fullTimes={fullTimes}
          t={{ book: t.book, waitlist: t.waitlist }}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
        />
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

      {extras.map((page) => (
        <section key={page.id} aria-labelledby={`extra-${page.id}`} className="mt-12 rounded-3xl border border-line bg-surface p-6 sm:p-10">
          <h2 id={`extra-${page.id}`} className="page-title text-[clamp(1.875rem,6vw,2.75rem)]">
            {page.title}
          </h2>
          <div className="mt-4">
            <RichText data={page.content} />
          </div>
          {settings.phone || settings.email ? (
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {settings.phone ? (
                <a href={telHref(settings.phone)} className="btn-outline">
                  {t.actions.call} · {settings.phone}
                </a>
              ) : null}
              {settings.email ? (
                <a href={`mailto:${settings.email}`} className="btn-outline min-w-0">
                  <span className="truncate">
                    {t.actions.email} · {settings.email}
                  </span>
                </a>
              ) : null}
            </div>
          ) : null}
        </section>
      ))}
    </div>
  )
}
