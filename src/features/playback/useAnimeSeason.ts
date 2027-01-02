import { useEffect, useState } from "react";
import {
  getAniListMediaById,
  getAniListSeasonFromRelations,
  resolveAniListId
} from "@fishy/providers/anime/anilist";
import { buildAniListEpisodeMappings } from "@fishy/providers/anime/episodes";
import { createTMDBClient } from "@fishy/providers/metadata/tmdb";
import {
  getCachedAnimeSeason,
  setCachedAnimeSeason,
  type AnimeSeason
} from "@/shared/storage/animeSeasonStorage";
import type { ContentPlayback } from "@content/contentMetadata";

const MAX_WAIT_MS = 8000;
const pending = new Map<string, Promise<AnimeSeason | null>>();

type AnimeTitle = Pick<ContentPlayback, "_id" | "tmdbId" | "title" | "anilistId">;

/** Matches a TMDB season to AniList, which numbers anime episodes differently. */
async function matchSeason(content: AnimeTitle, season: number): Promise<AnimeSeason | null> {
  if (!content.tmdbId) return null;
  const tmdb = await createTMDBClient().canonicalSeason(content.tmdbId, season);
  if (!tmdb) return null;

  const { title } = content;
  const episodes = tmdb.episodes.map(({ episodeNumber, name, runtime }) => ({
    episodeNumber,
    name,
    runtime: runtime ?? undefined
  }));
  const query = { title, season, seasonTitle: tmdb.name, year: tmdb.year };
  const mainId =
    content.anilistId ?? (await resolveAniListId({ title, mediaType: "tv", season: 1 }));
  const related = mainId
    ? await getAniListSeasonFromRelations(mainId, { ...query, mediaType: "tv", episodes })
    : null;
  const anilistId = related ? String(related.id) : null;
  const mappings = await buildAniListEpisodeMappings({
    ...query,
    anilistId,
    episodeOffset: tmdb.episodeOffset,
    episodes
  });
  const malId =
    related?.idMal ?? (anilistId ? (await getAniListMediaById(anilistId))?.idMal : undefined);

  return {
    seasonNumber: season,
    name: tmdb.name,
    airDate: tmdb.airDate ?? undefined,
    episodeCount: tmdb.episodeCount,
    anilistId: anilistId ?? undefined,
    malId: malId ?? undefined,
    mappings: mappings ?? []
  };
}

function loadSeason(key: string, content: AnimeTitle, season: number) {
  const existing = pending.get(key);
  if (existing) return existing;
  const request = matchSeason(content, season)
    .then((result) => {
      if (result && result.mappings.length > 0) setCachedAnimeSeason(key, result);
      return result;
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

type Result = { key: string; season: AnimeSeason | null; unavailable: boolean };

/**
 * AniList details for an anime season. `season` is undefined while loading and null when there
 * is no match or AniList takes too long, so playback never waits for more than a few seconds.
 */
export function useAnimeSeason(content: AnimeTitle, season: number, enabled: boolean) {
  const key = `${content._id}:${season}`;
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const cached = getCachedAnimeSeason(key);
    if (cached) {
      setResult({ key, season: cached, unavailable: false });
      return;
    }

    let settled = false;
    const settle = (next: Omit<Result, "key">) => {
      if (settled) return;
      settled = true;
      setResult({ key, ...next });
    };
    const timer = window.setTimeout(
      () => settle({ season: null, unavailable: false }),
      MAX_WAIT_MS
    );
    loadSeason(key, content, season).then(
      (match) => settle({ season: match, unavailable: false }),
      (error: unknown) => {
        console.warn("[Anime playback] Could not match the season", error);
        settle({ season: null, unavailable: true });
      }
    );
    return () => {
      settled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, key]);

  const current = result?.key === key ? result : null;
  return { season: current?.season, unavailable: current?.unavailable ?? false };
}
