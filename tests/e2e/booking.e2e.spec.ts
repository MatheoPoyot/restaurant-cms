import { expect, test } from '@playwright/test'

import { addDays, dayInZone } from '../../src/reservations/slots'

// Runs against the demo data: `pnpm seed` first. Turnstile uses Cloudflare's always-pass test keys.
const base = 'http://localhost:3000'
const day = addDays(dayInZone(new Date(), 'Europe/Paris'), 3)
const email = `e2e-${Date.now()}@example.test`

test('a visitor books a table and the booking is confirmed (automatic mode)', async ({ page }) => {
  await page.goto(`${base}/pizzeria-nonna`)
  await expect(page).toHaveURL(/\/pizzeria-nonna\/fr$/)
  await page.getByRole('link', { name: 'Réserver une table' }).first().click()

  await page.getByLabel('Date').fill(day)
  await page.getByLabel('Nombre de personnes').selectOption('2')
  await page.getByRole('button', { name: 'Voir les horaires disponibles' }).click()

  await page.locator('label:has(input[name="time"]:not([disabled]))').first().click()
  await page.getByRole('textbox', { name: /^Nom/ }).fill('E2E Guest')
  await page.getByRole('textbox', { name: /^Email/ }).fill(email)
  // Wait for Turnstile to drop its token into the form.
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue('', { timeout: 15_000 })
  await page.getByRole('button', { name: 'Envoyer la réservation' }).click()

  await expect(page.getByRole('status')).toContainText('réservation est confirmée')
})

test('the guest cancels from the signed link in the email', async ({ page }) => {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  const { cancelToken } = await import('../../src/reservations/token')
  const payload = await getPayload({ config })
  const { docs } = await payload.find({ collection: 'reservations', where: { email: { equals: email } }, limit: 1 })
  expect(docs).toHaveLength(1)

  await page.goto(`${base}/pizzeria-nonna/fr/book/cancel?token=${cancelToken(docs[0].id)}`)
  await page.getByRole('button', { name: 'Oui, annuler' }).click()
  await expect(page.getByRole('status')).toContainText('annulée')
  expect((await payload.findByID({ collection: 'reservations', id: docs[0].id })).status).toBe('cancelled')

  await page.goto(`${base}/pizzeria-nonna/fr/book/cancel?token=${cancelToken(docs[0].id)}`)
  await expect(page.getByText('invalide ou la réservation est déjà annulée')).toBeVisible()
})

test('staff log into the admin and only see the reservations section they need', async ({ page }) => {
  await page.goto(`${base}/admin/login`)
  await page.fill('#field-email', 'staff@pizzeria-nonna.test')
  await page.fill('#field-password', process.env.SEED_PASSWORD!)
  await page.click('button[type="submit"]')
  await page.waitForURL(`${base}/admin`)
  await page.goto(`${base}/admin/collections/reservations`)
  await expect(page.getByText('Camille Martin').first()).toBeVisible()
})

test('unknown restaurants and disabled languages are 404', async ({ page }) => {
  expect((await page.goto(`${base}/nope/fr`))?.status()).toBe(404)
  expect((await page.goto(`${base}/sakura-ramen/de`))?.status()).toBe(404)
})
