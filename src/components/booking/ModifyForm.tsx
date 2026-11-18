'use client'

import { Check, CircleAlert, LoaderCircle } from 'lucide-react'
import { useActionState, useEffect, useRef } from 'react'

import { modifyBooking, type ModifyState } from '@/app/(frontend)/[tenant]/[locale]/book/actions'
import type { Messages } from '@/i18n/messages'
import type { SlotGroup } from '@/reservations/options'

import { SlotChips } from './SlotChips'

type Props = {
  token: string
  day: string
  partySize: number
  currentTime?: string
  groups: SlotGroup[]
  t: Pick<Messages, 'book' | 'manage'>
}

/** Step 2 of a change: pick the new time and confirm (the token comes from the guest's email). */
export function ModifyForm({ token, day, partySize, currentTime, groups, t }: Props) {
  const [state, action, pending] = useActionState<ModifyState, FormData>(modifyBooking, { status: 'idle' })
  const feedback = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (state.status !== 'idle') feedback.current?.focus()
  }, [state])

  if (state.status === 'success') {
    return (
      <div ref={feedback} tabIndex={-1} role="status" className="mt-8 rounded-2xl border border-line bg-surface p-6 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand text-brand-contrast">
          <Check aria-hidden className="size-6" />
        </span>
        <p className="mt-4 font-display text-2xl leading-snug">{state.confirmed ? t.manage.successConfirmed : t.manage.successPending}</p>
        <p className="mt-4 inline-block rounded-full bg-paper px-5 py-2 font-semibold">{state.recap}</p>
      </div>
    )
  }

  const message =
    state.status === 'error'
      ? state.error === 'locked'
        ? t.manage.locked
        : state.error === 'time'
          ? t.book.fieldErrors.time
          : t.book.errors[state.error]
      : null

  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="partySize" value={partySize} />
      {message ? (
        <div ref={feedback} tabIndex={-1} role="alert" className="flex items-center gap-2 rounded-2xl border border-danger/40 bg-danger/10 p-5 font-semibold text-danger">
          <CircleAlert aria-hidden className="size-5 shrink-0" /> {message}
        </div>
      ) : null}
      <fieldset>
        <legend className="font-semibold">
          {t.book.time} <span className="font-normal text-ink-soft">({t.book.required})</span>
        </legend>
        <SlotChips groups={groups} defaultTime={currentTime} fullLabel={t.book.full} />
      </fieldset>
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending} aria-busy={pending}>
        {pending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : null}
        {t.manage.submit}
      </button>
    </form>
  )
}
