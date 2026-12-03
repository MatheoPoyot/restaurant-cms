'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

import type { Reservation, User } from '@/payload-types'
import { setDishAvailability } from '@/service/availability'

// Statuses the service screen may set; anything else in the form is ignored.
const SERVICE_STATUSES: Reservation['status'][] = ['confirmed', 'declined', 'seated', 'no-show']

async function currentUser() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return { payload, user: user as (User & { collection: 'users' }) | null }
}

/** Status buttons of the service screen. Access rules and email hooks run as for any admin edit. */
export async function setReservationStatus(form: FormData): Promise<void> {
  const { payload, user } = await currentUser()
  const id = Number(form.get('id'))
  const status = form.get('status') as Reservation['status']
  if (!user || !Number.isInteger(id) || !SERVICE_STATUSES.includes(status)) return
  try {
    await payload.update({ collection: 'reservations', id, data: { status }, user, overrideAccess: false })
  } catch (err) {
    payload.logger.warn({ err, id, user: user.id }, 'Service status change refused')
  }
  revalidatePath('/admin/service')
  revalidatePath('/admin')
}

/** "Sold out" switch of the service screen (see setDishAvailability for who may use it). */
export async function toggleDishAvailability(form: FormData): Promise<void> {
  const { payload, user } = await currentUser()
  const id = Number(form.get('id'))
  if (!user || !Number.isInteger(id)) return
  try {
    await setDishAvailability(payload, user, id, form.get('available') === 'true')
  } catch (err) {
    payload.logger.warn({ err, id, user: user.id }, 'Dish availability change refused')
  }
  revalidatePath('/admin/service')
  revalidatePath('/admin')
}
