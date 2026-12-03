// Values are stable keys; public labels live in src/i18n/messages.ts.
export const WEEKDAYS = [
  { label: 'Lundi', value: 'mon' },
  { label: 'Mardi', value: 'tue' },
  { label: 'Mercredi', value: 'wed' },
  { label: 'Jeudi', value: 'thu' },
  { label: 'Vendredi', value: 'fri' },
  { label: 'Samedi', value: 'sat' },
  { label: 'Dimanche', value: 'sun' },
] as const
export type Weekday = (typeof WEEKDAYS)[number]['value']

// The 14 allergens that EU regulation 1169/2011 requires restaurants to disclose.
export const ALLERGENS = [
  { label: 'Gluten', value: 'gluten' },
  { label: 'Crustacés', value: 'crustaceans' },
  { label: 'Œufs', value: 'eggs' },
  { label: 'Poissons', value: 'fish' },
  { label: 'Arachides', value: 'peanuts' },
  { label: 'Soja', value: 'soy' },
  { label: 'Lait', value: 'milk' },
  { label: 'Fruits à coque', value: 'nuts' },
  { label: 'Céleri', value: 'celery' },
  { label: 'Moutarde', value: 'mustard' },
  { label: 'Sésame', value: 'sesame' },
  { label: 'Sulfites', value: 'sulphites' },
  { label: 'Lupin', value: 'lupin' },
  { label: 'Mollusques', value: 'molluscs' },
] as const

export const DIETS = [
  { label: 'Végétarien', value: 'vegetarian' },
  { label: 'Vegan', value: 'vegan' },
  { label: 'Sans gluten', value: 'gluten-free' },
  { label: 'Épicé', value: 'spicy' },
] as const

// Heading fonts, bundled at build time with next/font: no request to Google at runtime.
export const FONTS = [
  { label: 'Playfair Display (classique, élégant)', value: 'playfair' },
  { label: 'Fraunces (chaleureux, gourmand)', value: 'fraunces' },
  { label: 'Cormorant (raffiné, gastronomique)', value: 'cormorant' },
  { label: 'DM Serif Display (bistrot, affirmé)', value: 'dm-serif' },
  { label: 'Bricolage Grotesque (moderne, street food)', value: 'bricolage' },
  { label: 'Anton (très gras, street food)', value: 'anton' },
  { label: 'Poiret One (Art déco, brasserie)', value: 'poiret' },
] as const
export type FontKey = (typeof FONTS)[number]['value']

// Visual themes of the public site (tokens in src/app/(frontend)/styles.css, papers in src/lib/theme.ts).
export const THEMES = [
  { label: 'Carte imprimée (papier, filets, rubriques numérotées)', value: 'printed' },
  { label: 'Minimal clair (blanc, angles nets, épuré)', value: 'minimal' },
  { label: 'Street food audacieux (crème, contrastes forts, ombres franches)', value: 'street' },
  { label: 'Gastronomique sombre (toujours sombre, dorés discrets)', value: 'gastro' },
  { label: 'Brasserie rétro (Art déco, filets doubles)', value: 'brasserie' },
  { label: 'Trattoria chaleureuse (crème, serif italique, photos en arche)', value: 'trattoria' },
] as const
export type ThemeKey = (typeof THEMES)[number]['value']
