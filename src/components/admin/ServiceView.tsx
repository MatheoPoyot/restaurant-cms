import { DefaultTemplate } from '@payloadcms/next/templates'
import { getTenantFromCookie } from '@payloadcms/plugin-multi-tenant/utilities'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { isSuperAdmin, tenantsWithRole } from '@/access/roles'
import { formatDay } from '@/lib/format'
import type { Reservation, User } from '@/payload-types'
import { addDays, dayInZone } from '@/reservations/slots'
import { coversOf, groupByService } from '@/service/day'

import { setReservationStatus, toggleDishAvailability } from './serviceActions'

const STATUS_LABELS: Record<Reservation['status'], string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  declined: 'Refusée',
  cancelled: 'Annulée',
  seated: 'Arrivée',
  'no-show': 'Absent',
}
// One tap per step of a service; the last two undo a mis-tap.
const ACTIONS: Partial<Record<Reservation['status'], { status: Reservation['status']; label: string; tone?: 'ok' | 'danger' }[]>> = {
  pending: [
    { status: 'confirmed', label: 'Confirmer', tone: 'ok' },
    { status: 'declined', label: 'Refuser', tone: 'danger' },
  ],
  confirmed: [
    { status: 'seated', label: 'Arrivé', tone: 'ok' },
    { status: 'no-show', label: 'Absent', tone: 'danger' },
  ],
  seated: [{ status: 'confirmed', label: 'Annuler l’arrivée' }],
  'no-show': [{ status: 'confirmed', label: 'Annuler l’absence' }],
}
const DAY = /^\d{4}-\d{2}-\d{2}$/

/** /admin/service: the day's bookings by service, one-tap statuses, and sold-out switches. */
export async function ServiceView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, locale, visibleEntities } = initPageResult
  const user = req.user as (User & { collection: 'users' }) | null
  if (!user) redirect('/admin/login?redirect=%2Fadmin%2Fservice')
  const { payload } = req
  const asUser = { user, overrideAccess: false } as const

  const page = (children: ReactNode) => (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter className="service">{children}</Gutter>
    </DefaultTemplate>
  )

  // The restaurant picked in the sidebar selector, if the user may work there.
  const allowed = isSuperAdmin(user)
    ? (await payload.find({ collection: 'tenants', depth: 0, pagination: false, ...asUser })).docs.map((t) => t.id)
    : tenantsWithRole(user, 'staff')
  const selected = getTenantFromCookie(req.headers, 'number')
  const tenantId = typeof selected === 'number' && allowed.includes(selected) ? selected : allowed[0]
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
    content = (
      <ul className="service__list">
        {dishes.map((dish) => (
          <li key={dish.id} className="service__item service__item--dish" data-off={!dish.available || undefined}>
            <p className="service__name">{dish.name}</p>
            <form action={toggleDishAvailability}>
              <input type="hidden" name="id" value={dish.id} />
              <input type="hidden" name="available" value={String(!dish.available)} />
              <button type="submit" className="service__btn" data-tone={dish.available ? 'ok' : 'danger'} aria-pressed={!dish.available}>
                {dish.available ? 'Disponible' : 'Épuisé'}
              </button>
            </form>
          </li>
        ))}
      </ul>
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
        <p className="service__summary">
          <strong>{coversOf(reservations)} couverts</strong> · {reservations.length} réservation(s)
          {pending ? <span className="service__pill" data-tone="warning">{pending} à confirmer</span> : null}
          {waiting ? (
            <Link href="/admin/collections/waitlist" className="service__pill">
              {waiting} en liste d’attente
            </Link>
          ) : null}
        </p>
        {groups.length ? null : <p className="service__empty">Aucune réservation ce jour-là.</p>}
        {groups.map((group) => (
          <section key={group.label} className="service__group" aria-label={group.label}>
            <h2 className="service__group-title">
              {group.label} <span>{group.covers} couverts</span>
            </h2>
            <ul className="service__list">
              {group.reservations.map((r) => (
                <li key={r.id} className="service__item" data-status={r.status}>
                  <p className="service__time">{r.time}</p>
                  <div className="service__body">
                    <p className="service__name">
                      {r.name} <span>· {r.partySize} pers.</span>
                    </p>
                    <p className="service__meta">
                      <span className="service__pill" data-status={r.status}>
                        {STATUS_LABELS[r.status]}
                      </span>
                      {r.phone ? <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`}>{r.phone}</a> : null}
                    </p>
                    {r.notes ? <p className="service__notes">{r.notes}</p> : null}
                  </div>
                  <div className="service__actions">
                    {(ACTIONS[r.status] ?? []).map((a) => (
                      <form key={a.status} action={setReservationStatus}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="status" value={a.status} />
                        <button type="submit" className="service__btn" data-tone={a.tone}>
                          {a.label}
                        </button>
                      </form>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </>
    )
  }

  return page(
    <>
      <header className="service__header">
        <p className="service__kicker">{tenant.name}</p>
        <h1>Service du jour</h1>
        <nav className="service__days" aria-label="Jour">
          <Link href={href({ day: addDays(day, -1) })} aria-label="Jour précédent">
            ←
          </Link>
          <span aria-live="polite">{day === today ? `Aujourd’hui · ${formatDay(day, 'fr')}` : formatDay(day, 'fr', 'full')}</span>
          <Link href={href({ day: addDays(day, 1) })} aria-label="Jour suivant">
            →
          </Link>
          {day !== today ? <Link href={href({ day: today })}>Aujourd’hui</Link> : null}
        </nav>
        <nav className="service__tabs" aria-label="Vue">
          <Link href={href({ tab: 'bookings' })} aria-current={tab === 'bookings' ? 'page' : undefined}>
            Réservations
          </Link>
          <Link href={href({ tab: 'menu' })} aria-current={tab === 'menu' ? 'page' : undefined}>
            Carte
          </Link>
        </nav>
      </header>
      {content}
    </>,
  )
}
