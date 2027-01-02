import { fetchAniListDiscoverCatalog } from "@fishy/providers/anime/anilist";
import { fetchJikanAnimeCatalog } from "@fishy/providers/anime/jikan";
import { fetchKitsuAnimeCatalog } from "@fishy/providers/anime/kitsu";
import { handleOpenSubtitlesRequest } from "@fishy/providers/subtitles";
import { handleExternalRatingsRequest, handleReleaseScheduleRequest } from "@fishy/providers/api";
import {
  clientAddress,
  handleApiRequest,
  type PagesFunctionContext
} from "@fishy/scraper/pages-handler";
import { limitRequests, type RateLimitGroup } from "@fishy/scraper/rate-limit";

const MAX_BODY_BYTES = 64 * 1024;

/** The scraper's own routes are missing here because they count their requests themselves. */
const LIMIT_GROUPS: Readonly<Record<string, RateLimitGroup>> = {
  anime: "catalog",
  "anime-release-schedule": "catalog",
  imdb: "metadata",
  ratings: "metadata",
  subtitles: "subtitles"
};

/** Rejects bodies that are large, or that do not say how large they are. */
function hasAcceptableBody(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const length = request.headers.get("content-length");
  return length !== null && Number(length) <= MAX_BODY_BYTES;
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  const { request, env } = context;
  const path = Array.isArray(context.params.path)
    ? context.params.path.join("/")
    : (context.params.path ?? "");

  if (!hasAcceptableBody(request))
    return Response.json({ message: "The request is too large" }, { status: 413 });
  const group = LIMIT_GROUPS[path.split("/")[0] ?? ""];
  const limited = group && limitRequests(group, clientAddress(request));
  if (limited) return limited;

  if (path === "subtitles" || path.startsWith("subtitles/"))
    return handleOpenSubtitlesRequest(request);
  if (path === "anime-release-schedule") return handleReleaseScheduleRequest(request, env);
  if (path === "ratings") return handleExternalRatingsRequest(request, env);
  return handleApiRequest(context, (url, apiKey) => {
    const backend = new URL(url).searchParams.get("backend");
    return backend === "anilist"
      ? fetchAniListDiscoverCatalog(url)
      : backend === "jikan"
        ? fetchJikanAnimeCatalog(url, apiKey)
        : fetchKitsuAnimeCatalog(url, apiKey);
  });
}
