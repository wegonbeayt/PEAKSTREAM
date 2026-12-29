import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@fishy/ui";

/** Previous and next buttons for a horizontally scrolling rail. */
export function useRailScroll(label: string, itemCount: number) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const updateEdges = () => {
    const rail = scrollRef.current;
    if (!rail) return;
    const start = rail.scrollLeft <= 4;
    const end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
    setEdges((old) => (old.start === start && old.end === end ? old : { start, end }));
  };

  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [itemCount]);

  const scroll = (direction: -1 | 1) => {
    const rail = scrollRef.current;
    rail?.scrollBy({ left: direction * rail.clientWidth * 0.8, behavior: "smooth" });
  };

  const arrows = (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className="hidden border-foreground/16 disabled:opacity-35 md:inline-flex"
        disabled={edges.start}
        onClick={() => scroll(-1)}
        aria-label={`Scroll ${label} left`}
      >
        <ChevronLeft />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className="hidden border-foreground/16 disabled:opacity-35 md:inline-flex"
        disabled={edges.end}
        onClick={() => scroll(1)}
        aria-label={`Scroll ${label} right`}
      >
        <ChevronRight />
      </Button>
    </>
  );

  return { scrollRef, updateEdges, arrows };
}
