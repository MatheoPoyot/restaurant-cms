import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { DishItem } from '@/components/DishItem'
import { formatDay, formatPrice, weekdayName } from '@/lib/format'
import { jsonLd } from '@/lib/jsonLd'
import { menuJsonLd } from '@/lib/schemaOrg'
import { getSite } from '@/lib/site'
import type { Dish, Menu } from '@/payload-types'
import { dayInZone } from '@/reservations/slots'

export const revalidate = 60

type Props = { params: Promise<{ tenant: string; locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  return site ? { title: site.t.menu.title } : {}
}

const isDish = (d: number | Dish): d is Dish => typeof d === 'object' && d.available !== false

export default async function MenuPage({ params }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const { payload, t } = site
  const today = dayInZone(new Date(), site.settings.timezone)

  const [menus, setMenus] = await Promise.all([
    payload.find({ collection: 'menus', where: { tenant: { equals: site.tenant.id } }, sort: 'order', depth: 2, limit: 20, locale: site.locale, overrideAccess: false }),
    payload.find({ collection: 'set-menus', where: { tenant: { equals: site.tenant.id } }, sort: 'order', depth: 1, limit: 20, locale: site.locale, overrideAccess: false }),
  ])
  const currentSetMenus = setMenus.docs.filter((m) => (!m.validFrom || m.validFrom <= today) && (!m.validUntil || today <= m.validUntil))

  const servedLabel = (menu: Menu) => {
    const days = menu.days?.map((d) => weekdayName(d, site.locale)).join(', ')
    const hours = menu.from && menu.until ? `${t.menu.from} ${menu.from} ${t.menu.to} ${menu.until}` : ''
    return days || hours ? `${t.menu.served} ${[days, hours].filter(Boolean).join(' ')}` : null
  }

  return (
    <div className="container-site py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(menuJsonLd(site, menus.docs, currentSetMenus)) }} />
      <h1 className="text-4xl font-bold">{t.menu.title}</h1>
      {!menus.docs.length && !currentSetMenus.length ? <p className="mt-6">{t.menu.empty}</p> : null}

      {currentSetMenus.length ? (
        <section className="mt-10">
          <h2 className="text-3xl font-bold">{t.menu.setMenus}</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {currentSetMenus.map((m) => (
              <article key={m.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-2xl font-bold">{m.name}</h3>
                  <p className="text-xl font-semibold">{formatPrice(m.price, site.locale)}</p>
                </div>
                {m.description ? <p className="mt-2 text-stone-700">{m.description}</p> : null}
                {m.validUntil ? <p className="mt-1 text-sm text-stone-600">{t.menu.validUntil} {formatDay(m.validUntil, site.locale)}</p> : null}
                <dl className="mt-4 space-y-3">
                  {(m.courses ?? []).map((course) => (
                    <div key={course.id}>
                      <dt className="font-semibold">{course.title}</dt>
                      <dd className="text-stone-700">{(course.choices ?? []).filter(isDish).map((d) => d.name).join(' · ')}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {menus.docs.map((menu) => (
        <section key={menu.id} className="mt-14">
          <h2 className="text-3xl font-bold">{menu.title}</h2>
          {servedLabel(menu) ? <p className="mt-1 text-stone-600">{servedLabel(menu)}</p> : null}
          {menu.description ? <p className="mt-2 text-stone-700">{menu.description}</p> : null}
          {(menu.sections ?? []).map((section) => (
            <div key={section.id} className="mt-8">
              <h3 className="border-b border-stone-300 pb-2 text-2xl font-semibold">{section.title}</h3>
              <ul className="divide-y divide-stone-200">
                {(section.dishes ?? []).filter(isDish).map((dish) => (
                  <DishItem key={dish.id} dish={dish} site={site} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
