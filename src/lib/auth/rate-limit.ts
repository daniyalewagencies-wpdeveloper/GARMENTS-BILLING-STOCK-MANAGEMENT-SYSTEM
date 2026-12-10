type WindowEntry = { startedAt: number; count: number };
const windows = new Map<string, WindowEntry>();

/** Small per-process guard in addition to Supabase Auth's own provider-side rate limits. */
export function allowAuthAttempt(key: string, limit: number, windowMs: number, now = Date.now()) {
  let entry = windows.get(key);
  if (!entry || now - entry.startedAt >= windowMs) {
    if (windows.size >= 5_000) {
      for (const [savedKey, saved] of windows) {
        if (now - saved.startedAt >= windowMs) windows.delete(savedKey);
      }
      if (windows.size >= 5_000) return false;
    }
    entry = { startedAt: now, count: 0 };
    windows.set(key, entry);
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}
