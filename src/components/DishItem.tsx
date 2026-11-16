import { MediaImage } from '@/components/MediaImage'
import { formatPrice } from '@/lib/format'
import { asMedia, type Site } from '@/lib/site'
import type { Dish } from '@/payload-types'

export function DishItem({ dish, site }: { dish: Dish; site: Site }) {
  const { t, locale } = site
  const image = asMedia(dish.image)
  return (
    <li className="flex gap-4 py-4">
      {image ? <MediaImage media={image} size="thumbnail" sizes="96px" className="h-24 w-24 shrink-0 rounded-xl object-cover" /> : null}
      <div className="flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-lg font-semibold">{dish.name}</h4>
          <p className="font-semibold">
            {dish.prices.map((p) => `${p.label ? `${p.label} ` : ''}${formatPrice(p.amount, locale)}`).join(' · ')}
          </p>
        </div>
        {dish.description ? <p className="mt-1 text-stone-700">{dish.description}</p> : null}
        {dish.diets?.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {dish.diets.map((d) => (
              <li key={d} className="rounded-full bg-stone-200 px-3 py-0.5 text-sm">
                {t.diets[d]}
              </li>
            ))}
          </ul>
        ) : null}
        {dish.extras?.length ? (
          <p className="mt-2 text-sm text-stone-700">
            {t.menu.extras} : {dish.extras.map((e) => `${e.label ?? ''} +${formatPrice(e.amount, locale)}`).join(', ')}
          </p>
        ) : null}
        {dish.allergens?.length ? (
          <p className="mt-1 text-sm text-stone-600">
            {t.menu.allergens} : {dish.allergens.map((a) => t.allergens[a]).join(', ')}
          </p>
        ) : null}
      </div>
    </li>
  )
}
