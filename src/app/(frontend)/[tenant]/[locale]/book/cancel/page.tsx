import { redirect } from 'next/navigation'

// Links sent before the "manage my booking" page existed keep working.
export default async function LegacyCancelPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; locale: string }>
  searchParams: Promise<{ token?: string }>
}) {
  const { tenant, locale } = await params
  const { token } = await searchParams
  redirect(`/${tenant}/${locale}/book/manage?token=${encodeURIComponent(token ?? '')}`)
}
