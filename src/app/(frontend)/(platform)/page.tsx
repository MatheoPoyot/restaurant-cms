import config from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'

import { getMessages } from '@/i18n/messages'

// Queries the database: render on request, not at `next build` (the CI build has no database).
export const dynamic = 'force-dynamic'

export default async function PlatformHome() {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({ collection: 'tenants', sort: 'name', limit: 100, depth: 0, overrideAccess: false })
  const t = getMessages('fr').platform
  return (
    <main className="container-site py-16">
      <h1 className="text-4xl font-bold">{t.title}</h1>
      {docs.length ? (
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {docs.map((tenant) => (
            <li key={tenant.id}>
              <Link href={`/${tenant.slug}`} className="block rounded-2xl bg-white p-6 text-xl font-semibold shadow-sm ring-1 ring-stone-200 hover:ring-stone-400">
                {tenant.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6">{t.empty}</p>
      )}
    </main>
  )
}
