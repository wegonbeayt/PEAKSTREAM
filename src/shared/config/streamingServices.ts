export interface StreamingService {
  /** Used in the page address and as the logo file name in `public/services/`. */
  slug: string;
  name: string;
  /** TMDB watch provider ID. */
  tmdbId: number;
}

export const STREAMING_SERVICES: readonly StreamingService[] = [
  { slug: "netflix", name: "Netflix", tmdbId: 8 },
  { slug: "disney", name: "Disney+", tmdbId: 337 },
  { slug: "hbomax", name: "HBO Max", tmdbId: 1899 },
  { slug: "primevideo", name: "Prime Video", tmdbId: 9 },
  { slug: "appletv", name: "Apple TV+", tmdbId: 350 },
  { slug: "hulu", name: "Hulu", tmdbId: 15 },
  { slug: "paramount", name: "Paramount+", tmdbId: 2303 },
  { slug: "peacock", name: "Peacock", tmdbId: 386 },
  { slug: "crunchyroll", name: "Crunchyroll", tmdbId: 283 },
  { slug: "tubi", name: "Tubi", tmdbId: 73 },
  { slug: "plutotv", name: "Pluto TV", tmdbId: 300 },
  { slug: "starz", name: "Starz", tmdbId: 43 },
  { slug: "amc", name: "AMC+", tmdbId: 526 },
  { slug: "mgm", name: "MGM+", tmdbId: 34 }
];
