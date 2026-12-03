import { Gutter } from '@payloadcms/ui'
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  Check,
  ExternalLink,
  Hourglass,
  Minus,
  Newspaper,
  Plus,
  TrendingDown,
  TrendingUp,
  UserX,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { isSuperAdmin, tenantsWithRole } from '@/access/roles'
import { setReservationStatus, toggleDishAvailability } from '@/components/admin/serviceActions'
import { currentTenant, requireUser } from '@/components/admin/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { dashboardMetrics, trend } from '@/dashboard/metrics'
import { formatDay } from '@/lib/format'
import type { Reservation } from '@/payload-types'
import { addDays, dayInZone } from '@/reservations/slots'
import { coversOf, groupByService } from '@/service/day'
import { aggregateStats } from '@/stats/aggregate'

import { CoversChart, type CoversRow } from './CoversChart'

import './dashboard.css'

type Row = Pick<Reservation, 'id' | 'day' | 'time' | 'partySize' | 'status' | 'source' | 'name' | 'phone' | 'notes'>

const STATUS: Record<Reservation['status'], { label: string; dot: string }> = {
  pending: { label: 'À valider', dot: 'tw:bg-warning' },
  confirmed: { label: 'Confirmée', dot: 'tw:bg-chart-1' },
  seated: { label: 'Arrivée', dot: 'tw:bg-success' },
  'no-show': { label: 'Absent', dot: 'tw:bg-destructive' },
  declined: { label: 'Refusée', dot: 'tw:bg-muted-foreground' },
  cancelled: { label: 'Annulée', dot: 'tw:bg-muted-foreground' },
}
const SHOWN = 8

const dayLabel = (day: string, today: string) =>
  day === today ? 'Aujourd’hui' : day === addDays(today, 1) ? 'Demain' : formatDay(day, 'fr').replace(/ \d{4}$/, '')

/** Status as a dot plus words: never color alone. */
function StatusBadge({ status }: { status: Reservation['status'] }) {
  return (
    <Badge variant="outline" className="tw:gap-1.5 tw:font-normal">
      <span aria-hidden className={`tw:size-2 tw:rounded-full ${STATUS[status].dot}`} />
      {STATUS[status].label}
    </Badge>
  )
}

/** "+12 %" with an arrow and the period it compares to; neutral colors, the words carry the meaning. */
function Trend({ value, unit = ' %', suffix }: { value: number | null; unit?: string; suffix: string }) {
  if (value === null) return <span className="tw:text-muted-foreground">Pas de comparaison possible</span>
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus
  return (
    <span className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-1 tw:text-muted-foreground">
      <span className="tw:inline-flex tw:items-center tw:gap-1 tw:font-medium tw:whitespace-nowrap tw:text-foreground">
        <Icon aria-hidden className="tw:size-4" />
        {value > 0 ? '+' : value < 0 ? '−' : ''}
        {Math.abs(value)}
        {unit}
      </span>
      {suffix}
    </span>
  )
}

function Kpi({ title, value, icon, footer }: { title: string; value: ReactNode; icon: ReactNode; footer: ReactNode }) {
  return (
    <Card className="tw:gap-3">
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="tw:text-2xl tw:font-semibold tw:tabular-nums tw:sm:text-3xl">{value}</CardTitle>
        <CardAction className="tw:rounded-lg tw:bg-muted tw:p-2 tw:text-muted-foreground">{icon}</CardAction>
      </CardHeader>
      <CardFooter className="tw:text-xs tw:sm:text-sm">{footer}</CardFooter>
    </Card>
  )
}

function ReservationTable({ rows, today, actions, empty }: { rows: Row[]; today: string; actions: 'answer' | 'arrival' | 'none'; empty: string }) {
  if (!rows.length) return <p className="tw:py-10 tw:text-center tw:text-sm tw:text-muted-foreground">{empty}</p>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Quand</TableHead>
          <TableHead>Client</TableHead>
          <TableHead className="tw:hidden tw:text-right tw:sm:table-cell">Couverts</TableHead>
          <TableHead className="tw:hidden tw:md:table-cell">Origine</TableHead>
          <TableHead className="tw:hidden tw:sm:table-cell">Statut</TableHead>
          <TableHead className="tw:text-right">
            <span className="tw:sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.slice(0, SHOWN).map((r) => (
          <TableRow key={r.id}>
            <TableCell className="tw:whitespace-nowrap">
              <span className="tw:block tw:font-medium tw:sm:inline">{dayLabel(r.day, today)}</span>
              <span className="tw:block tw:tabular-nums tw:text-muted-foreground tw:sm:ml-2 tw:sm:inline">{r.time}</span>
            </TableCell>
            <TableCell className="tw:whitespace-normal">
              <Link href={`/admin/collections/reservations/${r.id}`} className="tw:font-medium tw:hover:underline">
                {r.name}
              </Link>
              {/* Phones: covers and status sit under the name, so the actions stay on screen. */}
              <p className="tw:text-xs tw:text-muted-foreground tw:sm:hidden">
                {r.partySize} couverts · {STATUS[r.status].label}
              </p>
              {r.notes ? <p className="tw:max-w-64 tw:truncate tw:text-xs tw:text-muted-foreground">{r.notes}</p> : null}
            </TableCell>
            <TableCell className="tw:hidden tw:text-right tw:tabular-nums tw:sm:table-cell">{r.partySize}</TableCell>
            <TableCell className="tw:hidden tw:text-muted-foreground tw:md:table-cell">{r.source === 'online' ? 'Site web' : 'Équipe'}</TableCell>
            <TableCell className="tw:hidden tw:sm:table-cell">
              <StatusBadge status={r.status} />
            </TableCell>
            <TableCell className="tw:text-right">
              <form action={setReservationStatus} className="tw:inline-flex tw:gap-1.5">
                <input type="hidden" name="id" value={r.id} />
                {actions === 'answer' ? (
                  <>
                    <Button size="sm" name="status" value="confirmed">
                      <Check aria-hidden /> <span className="tw:sr-only tw:sm:not-sr-only">Confirmer</span>
                    </Button>
                    <Button size="sm" variant="outline" name="status" value="declined">
                      <X aria-hidden /> <span className="tw:sr-only tw:sm:not-sr-only">Refuser</span>
                    </Button>
                  </>
                ) : actions === 'arrival' && (r.status === 'confirmed' || r.status === 'pending') ? (
                  <>
                    <Button size="sm" variant="outline" name="status" value="seated">
                      <Check aria-hidden /> <span className="tw:sr-only tw:sm:not-sr-only">Arrivé</span>
                    </Button>
                    <Button size="sm" variant="ghost" name="status" value="no-show">
                      <UserX aria-hidden /> <span className="tw:sr-only tw:sm:not-sr-only">Absent</span>
                    </Button>
                  </>
                ) : null}
              </form>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/**
 * /admin home: the restaurant at a glance. Sections follow the role in the restaurant picked in the
 * sidebar: staff get bookings and the menu switches, editors add content, owners add trends and charts.
 */
export async function DashboardView(props: AdminViewServerProps) {
  const user = requireUser(props, '/admin')
  const { payload } = props.initPageResult.req
  const asUser = { user, overrideAccess: false } as const
  const page = (children: ReactNode) => <Gutter className="dash tw:flex tw:flex-col tw:gap-6 tw:pt-6 tw:pb-16">{children}</Gutter>

  const tenantId = await currentTenant(props, user, 'staff')
  if (tenantId === undefined) {
    return page(
      <Card>
        <CardHeader>
          <CardTitle>Bienvenue</CardTitle>
          <CardDescription>Votre compte n’est rattaché à aucun restaurant pour le moment.</CardDescription>
        </CardHeader>
      </Card>,
    )
  }
  const isOwner = isSuperAdmin(user) || tenantsWithRole(user, 'owner').includes(tenantId)
  const isEditor = isSuperAdmin(user) || tenantsWithRole(user, 'editor').includes(tenantId)

  const [tenant, { docs: settingsDocs }] = await Promise.all([
    payload.findByID({ collection: 'tenants', id: tenantId, depth: 0, ...asUser }),
    payload.find({ collection: 'restaurant-settings', where: { tenant: { equals: tenantId } }, limit: 1, depth: 0, ...asUser }),
  ])
  const settings = settingsDocs[0]
  const services = settings?.services ?? []
  const now = new Date()
  const today = dayInZone(now, settings?.timezone ?? 'Europe/Paris')
  const ofTenant = { tenant: { equals: tenantId } }

  const [{ docs: bookings }, waitlist, { docs: soldOut }, dishCount, { docs: events }, { docs: posts }] = await Promise.all([
    payload.find({
      collection: 'reservations',
      where: { ...ofTenant, day: { greater_than_equal: addDays(today, -90), less_than_equal: addDays(today, 30) } },
      select: { day: true, time: true, partySize: true, status: true, source: true, name: true, phone: true, notes: true },
      sort: 'startsAt',
      pagination: false,
      depth: 0,
      ...asUser,
    }),
    payload.count({ collection: 'waitlist', where: { ...ofTenant, status: { in: ['waiting', 'offered'] }, day: { greater_than_equal: today } }, ...asUser }),
    payload.find({ collection: 'dishes', where: { ...ofTenant, available: { equals: false } }, limit: 6, depth: 0, select: { name: true }, ...asUser }),
    payload.count({ collection: 'dishes', where: ofTenant, ...asUser }),
    payload.find({
      collection: 'posts',
      where: { ...ofTenant, kind: { equals: 'event' }, eventStart: { greater_than_equal: now.toISOString() } },
      sort: 'eventStart',
      limit: 3,
      depth: 0,
      select: { title: true, eventStart: true },
      ...asUser,
    }),
    payload.find({
      collection: 'posts',
      where: { ...ofTenant, kind: { equals: 'news' } },
      sort: '-updatedAt',
      limit: 3,
      depth: 0,
      draft: true,
      select: { title: true, updatedAt: true, _status: true },
      ...asUser,
    }),
  ])

  const m = dashboardMetrics(bookings, today)
  const upcoming = bookings.filter((b) => b.day >= today && b.status !== 'cancelled' && b.status !== 'declined')
  const pending = upcoming.filter((b) => b.status === 'pending')
  const todays = upcoming.filter((b) => b.day === today)
  const later = upcoming.filter((b) => b.day > today && b.status !== 'pending')
  const service = groupByService(todays, services, today, 'Hors service')
  const busiest = Math.max(1, ...service.map((g) => g.covers))

  const past90 = Array.from({ length: 90 }, (_, i) => addDays(today, i - 89))
  const stats = aggregateStats(
    bookings.filter((b) => b.day <= today),
    services,
    past90,
    'Hors service',
  )
  const rows: CoversRow[] = stats.days.map(({ day, covers }) => ({ day, ...Object.fromEntries(covers.map((c, i) => [`s${i}`, c])) }))
  const last30 = bookings.filter((b) => b.day > addDays(today, -30) && b.day <= today)
  const online = last30.filter((b) => b.source === 'online').length
  const split30 = aggregateStats(last30, services, past90.slice(-30), 'Hors service').totals
  const siteUrl = `/${tenant.slug}/${settings?.defaultLocale ?? 'fr'}`
  const greeting = now.getHours() < 18 ? 'Bonjour' : 'Bonsoir'

  return page(
    <>
      <header className="tw:flex tw:flex-col tw:gap-4 tw:md:flex-row tw:md:items-end tw:md:justify-between">
        <div>
          <p className="tw:text-sm tw:text-muted-foreground tw:first-letter:uppercase">{formatDay(today, 'fr', 'full')}</p>
          <h1 className="tw:mt-1 tw:text-3xl tw:font-semibold tw:tracking-tight">
            {greeting}
            {user.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="tw:mt-1 tw:text-muted-foreground">{tenant.name}</p>
        </div>
        <div className="tw:flex tw:flex-wrap tw:gap-2">
          <Button variant="outline" asChild>
            <a href={siteUrl} target="_blank" rel="noopener">
              <ExternalLink aria-hidden /> Voir le site
            </a>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/service" data-testid="dashboard-service">
              <CalendarClock aria-hidden /> Service du jour
            </Link>
          </Button>
          <Button asChild>
            <Link href="/admin/collections/reservations/create">
              <CalendarPlus aria-hidden /> Nouvelle réservation
            </Link>
          </Button>
        </div>
      </header>

      <section aria-label="Chiffres clés" className="tw:grid tw:grid-cols-2 tw:gap-3 tw:sm:gap-4 tw:xl:grid-cols-4">
        <Kpi
          title="Couverts aujourd’hui"
          value={m.coversToday}
          icon={<Users aria-hidden className="tw:size-4" />}
          footer={<Trend value={trend(m.coversToday, m.coversSameDayLastWeek)} suffix="vs il y a 7 jours" />}
        />
        <Kpi
          title="À valider"
          value={m.pending}
          icon={<Hourglass aria-hidden className="tw:size-4" />}
          footer={<span className="tw:text-muted-foreground">{m.pending ? 'Demandes en attente de réponse' : 'Tout est traité'}</span>}
        />
        <Kpi
          title="Couverts sur 7 jours"
          value={m.coversNext7}
          icon={<CalendarCheck aria-hidden className="tw:size-4" />}
          footer={<Trend value={trend(m.coversNext7, m.coversPrev7)} suffix="vs 7 derniers jours" />}
        />
        {isOwner ? (
          <Kpi
            title="No-show sur 30 jours"
            value={m.noShow30 === null ? '—' : `${m.noShow30} %`}
            icon={<UserX aria-hidden className="tw:size-4" />}
            footer={
              <Trend
                value={m.noShow30 === null || m.noShowPrev30 === null ? null : m.noShow30 - m.noShowPrev30}
                unit=" pt"
                suffix="vs 30 jours précédents"
              />
            }
          />
        ) : (
          <Kpi
            title="Liste d’attente"
            value={waitlist.totalDocs}
            icon={<Users aria-hidden className="tw:size-4" />}
            footer={<span className="tw:text-muted-foreground">Personnes en attente d’une place</span>}
          />
        )}
      </section>

      <div className="tw:grid tw:gap-4 tw:xl:grid-cols-3">
        <div className="tw:xl:col-span-2">
          {isOwner ? (
            <CoversChart rows={rows} series={stats.labels} />
          ) : (
            <Card className="tw:h-full">
              <CardHeader>
                <CardTitle className="tw:text-base">Prochains jours</CardTitle>
                <CardDescription>Couverts réservés par jour</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="tw:grid tw:grid-cols-7 tw:gap-2">
                  {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((day) => (
                    <li key={day} className="tw:rounded-lg tw:bg-muted tw:p-3 tw:text-center">
                      <p className="tw:text-xs tw:text-muted-foreground">{dayLabel(day, today)}</p>
                      <p className="tw:mt-1 tw:text-xl tw:font-semibold tw:tabular-nums">{coversOf(upcoming.filter((b) => b.day === day))}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="tw:flex tw:flex-col tw:gap-4">
          <Card className="tw:gap-4">
            <CardHeader>
              <CardTitle className="tw:text-base">Service du jour</CardTitle>
              <CardDescription>
                {todays.length} réservation{todays.length > 1 ? 's' : ''} · {coversOf(todays)} couverts
                {isOwner ? '' : ` · ${waitlist.totalDocs} en attente`}
              </CardDescription>
            </CardHeader>
            <CardContent className="tw:flex tw:flex-col tw:gap-4">
              {service.length ? (
                service.map((g) => (
                  <div key={g.label}>
                    <div className="tw:mb-1.5 tw:flex tw:justify-between tw:text-sm">
                      <span className="tw:font-medium">{g.label}</span>
                      <span className="tw:tabular-nums tw:text-muted-foreground">
                        {g.covers} couverts · {g.reservations.length} table{g.reservations.length > 1 ? 's' : ''}
                      </span>
                    </div>
                    <Progress value={(g.covers / busiest) * 100} aria-label={`${g.label} : ${g.covers} couverts`} />
                  </div>
                ))
              ) : (
                <p className="tw:text-sm tw:text-muted-foreground">Aucune réservation aujourd’hui.</p>
              )}
            </CardContent>
            <CardFooter>
              <Button variant="link" className="tw:h-auto tw:px-0 tw:has-[>svg]:px-0" asChild>
                <Link href="/admin/service">
                  Ouvrir le service <ArrowRight aria-hidden />
                </Link>
              </Button>
            </CardFooter>
          </Card>

          {isOwner ? (
            <Card className="tw:gap-4">
              <CardHeader>
                <CardTitle className="tw:text-base">Sur 30 jours</CardTitle>
                <CardDescription>{last30.length} réservations</CardDescription>
              </CardHeader>
              <CardContent className="tw:flex tw:flex-col tw:gap-4 tw:text-sm">
                {[
                  { label: 'Réservées en ligne', value: online },
                  ...stats.labels.map((label, i) => ({ label: `Couverts · ${label}`, value: split30.byLabel[i] ?? 0, of: split30.covers })),
                ].map((item) => {
                  const whole = 'of' in item ? item.of || 1 : last30.length || 1
                  return (
                    <div key={item.label}>
                      <div className="tw:mb-1.5 tw:flex tw:justify-between">
                        <span>{item.label}</span>
                        <span className="tw:tabular-nums tw:text-muted-foreground">
                          {item.value} · {Math.round((item.value / whole) * 100)} %
                        </span>
                      </div>
                      <Progress value={(item.value / whole) * 100} aria-label={`${item.label} : ${Math.round((item.value / whole) * 100)} %`} />
                    </div>
                  )
                })}
              </CardContent>
              <CardFooter>
                <Button variant="link" className="tw:h-auto tw:px-0 tw:has-[>svg]:px-0" asChild>
                  <Link href="/admin/stats">
                    Toutes les statistiques <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="tw:text-base">Réservations</CardTitle>
          <CardDescription>Les demandes à traiter d’abord, puis le service du jour et les jours suivants.</CardDescription>
          <CardAction>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/collections/reservations">
                Tout voir <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue={pending.length ? 'pending' : 'today'}>
            <TabsList className="tw:max-w-full tw:justify-start tw:overflow-x-auto">
              <TabsTrigger value="pending">
                À valider <Badge variant="secondary" className="tw:ml-1 tw:tabular-nums">{pending.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="today">
                Aujourd’hui <Badge variant="secondary" className="tw:ml-1 tw:tabular-nums">{todays.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="later">
                À venir <Badge variant="secondary" className="tw:ml-1 tw:tabular-nums">{later.length}</Badge>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="pending" className="tw:mt-2">
              <ReservationTable rows={pending} today={today} actions="answer" empty="Aucune demande en attente." />
            </TabsContent>
            <TabsContent value="today" className="tw:mt-2">
              <ReservationTable rows={todays} today={today} actions="arrival" empty="Aucune réservation aujourd’hui." />
            </TabsContent>
            <TabsContent value="later" className="tw:mt-2">
              <ReservationTable rows={later} today={today} actions="none" empty="Rien de prévu pour les prochains jours." />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="tw:grid tw:gap-4 tw:lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="tw:text-base">La carte</CardTitle>
            <CardDescription>
              {soldOut.length ? `${soldOut.length} plat${soldOut.length > 1 ? 's' : ''} épuisé${soldOut.length > 1 ? 's' : ''}` : 'Tous les plats sont disponibles'} sur{' '}
              {dishCount.totalDocs}
            </CardDescription>
            {isEditor ? (
              <CardAction>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/admin/collections/dishes/create">
                    <Plus aria-hidden /> Plat
                  </Link>
                </Button>
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            {soldOut.length ? (
              <ul className="tw:divide-y tw:divide-border">
                {soldOut.map((dish) => (
                  <li key={dish.id} className="tw:flex tw:items-center tw:justify-between tw:gap-3 tw:py-2.5">
                    <span className="tw:flex tw:items-center tw:gap-2">
                      <UtensilsCrossed aria-hidden className="tw:size-4 tw:text-muted-foreground" />
                      {dish.name}
                    </span>
                    <form action={toggleDishAvailability}>
                      <input type="hidden" name="id" value={dish.id} />
                      <input type="hidden" name="available" value="true" />
                      <Button size="sm" variant="outline">
                        Remettre en carte
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tw:text-sm tw:text-muted-foreground">Un plat vient à manquer ? Marquez-le épuisé depuis le service du jour.</p>
            )}
          </CardContent>
          <CardFooter>
            <Button variant="link" className="tw:h-auto tw:px-0 tw:has-[>svg]:px-0" asChild>
              <Link href="/admin/service?tab=menu">
                Gérer les disponibilités <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {isEditor ? (
          <Card>
            <CardHeader>
              <CardTitle className="tw:text-base">Actualités et événements</CardTitle>
              <CardDescription>Ce que voient vos clients sur le site</CardDescription>
              <CardAction>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/admin/collections/posts/create">
                    <Plus aria-hidden /> Publication
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="tw:flex tw:flex-col tw:gap-5">
              <div>
                <p className="tw:mb-2 tw:text-xs tw:font-medium tw:tracking-wide tw:text-muted-foreground tw:uppercase">Événements à venir</p>
                {events.length ? (
                  <ul className="tw:flex tw:flex-col tw:gap-2">
                    {events.map((e) => (
                      <li key={e.id} className="tw:flex tw:items-center tw:gap-3">
                        <span className="tw:w-24 tw:shrink-0 tw:text-sm tw:tabular-nums tw:text-muted-foreground">
                          {e.eventStart ? formatDay(dayInZone(new Date(e.eventStart), settings?.timezone ?? 'Europe/Paris'), 'fr').replace(/ \d{4}$/, '') : ''}
                        </span>
                        <Link href={`/admin/collections/posts/${e.id}`} className="tw:font-medium tw:hover:underline">
                          {e.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="tw:text-sm tw:text-muted-foreground">Aucun événement prévu.</p>
                )}
              </div>
              <div>
                <p className="tw:mb-2 tw:text-xs tw:font-medium tw:tracking-wide tw:text-muted-foreground tw:uppercase">Dernières actualités</p>
                {posts.length ? (
                  <ul className="tw:flex tw:flex-col tw:gap-2">
                    {posts.map((p) => (
                      <li key={p.id} className="tw:flex tw:items-center tw:justify-between tw:gap-3">
                        <Link href={`/admin/collections/posts/${p.id}`} className="tw:flex tw:items-center tw:gap-2 tw:font-medium tw:hover:underline">
                          <Newspaper aria-hidden className="tw:size-4 tw:text-muted-foreground" />
                          {p.title}
                        </Link>
                        <Badge variant={p._status === 'draft' ? 'secondary' : 'outline'}>{p._status === 'draft' ? 'Brouillon' : 'Publiée'}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="tw:text-sm tw:text-muted-foreground">Pas encore d’actualité.</p>
                )}
              </div>
            </CardContent>
            <CardFooter className="tw:gap-4">
              <Button variant="link" className="tw:h-auto tw:px-0 tw:has-[>svg]:px-0" asChild>
                <Link href="/admin/collections/menus">
                  Modifier la carte <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button variant="link" className="tw:h-auto tw:px-0 tw:has-[>svg]:px-0" asChild>
                <Link href="/admin/collections/pages">
                  Pages du site <ArrowRight aria-hidden />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        ) : null}
      </div>
    </>,
  )
}
