import type { ContentCard } from "@content/contentMetadata";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import { ContentRow } from "@/ui/components/ContentRow";

const SOURCE_NOTE =
  "Source: TMDB popular TV series. PeakStream fetches this feed when the home page loads; TMDB does not publish a fixed update schedule or verified streaming-view counts. PeakStream watch history is not used.";

export function SeriesPopularityRow({
  content,
  onPlay
}: {
  content: ContentCard[];
  onPlay: PlayHandler;
}) {
  return (
    <ContentRow
      title="Top 10 series"
      content={content}
      onPlay={onPlay}
      ranked
      description={SOURCE_NOTE}
      emptyMessage="No series are currently listed in this TMDB feed."
    />
  );
}
