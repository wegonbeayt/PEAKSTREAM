"use node";
import { v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { buildAniListEpisodeMappings } from "@fishy/providers/anime/episodes";
import {
  getAniListMediaById,
  getAniListSeasonFromRelations,
  resolveAniListId as resolveSeasonAniListId
} from "@fishy/providers/anime/anilist";
import { createTMDBClient } from "@fishy/providers/metadata/tmdb";
import { parseSeriesId } from "../../lib/limits";

type SeasonPlaybackMetaResult = {
  seasonNumber: number;
  name: string;
  airDate?: string;
  episodeCount: number;
  anilistId?: string;
  malId?: number;
  anilistEpisodeMappingCount?: number;
  anilistEpisodeMappings?: Array<{
    episodeNumber: number;
    anilistId: string;
    anilistEpisodeNumber: number;
    malId?: number;
  }>;
};

type SeasonPlaybackMetaSyncResult =
  SeasonPlaybackMetaResult | { status: "anilist-unavailable" } | null;

type StoredAnimeId = { number: number; anilistId?: string; malId?: number };

function compactAnimeSeasonIds(items: StoredAnimeId[]): Array<{
  number: number;
  anilistId: string;
  malId?: number;
}> {
  let hasPreviousMalId = false;
  return items
    .filter((item): item is StoredAnimeId & { anilistId: string } => Boolean(item.anilistId))
    .sort((left, right) => left.number - right.number)
    .filter((item) => {
      if (item.malId !== undefined) {
        hasPreviousMalId = true;
        return true;
      }
      return !hasPreviousMalId;
    })
    .map((item, index) => ({
      number: index + 1,
      anilistId: item.anilistId,
      ...(item.malId !== undefined ? { malId: item.malId } : {})
    }));
}

function isAniListError(error: unknown): error is Error {
  return (
    error instanceof Error &&
    (error.message.startsWith("AniList API") || ("service" in error && error.service === "AniList"))
  );
}

export const syncAnimeSeasonPlaybackMeta = action({
  args: { contentId: v.string(), seasonNumber: v.number() },
  handler: async (ctx, args): Promise<SeasonPlaybackMetaSyncResult> => {
    const tmdbId = parseSeriesId(args.contentId);
    if (!tmdbId || !Number.isInteger(args.seasonNumber)) return null;
    if (args.seasonNumber < 0 || args.seasonNumber > 200) return null;

    const identity = await ctx.auth.getUserIdentity();
    const claimed: boolean = await ctx.runMutation(
      internal.domains.seasons.seasons.claimSeasonSync,
      { ...args, viewer: identity?.subject ?? null }
    );
    if (!claimed) return null;

    // Look the title up instead of accepting it, so a caller cannot store a wrong match.
    const tmdb = createTMDBClient();
    const payload = await tmdb.canonicalSeason(tmdbId, args.seasonNumber);
    if (!payload) return null;
    const title = (await tmdb.cardDetail(tmdbId, "tv"))?.title;
    if (!title) return null;
    await ctx.runMutation(internal.domains.seasons.seasons.startSeasonCooldown, args);

    console.info("[Anime season sync] TMDB season", {
      tmdbId,
      title,
      requestedSeason: args.seasonNumber,
      canonicalSeason: payload.seasonNumber,
      aniListEpisodeOffset: payload.episodeOffset,
      seasonName: payload.name,
      episodeCount: payload.episodes.length
    });

    const episodes = payload.episodes.map((episode) => ({
      ...episode,
      overview: episode.overview ?? undefined,
      runtime: episode.runtime ?? undefined
    }));
    let anilistId: string | null;
    let malId: number | undefined;
    let mappings: Awaited<ReturnType<typeof buildAniListEpisodeMappings>>;

    try {
      const storedAnimeIds: StoredAnimeId[] = await ctx.runQuery(
        internal.domains.seasons.seasons.getBookmarkAnimeIdsInternal,
        { contentId: args.contentId }
      );
      const storedIds = compactAnimeSeasonIds(storedAnimeIds);
      const storedMain = storedIds.find((item) => item.number === 1);
      const mainId =
        storedMain?.anilistId ??
        (await resolveSeasonAniListId({
          title,
          mediaType: "tv",
          season: 1
        }));
      const storedSeason = storedIds.find((item) => item.number === payload.seasonNumber);
      const relatedSeason = mainId
        ? await getAniListSeasonFromRelations(mainId, {
            title,
            mediaType: "tv",
            season: payload.seasonNumber,
            seasonTitle: payload.name,
            year: payload.year,
            episodes: episodes.map(({ name, runtime }) => ({ name, runtime }))
          })
        : null;
      anilistId = relatedSeason ? String(relatedSeason.id) : null;
      malId = relatedSeason?.idMal ?? storedSeason?.malId;
      console.info("[Anime season sync] AniList season match", {
        title,
        season: payload.seasonNumber,
        seasonTitle: payload.name,
        anilistId
      });
      if (anilistId && !malId) {
        const media = await getAniListMediaById(anilistId);
        malId = media?.idMal ?? undefined;
      }
      mappings = await buildAniListEpisodeMappings({
        anilistId,
        title,
        season: payload.seasonNumber,
        seasonTitle: payload.name,
        year: payload.year,
        episodeOffset: payload.episodeOffset,
        episodes: episodes.map(({ episodeNumber, name, runtime }) => ({
          episodeNumber,
          name,
          runtime
        }))
      });
      console.info("[Anime season sync] AniList episode mappings", {
        season: payload.seasonNumber,
        anilistId,
        mappingCount: mappings?.length ?? 0
      });
    } catch (error) {
      if (isAniListError(error)) {
        return { status: "anilist-unavailable" };
      }
      throw error;
    }

    await ctx.runMutation(internal.domains.seasons.seasons.upsertAnimeSeasonMeta, {
      contentId: args.contentId,
      tmdbId,
      seasonNumber: payload.seasonNumber,
      name: payload.name,
      overview: payload.overview ?? undefined,
      airDate: payload.airDate ?? undefined,
      episodeCount: payload.episodeCount,
      anilistId: anilistId ?? undefined,
      malId,
      anilistEpisodeMappings: mappings,
      episodeOffset: payload.episodeOffset,
      episodes
    });

    return {
      seasonNumber: payload.seasonNumber,
      name: payload.name,
      airDate: payload.airDate ?? undefined,
      episodeCount: payload.episodeCount,
      anilistId: anilistId ?? undefined,
      anilistEpisodeMappingCount: mappings?.length,
      anilistEpisodeMappings: mappings
    };
  }
});

export const clearAniListSeasonMappings = action({
  args: { contentId: v.string() },
  handler: async (ctx, args): Promise<number> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in to clear AniList season mappings.");
    await ctx.runMutation(internal.domains.seasons.seasons.claimAniListMappingClear, {
      identity: identity.tokenIdentifier
    });
    let deleted = 0;
    const stages = ["mappings", "metadata", "seasons"] as const;
    for (const stage of stages) {
      let cursor: string | null = null;
      let done = false;
      while (!done) {
        const result: { count: number; cursor: string; done: boolean } = await ctx.runMutation(
          internal.domains.seasons.seasons.clearAniListMappingsBatch,
          { contentId: args.contentId, stage, cursor }
        );
        deleted += result.count;
        cursor = result.cursor;
        done = result.done;
      }
    }
    return deleted;
  }
});
