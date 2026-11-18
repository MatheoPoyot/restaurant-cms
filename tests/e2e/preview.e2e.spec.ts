import { expect, test } from '@playwright/test'

import { adminLogin, base } from './helpers'

const path = '/le-petit-bistrot/fr/privatisation'
const draftTitle = `Brouillon E2E ${Date.now()}`

async function localApi() {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  return getPayload({ config })
}
async function bistrotPage() {
  const payload = await localApi()
  const { docs: tenants } = await payload.find({ collection: 'tenants', where: { slug: { equals: 'le-petit-bistrot' } }, limit: 1 })
  const { docs } = await payload.find({ collection: 'pages', where: { tenant: { equals: tenants[0].id }, slug: { equals: 'privatisation' } }, limit: 1 })
  return { payload, page: docs[0] }
}

test.afterAll(async () => {
  // Put the published version back as the latest one.
  const { payload, page } = await bistrotPage()
  await payload.update({ collection: 'pages', id: page.id, locale: 'fr', data: { title: 'Privatisation', _status: 'published' } })
})

test('preview refuses anonymous visitors, foreign paths and editors of other restaurants', async ({ page, request }) => {
  expect((await request.get(`${base}/preview?path=${encodeURIComponent(path)}`, { maxRedirects: 0 })).status()).toBe(401)
  expect((await request.get(`${base}/preview?path=${encodeURIComponent('//evil.example')}`, { maxRedirects: 0 })).status()).toBe(400)

  // A real navigation, like the admin's preview iframe (Payload only trusts the session cookie there).
  await adminLogin(page, 'editor@pizzeria-nonna.test')
  expect((await page.goto(`${base}/preview?path=${encodeURIComponent(path)}`))?.status()).toBe(403)
})

test('an editor sees the draft, the public still sees the published page', async ({ page, browser }) => {
  const { payload, page: doc } = await bistrotPage()
  await payload.update({ collection: 'pages', id: doc.id, locale: 'fr', draft: true, data: { title: draftTitle } })

  await adminLogin(page, 'editor@le-petit-bistrot.test')
  await page.goto(`${base}/preview?path=${encodeURIComponent(path)}`)
  await expect(page).toHaveURL(new RegExp(`${path}$`))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(draftTitle)

  const visitor = await browser.newPage()
  await visitor.goto(`${base}${path}`)
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Privatisation')
})
