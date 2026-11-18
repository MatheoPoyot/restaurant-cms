import config from '@payload-config'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { relId } from '@/access/roles'
import { ClaimForm } from '@/components/booking/ClaimForm'
import { format } from '@/i18n/messages'
import { formatDay } from '@/lib/format'
import { timeInZone } from '@/lib/hours'
import { getSite } from '@/lib/site'
import { verifyClaimToken } from '@/reservations/token'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false } }

type Props = { params: Promise<{ tenant: string; locale: string }>; searchParams: Promise<{ token?: string }> }

/** From the "a table freed up" email: confirm the held table before the hold runs out. */
export default async function ClaimPage({ params, searchParams }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { token = '' } = await searchParams
  const { t } = site
  const id = verifyClaimToken(token)
  // Server rights are fine here: the signed token proves the visitor received this offer.
  const payload = await getPayload({ config })
  const entry = id ? await payload.findByID({ collection: 'waitlist', id, depth: 0, disableErrors: true }) : null
  const ours = entry && relId(entry.tenant) === site.tenant.id
  const live = ours && entry.status === 'offered' && entry.offerExpiresAt && new Date(entry.offerExpiresAt) > new Date()

  let body
  if (live) {
    body = (
      <>
        <p className="text-lg first-letter:uppercase">
          {format(t.email.details, { partySize: entry.partySize, date: formatDay(entry.day, site.locale, 'full'), time: entry.time })}
        </p>
        <p className="mt-2 text-ink-soft">{format(t.waitlist.claimIntro, { time: timeInZone(new Date(entry.offerExpiresAt!), site.settings.timezone) })}</p>
        <ClaimForm token={token} t={{ book: t.book, waitlist: t.waitlist }} />
      </>
    )
  } else if (ours && entry.status === 'booked') {
    // Also what a guest sees right after claiming without JavaScript (the form posts, the page reloads).
    body = (
      <p role="status" className="text-lg">
        {t.waitlist.claimed}
      </p>
    )
  } else if (ours && (entry.status === 'expired' || entry.status === 'offered')) {
    body = (
      <>
        <p className="text-lg">{t.waitlist.expired}</p>
        <Link href={`${site.base}/book`} className="btn mt-6">
          {t.bookCta}
        </Link>
      </>
    )
  } else {
    body = <p className="text-lg">{t.cancel.invalid}</p>
  }

  return (
    <div className="container-site max-w-2xl py-12 sm:py-20">
      <h1 className="text-[clamp(2.5rem,10vw,4.5rem)] leading-[0.95]">{t.waitlist.claimTitle}</h1>
      <div className="mt-8 rounded-[2rem] border border-line bg-surface p-6 sm:p-10">{body}</div>
    </div>
  )
}
