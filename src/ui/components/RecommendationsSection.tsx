import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, RefreshCw, Folder, Check, SlidersHorizontal } from "lucide-react";
import { MovieCard } from "@/ui/components/MovieCard";
import { EmptyState, GridSkeleton, PageHeader, SectionHeading, SegmentedControl } from "@/ui/components/UXPrimitives";
import { useBookmarkSummary } from "@/features/library/useBookmark";
import { useUser } from "@clerk/react";
import { useRecommendations } from "@/features/catalog/queries/useContent";
import { useRecommendationFolderScope } from "@/features/catalog/recommendationFolderScope";
import { createPlayHandler, type PlayHandler } from "@/shared/navigation/watchNavigation";
import {
  Button,
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@fishy/ui";

type RecommendationsSectionProps = {
  layout?: "page" | "section";
  limit?: number;
  onPlay?: PlayHandler;
  emptyAction?: ReactNode;
  showFolderFilter?: boolean;
};

export function RecommendationsSection({
  layout = "page",
  limit = layout === "page" ? 36 : 12,
  onPlay,
  emptyAction,
  showFolderFilter = true
}: RecommendationsSectionProps) {
  const navigate = useNavigate();
  const { isSignedIn, user } = useUser();
  const [typeFilter, setTypeFilter] = useState<"all" | "movie" | "tv">("all");
  const [refreshSeed, setRefreshSeed] = useState(0);
  const pendingScrollY = useRef<number | null>(null);
  const refreshStarted = useRef(false);
  const bookmarkSummary = useBookmarkSummary();
  const { scope: folderScope, setScope: setFolderScope } = useRecommendationFolderScope(
    user?.id ?? "guest"
  );
  const folderOptions = useMemo(
    () =>
      Array.from(new Set(bookmarkSummary?.folders.map((folder) => folder.name) ?? [])).sort(
        (a, b) => a.localeCompare(b)
      ),
    [bookmarkSummary]
  );
  const { recommendations, isLoading } = useRecommendations(
    limit,
    typeFilter,
    refreshSeed,
    !!isSignedIn
  );
  useLayoutEffect(() => {
    if (pendingScrollY.current === null) return;
    if (isLoading) {
      refreshStarted.current = true;
      return;
    }
    if (!refreshStarted.current) return;
    window.scrollTo({ top: pendingScrollY.current, behavior: "instant" });
    pendingScrollY.current = null;
    refreshStarted.current = false;
  }, [isLoading, recommendations]);
  const playHandler = onPlay ?? createPlayHandler(navigate);

  const filterTabs = (
    <SegmentedControl
      label="Filter recommendations"
      value={typeFilter}
      options={[
        { value: "all", label: "All" },
        { value: "movie", label: "Films" },
        { value: "tv", label: "Series" }
      ]}
      onChange={setTypeFilter}
    />
  );

  const folderFilter = showFolderFilter && folderOptions.length > 0 && (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="round-control px-4 text-[0.8125rem] font-semibold"
            aria-label="Choose folders used for recommendations"
          />
        }
      >
        <Folder className="mr-2 h-4 w-4" />
        {folderScope.folder ?? "Whole Watchlist"}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64 rounded-lg border border-border/70 bg-popover p-1 shadow-sm">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-2 text-sm font-medium text-foreground">
            Recommendation sources
          </DropdownMenuLabel>
          <DropdownMenuItem className="gap-2" onClick={() => setFolderScope({ folder: null })}>
            {folderScope.folder === null ? <Check className="h-4 w-4" /> : <span className="w-4" />}
            Use the whole Watchlist
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="my-1 bg-border/65" />
        {folderOptions.map((folder) => {
          const selected = folderScope.folder === folder;
          return (
            <DropdownMenuItem
              key={folder}
              className="gap-2"
              onClick={(event) => {
                event.preventDefault();
                setFolderScope({ folder: selected ? null : folder });
              }}
            >
              {selected ? <Check className="h-4 w-4 text-primary" /> : <span className="w-4" />}
              <span className="truncate">{folder}</span>
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator className="my-1 bg-border/65" />
        <DropdownMenuItem
          disabled={folderScope.folder === null}
          onClick={() => setFolderScope({ folder: null })}
        >
          <SlidersHorizontal className="mr-2 h-4 w-4" />
          Clear folder filter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const refreshButton = (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => {
        pendingScrollY.current = window.scrollY;
        refreshStarted.current = false;
        setRefreshSeed((previous) => previous + 1);
      }}
      disabled={isLoading}
      className="round-control"
      aria-label="Refresh recommendations"
    >
      <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
    </Button>
  );

  const grid = (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {recommendations.map((item) => (
        <MovieCard key={item._id} content={item} onPlay={playHandler} layout="grid" />
      ))}
    </div>
  );

  if (isLoading && recommendations.length === 0 && layout === "page") {
    return <GridSkeleton />;
  }

  if (layout === "section") {
    return (
      <section data-fishy-recommendations className="mt-16">
        <SectionHeading
          title="Recommended"
          actions={
            <>
              {filterTabs}
              {folderFilter}
              {refreshButton}
            </>
          }
        />
        {recommendations.length > 0 ? (
          grid
        ) : (
          <EmptyState
            icon={<Sparkles className="h-8 w-8" />}
            title="No recommendations yet"
            action={<Button onClick={() => navigate("/movies")}>Browse films</Button>}
          />
        )}
      </section>
    );
  }

  return (
    <>
      <PageHeader
        title="For You"
        actions={
          <div className="flex items-center gap-2">
            {filterTabs}
            {folderFilter}
            {refreshButton}
          </div>
        }
      />
      {recommendations.length > 0 ? (
        grid
      ) : (
        <EmptyState
          icon={<Sparkles className="h-10 w-10 text-muted-foreground" />}
          title="Add a few titles to your list to unlock picks made for you"
          action={emptyAction ?? <Button onClick={() => navigate("/movies")}>Browse films</Button>}
        />
      )}
    </>
  );
}
