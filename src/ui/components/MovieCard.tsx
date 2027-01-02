import { Play, Plus, Check } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useIsInBookmark,
  useToggleBookmark,
  type BookmarkSnapshot
} from "@/features/library/useBookmark";
import { ContentModal } from "./ContentModal";
import { TitleCard, type TitleCardShape } from "./TitleCard";
import { TitleLogo, WideCardTitle } from "./TitleLogo";
import { useCardBackdrop } from "@/features/catalog/queries/useContent";
import { Badge, Button, toast } from "@fishy/ui";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import { buildWatchPath } from "@/shared/navigation/watchNavigation";
import { resolveCatalogTmdbId } from "@/features/catalog/resolveCatalogTmdbId";
import { makeContentId, type ContentId, type ContentType } from "@content/contentMetadata";

interface WatchHistoryFields {
  progress?: number;
  minutesLeft?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  completed?: boolean;
  source?: string;
  dub?: boolean;
}

type CardLikeContent = {
  _id: ContentId;
  title: string;
  type: ContentType;
  year?: number;
  posterUrl: string;
  backdropUrl?: string;
  tmdbId?: string;
  imdbId?: string;
  anilistId?: string;
  voteAverage?: number;
  genre?: string[];
  new?: boolean;
  note?: string;
} & WatchHistoryFields;

interface MovieCardProps {
  content: CardLikeContent;
  onPlay?: PlayHandler;
  layout?: "rail" | "grid";
  shape?: TitleCardShape;
  suppressHoverEffects?: boolean;
  showMobileActions?: boolean;
  showBookmarkAction?: boolean;
}

export function MovieCard({
  content,
  onPlay,
  layout = "rail",
  shape = "poster",
  suppressHoverEffects = false,
  showMobileActions = true,
  showBookmarkAction = true
}: MovieCardProps) {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const [resolvedTmdbId, setResolvedTmdbId] = useState<string>();
  const tmdbResolutionRef = useRef<
    | {
        key: string;
        promise: Promise<string | undefined>;
      }
    | undefined
  >(undefined);
  const { backdropUrl, isLoading: backdropLoading } = useCardBackdrop(
    content,
    shape !== "poster"
  );

  const tmdbId = content.tmdbId && /^\d+$/.test(content.tmdbId) ? content.tmdbId : undefined;
  const bookmarkContentId = tmdbId ? makeContentId(content.type, tmdbId) : undefined;
  const isInBookmark = useIsInBookmark(bookmarkContentId);
  const toggleBookmark = useToggleBookmark();
  const ensureTmdbId = async (type = content.type, searchExisting = false) => {
    if (tmdbId && !searchExisting) return tmdbId;
    if (resolvedTmdbId) return resolvedTmdbId;
    const key = `${type}:${content.title}:${content.year ?? ""}`;
    if (tmdbResolutionRef.current?.key !== key) {
      tmdbResolutionRef.current = {
        key,
        promise: resolveCatalogTmdbId(content.title, type, content.year)
      };
    }
    const result = await tmdbResolutionRef.current.promise;
    if (result && result !== tmdbId) setResolvedTmdbId(result);
    return result ?? tmdbId;
  };
  const playContent = async (
    season?: number,
    episode?: number,
    provider?: string,
    dub?: boolean,
    type = content.type
  ) => {
    if (tmdbId) {
      navigate(buildWatchPath({ tmdbId, type, season, episode, provider, dub }));
      return;
    }
    if (!content.anilistId) return;
    const fallbackPath = () =>
      buildWatchPath({
        anilistId: content.anilistId,
        title: content.title,
        posterUrl: content.posterUrl,
        year: content.year,
        type,
        season,
        episode,
        provider,
        dub
      });
    try {
      const resolvedId = await ensureTmdbId(type);
      if (resolvedId) {
        navigate(buildWatchPath({ tmdbId: resolvedId, type, season, episode, provider, dub }));
        return;
      }
    } catch {
      // Keep Miruro playback available if metadata resolution is unavailable.
    }
    navigate(fallbackPath());
  };
  const handleModalChange = (open: boolean) => {
    setShowModal(open);
    if (open && !resolvedTmdbId) {
      void ensureTmdbId(content.type, true).catch(() => undefined);
    }

    const url = new URL(window.location.href);
    if (open && (content.tmdbId || content.imdbId)) {
      url.searchParams.set("modal", content.tmdbId ?? content.imdbId!);
      url.searchParams.set("type", content.type);
    } else {
      url.searchParams.delete("modal");
      url.searchParams.delete("type");
    }
    window.history.replaceState(window.history.state, "", url);
  };
  const modalContent = resolvedTmdbId
    ? {
        ...content,
        _id: makeContentId(content.type, resolvedTmdbId),
        tmdbId: resolvedTmdbId
      }
    : content;

  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!bookmarkContentId || !tmdbId) return;
    try {
      const snapshot: BookmarkSnapshot = {
        title: content.title,
        type: content.type,
        posterUrl: content.posterUrl,
        tmdbId,
        genre: content.genre,
        year: content.year,
        voteAverage: content.voteAverage,
        isAnime: content.genre?.some((genre) => genre.toLowerCase() === "animation")
      };
      await toggleBookmark(bookmarkContentId, snapshot);
      toast.success(isInBookmark ? "Removed from Watchlist" : "Added to Watchlist");
    } catch {
      toast.error("Failed to update Watchlist");
    }
  };

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const contentId = content.tmdbId ?? content.imdbId;
    if (content.anilistId) {
      void playContent(
        content.type === "tv" ? (content.seasonNumber ?? 1) : undefined,
        content.type === "tv" ? (content.episodeNumber ?? 1) : undefined,
        content.source,
        content.dub
      );
      return;
    }
    if (contentId) {
      onPlay?.(
        contentId,
        content.type === "tv" ? (content.seasonNumber ?? 1) : undefined,
        content.type === "tv" ? (content.episodeNumber ?? 1) : undefined,
        content.source,
        content.dub,
        content.type
      );
    }
  };

  const widthClass =
    layout === "grid"
      ? "w-full min-w-0"
      : shape === "wide"
        ? "w-[84vw] sm:w-[46%] lg:w-[31%]"
        : shape === "landscape"
          ? "w-[72vw] max-w-95 sm:w-80 xl:w-95"
          : "w-[42vw] min-w-37 max-w-57 sm:w-46 lg:w-57";

  return (
    <>
      <div
        data-fishy-content-card
        className={`group/card focus-ring relative isolate rounded-xl ${layout === "rail" ? "shrink-0 snap-start" : ""} ${widthClass} cursor-pointer select-none`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleModalChange(true);
        }}
        tabIndex={0}
        role="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="Enter Space"
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleModalChange(true);
          }
        }}
        aria-label={content.year ? `${content.title} (${content.year})` : content.title}
      >
        <TitleCard
          title={content.title}
          type={content.type}
          shape={shape}
          imageUrl={
            shape === "poster"
              ? content.posterUrl
              : shape === "wide"
                ? (backdropUrl?.replace("/w780/", "/w1280/") ?? content.posterUrl)
                : (backdropUrl ?? content.posterUrl)
          }
          imageLoading={backdropLoading}
          year={content.year}
          score={content.voteAverage}
          progress={content.progress}
          minutesLeft={content.minutesLeft}
          seasonNumber={content.seasonNumber}
          episodeNumber={content.episodeNumber}
          note={content.note}
          logo={
            shape === "wide" ? (
              <WideCardTitle
                tmdbId={tmdbId}
                type={content.type}
                title={content.title}
                year={content.year}
                note={content.note}
              />
            ) : shape === "landscape" && backdropUrl && tmdbId ? (
              <TitleLogo tmdbId={tmdbId} type={content.type} hasActions />
            ) : null
          }
          badge={content.new ? <Badge className="h-6 text-[0.6875rem] font-bold">NEW</Badge> : null}
          actions={
            <div
              className={`absolute bottom-0 flex items-center gap-2 transition-opacity duration-200 ${
                shape === "wide"
                  ? "right-0 p-4 sm:p-5"
                  : "inset-x-0 bg-linear-to-t from-black/75 to-transparent p-3 pt-12"
              } ${
                showMobileActions ? "" : "max-md:hidden"
              } ${
                suppressHoverEffects
                  ? "md:hidden"
                  : "md:opacity-0 md:group-hover/card:opacity-100 md:group-focus-within/card:opacity-100"
              }`}
            >
              <Button
                size="icon"
                className="play-control max-md:size-11"
                onClick={handlePlay}
                aria-label={`Play ${content.title}`}
              >
                <Play className="ml-0.5 fill-current" />
              </Button>
              {showBookmarkAction && bookmarkContentId && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="round-control max-md:size-11"
                  onClick={handleBookmark}
                  aria-label={isInBookmark ? "Remove from Watchlist" : "Add to Watchlist"}
                >
                  {isInBookmark ? <Check /> : <Plus />}
                </Button>
              )}
            </div>
          }
        />
      </div>

      <ContentModal
        key={`${modalContent.type}:${modalContent.tmdbId ?? modalContent._id}`}
        content={modalContent}
        isOpen={showModal}
        onClose={() => handleModalChange(false)}
        onPlay={(id, season, episode, provider, dub, type) => {
          if (content.anilistId) {
            void playContent(season, episode, provider, dub, type ?? content.type);
            return;
          }
          onPlay?.(id, season, episode, provider, dub, type);
        }}
      />
    </>
  );
}
