import config from '@payload-config'
import { draftMode, headers } from 'next/headers'
import { getPayload } from 'payload'

import type { User } from '@/payload-types'

/**
 * In draft mode (opened through /preview from the admin), the logged-in editor reads drafts with
 * their own access rights. Everyone else, and every page outside draft mode, reads published content.
 */
export async function draftReader(): Promise<(User & { collection: 'users' }) | null> {
  if (!(await draftMode()).isEnabled) return null
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return (user as (User & { collection: 'users' }) | null) ?? null
}
