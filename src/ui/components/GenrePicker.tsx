import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@fishy/ui";
import { useGenreArtwork } from "@/features/catalog/queries/useTypeFront";
import type { TasteGenre } from "@/features/catalog/taste";
import type { ContentType } from "@content/contentMetadata";
import { SectionHeading } from "./UXPrimitives";
import { useDragScroll } from "./useDragScroll";
import { useNearViewport } from "./useNearViewport";
import { useRailScroll } from "./useRailScroll";

interface GenrePickerProps {
  type: ContentType;
  genres: readonly TasteGenre[];
  onToggle: (slug: string) => void;
  onReset: () => void;
}

/** Genres as artwork to choose from. What the viewer watches most comes first. */
export function GenrePicker({ type, genres, onToggle, onReset }: GenrePickerProps) {
  // Sorted once, so a card does not move away when it is chosen.
  const [order] = useState(() =>
    [...genres].sort((left, right) => right.height - left.height).map(({ slug }) => slug)
  );
  const { ref, near } = useNearViewport<HTMLElement>();
  const artwork = useGenreArtwork(type, genres, near);
  const { scrollRef, updateEdges, arrows } = useRailScroll("genres", genres.length);
  const dragHandlers = useDragScroll();

  return (
    <section ref={ref} className="page-shell-wide py-6 sm:py-9">
      <SectionHeading
        eyebrow="Your taste"
        title="Pick your genres"
        actions={
          <>
            {genres.some(({ chosen }) => chosen) ? (
              <Button variant="ghost" size="sm" onClick={onReset}>
                Reset
              </Button>
            ) : null}
            {arrows}
          </>
        }
      />
      <div
        ref={scrollRef}
        onScroll={updateEdges}
        {...dragHandlers}
        role="group"
        aria-label="Genres you like"
        className="no-scrollbar -mx-2 flex cursor-grab gap-3 overflow-x-auto px-2 py-1.5 select-none active:cursor-grabbing sm:gap-4"
      >
        {order.map((slug) => {
          const genre = genres.find((item) => item.slug === slug)!;
          const imageUrl = artwork?.[slug];
          return (
            <Button
              key={slug}
              variant="ghost"
              aria-pressed={genre.chosen}
              onClick={() => onToggle(slug)}
              className={`group/genre relative aspect-video h-auto w-44 items-end justify-start overflow-hidden rounded-xl! border-0 bg-card p-0 sm:w-60 ${
                genre.chosen ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""
              }`}
            >
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/genre:scale-[1.03]"
                />
              ) : artwork ? null : (
                <span className="poster-skeleton absolute! inset-0" />
              )}
              <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/25 to-transparent" />
              <span className="relative truncate p-3 text-sm font-bold text-white sm:p-4 sm:text-base">
                {genre.label}
              </span>
              <span
                className={`absolute top-2.5 right-2.5 grid size-8 place-items-center rounded-full transition-colors ${
                  genre.chosen
                    ? "bg-primary text-primary-foreground"
                    : "border border-white/25 bg-black/50 text-white group-hover/genre:bg-black/80"
                }`}
              >
                {genre.chosen ? <Check /> : <Plus />}
              </span>
            </Button>
          );
        })}
      </div>
    </section>
  );
}
