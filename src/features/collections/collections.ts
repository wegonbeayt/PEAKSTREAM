import type { ContentType } from "@content/contentMetadata";
import { STREAMING_SERVICES } from "@/shared/config/streamingServices";
import type { TitleCardShape } from "@/ui/components/TitleCard";

export interface Query {
  type: ContentType;
  params: Record<string, string | number>;
}
export interface Collection {
  slug: string;
  title: string;
  queries: Query[];
}

const movie = (params: Query["params"]): Query => ({ type: "movie", params });
const tv = (params: Query["params"]): Query => ({ type: "tv", params });
const row = (slug: string, title: string, ...queries: Query[]): Collection => ({ slug, title, queries });
const TOP = "vote_average.desc";
const POP = "popularity.desc";

// TMDB has no award or festival data, so those two rows are deliberately absent.
const acclaimed = row("acclaimed", "Critically Acclaimed", movie({ sort_by: TOP, "vote_count.gte": 3000 }), tv({ sort_by: TOP, "vote_count.gte": 1000 }));
const hiddenGems = row("hidden-gems", "Hidden Gems", movie({ sort_by: TOP, "vote_average.gte": 7.2, "vote_count.gte": 200, "vote_count.lte": 1200 }));
const classics = row("classics", "All-Time Classics", movie({ sort_by: TOP, "vote_count.gte": 1500, "primary_release_date.lte": "1989-12-31" }));
const boxOffice = row("box-office", "Box Office Hits", movie({ sort_by: "revenue.desc" }));
const binge = row("binge", "Binge-Worthy Series", tv({ sort_by: POP, "vote_average.gte": 7.8, "vote_count.gte": 800, without_genres: "10763,10764,10767" }));
const mindBending = row("mind-bending", "Mind-Bending Stories", movie({ sort_by: POP, with_genres: "9648,878", "vote_average.gte": 6.8, "vote_count.gte": 500 }));
const trueStories = row("true-stories", "Based on True Stories", movie({ sort_by: POP, with_keywords: 9672, "vote_count.gte": 300 }));

const monthsAgo = (months: number) => {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  return date.toISOString().slice(0, 10);
};

// Newest first, optionally limited to the last few months.
const recent = (field: string, filter: Query["params"], months?: number): Query["params"] => ({
  ...filter,
  sort_by: `${field}.desc`,
  ...(months ? { [`${field}.gte`]: monthsAgo(months) } : {}),
  [`${field}.lte`]: monthsAgo(0),
  "vote_count.gte": 5
});

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const NO_NEWS_OR_TALK = "10763,10764,10766,10767";

const justReleased = row("just-released", "Just released", movie({ sort_by: POP, "primary_release_date.gte": daysAgo(60), "primary_release_date.lte": daysAgo(0), "vote_count.gte": 20 }));
const shortFilms = row("short-films", "Done in 100 minutes", movie({ sort_by: POP, "with_runtime.gte": 60, "with_runtime.lte": 100, "vote_average.gte": 6.5, "vote_count.gte": 500 }));
const newEpisodes = row("new-episodes", "New episodes this week", tv({ sort_by: POP, "air_date.gte": daysAgo(7), "air_date.lte": daysAgo(0), "vote_count.gte": 50, without_genres: NO_NEWS_OR_TALK }));
// TMDB type 2 is a miniseries.
const miniseries = row("finish-in-a-weekend", "Finish in a weekend", tv({ sort_by: POP, with_type: 2, "vote_average.gte": 7.5, "vote_count.gte": 200 }));
const classicSeries = row("classic-series", "Series that started it all", tv({ sort_by: TOP, "first_air_date.lte": "2005-12-31", "vote_count.gte": 800 }));

/** A row and how its cards look. Rows that follow each other use different shapes. */
type ShapedRow = readonly [Collection, TitleCardShape];

export const HOME_ROWS = { acclaimed, hiddenGems, mindBending };

/** Rows that belong to one type only, built on what sets it apart: length and episodes. */
export const TYPE_ROWS: Record<ContentType, readonly ShapedRow[]> = {
  movie: [
    [shortFilms, "wide"],
    [classics, "poster"],
    [boxOffice, "landscape"],
    [trueStories, "poster"]
  ],
  tv: [
    [miniseries, "wide"],
    [binge, "poster"],
    [classicSeries, "landscape"]
  ]
};
export const NEW_ROW: Record<ContentType, Collection> = { movie: justReleased, tv: newEpisodes };

const releases = (filter: Query["params"], months?: number) => [
  movie(recent("primary_release_date", filter, months)),
  tv(recent("first_air_date", filter, months))
];

export const STUDIOS = (
  [
    ["disney", "Disney", 2],
    ["pixar", "Pixar", 3],
    ["marvel", "Marvel Studios", 420],
    ["dc", "DC Studios", 184898],
    ["warner", "Warner Bros.", 174],
    ["universal", "Universal Pictures", 33],
    ["paramount", "Paramount Pictures", 4],
    ["sony", "Sony Pictures", 34],
    ["20th-century", "20th Century Studios", 127928],
    ["dreamworks", "DreamWorks Animation", 521],
    ["ghibli", "Studio Ghibli", 10342],
    ["lucasfilm", "Lucasfilm", 1]
  ] as const
).map(([key, title, id]) => ({ ...row(`studio-${key}`, title, ...releases({ with_companies: id })), companyId: id }));

export const ANIMATION = row(
  "animation",
  "Animation & family",
  movie({ sort_by: POP, with_genres: 16, "vote_count.gte": 200 }),
  tv({ sort_by: POP, with_genres: 16, "vote_count.gte": 200 }),
  movie({ sort_by: POP, with_genres: 10751, "vote_count.gte": 1000 })
);

export const SERVICES: Collection[] = STREAMING_SERVICES.map(({ slug, name, tmdbId }) =>
  row(`service-${slug}`, `New releases on ${name}`, ...releases({ with_watch_providers: tmdbId, watch_region: "US" }, 6))
);

export const ALL_COLLECTIONS: Collection[] = [
  ...Object.values(HOME_ROWS),
  ...Object.values(NEW_ROW),
  ...[...TYPE_ROWS.movie, ...TYPE_ROWS.tv].map(([collection]) => collection),
  ...STUDIOS,
  ...SERVICES,
  ANIMATION
];
