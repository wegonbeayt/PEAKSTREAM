import { getLocalStorageItem, setLocalStorageItem } from "./browserStorage";

// The library prefix makes this part of every backup.
const INTERESTS_KEY = "fishystream:library:interests";

/** Genres the viewer says they like, stored per page, for example `movie:horror`. */
export function readInterests(): string[] {
  try {
    const stored: unknown = JSON.parse(getLocalStorageItem(INTERESTS_KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function writeInterests(interests: readonly string[]): void {
  setLocalStorageItem(INTERESTS_KEY, JSON.stringify([...new Set(interests)]));
}
