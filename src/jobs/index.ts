import type { JobsConfig, TaskConfig } from 'payload'

import { isSuperAdmin, relId } from '@/access/roles'
import { customerEmail } from '@/email/reservationEmail'
import type { User } from '@/payload-types'
import { loadTenantContext, serverUrl } from '@/reservations/context'
import { cancelToken } from '@/reservations/token'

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
        const cancelUrl = `${serverUrl()}/${tenant.slug}/${r.locale ?? 'fr'}/book/cancel?token=${cancelToken(r.id)}`
        await req.payload.sendEmail({ to: r.email, ...customerEmail('reminder', r, tenant.name, cancelUrl) })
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
    return { output: { anonymized: result.docs.length } }
  },
}

const superAdminOnly = ({ req }: { req: { user?: unknown } }) => isSuperAdmin(req.user as User)

export const jobs: JobsConfig = {
  tasks: [sendReminders, anonymizeReservations],
  // The app runs as a single long-lived process on the VPS, so jobs run in-process (no worker).
  autoRun: [{ cron: '0 * * * * *', queue: 'default' }],
  shouldAutoRun: () => process.env.DISABLE_JOBS !== 'true',
  access: { run: superAdminOnly, queue: superAdminOnly, cancel: superAdminOnly },
  jobsCollectionOverrides: ({ defaultJobsCollection }) => ({
    ...defaultJobsCollection,
    access: { ...defaultJobsCollection.access, read: superAdminOnly, update: superAdminOnly, delete: superAdminOnly },
  }),
}
