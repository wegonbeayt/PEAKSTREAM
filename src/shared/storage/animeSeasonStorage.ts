import { getLocalStorageItem, setLocalStorageItem } from "./browserStorage";

export interface AnimeSeason {
  seasonNumber: number;
  name: string;
  airDate?: string;
  episodeCount: number;
  anilistId?: string;
  malId?: number;
  mappings: Array<{
    episodeNumber: number;
    anilistId: string;
    anilistEpisodeNumber: number;
    malId?: number;
  }>;
}

const STORAGE_KEY = "peakstream:playback:anime-seasons:v1";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 40;

type Entry = { key: string; cachedAt: number; season: AnimeSeason };

function isEntry(value: unknown): value is Entry {
  if (typeof value !== "object" || value === null) return false;
  const { key, cachedAt, season } = value as Partial<Entry>;
  return (
    typeof key === "string" &&
    typeof cachedAt === "number" &&
    typeof season === "object" &&
    season !== null &&
    typeof season.seasonNumber === "number" &&
    Array.isArray(season.mappings)
  );
}

function readEntries(now: number): Entry[] {
  try {
    const value: unknown = JSON.parse(getLocalStorageItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(isEntry).filter((entry) => now - entry.cachedAt <= MAX_AGE_MS);
  } catch {
    return [];
  }
}

export function getCachedAnimeSeason(key: string, now = Date.now()): AnimeSeason | null {
  return readEntries(now).find((entry) => entry.key === key)?.season ?? null;
}

export function setCachedAnimeSeason(key: string, season: AnimeSeason, now = Date.now()): void {
  const others = readEntries(now).filter((entry) => entry.key !== key);
  const entries = [{ key, cachedAt: now, season }, ...others].slice(0, MAX_ENTRIES);
  setLocalStorageItem(STORAGE_KEY, JSON.stringify(entries));
}
