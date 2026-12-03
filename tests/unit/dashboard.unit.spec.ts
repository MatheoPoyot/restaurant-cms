import { describe, expect, it } from 'vitest'

import { dashboardMetrics, trend } from '@/dashboard/metrics'

const b = (day: string, partySize: number, status = 'confirmed') => ({ day, time: '20:00', partySize, status })

describe('dashboard metrics (today = 2026-12-10)', () => {
  const m = dashboardMetrics(
    [
      b('2026-12-10', 4),
      b('2026-12-10', 2, 'cancelled'),
      b('2026-12-03', 3),
      b('2026-12-12', 6, 'pending'),
      b('2026-12-17', 8), // outside the next 7 days
      b('2026-12-05', 2, 'seated'),
      b('2026-12-06', 2, 'no-show'),
      b('2026-12-07', 2, 'seated'),
      b('2026-12-08', 2, 'seated'),
      b('2026-12-01', 5, 'pending'), // past: not "to validate" anymore
    ],
    '2026-12-10',
  )
  it('counts only covers that will sit down, today and on the same day last week', () => {
    expect(m.coversToday).toBe(4)
    expect(m.coversSameDayLastWeek).toBe(3)
  })
  it('compares the next 7 days with the 7 previous ones', () => {
    expect(m.coversNext7).toBe(10)
    expect(m.coversPrev7).toBe(3 + 2 + 2 + 2) // seated count, the no-show does not
  })
  it('lists only upcoming pending bookings and rates no-shows among recorded arrivals', () => {
    expect(m.pending).toBe(1)
    expect(m.noShow30).toBe(25)
    expect(m.noShowPrev30).toBeNull()
  })
  it('gives a percentage trend, or null without a baseline', () => {
    expect(trend(15, 10)).toBe(50)
    expect(trend(5, 0)).toBeNull()
  })
})
