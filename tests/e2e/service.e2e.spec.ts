import { expect, test } from '@playwright/test'

import { addDays, dayInZone } from '../../src/reservations/slots'

import { adminLogin, base } from './helpers'

const day = addDays(dayInZone(new Date(), 'Europe/Paris'), 2)
const guest = `Service E2E ${Date.now()}`

// The test brings its own booking: seed dates drift with time.
async function localApi() {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  return getPayload({ config })
}
let bookingId: number | undefined

test.beforeAll(async () => {
  const payload = await localApi()
  const { docs } = await payload.find({ collection: 'tenants', where: { slug: { equals: 'pizzeria-nonna' } }, limit: 1 })
  const doc = await payload.create({
    collection: 'reservations',
    data: { tenant: docs[0].id, day, time: '20:00', partySize: 2, name: guest, status: 'confirmed' },
    context: { skipEmails: true },
  })
  bookingId = doc.id
})

test.afterAll(async () => {
  if (bookingId) await (await localApi()).delete({ collection: 'reservations', id: bookingId })
})

test.describe('service screen on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('staff mark a guest as arrived, then undo', async ({ page }) => {
    await adminLogin(page, 'staff@pizzeria-nonna.test')
    // On a phone the sidebar is closed: the dashboard shortcut is the way in.
    await page.getByTestId('dashboard-service').click()
    await expect(page).toHaveURL(/\/admin\/service/)
    await page.goto(`${base}/admin/service?day=${day}&tab=bookings`)
    const row = page.getByTestId('service-row').filter({ hasText: guest })
    await row.getByRole('button', { name: 'Arrivé' }).click()
    await expect(row.getByTestId('status')).toHaveText('Arrivée')
    await row.getByRole('button', { name: 'Annuler l’arrivée' }).click()
    await expect(row.getByTestId('status')).toHaveText('Confirmée')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })

  test('staff mark a dish as sold out and it leaves the public menu', async ({ page }) => {
    await adminLogin(page, 'staff@pizzeria-nonna.test')
    await page.goto(`${base}/admin/service?day=${day}&tab=menu`)
    const row = page.getByTestId('service-row').filter({ hasText: 'Diavola' })
    await row.getByRole('button', { name: 'Disponible' }).click()
    await expect(row.getByRole('button', { name: 'Épuisé' })).toBeVisible()

    const menu = await page.context().newPage()
    await menu.goto(`${base}/pizzeria-nonna/fr/menu`)
    await expect(menu.getByRole('heading', { name: 'Diavola' })).toHaveCount(0)

    await row.getByRole('button', { name: 'Épuisé' }).click()
    await expect(row.getByRole('button', { name: 'Disponible' })).toBeVisible()
  })
})

test('owners get the statistics, floor staff do not', async ({ page }) => {
  await adminLogin(page, 'owner@le-petit-bistrot.test')
  await page.goto(`${base}/admin/stats?days=90`)
  await expect(page.getByRole('heading', { name: 'Statistiques' })).toBeVisible()
  await expect(page.getByTestId('kpi')).toHaveCount(4)
  await page.getByText('Voir les données').click()
  await expect(page.getByTestId('stats-data').locator('tbody tr').first()).toBeVisible()

  await page.context().clearCookies()
  await adminLogin(page, 'staff@le-petit-bistrot.test')
  await page.goto(`${base}/admin/stats`)
  await expect(page.getByText('réservées aux propriétaires')).toBeVisible()
})
