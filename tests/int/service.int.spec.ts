import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import type { Dish, Tenant, User } from '@/payload-types'
import { coversByTime } from '@/reservations/create'
import { setDishAvailability } from '@/service/availability'

import { ensureFirstAccount } from './bootstrap'

let payload: Payload
const run = Math.random().toString(36).slice(2, 8)
let A: Tenant
let B: Tenant
let staffA: User
let dishA: Dish
let dishB: Dish
const as = (u: User) => ({ ...u, collection: 'users' as const })

beforeAll(async () => {
  payload = await getPayload({ config })
  await ensureFirstAccount(payload, 'service')
  A = await payload.create({ collection: 'tenants', data: { name: `SA ${run}`, slug: `sa-${run}`, status: 'active' } })
  B = await payload.create({ collection: 'tenants', data: { name: `SB ${run}`, slug: `sb-${run}`, status: 'active' } })
  staffA = await payload.create({
    collection: 'users',
    data: { email: `staff-${run}@test.local`, password: 'test-password-123', tenants: [{ tenant: A.id, role: 'staff' }] },
  })
  dishA = await payload.create({ collection: 'dishes', data: { tenant: A.id, name: 'Tarte', prices: [{ amount: 8 }] } })
  dishB = await payload.create({ collection: 'dishes', data: { tenant: B.id, name: 'Soupe', prices: [{ amount: 6 }] } })
})

afterAll(async () => {
  for (const t of [A, B]) await payload.delete({ collection: 'tenants', id: t.id })
  await payload.delete({ collection: 'users', where: { email: { like: `-${run}@test.local` } } })
})

describe('sold-out switch', () => {
  it('lets floor staff flip availability on their restaurant only', async () => {
    const updated = await setDishAvailability(payload, as(staffA), dishA.id, false)
    expect(updated.available).toBe(false)
    expect(updated.name).toBe('Tarte')
    await expect(setDishAvailability(payload, as(staffA), dishB.id, false)).rejects.toThrow()
    await expect(setDishAvailability(payload, null, dishA.id, true)).rejects.toThrow()
  })

  it('still refuses any other change to a dish from staff', async () => {
    await expect(
      payload.update({ collection: 'dishes', id: dishA.id, data: { name: 'Hacked' }, user: as(staffA), overrideAccess: false }),
    ).rejects.toThrow()
  })
})

describe('service statuses', () => {
  const booking = (status: 'confirmed' | 'seated') =>
    payload.create({
      collection: 'reservations',
      data: { tenant: A.id, day: '2030-03-14', time: '20:00', partySize: 3, name: 'Guest', email: 'guest@example.test', status },
      context: { skipEmails: true },
    })

  it('keeps seated guests in the slot capacity', async () => {
    await booking('seated')
    expect((await coversByTime(payload, A.id, '2030-03-14')).get('20:00')).toBe(3)
  })

  it('does not e-mail the guest again when a "seated" tap is undone', async () => {
    const doc = await booking('confirmed')
    await payload.update({ collection: 'reservations', id: doc.id, data: { status: 'seated' } })
    const send = vi.spyOn(payload, 'sendEmail')
    await payload.update({ collection: 'reservations', id: doc.id, data: { status: 'confirmed' } })
    expect(send).not.toHaveBeenCalled()
    // Control: a real confirmation does e-mail the guest.
    await payload.update({ collection: 'reservations', id: doc.id, data: { status: 'declined' } })
    expect(send).toHaveBeenCalledTimes(1)
    send.mockRestore()
  })
})
