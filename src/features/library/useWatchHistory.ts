import { useCallback, useDeferredValue, useMemo } from "react";
import { useRemoveProgress, useWatchProgressContext } from "./useWatchProgress";
import type { ContentId, WatchHistoryItemMeta } from "@content/contentMetadata";
import { clearWatchProgressStore } from "@/shared/storage/viewerStateStorage";

/** Everything watched in this browser, most recent first. */
export function useMyWatchHistory(): WatchHistoryItemMeta[] {
  const progress = useWatchProgressContext();

  return useMemo(
    () =>
      [...progress.entries()]
        .sort(([, a], [, b]) => b.clientUpdatedAt - a.clientUpdatedAt)
        .flatMap(([contentId, { snapshot, ...state }]) =>
          snapshot
            ? {
                _id: contentId as ContentId,
                title: snapshot.title,
                type: snapshot.type,
                posterUrl: snapshot.posterUrl,
                tmdbId: snapshot.tmdbId,
                genre: snapshot.genre,
                year: snapshot.year,
                voteAverage: snapshot.voteAverage,
                new: false,
                progress: state.progress,
                completed: state.completed,
                seasonNumber: state.seasonNumber,
                episodeNumber: state.episodeNumber,
                source: state.source,
                dub: state.dub
              }
            : []
        ),
    [progress]
  );
}

export function useSearchedWatchHistory(search: string): WatchHistoryItemMeta[] {
  const history = useMyWatchHistory();
  const term = useDeferredValue(search).trim().toLowerCase();
  return useMemo(
    () => (term ? history.filter((item) => item.title.toLowerCase().includes(term)) : history),
    [history, term]
  );
}

export function useContinueWatching(enabled = true, limit = 6): WatchHistoryItemMeta[] {
  const history = useMyWatchHistory();
  const progress = useWatchProgressContext();

  return useMemo(() => {
    if (!enabled) return [];
    return history.slice(0, limit).map((item) => {
      const state = progress.get(item._id);
      if (!state?.durationSeconds) return item;
      const secondsLeft = Math.max(0, state.durationSeconds - state.positionSeconds);
      return { ...item, minutesLeft: Math.ceil(secondsLeft / 60) };
    });
  }, [history, progress, enabled, limit]);
}

export function useRemoveFromHistory() {
  const removeProgress = useRemoveProgress();
  return useCallback(async (contentId: ContentId) => removeProgress(contentId), [removeProgress]);
}

export function useClearWatchHistory() {
  return useCallback(async () => clearWatchProgressStore(), []);
}
