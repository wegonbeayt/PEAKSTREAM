import { describe, expect, it } from "vitest";
import { DEFAULT_APP_SETTINGS } from "@/shared/config/appSettings";
import type { ProgressStore } from "@/shared/storage/viewerStateStorage";
import { createAnimeListExports, createCombinedBackup } from "./animeListImport";
import { mergeStoredValue, readBackup, type BackupFile } from "./backup";

const progress: ProgressStore = {
  version: 3,
  entries: [
    {
      contentId: "tmdb:movie:27205",
      progress: 40,
      positionSeconds: 3500,
      durationSeconds: 8880,
      completed: false,
      clientUpdatedAt: 1,
      snapshot: {
        title: "Inception",
        type: "movie",
        posterUrl: "https://image.tmdb.org/a.jpg",
        tmdbId: "27205"
      }
    }
  ]
};
const backup: BackupFile = {
  format: "fishystream-backup",
  version: 1,
  exportedAt: "2027-01-02T00:00:00.000Z",
  settings: DEFAULT_APP_SETTINGS,
  progress,
  libraryStorage: { "fishystream:library:guest-bookmark-ids": '["tmdb:movie:27205"]' }
};
const written = (value: unknown) => readBackup(JSON.parse(JSON.stringify(value)));

describe("backups", () => {
  it("reads back exactly what it wrote", () => {
    expect(written(backup)).toEqual(backup);
    expect(written({ ...backup, progress: null })?.progress).toBeNull();
  });

  it("reads a complete backup, with or without anime in it", () => {
    const movie = {
      contentId: "tmdb:movie:27205" as const,
      title: "Inception",
      type: "movie" as const
    };
    const anime = {
      contentId: "tmdb:tv:1429" as const,
      title: "Attack on Titan",
      type: "tv" as const
    };
    for (const titles of [[], [movie], [movie, { ...anime, isAnime: true, anilistId: "16498" }]]) {
      const lists = createAnimeListExports(titles as never, []);
      expect(written(createCombinedBackup(backup, lists))).toEqual(backup);
    }
    expect(written({ format: "fishystream-complete-backup", version: 1, backup: {} })).toBeNull();
  });

  it("reads files from before accounts were removed", () => {
    const entries = progress.entries.map((entry) => ({ ...entry, dirty: false }));
    expect(written({ ...backup, progress: { version: 3, entries } })?.progress).toMatchObject(
      progress
    );
  });

  it("keeps good entries when another one is damaged", () => {
    const entries = [{ contentId: "tmdb:movie:1" }, ...progress.entries];
    expect(written({ ...backup, progress: { version: 3, entries } })?.progress).toEqual(progress);
  });

  it("takes nothing outside the library from a file", () => {
    const libraryStorage = {
      ...backup.libraryStorage,
      "fishystream:library:watch-progress": "{}",
      "fishystream:library:broken": 1,
      "another-app": "overwritten",
      __proto__: "x"
    };
    const settings = { ...DEFAULT_APP_SETTINGS, theme: "<script>", unknown: true };
    expect(written({ ...backup, libraryStorage, settings })).toEqual(backup);
  });

  it.each([null, [], "text", {}, { ...backup, version: 2 }, { ...backup, progress: [] }])(
    "refuses something else: %j",
    (value) => expect(written(value)).toBeNull()
  );

  it("merges lists and records, and survives broken text", () => {
    expect(mergeStoredValue('["a","b"]', '["b","c"]')).toBe('["a","b","c"]');
    expect(mergeStoredValue('{"a":1}', '{"b":2}')).toBe('{"a":1,"b":2}');
    expect(mergeStoredValue("{", "[1]")).toBe("[1]");
  });
});
