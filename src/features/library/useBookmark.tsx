import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import {
  parseContentId,
  type BookmarkStatusState,
  type ContentId,
  type BookmarkGridItem
} from "@content/contentMetadata";
import { createTMDBClient } from "@fishy/providers/metadata/tmdb";
import { bookmarkStore, listSavedTitles } from "./persistence";
import {
  adoptAccountLibrary,
  getBookmarkIds,
  type LocalContentSnapshot as BookmarkSnapshot
} from "@/shared/storage/viewerStateStorage";

export type { BookmarkSnapshot };
export type BookmarkStatus = string;

type Library = { ids: Set<string>; items: BookmarkGridItem[] };
type BookmarkApi = {
  library: Library;
  change: (edit: (store: typeof bookmarkStore) => void) => void;
};

const BookmarkContext = createContext<BookmarkApi | null>(null);

function readLibrary(): Library {
  return { ids: new Set(getBookmarkIds()), items: listSavedTitles() };
}

function withSortedAnimeIds(snapshot: BookmarkSnapshot): BookmarkSnapshot {
  return {
    ...snapshot,
    animeIds: [...(snapshot.animeIds ?? [])].sort((a, b) => a.number - b.number)
  };
}

async function loadSnapshot(contentId: ContentId): Promise<BookmarkSnapshot | null> {
  const parsed = parseContentId(contentId);
  if (!parsed) return null;
  const card = await createTMDBClient().cardDetail(parsed.tmdbId, parsed.type);
  if (!card) return null;
  const { title, type, posterUrl, tmdbId, genre, year, voteAverage } = card;
  return { title, type, posterUrl, tmdbId, genre, year, voteAverage };
}

export function GlobalBookmarkProvider({ children }: { children: ReactNode }) {
  const [library, setLibrary] = useState(() => {
    adoptAccountLibrary();
    return readLibrary();
  });

  const change = useCallback((edit: (store: typeof bookmarkStore) => void) => {
    edit(bookmarkStore);
    setLibrary(readLibrary());
  }, []);

  // Titles saved to an account on another device arrive as bare IDs, so look up the rest.
  useEffect(() => {
    let active = true;
    const described = new Set<string>(library.items.map((item) => item._id));
    const missing = getBookmarkIds().filter((id) => !described.has(id));
    void (async () => {
      for (const contentId of missing) {
        const snapshot = await loadSnapshot(contentId).catch(() => null);
        if (!active) return;
        if (snapshot) bookmarkStore.describe(contentId, snapshot);
      }
      if (active && missing.length > 0) setLibrary(readLibrary());
    })();
    return () => {
      active = false;
    };
    // Only needed once, for the library as it was when the app opened.
  }, []);

  const api = useMemo(() => ({ library, change }), [library, change]);
  return <BookmarkContext.Provider value={api}>{children}</BookmarkContext.Provider>;
}

function useBookmarkApi() {
  const ctx = useContext(BookmarkContext);
  if (!ctx) throw new Error("GlobalBookmarkProvider not found");
  return ctx;
}

/** Saved titles, newest first. */
export function useBookmarks(): BookmarkGridItem[] {
  return useBookmarkApi().library.items;
}

export function useBookmarkContentIds(): ContentId[] {
  const { library } = useBookmarkApi();
  return useMemo(() => [...library.ids] as ContentId[], [library]);
}

export function useIsInBookmark(contentId: string | undefined) {
  const { library } = useBookmarkApi();
  return !!contentId && library.ids.has(contentId);
}

export function useCheckBookmarkStatus(contentIds: string[]): Record<string, boolean> {
  const { library } = useBookmarkApi();
  return useMemo(
    () => Object.fromEntries(contentIds.filter(Boolean).map((id) => [id, library.ids.has(id)])),
    [contentIds, library]
  );
}

export function useBookmarkFolders(): string[] {
  const items = useBookmarks();
  return useMemo(
    () =>
      [...new Set(items.flatMap((item) => item.bookmarkFolder?.trim() || []))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [items]
  );
}

export function useToggleBookmark() {
  const { change } = useBookmarkApi();
  return useCallback(
    async (contentId: ContentId, snapshot: BookmarkSnapshot) => {
      change((store) => {
        if (getBookmarkIds().includes(contentId)) return store.removeMany([contentId]);
        const isAnime =
          snapshot.isAnime || snapshot.genre?.some((genre) => genre.toLowerCase() === "animation");
        store.save(
          contentId,
          isAnime ? withSortedAnimeIds({ ...snapshot, isAnime: true }) : snapshot
        );
      });
    },
    [change]
  );
}

export function useSaveBookmarkAnimeIds() {
  const { change } = useBookmarkApi();
  return useCallback(
    async (contentId: ContentId, snapshot: BookmarkSnapshot) =>
      change((store) => store.setAnimeIds(contentId, withSortedAnimeIds(snapshot))),
    [change]
  );
}

export function useRemoveBookmarkEntries() {
  const { change } = useBookmarkApi();
  return useCallback(
    async (contentIds: readonly ContentId[]) => change((store) => store.removeMany(contentIds)),
    [change]
  );
}

export function useSetBookmarkFolderForEntries() {
  const { change } = useBookmarkApi();
  return useCallback(
    async (contentIds: readonly ContentId[], folder?: string) =>
      change((store) => store.setFolderMany(contentIds, folder)),
    [change]
  );
}

/** Renames a folder, or empties it into Unsorted when `to` is left out. */
export function useReplaceBookmarkFolder() {
  const { change } = useBookmarkApi();
  return useCallback(
    (from: string, to?: string) => change((store) => store.replaceFolder(from, to)),
    [change]
  );
}

export function useUpdateBookmarkStatus() {
  const { change } = useBookmarkApi();
  return useCallback(
    (contentId: ContentId, status?: BookmarkStatusState) =>
      change((store) => store.setStatus(contentId, status)),
    [change]
  );
}
