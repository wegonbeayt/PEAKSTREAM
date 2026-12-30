import { useState, useEffect } from "react";
import {
  Play,
  Info,
  Plus,
  Check,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Video
} from "lucide-react";
import { Button } from "@fishy/ui";
import { BackdropMedia } from "./BackdropMedia";
import { CONTENT_OPEN_EVENT, ContentModal } from "./ContentModal";
import { TitleChips } from "./UXPrimitives";
import { MoviePopularityDashboard } from "./MoviePopularityDashboard";
import {
  useIsInBookmark,
  useToggleBookmark,
  type BookmarkSnapshot
} from "@/features/library/useBookmark";
import { toast } from "@fishy/ui";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import { makeContentId, type ContentFeatured } from "@content/contentMetadata";

const SLIDE_MS = 8000;
const TRAILER_SLIDE_MS = 30000;

interface HeroProps {
  contents: ContentFeatured[];
  onPlay?: PlayHandler;
  autoPlayTrailer?: boolean;
}

export function Hero({ contents, onPlay, autoPlayTrailer = false }: HeroProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [muted, setMuted] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [openTitles, setOpenTitles] = useState(0);
  const silent = muted || soundBlocked;
  const [showTrailer, setShowTrailer] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const activeContent = contents[currentIndex] || null;
  const hasTrailer = !!activeContent?.trailerKeys?.length;

  const tmdbId =
    activeContent?.tmdbId && /^\d+$/.test(activeContent.tmdbId) ? activeContent.tmdbId : undefined;
  const bookmarkContentId =
    tmdbId && activeContent ? makeContentId(activeContent.type, tmdbId) : undefined;
  const isInBookmark = useIsInBookmark(bookmarkContentId);
  const toggleBookmark = useToggleBookmark();

  useEffect(() => {
    setLoaded(false);
    setShowTrailer(autoPlayTrailer && hasTrailer);
    const timer = setTimeout(() => setLoaded(true), 1200);
    return () => clearTimeout(timer);
  }, [currentIndex, autoPlayTrailer, hasTrailer]);

  useEffect(() => {
    const track = (event: Event) =>
      setOpenTitles((count) => count + ((event as CustomEvent<boolean>).detail ? 1 : -1));
    window.addEventListener(CONTENT_OPEN_EVENT, track);
    return () => window.removeEventListener(CONTENT_OPEN_EVENT, track);
  }, []);

  useEffect(() => {
    if (contents.length < 2 || showModal) return;
    const timer = setTimeout(
      () => setCurrentIndex((prev) => (prev + 1) % contents.length),
      showTrailer ? TRAILER_SLIDE_MS : SLIDE_MS
    );
    return () => clearTimeout(timer);
  }, [contents.length, currentIndex, showTrailer, showModal]);

  if (!activeContent) return null;

  const handleBookmark = async () => {
    if (!bookmarkContentId || !tmdbId) return;
    try {
      const snapshot: BookmarkSnapshot = {
        title: activeContent.title,
        type: activeContent.type,
        posterUrl: activeContent.posterUrl,
        tmdbId,
        genre: activeContent.genre,
        year: activeContent.year,
        voteAverage: activeContent.voteAverage,
        isAnime: activeContent.genre?.some((genre) => genre.toLowerCase() === "animation")
      };
      await toggleBookmark(bookmarkContentId, snapshot);
      toast.success(isInBookmark ? "Removed from Watchlist" : "Added to Watchlist");
    } catch {
      toast.error("Something went wrong");
    }
  };

  const handlePlay = () =>
    activeContent.tmdbId &&
    onPlay?.(
      activeContent.tmdbId,
      activeContent.type === "tv" ? 1 : undefined,
      activeContent.type === "tv" ? 1 : undefined,
      undefined,
      undefined,
      activeContent.type
    );

  const handleTrailerPlay = () => {
    if (hasTrailer) {
      setShowTrailer(true);
    }
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + contents.length) % contents.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % contents.length);
  };

  const mediaClass = `absolute inset-0 transition-opacity duration-1000 ease-out ${loaded ? "opacity-100" : "opacity-0"}`;

  return (
    <section
      data-fishy-scene="feature"
      className="group/hero relative h-[calc(100svh-9rem)] min-h-130 w-full overflow-hidden bg-background md:h-svh md:max-h-270"
    >
      <div className={mediaClass}>
        <BackdropMedia
          imageUrl={activeContent.backdropUrl}
          trailerKeys={activeContent.trailerKeys}
          playing={showTrailer && !showModal}
          muted={muted || openTitles > 0}
          onSoundBlockedChange={setSoundBlocked}
          onImageSettled={() => setLoaded(true)}
        />
      </div>

      <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-background/95 via-background/50 via-45% to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/25 via-40% to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-background/80 to-transparent" />

      {hasTrailer ? (
        <Button
          variant="ghost"
          size="icon"
          className="round-control absolute top-4 right-4 z-20 max-md:size-11 md:top-23 md:right-8 lg:right-11"
          onClick={showTrailer ? () => setMuted(!silent) : handleTrailerPlay}
          aria-label={!showTrailer ? "Play trailer" : silent ? "Unmute trailer" : "Mute trailer"}
        >
          {!showTrailer ? <Video /> : silent ? <VolumeX /> : <Volume2 />}
        </Button>
      ) : null}

      <div
        className={`page-shell-wide absolute inset-x-0 bottom-0 pb-8 transition-all duration-700 md:pb-17 ${
          loaded ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        <div className="grid items-end gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(25rem,0.8fr)] xl:gap-10">
          <div className="max-w-145">
            <p className="eyebrow mb-4 flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-foreground" aria-hidden="true" />
              Tonight’s feature
            </p>
            {activeContent.logoUrl ? (
              <h1>
                <img
                  key={activeContent.logoUrl}
                  src={activeContent.logoUrl}
                  alt={activeContent.title}
                  className="max-h-24 max-w-[min(26.5rem,75vw)] object-contain object-left sm:max-h-40"
                />
              </h1>
            ) : (
              <h1 className="title-display">{activeContent.title}</h1>
            )}

            <div className="mt-5">
              <TitleChips
                score={activeContent.voteAverage}
                year={activeContent.year}
                items={[
                  activeContent.rating,
                  activeContent.duration,
                  activeContent.seasons
                    ? `${activeContent.seasons} Season${activeContent.seasons > 1 ? "s" : ""}`
                    : undefined,
                  ...(activeContent.genre ?? []).slice(0, 2)
                ].filter((item): item is string => !!item)}
              />
            </div>

            <p className="mt-5 line-clamp-2 text-[0.9375rem] leading-6 text-foreground/80">
              {activeContent.description}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                className="play-control h-12.5 gap-2.5 px-6 sm:px-8 text-base font-semibold hover:bg-primary/90"
                onClick={handlePlay}
              >
                <Play className="size-4.5 fill-current" />
                Play now
              </Button>
              <Button
                variant="ghost"
                className="round-control h-12.5 gap-2.5 px-5 sm:px-7 text-base font-semibold"
                onClick={() => setShowModal(true)}
              >
                <Info className="size-4.5" />
                Details
              </Button>
              {bookmarkContentId && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="round-control size-12.5"
                  onClick={handleBookmark}
                  aria-label={isInBookmark ? "Remove from Watchlist" : "Add to Watchlist"}
                >
                  {isInBookmark ? <Check className="size-5" /> : <Plus className="size-5" />}
                </Button>
              )}
            </div>

            {contents.length > 1 && (
              <div className="mt-6 flex items-center gap-1.5">
                {contents.map((item, index) => (
                  <Button
                    key={item._id}
                    type="button"
                    variant="ghost"
                    onClick={() => setCurrentIndex(index)}
                    className={`h-8 min-w-0 p-0 transition-all duration-300 hover:bg-transparent dark:hover:bg-transparent ${currentIndex === index ? "w-9" : "w-4"}`}
                    aria-label={`Go to slide ${index + 1}`}
                    aria-current={currentIndex === index}
                  >
                    <span
                      className={`h-[3px] w-full rounded-full ${currentIndex === index ? "bg-primary" : "bg-foreground/25"}`}
                    />
                  </Button>
                ))}
                <p className="ml-2.5 text-[0.8125rem] font-semibold tabular-nums">
                  {String(currentIndex + 1).padStart(2, "0")}
                  <span className="text-muted-foreground">
                    {" "}
                    / {String(contents.length).padStart(2, "0")}
                  </span>
                </p>
                <div className="-my-1 ml-4 hidden gap-2 opacity-0 transition-opacity group-focus-within/hero:opacity-100 group-hover/hero:opacity-100 md:flex">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handlePrev}
                    className="round-control"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleNext}
                    className="round-control"
                    aria-label="Next slide"
                  >
                    <ChevronRight />
                  </Button>
                </div>
              </div>
            )}
          </div>
          <MoviePopularityDashboard />
        </div>
      </div>

      <ContentModal
        content={activeContent}
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onPlay={onPlay || (() => {})}
      />
    </section>
  );
}
