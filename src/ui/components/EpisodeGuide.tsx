import { Play } from "lucide-react";
import { Button } from "@fishy/ui";
import { useSeasonEpisodes } from "@/features/catalog/queries/useContent";
import { useGetProgress } from "@/features/library/useWatchProgress";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import type { ContentFeatured } from "@content/contentMetadata";

const SHOWN_EPISODES = 4;

interface EpisodeGuideProps {
  content: ContentFeatured;
  onPlay?: PlayHandler;
  onShowAll: () => void;
}

/** The next few episodes of the series in the hero, from where the viewer left off. */
export function EpisodeGuide({ content, onPlay, onShowAll }: EpisodeGuideProps) {
  const progress = useGetProgress(content._id);
  const seasonNumber = progress?.seasonNumber ?? 1;
  const { season } = useSeasonEpisodes(content.tmdbId, seasonNumber);
  const all = season?.episodes ?? [];
  const current = all.findIndex(({ episodeNumber }) => episodeNumber === progress?.episodeNumber);
  const start = Math.max(0, Math.min(current, all.length - SHOWN_EPISODES));
  const episodes = all.slice(start, start + SHOWN_EPISODES);

  if (episodes.length === 0) return null;

  return (
    <section
      aria-label={`Episodes of ${content.title}`}
      className="hidden w-95 shrink-0 rounded-xl border border-foreground/12 bg-background/70 p-2 backdrop-blur-md lg:block"
    >
      <div className="flex items-center justify-between gap-3 pt-1 pb-1.5 pl-2.5">
        <h3 className="text-sm font-bold">
          Season {seasonNumber}
          {current >= 0 ? (
            <span className="font-medium text-muted-foreground"> from where you left off</span>
          ) : null}
        </h3>
        <Button variant="ghost" size="sm" className="text-[0.8125rem]" onClick={onShowAll}>
          All episodes
        </Button>
      </div>
      <ol>
        {episodes.map((episode) => (
          <li key={episode.episodeNumber}>
            <Button
              variant="ghost"
              aria-label={`Play episode ${episode.episodeNumber}: ${episode.name}`}
              onClick={() =>
                content.tmdbId &&
                onPlay?.(
                  content.tmdbId,
                  seasonNumber,
                  episode.episodeNumber,
                  undefined,
                  undefined,
                  "tv"
                )
              }
              className="group/episode h-auto w-full justify-start gap-3 rounded-lg! p-2 text-left"
            >
              <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-muted">
                {episode.stillUrl ? (
                  <img src={episode.stillUrl} alt="" className="h-full w-full object-cover" />
                ) : null}
                <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition-opacity group-hover/episode:opacity-100 group-focus-visible/episode:opacity-100">
                  <Play className="fill-current" />
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8125rem] font-semibold">
                  {episode.episodeNumber}. {episode.name}
                </span>
                {episode.runtime ? (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {episode.runtime} min
                  </span>
                ) : null}
              </span>
            </Button>
          </li>
        ))}
      </ol>
    </section>
  );
}
