'use client'

import { Check, LoaderCircle } from 'lucide-react'
import { useActionState } from 'react'

import { cancelBooking, type CancelState } from '@/app/(frontend)/[tenant]/[locale]/book/actions'
import type { Messages } from '@/i18n/messages'

export function CancelForm({ token, question, t }: { token: string; question: string; t: Messages['cancel'] }) {
  const [state, action, pending] = useActionState<CancelState, FormData>(cancelBooking, 'idle')
  if (state !== 'idle') {
    return (
      <p role="status" className="flex items-start gap-3 text-lg">
        {state === 'done' ? <Check aria-hidden className="mt-1 size-5 shrink-0 text-ok" /> : null}
        {t[state]}
      </p>
    )
  }
  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="token" value={token} />
      <p className="text-xl leading-relaxed">{question}</p>
      <button type="submit" className="btn w-full bg-danger text-paper sm:w-auto" disabled={pending} aria-busy={pending}>
        {pending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : null}
        {t.button}
      </button>
    </form>
  )
}
