import { buildUrl, requestJson } from "../../shared/http.js";
import type { TMDBRequest } from "./types.js";

export const TMDB_BASE_URL = "https://api.themoviedb.org/3";
export const DEFAULT_TMDB_API_KEY = "84259f99204eeb7d45c7e3d8e36c6123";
let defaultLanguage: "en-US" | "ja-JP" = "en-US";

export function setTMDBDefaultLanguage(language: "en-US" | "ja-JP"): void {
  defaultLanguage = language;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_LIMIT = 300;
const cache = new Map<string, { expiresAt: number; response: Promise<unknown> }>();

/** Shares one request between every caller that asks for the same URL. */
function loadShared(url: string): Promise<unknown> {
  const existing = cache.get(url);
  if (existing && existing.expiresAt > Date.now()) return existing.response;

  const response = requestJson("TMDB", url);
  const entry = { expiresAt: Date.now() + CACHE_TTL_MS, response };
  cache.delete(url);
  cache.set(url, entry);
  response.catch(() => {
    if (cache.get(url) === entry) cache.delete(url);
  });
  for (const oldest of cache.keys()) {
    if (cache.size <= CACHE_LIMIT) break;
    cache.delete(oldest);
  }
  return response;
}

/** Stops waiting when the caller aborts. The request itself may still serve someone else. */
function untilAborted<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

export function createTMDBRequest(apiKey: string = DEFAULT_TMDB_API_KEY): TMDBRequest {
  return (path, params, signal) => {
    if (signal?.aborted) return Promise.reject(signal.reason);
    const url = buildUrl(TMDB_BASE_URL, path, {
      api_key: apiKey,
      language: defaultLanguage,
      ...params
    });
    return untilAborted(loadShared(String(url)), signal);
  };
}
