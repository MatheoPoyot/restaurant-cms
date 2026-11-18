/**
 * Server-side check of a Cloudflare Turnstile token. Fails closed in production.
 * A network error or timeout is retried once (Cloudflare can be slow); a "not valid" answer never is.
 */
export async function verifyTurnstile(token: unknown, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return process.env.NODE_ENV !== 'production'
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  const body = new URLSearchParams({ secret, response: token })
  if (ip) body.set('remoteip', ip)
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(8000),
      })
      const data = (await res.json()) as { success?: boolean }
      return data.success === true
    } catch {
      // network error or timeout: try once more, then fail closed
    }
  }
  return false
}
