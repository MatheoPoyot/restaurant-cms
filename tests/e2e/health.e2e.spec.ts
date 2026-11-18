import { expect, test } from '@playwright/test'

import { base } from './helpers'

test('the health endpoint answers 200 with no detail and no caching', async ({ request }) => {
  const res = await request.get(`${base}/api/health`)
  expect(res.status()).toBe(200)
  expect(res.headers()['cache-control']).toContain('no-store')
  expect(await res.json()).toEqual({ ok: true })
})
