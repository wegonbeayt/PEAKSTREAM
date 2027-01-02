import { fetchAniListDiscoverCatalog } from "../packages/providers/src/anime/anilist/catalog.js";
import { fetchJikanAnimeCatalog } from "../packages/providers/src/anime/jikan/catalog.js";
import { fetchKitsuAnimeCatalog } from "../packages/providers/src/anime/kitsu/catalog.js";
import { DEFAULT_TMDB_API_KEY } from "../packages/providers/src/metadata/tmdb/request.js";

const MAX_QUERY_LENGTH = 500;

/** Anime titles for the browse page and the home row, shared through Vercel's cache. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.search.length > MAX_QUERY_LENGTH) {
    return Response.json({ message: "The search is too long" }, { status: 400 });
  }

  const apiKey = process.env.TMDB_API_KEY?.trim() || DEFAULT_TMDB_API_KEY;
  const backend = url.searchParams.get("backend");
  try {
    const catalog =
      backend === "anilist"
        ? await fetchAniListDiscoverCatalog(request.url)
        : backend === "jikan"
          ? await fetchJikanAnimeCatalog(request.url, apiKey)
          : await fetchKitsuAnimeCatalog(request.url, apiKey);
    return Response.json(catalog, {
      headers: {
        "Cache-Control": "public, max-age=300",
        "Vercel-CDN-Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400"
      }
    });
  } catch (error) {
    console.error("Anime catalog failed", error);
    return Response.json(
      { message: "The anime catalog is unavailable right now" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
