import type { Site } from '@/lib/site'

import { coversByTime } from './create'
import { addDays, dayInZone, rulesFromSettings, slotsForDay, weekdayOf } from './slots'

export type SlotGroup = { label: string; slots: { time: string; full: boolean }[] }
export type BookingQuery = { date?: string; other?: string; guests?: string }

export type BookingOptions = {
  today: string
  lastDay: string
  maxParty: number
  /** The next days (up to 7) that still have a slot: closed days never show up. */
  quickDays: string[]
  date?: string
  guests: number
  groups: SlotGroup[]
  hasFreeSlot: boolean
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const pick = (value?: string) => (typeof value === 'string' && DAY.test(value) ? value : undefined)

/**
 * What the booking pickers show for the URL query (?date=…&guests=…). `excludeId` keeps a booking
 * being changed from counting against its own slot.
 */
export async function bookingOptions(site: Site, query: BookingQuery, defaults: { date?: string; guests?: number } = {}, excludeId?: number): Promise<BookingOptions> {
  const { settings } = site
  const rules = settings.reservations!
  const slotRules = rulesFromSettings(settings)
  const today = dayInZone(new Date(), settings.timezone)
  const maxParty = rules.maxPartySize
  const date = pick(query.other) ?? pick(query.date) ?? defaults.date
  const guests = Math.min(Math.max(Number.parseInt(query.guests ?? String(defaults.guests ?? 2), 10) || 2, 1), maxParty)

  const quickDays: string[] = []
  for (let i = 0; i <= Math.min(rules.maxDaysAhead, 30) && quickDays.length < 7; i++) {
    const day = addDays(today, i)
    if (slotsForDay(day, slotRules).length) quickDays.push(day)
  }

  let groups: SlotGroup[] = []
  if (date) {
    const times = slotsForDay(date, slotRules)
    const auto = rules.mode === 'auto'
    const covers = auto ? await coversByTime(site.payload, site.tenant.id, date, undefined, { reservation: excludeId }) : new Map<string, number>()
    groups = (settings.services ?? [])
      .filter((s) => s.days.includes(weekdayOf(date)))
      .sort((a, b) => a.opens.localeCompare(b.opens))
      .map((service) => ({
        label: service.label,
        slots: times
          .filter((time) => service.opens <= time && time <= service.lastSeating)
          .map((time) => ({ time, full: auto && (covers.get(time) ?? 0) + guests > (rules.capacityPerSlot ?? 0) })),
      }))
      .filter((g) => g.slots.length)
  }

  return {
    today,
    lastDay: addDays(today, rules.maxDaysAhead),
    maxParty,
    quickDays,
    date,
    guests,
    groups,
    hasFreeSlot: groups.some((g) => g.slots.some((s) => !s.full)),
  }
}
