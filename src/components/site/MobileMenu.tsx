'use client'

import { Menu, Phone, X } from 'lucide-react'
import Link from 'next/link'
import { useRef, type ReactNode } from 'react'

import type { NavLink } from '@/lib/site'

import { NavLinks } from './NavLinks'

type Props = {
  name: string
  links: NavLink[]
  home: string
  labels: { open: string; close: string; nav: string }
  languages: ReactNode
  cta?: NavLink
  phone?: string | null
}

/** Full-screen menu for small screens. A native <dialog> gives focus trapping and Escape for free. */
export function MobileMenu({ name, links, home, labels, languages, cta, phone }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
        aria-label={labels.open}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-line-strong/40 transition hover:border-ink active:scale-95"
      >
        <Menu aria-hidden className="size-5" />
      </button>
      <dialog
        ref={dialog}
        aria-label={labels.nav}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-night/50"
      >
        <div className="container-site flex min-h-full flex-col pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex h-16 items-center justify-between gap-4">
            <span className="font-display text-xl leading-none">{name}</span>
            <button
              type="button"
              onClick={close}
              aria-label={labels.close}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-line-strong/40 transition hover:border-ink active:scale-95"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <nav aria-label={labels.nav} className="mt-6">
            <NavLinks links={links} home={home} sheet onNavigate={close} />
          </nav>
          <div className="mt-auto space-y-4 pt-10">
            {languages}
            {cta ? (
              <Link href={cta.href} onClick={close} className="btn w-full">
                {cta.label}
              </Link>
            ) : null}
            {phone ? (
              <a href={`tel:${phone.replace(/\s/g, '')}`} className="btn-outline w-full">
                <Phone aria-hidden className="size-4" /> {phone}
              </a>
            ) : null}
          </div>
        </div>
      </dialog>
    </>
  )
}
