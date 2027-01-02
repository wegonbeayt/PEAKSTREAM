import type {
  ContentCard,
  ContentId,
  ContentType,
  WatchHistoryItemMeta
} from "@content/contentMetadata";

/** A story told over several titles. Exactly one of the last three says where its titles come from. */
export interface Franchise {
  slug: string;
  name: string;
  /** TMDB film collections, which gain new films by themselves. */
  collections?: readonly number[];
  /** TMDB keyword, for franchises too large for one collection. */
  keyword?: number;
  /** TMDB has no collections for series, so their titles are listed by hand. */
  titles?: readonly ContentId[];
}

const series = (...ids: number[]) => ids.map((id): ContentId => `tmdb:tv:${id}`);
const MARVEL_KEYWORD = 180547;

export const FRANCHISES: Record<ContentType, readonly Franchise[]> = {
  movie: [
    { slug: "marvel", name: "Marvel", keyword: MARVEL_KEYWORD },
    { slug: "star-wars", name: "Star Wars", collections: [10] },
    { slug: "harry-potter", name: "Harry Potter", collections: [1241] },
    { slug: "middle-earth", name: "Middle-earth", collections: [119, 121938] },
    { slug: "james-bond", name: "James Bond", collections: [645] },
    { slug: "jurassic", name: "Jurassic", collections: [328] },
    { slug: "mission-impossible", name: "Mission: Impossible", collections: [87359] },
    { slug: "fast-furious", name: "Fast & Furious", collections: [9485] },
    { slug: "john-wick", name: "John Wick", collections: [404609] },
    { slug: "hunger-games", name: "The Hunger Games", collections: [131635] }
  ],
  tv: [
    { slug: "westeros", name: "Game of Thrones", titles: series(1399, 94997, 224372) },
    {
      slug: "breaking-bad",
      name: "Breaking Bad",
      titles: [...series(1396, 60059), "tmdb:movie:559969"]
    },
    { slug: "marvel", name: "Marvel", keyword: MARVEL_KEYWORD },
    {
      slug: "star-wars",
      name: "Star Wars",
      titles: series(4194, 60554, 82856, 105971, 115036, 92830, 83867, 114461, 114479, 202879)
    },
    {
      slug: "walking-dead",
      name: "The Walking Dead",
      titles: series(1402, 62286, 94305, 194583, 211684, 206586)
    },
    { slug: "yellowstone", name: "Yellowstone", titles: series(73586, 118357, 157744) },
    { slug: "dexter", name: "Dexter", titles: series(1405, 131927, 219937, 259909) },
    { slug: "the-boys", name: "The Boys", titles: series(76479, 205715) },
    { slug: "vikings", name: "Vikings", titles: series(44217, 116135) },
    { slug: "chicago", name: "One Chicago", titles: series(44006, 58841, 62650) }
  ]
};

export type WatchState = "watched" | "started" | undefined;

/** Where a viewer is in a list of titles, and which one comes next. */
export function followOrder(
  items: readonly Pick<ContentCard, "_id" | "type">[],
  history: readonly Pick<WatchHistoryItemMeta, "_id" | "completed">[]
) {
  const progress = new Map(history.map((item) => [item._id, item]));
  // A series only ever reports its latest episode as completed, never the whole story.
  const states = items.map(({ _id, type }): WatchState => {
    const item = progress.get(_id);
    return item && (type === "movie" && item.completed ? "watched" : "started");
  });
  const latestStarted = history
    .map(({ _id }) => items.findIndex((item) => item._id === _id))
    .find((index) => states[index] === "started");
  const lastWatched = states.lastIndexOf("watched");
  const afterWatched = states.findIndex((state, index) => index > lastWatched && !state);

  return {
    states,
    watched: states.filter((state) => state === "watched").length,
    /** What was started last, else the title after the last one watched, else the first gap. */
    next:
      latestStarted ??
      (afterWatched >= 0
        ? afterWatched
        : Math.max(
            0,
            states.findIndex((state) => !state)
          ))
  };
}
