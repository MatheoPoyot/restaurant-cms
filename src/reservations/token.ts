import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

// Stateless cancel links: the token is an HMAC of the reservation id, so every email can carry the
// same link and nothing secret is stored. Rotating PAYLOAD_SECRET invalidates all links.
const key = () => {
  const secret = process.env.PAYLOAD_SECRET
  if (!secret) throw new Error('PAYLOAD_SECRET is not set')
  return createHash('sha256').update(`reservation-cancel:${secret}`).digest()
}

const sign = (id: number) => createHmac('sha256', key()).update(String(id)).digest('base64url')

export const cancelToken = (id: number): string => `${id}.${sign(id)}`

/** Returns the reservation id if the token is authentic, otherwise null. */
export const verifyCancelToken = (token: unknown): number | null => {
  if (typeof token !== 'string') return null
  const match = /^(\d{1,12})\.([\w-]{43})$/.exec(token)
  if (!match) return null
  const id = Number(match[1])
  const expected = Buffer.from(sign(id))
  const given = Buffer.from(match[2])
  return expected.length === given.length && timingSafeEqual(expected, given) ? id : null
}
