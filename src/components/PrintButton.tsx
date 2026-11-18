'use client'

import { Printer } from 'lucide-react'

/** Opens the browser's print dialog; never printed itself. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-outline print:hidden">
      <Printer aria-hidden className="size-4" /> {label}
    </button>
  )
}
