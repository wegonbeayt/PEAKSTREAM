import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Pencil, X } from "lucide-react";
import { Button, toast } from "@fishy/ui";
import { MovieCard } from "./MovieCard";
import { SectionHeading } from "./UXPrimitives";
import { useRailScroll } from "./useRailScroll";
import { useRemoveFromHistory } from "@/features/library/useWatchHistory";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import type { ContentId, WatchHistoryItemMeta } from "@content/contentMetadata";

const TITLE = "Continue watching";
const FILM_FINISHED_PERCENT = 95;

interface ContinueWatchingRowProps {
  content: WatchHistoryItemMeta[];
  onPlay: PlayHandler;
  viewAllHref?: string;
}

/** Started titles as posters, with time left and a mode for removing them. */
export function ContinueWatchingRow({ content, onPlay, viewAllHref }: ContinueWatchingRowProps) {
  const navigate = useNavigate();
  const removeFromHistory = useRemoveFromHistory();
  const [editing, setEditing] = useState(false);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<ContentId>>(new Set());

  const items = content.filter(
    (item) =>
      !removedIds.has(item._id) &&
      item.progress > 0 &&
      (item.type === "tv" || item.progress < FILM_FINISHED_PERCENT)
  );
  const { scrollRef, updateEdges, arrows } = useRailScroll(TITLE, items.length);

  if (items.length === 0) return null;

  const handleRemove = async (item: WatchHistoryItemMeta) => {
    try {
      await removeFromHistory(item._id);
      setRemovedIds((current) => new Set(current).add(item._id));
      toast.success("Removed from Continue watching");
    } catch {
      toast.error("Failed to remove");
    }
  };

  return (
    <section data-fishy-content-row className="py-6 sm:py-9">
      <div className="page-shell-wide">
        <SectionHeading
          title={TITLE}
          actions={
            <>
              {viewAllHref ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate(viewAllHref)}
                  aria-label={`View all ${TITLE}`}
                  className="text-[0.8125rem] font-semibold text-muted-foreground hover:text-foreground"
                >
                  View all
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="icon-sm"
                className="border-foreground/16 max-md:size-11"
                aria-pressed={editing}
                aria-label={editing ? "Finish editing" : `Edit ${TITLE}`}
                onClick={() => setEditing(!editing)}
              >
                {editing ? <Check /> : <Pencil />}
              </Button>
              {arrows}
            </>
          }
        />

        <div
          ref={scrollRef}
          onScroll={updateEdges}
          className="no-scrollbar -mx-2 flex snap-x scroll-px-2 gap-4 overflow-x-auto px-2 pb-1 sm:gap-5"
        >
          {items.map((item) => (
            <div key={item._id} className="relative shrink-0 snap-start">
              <MovieCard content={item} onPlay={onPlay} />
              {editing ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="round-control absolute top-2.5 right-2.5 z-10 max-md:size-11"
                  aria-label={`Remove ${item.title} from ${TITLE}`}
                  onClick={() => void handleRemove(item)}
                >
                  <X />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
