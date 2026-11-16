// shortcut: in-memory, so limits are per process and reset on restart; move to Postgres or Redis if
// the app ever runs on several instances.
const hits = new Map<string, number[]>()

/** Sliding window: true if `key` made fewer than `max` calls in the last `windowMs`. */
export function allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  if (recent.length >= max) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 10_000) hits.clear() // bound memory if flooded with distinct keys
  return true
}
