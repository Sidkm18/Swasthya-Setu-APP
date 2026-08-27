export type RateLimitPolicy = {
  windowMs: number;
  maxRequests: number;
};

type Entry = {
  timestamps: number[];
};

const buckets = new Map<string, Entry>();

export function enforceRateLimit(
  key: string,
  policy: RateLimitPolicy,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowMs = Math.max(1000, Math.min(policy.windowMs, 60 * 60 * 1000));
  const maxRequests = Math.max(1, Math.min(policy.maxRequests, 1000));
  const existing = buckets.get(key)?.timestamps ?? [];
  const timestamps = existing.filter((timestamp) => now - timestamp < windowMs);

  if (timestamps.length >= maxRequests) {
    buckets.set(key, { timestamps });
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000)),
    };
  }

  timestamps.push(now);
  buckets.set(key, { timestamps });
  return { allowed: true, retryAfterSeconds: 0 };
}
