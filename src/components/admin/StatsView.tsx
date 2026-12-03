import { CalendarX, Globe, UserX, Users } from 'lucide-react'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'

import { CoversChart, type CoversRow } from '@/components/dashboard/CoversChart'
import { Kpi } from '@/components/dashboard/parts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDay } from '@/lib/format'
import { addDays, dayInZone } from '@/reservations/slots'
import { aggregateStats, percent } from '@/stats/aggregate'

import { AdminPage, currentTenant, requireUser } from './shared'

import '@/components/dashboard/dashboard.css'

const PERIODS = [30, 90] as const

/** /admin/stats: covers, service split and guest behaviour over the last 30 or 90 days (owners). */
export async function StatsView(props: AdminViewServerProps) {
  const user = requireUser(props, '/admin/stats')
  const { payload } = props.initPageResult.req
  const asUser = { user, overrideAccess: false } as const
  const page = (children: React.ReactNode) => (
    <AdminPage props={props} user={user} className="dash tw:flex tw:flex-col tw:gap-6 tw:pt-6 tw:pb-16">
      {children}
    </AdminPage>
  )

  const tenantId = await currentTenant(props, user, 'owner')
  if (tenantId === undefined) {
    return page(
      <Card>
        <CardHeader>
          <CardTitle>Statistiques</CardTitle>
          <CardDescription>Les statistiques sont réservées aux propriétaires d’un restaurant.</CardDescription>
        </CardHeader>
      </Card>,
    )
  }

  const period = Number(props.searchParams?.days) === 90 ? 90 : 30
  const [tenant, { docs: settingsDocs }] = await Promise.all([
    payload.findByID({ collection: 'tenants', id: tenantId, depth: 0, ...asUser }),
    payload.find({ collection: 'restaurant-settings', where: { tenant: { equals: tenantId } }, limit: 1, depth: 0, ...asUser }),
  ])
  const settings = settingsDocs[0]
  const today = dayInZone(new Date(), settings?.timezone ?? 'Europe/Paris')
  const days90 = Array.from({ length: 90 }, (_, i) => addDays(today, i - 89))
  const days = days90.slice(-period)
  const { docs: bookings } = await payload.find({
    collection: 'reservations',
    where: { tenant: { equals: tenantId }, day: { greater_than_equal: days90[0], less_than_equal: today } },
    select: { day: true, time: true, partySize: true, status: true, source: true },
    pagination: false,
    depth: 0,
    ...asUser,
  })
  const services = settings?.services ?? []
  // The chart always gets 90 days (its own 7/30/90 switch); tiles and table follow the selected period.
  const chart = aggregateStats(bookings, services, days90, 'Hors service')
  const rows: CoversRow[] = chart.days.map(({ day, covers }) => ({ day, ...Object.fromEntries(covers.map((c, i) => [`s${i}`, c])) }))
  const stats = aggregateStats(
    bookings.filter((b) => b.day >= days[0]),
    services,
    days,
    'Hors service',
  )
  const { totals } = stats
  const note = (text: string) => <span className="tw:text-muted-foreground">{text}</span>

  return page(
    <>
      <header className="tw:flex tw:flex-col tw:gap-4 tw:md:flex-row tw:md:items-end tw:md:justify-between">
        <div>
          <p className="tw:text-sm tw:text-muted-foreground">{tenant.name}</p>
          <h1 className="tw:mt-1 tw:text-3xl tw:font-semibold">Statistiques</h1>
          <p className="tw:mt-1 tw:text-sm tw:text-muted-foreground">
            Du {formatDay(days[0], 'fr')} au {formatDay(today, 'fr')} · {totals.bookings} réservation{totals.bookings > 1 ? 's' : ''}
          </p>
        </div>
        <nav aria-label="Période" className="tw:inline-flex tw:self-start tw:rounded-lg tw:bg-muted tw:p-1 tw:md:self-auto">
          {PERIODS.map((p) => (
            <Button key={p} variant={p === period ? 'outline' : 'ghost'} size="sm" asChild>
              <Link href={`?days=${p}`} aria-current={p === period ? 'page' : undefined}>
                {p} jours
              </Link>
            </Button>
          ))}
        </nav>
      </header>

      <section aria-label="Chiffres clés" className="tw:grid tw:grid-cols-2 tw:gap-3 tw:sm:gap-4 tw:xl:grid-cols-4">
        <Kpi title="Couverts" value={totals.covers.toLocaleString('fr')} icon={<Users aria-hidden className="tw:size-4" />} footer={note('Clients venus ou attendus')} />
        <Kpi
          title="Taux d’annulation"
          value={percent(totals.cancelled, totals.bookings)}
          icon={<CalendarX aria-hidden className="tw:size-4" />}
          footer={note(`${totals.cancelled} annulation${totals.cancelled > 1 ? 's' : ''}`)}
        />
        <Kpi
          title="Taux de no-show"
          value={percent(totals.noShow, totals.seated + totals.noShow)}
          icon={<UserX aria-hidden className="tw:size-4" />}
          footer={note('Parmi les arrivées notées en service')}
        />
        <Kpi
          title="Réservations en ligne"
          value={percent(totals.online, totals.bookings)}
          icon={<Globe aria-hidden className="tw:size-4" />}
          footer={note(`${totals.online} via le site`)}
        />
      </section>

      <CoversChart rows={rows} series={chart.labels} initialRange={period} />

      <Card>
        <CardHeader>
          <CardTitle className="tw:text-base">Répartition par service</CardTitle>
          <CardDescription>Couverts sur {period} jours</CardDescription>
        </CardHeader>
        <CardContent className="tw:flex tw:flex-col tw:gap-4">
          <details className="tw:group">
            <summary className="tw:cursor-pointer tw:text-sm tw:font-medium tw:text-primary">Voir les données</summary>
            <Table className="tw:mt-3" data-testid="stats-data">
              <TableHeader>
                <TableRow>
                  <TableHead>Jour</TableHead>
                  {stats.labels.map((label) => (
                    <TableHead key={label} className="tw:text-right">
                      {label}
                    </TableHead>
                  ))}
                  <TableHead className="tw:text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.days
                  .filter((d) => d.covers.some(Boolean))
                  .map(({ day, covers }) => (
                    <TableRow key={day}>
                      <TableHead scope="row" className="tw:font-normal">
                        {formatDay(day, 'fr')}
                      </TableHead>
                      {covers.map((value, i) => (
                        <TableCell key={i} className="tw:text-right tw:tabular-nums">
                          {value}
                        </TableCell>
                      ))}
                      <TableCell className="tw:text-right tw:font-medium tw:tabular-nums">{covers.reduce((a, b) => a + b, 0)}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </details>
          <ul className="tw:grid tw:gap-3 tw:sm:grid-cols-3">
            {stats.labels.map((label, i) => (
              <li key={label} className="tw:rounded-lg tw:bg-muted tw:p-4">
                <p className="tw:text-sm tw:text-muted-foreground">{label}</p>
                <p className="tw:mt-1 tw:text-2xl tw:font-semibold tw:tabular-nums">{totals.byLabel[i]}</p>
                <p className="tw:text-xs tw:text-muted-foreground">{percent(totals.byLabel[i], totals.covers)} des couverts</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>,
  )
}
