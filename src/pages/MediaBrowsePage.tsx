import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, RotateCcw, X } from "lucide-react";
import { Button, Select, SelectContent, SelectItem, SelectTrigger } from "@fishy/ui";
import { useAppSettings } from "@/features/settings/useAppSettings";
import {
  usePaginatedContent,
  type AnimeMediaFilter,
  type AnimeSort,
  type ContentSort
} from "@/features/catalog/queries/useContent";
import { Header } from "@/ui/components/Header";
import { TypeFront } from "@/ui/components/TypeFront";
import {
  EmptyState,
  GridSkeleton,
  PageHeader,
  SectionHeading,
  SegmentedControl
} from "@/ui/components/UXPrimitives";
import { ServiceRail } from "@/ui/components/ServiceRail";
import { STREAMING_SERVICES, type StreamingService } from "@/shared/config/streamingServices";
import { MovieCard } from "@/ui/components/MovieCard";
import {
  ANIME_GENRES,
  JIKAN_ANIME_GENRES,
  KITSU_ANIME_GENRES,
  MOVIE_GENRES,
  TV_GENRES
} from "@/shared/config/mediaGenres";
import {
  parsePageParam,
  parseSortParam,
  updateBrowseParams,
  type BrowseParamUpdates
} from "@/shared/navigation/browseNavigation";
import { createPlayHandler } from "@/shared/navigation/watchNavigation";
import { MOVIE_SORT_OPTIONS, TV_SORT_OPTIONS } from "@/shared/config/appSettings";
import { useSeoMeta } from "@/shared/seo/useSeoMeta";

export type MediaMode = "movie" | "tv" | "anime";

const PAGE_SIZE = 24;
// About PAGE_SIZE titles, rounded up to fill the last row of BROWSE_GRID_CLASS.
function fullRowPageSize() {
  const [, columns] = (
    [
      [96, 7],
      [80, 6],
      [64, 5],
      [48, 4],
      [40, 3]
    ] as const
  ).find(([rem]) => window.matchMedia?.(`(min-width: ${rem}rem)`).matches) ?? [0, 2];
  return Math.ceil(PAGE_SIZE / columns) * columns;
}

function useFullRowPageSize() {
  const [size, setSize] = useState(fullRowPageSize);
  useEffect(() => {
    const update = () => setSize(fullRowPageSize());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

const ANILIST_MAX_BROWSE_PAGE = 50;
const BROWSE_GRID_CLASS =
  "grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7";

const ANIME_SORT_OPTIONS: Array<{ value: AnimeSort; label: string }> = [
  { value: "popular", label: "Popular" },
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "top-rated", label: "Top rated" }
];

const MIRURO_ANIME_TAGS = [
  "Isekai",
  "Reincarnation",
  "Magic",
  "School",
  "Supernatural",
  "Time Travel",
  "Revenge",
  "Survival",
  "Female Protagonist",
  "Male Protagonist",
  "Coming of Age",
  "Military",
  "Post-Apocalyptic",
  "Psychological",
  "Gore",
  "Found Family"
].map((label) => ({ value: label, label }));

type GenreOption = {
  slug: string;
  label: string;
  query: string | null | undefined;
  href: string;
};

function genreOptions(mode: MediaMode): readonly GenreOption[] {
  if (mode === "anime") return ANIME_GENRES;
  return mode === "movie" ? MOVIE_GENRES : TV_GENRES;
}

function firstGenre(options: readonly GenreOption[]) {
  const first = options[0];
  if (!first) throw new Error("Media browse page requires at least one genre");
  return first;
}

function selectedMediaGenre(options: readonly GenreOption[], value: string | null) {
  return (
    options.find(
      (genre) => genre.slug === value || genre.label === value || genre.query === value
    ) ?? firstGenre(options)
  );
}

function FilterSelect({
  label,
  value,
  options,
  onValueChange,
  className = ""
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onValueChange: (value: string) => void;
  className?: string;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="pl-1 text-xs font-medium text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={(next) => next && onValueChange(next)}>
        <SelectTrigger
          aria-label={label}
          className="min-h-11 w-full rounded-lg border-border/70 bg-background/70 text-sm text-foreground"
        >
          <span className="truncate">{selected?.label ?? label}</span>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ResultGrid({
  items,
  onPlay
}: {
  items: ReturnType<typeof usePaginatedContent>["items"];
  onPlay: ReturnType<typeof createPlayHandler>;
}) {
  return (
    <div className={BROWSE_GRID_CLASS}>
      {items.map((item) => (
        <MovieCard key={item._id} content={item} onPlay={onPlay} layout="grid" showBookmarkAction />
      ))}
    </div>
  );
}

function Pagination({
  page,
  currentPage,
  totalPages,
  canGoBack,
  hasNextPage,
  onPrevious,
  onNext
}: {
  page: number;
  currentPage: number;
  totalPages?: number;
  canGoBack: boolean;
  hasNextPage: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <nav
      className="mt-12 flex items-center justify-center gap-3 border-t border-border/50 pt-6"
      aria-label="Catalog pages"
    >
      <Button
        variant="outline"
        size="icon"
        className="min-h-11 min-w-11 rounded-lg"
        onClick={onPrevious}
        disabled={!canGoBack}
        aria-label="Previous page"
      >
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <p className="min-w-28 text-center text-sm text-muted-foreground" aria-live="polite">
        Page{" "}
        <span className="font-semibold tabular-nums text-foreground">{currentPage || page}</span>
        {totalPages ? ` of ${totalPages}` : ""}
      </p>
      <Button
        variant="outline"
        size="icon"
        className="min-h-11 min-w-11 rounded-lg"
        onClick={onNext}
        disabled={!hasNextPage}
        aria-label="Next page"
      >
        <ArrowRight className="h-4 w-4" />
      </Button>
    </nav>
  );
}

function StandardMediaBrowsePage({ mode }: { mode: Exclude<MediaMode, "anime"> }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings } = useAppSettings();
  const options = genreOptions(mode);
  const selectedGenre = selectedMediaGenre(options, searchParams.get("genre"));
  const sortOptions = mode === "movie" ? MOVIE_SORT_OPTIONS : TV_SORT_OPTIONS;
  const validSorts =
    mode === "movie"
      ? new Set<ContentSort>(MOVIE_SORT_OPTIONS.map(({ value }) => value))
      : new Set<ContentSort>(TV_SORT_OPTIONS.map(({ value }) => value));
  const defaultSort = mode === "movie" ? settings.defaultMovieSort : settings.defaultTVSort;
  const sort = parseSortParam(searchParams.get("sort"), validSorts, defaultSort);
  const page = parsePageParam(searchParams.get("page"));
  const contentType = mode === "movie" ? "movie" : "tv";
  const service = STREAMING_SERVICES.find(({ slug }) => slug === searchParams.get("service"));
  const pageSize = useFullRowPageSize();
  const paginated = usePaginatedContent(
    contentType,
    selectedGenre.query,
    sort,
    pageSize,
    page,
    service?.tmdbId
  );
  const handlePlay = createPlayHandler(navigate, contentType);
  const title = mode === "movie" ? "Films" : "Series";

  useSeoMeta({
    title,
    description: `Browse and stream ${title.toLowerCase()} on PeakStream.`,
    path: mode === "movie" ? "/movies" : "/tv-shows"
  });

  // The plain page opens with its hero and rows. Any choice in the catalog shows only the catalog.
  const showsFront = !["genre", "service", "sort", "page"].some((name) => searchParams.has(name));
  const catalogRef = useRef<HTMLDivElement>(null);
  const returnToCatalog = useRef(false);
  const updateCatalog = (updates: BrowseParamUpdates) => {
    returnToCatalog.current = true;
    updateBrowseParams(setSearchParams, updates);
  };
  useLayoutEffect(() => {
    if (!returnToCatalog.current) return;
    returnToCatalog.current = false;
    catalogRef.current?.scrollIntoView();
  }, [searchParams]);

  const selectGenre = (slug: string) => {
    const genre = options.find((option) => option.slug === slug);
    if (genre)
      updateCatalog({
        genre: genre.slug === "all" ? "All" : genre.label,
        page: 1
      });
  };

  const clearGenre = () => updateCatalog({ genre: "All", page: 1 });
  const sortLabel = sortOptions.find((option) => option.value === sort)?.label ?? "Popular";
  const selectedTitle = [
    service?.name ?? (selectedGenre.slug === "all" ? "All" : ""),
    selectedGenre.slug === "all" ? title.toLowerCase() : selectedGenre.label
  ]
    .filter(Boolean)
    .join(" ");
  const clearService = () => updateCatalog({ service: null, page: 1 });
  const serviceHref = ({ slug }: StreamingService) => {
    const params = new URLSearchParams(searchParams);
    params.delete("page");
    if (slug === service?.slug) params.delete("service");
    else params.set("service", slug);
    return `?${params}`;
  };

  return (
    <div className="app-canvas min-h-screen text-foreground">
      <Header />
      <main id="main-content">
        {showsFront ? <TypeFront key={mode} type={mode} title={title} onPlay={handlePlay} /> : null}
        <div ref={catalogRef} className="page-shell-wide page-stack">
          {showsFront ? null : (
            <PageHeader title={title} type={mode} count={paginated.totalCount} />
          )}

          <section className="mb-10">
            <ServiceRail
              eyebrow="Streaming on"
              selected={service}
              hrefFor={serviceHref}
              onSelect={() => {
                returnToCatalog.current = true;
              }}
            />
          </section>

          <div
            className="mb-7 grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4"
            aria-label="Catalog filters"
          >
            <FilterSelect
              label="Genre"
              value={selectedGenre.slug}
              options={options.map(({ slug, label }) => ({
                value: slug,
                label: label.replace("All Movies", "All genres").replace("All Shows", "All genres")
              }))}
              onValueChange={selectGenre}
            />
            <FilterSelect
              label="Sort by"
              value={sort}
              options={sortOptions}
              onValueChange={(value) => updateCatalog({ sort: value, page: 1 })}
            />
          </div>

          <SectionHeading
            title={selectedTitle}
            actions={
              <div className="flex items-center gap-3 text-[0.8125rem] font-semibold text-muted-foreground">
                <span>{sortLabel}</span>
                {selectedGenre.slug !== "all" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-foreground"
                    onClick={clearGenre}
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                    Clear genre
                  </Button>
                ) : null}
                {service ? (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-foreground"
                      onClick={clearService}
                    >
                      <X className="mr-1.5 h-3.5 w-3.5" />
                      Clear service
                    </Button>
                    <SegmentedControl
                      label={`${service.name} catalog`}
                      value={mode}
                      options={[
                        { value: "movie", label: "Films" },
                        { value: "tv", label: "Series" }
                      ]}
                      onChange={(next) =>
                        navigate(
                          `${next === "movie" ? "/movies" : "/tv-shows"}?service=${service.slug}`
                        )
                      }
                    />
                  </>
                ) : null}
              </div>
            }
          />

          {paginated.isLoading ? (
            <GridSkeleton className={BROWSE_GRID_CLASS} />
          ) : paginated.items.length > 0 ? (
            <ResultGrid items={paginated.items} onPlay={handlePlay} />
          ) : (
            <EmptyState
              title={`No ${title.toLowerCase()} found for ${selectedTitle}`}
              action={
                selectedGenre.slug !== "all" ? (
                  <Button variant="outline" className="rounded-lg" onClick={clearGenre}>
                    Show all {title.toLowerCase()}
                  </Button>
                ) : service ? (
                  <Button variant="outline" onClick={clearService}>
                    Show all services
                  </Button>
                ) : undefined
              }
            />
          )}

          {!paginated.isLoading && paginated.items.length > 0 ? (
            <Pagination
              page={page}
              currentPage={paginated.currentPage}
              totalPages={paginated.totalPages}
              canGoBack={paginated.canGoBack}
              hasNextPage={paginated.hasNextPage}
              onPrevious={() => updateCatalog({ page: page - 1 })}
              onNext={() => updateCatalog({ page: page + 1 })}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}

function parseAnimeMedia(value: string | null): AnimeMediaFilter {
  return value === "movie" || value === "tv" ? value : "all";
}

function parseAnimeSort(value: string | null): AnimeSort {
  return value === "newest" || value === "oldest" || value === "top-rated" ? value : "popular";
}

function parseAnimeBackend(value: string | null): "anilist" | "jikan" | "kitsu" | "miruro" {
  return value === "anilist" || value === "jikan" || value === "kitsu" || value === "miruro"
    ? value
    : "kitsu";
}

function isAnimeSort(value: string | null | undefined): value is AnimeSort {
  return value === "popular" || value === "newest" || value === "oldest" || value === "top-rated";
}

function AnimeMediaBrowsePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const backend = parseAnimeBackend(searchParams.get("backend"));
  const genres =
    backend === "jikan" || backend === "miruro"
      ? JIKAN_ANIME_GENRES
      : backend === "kitsu"
        ? KITSU_ANIME_GENRES
        : ANIME_GENRES;
  const selectedGenre = selectedMediaGenre(genres, searchParams.get("genre"));
  const media = parseAnimeMedia(searchParams.get("media"));
  const adult = searchParams.get("adult") === "1";
  const query = searchParams.get("q") ?? "";
  const status = searchParams.get("status") ?? "";
  const year = searchParams.get("year") ?? "";
  const tag = searchParams.get("tag") ?? "";
  const sort = parseAnimeSort(searchParams.get("sort"));
  const requestedPage = parsePageParam(searchParams.get("page"));
  const page =
    backend === "anilist" ? Math.min(requestedPage, ANILIST_MAX_BROWSE_PAGE) : requestedPage;
  const pageSize = backend === "kitsu" ? 40 : backend === "jikan" ? 25 : PAGE_SIZE;
  const paginated = usePaginatedContent(
    "tv",
    selectedGenre.slug === "all"
      ? undefined
      : backend === "miruro"
        ? selectedGenre.label
        : selectedGenre.slug,
    sort,
    pageSize,
    page,
    undefined,
    "anime",
    media,
    backend,
    adult,
    query,
    status,
    year,
    tag
  );
  const handlePlay = createPlayHandler(navigate);

  useSeoMeta({
    title: "Anime",
    description: "Browse anime movies and TV shows on PeakStream.",
    path: "/anime"
  });

  const updateFilters = (
    updates: Partial<{
      media: AnimeMediaFilter;
      sort: AnimeSort;
      backend: "anilist" | "jikan" | "kitsu" | "miruro";
      adult: boolean;
      query: string;
      status: string;
      year: string;
      tag: string;
      genre: string | null;
      page: number;
    }>
  ) => {
    const changesCatalogFilter =
      updates.genre !== undefined ||
      updates.media !== undefined ||
      updates.sort !== undefined ||
      updates.backend !== undefined ||
      updates.adult !== undefined ||
      updates.query !== undefined ||
      updates.status !== undefined ||
      updates.year !== undefined ||
      updates.tag !== undefined;
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (updates.media) next.set("media", updates.media);
      if (updates.sort) next.set("sort", updates.sort);
      if (updates.backend) next.set("backend", updates.backend);
      if (updates.query !== undefined) {
        if (updates.query.trim()) next.set("q", updates.query);
        else next.delete("q");
      }
      if (updates.status !== undefined) {
        if (updates.status) next.set("status", updates.status);
        else next.delete("status");
      }
      if (updates.year !== undefined) {
        if (updates.year) next.set("year", updates.year);
        else next.delete("year");
      }
      if (updates.tag !== undefined) {
        if (updates.tag) next.set("tag", updates.tag);
        else next.delete("tag");
      }
      if (updates.adult !== undefined) {
        if (updates.adult) next.set("adult", "1");
        else next.delete("adult");
      }
      if (updates.genre !== undefined) {
        if (updates.genre) next.set("genre", updates.genre);
        else next.delete("genre");
      }
      if (updates.page !== undefined) {
        if (updates.page <= 1) next.delete("page");
        else next.set("page", String(updates.page));
      }
      return next;
    });
  };

  const filterOptions = genres.map(({ slug, label }) => ({
    value: slug,
    label: label === "All Anime" ? "All genres" : label
  }));

  return (
    <div className="app-canvas min-h-screen text-foreground">
      <Header />
      <main id="main-content" className="page-shell-wide page-stack">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <PageHeader
              title={backend === "miruro" ? "Search" : "Anime"}
              count={backend === "miruro" ? undefined : paginated.totalCount}
            />
            {backend === "miruro" ? (
              <p className="-mt-5 text-sm text-muted-foreground">
                Simple when you want it, extremely specific when you need it.
              </p>
            ) : null}
          </div>
        </div>

        <div
          className="mb-6 grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
          aria-label="Anime filters"
        >
          <FilterSelect
            label="Genres"
            value={selectedGenre.slug}
            options={filterOptions}
            onValueChange={(value) =>
              updateFilters({ genre: value === "all" ? null : value, page: 1 })
            }
          />
          {backend === "miruro" ? (
            <FilterSelect
              label="Tags"
              value={tag || "all"}
              options={[{ value: "all", label: "All tags" }, ...MIRURO_ANIME_TAGS]}
              onValueChange={(value) =>
                updateFilters({ tag: value === "all" ? "" : value, page: 1 })
              }
            />
          ) : null}
          <FilterSelect
            label="Formats"
            value={media}
            options={[
              { value: "all", label: "All formats" },
              { value: "movie", label: "Films" },
              { value: "tv", label: "Series" }
            ]}
            onValueChange={(value) => updateFilters({ media: value as AnimeMediaFilter, page: 1 })}
          />
          <div>
            <FilterSelect
              label="Sort"
              value={sort}
              options={
                backend === "miruro"
                  ? [
                      { value: "popular", label: "Most Popular" },
                      { value: "top-rated", label: "Highest Rated" },
                      { value: "newest", label: "Newest" },
                      { value: "oldest", label: "Oldest" }
                    ]
                  : ANIME_SORT_OPTIONS
              }
              onValueChange={(value) => {
                if (isAnimeSort(value)) updateFilters({ sort: value, page: 1 });
              }}
            />
          </div>
          {backend === "miruro" ? (
            <>
              <FilterSelect
                label="Status"
                value={status || "all"}
                options={[
                  { value: "all", label: "Any status" },
                  { value: "RELEASING", label: "Airing" },
                  { value: "FINISHED", label: "Finished" },
                  { value: "NOT_YET_RELEASED", label: "Upcoming" },
                  { value: "CANCELLED", label: "Cancelled" }
                ]}
                onValueChange={(value) =>
                  updateFilters({ status: value === "all" ? "" : value, page: 1 })
                }
              />
              <FilterSelect
                label="Year"
                value={year || "all"}
                options={[
                  { value: "all", label: "Any year" },
                  ...Array.from({ length: 56 }, (_, index) => {
                    const value = String(new Date().getFullYear() - index);
                    return { value, label: value };
                  })
                ]}
                onValueChange={(value) =>
                  updateFilters({ year: value === "all" ? "" : value, page: 1 })
                }
              />
            </>
          ) : null}
        </div>

        <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-muted-foreground">Catalog</span>
            <div className="flex gap-2" role="group" aria-label="Anime catalog source">
              {(
                [
                  ["kitsu", "Kitsu"],
                  ["anilist", "AniList"],
                  ["jikan", "Jikan"]
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  variant={backend === value ? "default" : "outline"}
                  aria-pressed={backend === value}
                  className="min-h-9 rounded-lg px-3"
                  onClick={() => {
                    const nextGenres =
                      value === "jikan"
                        ? JIKAN_ANIME_GENRES
                        : value === "kitsu"
                          ? KITSU_ANIME_GENRES
                          : ANIME_GENRES;
                    updateFilters({
                      backend: value,
                      page: 1,
                      ...(nextGenres.some((genre) => genre.slug === selectedGenre.slug)
                        ? {}
                        : { genre: null })
                    });
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="pl-1 text-xs font-medium text-muted-foreground">Rating</p>
            <div className="flex gap-2" role="group" aria-label="Anime content rating">
              <Button
                variant={!adult ? "default" : "outline"}
                aria-pressed={!adult}
                className="min-h-9 rounded-lg px-3"
                onClick={() => updateFilters({ adult: false, page: 1 })}
              >
                General
              </Button>
              <Button
                variant={adult ? "destructive" : "outline"}
                aria-pressed={adult}
                className="min-h-9 rounded-lg px-3"
                onClick={() => updateFilters({ adult: true, page: 1 })}
              >
                18+
              </Button>
            </div>
          </div>
        </div>

        <SectionHeading
          title={
            <>
            {selectedGenre.slug === "all" ? "All anime" : selectedGenre.label}
            {media !== "all" ? ` · ${media === "movie" ? "Films" : "Series"}` : ""}
            </>
          }
          actions={
            <p className="text-[0.8125rem] font-semibold text-muted-foreground">
            {backend === "miruro" && sort === "popular"
              ? "Most Popular"
              : ANIME_SORT_OPTIONS.find((option) => option.value === sort)?.label}{" "}
            ·{" "}
            {backend === "miruro"
              ? "Miruro"
              : backend === "anilist"
                ? "AniList"
                : backend === "jikan"
                  ? "Jikan"
                  : "Kitsu"}
            {adult ? " · 18+" : ""}
            </p>
          }
        />

        {paginated.isLoading ? (
          <GridSkeleton className={BROWSE_GRID_CLASS} />
        ) : paginated.items.length > 0 ? (
          <ResultGrid items={paginated.items} onPlay={handlePlay} />
        ) : (
          <EmptyState
            title="No anime found with these filters"
            action={
              selectedGenre.slug !== "all" || adult || media !== "all" ? (
                <Button
                  variant="outline"
                  className="rounded-lg"
                  onClick={() =>
                    updateFilters({ genre: null, adult: false, media: "all", page: 1 })
                  }
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        )}

        {!paginated.isLoading && paginated.items.length > 0 ? (
          <Pagination
            page={page}
            currentPage={paginated.currentPage}
            totalPages={backend === "miruro" ? undefined : paginated.totalPages}
            canGoBack={paginated.canGoBack}
            hasNextPage={paginated.hasNextPage}
            onPrevious={() => updateFilters({ page: page - 1 })}
            onNext={() => updateFilters({ page: page + 1 })}
          />
        ) : null}
      </main>
    </div>
  );
}

export function MediaBrowsePage({ mode }: { mode: MediaMode }) {
  return mode === "anime" ? <AnimeMediaBrowsePage /> : <StandardMediaBrowsePage mode={mode} />;
}
