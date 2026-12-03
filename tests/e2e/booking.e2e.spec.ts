import { expect, test } from '@playwright/test'

import { addDays, dayInZone } from '../../src/reservations/slots'

import { adminLogin, base } from './helpers'

// Runs against the demo data: `pnpm seed` first. Turnstile uses Cloudflare's always-pass test keys.
const day = addDays(dayInZone(new Date(), 'Europe/Paris'), 3)
const email = `e2e-${Date.now()}@example.test`

async function openStep2(page: import('@playwright/test').Page) {
  await page.goto(`${base}/pizzeria-nonna/fr/book`)
  await page.locator('label.chip:has(input[name="guests"][value="2"])').click()
  await page.locator('summary', { hasText: 'Autre date' }).click()
  await page.locator('#other').fill(day)
  await page.getByRole('button', { name: 'Voir les horaires disponibles' }).click()
  await expect(page.getByText('Heure')).toBeVisible()
}

test('a visitor books a table and the booking is confirmed (automatic mode)', async ({ page }) => {
  await page.goto(`${base}/pizzeria-nonna`)
  await expect(page).toHaveURL(/\/pizzeria-nonna\/fr$/)
  await page.getByRole('link', { name: 'Réserver une table' }).first().click()
  await expect(page).toHaveURL(/\/book$/)

  await openStep2(page)
  await page.locator('label:has(input[name="time"]:not([disabled]))').first().click()
  await page.getByRole('textbox', { name: /^Nom/ }).fill('E2E Guest')
  await page.getByRole('textbox', { name: /^Email/ }).fill(email)
  // Wait for Turnstile to drop its token into the form.
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue('', { timeout: 30_000 }) // Cloudflare can be slow
  await page.getByRole('button', { name: 'Envoyer la réservation' }).click()

  await expect(page.getByRole('status')).toContainText('réservation est confirmée')
})

test('missing fields are reported next to each field and in a focused summary', async ({ page }) => {
  await openStep2(page)
  await page.getByRole('textbox', { name: /^Email/ }).fill('not-an-email')
  await page.getByRole('button', { name: 'Envoyer la réservation' }).click()

  // Next.js also renders a role=alert route announcer.
  const summary = page.getByRole('alert').filter({ hasText: 'Merci de corriger' })
  await expect(summary).toBeFocused()
  await expect(summary).toContainText('Choisissez un horaire.')
  await expect(page.getByRole('textbox', { name: /^Nom/ })).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('textbox', { name: /^Email/ })).toHaveValue('not-an-email')
  await expect(page.locator('#email-error')).toContainText('email valide')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('the menu opens full screen, navigates, and the booking bar stays reachable', async ({ page }) => {
    await page.goto(`${base}/le-petit-bistrot/fr`)
    await expect(page.locator('#booking-bar')).toBeVisible()
    const dialog = page.getByRole('dialog')
    // Retry until React has hydrated the button (slow in dev mode).
    await expect(async () => {
      await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
      await expect(dialog).toBeVisible({ timeout: 1000 })
    }).toPass()
    await dialog.getByRole('link', { name: 'La carte' }).click()
    await expect(page).toHaveURL(/\/menu$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('La carte')
    await expect(dialog).toBeHidden()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })
})

test.describe('in dark mode', () => {
  test.use({ colorScheme: 'dark' })

  test('the site switches to the dark palette and keeps the footer readable', async ({ page }) => {
    await page.goto(`${base}/sakura-ramen/fr`)
    const color = (selector: string, prop: 'backgroundColor' | 'color') =>
      page.locator(selector).first().evaluate((el, p) => getComputedStyle(el)[p], prop)
    // Whatever the restaurant's theme: dark page, light text, readable footer.
    const brightness = (rgb: string) => {
      const [r, g, b] = rgb.match(/\d+/g)!.map(Number)
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    }
    expect(brightness(await color('body', 'backgroundColor'))).toBeLessThan(0.1)
    expect(brightness(await color('body', 'color'))).toBeGreaterThan(0.85)
    expect(await color('footer', 'color')).toBe('rgb(246, 241, 233)')
  })
})

test('the guest cancels from the signed link in the email', async ({ page }) => {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  const { cancelToken } = await import('../../src/reservations/token')
  const payload = await getPayload({ config })
  // Latest booking made by the first test (looked up by name: a worker restart re-creates `email`).
  const { docs } = await payload.find({
    collection: 'reservations',
    where: { name: { equals: 'E2E Guest' }, status: { equals: 'confirmed' } },
    sort: '-createdAt',
    limit: 1,
  })
  expect(docs).toHaveLength(1)

  await page.goto(`${base}/pizzeria-nonna/fr/book/cancel?token=${cancelToken(docs[0].id)}`)
  await page.getByRole('button', { name: 'Oui, annuler' }).click()
  await expect(page.getByRole('status')).toContainText('annulée')
  expect((await payload.findByID({ collection: 'reservations', id: docs[0].id })).status).toBe('cancelled')

  await page.goto(`${base}/pizzeria-nonna/fr/book/cancel?token=${cancelToken(docs[0].id)}`)
  await expect(page.getByRole('status')).toContainText('Votre réservation est annulée')
})

test('the guest changes the time from the link in the email', async ({ page }) => {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  const { cancelToken } = await import('../../src/reservations/token')
  const payload = await getPayload({ config })
  const { docs } = await payload.find({ collection: 'tenants', where: { slug: { equals: 'pizzeria-nonna' } }, limit: 1 })
  const booking = await payload.create({
    collection: 'reservations',
    data: { tenant: docs[0].id, day, time: '20:00', partySize: 2, name: 'Change E2E', email: 'change@example.test', status: 'confirmed', source: 'online' },
    context: { skipEmails: true },
  })
  const token = cancelToken(booking.id)

  // Old "cancel" links now land on the manage page.
  await page.goto(`${base}/pizzeria-nonna/fr/book/cancel?token=${token}`)
  await expect(page).toHaveURL(/\/book\/manage\?token=/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gérer ma réservation')

  await page.locator('summary', { hasText: 'Autre date' }).click()
  await page.locator('#other').fill(day)
  await page.getByRole('button', { name: 'Voir les horaires disponibles' }).click()
  await page.locator('label:has(input[name="time"][value="21:00"])').click()
  await page.getByRole('button', { name: 'Valider la modification' }).click()
  await expect(page.getByRole('status')).toContainText('votre réservation est modifiée')
  expect((await payload.findByID({ collection: 'reservations', id: booking.id })).time).toBe('21:00')
  await payload.delete({ collection: 'reservations', id: booking.id })
})

test('staff only get the reservations in the admin, and can still manage their account', async ({ page }) => {
  await adminLogin(page, 'staff@pizzeria-nonna.test')
  // The sidebar lists what each role may open (the dashboard itself is the same layout for everyone).
  const nav = page.locator('aside.nav')
  await expect(nav.getByRole('link', { name: 'Réservations', exact: true })).toBeAttached()
  for (const hidden of ['Plats', 'Cartes', 'Images', 'Utilisateurs', 'Restaurants', 'Réglages du restaurant'])
    await expect(nav.getByRole('link', { name: hidden, exact: true })).toHaveCount(0)

  await page.goto(`${base}/admin/collections/reservations?search=Camille`)
  await expect(page.getByText('Camille Martin').first()).toBeVisible()
  // Hidden collections are not reachable by URL either.
  await page.goto(`${base}/admin/collections/dishes`)
  await expect(page.getByText('Camille Martin')).toHaveCount(0)
  await page.goto(`${base}/admin/account`)
  await expect(page.locator('#field-email')).toHaveValue('staff@pizzeria-nonna.test')
})

test('owners see their restaurant tools but not the platform list', async ({ page }) => {
  await adminLogin(page, 'owner@pizzeria-nonna.test')
  const nav = page.locator('aside.nav')
  for (const shown of ['Réglages du restaurant', 'Utilisateurs', 'Plats', 'Réservations'])
    await expect(nav.getByRole('link', { name: shown, exact: true })).toBeAttached()
  await expect(nav.getByRole('link', { name: 'Restaurants', exact: true })).toHaveCount(0)
  // The settings are one document per restaurant: owners land on theirs (multi-tenant plugin patch).
  await page.goto(`${base}/admin/collections/restaurant-settings`)
  await expect(page).toHaveURL(/\/admin\/collections\/restaurant-settings\/\d+$/)
})

test('unknown restaurants and disabled languages are 404', async ({ page }) => {
  expect((await page.goto(`${base}/nope/fr`))?.status()).toBe(404)
  expect((await page.goto(`${base}/sakura-ramen/de`))?.status()).toBe(404)
})
