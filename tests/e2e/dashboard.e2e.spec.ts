import { expect, test } from '@playwright/test'

import { addDays, dayInZone } from '../../src/reservations/slots'

import { adminLogin } from './helpers'

const day = addDays(dayInZone(new Date(), 'Europe/Paris'), 3)
const guest = `Dashboard E2E ${Date.now()}`
let bookingId: number | undefined

async function localApi() {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  return getPayload({ config })
}

test.beforeAll(async () => {
  const payload = await localApi()
  const { docs } = await payload.find({ collection: 'tenants', where: { slug: { equals: 'pizzeria-nonna' } }, limit: 1 })
  const doc = await payload.create({
    collection: 'reservations',
    data: { tenant: docs[0].id, day, time: '19:30', partySize: 3, name: guest, status: 'pending' },
    context: { skipEmails: true },
  })
  bookingId = doc.id
})

test.afterAll(async () => {
  if (bookingId) await (await localApi()).delete({ collection: 'reservations', id: bookingId })
})

test('an owner confirms a pending booking from the dashboard', async ({ page }) => {
  await adminLogin(page, 'owner@pizzeria-nonna.test')
  await expect(page.getByRole('region', { name: 'Chiffres clés' })).toBeVisible()
  await expect(page.getByText('Couverts par jour')).toBeVisible()

  await page.getByRole('tab', { name: /valider/ }).click()
  const row = page.getByRole('row', { name: new RegExp(guest) })
  await row.getByRole('button', { name: 'Confirmer' }).click()
  await expect(row).toHaveCount(0)

  const payload = await localApi()
  expect((await payload.findByID({ collection: 'reservations', id: bookingId! })).status).toBe('confirmed')
})

test('floor staff get bookings and the menu, not the owner statistics', async ({ page }) => {
  await adminLogin(page, 'staff@pizzeria-nonna.test')
  await expect(page.getByRole('tab', { name: /Aujourd/ })).toBeVisible()
  await expect(page.getByText('Couverts par jour')).toHaveCount(0)
  await expect(page.getByText('No-show sur 30 jours')).toHaveCount(0)
})
