import { expect, test } from '@playwright/test'

import { base } from './helpers'

const run = Date.now().toString(36)
const slug = `news-e2e-${run}`
let tenantId: number | undefined

async function localApi() {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  return getPayload({ config })
}

// A throwaway restaurant with 14 news: two pages of 12.
test.beforeAll(async () => {
  const payload = await localApi()
  const tenant = await payload.create({ collection: 'tenants', data: { name: `News ${run}`, slug, status: 'active' } })
  tenantId = tenant.id
  await payload.create({
    collection: 'restaurant-settings',
    data: {
      tenant: tenant.id,
      timezone: 'Europe/Paris',
      enabledLocales: ['fr'],
      defaultLocale: 'fr',
      theme: 'printed',
      reservations: { enabled: false, mode: 'manual', slotMinutes: '30', maxPartySize: 8, minNoticeHours: 2, maxDaysAhead: 60 },
    },
  })
  for (let i = 1; i <= 14; i++) {
    await payload.create({
      collection: 'posts',
      locale: 'fr',
      data: {
        tenant: tenant.id,
        title: `Nouvelle ${i}`,
        slug: `nouvelle-${i}`,
        kind: 'news',
        publishedAt: new Date(Date.now() - i * 86_400_000).toISOString(),
        _status: 'published',
      },
    })
  }
})

test.afterAll(async () => {
  if (tenantId) await (await localApi()).delete({ collection: 'tenants', id: tenantId })
})

test('news are paged by 12, newest first, and unknown pages are 404', async ({ page }) => {
  await page.goto(`${base}/${slug}/fr/news`)
  const pages = page.getByRole('navigation', { name: 'Pages des actualités' })
  await expect(pages).toContainText('Page 1 sur 2')
  await expect(page.getByRole('heading', { name: 'Nouvelle 1', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Nouvelle 13', exact: true })).toHaveCount(0)

  await pages.getByRole('link', { name: 'Plus anciennes' }).click()
  await expect(page).toHaveURL(/\/news\?page=2$/)
  await expect(page.getByRole('heading', { name: /^Nouvelle \d+$/ })).toHaveCount(2)
  await expect(pages.getByRole('link', { name: 'Plus récentes' })).toHaveAttribute('href', `/${slug}/fr/news`)

  for (const bad of ['3', '0', 'abc']) {
    expect((await page.goto(`${base}/${slug}/fr/news?page=${bad}`))?.status()).toBe(404)
  }
})
