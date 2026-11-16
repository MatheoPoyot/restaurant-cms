'use client'

import { useActionState } from 'react'

import { cancelBooking, type CancelState } from '@/app/(frontend)/[tenant]/[locale]/book/actions'
import type { Messages } from '@/i18n/messages'

export function CancelForm({ token, question, t }: { token: string; question: string; t: Messages['cancel'] }) {
  const [state, action, pending] = useActionState<CancelState, FormData>(cancelBooking, 'idle')
  if (state !== 'idle') {
    return (
      <p role="status" className="mt-6 text-lg">
        {t[state]}
      </p>
    )
  }
  return (
    <form action={action} className="mt-6 space-y-6">
      <input type="hidden" name="token" value={token} />
      <p className="text-lg">{question}</p>
      <button type="submit" className="btn" disabled={pending}>
        {t.button}
      </button>
    </form>
  )
}
