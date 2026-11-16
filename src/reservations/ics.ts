// Minimal RFC 5545 writer: we only emit simple VEVENTs, not worth a dependency.
export type IcsEvent = { uid: string; start: Date; end: Date; summary: string; description?: string }

/** Escapes text values (RFC 5545 §3.3.11). */
export const icsEscape = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/** Lines must not exceed 75 octets; continuation lines start with a space. */
const fold = (line: string): string => {
  const parts: string[] = []
  let current = ''
  for (const char of line) {
    if (Buffer.byteLength(current + char) > 75) {
      parts.push(current)
      current = ' '
    }
    current += char
  }
  parts.push(current)
  return parts.join('\r\n')
}

export const buildIcs = (calendarName: string, events: IcsEvent[], now = new Date()): string =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//restaurant-cms//reservations//FR',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${icsEscape(calendarName)}`,
    ...events.flatMap((e) => [
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${icsDate(now)}`,
      `DTSTART:${icsDate(e.start)}`,
      `DTEND:${icsDate(e.end)}`,
      `SUMMARY:${icsEscape(e.summary)}`,
      ...(e.description ? [`DESCRIPTION:${icsEscape(e.description)}`] : []),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ]
    .map(fold)
    .join('\r\n') + '\r\n'
