import { addDays } from '@/reservations/slots'
import { coversOf } from '@/service/day'

type Booking = { day: string; time: string; partySize: number; status: string }

/** % change from `previous` to `current`, or null when there is nothing to compare with. */
export const trend = (current: number, previous: number): number | null =>
  previous ? Math.round(((current - previous) / previous) * 100) : null

/** No-shows among the guests whose arrival was recorded, as a 0-100 rate (null without data). */
const noShowRate = (bookings: Booking[]): number | null => {
  const seated = bookings.filter((b) => b.status === 'seated').length
  const absent = bookings.filter((b) => b.status === 'no-show').length
  return seated + absent ? Math.round((absent / (seated + absent)) * 100) : null
}

/** Headline numbers of the admin dashboard, each with the period it is compared to. */
export function dashboardMetrics(bookings: Booking[], today: string) {
  const between = (from: string, to: string) => bookings.filter((b) => b.day >= from && b.day <= to)
  const lastWeek = addDays(today, -7)
  return {
    coversToday: coversOf(between(today, today)),
    coversSameDayLastWeek: coversOf(between(lastWeek, lastWeek)),
    coversNext7: coversOf(between(today, addDays(today, 6))),
    coversPrev7: coversOf(between(lastWeek, addDays(today, -1))),
    pending: bookings.filter((b) => b.status === 'pending' && b.day >= today).length,
    noShow30: noShowRate(between(addDays(today, -30), addDays(today, -1))),
    noShowPrev30: noShowRate(between(addDays(today, -60), addDays(today, -31))),
  }
}
