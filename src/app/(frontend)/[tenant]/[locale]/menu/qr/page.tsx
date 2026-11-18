import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'

import { PrintButton } from '@/components/PrintButton'
import { cityOf, getSite } from '@/lib/site'
import { serverUrl } from '@/reservations/context'

export const metadata: Metadata = { robots: { index: false } }

type Props = { params: Promise<{ tenant: string; locale: string }> }

/** Printable table card: a QR code that opens the menu in this language. */
export default async function MenuQrPage({ params }: Props) {
  const { tenant, locale } = await params
  const site = await getSite(tenant, locale)
  if (!site) notFound()
  const url = `${serverUrl()}${site.base}/menu`
  // The SVG comes from the qrcode library and only encodes our own URL: no user content in it.
  const svg = await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
  const { t, settings } = site

  return (
    <div className="container-site flex flex-col items-center py-12 print:py-0">
      <article className="w-full max-w-sm rounded-[2rem] border border-line bg-white p-8 text-center text-black print:max-w-none print:rounded-none print:border-0">
        {settings.cuisine ? <p className="kicker text-neutral-600">{settings.cuisine}</p> : null}
        <h1 className="mt-2 text-4xl leading-none">{site.tenant.name}</h1>
        <div className="mx-auto mt-8 w-56 [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label={t.qr.scan} dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="mt-6 text-lg font-semibold">{t.qr.scan}</p>
        <p className="mt-2 text-sm break-all text-neutral-600">{url.replace(/^https?:\/\//, '')}</p>
        {cityOf(settings.address) ? <p className="mt-4 text-sm text-neutral-600">{cityOf(settings.address)}</p> : null}
      </article>
      <div className="mt-8">
        <PrintButton label={t.qr.print} />
      </div>
    </div>
  )
}
