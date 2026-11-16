import type { Locale } from '@/i18n/locales'

export const formatPrice = (amount: number, locale: Locale): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(amount)

/** A calendar day stored as YYYY-MM-DD, formatted without any timezone shift. */
export const formatDay = (day: string, locale: Locale, dateStyle: 'full' | 'long' = 'long'): string =>
  new Intl.DateTimeFormat(locale, { dateStyle, timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

export const formatDateTime = (iso: string, locale: Locale, timeZone: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone }).format(new Date(iso))

export const formatDate = (iso: string, locale: Locale, timeZone: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone }).format(new Date(iso))

/** "lundi", "mardi"... in the visitor's language, from our stable weekday keys. */
const WEEKDAY_DATES = { mon: 5, tue: 6, wed: 7, thu: 8, fri: 9, sat: 10, sun: 11 } as const // Jan 2026: the 5th is a Monday
export const weekdayName = (day: keyof typeof WEEKDAY_DATES, locale: Locale): string =>
  new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(Date.UTC(2026, 0, WEEKDAY_DATES[day], 12))
