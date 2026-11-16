import { describe, expect, it } from 'vitest'

import { addDays, slotsForDay, weekdayOf, zonedToUtc, type ReservationRules } from '@/reservations/slots'

const rules: ReservationRules = {
  timezone: 'Europe/Paris',
  services: [
    { days: ['mon', 'tue', 'wed', 'thu', 'fri'], opens: '12:00', lastSeating: '13:30' },
    { days: ['fri', 'sat'], opens: '19:00', lastSeating: '20:00' },
  ],
  closures: [{ from: '2026-12-24', to: '2026-12-26' }],
  slotMinutes: 30,
  minNoticeHours: 2,
  maxDaysAhead: 60,
}
// Monday 16 Nov 2026, 08:00 in Paris (UTC+1)
const now = new Date('2026-11-16T07:00:00Z')

describe('slotsForDay', () => {
  it('lists every start time of the services open that day', () => {
    expect(slotsForDay('2026-11-20', rules, now)).toEqual(['12:00', '12:30', '13:00', '13:30', '19:00', '19:30', '20:00'])
  })

  it('returns nothing on a day without service', () => {
    expect(slotsForDay('2026-11-22', rules, now)).toEqual([]) // Sunday
  })

  it('returns nothing during an exceptional closure', () => {
    expect(slotsForDay('2026-12-25', rules, now)).toEqual([])
  })

  it('applies the minimum notice in the restaurant timezone', () => {
    const at1045Paris = new Date('2026-11-16T09:45:00Z')
    expect(slotsForDay('2026-11-16', rules, at1045Paris)).toEqual(['13:00', '13:30'])
  })

  it('refuses past days and days beyond the booking window', () => {
    expect(slotsForDay('2026-11-13', rules, now)).toEqual([])
    expect(slotsForDay(addDays('2026-11-16', 61), rules, now)).toEqual([])
    expect(slotsForDay(addDays('2026-11-16', 60), rules, now)).not.toEqual([]) // a Friday
  })

  it('does not duplicate times shared by overlapping services', () => {
    const overlapping = { ...rules, services: [...rules.services, { days: ['fri' as const], opens: '13:00', lastSeating: '14:00' }] }
    expect(slotsForDay('2026-11-20', overlapping, now).filter((t) => t === '13:00')).toHaveLength(1)
  })
})

describe('zonedToUtc', () => {
  it('handles both daylight-saving switches in Paris', () => {
    expect(zonedToUtc('2026-03-28', '12:00', 'Europe/Paris').toISOString()).toBe('2026-03-28T11:00:00.000Z')
    expect(zonedToUtc('2026-03-29', '12:00', 'Europe/Paris').toISOString()).toBe('2026-03-29T10:00:00.000Z')
    expect(zonedToUtc('2026-10-24', '12:00', 'Europe/Paris').toISOString()).toBe('2026-10-24T10:00:00.000Z')
    expect(zonedToUtc('2026-10-25', '12:00', 'Europe/Paris').toISOString()).toBe('2026-10-25T11:00:00.000Z')
  })
})

describe('calendar helpers', () => {
  it('knows the weekday of a date', () => {
    expect(weekdayOf('2026-11-16')).toBe('mon')
    expect(weekdayOf('2026-11-22')).toBe('sun')
  })
  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})
