import type { BookmarkStatusState, ContentId, BookmarkGridItem } from "@content/contentMetadata";
import {
  getBookmarkIds,
  getBookmarkSnapshots,
  setBookmarkIds,
  setBookmarkSnapshots,
  type LocalContentSnapshot
} from "@/shared/storage/viewerStateStorage";

function editSnapshots(edit: (snapshots: Record<string, LocalContentSnapshot>) => void) {
  const snapshots = getBookmarkSnapshots();
  edit(snapshots);
  setBookmarkSnapshots(snapshots);
}

function moveToNewest(contentIds: readonly ContentId[]) {
  const moved = new Set(contentIds);
  setBookmarkIds([...getBookmarkIds().filter((id) => !moved.has(id)), ...contentIds]);
}

/** The viewer's saved titles. They live in this browser and nowhere else. */
export const bookmarkStore = {
  save(contentId: ContentId, snapshot: LocalContentSnapshot): void {
    editSnapshots((snapshots) => {
      snapshots[contentId] = snapshot;
    });
    moveToNewest([contentId]);
  },
  removeMany(contentIds: readonly ContentId[]): void {
    const removed = new Set(contentIds);
    editSnapshots((snapshots) => {
      for (const contentId of removed) delete snapshots[contentId];
    });
    setBookmarkIds(getBookmarkIds().filter((id) => !removed.has(id)));
  },
  /** Adds details for a saved title that has none yet, without changing its position. */
  describe(contentId: ContentId, snapshot: LocalContentSnapshot): void {
    editSnapshots((snapshots) => {
      snapshots[contentId] ??= snapshot;
    });
  },
  setAnimeIds(contentId: ContentId, source: LocalContentSnapshot): void {
    editSnapshots((snapshots) => {
      const snapshot = snapshots[contentId];
      if (!snapshot) return;
      snapshots[contentId] = {
        ...snapshot,
        animeIds: source.animeIds,
        isAnime: source.isAnime ?? snapshot.isAnime
      };
    });
  },
  setStatus(contentId: ContentId, status?: BookmarkStatusState): void {
    editSnapshots((snapshots) => {
      const snapshot = snapshots[contentId];
      if (!snapshot) return;
      const { bookmarkStatus: _previous, ...rest } = snapshot;
      snapshots[contentId] =
        status?.value || status?.season !== undefined ? { ...rest, bookmarkStatus: status } : rest;
    });
  },
  setFolderMany(contentIds: readonly ContentId[], folder?: string): void {
    const moved: ContentId[] = [];
    editSnapshots((snapshots) => {
      for (const contentId of new Set(contentIds)) {
        const snapshot = snapshots[contentId];
        if (!snapshot || snapshot.bookmarkFolder === folder) continue;
        snapshots[contentId] = { ...snapshot, bookmarkFolder: folder };
        moved.push(contentId);
      }
    });
    if (moved.length > 0) moveToNewest(moved);
  },
  /** Renames a folder, or moves its titles to Unsorted when there is no new name. */
  replaceFolder(from: string, to?: string): void {
    editSnapshots((snapshots) => {
      for (const [contentId, snapshot] of Object.entries(snapshots)) {
        if (snapshot.bookmarkFolder?.trim() === from) {
          snapshots[contentId] = { ...snapshot, bookmarkFolder: to };
        }
      }
    });
  }
};

export function listSavedTitles(): BookmarkGridItem[] {
  const snapshots = getBookmarkSnapshots();
  return getBookmarkIds()
    .flatMap<BookmarkGridItem>((id) => {
      const snapshot = snapshots[id];
      if (!snapshot) return [];
      return {
        _id: id,
        title: snapshot.title,
        type: snapshot.type,
        posterUrl: snapshot.posterUrl,
        tmdbId: snapshot.tmdbId,
        bookmarkFolder: snapshot.bookmarkFolder,
        bookmarkStatus: snapshot.bookmarkStatus,
        genre: snapshot.genre,
        year: snapshot.year,
        voteAverage: snapshot.voteAverage,
        isAnime: snapshot.isAnime,
        animeIds: snapshot.animeIds
      };
    })
    .reverse();
}
