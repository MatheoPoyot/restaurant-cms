import type { CSSProperties } from 'react'

import { brandInk, readableTextColor } from './contrast'

export const PAPER = '#f6f1e9'
export const PAPER_DARK = '#161310'

/**
 * Light and dark variants of a restaurant's brand color; styles.css (.brand-scope) picks the pair
 * matching the visitor's color scheme. In dark mode the brand is lifted so buttons and accents keep
 * their contrast on the dark paper.
 */
export function brandVars(brand: string): CSSProperties {
  const lifted = brandInk(brand, PAPER_DARK)
  return {
    '--brand-light': brand,
    '--brand-contrast-light': readableTextColor(brand),
    '--brand-ink-light': brandInk(brand, PAPER),
    '--brand-dark': lifted,
    '--brand-contrast-dark': readableTextColor(lifted),
    '--brand-ink-dark': lifted,
  } as CSSProperties
}
