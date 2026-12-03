import { Check, ChevronLeft, ChevronRight, ExternalLink, Phone, Printer, QrCode, UserX, X } from 'lucide-react'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { StatusBadge } from '@/components/dashboard/parts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDay } from '@/lib/format'
import type { Reservation } from '@/payload-types'
import { addDays, dayInZone } from '@/reservations/slots'
import { coversOf, groupByService } from '@/service/day'

import { setReservationStatus, toggleDishAvailability } from './serviceActions'
import { AdminPage, currentTenant, requireUser } from './shared'

import '@/components/dashboard/dashboard.css'

type Action = { status: Reservation['status']; label: string; primary?: boolean; icon?: ReactNode }
// One tap per step of a service; the last two undo a mis-tap.
const ACTIONS: Partial<Record<Reservation['status'], Action[]>> = {
  pending: [
    { status: 'confirmed', label: 'Confirmer', primary: true, icon: <Check aria-hidden /> },
    { status: 'declined', label: 'Refuser', icon: <X aria-hidden /> },
  ],
  confirmed: [
    { status: 'seated', label: 'Arrivé', primary: true, icon: <Check aria-hidden /> },
    { status: 'no-show', label: 'Absent', icon: <UserX aria-hidden /> },
  ],
  seated: [{ status: 'confirmed', label: 'Annuler l’arrivée' }],
  'no-show': [{ status: 'confirmed', label: 'Annuler l’absence' }],
}
const DAY = /^\d{4}-\d{2}-\d{2}$/

/** /admin/service: the day's bookings by service, one-tap statuses, and sold-out switches. Built for a phone. */
export async function ServiceView(props: AdminViewServerProps) {
  const user = requireUser(props, '/admin/service')
  const { payload } = props.initPageResult.req
  const { searchParams } = props
  const asUser = { user, overrideAccess: false } as const
  const page = (children: ReactNode) => (
    <AdminPage props={props} user={user} className="dash tw:flex tw:max-w-4xl tw:flex-col tw:gap-6 tw:pt-6 tw:pb-16">
      {children}
    </AdminPage>
  )

  const tenantId = await currentTenant(props, user, 'staff')
  if (tenantId === undefined) return page(<p>Votre compte n’est rattaché à aucun restaurant.</p>)

  const [tenant, { docs: settingsDocs }] = await Promise.all([
    payload.findByID({ collection: 'tenants', id: tenantId, depth: 0, ...asUser }),
    payload.find({ collection: 'restaurant-settings', where: { tenant: { equals: tenantId } }, limit: 1, depth: 0, ...asUser }),
  ])
  const settings = settingsDocs[0]
  const today = dayInZone(new Date(), settings?.timezone ?? 'Europe/Paris')
  const day = typeof searchParams?.day === 'string' && DAY.test(searchParams.day) ? searchParams.day : today
  const tab = searchParams?.tab === 'menu' ? 'menu' : 'bookings'
  const href = (next: { day?: string; tab?: string }) => `?day=${next.day ?? day}&tab=${next.tab ?? tab}`
  const site = `/${tenant.slug}/${settings?.defaultLocale ?? 'fr'}`

  let content: ReactNode
  if (tab === 'menu') {
    const { docs: dishes } = await payload.find({
      collection: 'dishes',
      where: { tenant: { equals: tenantId } },
      sort: 'name',
      depth: 0,
      pagination: false,
      locale: 'fr',
      ...asUser,
    })
    const soldOut = dishes.filter((d) => !d.available).length
    content = (
      <Card>
        <CardHeader>
          <CardTitle className="tw:text-base">Disponibilité des plats</CardTitle>
          <CardDescription>
            {soldOut ? `${soldOut} plat${soldOut > 1 ? 's' : ''} épuisé${soldOut > 1 ? 's' : ''}` : 'Tout est disponible'} · un plat
            épuisé disparaît aussitôt de la carte en ligne.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="tw:divide-y tw:divide-border">
            {dishes.map((dish) => (
              <li key={dish.id} data-testid="service-row" className="tw:flex tw:items-center tw:justify-between tw:gap-3 tw:py-3">
                <p className={`tw:font-medium ${dish.available ? '' : 'tw:text-muted-foreground tw:line-through'}`}>{dish.name}</p>
                <form action={toggleDishAvailability}>
                  <input type="hidden" name="id" value={dish.id} />
                  <input type="hidden" name="available" value={String(!dish.available)} />
                  <Button type="submit" variant={dish.available ? 'outline' : 'destructive'} aria-pressed={!dish.available} className="tw:min-w-32">
                    <span aria-hidden className={`tw:size-2 tw:rounded-full ${dish.available ? 'tw:bg-success' : 'tw:bg-white'}`} />
                    {dish.available ? 'Disponible' : 'Épuisé'}
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    )
  } else {
    const { docs: reservations } = await payload.find({
      collection: 'reservations',
      where: { tenant: { equals: tenantId }, day: { equals: day } },
      sort: 'time',
      depth: 0,
      pagination: false,
      ...asUser,
    })
    const groups = groupByService(reservations, settings?.services ?? [], day, 'Hors service')
    const pending = reservations.filter((r) => r.status === 'pending').length
    const { totalDocs: waiting } = await payload.count({
      collection: 'waitlist',
      where: { tenant: { equals: tenantId }, day: { equals: day }, status: { in: ['waiting', 'offered'] } },
      ...asUser,
    })
    content = (
      <>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <Badge variant="secondary" className="tw:text-sm">
            {coversOf(reservations)} couverts
          </Badge>
          <Badge variant="secondary" className="tw:text-sm">
            {reservations.length} réservation{reservations.length > 1 ? 's' : ''}
          </Badge>
          {pending ? (
            <Badge variant="outline" className="tw:gap-1.5 tw:text-sm">
              <span aria-hidden className="tw:size-2 tw:rounded-full tw:bg-warning" />
              {pending} à confirmer
            </Badge>
          ) : null}
          {waiting ? (
            <Badge variant="outline" className="tw:text-sm" asChild>
              <Link href="/admin/collections/waitlist">{waiting} en liste d’attente</Link>
            </Badge>
          ) : null}
        </div>
        {groups.length ? null : (
          <Card>
            <CardContent>
              <p className="tw:py-6 tw:text-center tw:text-muted-foreground">Aucune réservation ce jour-là.</p>
            </CardContent>
          </Card>
        )}
        {groups.map((group) => (
          <Card key={group.label} className="tw:gap-2">
            <CardHeader>
              <CardTitle className="tw:text-base">{group.label}</CardTitle>
              <CardAction>
                <Badge variant="secondary" className="tw:tabular-nums">
                  {group.covers} couverts
                </Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              <ul className="tw:divide-y tw:divide-border" aria-label={group.label}>
                {group.reservations.map((r) => (
                  <li key={r.id} data-testid="service-row" className="tw:flex tw:flex-col tw:gap-3 tw:py-4 tw:sm:flex-row tw:sm:items-center">
                    <div className="tw:flex tw:min-w-0 tw:flex-1 tw:gap-4">
                      <p className="tw:w-14 tw:shrink-0 tw:font-serif tw:text-xl tw:font-semibold tw:tabular-nums">{r.time}</p>
                      <div className="tw:min-w-0">
                        <p className="tw:font-semibold">
                          {r.name} <span className="tw:font-normal tw:text-muted-foreground">· {r.partySize} pers.</span>
                        </p>
                        <div className="tw:mt-1 tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1 tw:text-sm">
                          <StatusBadge status={r.status} />
                          {r.phone ? (
                            <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`} className="tw:inline-flex tw:items-center tw:gap-1 tw:text-muted-foreground tw:hover:text-foreground">
                              <Phone aria-hidden className="tw:size-3.5" /> {r.phone}
                            </a>
                          ) : null}
                        </div>
                        {r.notes ? <p className="tw:mt-1 tw:text-sm tw:text-muted-foreground">{r.notes}</p> : null}
                      </div>
                    </div>
                    <div className="tw:flex tw:gap-2 tw:sm:shrink-0">
                      {(ACTIONS[r.status] ?? []).map((a) => (
                        <form key={a.status} action={setReservationStatus} className="tw:flex-1 tw:sm:flex-none">
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="status" value={a.status} />
                          <Button type="submit" variant={a.primary ? 'default' : 'outline'} className="tw:h-11 tw:w-full tw:sm:w-auto">
                            {a.icon}
                            {a.label}
                          </Button>
                        </form>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </>
    )
  }

  return page(
    <>
      <header className="tw:flex tw:flex-col tw:gap-4 tw:md:flex-row tw:md:items-end tw:md:justify-between">
        <div>
          <p className="tw:text-sm tw:text-muted-foreground">{tenant.name}</p>
          <h1 className="tw:mt-1 tw:text-3xl tw:font-semibold">Service du jour</h1>
        </div>
        <div className="tw:flex tw:flex-wrap tw:gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={`${site}/menu/qr`} target="_blank" rel="noopener">
              <QrCode aria-hidden /> QR code des tables <ExternalLink aria-hidden className="tw:opacity-60" />
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={`${site}/menu`} target="_blank" rel="noopener">
              <Printer aria-hidden /> Carte imprimable <ExternalLink aria-hidden className="tw:opacity-60" />
            </a>
          </Button>
        </div>
      </header>

      <div className="tw:flex tw:flex-col tw:gap-3 tw:sm:flex-row tw:sm:items-center tw:sm:justify-between">
        <nav aria-label="Jour" className="tw:flex tw:items-center tw:gap-2">
          <Button variant="outline" size="icon" asChild>
            <Link href={href({ day: addDays(day, -1) })} aria-label="Jour précédent">
              <ChevronLeft aria-hidden />
            </Link>
          </Button>
          <p aria-live="polite" className="tw:min-w-0 tw:flex-1 tw:text-center tw:font-medium tw:first-letter:uppercase tw:sm:min-w-56">
            {day === today ? `Aujourd’hui · ${formatDay(day, 'fr')}` : formatDay(day, 'fr', 'full')}
          </p>
          <Button variant="outline" size="icon" asChild>
            <Link href={href({ day: addDays(day, 1) })} aria-label="Jour suivant">
              <ChevronRight aria-hidden />
            </Link>
          </Button>
          {day !== today ? (
            <Button variant="ghost" size="sm" asChild>
              <Link href={href({ day: today })}>Aujourd’hui</Link>
            </Button>
          ) : null}
        </nav>
        <nav aria-label="Vue" className="tw:inline-flex tw:self-start tw:rounded-lg tw:bg-muted tw:p-1 tw:sm:self-auto">
          {[
            { key: 'bookings', label: 'Réservations' },
            { key: 'menu', label: 'Carte' },
          ].map((t) => (
            <Button key={t.key} variant={tab === t.key ? 'outline' : 'ghost'} size="sm" asChild>
              <Link href={href({ tab: t.key })} aria-current={tab === t.key ? 'page' : undefined}>
                {t.label}
              </Link>
            </Button>
          ))}
        </nav>
      </div>

      {content}
    </>,
  )
}
