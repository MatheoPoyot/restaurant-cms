import type { PayloadRequest } from 'payload'

import type { RestaurantSetting, Tenant } from '@/payload-types'

import { cancelToken } from './token'

/** Restaurant + its settings, read with server rights (callers are trusted server code). */
export async function loadTenantContext(
  req: PayloadRequest,
  tenantId: number,
): Promise<{ tenant: Tenant; settings: RestaurantSetting | undefined }> {
  const [tenant, settings] = await Promise.all([
    req.payload.findByID({ collection: 'tenants', id: tenantId, depth: 0, req }),
    req.payload.find({ collection: 'restaurant-settings', where: { tenant: { equals: tenantId } }, limit: 1, depth: 0, req }),
  ])
  return { tenant, settings: settings.docs[0] }
}

export const serverUrl = () => (process.env.SERVER_URL ?? 'http://localhost:3000').replace(/\/$/, '')

/** Link in every guest email to view, change or cancel the booking (signed, no account needed). */
export const manageUrl = (tenantSlug: string, locale: string, reservationId: number): string =>
  `${serverUrl()}/${tenantSlug}/${locale}/book/manage?token=${cancelToken(reservationId)}`
