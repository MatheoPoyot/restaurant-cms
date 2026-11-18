import { isLocale, type Locale } from '@/i18n/locales'
import { format, getMessages } from '@/i18n/messages'
import { formatDay } from '@/lib/format'

export type CustomerEmailKind = 'received' | 'confirmed' | 'declined' | 'cancelled' | 'reminder' | 'modified'

type ReservationLike = { locale?: string | null; name: string; day: string; time: string; partySize: number }

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c])


/** Email sent to the guest. Every guest-provided value is HTML-escaped. */
export function customerEmail(kind: CustomerEmailKind, r: ReservationLike, restaurant: string, manageUrl?: string) {
  const locale: Locale = isLocale(r.locale) ? r.locale : 'fr'
  const m = getMessages(locale).email
  const vars = {
    name: escapeHtml(r.name),
    date: formatDay(r.day, locale, 'full'),
    time: r.time,
    partySize: r.partySize,
  }
  const showManage = manageUrl && kind !== 'declined' && kind !== 'cancelled'
  return {
    subject: format(m[kind].subject, { restaurant }),
    html: [
      `<p>${format(m.greeting, vars)}</p>`,
      `<p>${m[kind].body}</p>`,
      `<p><strong>${format(m.details, vars)}</strong></p>`,
      showManage ? `<p><a href="${escapeHtml(manageUrl)}">${m.manageLink}</a></p>` : '',
      `<p>${escapeHtml(restaurant)}</p>`,
    ].join('\n'),
  }
}

/** Email sent to the restaurant team (French: the admin is in French). */
export function staffEmail(
  r: ReservationLike & { email?: string | null; phone?: string | null; notes?: string | null; status: string },
  restaurant: string,
  adminUrl: string,
  modified = false,
) {
  const rows: [string, string][] = [
    ['Date', `${formatDay(r.day, 'fr', 'full')} à ${r.time}`],
    ['Couverts', String(r.partySize)],
    ['Nom', r.name],
    ['Email', r.email ?? ''],
    ['Téléphone', r.phone ?? ''],
    ['Remarque', r.notes ?? ''],
  ]
  const pending = r.status === 'pending'
  return {
    subject: `${modified ? 'Réservation modifiée' : pending ? 'Nouvelle demande' : 'Nouvelle réservation'} – ${r.partySize} pers. le ${r.day} à ${r.time}`,
    html: [
      `<p>${modified ? `Réservation modifiée par le client${pending ? ' (à reconfirmer)' : ''}` : pending ? 'Nouvelle demande à confirmer' : 'Nouvelle réservation confirmée'} pour ${escapeHtml(restaurant)} :</p>`,
      `<table>${rows.map(([k, v]) => `<tr><th align="left">${k}</th><td>${escapeHtml(v)}</td></tr>`).join('')}</table>`,
      `<p><a href="${escapeHtml(adminUrl)}">Ouvrir dans l’admin</a></p>`,
    ].join('\n'),
  }
}

/** Waitlist offer: a table freed up and is held for this guest (see src/reservations/waitlist.ts). */
export function offerEmail(entry: ReservationLike, restaurant: string, claimUrl: string) {
  const locale: Locale = isLocale(entry.locale) ? entry.locale : 'fr'
  const m = getMessages(locale).email
  const vars = { name: escapeHtml(entry.name), date: formatDay(entry.day, locale, 'full'), time: entry.time, partySize: entry.partySize }
  return {
    subject: format(m.offer.subject, { restaurant }),
    html: [
      `<p>${format(m.greeting, vars)}</p>`,
      `<p>${m.offer.body}</p>`,
      `<p><strong>${format(m.details, vars)}</strong></p>`,
      `<p><a href="${escapeHtml(claimUrl)}">${m.offer.link}</a></p>`,
      `<p>${escapeHtml(restaurant)}</p>`,
    ].join('\n'),
  }
}
