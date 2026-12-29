import { isRecord, toFiniteNumber } from "../../shared/guards.js";
import { buildUrl, requestJson, type Fetcher } from "../../shared/http.js";

const OMDB_ENDPOINT = "https://www.omdbapi.com/";

export interface ExternalRatings {
  /** IMDb user rating from 0 to 10. */
  imdb?: number;
  /** Metascore from 0 to 100. */
  metacritic?: number;
  /** Tomatometer percentage from 0 to 100. */
  rottenTomatoes?: number;
}

export async function fetchExternalRatings(
  imdbId: string,
  apiKey: string,
  options: { signal?: AbortSignal; fetcher?: Fetcher } = {}
): Promise<ExternalRatings> {
  const payload = await requestJson(
    "OMDb",
    buildUrl(OMDB_ENDPOINT, "", { i: imdbId, apikey: apiKey }),
    options
  );
  const ratings = isRecord(payload) && Array.isArray(payload.Ratings) ? payload.Ratings : [];
  const scoreFrom = (source: string, suffix: string) => {
    const rating = ratings.find((entry) => isRecord(entry) && entry.Source === source);
    return typeof rating?.Value === "string"
      ? toFiniteNumber(rating.Value.replace(suffix, ""))
      : undefined;
  };
  return {
    imdb: scoreFrom("Internet Movie Database", "/10"),
    metacritic: scoreFrom("Metacritic", "/100"),
    rottenTomatoes: scoreFrom("Rotten Tomatoes", "%")
  };
}
