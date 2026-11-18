import { TZDate } from '@date-fns/tz'

import type { Weekday } from '@/fields/options'
import type { RestaurantSetting } from '@/payload-types'

export type ReservationRules = {
  timezone: string
  services: { days: Weekday[]; opens: string; lastSeating: string }[]
  closures: { from: string; to: string }[]
  slotMinutes: number
  minNoticeHours: number
  maxDaysAhead: number
}

export const rulesFromSettings = (s: RestaurantSetting): ReservationRules => ({
  timezone: s.timezone,
  services: (s.services ?? []).map((x) => ({ days: x.days, opens: x.opens, lastSeating: x.lastSeating })),
  closures: (s.closures ?? []).map((x) => ({ from: x.from, to: x.to })),
  slotMinutes: Number(s.reservations?.slotMinutes ?? 30),
  minNoticeHours: s.reservations?.minNoticeHours ?? 2,
  maxDaysAhead: s.reservations?.maxDaysAhead ?? 60,
})

const WEEKDAY_BY_INDEX: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const toHHMM = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** UTC instant of a wall-clock time in `timezone`; handles daylight-saving changes. */
export const zonedToUtc = (day: string, time: string, timezone: string): Date => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(new TZDate(y, m - 1, d, Number(time.slice(0, 2)), Number(time.slice(3, 5)), timezone).getTime())
}

/** Calendar day (YYYY-MM-DD) of `instant` as seen in `timezone`. */
export const dayInZone = (instant: Date, timezone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant)

export const addDays = (day: string, n: number): string => {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + n)
  return date.toISOString().slice(0, 10)
}

export const weekdayOf = (day: string): Weekday => WEEKDAY_BY_INDEX[new Date(`${day}T12:00:00Z`).getUTCDay()]

/**
 * Bookable start times (HH:MM) for `day`, before any capacity check. The last seating is validated to be on
 * the opening day, so a service that closes after midnight still only books on its own day.
 */
export function slotsForDay(day: string, rules: ReservationRules, now = new Date()): string[] {
  const today = dayInZone(now, rules.timezone)
  if (day < today || day > addDays(today, rules.maxDaysAhead)) return []
  if (rules.closures.some((c) => c.from <= day && day <= c.to)) return []

  const weekday = weekdayOf(day)
  const earliest = now.getTime() + rules.minNoticeHours * 3_600_000
  const times = new Set<string>()
  for (const service of rules.services) {
    if (!service.days.includes(weekday)) continue
    for (let m = toMinutes(service.opens); m <= toMinutes(service.lastSeating); m += rules.slotMinutes) {
      const time = toHHMM(m)
      if (zonedToUtc(day, time, rules.timezone).getTime() >= earliest) times.add(time)
    }
  }
  return [...times].sort()
}
