const WINDOW_MS = 600_000;
const MAX_PER_WINDOW = 8;
const hits = new Map<string, number[]>();

export function isRateLimited(key: string, now = Date.now()) {
  for (const [known, times] of hits) {
    if (now - times[times.length - 1] > WINDOW_MS) hits.delete(known);
  }
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return true;
  hits.set(key, [...recent, now]);
  return false;
}
