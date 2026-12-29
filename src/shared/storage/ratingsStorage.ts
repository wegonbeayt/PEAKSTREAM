import { parseContentId, type ContentId } from "@content/contentMetadata";
import { getLocalStorageItem, setLocalStorageItem } from "./browserStorage";

const RATINGS_KEY = "fishystream:catalog:ratings";
const MAX_CACHED_TITLE_RATINGS = 500;

type RatingsCache = {
  version: 1;
  titles: Record<string, number>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function emptyRatingsCache(): RatingsCache {
  return { version: 1, titles: {} };
}

function readRatingsCache(): RatingsCache {
  try {
    const raw = getLocalStorageItem(RATINGS_KEY);
    if (!raw) return emptyRatingsCache();
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.version !== 1) return emptyRatingsCache();

    const titles = isRecord(value.titles)
      ? Object.fromEntries(
          Object.entries(value.titles).filter(
            (entry): entry is [ContentId, number] =>
              parseContentId(entry[0]) !== null &&
              typeof entry[1] === "number" &&
              Number.isFinite(entry[1]) &&
              entry[1] > 0 &&
              entry[1] <= 10
          )
        )
      : {};

    return { version: 1, titles };
  } catch {
    return emptyRatingsCache();
  }
}

function writeRatingsCache(cache: RatingsCache): void {
  try {
    setLocalStorageItem(RATINGS_KEY, JSON.stringify(cache));
  } catch {}
}

export function readTitleRating(contentId: ContentId): number | undefined {
  return readRatingsCache().titles[contentId];
}

export function writeTitleRating(contentId: ContentId, rating: number): void {
  if (parseContentId(contentId) === null || !Number.isFinite(rating) || rating <= 0 || rating > 10)
    return;

  const cache = readRatingsCache();
  delete cache.titles[contentId];
  cache.titles[contentId] = rating;
  cache.titles = Object.fromEntries(Object.entries(cache.titles).slice(-MAX_CACHED_TITLE_RATINGS));
  writeRatingsCache(cache);
}
