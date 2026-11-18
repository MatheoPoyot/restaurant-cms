import { expect, test } from '@playwright/test'

import { addDays, dayInZone } from '../../src/reservations/slots'

import { base } from './helpers'

// Pizzeria Nonna is in automatic mode (16 covers per slot). The test fills a slot itself.
const day = addDays(dayInZone(new Date(), 'Europe/Paris'), 4)
const run = Date.now()

async function localApi() {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  return getPayload({ config })
}
const created: { reservations: number[]; waitlist: number[] } = { reservations: [], waitlist: [] }
let tenantId: number

test.beforeAll(async () => {
  const payload = await localApi()
  tenantId = (await payload.find({ collection: 'tenants', where: { slug: { equals: 'pizzeria-nonna' } }, limit: 1 })).docs[0].id
  const full = await payload.create({
    collection: 'reservations',
    data: { tenant: tenantId, day, time: '12:00', partySize: 16, name: `Full ${run}`, status: 'confirmed' },
    context: { skipEmails: true },
  })
  created.reservations.push(full.id)
})

test.afterAll(async () => {
  const payload = await localApi()
  await payload.delete({ collection: 'waitlist', where: { day: { equals: day }, email: { contains: `${run}` } } })
  for (const id of created.waitlist) await payload.delete({ collection: 'waitlist', id }).catch(() => undefined)
  await payload.delete({ collection: 'reservations', where: { day: { equals: day }, name: { contains: `${run}` } } })
  for (const id of created.reservations) await payload.delete({ collection: 'reservations', id }).catch(() => undefined)
})

test('a guest joins the waiting list of a full slot', async ({ page }) => {
  await page.goto(`${base}/pizzeria-nonna/fr/book?date=${day}&guests=2`)
  const section = page.locator('section', { has: page.getByRole('heading', { name: 'Liste d’attente' }) })
  await expect(section).toBeVisible()
  await section.locator('label:has(input[name="time"][value="12:00"])').click()
  await section.getByRole('textbox', { name: /^Nom/ }).fill(`Wait ${run}`)
  await section.getByRole('textbox', { name: /^Email/ }).fill(`wait-${run}@example.test`)
  await expect(section.locator('input[name="cf-turnstile-response"]')).not.toHaveValue('', { timeout: 30_000 }) // Cloudflare can be slow
  await section.getByRole('button', { name: 'M’inscrire sur la liste d’attente' }).click()
  await expect(section.getByRole('status')).toContainText('Nous vous écrirons')

  const payload = await localApi()
  const { docs } = await payload.find({ collection: 'waitlist', where: { email: { equals: `wait-${run}@example.test` } } })
  expect(docs[0]?.status).toBeDefined()
})

test('a guest confirms a held table from the offer link', async ({ page }) => {
  const payload = await localApi()
  const { claimToken } = await import('../../src/reservations/token')
  const entry = await payload.create({
    collection: 'waitlist',
    data: {
      tenant: tenantId,
      day,
      time: '12:30',
      partySize: 2,
      name: `Claim ${run}`,
      email: `claim-${run}@example.test`,
      status: 'offered',
      offerExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
    },
  })
  created.waitlist.push(entry.id)

  await page.goto(`${base}/pizzeria-nonna/fr/book/claim?token=${claimToken(entry.id)}`)
  await page.getByRole('button', { name: 'Confirmer ma réservation' }).click()
  await expect(page.getByRole('status')).toContainText('Votre réservation est confirmée')
  const booked = await payload.findByID({ collection: 'waitlist', id: entry.id })
  expect(booked.status).toBe('booked')
  created.reservations.push(booked.reservation as number)

  // Opening the link again does not book twice: it just shows the booking is confirmed.
  await page.goto(`${base}/pizzeria-nonna/fr/book/claim?token=${claimToken(entry.id)}`)
  await expect(page.getByRole('button', { name: 'Confirmer ma réservation' })).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('Votre réservation est confirmée')
  expect((await payload.count({ collection: 'reservations', where: { name: { equals: `Claim ${run}` } } })).totalDocs).toBe(1)
})
