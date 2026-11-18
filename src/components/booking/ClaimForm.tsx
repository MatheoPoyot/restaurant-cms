'use client'

import { Check, LoaderCircle } from 'lucide-react'
import { useActionState } from 'react'

import { claimAction, type ClaimState } from '@/app/(frontend)/[tenant]/[locale]/book/actions'
import type { Messages } from '@/i18n/messages'

export function ClaimForm({ token, t }: { token: string; t: Pick<Messages, 'book' | 'waitlist'> }) {
  const [state, action, pending] = useActionState<ClaimState, FormData>(claimAction, { status: 'idle' })
  if (state.status === 'success') {
    return (
      <div role="status" className="mt-8 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand text-brand-contrast">
          <Check aria-hidden className="size-6" />
        </span>
        <p className="mt-4 font-display text-2xl">{t.waitlist.claimed}</p>
        <p className="mt-4 inline-block rounded-full bg-paper px-5 py-2 font-semibold">{state.recap}</p>
      </div>
    )
  }
  return (
    <form action={action} className="mt-8 space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.status === 'error' ? (
        <p role="alert" className="font-semibold text-danger">
          {state.error === 'slot' ? t.book.errors.slot : state.error === 'locked' ? t.waitlist.expired : t.book.errors.server}
        </p>
      ) : null}
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending} aria-busy={pending}>
        {pending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : null}
        {t.waitlist.claimButton}
      </button>
    </form>
  )
}
