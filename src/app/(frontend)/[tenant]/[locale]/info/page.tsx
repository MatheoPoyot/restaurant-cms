import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { MediaImage } from '@/components/MediaImage'
import { WEEKDAYS } from '@/fields/options'
import { formatDay, weekdayName } from '@/lib/format'
import { getSite } from '@/lib/site'
import type { Media } from '@/payload-types'
import { dayInZone } from '@/reservations/slots'

export const revalidate = 60

type Props = { params: Promise<{ tenant: string; locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  return site ? { title: site.t.info.title } : {}
}

export default async function InfoPage({ params }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { settings: s, t } = site
  const today = dayInZone(new Date(), s.timezone)
  const closures = (s.closures ?? []).filter((c) => c.to >= today)
  const gallery = (s.gallery ?? []).filter((m): m is Media => typeof m === 'object')
  const hasMap = s.latitude != null && s.longitude != null
  const d = 0.006
  const bbox = hasMap ? [s.longitude! - d, s.latitude! - d / 2, s.longitude! + d, s.latitude! + d / 2].join(',') : ''

  return (
    <div className="container-site py-12">
      <h1 className="text-4xl font-bold">{t.info.title}</h1>
      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="text-2xl font-bold">{t.info.hours}</h2>
          <table className="mt-4 w-full">
            <tbody>
              {WEEKDAYS.map(({ value: day }) => {
                const services = (s.services ?? []).filter((sv) => sv.days.includes(day))
                return (
                  <tr key={day} className="border-b border-stone-200">
                    <th scope="row" className="py-2 pr-4 text-left font-medium capitalize">
                      {weekdayName(day, site.locale)}
                    </th>
                    <td className="py-2">
                      {services.length ? services.map((sv) => `${sv.opens} – ${sv.closes}`).join(', ') : t.info.closedDay}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {closures.length ? (
            <>
              <h3 className="mt-6 text-xl font-bold">{t.info.closures}</h3>
              <ul className="mt-2 list-disc pl-5">
                {closures.map((c) => (
                  <li key={c.id}>
                    {c.from === c.to ? formatDay(c.from, site.locale) : `${formatDay(c.from, site.locale)} → ${formatDay(c.to, site.locale)}`}
                    {c.reason ? ` · ${c.reason}` : ''}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>

        <section>
          <h2 className="text-2xl font-bold">{t.info.contact}</h2>
          <address className="mt-4 space-y-1 not-italic">
            {s.address ? <p className="whitespace-pre-line">{s.address}</p> : null}
            {s.phone ? (
              <p>
                <a href={`tel:${s.phone.replace(/\s/g, '')}`} className="underline">
                  {s.phone}
                </a>
              </p>
            ) : null}
            {s.email ? (
              <p>
                <a href={`mailto:${s.email}`} className="underline">
                  {s.email}
                </a>
              </p>
            ) : null}
          </address>
          {hasMap ? (
            <>
              <h3 className="sr-only">{t.info.map}</h3>
              <iframe
                title={t.info.map}
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${s.latitude},${s.longitude}`}
                className="mt-6 h-72 w-full rounded-2xl border-0"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              <a
                href={`https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=17/${s.latitude}/${s.longitude}`}
                className="mt-2 inline-block underline"
              >
                {t.info.mapLink}
              </a>
            </>
          ) : null}
        </section>
      </div>

      {gallery.length ? (
        <section className="mt-14">
          <h2 className="text-2xl font-bold">{t.info.gallery}</h2>
          <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
            {gallery.map((m) => (
              <li key={m.id}>
                <MediaImage media={m} size="card" sizes="(min-width: 768px) 33vw, 50vw" className="aspect-square w-full rounded-xl object-cover" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
