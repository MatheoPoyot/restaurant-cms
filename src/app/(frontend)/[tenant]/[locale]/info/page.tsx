import { Mail, MapPin, Navigation, Phone } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { MediaImage } from '@/components/MediaImage'
import { OpenStatus } from '@/components/site/OpenStatus'
import { SectionHeading } from '@/components/site/SectionHeading'
import { WEEKDAYS } from '@/fields/options'
import { formatDay, weekdayName } from '@/lib/format'
import { directionsUrl, getSite, statusText, telHref } from '@/lib/site'
import type { Media } from '@/payload-types'
import { dayInZone, weekdayOf } from '@/reservations/slots'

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
  const todayKey = weekdayOf(today)
  const closures = (s.closures ?? []).filter((c) => c.to >= today)
  const gallery = (s.gallery ?? []).filter((m): m is Media => typeof m === 'object')
  const hasMap = s.latitude != null && s.longitude != null
  const d = 0.006
  const bbox = hasMap ? [s.longitude! - d, s.latitude! - d / 2, s.longitude! + d, s.latitude! + d / 2].join(',') : ''
  const directions = directionsUrl(s)
  const actions = [
    s.phone ? { href: telHref(s.phone), label: t.actions.call, Icon: Phone } : null,
    directions ? { href: directions, label: t.actions.directions, Icon: Navigation } : null,
    s.email ? { href: `mailto:${s.email}`, label: t.actions.email, Icon: Mail } : null,
  ].filter((a) => a !== null)

  return (
    <div className="sections container-site py-12 sm:py-20">
      <h1 className="text-[clamp(2.75rem,11vw,6rem)] leading-[0.92]">{t.info.title}</h1>
      <OpenStatus status={statusText(site)} className="mt-4 text-lg" />

      {actions.length ? (
        <ul className="mt-8 grid grid-cols-3 gap-2 sm:flex sm:gap-3">
          {actions.map(({ href, label, Icon }, i) => (
            <li key={href}>
              <a
                href={href}
                rel="noopener"
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.97] sm:min-h-12 sm:flex-row sm:gap-2 sm:rounded-full sm:px-6 sm:text-base ${i === 0 ? 'bg-brand text-brand-contrast hover:brightness-110' : 'border border-line-strong/50 bg-surface hover:border-ink'}`}
              >
                <Icon aria-hidden className="size-5" /> {label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-16 grid gap-16 lg:grid-cols-2 lg:gap-20">
        <section aria-labelledby="hours" className="reveal">
          <SectionHeading id="hours" title={t.info.hours} />
          <table className="mt-4 w-full">
            <tbody className="divide-y divide-line">
              {WEEKDAYS.map(({ value: day }) => {
                const services = (s.services ?? []).filter((sv) => sv.days.includes(day)).sort((a, b) => a.opens.localeCompare(b.opens))
                const isToday = day === todayKey
                return (
                  <tr key={day} aria-current={isToday ? 'date' : undefined} className={isToday ? 'bg-surface font-semibold' : ''}>
                    <th scope="row" className="py-3.5 pr-4 pl-3 text-left font-medium capitalize">
                      {weekdayName(day, site.locale)}
                      {isToday ? <span className="kicker ml-2 rounded-full bg-brand px-2 py-0.5 text-[0.6875rem] text-brand-contrast">{t.info.today}</span> : null}
                    </th>
                    <td className={`py-3.5 pr-3 text-right tabular-nums ${services.length ? '' : 'text-ink-soft'}`}>
                      {services.length
                        ? services.map((sv) => (
                            <span key={sv.id ?? sv.opens} className="block">
                              {sv.opens} – {sv.closes}
                            </span>
                          ))
                        : t.info.closedDay}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {closures.length ? (
            <div className="mt-8 rounded-2xl border border-dashed border-line-strong/50 p-5">
              <h3 className="kicker font-sans text-brand-ink">{t.info.closures}</h3>
              <ul className="mt-3 space-y-1">
                {closures.map((c) => (
                  <li key={c.id}>
                    <span className="font-semibold">
                      {c.from === c.to ? formatDay(c.from, site.locale) : `${formatDay(c.from, site.locale)} → ${formatDay(c.to, site.locale)}`}
                    </span>
                    {c.reason ? <span className="text-ink-soft"> · {c.reason}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="contact" className="reveal">
          <SectionHeading id="contact" title={t.info.contact} />
          <address className="mt-6 space-y-3 text-lg not-italic">
            {s.address ? (
              <p className="flex items-center gap-3">
                <MapPin aria-hidden className="mt-1 size-5 shrink-0 text-brand-ink" />
                <span className="whitespace-pre-line">{s.address}</span>
              </p>
            ) : null}
            {s.phone ? (
              <p className="flex items-center gap-3">
                <Phone aria-hidden className="mt-1 size-5 shrink-0 text-brand-ink" />
                <a href={telHref(s.phone)} className="inline-flex min-h-11 items-center underline underline-offset-4 tabular-nums">
                  {s.phone}
                </a>
              </p>
            ) : null}
            {s.email ? (
              <p className="flex items-center gap-3">
                <Mail aria-hidden className="mt-1 size-5 shrink-0 text-brand-ink" />
                <a href={`mailto:${s.email}`} className="inline-flex min-h-11 items-center underline underline-offset-4 [overflow-wrap:anywhere]">
                  {s.email}
                </a>
              </p>
            ) : null}
          </address>
          {hasMap ? (
            <figure className="mt-8">
              <iframe
                title={t.info.map}
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${s.latitude},${s.longitude}`}
                className="aspect-[4/3] w-full rounded-2xl border border-line bg-line"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              <figcaption className="mt-2 text-sm">
                <a
                  href={`https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=17/${s.latitude}/${s.longitude}`}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {t.info.mapLink}
                </a>
              </figcaption>
            </figure>
          ) : null}
        </section>
      </div>

      {gallery.length ? (
        <section aria-labelledby="gallery" className="reveal mt-20 sm:mt-28">
          <SectionHeading id="gallery" title={t.info.gallery} />
          <ul className="mt-8 columns-2 gap-3 sm:columns-3 sm:gap-4 [&>li]:mb-3 sm:[&>li]:mb-4">
            {gallery.map((m) => (
              <li key={m.id} className="break-inside-avoid">
                <MediaImage media={m} size="card" sizes="(min-width: 640px) 33vw, 50vw" className="w-full rounded-2xl" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
