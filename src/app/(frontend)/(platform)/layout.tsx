import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import { bodyFont, HEADING_FONTS } from '@/lib/fonts'

import '../styles.css'

export const metadata: Metadata = { title: 'Nos restaurants', description: 'Les restaurants de la plateforme.' }
export const viewport: Viewport = { themeColor: '#f6f1e9', viewportFit: 'cover' }

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${bodyFont.variable} ${HEADING_FONTS.playfair.variable}`}>
      <body className="min-h-dvh bg-paper font-sans text-ink">{children}</body>
    </html>
  )
}
