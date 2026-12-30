import { useState } from "react";
import { useUser } from "@clerk/react";
import { useLocation, useNavigate } from "react-router-dom";
import { Header } from "@/ui/components/Header";
import { Hero } from "@/ui/components/Hero";
import { ContentRow } from "@/ui/components/ContentRow";
import { ContinueWatchingRow } from "@/ui/components/ContinueWatchingRow";
import { RailSkeleton, SegmentedControl } from "@/ui/components/UXPrimitives";
import {
  useHomepageContent,
  usePaginatedContent,
  useRecommendations
} from "@/features/catalog/queries/useContent";
import { ServiceRail } from "@/ui/components/ServiceRail";
import { popularTitles } from "@/features/catalog/popularTitles";
import { useTrendingTopTen } from "@/features/catalog/queries/useTrendingTopTen";
import { useMostWatched } from "@/features/catalog/queries/useMostWatched";
import type { ContentType } from "@content/contentMetadata";
import { useContinueWatching } from "@/features/library/useWatchHistory";
import { useAppSettings } from "@/features/settings/useAppSettings";
import { createPlayHandler, type PlayHandler } from "@/shared/navigation/watchNavigation";
import { Film, Loader2 } from "lucide-react";
import { Toaster } from "@fishy/ui";
import { DiscoverContentMode } from "@/pages/DiscoverPage";
import { useSeoMeta } from "@/shared/seo/useSeoMeta";
import { UrlContentModal } from "@/ui/components/ContentModal";

export function App() {
  const { isLoaded, isSignedIn } = useUser();
  const navigate = useNavigate();
  const { settings } = useAppSettings();

  useSeoMeta({
    description:
      "PeakStream is your personal streaming hub. Watch the latest movies and TV shows online, on any device, everywhere.",
    path: "/home"
  });

  const handlePlay = createPlayHandler(navigate);

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <Toaster position="top-right" richColors />
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="relative flex h-12 w-12 items-center justify-center">
            <div className="absolute inset-0 rounded-xl bg-primary/20 animate-pulse" />
            <div className="absolute inset-0 rounded-xl border-2 border-primary/40 animate-pulse" />
            <Loader2 className="h-5 w-5 animate-spin text-primary relative z-10" />
          </div>
          <span className="text-xs font-medium tracking-wide text-muted-foreground">
            Loading PeakStream…
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      <HomepageContent handlePlay={handlePlay} isSignedIn={isSignedIn} settings={settings} />
      <UrlContentModal onPlay={handlePlay} />
    </>
  );
}

const CATEGORY_TITLES: Record<string, string> = {
  movies: "Popular films",
  tvshows: "Popular series",
  new: "New releases"
};

function AnimeRow({ onPlay }: { onPlay: PlayHandler }) {
  const [media, setMedia] = useState<ContentType>("tv");
  const { items, isLoading } = usePaginatedContent(
    "tv",
    undefined,
    "popular",
    20,
    1,
    undefined,
    "anime",
    media
  );
  if (items.length === 0 && !isLoading && media === "tv") return null;
  return (
    <ContentRow
      title="Anime"
      content={items}
      onPlay={onPlay}
      viewAllHref="/anime"
      filter={
        <SegmentedControl
          label="Filter anime"
          value={media}
          options={[
            { value: "movie", label: "Films" },
            { value: "tv", label: "Series" }
          ]}
          onChange={setMedia}
        />
      }
    />
  );
}

function HomepageContent({
  handlePlay,
  isSignedIn,
  settings
}: {
  handlePlay: PlayHandler;
  isSignedIn: boolean | undefined;
  settings: ReturnType<typeof useAppSettings>["settings"];
}) {
  const location = useLocation();
  const homepage = useHomepageContent();
  const categories = homepage?.categories ?? [];
  const featuredContent = homepage?.featured;
  const continueWatching = useContinueWatching(settings.showContinueWatchingRow, 20) ?? [];
  const { recommendations } = useRecommendations(20, "all", 0, !!isSignedIn);
  const trendingTopTen = useTrendingTopTen();
  const mostWatched = useMostWatched();
  const isDiscoverMode = location.pathname === "/discover";

  if (homepage === undefined) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Toaster position="top-right" richColors />
        <Header />
        <main id="main-content">
          <div className="h-[calc(100svh-9rem)] min-h-130 md:h-svh md:max-h-270" aria-hidden="true" />
          <div className="relative z-10 pb-10">
            <RailSkeleton />
            <RailSkeleton />
          </div>
        </main>
      </div>
    );
  }

  const hasContent = featuredContent || categories.some((c) => c.content.length > 0);
  if (!hasContent) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Toaster position="top-right" richColors />
        <Header />
        <main
          id="main-content"
          className="flex min-h-[calc(100vh-5rem)] items-center justify-center px-6 pt-24"
        >
          <div className="max-w-md text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-card shadow-md">
              <Film className="h-6 w-6 text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-semibold text-foreground">
                Catalog unavailable
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">Check TMDB settings.</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div data-fishy-page="home" className="app-canvas min-h-screen text-foreground">
      <Toaster position="top-right" richColors />
      <Header />

      <main id="main-content">
        {featuredContent && featuredContent.length > 0 && (
          <Hero
            contents={featuredContent}
            onPlay={handlePlay}
            autoPlayTrailer={settings.autoPlayTrailers}
          />
        )}
        {isDiscoverMode ? (
          <div className="relative z-10 pb-18 pt-6">
            <DiscoverContentMode onPlay={handlePlay} />
          </div>
        ) : (
          <div className="relative z-10 pb-18">
            <ContinueWatchingRow
              content={continueWatching}
              onPlay={handlePlay}
              viewAllHref={isSignedIn ? "/history" : undefined}
            />

            <ContentRow
              title="The Peak 10 · Trending this week"
              content={trendingTopTen.items.length > 0 ? trendingTopTen.items : popularTitles(categories)}
              onPlay={handlePlay}
              ranked
            />

            <ContentRow
              title="Most Watched"
              content={mostWatched.items}
              onPlay={handlePlay}
            />

            <section className="page-shell-wide py-6 sm:py-9">
              <ServiceRail
                hrefFor={(service) => `/movies?service=${service.slug}`}
                onSelect={() => window.scrollTo({ top: 0, behavior: "instant" })}
              />
            </section>

            {recommendations.length > 0 && (
              <ContentRow
                title="Picked for your queue"
                content={recommendations}
                onPlay={handlePlay}
                viewAllHref="/recommendations"
              />
            )}

            <AnimeRow onPlay={handlePlay} />

            {categories.map((cat) => (
              <ContentRow
                key={cat.id}
                title={CATEGORY_TITLES[cat.id] ?? cat.title}
                content={cat.content}
                onPlay={handlePlay}
                viewAllHref={
                  cat.id === "movies" ? "/movies" : cat.id === "tvshows" ? "/tv-shows" : undefined
                }
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
