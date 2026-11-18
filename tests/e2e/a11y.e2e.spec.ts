import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { addDays, dayInZone } from '../../src/reservations/slots'

// Accessibility gate: every key page, phone and desktop, light and dark. Runs on the demo seed.
const base = 'http://localhost:3000'
const day = addDays(dayInZone(new Date(), 'Europe/Paris'), 3)
const PAGES = {
  home: '/pizzeria-nonna/fr',
  menu: '/le-petit-bistrot/fr/menu',
  book: `/sakura-ramen/fr/book?date=${day}&guests=2`,
  info: '/le-petit-bistrot/fr/info',
  news: '/le-petit-bistrot/en/news',
  platform: '/',
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [device, viewport] of [
    ['phone', { width: 390, height: 844 }],
    ['desktop', { width: 1280, height: 900 }],
  ] as const) {
    test.describe(`${device}, ${colorScheme}`, () => {
      // Reduced motion: scroll reveals would otherwise leave content at opacity 0 during the scan.
      test.use({ viewport, colorScheme, reducedMotion: 'reduce' })

      for (const [name, path] of Object.entries(PAGES)) {
        test(`${name} has no serious accessibility issue`, async ({ page }) => {
          await page.goto(base + path)
          const results = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            // Third-party frames (Turnstile, OpenStreetMap) are not ours to fix.
            .exclude('.cf-turnstile')
            .exclude('iframe')
            .analyze()
          const blocking = results.violations
            .filter((v) => v.impact === 'serious' || v.impact === 'critical')
            .map((v) => `${v.id}: ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).slice(0, 5).join('\n  ')}`)
          expect(blocking, blocking.join('\n')).toEqual([])
        })
      }
    })
  }
}
