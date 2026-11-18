import config from '@payload-config'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { isSuperAdmin, tenantsWithRole } from '@/access/roles'
import type { User } from '@/payload-types'

// /<restaurant>/<locale>[/<segment>…] only: no other host, no "//", no backslash (no open redirect).
const RESTAURANT_PATH = /^\/[a-z0-9-]+\/[a-z]{2}(\/[a-z0-9-]+)*$/

/** Entry point of the admin live preview: editors of that restaurant only, then draft mode on. */
export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get('path') ?? ''
  if (!RESTAURANT_PATH.test(path)) return new Response('Bad request', { status: 400 })
  const payload = await getPayload({ config })
  const user = (await payload.auth({ headers: request.headers })).user as User | null
  if (!user) return new Response('Unauthorized', { status: 401 })
  const { docs } = await payload.find({ collection: 'tenants', where: { slug: { equals: path.split('/')[1] } }, limit: 1, depth: 0 })
  const tenant = docs[0]
  if (!tenant || (!isSuperAdmin(user) && !tenantsWithRole(user, 'editor').includes(tenant.id))) {
    return new Response('Forbidden', { status: 403 })
  }
  ;(await draftMode()).enable()
  redirect(path)
}
