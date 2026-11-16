import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import type { ReactNode } from 'react'

import '../styles.css'

const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' })

export const metadata: Metadata = { title: 'Nos restaurants' }

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={body.variable}>
      <body className="min-h-screen bg-stone-50 font-sans text-stone-900">{children}</body>
    </html>
  )
}
