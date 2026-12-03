import { Flame, Leaf, Sprout, WheatOff } from 'lucide-react'

import { MediaImage } from '@/components/MediaImage'
import { formatPrice } from '@/lib/format'
import { asMedia, type Site } from '@/lib/site'
import type { Dish } from '@/payload-types'

const DIET_ICONS = { vegetarian: Leaf, vegan: Sprout, 'gluten-free': WheatOff, spicy: Flame } as const

/** One line of a printed menu: name ····· price, then description, diets and allergens. */
export function DishRow({ dish, site, compact = false }: { dish: Dish; site: Site; compact?: boolean }) {
  const { t, locale } = site
  const photo = asMedia(dish.image)
  return (
    <li className="flex gap-4 py-5 sm:gap-5">
      {photo ? (
        // Fixed square: the photo never shifts the price line while it loads.
        <MediaImage media={photo} size="thumbnail" sizes="96px" className="dish-photo size-20 shrink-0 rounded-2xl object-cover sm:size-24 print:hidden" />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline">
          <h4 className="dish-name font-display text-xl leading-snug sm:text-[1.375rem]">{dish.name}</h4>
          <span aria-hidden className="leader" />
          <p className="dish-price shrink-0 text-right font-semibold tabular-nums">
            {dish.prices.map((p, i) => (
              <span key={p.id ?? i} className="block sm:inline">
                {i > 0 ? <span aria-hidden className="hidden px-1.5 text-ink-soft sm:inline">/</span> : null}
                {p.label ? <span className="mr-1.5 text-sm font-normal text-ink-soft">{p.label}</span> : null}
                {formatPrice(p.amount, locale)}
              </span>
            ))}
          </p>
        </div>
        {dish.description ? <p className="mt-1 max-w-[60ch] text-ink-soft">{dish.description}</p> : null}
        {!compact && (dish.diets?.length || dish.extras?.length || dish.allergens?.length) ? (
          <div className="mt-3 space-y-2 text-sm">
            {dish.diets?.length ? (
              <ul className="flex flex-wrap gap-2">
                {dish.diets.map((d) => {
                  const Icon = DIET_ICONS[d]
                  return (
                    <li key={d} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 font-medium">
                      <Icon aria-hidden className="size-3.5 text-brand-ink" /> {t.diets[d]}
                    </li>
                  )
                })}
              </ul>
            ) : null}
            {dish.extras?.length ? (
              <p className="text-ink-soft">
                <span className="font-semibold text-ink">{t.menu.extras}</span> ·{' '}
                {dish.extras.map((e) => `${e.label ?? ''} +${formatPrice(e.amount, locale)}`).join(', ')}
              </p>
            ) : null}
            {dish.allergens?.length ? (
              <p className="text-ink-soft">
                <span className="font-semibold text-ink">{t.menu.allergens}</span> · {dish.allergens.map((a) => t.allergens[a]).join(', ')}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  )
}
