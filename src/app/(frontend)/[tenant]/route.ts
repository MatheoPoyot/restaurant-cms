import config from '@payload-config'
import { getPayload } from 'payload'

import { findActiveTenant } from '@/reservations/create'

/** /<restaurant> → /<restaurant>/<default language> */
export async function GET(request: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params
  const site = await findActiveTenant(await getPayload({ config }), tenant)
  if (!site) return new Response('Not found', { status: 404 })
  return Response.redirect(new URL(`/${site.tenant.slug}/${site.settings.defaultLocale}`, request.url), 307)
}
