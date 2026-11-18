import { AutoSubmitForm } from '@/components/AutoSubmitForm'
import type { Site } from '@/lib/site'
import type { BookingOptions } from '@/reservations/options'
import { addDays } from '@/reservations/slots'

/**
 * Step 1 of a booking (or of a change): covers and day as chips. A plain GET form, so it works
 * without JavaScript and keeps the choice in the URL; picking a day submits it right away.
 */
export function DatePartyPicker({ site, options, hidden = {} }: { site: Site; options: BookingOptions; hidden?: Record<string, string> }) {
  const { t, locale } = site
  const { today, lastDay, maxParty, quickDays, guests } = options
  const dayLabel = (day: string) =>
    day === today
      ? t.info.today
      : day === addDays(today, 1)
        ? new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(1, 'day') // "demain", "tomorrow"…
        : new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
            new Date(`${day}T12:00:00Z`),
          )
  const counts = Array.from({ length: maxParty }, (_, i) => i + 1)

  return (
    <AutoSubmitForm method="get" className="mt-8 space-y-8">
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <fieldset>
        <legend className="font-semibold">{t.book.guests}</legend>
        {maxParty <= 10 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {counts.map((n) => (
              <label key={n} className="chip">
                <input type="radio" name="guests" value={n} defaultChecked={n === guests} className="sr-only" />
                {n}
              </label>
            ))}
          </div>
        ) : (
          <select name="guests" defaultValue={guests} aria-label={t.book.guests} className="field max-w-40">
            {counts.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </fieldset>

      <fieldset>
        <legend className="font-semibold">{t.book.date}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {quickDays.map((day) => (
            <label key={day} className="chip">
              <input type="radio" name="date" value={day} className="sr-only" />
              <span className="first-letter:uppercase">{dayLabel(day)}</span>
            </label>
          ))}
        </div>
        <details className="mt-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{t.book.otherDate}</summary>
          <label htmlFor="other" className="sr-only">
            {t.book.otherDate}
          </label>
          <input id="other" name="other" type="date" min={today} max={lastDay} className="field max-w-xs" />
        </details>
      </fieldset>

      <button type="submit" className="btn w-full sm:w-auto">
        {t.book.showSlots}
      </button>
    </AutoSubmitForm>
  )
}
