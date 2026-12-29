import type { TMDBVideosResponse } from "./schema.js";
import type { TMDBVideoResult } from "./types.js";

const TRAILER_TYPES: ReadonlySet<string> = new Set(["Trailer", "Teaser"]);
const SPECIAL_CUT = /anniversary|countdown|re-?release|tv spot|imax|intro|#tbt|sneak|teaser/i;

function trailerScore(name: string, type: string, official: boolean, size: number): number {
  return (
    (type === "Trailer" ? 8 : 0) +
    (official ? 4 : 0) +
    (/\bofficial\b.*\btrailer\b/i.test(name) ? 2 : 0) +
    (/^official trailer\b/i.test(name) ? 1 : 0) +
    (size >= 1080 ? 1 : 0) -
    (SPECIAL_CUT.test(name) ? 3 : 0)
  );
}

/**
 * YouTube trailers with the main official trailer first. TMDB lists the newest upload first, which
 * is usually a short advert.
 */
export function youtubeTrailers(response: TMDBVideosResponse | undefined): TMDBVideoResult[] {
  return (response?.results ?? [])
    .flatMap(({ site, key, name, type, official = false, size = 0 }) =>
      site === "YouTube" && key && name && type && TRAILER_TYPES.has(type)
        ? [
            {
              video: { key, name, type, official },
              size,
              score: trailerScore(name, type, official, size)
            }
          ]
        : []
    )
    .sort((a, b) => b.score - a.score || b.size - a.size)
    .map(({ video }) => video);
}
