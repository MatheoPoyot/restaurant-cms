import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { contrastRatio } from '@/lib/contrast'

// Reads the back-office tokens from their single source, the SCSS theme.
const scss = readFileSync('src/app/(payload)/theme.scss', 'utf8')
const [light, dark] = scss.split("html[data-theme='dark']")
const token = (block: string, name: string) => {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(block)
  if (!match) throw new Error(`missing --${name}`)
  return match[1]
}
const base = (step: number) => token(light, `color-base-${step}`)

// Payload maps elevation N to base N in light mode, and mirrors the scale in dark mode
// (background elevation-0 = base-900, text elevation-800 = base-100, soft text elevation-600 = base-300).
describe('back-office theme contrast (WCAG AA, 4.5:1 for text)', () => {
  it('light: text, secondary text and accent on the cream background', () => {
    expect(contrastRatio(base(800), base(0))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(base(600), base(0))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(base(600), base(50))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(token(light, 'admin-accent'), base(0))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(token(light, 'admin-accent-contrast'), token(light, 'admin-accent'))).toBeGreaterThanOrEqual(4.5)
  })
  it('dark: text, secondary text and accent on the espresso background', () => {
    expect(contrastRatio(base(100), base(900))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(base(300), base(900))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(token(dark, 'admin-accent'), base(900))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(token(dark, 'admin-accent-contrast'), token(dark, 'admin-accent'))).toBeGreaterThanOrEqual(4.5)
  })
})
