import { Info } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PrintButton } from '@/components/PrintButton'
import { DishRow } from '@/components/site/DishRow'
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
  const query = { where: { tenant: { equals: site.tenant.id } }, sort: 'order', limit: 20, locale: site.locale, overrideAccess: false } as const

  const [menus, setMenus] = await Promise.all([
    payload.find({ collection: 'menus', depth: 2, ...query }),
    payload.find({ collection: 'set-menus', depth: 1, ...query }),
  ])
  const currentSetMenus = setMenus.docs.filter((m) => (!m.validFrom || m.validFrom <= today) && (!m.validUntil || today <= m.validUntil))

  const servedLabel = (menu: Menu) => {
    const days = menu.days?.map((d) => weekdayName(d, site.locale)).join(', ')
    const hours = menu.from && menu.until ? `${t.menu.from} ${menu.from} ${t.menu.to} ${menu.until}` : ''
    return days || hours ? `${t.menu.served} ${[days, hours].filter(Boolean).join(' ')}` : null
  }
  const anchors = [
    ...(currentSetMenus.length ? [{ id: 'set-menus', label: t.menu.setMenus }] : []),
    ...menus.docs.map((m) => ({ id: `menu-${m.id}`, label: m.title })),
  ]

  return (
    <div className="pb-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(menuJsonLd(site, menus.docs, currentSetMenus)) }} />

      <header className="container-site pt-12 pb-8 sm:pt-20">
        {site.settings.cuisine ? <p className="kicker text-brand-ink">{site.settings.cuisine}</p> : null}
        <h1 className="page-title mt-3 text-[clamp(3rem,13vw,7rem)] leading-[0.9]">{t.menu.title}</h1>
        <p className="mt-6 flex max-w-xl gap-3 text-ink-soft">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-ink" />
          {t.menu.allergenNotice}
        </p>
        <div className="mt-6">
          <PrintButton label={t.qr.printMenu} />
        </div>
      </header>

      {anchors.length > 1 ? (
        <nav aria-label={t.menu.title} className="sticky top-16 z-20 border-y border-line bg-paper/95 print:hidden">
          <ul className="container-site flex snap-x gap-2 overflow-x-auto py-3 [scrollbar-width:none]">
            {anchors.map((a) => (
              <li key={a.id} className="snap-start">
                <a href={`#${a.id}`} className="chip whitespace-nowrap">
                  {a.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className="sections container-site space-y-20 pt-12 sm:space-y-28 sm:pt-16">
        {!menus.docs.length && !currentSetMenus.length ? <p className="text-lg">{t.menu.empty}</p> : null}

        {currentSetMenus.length ? (
          <section aria-labelledby="set-menus" className="reveal">
            <p className="section-number kicker text-brand-ink" aria-hidden />
            <h2 id="set-menus" className="section-heading mt-2 border-b border-ink pb-4 text-[clamp(2rem,7vw,3.25rem)]">
              {t.menu.setMenus}
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {currentSetMenus.map((m) => (
                <article key={m.id} className="ticket">
                  <div className="relative flex items-start justify-between gap-4">
                    <h3 className="text-[1.75rem] leading-tight">{m.name}</h3>
                    <p className="font-display text-3xl leading-none text-brand-ink tabular-nums">{formatPrice(m.price, site.locale)}</p>
                  </div>
                  {m.description ? <p className="relative mt-2 text-ink-soft">{m.description}</p> : null}
                  <dl className="relative mt-6 space-y-4">
                    {(m.courses ?? []).map((course) => (
                      <div key={course.id} className="text-center">
                        <dt className="kicker text-ink-soft">{course.title}</dt>
                        <dd className="mt-1 font-display text-lg">
                          {(course.choices ?? [])
                            .filter(isDish)
                            .map((d) => d.name)
                            .join(' · ')}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {m.validUntil ? (
                    <p className="relative mt-6 text-center text-sm text-ink-soft">
                      {t.menu.validUntil} {formatDay(m.validUntil, site.locale)}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {menus.docs.map((menu) => (
          <section key={menu.id} aria-labelledby={`menu-${menu.id}`} className="reveal">
            <p className="section-number kicker text-brand-ink" aria-hidden />
            <div className="section-heading mt-2 border-b border-ink pb-4">
              <h2 id={`menu-${menu.id}`} className="text-[clamp(2rem,7vw,3.25rem)]">
                {menu.title}
              </h2>
              {servedLabel(menu) ? <p className="mt-2 text-ink-soft first-letter:uppercase">{servedLabel(menu)}</p> : null}
              {menu.description ? <p className="mt-2 max-w-[60ch] text-ink-soft">{menu.description}</p> : null}
            </div>
            {(menu.sections ?? []).map((section) => (
              <div key={section.id} className="mt-10">
                <h3 className="menu-category kicker flex items-center gap-4 font-sans text-brand-ink after:h-px after:flex-1 after:bg-line">
                  {section.title}
                </h3>
                <ul className="divide-y divide-line">
                  {(section.dishes ?? []).filter(isDish).map((dish) => (
                    <DishRow key={dish.id} dish={dish} site={site} />
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
