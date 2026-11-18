import type { Page } from '@playwright/test'

export const base = 'http://localhost:3000'

/** Logs into the admin with a demo account (password: SEED_PASSWORD). */
export async function adminLogin(page: Page, email: string) {
  await page.goto(`${base}/admin/login`)
  await page.fill('#field-email', email)
  await page.fill('#field-password', process.env.SEED_PASSWORD!)
  await page.click('button[type="submit"]')
  await page.waitForURL(`${base}/admin`)
}
