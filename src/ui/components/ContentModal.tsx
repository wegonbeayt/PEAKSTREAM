import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Calendar,
  Check,
  Download,
  ExternalLink,
  Globe,
  Heart,
  LayoutGrid,
  List,
  Loader2,
  Play,
  Search,
  Share,
  Sparkles,
  Tv,
  User,
  Video,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@fishy/ui";
import { BackdropMedia } from "./BackdropMedia";
import { RatingBadges } from "./RatingBadges";
import { TitleCard } from "./TitleCard";
import { TitleLogo } from "./TitleLogo";
import { ScoreLabel, SectionHeading, SegmentedControl, TitleChips } from "./UXPrimitives";
import {
  useIsInBookmark,
  useToggleBookmark,
  type BookmarkSnapshot
} from "@/features/library/useBookmark";
import { isCatalogId, makeContentId } from "@content/contentMetadata";
import { readTitleRating, writeTitleRating } from "@/shared/storage/ratingsStorage";
import { toast } from "@fishy/ui";
import {
  useContentCredits,
  useContentVideos,
  useRelatedContent,
  useContentDetail,
  useExternalRatings,
  useSeasonEpisodes,
  useSeriesEpisodeRatings
} from "@/features/catalog/queries/useContent";
import type { TMDBItem } from "@/features/catalog/queries/useContent";
import { getCanonicalSeasonCount } from "@fishy/providers/ordering";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import type { ContentDetail, ContentId, ContentType } from "@content/contentMetadata";
import { fetchDownloads, type DownloadItem } from "@/shared/downloads";
import { useAppSettings } from "@/features/settings/useAppSettings";
import { contentDetailFromTmdb } from "@/features/catalog/model/contentDetails";
import {
  getAniListWatchOrder,
  resolveAniListId,
  type AniListWatchOrderItem
} from "@fishy/providers/anime/anilist";
import {
  getCachedAnimeWatchOrder,
  setCachedAnimeWatchOrder
} from "@/shared/storage/animeWatchOrderStorage";

interface WatchHistoryFields {
  progress?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  completed?: boolean;
}

type LeanModalContent = {
  _id: ContentId;
  title: string;
  type: ContentType;
  year?: number;
  posterUrl: string;
  tmdbId?: string;
  imdbId?: string;
  voteAverage?: number;
  genre?: string[];
  new?: boolean;
} & WatchHistoryFields;

type ModalContent = (ContentDetail | LeanModalContent) & WatchHistoryFields;

type ExtrasTab = "videos" | "watchOrder" | "ratings" | "downloads" | "misc";

interface ContentModalProps {
  content: ModalContent | null;
  isOpen: boolean;
  onClose: () => void;
  onPlay: PlayHandler;
  episodeSelectionMode?: boolean;
  onDownloadEpisodes?: (season: number, episodes: number[]) => void;
}

function hasFullContent(
  content: ModalContent | null
): content is ContentDetail & WatchHistoryFields {
  return !!content && "description" in content && "backdropUrl" in content;
}

function getSeasonCount(content: ModalContent | null): number | undefined {
  const candidate = content as Partial<ContentDetail> | null;
  return typeof candidate?.seasons === "number" ? candidate.seasons : undefined;
}

function getImdbId(content: ModalContent | null): string | undefined {
  if (!content || !("imdbId" in content)) return undefined;
  return typeof content.imdbId === "string" ? content.imdbId : undefined;
}

function formatReleaseDate(value?: string): string {
  if (!value) return "Unknown";

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(date);
}

type EpisodeView = "list" | "grid";

function EpisodeCard({
  ep,
  view,
  selected,
  onClick,
  onVisible,
  showRating,
  selectionMode = false
}: {
  ep: {
    episodeNumber: number;
    name: string;
    overview?: string;
    stillUrl?: string;
    runtime?: number;
    voteAverage?: number;
    fillerStatus: "filler" | "not_filler" | "unknown";
    displayEpisodeNumber?: number;
  };
  view: EpisodeView;
  selected: boolean;
  onClick: () => void;
  onVisible?: (episodeNumber: number) => void;
  showRating: boolean;
  selectionMode?: boolean;
}) {
  const episodeRef = useRef<HTMLDivElement>(null);
  const isList = view === "list";

  useEffect(() => {
    if (!onVisible || !episodeRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onVisible(ep.episodeNumber);
      },
      { rootMargin: "240px 0px" }
    );
    observer.observe(episodeRef.current);
    return () => observer.disconnect();
  }, [ep.episodeNumber, onVisible]);

  return (
    <div ref={episodeRef} className="min-w-0">
      <Button
        variant="ghost"
        data-episode-number={ep.episodeNumber}
        aria-pressed={selectionMode ? selected : undefined}
        aria-current={!selectionMode && selected ? "true" : undefined}
        className={`group h-full w-full items-start justify-start gap-3 border bg-foreground/3 p-2.5 text-left whitespace-normal hover:bg-foreground/7 sm:gap-4 sm:p-3 dark:hover:bg-foreground/7 ${
          isList ? "" : "flex-col"
        } ${selected ? "border-foreground/40" : "border-foreground/10"}`}
        onClick={onClick}
      >
        <span
          className={`relative block aspect-video shrink-0 overflow-hidden rounded-lg bg-foreground/6 ${isList ? "w-32 sm:w-52" : "w-full"}`}
        >
          {ep.stillUrl ? (
            <img src={ep.stillUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : null}
          <span
            className={`absolute inset-0 grid place-items-center bg-black/35 transition-opacity ${
              selectionMode && selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
            aria-hidden="true"
          >
            <span className="play-control grid h-10 w-10 place-items-center rounded-full">
              {selectionMode ? <Check /> : <Play className="ml-0.5 fill-current" />}
            </span>
          </span>
        </span>
        <span className="w-full min-w-0 flex-1 sm:pt-1.5">
          <span className="flex items-start gap-3">
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-semibold sm:text-base">
              <span className="mr-2 text-muted-foreground">
                {ep.displayEpisodeNumber ?? ep.episodeNumber}.
              </span>
              {ep.name}
              {ep.fillerStatus === "filler" && (
                <Badge
                  variant="outline"
                  className="ml-2 h-5.5 border-warning/40 bg-warning/10 px-2 align-middle text-[0.6875rem] text-warning"
                >
                  Filler
                </Badge>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-3 pt-0.5 text-xs text-muted-foreground">
              {showRating && ep.voteAverage !== undefined && ep.voteAverage > 0 && (
                <ScoreLabel score={ep.voteAverage} />
              )}
              {ep.runtime ? <span>{ep.runtime}m</span> : null}
            </span>
          </span>
          {ep.overview && (
            <span className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-relaxed font-normal text-muted-foreground sm:line-clamp-3 sm:text-sm">
              {ep.overview}
            </span>
          )}
        </span>
      </Button>
    </div>
  );
}

function getRatingColor(rating: number) {
  if (rating >= 9) return "bg-emerald-500 text-emerald-950";
  if (rating >= 8) return "bg-green-500 text-green-950";
  if (rating >= 7) return "bg-yellow-300 text-yellow-950";
  if (rating >= 6) return "bg-amber-400 text-amber-950";
  if (rating >= 5) return "bg-red-400 text-red-950";
  return "bg-purple-400 text-purple-950";
}

function EpisodeRatingsGrid({
  seasons
}: {
  seasons: Array<{
    seasonNumber: number;
    episodes: Array<{ episodeNumber: number; name: string; voteAverage: number }>;
  }>;
}) {
  const ratedEpisodes = seasons.flatMap((season) =>
    season.episodes.filter((episode) => episode.voteAverage > 0)
  );
  if (ratedEpisodes.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Episode ratings are not available for this series.
      </p>
    );
  }

  const episodeCount = Math.max(...seasons.map((season) => season.episodes.length));

  return (
    <section aria-labelledby="episode-ratings-heading">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 id="episode-ratings-heading" className="text-sm font-semibold text-foreground">
          Episode ratings
        </h3>
      </div>
      <div className="mb-5 flex flex-wrap gap-x-3 gap-y-2 text-[11px] text-muted-foreground">
        {[
          ["Awesome", "bg-emerald-500"],
          ["Great", "bg-green-500"],
          ["Good", "bg-yellow-300"],
          ["Regular", "bg-amber-400"],
          ["Bad", "bg-red-400"],
          ["Garbage", "bg-purple-400"]
        ].map(([label, color]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${color}`} aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto">
        <div
          className="grid w-fit min-w-44 gap-x-1.5 gap-y-1.5"
          style={{ gridTemplateColumns: `2.5rem repeat(${seasons.length}, 3.5rem)` }}
        >
          <span />
          {seasons.map((season) => (
            <span
              key={season.seasonNumber}
              className="pb-1 text-center text-xs font-semibold text-muted-foreground"
            >
              S{season.seasonNumber}
            </span>
          ))}
          {Array.from({ length: episodeCount }, (_, index) => index + 1).map((episodeNumber) => (
            <div className="contents" key={episodeNumber}>
              <span className="self-center text-xs font-medium text-muted-foreground">
                E{episodeNumber}
              </span>
              {seasons.map((season) => {
                const episode = season.episodes.find(
                  (item) => item.episodeNumber === episodeNumber
                );
                if (!episode) return <span key={season.seasonNumber} />;
                return episode.voteAverage > 0 ? (
                  <div
                    key={season.seasonNumber}
                    className={`flex h-9 w-12 items-center justify-center rounded-md text-base font-bold tabular-nums ${getRatingColor(
                      episode.voteAverage
                    )}`}
                    title={`${episode.name}: ${episode.voteAverage.toFixed(1)} / 10`}
                    aria-label={`${episode.name}: ${episode.voteAverage.toFixed(1)} out of 10`}
                  >
                    {episode.voteAverage.toFixed(1)}
                  </div>
                ) : (
                  <div
                    key={season.seasonNumber}
                    className="flex h-9 w-12 items-center justify-center rounded-md bg-muted text-base font-bold text-muted-foreground"
                    title={`${episode.name}: rating unavailable`}
                    aria-label={`${episode.name}: rating unavailable`}
                  >
                    ?
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-5 flex items-end gap-4">
        <span className="pb-1 text-xs font-semibold text-muted-foreground">AVG.</span>
        {seasons.map((season) => {
          const ratings = season.episodes.filter((episode) => episode.voteAverage > 0);
          const seasonAverage =
            ratings.reduce((total, episode) => total + episode.voteAverage, 0) / ratings.length;
          return (
            <span
              key={season.seasonNumber}
              className="border-b-2 border-yellow-300 pb-1 text-xl font-bold tabular-nums text-foreground"
            >
              {Number.isFinite(seasonAverage) ? seasonAverage.toFixed(1) : "—"}
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Ratings sourced from TMDB.</p>
    </section>
  );
}

/** Lets the home hero silence its trailer while a title page is open. The detail is the open state. */
export const CONTENT_OPEN_EVENT = "fishystream:content-open";

export function ContentModal({
  content,
  isOpen,
  onClose,
  onPlay,
  episodeSelectionMode = false,
  onDownloadEpisodes
}: ContentModalProps) {
  const [extrasTab, setExtrasTab] = useState<ExtrasTab>("videos");
  const [episodeQuery, setEpisodeQuery] = useState("");
  const [episodesReversed, setEpisodesReversed] = useState(false);
  const [episodeView, setEpisodeView] = useState<EpisodeView>("list");
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [trailerPlaying, setTrailerPlaying] = useState(false);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string>();
  const [watchOrderJumps, setWatchOrderJumps] = useState(0);
  const episodesSectionRef = useRef<HTMLElement>(null);
  const similarSectionRef = useRef<HTMLElement>(null);
  const { settings } = useAppSettings();
  const [trailerMuted, setTrailerMuted] = useState(false);
  const [trailerSoundBlocked, setTrailerSoundBlocked] = useState(false);
  const trailerSilent = trailerMuted || trailerSoundBlocked;

  const contentIdentifier = content?.tmdbId ?? content?.imdbId;
  const tmdbDetailEnabled = isOpen && !!content && !!contentIdentifier;
  const { detail: tmdbDetail, isLoading: isDetailLoading } = useContentDetail(
    tmdbDetailEnabled ? contentIdentifier : undefined,
    tmdbDetailEnabled ? content?.type : undefined,
    tmdbDetailEnabled,
    false
  );

  const fullContent: ContentDetail | null | undefined = useMemo(() => {
    if (tmdbDetail === undefined) return undefined;
    if (tmdbDetail === null || !content) return null;
    return contentDetailFromTmdb(tmdbDetail, content._id);
  }, [content, tmdbDetail]);

  const resolvedContent: ModalContent | null = useMemo(
    () =>
      fullContent
        ? {
            ...content,
            ...fullContent,
            _id: fullContent._id,
            tmdbId: fullContent.tmdbId,
            rating: fullContent.rating,
            voteAverage: fullContent.voteAverage ?? content?.voteAverage,
            imdbId: fullContent.imdbId ?? content?.imdbId
          }
        : content,
    [content, fullContent]
  );
  const externalRatings = useExternalRatings(fullContent?.imdbId, isOpen);
  const ratingContentId = resolvedContent?._id;
  const fetchedVoteAverage = resolvedContent?.voteAverage;
  useEffect(() => {
    if (isOpen && ratingContentId && fetchedVoteAverage && fetchedVoteAverage > 0) {
      writeTitleRating(ratingContentId, fetchedVoteAverage);
    }
  }, [fetchedVoteAverage, isOpen, ratingContentId]);
  const cachedVoteAverage =
    isOpen && ratingContentId ? readTitleRating(ratingContentId) : undefined;

  const detailContent = hasFullContent(resolvedContent) ? resolvedContent : null;
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [seasonSelectOpen, setSeasonSelectOpen] = useState(false);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [selectedDownloadEpisodes, setSelectedDownloadEpisodes] = useState<number[]>([]);
  const [seasonCountOverride, setSeasonCountOverride] = useState<number | undefined>(undefined);
  const pendingWatchOrderScrollRef = useRef(false);

  const bookmarkTmdbId =
    resolvedContent?.tmdbId && /^\d+$/.test(resolvedContent.tmdbId)
      ? resolvedContent.tmdbId
      : undefined;
  const bookmarkContentId =
    bookmarkTmdbId && resolvedContent
      ? makeContentId(resolvedContent.type, bookmarkTmdbId)
      : undefined;
  const isInBookmark = useIsInBookmark(bookmarkContentId);
  const toggleBookmark = useToggleBookmark();
  const isAnimeContent =
    detailContent?.originalLanguage === "ja" ||
    (resolvedContent?.genre ?? []).some((genre) => genre.toLowerCase() === "animation");
  const [watchOrder, setWatchOrder] = useState<AniListWatchOrderItem[] | null>(null);
  const [watchOrderLoading, setWatchOrderLoading] = useState(false);
  const [watchOrderError, setWatchOrderError] = useState(false);
  const [watchOrderPrompt, setWatchOrderPrompt] = useState<{
    episode?: number;
    item: AniListWatchOrderItem;
  } | null>(null);
  const [pendingSpecialWatchOrder, setPendingSpecialWatchOrder] = useState<{
    title: string;
    searchTitle: string;
  } | null>(null);
  const knownSeasonsFromTmdb = getSeasonCount(resolvedContent);
  const tmdbSeasonCount = getCanonicalSeasonCount(
    resolvedContent?.tmdbId,
    seasonCountOverride ?? knownSeasonsFromTmdb
  );
  const watchOrderSeasons = (watchOrder ?? []).filter(
    (item) => item.seasonNumber !== undefined && item.episodes !== undefined
  );
  const totalSeasons = tmdbSeasonCount;
  const navigate = useNavigate();
  useEffect(() => {
    if (!isOpen || !resolvedContent || !isAnimeContent) return;
    let cancelled = false;
    setWatchOrderError(false);
    const cached = getCachedAnimeWatchOrder(resolvedContent.title, resolvedContent.year);
    if (cached !== null) {
      setWatchOrder(cached);
      setWatchOrderLoading(false);
      return;
    }
    setWatchOrderLoading(true);
    setWatchOrder(null);
    void resolveAniListId({
      title: resolvedContent.title,
      mediaType: resolvedContent.type,
      season: 1,
      year: resolvedContent.year
    })
      .then((id) => (id ? getAniListWatchOrder(id) : []))
      .then((items) => {
        if (!cancelled) {
          setCachedAnimeWatchOrder(resolvedContent.title, resolvedContent.year, items);
          setWatchOrder(items);
        }
      })
      .catch(() => {
        if (!cancelled) setWatchOrderError(true);
      })
      .finally(() => {
        if (!cancelled) setWatchOrderLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAnimeContent, isOpen, resolvedContent?.title, resolvedContent?.year]);
  const {
    season: tmdbSeason,
    loadedSeasonNumber: loadedTmdbSeasonNumber,
    isLoading: tmdbSeasonLoading,
    loadFillerAround
  } = useSeasonEpisodes(
    isOpen && resolvedContent?.type === "tv" && !resolvedContent.tmdbId?.startsWith("tt")
      ? resolvedContent.tmdbId
      : undefined,
    selectedSeason,
    isOpen && resolvedContent?.type === "tv",
    getImdbId(resolvedContent),
    resolvedContent?.title,
    resolvedContent?.year,
    isAnimeContent
  );
  const { seasons: ratingSeasons, isLoading: ratingsLoading } = useSeriesEpisodeRatings(
    resolvedContent?.type === "tv" ? resolvedContent.tmdbId : undefined,
    getSeasonCount(resolvedContent) ?? 1,
    isOpen && extrasTab === "ratings"
  );

  const dbSeason = tmdbSeason ?? undefined;
  const episodes = dbSeason?.episodes ?? [];

  const [episodeLoadError, setEpisodeLoadError] = useState<string | null>(null);

  const tmdbIdNum = resolvedContent?.tmdbId
    ? typeof resolvedContent.tmdbId === "number"
      ? resolvedContent.tmdbId
      : parseInt(resolvedContent.tmdbId, 10) || undefined
    : undefined;
  const { credits, isLoading: creditsLoading } = useContentCredits(
    tmdbIdNum,
    resolvedContent?.type,
    isOpen
  );
  const { videos, isLoading: videosLoading } = useContentVideos(
    tmdbIdNum,
    resolvedContent?.type,
    isOpen && extrasTab === "videos"
  );
  const { related } = useRelatedContent(tmdbIdNum, resolvedContent?.type, 12, isOpen);

  const [relatedModalItem, setRelatedModalItem] = useState<TMDBItem | null>(null);
  const [relatedDbContent, setRelatedDbContent] = useState<ContentDetail | null | undefined>(
    undefined
  );

  const hasSpecials =
    resolvedContent?.type === "tv" &&
    ("hasSpecials" in resolvedContent ? resolvedContent.hasSpecials === true : false);

  const { detail: relatedTmdbDetail } = useContentDetail(
    relatedModalItem ? String(relatedModalItem.tmdbId) : undefined,
    relatedModalItem?.type,
    !!relatedModalItem,
    false
  );

  const relatedSyncing = !!relatedModalItem && relatedTmdbDetail === undefined;

  useEffect(() => {
    if (!relatedModalItem) {
      setRelatedDbContent(undefined);
      return;
    }
    if (relatedTmdbDetail === undefined) return;
    if (!relatedTmdbDetail) {
      setRelatedDbContent(null);
      return;
    }
    setRelatedDbContent(contentDetailFromTmdb(relatedTmdbDetail));
  }, [relatedTmdbDetail, relatedModalItem]);

  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [downloadsLoading, setDownloadsLoading] = useState(false);
  const [downloadsError, setDownloadsError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && extrasTab === "downloads" && resolvedContent) {
      let cancelled = false;

      const loadDownloads = async () => {
        try {
          setDownloadsLoading(true);
          setDownloadsError(null);
          setDownloads([]);

          const currentEpisodeObj = dbSeason?.episodes?.find(
            (ep) => ep.episodeNumber === selectedEpisode
          );
          const episodeTitle = currentEpisodeObj?.name;

          const results = await fetchDownloads(
            resolvedContent,
            selectedSeason,
            selectedEpisode,
            episodeTitle
          );

          if (!cancelled) setDownloads(results);
        } catch (error) {
          if (cancelled) return;
          console.error("Download loading failed:", error);
          setDownloadsError("Failed to load download options. Please try again later.");
          setDownloads([]);
        } finally {
          if (!cancelled) setDownloadsLoading(false);
        }
      };

      loadDownloads();
      return () => {
        cancelled = true;
      };
    }
  }, [
    isOpen,
    extrasTab,
    resolvedContent?._id,
    resolvedContent?.title,
    resolvedContent?.type,
    resolvedContent?.tmdbId,
    selectedSeason,
    selectedEpisode,
    dbSeason?.episodes
  ]);

  useEffect(() => {
    if (!isOpen) {
      setEpisodeLoadError(null);
      setSeasonCountOverride(undefined);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setExtrasTab("videos");
    setEpisodeQuery("");
    setDescriptionExpanded(false);
    setTrailerPlaying(settings.autoPlayTrailers);
  }, [isOpen, settings.autoPlayTrailers]);

  useEffect(() => {
    if (!isOpen) return;
    window.dispatchEvent(new CustomEvent(CONTENT_OPEN_EVENT, { detail: true }));
    return () => {
      window.dispatchEvent(new CustomEvent(CONTENT_OPEN_EVENT, { detail: false }));
    };
  }, [isOpen]);

  const handleRelatedClick = (item: TMDBItem) => {
    setRelatedModalItem(item);
    setRelatedDbContent(undefined);
  };

  const userHasSelectedRef = useRef(false);

  useEffect(() => {
    if (!resolvedContent) return;
    if (resolvedContent.type === "tv" && !userHasSelectedRef.current) {
      setSelectedSeason(resolvedContent.seasonNumber ?? 1);
      setSelectedEpisode(resolvedContent.episodeNumber ?? 1);
    }
  }, [resolvedContent?._id, resolvedContent?.seasonNumber, resolvedContent?.episodeNumber]);

  useEffect(() => {
    if (isOpen && resolvedContent?.type === "tv") {
      userHasSelectedRef.current = false;
    }
  }, [isOpen, resolvedContent?._id]);

  const handleSeasonChange = (season: number) => {
    userHasSelectedRef.current = true;
    setSelectedSeason(season);
    setSelectedEpisode(1);
  };

  const handleEpisodeClick = (ep: number) => {
    userHasSelectedRef.current = true;
    setSelectedEpisode(ep);
  };

  useEffect(() => {
    if (
      !pendingSpecialWatchOrder ||
      selectedSeason !== 0 ||
      tmdbSeasonLoading ||
      loadedTmdbSeasonNumber !== 0
    )
      return;
    const normalize = (value: string) =>
      value
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
    const titleCandidates = [
      pendingSpecialWatchOrder.title,
      ...pendingSpecialWatchOrder.title.split(/\s*:\s*/)
    ]
      .map(normalize)
      .filter(Boolean);
    const match = episodes.find((episode) => titleCandidates.includes(normalize(episode.name)));
    setPendingSpecialWatchOrder(null);
    if (match) {
      setSelectedEpisode(match.episodeNumber);
    } else {
      onClose();
      navigate(`/search?q=${encodeURIComponent(pendingSpecialWatchOrder.searchTitle)}`);
    }
  }, [
    episodes,
    loadedTmdbSeasonNumber,
    navigate,
    onClose,
    pendingSpecialWatchOrder,
    selectedSeason,
    tmdbSeasonLoading
  ]);

  const showEpisodes = () => {
    setEpisodeQuery("");
    setWatchOrderJumps((count) => count + 1);
    episodesSectionRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const handleWatchOrderItem = (item: AniListWatchOrderItem) => {
    if (isTV && hasSpecials && !item.seasonNumber) {
      pendingWatchOrderScrollRef.current = true;
      setPendingSpecialWatchOrder({
        title: item.title,
        searchTitle: item.title
      });
      handleSeasonChange(0);
      showEpisodes();
      return;
    }
    if (isTV && item.seasonNumber) {
      if (item.seasonNumber <= totalSeasons) {
        handleSeasonChange(item.seasonNumber);
        showEpisodes();
        return;
      }
      if (totalSeasons === 1) {
        const episodeStart =
          watchOrderSeasons
            .filter((season) => season.seasonNumber! < item.seasonNumber!)
            .reduce((total, season) => total + (season.episodes ?? 0), 0) + 1;
        pendingWatchOrderScrollRef.current = true;
        handleSeasonChange(1);
        setSelectedEpisode(episodeStart);
        showEpisodes();
        return;
      }
    }
    onClose();
    navigate(`/search?q=${encodeURIComponent(item.franchiseTitle ?? item.title)}`);
  };

  useEffect(() => {
    if (!pendingWatchOrderScrollRef.current) return;
    const frame = requestAnimationFrame(() => {
      document
        .querySelector(`[data-episode-number="${selectedEpisode}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
      pendingWatchOrderScrollRef.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [watchOrderJumps, selectedEpisode, tmdbSeasonLoading, episodes.length]);

  useEffect(() => {
    if (isOpen && episodeSelectionMode) {
      setSelectedDownloadEpisodes([]);
    } else if (!isOpen) {
      setSelectedDownloadEpisodes([]);
    }
  }, [episodeSelectionMode, isOpen, selectedSeason]);

  const isHydratingContent = isOpen && !hasFullContent(content) && fullContent === undefined;
  if (!resolvedContent) return null;

  const contentData = resolvedContent;
  const voteAverage = contentData.voteAverage ?? cachedVoteAverage;
  const heroImageUrl = detailContent?.backdropUrl;
  const logoUrl = detailContent?.logoUrl;

  const isTV = contentData.type === "tv";

  const ratingLabel: string | undefined = detailContent?.rating;

  const handleBookmark = async () => {
    if (!bookmarkContentId || !bookmarkTmdbId) return;
    try {
      const snapshot: BookmarkSnapshot = {
        title: contentData.title,
        type: contentData.type,
        posterUrl: contentData.posterUrl,
        tmdbId: bookmarkTmdbId,
        genre: contentData.genre,
        year: contentData.year,
        voteAverage,
        isAnime: isAnimeContent,
        animeIds: detailContent?.anilistId
          ? [{ number: 1, anilistId: detailContent.anilistId }]
          : undefined
      };
      await toggleBookmark(bookmarkContentId, snapshot);
      toast.success(isInBookmark ? "Removed from Watchlist" : "Added to Watchlist");
    } catch {
      toast.error("Failed to update Watchlist");
    }
  };

  const handlePlay = (ep?: number, skipWatchOrderPrompt = false) => {
    const currentSeason = contentData.seasonNumber ?? 1;
    const currentSeasonIndex =
      watchOrder?.findIndex((item) => item.seasonNumber === currentSeason) ?? -1;
    const targetSeasonIndex =
      watchOrder?.findIndex((item) => item.seasonNumber === selectedSeason) ?? -1;
    const nextWatchItem =
      currentSeasonIndex >= 0 && targetSeasonIndex > currentSeasonIndex
        ? watchOrder
            ?.slice(currentSeasonIndex + 1, targetSeasonIndex)
            .find((item) => !item.seasonNumber)
        : undefined;
    if (isAnimeContent && isTV && nextWatchItem && !skipWatchOrderPrompt) {
      setWatchOrderPrompt({ episode: ep, item: nextWatchItem });
      return;
    }
    const contentId = contentData.tmdbId ?? contentData.imdbId;
    if (contentId) {
      onClose();
      onPlay(
        contentId,
        isTV ? selectedSeason : undefined,
        isTV ? (ep ?? selectedEpisode) : undefined,
        undefined,
        undefined,
        contentData.type
      );
    }
  };

  const trailerKeys = detailContent?.trailerKeys;
  const playLabel = `${contentData.progress && contentData.progress > 0 ? "Resume" : "Play"} ${contentData.title}${
    isTV ? ` season ${selectedSeason} episode ${selectedEpisode}` : ""
  }`;
  const chips = [
    ratingLabel,
    detailContent?.duration,
    isTV ? `${totalSeasons} Season${totalSeasons > 1 ? "s" : ""}` : undefined,
    ...(contentData.genre ?? [])
  ].filter((item): item is string => !!item);
  const extrasTabs: Array<{ value: ExtrasTab; label: string }> = [
    { value: "videos", label: "Trailers" },
    ...(isAnimeContent ? [{ value: "watchOrder" as const, label: "Watch order" }] : []),
    ...(isTV ? [{ value: "ratings" as const, label: "Ratings" }] : []),
    { value: "downloads", label: "Downloads" },
    { value: "misc", label: "Info" }
  ];
  const normalizedEpisodeQuery = episodeQuery.trim().toLowerCase();
  const matchingEpisodes = episodes.filter(
    (ep) =>
      !normalizedEpisodeQuery ||
      ep.name.toLowerCase().includes(normalizedEpisodeQuery) ||
      String(ep.displayEpisodeNumber ?? ep.episodeNumber) === normalizedEpisodeQuery
  );
  const visibleEpisodes = episodesReversed ? matchingEpisodes.toReversed() : matchingEpisodes;

  const handleShare = async () => {
    if (!bookmarkTmdbId) return;
    const url = `${window.location.origin}/home?modal=${bookmarkTmdbId}&type=${contentData.type}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: contentData.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Could not share this title");
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        data-content-modal="true"
        data-fishy-detail="content"
        showCloseButton={false}
        className="z-modal top-[calc(env(safe-area-inset-top)+2rem)] bottom-0 block max-w-none translate-y-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl bg-background p-0 text-sm text-foreground shadow-2xl duration-200 max-md:rounded-b-none sm:max-w-none md:inset-y-8 md:w-[calc(100%-4rem)] md:max-w-5xl"
      >
        <DialogTitle className="sr-only">{contentData.title}</DialogTitle>

        <div className="relative">
          <div className="absolute inset-x-0 top-0 h-[56svh] overflow-hidden bg-card md:h-[60svh]">
            {isHydratingContent && !heroImageUrl ? (
              <div className="poster-skeleton h-full w-full" />
            ) : (
              <BackdropMedia
                imageUrl={heroImageUrl || contentData.posterUrl}
                trailerKeys={trailerKeys}
                playing={trailerPlaying && !relatedModalItem}
                muted={trailerMuted}
                onSoundBlockedChange={setTrailerSoundBlocked}
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-background/75 via-background/15 via-50% to-transparent" />
            <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/35 via-35% to-background/20" />
          </div>

          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label="Close"
                className="round-control absolute top-4 right-4 z-20 md:top-6 md:right-6"
              />
            }
          >
            <X className="size-5" />
          </DialogClose>
          {trailerKeys?.length ? (
            <Button
              variant="ghost"
              size="icon-lg"
              className="round-control absolute top-4 left-4 z-20 md:top-6 md:left-6"
              onClick={() =>
                trailerPlaying ? setTrailerMuted(!trailerSilent) : setTrailerPlaying(true)
              }
              aria-label={
                !trailerPlaying ? "Play trailer" : trailerSilent ? "Unmute trailer" : "Mute trailer"
              }
            >
              {!trailerPlaying ? <Video /> : trailerSilent ? <VolumeX /> : <Volume2 />}
            </Button>
          ) : null}

          <div className="page-shell-wide relative z-10 pt-[38svh] md:pt-[40svh]">
            <div className="max-w-3xl">
              <div className="flex min-h-20 items-end sm:min-h-32">
                {logoUrl && logoUrl !== failedLogoUrl ? (
                  <h2 className="w-full">
                    <img
                      key={logoUrl}
                      src={logoUrl}
                      alt={contentData.title}
                      className="h-20 w-full max-w-md object-contain object-left-bottom sm:h-32"
                      onError={() => setFailedLogoUrl(logoUrl)}
                    />
                  </h2>
                ) : (
                  <h2 className={`title-display lg:text-5xl ${isDetailLoading ? "invisible" : ""}`}>
                    {contentData.title}
                  </h2>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <TitleChips year={contentData.year} items={chips} />
                <RatingBadges ratings={{ ...externalRatings, tmdb: fullContent?.voteAverage }} />
                {isHydratingContent && (
                  <Loader2
                    className="h-4 w-4 animate-spin text-muted-foreground"
                    aria-label="Loading title details"
                  />
                )}
              </div>
              {detailContent?.description && (
                <div className="mt-5 max-w-2xl">
                  <p
                    className={`text-[0.9375rem] leading-6 text-foreground/80 ${descriptionExpanded ? "" : "line-clamp-3"}`}
                  >
                    {detailContent.description}
                  </p>
                  {detailContent.description.length > 240 && (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="eyebrow mt-2 px-0 hover:bg-transparent dark:hover:bg-transparent"
                      aria-expanded={descriptionExpanded}
                      onClick={() => setDescriptionExpanded(!descriptionExpanded)}
                    >
                      {descriptionExpanded ? "See less" : "See more …"}
                    </Button>
                  )}
                </div>
              )}

              {contentData.progress !== undefined && contentData.progress > 0 && (
                <div className="mt-5 max-w-sm">
                  <div className="mb-2 flex justify-between text-xs font-semibold text-muted-foreground">
                    <span>
                      {isTV && contentData.seasonNumber
                        ? `Season ${contentData.seasonNumber}, Ep ${contentData.episodeNumber}`
                        : "Progress"}
                    </span>
                    <span className="text-foreground">{Math.round(contentData.progress)}%</span>
                  </div>
                  <div className="media-progress">
                    <span style={{ width: `${contentData.progress}%` }} />
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button
                  className="play-control h-12 gap-2.5 px-7 text-base font-semibold hover:bg-primary/90"
                  onClick={() => handlePlay()}
                  aria-label={playLabel}
                  title={playLabel}
                >
                  <Play className="size-4.5 fill-current" />
                  {contentData.progress && contentData.progress > 0 ? "Resume" : "Play"}
                </Button>
                {bookmarkContentId && (
                  <Button
                    variant="ghost"
                    className="round-control size-12"
                    onClick={handleBookmark}
                    aria-pressed={isInBookmark}
                    aria-label={isInBookmark ? "Remove from Watchlist" : "Add to Watchlist"}
                  >
                    <Heart className={`size-5 ${isInBookmark ? "fill-current" : ""}`} />
                  </Button>
                )}
                {bookmarkTmdbId && (
                  <Button
                    variant="ghost"
                    className="round-control h-12 gap-2.5 px-5.5 font-semibold"
                    onClick={handleShare}
                  >
                    <Share />
                    Share
                  </Button>
                )}
                {related.length > 0 && (
                  <Button
                    variant="ghost"
                    className="round-control h-12 gap-2.5 px-5.5 font-semibold"
                    onClick={() =>
                      similarSectionRef.current?.scrollIntoView({
                        block: "start",
                        behavior: "smooth"
                      })
                    }
                  >
                    <Sparkles />
                    Similars
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="page-shell-wide space-y-14 pt-12 pb-[max(4rem,env(safe-area-inset-bottom))] sm:space-y-16">
          {isTV && (
            <section
              ref={episodesSectionRef}
              className="scroll-mt-6"
              aria-labelledby="episodes-title"
            >
              <SectionHeading id="episodes-title" eyebrow="Watch in order" title="Episodes" />
              <div className="mb-4 flex flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-96">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={episodeQuery}
                    onChange={(event) => setEpisodeQuery(event.target.value)}
                    placeholder="Search episode…"
                    aria-label="Search episodes"
                    className="h-9.5 border-foreground/16 bg-foreground/3 pl-10 text-sm md:text-sm"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="round-control"
                  aria-pressed={episodesReversed}
                  aria-label={
                    episodesReversed ? "Show first episode first" : "Show last episode first"
                  }
                  onClick={() => setEpisodesReversed(!episodesReversed)}
                >
                  {episodesReversed ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="round-control"
                  aria-label={episodeView === "list" ? "Show as grid" : "Show as list"}
                  onClick={() => setEpisodeView(episodeView === "list" ? "grid" : "list")}
                >
                  {episodeView === "list" ? <LayoutGrid /> : <List />}
                </Button>
                {(totalSeasons > 1 || hasSpecials) && (
                  <Select
                    modal={false}
                    value={String(selectedSeason)}
                    open={seasonSelectOpen}
                    onOpenChange={setSeasonSelectOpen}
                    onValueChange={(value) => {
                      const season = Number(value);
                      handleSeasonChange(season);
                      setEpisodeLoadError(null);
                      setSeasonSelectOpen(false);
                    }}
                  >
                    <SelectTrigger className="h-9.5! w-40 border-foreground/16 bg-foreground/3 text-sm">
                      <SelectValue placeholder="Season">
                        {selectedSeason === 0 ? "Specials" : `Season ${selectedSeason}`}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="max-h-64 w-48 min-w-48 border-border/80 bg-popover text-popover-foreground">
                      {[
                        ...(hasSpecials ? [0] : []),
                        ...Array.from({ length: totalSeasons }, (_, i) => i + 1)
                      ].map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          {s === 0 ? "Specials" : `Season ${s}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {dbSeason?.overview && (
                <p className="mb-4 max-w-3xl leading-relaxed text-muted-foreground">
                  {dbSeason.overview}
                </p>
              )}
              {tmdbSeasonLoading && episodes.length === 0 ? (
                <p className="py-8 text-muted-foreground">Loading episodes…</p>
              ) : episodeLoadError ? (
                <p className="py-8 text-destructive">{episodeLoadError}</p>
              ) : visibleEpisodes.length > 0 ? (
                <div
                  className={
                    episodeView === "list"
                      ? "space-y-4"
                      : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  }
                >
                  {visibleEpisodes.map((ep) => (
                    <EpisodeCard
                      key={ep.episodeNumber}
                      ep={ep}
                      view={episodeView}
                      selected={
                        episodeSelectionMode
                          ? selectedDownloadEpisodes.includes(ep.episodeNumber)
                          : ep.episodeNumber === selectedEpisode
                      }
                      showRating={settings.showEpisodeRatings}
                      onVisible={settings.showFillerEpisodes ? loadFillerAround : undefined}
                      selectionMode={episodeSelectionMode}
                      onClick={() => {
                        if (episodeSelectionMode) {
                          setSelectedDownloadEpisodes((current) =>
                            current.includes(ep.episodeNumber)
                              ? current.filter((value) => value !== ep.episodeNumber)
                              : [...current, ep.episodeNumber]
                          );
                        } else {
                          handleEpisodeClick(ep.episodeNumber);
                          handlePlay(ep.episodeNumber);
                        }
                      }}
                    />
                  ))}
                </div>
              ) : (
                <p className="py-8 text-muted-foreground">
                  {normalizedEpisodeQuery ? "No matching episodes" : "No episodes"}
                </p>
              )}
              {episodeSelectionMode && episodes.length > 0 && (
                <div className="sticky bottom-4 z-20 mt-4 flex items-center justify-between gap-3 rounded-xl border border-foreground/14 bg-popover p-3 pl-5 shadow-lg">
                  <span className="text-muted-foreground">
                    {selectedDownloadEpisodes.length} episode
                    {selectedDownloadEpisodes.length === 1 ? "" : "s"} selected
                  </span>
                  <Button
                    type="button"
                    disabled={selectedDownloadEpisodes.length === 0}
                    onClick={() => {
                      onDownloadEpisodes?.(selectedSeason, selectedDownloadEpisodes);
                      onClose();
                    }}
                  >
                    <Download />
                    Download selected
                  </Button>
                </div>
              )}
            </section>
          )}

          <section aria-labelledby="cast-title">
            <SectionHeading id="cast-title" eyebrow="Who’s in it" title="Cast" />
            {creditsLoading ? (
              <Loader2 className="my-8 h-6 w-6 animate-spin text-muted-foreground" />
            ) : credits && credits.cast.length > 0 ? (
              <>
                <div className="no-scrollbar flex gap-4 overflow-x-auto">
                  {credits.cast.map((actor) => (
                    <div key={actor.id} className="w-28 shrink-0 sm:w-36">
                      <div className="grid aspect-2/3 place-items-center overflow-hidden rounded-xl bg-card">
                        {actor.profileUrl ? (
                          <img
                            src={actor.profileUrl}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <User className="h-8 w-8 text-muted-foreground/60" />
                        )}
                      </div>
                      <p className="mt-2.5 truncate text-[0.8125rem] font-semibold">{actor.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {actor.character}
                      </p>
                    </div>
                  ))}
                </div>
                {credits.directors.length > 0 && (
                  <p className="mt-5 text-[0.8125rem] text-muted-foreground">
                    Directed by{" "}
                    <span className="font-semibold text-foreground">
                      {credits.directors.slice(0, 3).join(", ")}
                    </span>
                  </p>
                )}
              </>
            ) : (
              <p className="py-4 text-muted-foreground">No cast</p>
            )}
          </section>

          <section aria-labelledby="extras-title">
            <SectionHeading
              id="extras-title"
              eyebrow="Beyond the title"
              title="Extras"
              actions={
                <SegmentedControl
                  label="Extras"
                  value={extrasTab}
                  options={extrasTabs}
                  onChange={setExtrasTab}
                />
              }
            />
            {extrasTab === "watchOrder" && isAnimeContent && (
              <section className="space-y-3" aria-label="Anime watch order">
                <p className="text-sm text-muted-foreground">Not right all of the time.</p>
                {watchOrderLoading ? (
                  <p className="text-sm text-muted-foreground">Finding related anime…</p>
                ) : watchOrderError ? (
                  <p className="text-sm text-muted-foreground">
                    AniList watch order is unavailable right now.
                  </p>
                ) : !watchOrder?.length ? (
                  <p className="text-sm text-muted-foreground">No watch order found.</p>
                ) : (
                  <ol className="space-y-3">
                    {watchOrder.map((item, index) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-foreground/10 bg-foreground/3 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold">
                            {index + 1}.{" "}
                            {item.seasonNumber
                              ? `${resolvedContent?.title ?? item.title} — Season ${item.seasonNumber}`
                              : item.title}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleWatchOrderItem(item)}
                          >
                            {isTV &&
                            item.seasonNumber &&
                            (item.seasonNumber <= totalSeasons || totalSeasons === 1) ? (
                              <>
                                <Tv className="mr-1.5 h-4 w-4" /> Go to episodes
                              </>
                            ) : (
                              <>
                                <ExternalLink className="mr-1.5 h-4 w-4" /> Find to watch
                              </>
                            )}
                          </Button>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {[
                            item.year,
                            item.format,
                            item.episodes ? `${item.episodes} episodes` : undefined,
                            item.duration ? `${item.duration} min per episode` : undefined
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}

            {extrasTab === "ratings" &&
              isTV &&
              (ratingsLoading ? (
                <p className="py-8 text-sm text-muted-foreground">Loading ratings</p>
              ) : (
                <EpisodeRatingsGrid seasons={ratingSeasons} />
              ))}

            {extrasTab === "videos" && (
              <div>
                {videosLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : videos.length === 0 ? (
                  <p className="py-8 text-sm text-muted-foreground">No trailers</p>
                ) : (
                  <div className="scrollbar-thin flex gap-5 overflow-x-auto pb-2">
                    {videos.slice(0, 5).map((video) => (
                      <a
                        key={video.key}
                        href={`https://youtube.com/watch?v=${video.key}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group focus-ring w-64 shrink-0 rounded-xl sm:w-80"
                      >
                        <div className="relative mb-2.5 aspect-video overflow-hidden rounded-xl bg-muted">
                          <img
                            src={`https://img.youtube.com/vi/${video.key}/mqdefault.jpg`}
                            alt={video.name}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/10">
                            <Play className="h-8 w-8 fill-white text-white " />
                          </div>
                        </div>
                        <p className="line-clamp-1 text-sm font-semibold text-foreground">
                          {video.name}
                        </p>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {extrasTab === "downloads" && (
              <div>
                {downloadsLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : downloadsError ? (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                    <div className="flex items-center gap-2 text-sm text-red-300/90">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {downloadsError}
                    </div>
                  </div>
                ) : downloads.length > 0 ? (
                  <div className="space-y-2">
                    {downloads
                      .filter((d) => d.source !== "AnimeShrine")
                      .map((download, idx) => (
                        <a
                          key={idx}
                          href={download.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center justify-between rounded-xl border border-foreground/10 bg-foreground/3 p-4 transition-colors hover:bg-muted/55 hover:border-border/80"
                        >
                          <div className="flex flex-1 items-center gap-3 min-w-0">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                              {download.direct ? (
                                <Download className="h-5 w-5 text-primary" />
                              ) : (
                                <ExternalLink className="h-5 w-5 text-primary" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-1 text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                {download.name}
                              </p>
                              <p className="text-xs text-muted-foreground/70">{download.source}</p>
                            </div>
                          </div>
                          <div className="ml-2 shrink-0">
                            <Globe className="h-4 w-4 text-muted-foreground/60 transition-colors group-hover:text-primary" />
                          </div>
                        </a>
                      ))}

                    {downloads.filter((d) => d.source === "AnimeShrine").length > 0 && (
                      <div className="group flex items-center justify-between rounded-xl border border-foreground/10 bg-foreground/3 p-4 transition-colors hover:bg-muted/55">
                        <div className="flex flex-1 items-center gap-3 min-w-0 mr-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                            <ExternalLink className="h-5 w-5 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-1 text-sm font-medium text-foreground">
                              AnimeShrine Options
                            </p>
                            <p className="text-xs text-muted-foreground/70">AnimeShrine</p>
                          </div>
                        </div>
                        <div className="w-45 shrink-0">
                          <Select
                            modal={false}
                            onValueChange={(val) => {
                              if (val) window.open(val as string, "_blank", "noopener,noreferrer");
                            }}
                          >
                            <SelectTrigger className="w-full text-xs">
                              <SelectValue placeholder="Select Option..." />
                            </SelectTrigger>
                            <SelectContent>
                              {downloads
                                .filter((d) => d.source === "AnimeShrine")
                                .map((dl, idx) => (
                                  <SelectItem key={idx} value={dl.url}>
                                    {dl.name
                                      .replace("Open Download Page (AnimeShrine - ", "")
                                      .replace(")", "")}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="py-8 text-sm text-muted-foreground">No downloads available</p>
                )}
              </div>
            )}

            {extrasTab === "misc" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-foreground/10 bg-foreground/3 p-4">
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold  text-muted-foreground">
                    <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                    Release date
                  </div>
                  <p className="text-sm text-foreground">
                    {formatReleaseDate(detailContent?.releaseDate)}
                  </p>
                </div>

                <div className="rounded-xl border border-foreground/10 bg-foreground/3 p-4">
                  <p className="mb-2 text-xs font-semibold  text-muted-foreground">Status</p>
                  <p className="text-sm text-foreground">{detailContent?.status ?? "Unknown"}</p>
                </div>

                <div className="rounded-xl border border-foreground/10 bg-foreground/3 p-4">
                  <p className="mb-2 text-xs font-semibold  text-muted-foreground">
                    Original language
                  </p>
                  <p className="text-sm text-foreground">
                    {detailContent?.originalLanguage ?? "Unknown"}
                  </p>
                </div>

                {detailContent?.duration && (
                  <div className="rounded-xl border border-foreground/10 bg-foreground/3 p-4">
                    <p className="mb-2 text-xs font-semibold  text-muted-foreground">Runtime</p>
                    <p className="text-sm text-foreground">{detailContent.duration}</p>
                  </div>
                )}

                {isTV && (
                  <div className="rounded-xl border border-foreground/10 bg-foreground/3 p-4 sm:col-span-2">
                    <p className="mb-2 text-xs font-semibold  text-muted-foreground">Series</p>
                    <p className="text-sm text-foreground">
                      {detailContent?.seasons ?? totalSeasons} season
                      {(detailContent?.seasons ?? totalSeasons) === 1 ? "" : "s"}
                      {detailContent?.totalEpisodes
                        ? ` · ${detailContent.totalEpisodes} episodes`
                        : ""}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {related.length > 0 && (
            <section
              ref={similarSectionRef}
              className="scroll-mt-6"
              aria-labelledby="similar-title"
            >
              <SectionHeading
                id="similar-title"
                eyebrow="If you enjoyed this"
                title="You may like"
              />
              <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3">
                {related.map((item) => (
                  <div
                    key={item.tmdbId}
                    role="button"
                    tabIndex={0}
                    aria-haspopup="dialog"
                    aria-label={`${item.title} (${item.year})`}
                    className="group/card focus-ring min-w-0 cursor-pointer rounded-xl"
                    onClick={() => handleRelatedClick(item)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleRelatedClick(item);
                      }
                    }}
                  >
                    <TitleCard
                      title={item.title}
                      type={item.type}
                      shape="landscape"
                      imageUrl={item.backdropUrl ?? item.posterUrl}
                      logo={
                        item.backdropUrl ? (
                          <TitleLogo tmdbId={String(item.tmdbId)} type={item.type} />
                        ) : null
                      }
                      year={item.year}
                      score={item.voteAverage}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </DialogContent>

      <Dialog
        open={watchOrderPrompt !== null}
        onOpenChange={(open) => {
          if (!open) setWatchOrderPrompt(null);
        }}
      >
        <DialogContent className="z-modal border-border/80 bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle>Watch {watchOrderPrompt?.item.title} first?</DialogTitle>
            <DialogDescription>
              The watch order places this before season {selectedSeason}. You can look it up now or
              continue to the season.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const title = watchOrderPrompt?.item.title;
                setWatchOrderPrompt(null);
                if (title) navigate(`/search?q=${encodeURIComponent(title)}`);
              }}
            >
              Find it to watch
            </Button>
            <Button
              type="button"
              onClick={() => {
                const episode = watchOrderPrompt?.episode;
                setWatchOrderPrompt(null);
                handlePlay(episode, true);
              }}
            >
              Continue to season {selectedSeason}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {relatedModalItem && relatedSyncing && (
        <Dialog
          open={true}
          onOpenChange={() => {
            setRelatedModalItem(null);
          }}
        >
          <DialogContent
            data-content-modal="true"
            className="z-modal flex max-w-xs items-center justify-center border-border/80 bg-card p-8 text-card-foreground"
          >
            <DialogTitle className="sr-only">Loading</DialogTitle>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
          </DialogContent>
        </Dialog>
      )}
      {relatedModalItem && relatedDbContent && !relatedSyncing && (
        <ContentModal
          content={relatedDbContent}
          isOpen={true}
          onClose={() => {
            setRelatedModalItem(null);
            setRelatedDbContent(undefined);
          }}
          onPlay={onPlay}
        />
      )}
    </Dialog>
  );
}

export function UrlContentModal({ onPlay }: { onPlay: PlayHandler }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const modalId = searchParams.get("modal");
  const rawType = searchParams.get("type");
  const type: ContentType | undefined =
    rawType === "movie" || rawType === "tv" ? rawType : undefined;

  if (!modalId || !isCatalogId(modalId) || !type) return null;

  const content = {
    _id: makeContentId(type, modalId),
    title: "Loading…",
    type,
    posterUrl: "",
    tmdbId: modalId
  };

  return (
    <ContentModal
      content={content}
      isOpen={true}
      onClose={() => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("modal");
        nextParams.delete("type");
        setSearchParams(nextParams, { replace: true });
      }}
      onPlay={onPlay}
    />
  );
}
