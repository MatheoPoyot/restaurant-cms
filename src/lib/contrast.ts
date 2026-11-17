// WCAG 2.x relative luminance, used to pick black or white text on the restaurant's brand color.
const channel = (c: number) => {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export const luminance = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

export const contrastRatio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Black or white, whichever reads better on `background` (#RRGGBB). */
export const readableTextColor = (background: string): '#000000' | '#ffffff' =>
  contrastRatio(background, '#000000') >= contrastRatio(background, '#ffffff') ? '#000000' : '#ffffff'

const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0')

/** Linear blend of two #RRGGBB colors (`amount` 0 → a, 1 → b). */
export const mix = (a: string, b: string, amount: number): string => {
  const pa = Number.parseInt(a.slice(1), 16)
  const pb = Number.parseInt(b.slice(1), 16)
  return `#${[16, 8, 0].map((shift) => toHex(((pa >> shift) & 255) * (1 - amount) + ((pb >> shift) & 255) * amount)).join('')}`
}

/**
 * The brand color as text on `background`: darkened (light background) or lightened (dark background)
 * just enough to reach WCAG AA (4.5:1), whatever color the restaurant picked.
 */
export const brandInk = (brand: string, background: string): string => {
  const target = luminance(background) < 0.5 ? '#ffffff' : '#000000'
  let color = brand
  for (let step = 1; contrastRatio(color, background) < 4.5 && step <= 10; step++) color = mix(brand, target, step / 10)
  return color
}
