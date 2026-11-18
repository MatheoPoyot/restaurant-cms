import { expect, test } from '@playwright/test'

import { base } from './helpers'

test('the QR table card links to the menu in its language', async ({ page }) => {
  await page.goto(`${base}/sakura-ramen/en/menu/qr`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sakura Ramen')
  await expect(page.locator('[role="img"] svg')).toBeVisible()
  await expect(page.getByText('/sakura-ramen/en/menu')).toBeVisible()
})

test('the printed menu has no site chrome', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${base}/le-petit-bistrot/fr/menu`)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('body > header')).toBeHidden()
  await expect(page.locator('#booking-bar')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Imprimer la carte' })).toBeHidden()
  await expect(page.getByRole('heading', { name: 'La carte', level: 1 })).toBeVisible()
})
