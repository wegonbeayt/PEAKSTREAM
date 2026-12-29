import type { ProviderKey, StreamSource } from "./types.js";

export interface ServerRecord {
  plays: number;
  playedAt: number;
  failedAt: number;
}

export type ServerHistory = Partial<Record<ProviderKey, ServerRecord>>;

const FAILURE_COOLDOWN_MS = 6 * 60 * 60 * 1000;

function hasRecentFailure(record: ServerRecord | undefined, now: number): boolean {
  return (
    !!record && record.failedAt > record.playedAt && now - record.failedAt < FAILURE_COOLDOWN_MS
  );
}

/**
 * Puts the servers a viewer plays most first and recently failed servers last.
 * Ties keep the catalog order, which lists the most reliable servers first.
 */
export function rankSources(
  sources: StreamSource[],
  history: ServerHistory,
  now: number
): StreamSource[] {
  return [...sources].sort((a, b) => {
    const first = history[a.key];
    const second = history[b.key];
    return (
      Number(hasRecentFailure(first, now)) - Number(hasRecentFailure(second, now)) ||
      (second?.plays ?? 0) - (first?.plays ?? 0)
    );
  });
}
