import { Anton, Bricolage_Grotesque, Cormorant_Garamond, DM_Serif_Display, Fraunces, Karla, Playfair_Display, Poiret_One } from 'next/font/google'

import type { FontKey } from '@/fields/options'

// Downloaded at build time and served from our domain (no request to Google at runtime: GDPR).
export const bodyFont = Karla({ subsets: ['latin'], variable: '--font-body', display: 'swap' })

// Every heading font sets the same CSS variable, so applying one class scopes the restaurant's font.
// Only the font actually used by a page is downloaded by the browser (preload: false).
// next/font needs literal options (analyzed at build time), hence the repetition.
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-heading-family', display: 'swap', preload: false })
// Italic too: the trattoria theme sets its accents in italic.
const fraunces = Fraunces({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-heading-family', display: 'swap', preload: false })
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-heading-family', display: 'swap', preload: false })
const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400', variable: '--font-heading-family', display: 'swap', preload: false })
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-heading-family', display: 'swap', preload: false })
const anton = Anton({ subsets: ['latin'], weight: '400', variable: '--font-heading-family', display: 'swap', preload: false })
const poiret = Poiret_One({ subsets: ['latin'], weight: '400', variable: '--font-heading-family', display: 'swap', preload: false })

// Back-office titles (src/app/(payload)/theme.scss → --font-serif). Karla (bodyFont) sets the admin's --font-body.
export const adminSerif = Fraunces({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-admin-serif', display: 'swap' })

export const HEADING_FONTS: Record<FontKey, { variable: string }> = {
  playfair,
  fraunces,
  cormorant,
  'dm-serif': dmSerif,
  bricolage,
  anton,
  poiret,
}

export const headingFont = (key?: string | null) => HEADING_FONTS[(key as FontKey) ?? 'playfair'] ?? playfair
