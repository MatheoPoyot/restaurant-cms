'use client'

import { BellRing, CircleAlert, LoaderCircle } from 'lucide-react'
import Script from 'next/script'
import { useActionState, useEffect, useRef } from 'react'

import { joinWaitlistAction, type WaitlistField, type WaitlistState } from '@/app/(frontend)/[tenant]/[locale]/book/actions'
import type { Messages } from '@/i18n/messages'

type Props = {
  tenant: string
  locale: string
  day: string
  partySize: number
  fullTimes: string[]
  t: Pick<Messages, 'book' | 'waitlist'>
  siteKey?: string
}

/** Shown under the slots when some are full: leave your details, a freed table is held for you. */
export function WaitlistForm({ tenant, locale, day, partySize, fullTimes, t, siteKey }: Props) {
  const [state, action, pending] = useActionState<WaitlistState, FormData>(joinWaitlistAction, { status: 'idle' })
  const feedback = useRef<HTMLDivElement>(null)
  const values = state.status === 'error' ? state.values : undefined
  const invalid = new Set<WaitlistField>(state.status === 'error' ? (state.fields ?? []) : [])
  useEffect(() => {
    if (state.status === 'error') window.turnstile?.reset()
    if (state.status !== 'idle') feedback.current?.focus()
  }, [state])

  return (
    <section aria-labelledby="waitlist-title" className="mt-12 rounded-[2rem] border border-dashed border-line-strong/60 p-6 sm:p-8">
      <h2 id="waitlist-title" className="flex items-center gap-3 text-2xl">
        <BellRing aria-hidden className="size-6 text-brand-ink" /> {t.waitlist.title}
      </h2>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{t.waitlist.intro}</p>

      {state.status === 'success' ? (
        <p ref={feedback} tabIndex={-1} role="status" className="mt-6 rounded-2xl bg-surface p-5 font-semibold">
          {t.waitlist.success}
        </p>
      ) : (
        <form action={action} className="mt-6 space-y-6" noValidate>
          <input type="hidden" name="tenant" value={tenant} />
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="day" value={day} />
          <input type="hidden" name="partySize" value={partySize} />
          {state.status === 'error' ? (
            <div ref={feedback} tabIndex={-1} role="alert" className="flex items-center gap-2 rounded-2xl border border-danger/40 bg-danger/10 p-4 font-semibold text-danger">
              <CircleAlert aria-hidden className="size-5 shrink-0" />
              {invalid.size ? [...invalid].map((f) => t.book.fieldErrors[f]).join(' ') : t.book.errors[state.error]}
            </div>
          ) : null}
          <fieldset aria-invalid={invalid.has('time') || undefined}>
            <legend className="font-semibold">{t.waitlist.time}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {fullTimes.map((time) => (
                <label key={time} className="chip">
                  <input type="radio" name="time" value={time} defaultChecked={values?.time === time} className="sr-only" />
                  {time}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-2">
            {(['name', 'email'] as const).map((name) => (
              <div key={name}>
                <label htmlFor={`waitlist-${name}`} className="font-semibold">
                  {t.book[name]} <span className="font-normal text-ink-soft">({t.book.required})</span>
                </label>
                <input
                  id={`waitlist-${name}`}
                  name={name}
                  type={name === 'email' ? 'email' : 'text'}
                  inputMode={name === 'email' ? 'email' : 'text'}
                  autoComplete={name}
                  maxLength={name === 'email' ? 254 : 100}
                  defaultValue={values?.[name]}
                  aria-invalid={invalid.has(name) || undefined}
                  className="field"
                />
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="hidden">
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          {siteKey ? (
            <>
              <div className="cf-turnstile min-h-[65px]" data-sitekey={siteKey} data-language={locale} data-theme="auto" />
              <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
            </>
          ) : null}
          <button type="submit" className="btn-outline w-full sm:w-auto" disabled={pending} aria-busy={pending}>
            {pending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : null}
            {t.waitlist.submit}
          </button>
        </form>
      )}
    </section>
  )
}
