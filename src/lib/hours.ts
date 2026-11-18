import type { Weekday } from '@/fields/options'
import { addDays, dayInZone, weekdayOf } from '@/reservations/slots'

type Service = { days: Weekday[]; opens: string; closes: string }
type Closure = { from: string; to: string }

export type OpeningStatus = { open: true; until: string } | { open: false; next?: { day: string; time: string } }

/** Wall-clock HH:MM of `now` in `timezone`. */
export const timeInZone = (now: Date, timezone: string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)

/** A service whose closing time is before its opening time ends the next day (e.g. 19:00 → 01:00). */
export const crossesMidnight = (s: { opens: string; closes: string }): boolean => s.closes < s.opens

/** Services running on `day` (YYYY-MM-DD), by opening time; none during an exceptional closure. */
export const servicesOnDay = <S extends Service>(services: S[], closures: Closure[], day: string): S[] =>
  closures.some((c) => c.from <= day && day <= c.to)
    ? []
    : services.filter((s) => s.days.includes(weekdayOf(day))).sort((a, b) => a.opens.localeCompare(b.opens))

/** Open right now (and until when), or the next opening within two weeks. HH:MM strings compare lexically. */
export function openingStatus(services: Service[], closures: Closure[], timezone: string, now = new Date()): OpeningStatus {
  const today = dayInZone(now, timezone)
  const time = timeInZone(now, timezone)
  const servicesOn = (day: string) => servicesOnDay(services, closures, day)

  const current =
    servicesOn(today).find((s) => s.opens <= time && (crossesMidnight(s) || time < s.closes)) ??
    // Last night's service may still be running after midnight.
    servicesOn(addDays(today, -1)).find((s) => crossesMidnight(s) && time < s.closes)
  if (current) return { open: true, until: current.closes }
  for (let i = 0; i <= 14; i++) {
    const day = addDays(today, i)
    const next = servicesOn(day).find((s) => i > 0 || s.opens > time)
    if (next) return { open: false, next: { day, time: next.opens } }
  }
  return { open: false }
}
