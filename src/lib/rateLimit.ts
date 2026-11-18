import type { KVAdapter } from 'payload'

/** Keys of the rate limiter in payload.kv; the nightly job deletes them (they hold IP addresses). */
export const RATE_LIMIT_PREFIX = 'rl:'

/**
 * Sliding window stored in Postgres (payload.kv), so limits survive restarts and hold across instances.
 * True if `key` made fewer than `max` calls in the last `windowMs`.
 * Not atomic: two simultaneous requests can both take the last slot, which is fine against spam.
 */
export async function allow(kv: KVAdapter, key: string, max: number, windowMs: number, now = Date.now()): Promise<boolean> {
  const k = RATE_LIMIT_PREFIX + key
  const recent = ((await kv.get<number[]>(k)) ?? []).filter((t) => now - t < windowMs)
  if (recent.length >= max) return false
  await kv.set(k, [...recent, now])
  return true
}
