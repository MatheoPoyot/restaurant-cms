import type { JobsConfig, TaskConfig } from 'payload'

import { isSuperAdmin, relId } from '@/access/roles'
import { customerEmail } from '@/email/reservationEmail'
import { RATE_LIMIT_PREFIX } from '@/lib/rateLimit'
import type { User } from '@/payload-types'
import { loadTenantContext, manageUrl } from '@/reservations/context'
import { findActiveTenant } from '@/reservations/create'
import { offerNext } from '@/reservations/waitlist'

const RETENTION_DAYS = 365

/** Every 15 minutes: remind confirmed guests about 24 h before their visit. */
const sendReminders: TaskConfig<{ input: object; output: { sent: number } }> = {
  slug: 'sendReminders',
  schedule: [{ cron: '0 */15 * * * *', queue: 'default' }],
  handler: async ({ req }) => {
    const now = new Date().toISOString()
    const { docs } = await req.payload.find({
      collection: 'reservations',
      where: {
        status: { equals: 'confirmed' },
        remindAt: { less_than_equal: now },
        reminderSentAt: { exists: false },
        startsAt: { greater_than: now },
      },
      limit: 100,
      depth: 0,
      req,
    })
    for (const r of docs) {
      if (r.email) {
        const { tenant } = await loadTenantContext(req, relId(r.tenant)!)
        await req.payload.sendEmail({ to: r.email, ...customerEmail('reminder', r, tenant.name, manageUrl(tenant.slug, r.locale ?? 'fr', r.id)) })
      }
      await req.payload.update({
        collection: 'reservations',
        id: r.id,
        data: { reminderSentAt: now },
        context: { skipEmails: true },
        req,
      })
    }
    return { output: { sent: docs.length } }
  },
}

/** Every night: GDPR, wipe the guest's personal data one year after the visit (covers stay for stats). */
const anonymizeReservations: TaskConfig<{ input: object; output: { anonymized: number } }> = {
  slug: 'anonymizeReservations',
  schedule: [{ cron: '0 30 3 * * *', queue: 'default' }],
  handler: async ({ req }) => {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 3_600_000).toISOString()
    const result = await req.payload.update({
      collection: 'reservations',
      where: { startsAt: { less_than: cutoff }, anonymizedAt: { exists: false } },
      data: { name: 'Anonymisé', email: null, phone: null, notes: null, anonymizedAt: new Date().toISOString() },
      context: { skipEmails: true },
      req,
    })
    // Waitlist requests are useless (and personal data) once their day is over.
    const yesterday = new Date(Date.now() - 24 * 3_600_000).toISOString().slice(0, 10)
    await req.payload.delete({ collection: 'waitlist', where: { day: { less_than: yesterday } }, req })
    // Rate-limit entries hold IP addresses and only matter for 10 minutes.
    await req.payload.db.deleteMany({ collection: 'payload-kv', where: { key: { like: RATE_LIMIT_PREFIX } }, req })
    return { output: { anonymized: result.docs.length } }
  },
}

/** Queued when seats free up at a slot: offers them to waiting guests, oldest first, as long as they fit. */
const offerWaitlist: TaskConfig<{
  input: { tenant: number; day: string; time: string }
  output: { offered: number }
}> = {
  slug: 'offerWaitlist',
  inputSchema: [
    { name: 'tenant', type: 'number', required: true },
    { name: 'day', type: 'text', required: true },
    { name: 'time', type: 'text', required: true },
  ],
  outputSchema: [{ name: 'offered', type: 'number', required: true }],
  retries: 2,
  handler: async ({ input, req }) => {
    const booking = await findActiveTenant(req.payload, input.tenant)
    let offered = 0
    while (booking && offered < 20 && (await offerNext(req.payload, booking, input.day, input.time))) offered++
    return { output: { offered } }
  },
}

/** Every 5 minutes: offers nobody claimed in time expire, and their seats go to the next guest. */
const expireWaitlistOffers: TaskConfig<{ input: object; output: { expired: number } }> = {
  slug: 'expireWaitlistOffers',
  schedule: [{ cron: '0 */5 * * * *', queue: 'default' }],
  handler: async ({ req }) => {
    const { docs } = await req.payload.update({
      collection: 'waitlist',
      where: { status: { equals: 'offered' }, offerExpiresAt: { less_than_equal: new Date().toISOString() } },
      data: { status: 'expired' },
      depth: 0,
      req,
    })
    const slots = new Map(docs.map((e) => [`${relId(e.tenant)}|${e.day}|${e.time}`, { tenant: relId(e.tenant)!, day: e.day, time: e.time }]))
    for (const input of slots.values()) await req.payload.jobs.queue({ task: 'offerWaitlist', input, req })
    return { output: { expired: docs.length } }
  },
}

const superAdminOnly = ({ req }: { req: { user?: unknown } }) => isSuperAdmin(req.user as User)

export const jobs: JobsConfig = {
  tasks: [sendReminders, anonymizeReservations, offerWaitlist, expireWaitlistOffers],
  // The app runs as a single long-lived process on the VPS, so jobs run in-process (no worker).
  autoRun: [{ cron: '0 * * * * *', queue: 'default' }],
  shouldAutoRun: () => process.env.DISABLE_JOBS !== 'true',
  access: { run: superAdminOnly, queue: superAdminOnly, cancel: superAdminOnly },
  jobsCollectionOverrides: ({ defaultJobsCollection }) => ({
    ...defaultJobsCollection,
    access: { ...defaultJobsCollection.access, read: superAdminOnly, update: superAdminOnly, delete: superAdminOnly },
  }),
}
