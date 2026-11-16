import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { CancelForm } from '@/components/CancelForm'
import { format } from '@/i18n/messages'
import { formatDay } from '@/lib/format'
import { getSite } from '@/lib/site'
import { relId } from '@/access/roles'
import { verifyCancelToken } from '@/reservations/token'

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ tenant: string; locale: string }>
  searchParams: Promise<{ token?: string }>
}

export const metadata: Metadata = { robots: { index: false } }

// GET only shows a confirmation: mail scanners that open links must not cancel anything.
export default async function CancelPage({ params, searchParams }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { token } = await searchParams
  const t = site.t.cancel
  const id = verifyCancelToken(token)
  const payload = await getPayload({ config })
  const reservation = id ? await payload.findByID({ collection: 'reservations', id, depth: 0, disableErrors: true }) : null
  const valid =
    reservation &&
    relId(reservation.tenant) === site.tenant.id &&
    (reservation.status === 'pending' || reservation.status === 'confirmed')

  let body
  if (!valid) body = <p className="text-lg">{t.invalid}</p>
  else if (!reservation.startsAt || new Date(reservation.startsAt) <= new Date()) body = <p className="text-lg">{t.tooLate}</p>
  else
    body = (
      <CancelForm
        token={token!}
        t={t}
        question={format(t.question, {
          date: formatDay(reservation.day, site.locale, 'full'),
          time: reservation.time,
          partySize: reservation.partySize,
        })}
      />
    )

  return (
    <div className="container-site max-w-2xl py-12 sm:py-20">
      <h1 className="text-[clamp(2.5rem,10vw,4.5rem)] leading-[0.95]">{t.title}</h1>
      <div className="mt-8 rounded-[2rem] border border-line bg-surface p-6 sm:p-10">{body}</div>
    </div>
  )
}
