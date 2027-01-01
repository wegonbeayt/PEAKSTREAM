import type { ContentType } from "@content/contentMetadata";
import { STREAMING_SERVICES } from "@/shared/config/streamingServices";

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
export const CURATED: Collection[] = [
  row("acclaimed", "Critically Acclaimed", movie({ sort_by: TOP, "vote_count.gte": 3000 }), tv({ sort_by: TOP, "vote_count.gte": 1000 })),
  row("hidden-gems", "Hidden Gems", movie({ sort_by: TOP, "vote_average.gte": 7.2, "vote_count.gte": 200, "vote_count.lte": 1200 })),
  row("classics", "All-Time Classics", movie({ sort_by: TOP, "vote_count.gte": 1500, "primary_release_date.lte": "1989-12-31" })),
  row("box-office", "Box Office Hits", movie({ sort_by: "revenue.desc" })),
  row("binge", "Binge-Worthy Series", tv({ sort_by: POP, "vote_average.gte": 7.8, "vote_count.gte": 800, without_genres: "10763,10764,10767" })),
  row("mind-bending", "Mind-Bending Stories", movie({ sort_by: POP, with_genres: "9648,878", "vote_average.gte": 6.8, "vote_count.gte": 500 })),
  row("true-stories", "Based on True Stories", movie({ sort_by: POP, with_keywords: 9672, "vote_count.gte": 300 }))
];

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

export const ALL_COLLECTIONS: Collection[] = [...CURATED, ...STUDIOS, ...SERVICES, ANIMATION];
