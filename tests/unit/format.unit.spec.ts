import { describe, expect, it } from 'vitest'

import { contrastRatio, readableTextColor } from '@/lib/contrast'
import { weekdayName } from '@/lib/format'
import { buildIcs, icsEscape } from '@/reservations/ics'

describe('contrast', () => {
  it('picks the readable text color', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
    expect(readableTextColor('#ffffff')).toBe('#000000')
    expect(readableTextColor('#7c2d12')).toBe('#ffffff')
    expect(readableTextColor('#facc15')).toBe('#000000')
  })
})

describe('ics', () => {
  it('escapes RFC 5545 text', () => {
    expect(icsEscape('a,b;c\\d\ne')).toBe('a\\,b\;c\\\\d\\ne')
  })
  it('uses CRLF and folds long lines at 75 octets, multibyte-safe', () => {
    const ics = buildIcs('Café', [
      { uid: 'r1', start: new Date('2026-11-20T18:30:00Z'), end: new Date('2026-11-20T20:30:00Z'), summary: 'é'.repeat(100) },
    ])
    const lines = ics.split('\r\n')
    expect(ics.endsWith('\r\n')).toBe(true)
    expect(lines.every((l) => Buffer.byteLength(l) <= 75)).toBe(true)
    expect(ics).toContain('DTSTART:20261120T183000Z')
    expect(lines.filter((l) => l.startsWith(' ')).length).toBeGreaterThan(0)
  })
})

describe('weekdayName', () => {
  it('names weekdays in the visitor language', () => {
    expect(weekdayName('mon', 'fr')).toBe('lundi')
    expect(weekdayName('sun', 'en')).toBe('Sunday')
  })
})
