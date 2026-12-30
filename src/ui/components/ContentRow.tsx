import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@fishy/ui";
import { MovieCard } from "./MovieCard";
import { SectionHeading, SegmentedControl } from "./UXPrimitives";
import { useDragScroll } from "./useDragScroll";
import { useRailScroll } from "./useRailScroll";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import type { ContentCard, ContentType } from "@content/contentMetadata";

interface WatchHistoryFields {
  progress?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  completed?: boolean;
  source?: string;
  dub?: boolean;
}

interface ContentRowProps {
  title: string;
  content: Array<ContentCard & WatchHistoryFields>;
  onPlay?: PlayHandler;
  viewAllHref?: string;
  /** Shows the top ten as posters with large rank numerals. */
  ranked?: boolean;
  /** Replaces the built-in film/series filter for rows that filter at the source. */
  filter?: ReactNode;
  description?: string;
  emptyMessage?: string;
}

const TYPE_FILTERS = [
  { value: "all", label: "All" },
  { value: "movie", label: "Films" },
  { value: "tv", label: "Series" }
] as const;

export function ContentRow({
  title,
  content,
  onPlay,
  viewAllHref,
  ranked = false,
  filter,
  description,
  emptyMessage
}: ContentRowProps) {
  const navigate = useNavigate();
  const [type, setType] = useState<"all" | ContentType>("all");

  const hasBothTypes =
    content.some((item) => item.type === "movie") && content.some((item) => item.type === "tv");
  const matching =
    type === "all" || !hasBothTypes ? content : content.filter((item) => item.type === type);
  const items = ranked ? matching.slice(0, 10) : matching;

  const { scrollRef, updateEdges, arrows } = useRailScroll(title, items.length);
  const dragHandlers = useDragScroll({ glide: true });

  if (content.length === 0 && !filter && !emptyMessage) return null;

  return (
    <section data-fishy-content-row className="py-6 sm:py-9">
      <div className="page-shell-wide">
        <SectionHeading
          title={
            viewAllHref ? (
              <Button
                variant="ghost"
                className="h-auto max-w-full p-0 text-[length:inherit] leading-[inherit] font-[inherit] tracking-[inherit] hover:bg-transparent dark:hover:bg-transparent"
                onClick={() => navigate(viewAllHref)}
                aria-label={`View all ${title}`}
              >
                <span className="truncate">{title}</span>
              </Button>
            ) : (
              title
            )
          }
          actions={
            <>
              {viewAllHref ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate(viewAllHref)}
                  aria-label={`View all ${title}`}
                  className="text-[0.8125rem] font-semibold text-muted-foreground hover:text-foreground"
                >
                  View all
                </Button>
              ) : null}
              {filter ??
                (hasBothTypes ? (
                  <SegmentedControl
                    label={`Filter ${title}`}
                    value={type}
                    options={TYPE_FILTERS}
                    onChange={(next) => {
                      setType(next);
                      scrollRef.current?.scrollTo({ left: 0 });
                    }}
                  />
                ) : null)}
              {arrows}
            </>
          }
        />

        {description ? (
          <p className="mb-4 max-w-4xl text-xs leading-5 text-muted-foreground">{description}</p>
        ) : null}

        <div
          ref={scrollRef}
          onScroll={updateEdges}
          {...(ranked ? dragHandlers : undefined)}
          className={`no-scrollbar -mx-2 flex gap-4 overflow-x-auto px-2 pb-1 sm:gap-5 ${ranked ? "cursor-grab active:cursor-grabbing" : "snap-x scroll-px-2"}`}
        >
          {items.length === 0 && emptyMessage ? (
            <p className="py-4 text-sm text-muted-foreground" role="status">
              {emptyMessage}
            </p>
          ) : null}
          {items.length === 0 && !emptyMessage
            ? Array.from({ length: 5 }, (_, index) => (
                <div
                  key={index}
                  className="poster-skeleton mb-13 aspect-video w-[72vw] max-w-95 shrink-0 rounded-xl sm:w-80 xl:w-95"
                />
              ))
            : null}
          {items.map((item, index) =>
            ranked ? (
              <div
                key={item._id}
                className={`relative shrink-0 ${index === 9 ? "pl-40" : "pl-24"}`}
              >
                <span
                  className="rank-numeral absolute bottom-15 left-0 select-none"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <MovieCard content={item} onPlay={onPlay} />
              </div>
            ) : (
              <MovieCard key={item._id} content={item} onPlay={onPlay} shape="landscape" />
            )
          )}
        </div>
      </div>
    </section>
  );
}
