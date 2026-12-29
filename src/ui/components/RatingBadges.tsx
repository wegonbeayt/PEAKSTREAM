import { Badge } from "@fishy/ui";
import type { ExternalRatings } from "@fishy/providers/api";

export function RatingBadges({ ratings }: { ratings: ExternalRatings & { tmdb?: number } }) {
  const { tmdb, imdb, metacritic, rottenTomatoes } = ratings;
  const badges = [
    { logo: "tmdb", name: "TMDB", value: tmdb ? tmdb.toFixed(1) : undefined },
    { logo: "imdb", name: "IMDb", value: imdb ? imdb.toFixed(1) : undefined },
    { logo: "metacritic", name: "Metacritic", value: metacritic?.toString() },
    {
      logo: "rotten-tomatoes",
      name: "Rotten Tomatoes",
      value: rottenTomatoes === undefined ? undefined : `${rottenTomatoes}%`
    }
  ].filter((badge) => badge.value !== undefined);
  if (!badges.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {badges.map(({ logo, name, value }) => (
        <Badge
          key={logo}
          variant="outline"
          title={name}
          className="h-7 gap-1.5 border-foreground/20 bg-background/40 px-3 text-[0.8125rem] font-bold tabular-nums"
        >
          <img src={`/ratings/${logo}.svg`} alt={name} className="h-3.5 w-auto" />
          {value}
        </Badge>
      ))}
    </div>
  );
}
