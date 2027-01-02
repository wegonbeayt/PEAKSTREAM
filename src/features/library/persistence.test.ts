import { beforeEach, describe, expect, it, vi } from "vitest";
import { bookmarkStore, listSavedTitles } from "./persistence";
import { adoptAccountLibrary, getBookmarkIds } from "@/shared/storage/viewerStateStorage";

const title = (id: number) => ({
  title: `Title ${id}`,
  type: "movie" as const,
  posterUrl: "poster",
  tmdbId: String(id)
});

beforeEach(() => {
  const storage: Record<string, string> = {};
  const define = (name: string, value: unknown) =>
    Object.defineProperty(storage, name, { value, enumerable: false });
  define("getItem", (key: string) => storage[key] ?? null);
  define("setItem", (key: string, value: string) => (storage[key] = value));
  define("removeItem", (key: string) => delete storage[key]);
  define("key", (index: number) => Object.keys(storage)[index] ?? null);
  Object.defineProperty(storage, "length", { get: () => Object.keys(storage).length });
  vi.stubGlobal("localStorage", storage);
});

const folders = () =>
  Object.fromEntries(listSavedTitles().map((item) => [item._id, item.bookmarkFolder]));

describe("saved titles", () => {
  it("lists the newest title first and removes titles", () => {
    bookmarkStore.save("tmdb:movie:1", title(1));
    bookmarkStore.save("tmdb:movie:2", title(2));
    expect(listSavedTitles().map((item) => item.title)).toEqual(["Title 2", "Title 1"]);
    bookmarkStore.removeMany(["tmdb:movie:2"]);
    expect(getBookmarkIds()).toEqual(["tmdb:movie:1"]);
  });

  it("moves titles into folders, then renames and deletes the folder", () => {
    bookmarkStore.save("tmdb:movie:1", title(1));
    bookmarkStore.save("tmdb:movie:2", title(2));
    bookmarkStore.setFolderMany(["tmdb:movie:1"], "Later");
    expect(folders()).toEqual({ "tmdb:movie:1": "Later", "tmdb:movie:2": undefined });
    bookmarkStore.replaceFolder("Later", "Soon");
    expect(folders()["tmdb:movie:1"]).toBe("Soon");
    bookmarkStore.replaceFolder("Soon");
    expect(folders()["tmdb:movie:1"]).toBeUndefined();
  });

  it("clears a status when nothing is left in it", () => {
    bookmarkStore.save("tmdb:movie:1", title(1));
    bookmarkStore.setStatus("tmdb:movie:1", { value: "watching" });
    expect(listSavedTitles()[0]?.bookmarkStatus).toEqual({ value: "watching" });
    bookmarkStore.setStatus("tmdb:movie:1", { value: undefined });
    expect(listSavedTitles()[0]?.bookmarkStatus).toBeUndefined();
  });

  it("keeps titles that were saved while signed in", () => {
    bookmarkStore.save("tmdb:movie:1", title(1));
    localStorage.setItem(
      "fishystream:library:bookmark-cache:user_1",
      JSON.stringify({
        ids: ["tmdb:movie:2", "tmdb:movie:3", "not-a-title"],
        snapshots: { "tmdb:movie:2": title(2) }
      })
    );
    adoptAccountLibrary();
    expect(getBookmarkIds()).toEqual(["tmdb:movie:2", "tmdb:movie:3", "tmdb:movie:1"]);
    expect(listSavedTitles().map((item) => item.title)).toEqual(["Title 1", "Title 2"]);
    expect(localStorage.getItem("fishystream:library:bookmark-cache:user_1")).toBeNull();
    bookmarkStore.describe("tmdb:movie:3", title(3));
    expect(listSavedTitles().map((item) => item.title)).toEqual(["Title 1", "Title 3", "Title 2"]);
  });
});
