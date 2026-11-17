'use client'

import { Check, CircleAlert, LoaderCircle } from 'lucide-react'
import Script from 'next/script'
import { useActionState, useEffect, useRef } from 'react'

import { submitBooking, type BookingField, type BookingState } from '@/app/(frontend)/[tenant]/[locale]/book/actions'
import type { Messages } from '@/i18n/messages'

declare global {
  interface Window {
    turnstile?: { reset: () => void }
  }
}

export type SlotGroup = { label: string; slots: { time: string; full: boolean }[] }

type Props = {
  tenant: string
  locale: string
  day: string
  partySize: number
  groups: SlotGroup[]
  t: Messages['book']
  siteKey?: string
}

export function BookingForm({ tenant, locale, day, partySize, groups, t, siteKey }: Props) {
  const [state, action, pending] = useActionState<BookingState, FormData>(submitBooking, { status: 'idle' })
  const summary = useRef<HTMLDivElement>(null)
  const done = useRef<HTMLDivElement>(null)
  const values = state.status === 'error' ? state.values : undefined
  const invalid = new Set<BookingField>(state.status === 'error' ? (state.fields ?? []) : [])

  useEffect(() => {
    if (state.status === 'error') {
      // A Turnstile token is single-use: get a fresh one, then bring the error summary into focus.
      window.turnstile?.reset()
      summary.current?.focus()
    }
    if (state.status === 'success') done.current?.focus()
  }, [state])

  if (state.status === 'success') {
    return (
      <div ref={done} tabIndex={-1} role="status" className="mt-10 rounded-[2rem] border border-line bg-surface p-8 text-center sm:p-12">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand text-brand-contrast">
          <Check aria-hidden className="size-7" />
        </span>
        <p className="mt-6 font-display text-2xl leading-snug sm:text-3xl">{state.confirmed ? t.successConfirmed : t.successPending}</p>
        {state.recap ? (
          <p className="mt-6 inline-block rounded-full bg-paper px-5 py-2 font-semibold">
            <span className="sr-only">{t.recap} : </span>
            {state.recap}
          </p>
        ) : null}
      </div>
    )
  }

  const describedBy = (name: BookingField) => (invalid.has(name) ? `${name}-error` : undefined)
  const fieldError = (name: BookingField) =>
    invalid.has(name) ? (
      <p id={`${name}-error`} className="mt-2 flex items-center gap-1.5 text-sm font-medium text-danger">
        <CircleAlert aria-hidden className="size-4 shrink-0" /> {t.fieldErrors[name]}
      </p>
    ) : null
  const input = (name: 'name' | 'email' | 'phone', type: string, autoComplete: string, inputMode: 'text' | 'email' | 'tel', required: boolean) => (
    <div>
      <label htmlFor={name} className="font-semibold">
        {t[name]} {required ? <span className="font-normal text-ink-soft">({t.required})</span> : null}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        required={required}
        maxLength={name === 'name' ? 100 : name === 'email' ? 254 : 20}
        defaultValue={values?.[name]}
        aria-invalid={invalid.has(name) || undefined}
        aria-describedby={describedBy(name)}
        className="field"
      />
      {fieldError(name)}
    </div>
  )

  return (
    <form action={action} className="mt-10 space-y-10" noValidate>
      <input type="hidden" name="tenant" value={tenant} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="partySize" value={partySize} />

      {state.status === 'error' ? (
        <div ref={summary} tabIndex={-1} role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-5 text-ink">
          <p className="flex items-center gap-2 font-semibold text-danger">
            <CircleAlert aria-hidden className="size-5 shrink-0" />
            {invalid.size ? t.errorSummary : t.errors[state.error]}
          </p>
          {invalid.size ? (
            <ul className="mt-2 list-disc space-y-1 pl-9">
              {[...invalid].map((name) => (
                <li key={name}>
                  <a href={name === 'time' ? '#time-legend' : `#${name}`} className="underline underline-offset-2">
                    {t.fieldErrors[name]}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <fieldset aria-describedby={describedBy('time')}>
        <legend id="time-legend" className="font-semibold">
          {t.time} <span className="font-normal text-ink-soft">({t.required})</span>
        </legend>
        {fieldError('time')}
        <div className="mt-4 space-y-6">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="kicker text-ink-soft">{group.label}</p>
              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {group.slots.map((slot) => (
                  <label key={slot.time} className="chip px-0">
                    <input
                      type="radio"
                      name="time"
                      value={slot.time}
                      disabled={slot.full}
                      defaultChecked={values?.time === slot.time}
                      className="sr-only"
                    />
                    {slot.time}
                    {slot.full ? <span className="sr-only"> ({t.full})</span> : null}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="sr-only">{t.step2}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          {input('name', 'text', 'name', 'text', true)}
          {input('email', 'email', 'email', 'email', true)}
        </div>
        {input('phone', 'tel', 'tel', 'tel', false)}
        <div>
          <label htmlFor="notes" className="font-semibold">
            {t.notes}
          </label>
          <textarea id="notes" name="notes" rows={3} maxLength={500} defaultValue={values?.notes} className="field" />
        </div>
      </fieldset>

      {/* Honeypot: invisible to people, bots tend to fill every field. */}
      <div aria-hidden="true" className="hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {siteKey ? (
        <>
          <div className="cf-turnstile min-h-[65px]" data-sitekey={siteKey} data-language={locale} data-theme="auto" />
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
        </>
      ) : null}

      <div className="space-y-4">
        <button type="submit" className="btn w-full sm:w-auto sm:px-10" disabled={pending} aria-busy={pending}>
          {pending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : null}
          {t.submit}
        </button>
        <p className="max-w-[60ch] text-sm text-ink-soft">{t.privacy}</p>
      </div>
    </form>
  )
}
