const SEASON_COOLDOWN_MS = 60 * 60 * 1000;
const WINDOW_MS = 10 * 60 * 1000;
/** Every guest shares one allowance, because a guest cannot be told apart from a script. */
const GUEST_SYNCS_PER_WINDOW = 60;
const VIEWER_SYNCS_PER_WINDOW = 30;

interface Usage {
  lastUsedAt: number;
  count?: number;
}

export function isSeasonFresh(lastSync: Usage | null, now: number) {
  return lastSync !== null && now - lastSync.lastUsedAt < SEASON_COOLDOWN_MS;
}

/** Returns the allowance after one more sync, or null when it is used up. */
export function spendSyncAllowance(usage: Usage | null, isGuest: boolean, now: number) {
  if (!usage || now - usage.lastUsedAt >= WINDOW_MS) return { lastUsedAt: now, count: 1 };
  const count = (usage.count ?? 0) + 1;
  const limit = isGuest ? GUEST_SYNCS_PER_WINDOW : VIEWER_SYNCS_PER_WINDOW;
  return count > limit ? null : { lastUsedAt: usage.lastUsedAt, count };
}
