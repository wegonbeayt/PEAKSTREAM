export type ContentType = "movie" | "tv";
export type ContentId = `tmdb:${ContentType}:${string}`;

export interface ContentCard {
  _id: ContentId;
  title: string;
  type: ContentType;
  genre?: string[];
  year?: number;
  voteAverage?: number;
  releaseDate?: string;
  popularity?: number;
  posterUrl: string;
  backdropUrl?: string;
  tmdbId?: string;
  imdbId?: string;
  new: boolean;
}

export interface ContentFeatured extends ContentCard {
  description: string;
  backdropUrl: string;
  rating: string;
  logoUrl?: string;
  /** YouTube video keys, best trailer first. */
  trailerKeys?: string[];
  duration?: string;
  releaseDate?: string;
  seasons?: number;
  hasSpecials?: boolean;
  trending: boolean;
  tagline?: string;
  originalLanguage?: string;
}

export interface ContentDetail extends ContentFeatured {
  imdbId?: string;
  anilistId?: string;
  totalEpisodes?: number;
  status?: string;
}

export interface ContentPlayback {
  _id: ContentId;
  title: string;
  type: ContentType;
  genre: string[];
  year: number;
  posterUrl?: string;
  voteAverage?: number;
  tmdbId?: string;
  imdbId?: string;
  anilistId?: string;
  originalLanguage?: string;
  seasons?: number;
  hasSpecials?: boolean;
}

export interface BookmarkGridItem {
  _id: ContentId;
  title: string;
  type: ContentType;
  posterUrl: string;
  tmdbId?: string;
  bookmarkFolder?: string;
  bookmarkStatus?: BookmarkStatusState;
  genre?: string[];
  year?: number;
  voteAverage?: number;
  isAnime?: boolean;
  animeIds?: Array<{ number: number; anilistId?: string; malId?: number }>;
}

export interface BookmarkStatusState {
  value?: string;
  season?: number;
}

export interface WatchHistoryItemMeta extends ContentCard {
  progress: number;
  /** Known only when this device has the title's playback position. */
  minutesLeft?: number;
  completed: boolean;
  seasonNumber?: number;
  episodeNumber?: number;
  source?: string;
  dub?: boolean;
}

export interface SeasonMetaSummary {
  seasonNumber: number;
  episodeCount: number;
  anilistId?: string;
  anilistEpisodeMappingCount?: number;
  storedEpisodeCount: number;
}

export interface AniListEpisodeMapping {
  episodeNumber: number;
  anilistId: string;
  anilistEpisodeNumber: number;
}

export function makeContentId(type: ContentType, tmdbId: string | number): ContentId {
  return `tmdb:${type}:${String(tmdbId)}` as ContentId;
}

export function parseContentId(id: string): { type: ContentType; tmdbId: string } | null {
  const [prefix, type, ...rest] = id.split(":");
  const tmdbId = rest.join(":");
  if (prefix !== "tmdb" || (type !== "movie" && type !== "tv") || !tmdbId) return null;
  return { type, tmdbId };
}

/** Addresses carry a TMDB or IMDb id, which ends up inside requests to other services. */
export function isCatalogId(id: string): boolean {
  return /^(?:tt)?\d{1,12}$/.test(id);
}
