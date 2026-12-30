import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalAction, internalMutation, query } from "../../_generated/server";
import { DEFAULT_TMDB_API_KEY } from "@fishy/providers/metadata/tmdb";
import { withMoviePopularityMovements, type MoviePopularityRank } from "./moviePopularityModel";

const DAY_MS = 24 * 60 * 60 * 1000;
const SNAPSHOT_RETENTION_DAYS = 45;
const COMPARISON_DAYS = { weekly: 7, monthly: 30 } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export const captureDailySnapshot = internalAction({
  args: {},
  handler: async (ctx) => {
    const url = new URL("https://api.themoviedb.org/3/movie/popular");
    url.searchParams.set("api_key", DEFAULT_TMDB_API_KEY);
    url.searchParams.set("language", "en-US");
    url.searchParams.set("page", "1");

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`TMDB popular movies request failed with status ${response.status}`);
    }

    const payload: unknown = await response.json();
    if (!isRecord(payload) || !Array.isArray(payload.results)) {
      throw new Error("TMDB popular movies response was invalid");
    }

    const movies = payload.results.flatMap((value, index): MoviePopularityRank[] => {
      if (
        !isRecord(value) ||
        typeof value.id !== "number" ||
        typeof value.title !== "string" ||
        !value.title.trim() ||
        (value.poster_path !== null && typeof value.poster_path !== "string")
      ) {
        return [];
      }
      return [
        {
          tmdbId: value.id,
          title: value.title,
          posterPath: value.poster_path ?? undefined,
          rank: index + 1
        }
      ];
    });

    if (movies.length === 0) throw new Error("TMDB popular movies response contained no movies");

    const capturedAt = Date.now();
    await ctx.runMutation(internal.domains.catalog.moviePopularity.saveDailySnapshot, {
      capturedAt,
      movies
    });
    return { capturedAt, movieCount: movies.length };
  }
});

export const saveDailySnapshot = internalMutation({
  args: {
    capturedAt: v.number(),
    movies: v.array(
      v.object({
        tmdbId: v.number(),
        title: v.string(),
        posterPath: v.optional(v.string()),
        rank: v.number()
      })
    )
  },
  handler: async (ctx, { capturedAt, movies }) => {
    const dayStart = Math.floor(capturedAt / DAY_MS) * DAY_MS;
    const existing = await ctx.db
      .query("moviePopularitySnapshots")
      .withIndex("by_captured_at", (q) =>
        q.gte("capturedAt", dayStart).lt("capturedAt", dayStart + DAY_MS)
      )
      .first();

    if (existing) {
      await ctx.db.replace(existing._id, { capturedAt, movies });
    } else {
      await ctx.db.insert("moviePopularitySnapshots", { capturedAt, movies });
    }

    const cutoff = capturedAt - SNAPSHOT_RETENTION_DAYS * DAY_MS;
    const expired = await ctx.db
      .query("moviePopularitySnapshots")
      .withIndex("by_captured_at", (q) => q.lt("capturedAt", cutoff))
      .take(100);
    await Promise.all(expired.map((snapshot) => ctx.db.delete(snapshot._id)));
  }
});

export const getDailyRanking = query({
  args: {},
  handler: async (ctx) => {
    const snapshots = await ctx.db
      .query("moviePopularitySnapshots")
      .withIndex("by_captured_at")
      .order("desc")
      .take(40);
    const latest = snapshots[0];
    if (!latest) return null;

    const weeklyCutoff = latest.capturedAt - COMPARISON_DAYS.weekly * DAY_MS;
    const monthlyCutoff = latest.capturedAt - COMPARISON_DAYS.monthly * DAY_MS;
    const weekly = snapshots.find((snapshot) => snapshot.capturedAt <= weeklyCutoff);
    const monthly = snapshots.find((snapshot) => snapshot.capturedAt <= monthlyCutoff);

    return {
      capturedAt: latest.capturedAt,
      hasWeeklyBaseline: !!weekly,
      hasMonthlyBaseline: !!monthly,
      movies: withMoviePopularityMovements(latest.movies, weekly?.movies, monthly?.movies).slice(
        0,
        5
      )
    };
  }
});
