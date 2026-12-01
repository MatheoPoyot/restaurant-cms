import type { Site } from '@/lib/site'
import { formatPrice } from '@/lib/format'
import type { Dish } from '@/payload-types'

/** "6,00 € / 29,00 €": every price of a dish on one line (glass / bottle). */
export const priceLine = (dish: Dish, site: Site) => dish.prices.map((p) => formatPrice(p.amount, site.locale)).join(' / ')

/** Literal class names (Tailwind only ships classes it can read in the source). */
export const SM_COLS = ['', 'sm:grid-cols-1', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4'] as const
export const smCols = (n: number) => SM_COLS[Math.max(1, Math.min(n, 4))]
