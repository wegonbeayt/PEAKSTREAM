import { useEffect, useState } from "react";
import { makeContentId, type ContentCard } from "@content/contentMetadata";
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

async function fetchPopularTitles(signal: AbortSignal): Promise<ContentCard[]> {
  const client = createTMDBClient(createTMDBRequest(getApiKey()));
  const [movies, series] = await Promise.all([
    client.popular("movie", signal),
    client.popular("tv", signal)
  ]);

  return collectContentCards([{ data: movies }, { data: series }])
    .filter((item) => !isBlockedContent({ tmdbId: item.tmdbId, type: item.type }))
    .sort((left, right) => (right.popularity ?? 0) - (left.popularity ?? 0))
    .slice(0, 20)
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

/**
 * Combines TMDB's popular movie and TV lists into one popularity-ranked rail.
 * TMDB popularity is a discovery signal, not a verified streaming view count.
 */
export function useMostWatched() {
  const [items, setItems] = useState<ContentCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let controller = new AbortController();

    const refresh = () => {
      controller.abort();
      controller = new AbortController();
      setIsLoading(true);
      void fetchPopularTitles(controller.signal)
        .then((next) => {
          if (active && !controller.signal.aborted) setItems(next);
        })
        .catch(() => {
          // Preserve the last successful list if TMDB is temporarily unavailable.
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

  return { items, isLoading };
}
