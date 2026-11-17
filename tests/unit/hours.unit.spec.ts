import { describe, expect, it } from 'vitest'

import { brandInk, contrastRatio, mix } from '@/lib/contrast'
import { openingStatus } from '@/lib/hours'
import { brandVars, PAPER_DARK } from '@/lib/theme'

const services = [
  { days: ['tue', 'wed', 'thu', 'fri', 'sat'] as const, opens: '12:00', closes: '14:30' },
  { days: ['tue', 'wed', 'thu', 'fri', 'sat'] as const, opens: '19:00', closes: '22:30' },
].map((s) => ({ ...s, days: [...s.days] }))
const at = (iso: string) => new Date(iso)
const status = (iso: string, closures: { from: string; to: string }[] = []) => openingStatus(services, closures, 'Europe/Paris', at(iso))

describe('openingStatus (Paris, UTC+1 in November)', () => {
  it('is open during a service, until its closing time', () => {
    expect(status('2026-11-17T12:00:00Z')).toEqual({ open: true, until: '14:30' }) // Tue 13:00
  })
  it('points to the next service later the same day', () => {
    expect(status('2026-11-17T14:00:00Z')).toEqual({ open: false, next: { day: '2026-11-17', time: '19:00' } }) // 15:00
  })
  it('skips closed days and closures', () => {
    expect(status('2026-11-16T10:00:00Z')).toEqual({ open: false, next: { day: '2026-11-17', time: '12:00' } }) // Monday
    expect(status('2026-11-16T10:00:00Z', [{ from: '2026-11-17', to: '2026-11-18' }])).toEqual({
      open: false,
      next: { day: '2026-11-19', time: '12:00' },
    })
  })
  it('closes exactly at closing time', () => {
    expect(status('2026-11-17T13:30:00Z').open).toBe(false) // 14:30
  })
})

describe('brand ink', () => {
  const paper = '#f6f1e9'
  it('keeps dark brand colors and darkens light ones to reach AA on paper', () => {
    expect(brandInk('#7c2d12', paper)).toBe('#7c2d12')
    for (const light of ['#facc15', '#22d3ee', '#f472b6', '#ffffff']) expect(contrastRatio(brandInk(light, paper), paper)).toBeGreaterThanOrEqual(4.5)
  })
  it('lightens brand colors on the dark paper, with readable text on the lifted button', () => {
    for (const dark of ['#7c2d12', '#1e3a8a', '#000000']) {
      const vars = brandVars(dark) as Record<string, string>
      expect(contrastRatio(vars['--brand-ink-dark'], PAPER_DARK)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(vars['--brand-dark'], vars['--brand-contrast-dark'])).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('mixes colors', () => {
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080')
  })
})
