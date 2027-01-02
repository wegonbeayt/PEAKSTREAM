import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  type ReactNode
} from "react";
import type { ContentId } from "@content/contentMetadata";
import { useAppSettings } from "@/features/settings/useAppSettings";

import {
  type ProgressState,
  type StoredProgress,
  type LocalContentSnapshot as WatchProgressSnapshot,
  getWatchProgressStore,
  removeWatchProgressEntry,
  setWatchProgressStore
} from "@/shared/storage/viewerStateStorage";

export type { ProgressState, WatchProgressSnapshot };

const MAX_ENTRIES = 500;

function normalizeProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.max(0, Math.min(100, progress));
}

function normalizeSeconds(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function readStore(): StoredProgress[] {
  return getWatchProgressStore()?.entries ?? [];
}

type ProgressMap = ReadonlyMap<string, ProgressState>;
type ProgressCtx = {
  map: ProgressMap;
  setEntry: (entry: StoredProgress) => void;
  removeEntry: (id: string) => void;
};

const Ctx = createContext<ProgressCtx | undefined>(undefined);

function readMap(): ProgressMap {
  return new Map(readStore().map((entry) => [entry.contentId, entry]));
}

/** Watch progress. It lives in this browser and nowhere else. */
export function WatchProgressProvider({ children }: { children: ReactNode }) {
  const [map, setMap] = useState(readMap);

  useEffect(() => {
    const refresh = () => setMap(readMap());
    window.addEventListener("fishystream:watch-progress-cleared", refresh);
    return () => window.removeEventListener("fishystream:watch-progress-cleared", refresh);
  }, []);

  const setEntry = useCallback((entry: StoredProgress) => {
    const others = readStore().filter((item) => item.contentId !== entry.contentId);
    const entries = [entry, ...others]
      .sort((a, b) => b.clientUpdatedAt - a.clientUpdatedAt)
      .slice(0, MAX_ENTRIES);
    setWatchProgressStore({ version: 3, entries });
    setMap((current) => new Map(current).set(entry.contentId, entry));
  }, []);

  const removeEntry = useCallback((id: string) => {
    removeWatchProgressEntry(id);
    setMap(readMap());
  }, []);

  const value = useMemo(() => ({ map, setEntry, removeEntry }), [map, setEntry, removeEntry]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function useProgressApi() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("WatchProgressProvider not found");
  return ctx;
}

export function useGetProgress(contentId: ContentId | undefined): ProgressState | undefined {
  const { map } = useProgressApi();
  return contentId ? map.get(contentId) : undefined;
}

export function useWatchProgressContext(): ProgressMap {
  return useProgressApi().map;
}

export function useRemoveProgress() {
  return useProgressApi().removeEntry;
}

export function useUpdateProgress() {
  const { settings } = useAppSettings();
  const { setEntry } = useProgressApi();

  return useCallback(
    (
      contentId: ContentId,
      progress: number,
      completed = false,
      positionSeconds = 0,
      durationSeconds = 0,
      seasonNumber?: number,
      episodeNumber?: number,
      source?: string,
      dub?: boolean,
      snapshot?: WatchProgressSnapshot
    ) => {
      if (settings.pauseWatchHistory) return;
      setEntry({
        contentId,
        progress: normalizeProgress(progress),
        completed,
        positionSeconds: normalizeSeconds(positionSeconds),
        durationSeconds: normalizeSeconds(durationSeconds),
        seasonNumber,
        episodeNumber,
        source,
        dub,
        snapshot: snapshot ?? readStore().find((entry) => entry.contentId === contentId)?.snapshot,
        clientUpdatedAt: Date.now()
      });
    },
    [setEntry, settings.pauseWatchHistory]
  );
}
