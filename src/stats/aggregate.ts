import type { Weekday } from '@/fields/options'
import { coversOf, groupByService } from '@/service/day'

type Booking = { day: string; time: string; partySize: number; status: string; source?: string | null }
type Service = { label: string; days: Weekday[]; opens: string; closes: string }

export type Stats = {
  /** Series, in service order ("Midi", "Soir", then "Hors service" if any booking fell outside). */
  labels: string[]
  days: { day: string; covers: number[] }[]
  totals: { covers: number; byLabel: number[]; bookings: number; cancelled: number; seated: number; noShow: number; online: number }
}

/**
 * Covers per day and per service over `days`, plus the period totals behind the rates.
 * shortcut: aggregates in JavaScript; switch to SQL GROUP BY if a restaurant ever has tens of
 * thousands of bookings per period.
 */
export function aggregateStats(bookings: Booking[], services: Service[], days: string[], otherLabel: string): Stats {
  const ordered = [...services].sort((a, b) => a.opens.localeCompare(b.opens))
  const labels = [...new Set(ordered.map((s) => s.label))]
  const byDay = new Map<string, Booking[]>()
  for (const b of bookings) byDay.set(b.day, [...(byDay.get(b.day) ?? []), b])

  const perDay = days.map((day) => {
    const groups = groupByService(byDay.get(day) ?? [], ordered, day, otherLabel)
    for (const g of groups) if (!labels.includes(g.label)) labels.push(g.label)
    return { day, groups }
  })
  const rows = perDay.map(({ day, groups }) => ({
    day,
    covers: labels.map((label) => groups.find((g) => g.label === label)?.covers ?? 0),
  }))
  const count = (status: string) => bookings.filter((b) => b.status === status).length

  return {
    labels,
    days: rows,
    totals: {
      covers: coversOf(bookings),
      byLabel: labels.map((_, i) => rows.reduce((sum, r) => sum + r.covers[i], 0)),
      bookings: bookings.length,
      cancelled: count('cancelled'),
      seated: count('seated'),
      noShow: count('no-show'),
      online: bookings.filter((b) => b.source === 'online').length,
    },
  }
}

/** "12 %" or "—" when there is nothing to divide by. */
export const percent = (part: number, whole: number): string => (whole ? `${Math.round((part / whole) * 100)} %` : '—')

/** Axis top rounded up to 1, 2 or 5 × 10ⁿ, with 3 evenly spaced ticks above zero. */
export function niceScale(max: number): { max: number; ticks: number[] } {
  if (max <= 0) return { max: 1, ticks: [0, 1] }
  const step = 10 ** Math.floor(Math.log10(max))
  const top = [1, 2, 5, 10].map((m) => m * step).find((v) => v >= max)!
  return { max: top, ticks: [0, top / 4, top / 2, (top * 3) / 4, top].filter((t) => Number.isInteger(t)) }
}
