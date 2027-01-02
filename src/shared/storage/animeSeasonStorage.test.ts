import { beforeEach, expect, it, vi } from "vitest";
import { getCachedAnimeSeason, setCachedAnimeSeason } from "./animeSeasonStorage";

const values = new Map<string, string>();
const season = { seasonNumber: 1, name: "Season 1", episodeCount: 12, mappings: [] };
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  values.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value)
  });
});

it("remembers a season for a day", () => {
  setCachedAnimeSeason("tmdb:tv:1:1", season, 0);
  expect(getCachedAnimeSeason("tmdb:tv:1:1", DAY)).toEqual(season);
  expect(getCachedAnimeSeason("tmdb:tv:1:1", DAY + 1)).toBeNull();
});

it("ignores damaged data", () => {
  values.set("peakstream:playback:anime-seasons:v1", '[{"key":"tmdb:tv:1:1"}]');
  expect(getCachedAnimeSeason("tmdb:tv:1:1")).toBeNull();
});
