import { useState } from "react";
import type { MoviePopularityFeeds } from "@/features/catalog/queries/useContent";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import { ContentRow } from "@/ui/components/ContentRow";
import { SegmentedControl } from "@/ui/components/UXPrimitives";

type PopularityFeed = keyof MoviePopularityFeeds;

const FEEDS: Array<{ value: PopularityFeed; label: string; title: string }> = [
  { value: "trending", label: "Trending this week", title: "Trending movies this week" },
  { value: "popular", label: "Popular", title: "Popular movies worldwide" },
  { value: "upcoming", label: "Upcoming", title: "Upcoming popular movies" }
];

const SOURCE_NOTE =
  "Source: TMDB. PeakStream fetches this feed when the home page loads; TMDB does not publish a fixed update schedule or verified streaming-view counts. PeakStream watch history is not used.";

export function MoviePopularityRow({
  feeds,
  onPlay
}: {
  feeds: MoviePopularityFeeds;
  onPlay: PlayHandler;
}) {
  const [selectedFeed, setSelectedFeed] = useState<PopularityFeed>("trending");
  const active = FEEDS.find((feed) => feed.value === selectedFeed) ?? FEEDS[0]!;

  return (
    <ContentRow
      title={active.title}
      content={feeds[selectedFeed]}
      onPlay={onPlay}
      ranked
      description={SOURCE_NOTE}
      emptyMessage="No movies are currently listed in this TMDB feed."
      filter={
        <SegmentedControl
          label="Movie popularity feed"
          value={selectedFeed}
          options={FEEDS}
          onChange={setSelectedFeed}
        />
      }
    />
  );
}
