'use client'

import Script from 'next/script'
import { useActionState, useEffect } from 'react'

import { submitBooking, type BookingState } from '@/app/(frontend)/[tenant]/[locale]/book/actions'
import type { Messages } from '@/i18n/messages'

declare global {
  interface Window {
    turnstile?: { reset: () => void }
  }
}

type Props = {
  tenant: string
  locale: string
  day: string
  partySize: number
  slots: { time: string; full: boolean }[]
  t: Messages['book']
  siteKey?: string
}

export function BookingForm({ tenant, locale, day, partySize, slots, t, siteKey }: Props) {
  const [state, action, pending] = useActionState<BookingState, FormData>(submitBooking, { status: 'idle' })
  const values = state.status === 'error' ? state.values : undefined

  // A Turnstile token is single-use: get a fresh one after a failed attempt.
  useEffect(() => {
    if (state.status === 'error') window.turnstile?.reset()
  }, [state])

  if (state.status === 'success') {
    return (
      <p role="status" className="mt-8 rounded-2xl bg-green-50 p-6 text-lg text-green-900 ring-1 ring-green-200">
        {state.confirmed ? t.successConfirmed : t.successPending}
      </p>
    )
  }

  const input = (name: 'name' | 'email' | 'phone', type: string, autoComplete: string, required: boolean) => (
    <div>
      <label htmlFor={name} className="block font-medium">
        {t[name]} {required ? <span className="text-sm text-stone-600">({t.required})</span> : null}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        maxLength={name === 'name' ? 100 : name === 'email' ? 254 : 20}
        defaultValue={values?.[name]}
        className="field"
      />
    </div>
  )

  return (
    <form action={action} className="mt-8 space-y-6" aria-describedby={state.status === 'error' ? 'booking-error' : undefined}>
      <input type="hidden" name="tenant" value={tenant} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="partySize" value={partySize} />

      <fieldset>
        <legend className="font-medium">{t.time}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {slots.map((slot) => (
            <label
              key={slot.time}
              className={`cursor-pointer rounded-full border px-4 py-2 has-[:checked]:bg-brand has-[:checked]:text-brand-contrast has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-blue-600 ${slot.full ? 'cursor-not-allowed border-stone-200 text-stone-400 line-through' : 'border-stone-400'}`}
            >
              <input
                type="radio"
                name="time"
                value={slot.time}
                required
                disabled={slot.full}
                defaultChecked={values?.time === slot.time}
                className="sr-only"
              />
              {slot.time}
              {slot.full ? <span className="sr-only"> ({t.full})</span> : null}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 md:grid-cols-3">
        {input('name', 'text', 'name', true)}
        {input('email', 'email', 'email', true)}
        {input('phone', 'tel', 'tel', false)}
      </div>
      <div>
        <label htmlFor="notes" className="block font-medium">
          {t.notes}
        </label>
        <textarea id="notes" name="notes" rows={3} maxLength={500} defaultValue={values?.notes} className="field" />
      </div>

      {/* Honeypot: invisible to people, bots tend to fill every field. */}
      <div aria-hidden="true" className="hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {siteKey ? (
        <>
          <div className="cf-turnstile" data-sitekey={siteKey} data-language={locale} />
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
        </>
      ) : null}

      <p className="text-sm text-stone-600">{t.privacy}</p>

      {state.status === 'error' ? (
        <p id="booking-error" role="alert" className="rounded-lg bg-red-50 p-4 text-red-900 ring-1 ring-red-200">
          {t.errors[state.error]}
        </p>
      ) : null}

      <button type="submit" className="btn" disabled={pending}>
        {t.submit}
      </button>
    </form>
  )
}
