import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'

import { formatDay } from '@/lib/format'
import { addDays, dayInZone } from '@/reservations/slots'
import { aggregateStats, niceScale, percent } from '@/stats/aggregate'

import { AdminPage, currentTenant, requireUser } from './shared'

const PERIODS = [30, 90] as const
const short = (day: string) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

/** /admin/stats: covers, service split and guest behaviour over the last 30 or 90 days (owners). */
export async function StatsView(props: AdminViewServerProps) {
  const user = requireUser(props, '/admin/stats')
  const { payload } = props.initPageResult.req
  const asUser = { user, overrideAccess: false } as const
  const page = (children: React.ReactNode) => (
    <AdminPage props={props} user={user} className="stats">
      {children}
    </AdminPage>
  )

  const tenantId = await currentTenant(props, user, 'owner')
  if (tenantId === undefined) return page(<p>Les statistiques sont réservées aux propriétaires d’un restaurant.</p>)

  const period = Number(props.searchParams?.days) === 90 ? 90 : 30
  const [tenant, { docs: settingsDocs }] = await Promise.all([
    payload.findByID({ collection: 'tenants', id: tenantId, depth: 0, ...asUser }),
    payload.find({ collection: 'restaurant-settings', where: { tenant: { equals: tenantId } }, limit: 1, depth: 0, ...asUser }),
  ])
  const settings = settingsDocs[0]
  const today = dayInZone(new Date(), settings?.timezone ?? 'Europe/Paris')
  const days = Array.from({ length: period }, (_, i) => addDays(today, i - period + 1))
  const { docs: bookings } = await payload.find({
    collection: 'reservations',
    where: { tenant: { equals: tenantId }, day: { greater_than_equal: days[0], less_than_equal: today } },
    select: { day: true, time: true, partySize: true, status: true, source: true },
    pagination: false,
    depth: 0,
    ...asUser,
  })
  const stats = aggregateStats(bookings, settings?.services ?? [], days, 'Hors service')
  const { totals } = stats
  const scale = niceScale(Math.max(0, ...stats.days.map((d) => d.covers.reduce((a, b) => a + b, 0))))

  const tiles = [
    { label: 'Couverts', value: totals.covers.toLocaleString('fr') },
    { label: 'Taux d’annulation', value: percent(totals.cancelled, totals.bookings) },
    { label: 'Taux de no-show', value: percent(totals.noShow, totals.seated + totals.noShow) },
    { label: 'Réservations en ligne', value: percent(totals.online, totals.bookings) },
  ]

  return page(
    <>
      <header className="service__header">
        <p className="service__kicker">{tenant.name}</p>
        <h1>Statistiques</h1>
        <nav className="service__tabs" aria-label="Période">
          {PERIODS.map((p) => (
            <Link key={p} href={`?days=${p}`} aria-current={p === period ? 'page' : undefined}>
              {p} jours
            </Link>
          ))}
        </nav>
      </header>

      <ul className="stats__tiles">
        {tiles.map((tile) => (
          <li key={tile.label} className="stats__tile">
            <span className="stats__tile-label">{tile.label}</span>
            <span className="stats__tile-value">{tile.value}</span>
          </li>
        ))}
      </ul>
      <p className="stats__note">
        {totals.bookings} réservation(s) du {formatDay(days[0], 'fr')} au {formatDay(today, 'fr')}. Le taux de no-show compte les
        clients marqués « Arrivé » ou « Absent » dans Service du jour.
      </p>

      <figure className="stats__chart" aria-labelledby="stats-chart-title">
        <figcaption id="stats-chart-title" className="stats__chart-title">
          Couverts par jour
        </figcaption>
        <ul className="stats__legend">
          {stats.labels.map((label, i) => (
            <li key={label}>
              <span className="stats__swatch" data-series={i} aria-hidden /> {label} <strong>{totals.byLabel[i]}</strong>
            </li>
          ))}
        </ul>
        {/* The table below carries the same numbers for screen readers. */}
        <div className="stats__plot" aria-hidden>
          <div className="stats__axis">
            {scale.ticks.map((tick) => (
              <span key={tick} style={{ bottom: `${(tick / scale.max) * 100}%` }}>
                {tick}
              </span>
            ))}
          </div>
          <div className="stats__area">
            {scale.ticks.map((tick) => (
              <span key={tick} className="stats__grid" style={{ bottom: `${(tick / scale.max) * 100}%` }} />
            ))}
            <div className="stats__bars">
              {stats.days.map(({ day, covers }) => {
                const total = covers.reduce((a, b) => a + b, 0)
                const tip = `${formatDay(day, 'fr')} : ${total} couverts${total ? ` (${stats.labels.map((l, i) => (covers[i] ? `${l} ${covers[i]}` : null)).filter(Boolean).join(', ')})` : ''}`
                return (
                  <div key={day} className="stats__col" title={tip}>
                    <div className="stats__stack" style={{ height: `${(total / scale.max) * 100}%` }}>
                      {covers.map((value, i) => (value ? <span key={i} data-series={i} style={{ flexGrow: value }} /> : null))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        <div className="stats__x" aria-hidden>
          <span>{short(days[0])}</span>
          <span>{short(days[Math.floor(days.length / 2)])}</span>
          <span>{short(today)}</span>
        </div>
      </figure>

      <details className="stats__data">
        <summary>Voir les données</summary>
        <table>
          <caption className="sr-only">Couverts par jour et par service</caption>
          <thead>
            <tr>
              <th scope="col">Jour</th>
              {stats.labels.map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {stats.days
              .filter((d) => d.covers.some(Boolean))
              .map(({ day, covers }) => (
                <tr key={day}>
                  <th scope="row">{formatDay(day, 'fr')}</th>
                  {covers.map((value, i) => (
                    <td key={i}>{value}</td>
                  ))}
                  <td>{covers.reduce((a, b) => a + b, 0)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </>,
  )
}
