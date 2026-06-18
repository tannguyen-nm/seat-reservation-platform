const store = new Map<string, number[]>();

/**
 * In-memory sliding window rate limiter.
 * Returns true if the request is allowed, false if it exceeds the limit.
 */
export function rateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const windowStart = now - windowMs;

  const timestamps = (store.get(key) ?? []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) return false;

  timestamps.push(now);
  store.set(key, timestamps);
  return true;
}
