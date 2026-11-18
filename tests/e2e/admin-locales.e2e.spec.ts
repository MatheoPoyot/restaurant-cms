import { expect, test } from '@playwright/test'

import { adminLogin, base } from './helpers'

test('the admin only offers the languages of the selected restaurant', async ({ page }) => {
  await adminLogin(page, 'owner@pizzeria-nonna.test') // site in French, Italian and English
  await page.goto(`${base}/admin/collections/dishes`)
  await page.getByRole('button', { name: /^Locale/ }).click()
  // The menu opens in a portal, outside .localizer.
  await expect(page.getByRole('button', { name: 'Italiano (it)' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'English (en)' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Deutsch|Español/ })).toHaveCount(0)
})
