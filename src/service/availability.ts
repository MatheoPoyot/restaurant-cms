import type { Payload } from 'payload'
import { Forbidden } from 'payload'

import { isSuperAdmin, relId, tenantsWithRole } from '@/access/roles'
import type { User } from '@/payload-types'

/**
 * Sold-out switch for the floor staff: anyone with at least the staff role on the dish's restaurant
 * may flip `available`, and nothing else. Every other dish field stays editor-only (Dishes access).
 */
export async function setDishAvailability(payload: Payload, user: User | null | undefined, id: number, available: boolean) {
  if (!user) throw new Forbidden()
  const dish = await payload.findByID({ collection: 'dishes', id, depth: 0 })
  const tenant = relId(dish.tenant)
  if (!isSuperAdmin(user) && (tenant === undefined || !tenantsWithRole(user, 'staff').includes(tenant))) throw new Forbidden()
  // Trusted write of a single field, the role check is just above.
  return payload.update({ collection: 'dishes', id, data: { available }, depth: 0 })
}
