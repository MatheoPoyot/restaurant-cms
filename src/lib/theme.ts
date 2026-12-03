import type { CSSProperties } from 'react'

import type { ThemeKey } from '@/fields/options'

import { brandInk, readableTextColor } from './contrast'

export const PAPER = '#f6f1e9'
export const PAPER_DARK = '#161310'

/** Page background of each theme in light and dark mode ("gastro" is always dark). Mirrors styles.css. */
export const THEME_PAPERS: Record<ThemeKey, [light: string, dark: string]> = {
  printed: [PAPER, PAPER_DARK],
  minimal: ['#ffffff', '#0f0f0f'],
  street: ['#fff8e7', '#121212'],
  gastro: ['#0e0d0c', '#0e0d0c'],
  brasserie: ['#f2e8d5', '#15130f'],
  trattoria: ['#fbf5ea', '#17120f'],
}

/**
 * Light and dark variants of a restaurant's brand color; styles.css (.brand-scope) picks the pair
 * matching the visitor's color scheme. In dark mode the brand is lifted so buttons and accents keep
 * their contrast on the dark paper.
 */
export function brandVars(brand: string, theme: ThemeKey = 'printed'): CSSProperties {
  const [light, dark] = THEME_PAPERS[theme] ?? THEME_PAPERS.printed
  const lifted = brandInk(brand, dark)
  // On a dark-only theme the "light" pair is the lifted one too.
  const day = theme === 'gastro' ? lifted : brand
  return {
    '--brand-light': day,
    '--brand-contrast-light': readableTextColor(day),
    '--brand-ink-light': theme === 'gastro' ? lifted : brandInk(brand, light),
    '--brand-dark': lifted,
    '--brand-contrast-dark': readableTextColor(lifted),
    '--brand-ink-dark': lifted,
  } as CSSProperties
}
