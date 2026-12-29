import { useConvexAuth, useMutation, usePaginatedQuery } from "convex/react";
import { useUser } from "@clerk/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { useRemoveProgress, useWatchProgressContext } from "./useWatchProgress";
import {
  fromImageWire,
  type ContentId,
  type WatchHistoryItemMeta,
  type WatchHistoryPageItem
} from "@content/contentMetadata";
import { useOneShotConvexQuery } from "@/shared/useOneShotConvexQuery";
import { clearWatchProgressStore } from "@/shared/storage/viewerStateStorage";

const WATCH_HISTORY_PAGE_SIZE = 20;

/** History kept on this device for viewers who are not signed in. */
function useGuestWatchHistory(enabled: boolean): WatchHistoryItemMeta[] | undefined {
  const localProgress = useWatchProgressContext();

  return useMemo(() => {
    if (!enabled || !localProgress) return undefined;

    const items: (WatchHistoryItemMeta & { clientUpdatedAt: number })[] = [];
    for (const [contentId, state] of localProgress.entries()) {
      if (!state.snapshot) continue;
      items.push({
        _id: contentId as ContentId,
        title: state.snapshot.title,
        type: state.snapshot.type,
        posterUrl: state.snapshot.posterUrl,
        tmdbId: state.snapshot.tmdbId,
        genre: state.snapshot.genre,
        year: state.snapshot.year,
        voteAverage: state.snapshot.voteAverage,
        new: false,
        progress: state.progress,
        completed: state.completed,
        seasonNumber: state.seasonNumber,
        episodeNumber: state.episodeNumber,
        source: state.source,
        dub: state.dub,
        clientUpdatedAt: state.clientUpdatedAt
      });
    }

    return items.sort((a, b) => b.clientUpdatedAt - a.clientUpdatedAt);
  }, [enabled, localProgress]);
}

export function useMyWatchHistoryPagination(search = "") {
  const { isLoaded, user } = useUser();
  const isGuest = isLoaded && !user;
  const guestHistory = useGuestWatchHistory(isGuest);
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const settledHistory = useRef<{ userId?: string; items: WatchHistoryPageItem[] }>({
    userId: user?.id,
    items: []
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const {
    results: paginatedHistory,
    status,
    loadMore
  } = usePaginatedQuery(
    api.domains.history.watchHistory.listWatchHistoryPage,
    user
      ? {
          ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {})
        }
      : "skip",
    { initialNumItems: WATCH_HISTORY_PAGE_SIZE }
  );
  const history = useMemo(
    () =>
      paginatedHistory.map((item) => ({
        ...item,
        posterUrl: fromImageWire(item.posterUrl),
        tmdbId: item._id.slice(item._id.lastIndexOf(":") + 1)
      })),
    [paginatedHistory]
  );

  if (settledHistory.current.userId !== user?.id) {
    settledHistory.current = { userId: user?.id, items: [] };
  }

  const queryPending = search.trim() !== debouncedSearch.trim() || status === "LoadingFirstPage";
  const displayedHistory = queryPending ? settledHistory.current.items : history;

  useEffect(() => {
    if (!queryPending) settledHistory.current = { userId: user?.id, items: history };
  }, [history, queryPending, user?.id]);

  if (isGuest) {
    const term = search.trim().toLowerCase();
    return {
      history: (guestHistory ?? []).filter((item) => item.title.toLowerCase().includes(term)),
      isLoading: false,
      isQueryPending: false,
      isLoadingMore: false,
      canLoadMore: false,
      loadMore: () => {}
    };
  }

  return {
    history: displayedHistory,
    isLoading: status === "LoadingFirstPage",
    isQueryPending: queryPending,
    isLoadingMore: status === "LoadingMore",
    canLoadMore: status === "CanLoadMore",
    loadMore: () => loadMore(WATCH_HISTORY_PAGE_SIZE)
  };
}

export function useMyWatchHistory(limit = 20): WatchHistoryItemMeta[] | undefined {
  const { isLoaded, isSignedIn, user } = useUser();
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const enabled = !!isLoaded && !!isSignedIn && !!user && isAuthenticated && !isAuthLoading;
  const serverData = useOneShotConvexQuery<WatchHistoryItemMeta[]>(
    enabled,
    (convex) =>
      convex.query(api.domains.history.watchHistory.listWatchHistory, {
        limit
      }),
    [user?.id, limit, enabled],
    undefined,
    user && enabled ? `watch_history_${user.id}_${limit}` : undefined
  );

  const guestHistory = useGuestWatchHistory(!user && serverData === undefined);

  return serverData ?? guestHistory;
}

export function useContinueWatching(enabled = true, limit = 6): WatchHistoryItemMeta[] | undefined {
  const history = useMyWatchHistory();
  const localProgress = useWatchProgressContext();

  return useMemo(() => {
    if (!enabled) return [];
    if (history === undefined) return undefined;

    const result = history.slice(0, limit);
    for (const [contentId, progress] of localProgress?.entries() ?? []) {
      if (progress.progress < 5) continue;

      const existingIndex = result.findIndex((item) => item._id === contentId);
      if (existingIndex >= 0) {
        const existing = result[existingIndex]!;
        if (progress.progress > existing.progress) {
          result[existingIndex] = {
            ...existing,
            progress: progress.progress,
            completed: progress.completed,
            seasonNumber: progress.seasonNumber,
            episodeNumber: progress.episodeNumber,
            source: progress.source,
            dub: progress.dub
          };
        }
      }
    }

    return result.map((item) => {
      const local = localProgress?.get(item._id);
      if (
        !local?.durationSeconds ||
        local.seasonNumber !== item.seasonNumber ||
        local.episodeNumber !== item.episodeNumber
      ) {
        return item;
      }
      const secondsLeft = Math.max(0, local.durationSeconds - local.positionSeconds);
      return { ...item, minutesLeft: Math.ceil(secondsLeft / 60) };
    });
  }, [history, localProgress, enabled, limit]);
}

export function useRemoveFromHistory() {
  const { user } = useUser();
  const mutation = useMutation(api.domains.history.watchHistory.removeWatchHistoryEntry);
  const removeProgress = useRemoveProgress();

  return useCallback(
    async (contentId: ContentId) => {
      if (user) await mutation({ contentId });
      removeProgress?.(contentId);
    },
    [user, mutation, removeProgress]
  );
}

export function useClearWatchHistory() {
  const { user } = useUser();
  const mutation = useMutation(api.domains.history.watchHistory.clearWatchHistory);

  return useCallback(async () => {
    if (user) await mutation({});
    clearWatchProgressStore();
  }, [mutation, user]);
}
