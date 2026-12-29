import { getLocalStorageItem, setLocalStorageItem } from "./browserStorage";

const RECENT_SEARCHES_KEY = "fishystream:search:recent";
const MAX_RECENT_SEARCHES = 6;

export function readRecentSearches(): string[] {
  try {
    const stored: unknown = JSON.parse(getLocalStorageItem(RECENT_SEARCHES_KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored
          .filter((item): item is string => typeof item === "string")
          .slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): void {
  const normalized = query.trim();
  if (!normalized) return;
  const others = readRecentSearches().filter(
    (item) => item.toLowerCase() !== normalized.toLowerCase()
  );
  setLocalStorageItem(
    RECENT_SEARCHES_KEY,
    JSON.stringify([normalized, ...others].slice(0, MAX_RECENT_SEARCHES))
  );
}

export function clearRecentSearches(): void {
  setLocalStorageItem(RECENT_SEARCHES_KEY, "[]");
}
