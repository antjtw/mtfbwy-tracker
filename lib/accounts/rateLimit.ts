/*
 * A small in-memory limiter for the account routes. On serverless each instance keeps its own count, so this
 * slows a script down rather than stopping a determined one; Supabase Auth applies its own limits underneath.
 */
const hits = new Map<string, number[]>();

export function tooMany(key: string, max = 8, windowMs = 10 * 60 * 1000, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
  return recent.length > max;
}

export function clientKey(req: Request, what: string): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return `${what}:${ip}`;
}

export function resetRateLimits() {
  hits.clear();
}
