import type { Weekday } from '@/fields/options'
import { crossesMidnight } from '@/lib/hours'
import { HOLDS_TABLE } from '@/reservations/create'
import { weekdayOf } from '@/reservations/slots'

type Booking = { time: string; partySize: number; status: string }
type Service = { label: string; days: Weekday[]; opens: string; closes: string }

export type ServiceGroup<T extends Booking> = { label: string; reservations: T[]; covers: number }

/** Covers that will actually sit down (pending, confirmed, arrived). */
export const coversOf = (reservations: Booking[]): number =>
  reservations.filter((r) => (HOLDS_TABLE as readonly string[]).includes(r.status)).reduce((sum, r) => sum + r.partySize, 0)

/**
 * The day's bookings grouped by the service they start in (lunch, dinner…), in service order and by
 * time inside each group. Bookings outside every service (typed by hand) land in `otherLabel`.
 */
export function groupByService<T extends Booking>(reservations: T[], services: Service[], day: string, otherLabel: string): ServiceGroup<T>[] {
  const todays = services.filter((s) => s.days.includes(weekdayOf(day))).sort((a, b) => a.opens.localeCompare(b.opens))
  const groups = todays.map((s) => ({ label: s.label, opens: s.opens, closes: s.closes, reservations: [] as T[] }))
  const other = { label: otherLabel, reservations: [] as T[] }
  for (const r of [...reservations].sort((a, b) => a.time.localeCompare(b.time))) {
    // Bookings start on the service's own day (last seating is before midnight), so a late service has no upper bound.
    ;(groups.find((g) => g.opens <= r.time && (crossesMidnight(g) || r.time <= g.closes)) ?? other).reservations.push(r)
  }
  return [...groups, other]
    .filter((g) => g.reservations.length)
    .map((g) => ({ label: g.label, reservations: g.reservations, covers: coversOf(g.reservations) }))
}
