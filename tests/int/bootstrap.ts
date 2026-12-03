import type { Payload } from 'payload'

/**
 * On an empty database the very first account becomes super-admin (firstUserIsSuperAdmin). Create a
 * throwaway one first, so the accounts a test creates keep exactly the role it gives them (CI starts empty).
 */
export async function ensureFirstAccount(payload: Payload, tag: string) {
  if ((await payload.count({ collection: 'users' })).totalDocs > 0) return
  await payload.create({ collection: 'users', data: { email: `bootstrap-${tag}@test.local`, password: 'bootstrap-password-123' } })
}
