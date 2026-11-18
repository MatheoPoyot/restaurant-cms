import { describe, expect, it } from 'vitest'

import { aggregateStats, niceScale, percent } from '@/stats/aggregate'

const services = [
  { label: 'Soir', days: ['wed' as const, 'thu' as const], opens: '19:00', closes: '22:30' },
  { label: 'Midi', days: ['wed' as const, 'thu' as const], opens: '12:00', closes: '14:30' },
]
const b = (day: string, time: string, partySize: number, status = 'confirmed', source = 'online') => ({ day, time, partySize, status, source })

describe('aggregateStats', () => {
  const days = ['2026-11-18', '2026-11-19']
  const stats = aggregateStats(
    [
      b('2026-11-18', '12:00', 2),
      b('2026-11-18', '20:00', 4, 'seated', 'staff'),
      b('2026-11-18', '20:30', 3, 'no-show'),
      b('2026-11-19', '12:30', 5, 'cancelled'),
      b('2026-11-19', '16:00', 2),
    ],
    services,
    days,
    'Hors service',
  )

  it('splits covers per day and per service, in service order, cancelled and no-show excluded', () => {
    expect(stats.labels).toEqual(['Midi', 'Soir', 'Hors service'])
    expect(stats.days).toEqual([
      { day: '2026-11-18', covers: [2, 4, 0] },
      { day: '2026-11-19', covers: [0, 0, 2] },
    ])
    expect(stats.totals.byLabel).toEqual([2, 4, 2])
    expect(stats.totals.covers).toBe(8)
  })

  it('counts what the rates need', () => {
    expect(stats.totals).toMatchObject({ bookings: 5, cancelled: 1, seated: 1, noShow: 1, online: 4 })
    expect(percent(stats.totals.noShow, stats.totals.seated + stats.totals.noShow)).toBe('50 %')
    expect(percent(1, 0)).toBe('—')
  })

  it('fills days without bookings with zeros', () => {
    expect(aggregateStats([], services, ['2026-11-20'], 'Hors service').days).toEqual([{ day: '2026-11-20', covers: [0, 0] }])
  })
})

describe('niceScale', () => {
  it('rounds the axis top to a clean number', () => {
    expect(niceScale(37)).toEqual({ max: 50, ticks: [0, 25, 50] })
    expect(niceScale(80)).toEqual({ max: 100, ticks: [0, 25, 50, 75, 100] })
    expect(niceScale(0).max).toBe(1)
  })
})
