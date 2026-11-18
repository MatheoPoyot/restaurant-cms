import { describe, expect, it } from 'vitest'

import { coversOf, groupByService } from '@/service/day'

const services = [
  { label: 'Soir', days: ['wed' as const], opens: '19:00', closes: '22:30' },
  { label: 'Midi', days: ['wed' as const], opens: '12:00', closes: '14:30' },
  { label: 'Brunch', days: ['sun' as const], opens: '10:00', closes: '14:00' },
]
const r = (time: string, partySize: number, status = 'confirmed') => ({ time, partySize, status })

describe('groupByService (Wednesday 2026-11-18)', () => {
  it('groups by the service a booking starts in, in service and time order', () => {
    const groups = groupByService([r('20:00', 2), r('12:30', 4), r('12:00', 3), r('19:00', 2, 'cancelled')], services, '2026-11-18', 'Hors service')
    expect(groups.map((g) => g.label)).toEqual(['Midi', 'Soir'])
    expect(groups[0].reservations.map((b) => b.time)).toEqual(['12:00', '12:30'])
    expect(groups[1].covers).toBe(2) // the cancelled table does not count
  })
  it('keeps hand-typed bookings outside every service', () => {
    expect(groupByService([r('16:00', 2)], services, '2026-11-18', 'Hors service')).toEqual([
      { label: 'Hors service', reservations: [r('16:00', 2)], covers: 2 },
    ])
  })
  it('puts a late booking in a service that closes after midnight', () => {
    const late = [{ label: 'Nuit', days: ['wed' as const], opens: '19:00', closes: '01:00' }]
    expect(groupByService([r('23:45', 2)], late, '2026-11-18', 'Hors service').map((g) => g.label)).toEqual(['Nuit'])
  })
  it('counts only covers that will sit down', () => {
    expect(coversOf([r('12:00', 2, 'pending'), r('12:00', 3, 'seated'), r('12:00', 4, 'no-show'), r('12:00', 5, 'declined')])).toBe(5)
  })
})
