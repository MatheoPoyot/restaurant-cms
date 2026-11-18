import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

// Stateless signed links: the token is an HMAC of a record id, so every email can carry the same link
// and nothing secret is stored. One key per purpose: a cancel link can never be used to claim a
// waitlist offer. Rotating PAYLOAD_SECRET invalidates all links.
function signedIds(purpose: string) {
  const key = () => {
    const secret = process.env.PAYLOAD_SECRET
    if (!secret) throw new Error('PAYLOAD_SECRET is not set')
    return createHash('sha256').update(`${purpose}:${secret}`).digest()
  }
  const sign = (id: number) => createHmac('sha256', key()).update(String(id)).digest('base64url')
  return {
    create: (id: number): string => `${id}.${sign(id)}`,
    /** The id if the token is authentic, otherwise null. */
    verify: (token: unknown): number | null => {
      if (typeof token !== 'string') return null
      const match = /^(\d{1,12})\.([\w-]{43})$/.exec(token)
      if (!match) return null
      const id = Number(match[1])
      const expected = Buffer.from(sign(id))
      const given = Buffer.from(match[2])
      return expected.length === given.length && timingSafeEqual(expected, given) ? id : null
    },
  }
}

const reservationLinks = signedIds('reservation-cancel') // historical name, kept so sent links stay valid
const waitlistLinks = signedIds('waitlist-claim')

export const cancelToken = reservationLinks.create
export const verifyCancelToken = reservationLinks.verify
export const claimToken = waitlistLinks.create
export const verifyClaimToken = waitlistLinks.verify
