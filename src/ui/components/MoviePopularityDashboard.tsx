import { useQuery } from "convex/react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { api } from "../../../convex/_generated/api";

function RankMovement({
  change,
  wasRanked,
  hasBaseline,
  period
}: {
  change: number | null;
  wasRanked: boolean;
  hasBaseline: boolean;
  period: "7-day" | "30-day";
}) {
  if (!hasBaseline) {
    return <span className="text-muted-foreground">Collecting</span>;
  }
  if (!wasRanked) {
    return (
      <span className="whitespace-nowrap text-[0.625rem] text-muted-foreground">
        Entered Top 20
      </span>
    );
  }
  if (change === null) {
    return <span className="text-muted-foreground">Unavailable</span>;
  }
  if (change === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Minus className="size-3" aria-hidden="true" />
        No change
      </span>
    );
  }

  const rising = change > 0;
  const places = Math.abs(change);
  return (
    <span
      className="inline-flex items-center gap-1 text-foreground"
      aria-label={`${rising ? "Up" : "Down"} ${places} places over the last ${period}`}
    >
      {rising ? (
        <ArrowUp className="size-3" aria-hidden="true" />
      ) : (
        <ArrowDown className="size-3" aria-hidden="true" />
      )}
      {places}
    </span>
  );
}

export function MoviePopularityDashboard() {
  const ranking = useQuery(api.domains.catalog.moviePopularity.getDailyRanking, {});

  return (
    <aside
      aria-label="TMDB worldwide movie popularity"
      className="w-full max-w-105 rounded-xl border border-foreground/12 bg-background/65 p-4 shadow-lg backdrop-blur-xl sm:p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-[0.625rem]">TMDB global popularity</p>
          <p className="mt-1 text-xs text-muted-foreground">
            TMDB /movie/popular · daily snapshots
          </p>
        </div>
        <div className="shrink-0 text-right text-[0.625rem] leading-4 text-muted-foreground">
          <p>7-day</p>
          <p>30-day</p>
        </div>
      </div>

      {ranking === undefined ? (
        <p className="py-2 text-xs text-muted-foreground" role="status">
          Loading TMDB popularity history.
        </p>
      ) : ranking === null ? (
        <p className="py-2 text-xs text-muted-foreground" role="status">
          Collecting the first TMDB popularity snapshot.
        </p>
      ) : (
        <div className="space-y-2.5">
          {ranking.movies.map((movie) => (
            <div
              key={movie.tmdbId}
              className="grid grid-cols-[1.5rem_minmax(0,1fr)_4.5rem_4.5rem] items-center gap-2 text-xs"
            >
              <span className="font-semibold tabular-nums text-foreground/70">{movie.rank}</span>
              <span className="truncate font-medium" title={movie.title}>
                {movie.title}
              </span>
              <RankMovement
                change={movie.weeklyRankChange}
                wasRanked={movie.weeklyWasRanked}
                hasBaseline={ranking.hasWeeklyBaseline}
                period="7-day"
              />
              <RankMovement
                change={movie.monthlyRankChange}
                wasRanked={movie.monthlyWasRanked}
                hasBaseline={ranking.hasMonthlyBaseline}
                period="30-day"
              />
            </div>
          ))}
          <p className="border-t border-foreground/10 pt-2 text-[0.625rem] leading-4 text-muted-foreground">
            Updated{" "}
            {new Intl.DateTimeFormat(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "UTC"
            }).format(new Date(ranking.capturedAt))}{" "}
            UTC · Rank movement, not viewing figures.
          </p>
        </div>
      )}
    </aside>
  );
}
