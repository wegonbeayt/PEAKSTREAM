import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { Check } from "lucide-react";
import { Button } from "@fishy/ui";
import type { TasteGenre } from "@/features/catalog/taste";
import { useDragScroll } from "./useDragScroll";

/** Mountain outlines on a 200 by 100 grid: the whole peak, then its lit side. */
const PEAKS = [
  ["M0 100 38 62 58 70 96 2 128 46 146 38 200 100Z", "M96 2 128 46 146 38 200 100H118L104 54Z"],
  ["M0 100 44 54 66 60 104 2 134 52 158 60 200 100Z", "M104 2 134 52 158 60 200 100H112L120 58Z"],
  ["M0 100 30 74 72 34 84 40 100 2 140 58 200 100Z", "M100 2 140 58 200 100H108L96 52Z"]
] as const;
/** Genres without any taste yet are still foothills that can be tapped. */
const LOWEST = 0.1;

interface TasteRangeProps {
  genres: readonly TasteGenre[];
  onToggle: (slug: string) => void;
}

/** The viewer's taste as a mountain range. Tapping a genre raises or lowers its peak. */
export function TasteRange({ genres, onToggle }: TasteRangeProps) {
  const rangeRef = useRef<HTMLDivElement>(null);
  const dragHandlers = useDragScroll();

  // A phone shows a third of the range, so start at the viewer's highest peak.
  useLayoutEffect(() => {
    const range = rangeRef.current;
    const heights = genres.map(({ height }) => height);
    const highest = Math.max(...heights);
    const peak = range?.firstElementChild?.children[heights.indexOf(highest)];
    if (!range || highest === 0 || !(peak instanceof HTMLElement)) return;
    range.scrollLeft = peak.offsetLeft - (range.clientWidth - peak.offsetWidth) / 2;
  }, []);

  return (
    <div
      ref={rangeRef}
      {...dragHandlers}
      role="group"
      aria-label="Genres you like"
      className="no-scrollbar relative overflow-x-auto"
    >
      {/* Cut off here, so the last slope does not make the range scroll. */}
      <div
        className="flex min-w-[calc(var(--peaks)*5rem)] overflow-hidden md:min-w-[calc(var(--peaks)*4rem)]"
        style={{ "--peaks": genres.length } as CSSProperties}
      >
        {genres.map((genre, index) => {
          const [outline, litSide] = PEAKS[index % PEAKS.length]!;
          const raised = genre.height > 0;
          return (
            <Button
              key={genre.slug}
              variant="ghost"
              aria-pressed={genre.chosen}
              onClick={() => onToggle(genre.slug)}
              className="group/peak relative h-54 min-w-0 flex-1 flex-col justify-end gap-1 rounded-none px-1 pb-3 whitespace-normal hover:bg-transparent dark:hover:bg-transparent"
            >
              <svg
                viewBox="0 0 200 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute bottom-17 left-1/2 h-36! w-[185%]! -translate-x-1/2 overflow-visible"
              >
                <g
                  className="transition-transform duration-700 ease-out"
                  style={{
                    transform: `scaleY(${LOWEST + (1 - LOWEST) * genre.height})`,
                    transformOrigin: "50% 100%"
                  }}
                >
                  <path
                    d={outline}
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                    className={`fill-card transition-[stroke] duration-300 ${
                      genre.chosen
                        ? "stroke-primary stroke-2"
                        : "stroke-foreground/35 group-hover/peak:stroke-foreground/80"
                    }`}
                  />
                  <path
                    d={litSide}
                    className={`transition-[fill] duration-300 ${
                      genre.chosen
                        ? "fill-primary"
                        : raised
                          ? "fill-foreground/25"
                          : "fill-foreground/8"
                    }`}
                  />
                </g>
              </svg>
              <span
                className={`flex min-h-8 items-center gap-1 text-center text-xs leading-tight font-semibold ${
                  raised
                    ? "text-foreground"
                    : "text-muted-foreground group-hover/peak:text-foreground"
                }`}
              >
                {genre.chosen ? <Check className="size-3.5!" aria-hidden="true" /> : null}
                {genre.label}
              </span>
              <span className="h-4 text-[0.6875rem] font-normal text-muted-foreground tabular-nums">
                {genre.titles > 0
                  ? `${genre.titles} ${genre.titles === 1 ? "title" : "titles"}`
                  : null}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
