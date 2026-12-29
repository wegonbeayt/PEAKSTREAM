import type { ProviderKey, ServerHistory, ServerRecord } from "@fishy/providers/streaming";
import { getLocalStorageItem, setLocalStorageItem } from "./browserStorage";

const SERVER_HISTORY_KEY = "fishystream:player:servers";

export function readServerHistory(): ServerHistory {
  try {
    const stored: unknown = JSON.parse(getLocalStorageItem(SERVER_HISTORY_KEY) ?? "{}");
    return typeof stored === "object" && stored !== null ? (stored as ServerHistory) : {};
  } catch {
    return {};
  }
}

function updateRecord(key: ProviderKey, update: (record: ServerRecord) => ServerRecord): void {
  const history = readServerHistory();
  const record = history[key] ?? { plays: 0, playedAt: 0, failedAt: 0 };
  setLocalStorageItem(SERVER_HISTORY_KEY, JSON.stringify({ ...history, [key]: update(record) }));
}

export function recordServerPlay(key: ProviderKey): void {
  updateRecord(key, (record) => ({ ...record, plays: record.plays + 1, playedAt: Date.now() }));
}

export function recordServerFailure(key: ProviderKey): void {
  updateRecord(key, (record) => ({ ...record, failedAt: Date.now() }));
}
