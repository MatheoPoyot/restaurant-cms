import type { Site } from '@/lib/site'
import type { Dish, Media, Post, RestaurantSetting } from '@/payload-types'

/** Everything a home layout needs, loaded once by the page. */
export type HomeData = {
  site: Site
  now: Date
  events: Post[]
  news: Post[]
  /** Up to 6 available dishes from the first menu, with their photo populated. */
  signature: Dish[]
  gallery: Media[]
  /** Gallery minus the picture shown next to « La maison ». */
  mosaic: Media[]
  cover?: Media
  booking: boolean
  today: NonNullable<RestaurantSetting['services']>
  directions?: string
  kicker: string
}
