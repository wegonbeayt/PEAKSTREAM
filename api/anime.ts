import { fetchAniListDiscoverCatalog } from "../packages/providers/src/anime/anilist/catalog.js";
import { fetchJikanAnimeCatalog } from "../packages/providers/src/anime/jikan/catalog.js";
import { fetchKitsuAnimeCatalog } from "../packages/providers/src/anime/kitsu/catalog.js";
import { DEFAULT_TMDB_API_KEY } from "../packages/providers/src/metadata/tmdb/request.js";
import { BusyError, createGate, limitRequests } from "../packages/scraper/src/proxy/rateLimit.js";

/** What the site can ask for, in the order that the site sends it. */
const PARAMETERS: ReadonlyArray<readonly [name: string, allowed: RegExp]> = [
  ["media", /^(all|movie|tv)$/],
  ["page", /^[1-9]\d{0,2}$/],
  ["sort", /^(popular|newest|oldest|top-rated)$/],
  ["backend", /^(anilist|jikan)$/],
  ["adult", /^1$/],
  ["status", /^[a-z_]{1,30}$/i],
  ["year", /^(19|20)\d{2}$/],
  ["tag", /^[\p{L}\p{N} '&/-]{1,40}$/u],
  ["genre", /^[\p{L}\p{N} '&/_-]{1,40}$/u],
  ["q", /^\P{Cc}{1,100}$/u]
];
const UPSTREAM_TIMEOUT_MS = 10_000;
const withCatalogSlot = createGate(20, 40);

/** The one way to write a request, so that equal requests share one cached answer. */
function canonicalQuery(query: URLSearchParams): string {
  const canonical = new URLSearchParams();
  for (const [name, allowed] of PARAMETERS) {
    const value = query.get(name)?.trim();
    if (value && allowed.test(value)) canonical.set(name, value);
  }
  return canonical.toString();
}

function notStored(message: string, status: number, headers: Record<string, string> = {}) {
  return Response.json(
    { message },
    { status, headers: { "Cache-Control": "no-store", ...headers } }
  );
}

const fetchInTime = (input: string, init?: RequestInit) =>
  fetch(input, { ...init, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });

/** Anime titles for the browse page and the home row, shared through Vercel's cache. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const query = canonicalQuery(url.searchParams);
  // Compares what the query means. Vercel spells some characters its own way, so a query that is
  // sent back for its spelling alone would come back unchanged, without end.
  if (url.searchParams.toString() !== query) {
    return new Response(null, {
      status: 308,
      headers: { Location: `${url.pathname}${query && `?${query}`}`, "Cache-Control": "no-store" }
    });
  }

  // Vercel sets this header itself and overwrites one that the visitor sends.
  const limited = limitRequests("catalog", request.headers.get("x-real-ip") ?? undefined);
  if (limited) return limited;

  const apiKey = process.env.TMDB_API_KEY?.trim() || DEFAULT_TMDB_API_KEY;
  const backend = url.searchParams.get("backend");
  try {
    const catalog = await withCatalogSlot(async () =>
      backend === "anilist"
        ? fetchAniListDiscoverCatalog(request.url, fetchInTime)
        : backend === "jikan"
          ? fetchJikanAnimeCatalog(request.url, apiKey, fetchInTime)
          : fetchKitsuAnimeCatalog(request.url, apiKey, fetchInTime)
    );
    return Response.json(catalog, {
      headers: {
        "Cache-Control": "public, max-age=300",
        "Vercel-CDN-Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400"
      }
    });
  } catch (error) {
    if (error instanceof BusyError)
      return notStored("The anime catalog is busy", 503, { "Retry-After": "10" });
    // Upstream errors can repeat the request, which holds the API key.
    console.error("Anime catalog failed:", error instanceof Error ? error.name : "unknown error");
    return notStored("The anime catalog is unavailable right now", 502);
  }
}
