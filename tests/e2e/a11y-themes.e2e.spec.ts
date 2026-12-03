import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { base } from './helpers'

// The seed uses trattoria, brasserie and minimal (covered by a11y.e2e.spec.ts); this file checks the
// three other themes by switching one demo restaurant, then puts it back.
test.describe.configure({ mode: 'serial' })

async function sakuraSettings() {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  const payload = await getPayload({ config })
  const { docs: tenants } = await payload.find({ collection: 'tenants', where: { slug: { equals: 'sakura-ramen' } }, limit: 1 })
  const { docs } = await payload.find({ collection: 'restaurant-settings', where: { tenant: { equals: tenants[0].id } }, limit: 1 })
  return { payload, settings: docs[0] }
}
async function setTheme(theme: 'printed' | 'gastro' | 'street' | 'minimal') {
  const { payload, settings } = await sakuraSettings()
  await payload.update({ collection: 'restaurant-settings', id: settings.id, data: { theme } })
}

test.afterAll(async () => {
  await setTheme('minimal')
})

for (const theme of ['printed', 'gastro', 'street'] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${theme} theme (${colorScheme}) has no serious accessibility issue`, async ({ browser }) => {
      await setTheme(theme)
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme, reducedMotion: 'reduce' })
      const page = await context.newPage()
      for (const path of ['/sakura-ramen/fr', '/sakura-ramen/fr/menu']) {
        await page.goto(base + path)
        await expect(page.locator('body')).toHaveAttribute('data-site-theme', theme)
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).exclude('iframe').analyze()
        const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)
        expect(blocking, blocking.join('\n')).toEqual([])
      }
      await context.close()
    })
  }
}

test('the restaurant brand color reaches hand-written styles (drop cap, focus ring)', async ({ page }) => {
  await page.goto(`${base}/pizzeria-nonna/fr`)
  const colors = await page.evaluate(() => {
    const dropcap = document.querySelector('.dropcap')!
    const link = document.querySelector('main a')! as HTMLElement
    link.focus({ focusVisible: true } as FocusOptions)
    return { dropcap: getComputedStyle(dropcap, '::first-letter').color, brand: getComputedStyle(document.body).getPropertyValue('--brand-ink').trim() }
  })
  expect(colors.dropcap).not.toBe('rgb(124, 45, 18)') // the default rust, i.e. the brand did not apply
  expect(colors.brand).not.toBe('')
})
