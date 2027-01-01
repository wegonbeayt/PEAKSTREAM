import { useEffect, useState } from "react";
import { makeContentId, type ContentCard, type ContentType } from "@content/contentMetadata";
import {
  collectContentCards,
  createTMDBClient,
  createTMDBRequest,
  DEFAULT_TMDB_API_KEY
} from "@fishy/providers/metadata/tmdb";
import { isBlockedContent } from "@/features/catalog/model/contentPolicy";

const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;

function getApiKey(): string {
  const configured = import.meta.env.TMDB_API_KEY;
  return typeof configured === "string" && configured.trim()
    ? configured.trim()
    : DEFAULT_TMDB_API_KEY;
}

async function fetchTrendingTitles(
  signal: AbortSignal,
  type?: ContentType
): Promise<ContentCard[]> {
  const client = createTMDBClient(createTMDBRequest(getApiKey()));
  const response = await client.list(`/trending/${type ?? "all"}/week`, { page: 1 }, signal);
  return collectContentCards([{ data: response, type }])
    .filter((item) => !isBlockedContent({ tmdbId: item.tmdbId, type: item.type }))
    .slice(0, 10)
    .map((item) => ({
      _id: makeContentId(item.type, item.tmdbId),
      title: item.title,
      type: item.type,
      genre: item.genre,
      year: item.year,
      voteAverage: item.voteAverage,
      releaseDate: item.releaseDate,
      popularity: item.popularity,
      posterUrl: item.posterUrl,
      backdropUrl: item.backdropUrl,
      tmdbId: item.tmdbId,
      new: item.isNew
    }));
}

/** Weekly TMDB trending across movies and series, refreshed every six hours. */
export function useTrendingTopTen() {
  const [items, setItems] = useState<ContentCard[]>([]);
  const [byType, setByType] = useState<Record<ContentType, ContentCard[]>>({ movie: [], tv: [] });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let controller = new AbortController();

    const refresh = () => {
      controller.abort();
      controller = new AbortController();
      setIsLoading(true);
      const { signal } = controller;
      void Promise.all([
        fetchTrendingTitles(signal),
        fetchTrendingTitles(signal, "movie"),
        fetchTrendingTitles(signal, "tv")
      ])
        .then(([all, movie, tv]) => {
          if (!active || signal.aborted) return;
          setItems(all);
          setByType({ movie, tv });
        })
        .catch(() => {
          // Keep the last successful ranking visible if TMDB is temporarily unavailable.
        })
        .finally(() => {
          if (active && !controller.signal.aborted) setIsLoading(false);
        });
    };

    refresh();
    const interval = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
      controller.abort();
    };
  }, []);

  return { items, byType, isLoading };
}
