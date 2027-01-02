import { describe, expect, it } from "vitest";
import {
  makeContentId,
  type BookmarkGridItem,
  type ContentCard,
  type ContentType,
  type WatchHistoryItemMeta
} from "@content/contentMetadata";
import { buildTaste, chooseArtwork, leadingGenres, rankPicks } from "./taste";

const card = (id: number, genre: string[] = [], type: ContentType = "movie"): ContentCard => ({
  _id: makeContentId(type, id),
  tmdbId: String(id),
  title: `Title ${id}`,
  type,
  genre,
  posterUrl: "",
  new: false
});
const watched = (
  id: number,
  genre: string[],
  completed = false,
  type: ContentType = "movie"
): WatchHistoryItemMeta => ({
  ...card(id, genre, type),
  progress: completed ? 100 : 40,
  completed
});
const saved = (id: number, genre: string[], type: ContentType = "movie"): BookmarkGridItem =>
  card(id, genre, type);

const height = (taste: ReturnType<typeof buildTaste>, slug: string) =>
  taste.genres.find((genre) => genre.slug === slug)?.height ?? -1;

describe("buildTaste", () => {
  it("is flat for a new viewer", () => {
    const taste = buildTaste("movie", [], [], []);
    expect(taste.seeds).toEqual([]);
    expect(taste.genres.every((genre) => genre.height === 0)).toBe(true);
    expect(leadingGenres(taste)).toEqual([]);
  });

  it("raises genres that were watched, saved, or chosen", () => {
    const taste = buildTaste(
      "movie",
      [watched(1, ["Horror"], true), watched(2, ["Horror"])],
      [saved(3, ["Comedy"])],
      ["movie:crime", "tv:drama"]
    );
    expect(height(taste, "horror")).toBeGreaterThan(height(taste, "comedy"));
    expect(taste.genres.find(({ slug }) => slug === "crime")).toMatchObject({ chosen: true });
    expect(height(taste, "crime")).toBeGreaterThan(0);
    expect(height(taste, "drama")).toBe(0); // chosen for series only
    expect(Math.max(...taste.genres.map((genre) => genre.height))).toBeLessThanOrEqual(1);
  });

  it("carries taste between films and series although their genres are named differently", () => {
    const films = [watched(1, ["Science Fiction"], true), watched(2, ["Action"])];
    const series = buildTaste("tv", films, [], []);
    expect(height(series, "sci-fi-fantasy")).toBeGreaterThan(0);
    expect(height(series, "action-adventure")).toBeGreaterThan(0);
    expect(series.seeds).toEqual([]); // but a film is no starting point for similar series
  });

  it("says truthfully why each title counts", () => {
    const { seeds } = buildTaste(
      "movie",
      [watched(1, [], true), watched(2, [])],
      [saved(1, []), saved(3, [])],
      []
    );
    expect(seeds.map(({ reason }) => reason)).toEqual([
      "Because you finished Title 1",
      "Because you started Title 2",
      "Because you saved Title 3"
    ]);
    expect(buildTaste("tv", [watched(4, [], true, "tv")], [], []).seeds[0]?.reason).toBe(
      "Because you watch Title 4"
    );
  });
});

describe("chooseArtwork", () => {
  const still = (id: number, genre: string[]) => ({ ...card(id, genre), backdropUrl: `/${id}` });

  it("prefers a title's main genre and never shows one title twice", () => {
    const blockbuster = still(1, ["Action", "Comedy"]);
    expect(
      chooseArtwork([
        { slug: "action", label: "Action", cards: [blockbuster] },
        {
          slug: "comedy",
          label: "Comedy",
          cards: [blockbuster, still(2, ["Drama"]), still(3, ["Comedy"])]
        },
        { slug: "crime", label: "Crime", cards: [blockbuster] }
      ])
    ).toEqual({ action: "/1", comedy: "/3" });
  });

  it("shows the best-rated title, and cartoons only for genres that are mostly cartoons", () => {
    const cartoon = { ...still(1, ["Action & Adventure", "Animation"]), voteAverage: 9 };
    const liveAction = { ...still(2, ["Action & Adventure"]), voteAverage: 7 };
    const better = { ...still(3, ["Action & Adventure"]), voteAverage: 8 };
    expect(
      chooseArtwork([
        {
          slug: "action-adventure",
          label: "Action & Adventure",
          cards: [cartoon, liveAction, better]
        },
        { slug: "kids", label: "Kids", cards: [liveAction, cartoon] },
        { slug: "mystery", label: "Mystery", cards: [still(4, ["Animation"])] }
      ])
    ).toEqual({ "action-adventure": "/3", kids: "/1", mystery: "/4" });
  });
});

describe("rankPicks", () => {
  const taste = buildTaste("movie", [], [], ["movie:horror"]);

  it("leaves out known titles, never repeats one, and keeps the strongest reason", () => {
    const picks = rankPicks(
      taste,
      [
        { reason: "weak", weight: 1, cards: [card(1), card(2)] },
        { reason: "strong", weight: 3, cards: [card(2), card(3)] }
      ],
      new Set([card(3)._id]),
      10
    );
    expect(picks).toEqual([
      { card: card(2), reason: "strong" },
      { card: card(1), reason: "weak" }
    ]);
  });

  it("prefers titles in the genres the viewer likes", () => {
    const cards = [card(1, ["Comedy"]), card(2, ["Horror"])];
    const [first] = rankPicks(taste, [{ reason: "same", weight: 1, cards }], new Set(), 10);
    expect(first?.card.tmdbId).toBe("2");
  });

  it("mixes reasons instead of letting one fill the row", () => {
    const cards = (from: number) => Array.from({ length: 10 }, (_, index) => card(from + index));
    const picks = rankPicks(
      taste,
      [
        { reason: "first", weight: 3, cards: cards(1) },
        { reason: "second", weight: 2, cards: cards(20) }
      ],
      new Set(),
      6
    );
    expect(picks).toHaveLength(6);
    expect(new Set(picks.slice(0, 4).map(({ reason }) => reason)).size).toBe(2);
  });
});
