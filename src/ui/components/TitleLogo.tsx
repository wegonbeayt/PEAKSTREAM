import { useEffect, useRef, useState } from "react";
import type { ContentType } from "@content/contentMetadata";
import { useContentDetail } from "@/features/catalog/queries/useContent";

interface TitleLogoProps {
  tmdbId: string;
  type: ContentType;
  /** Keeps the logo clear of the card's action buttons. */
  hasActions?: boolean;
}

/** A card's details, loaded once it is on screen. */
function useVisibleDetail(tmdbId: string | undefined, type: ContentType) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const { detail, isLoading } = useContentDetail(tmdbId, type, visible, false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setVisible(true);
      observer.disconnect();
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return { ref, detail, settled: !tmdbId || (visible && !isLoading) };
}

/** Title and facts on a wide card, in place of a caption below it. */
export function WideCardTitle({
  tmdbId,
  type,
  title,
  year,
  note
}: {
  tmdbId?: string;
  type: ContentType;
  title: string;
  year?: number;
  note?: string;
}) {
  const { ref, detail, settled } = useVisibleDetail(tmdbId, type);
  const length = detail?.seasons
    ? `${detail.seasons} ${detail.seasons === 1 ? "season" : "seasons"}`
    : detail?.duration;

  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/40 to-transparent p-4 pt-20 text-white sm:p-5 sm:pt-24"
    >
      <div
        className={`max-w-[60%] transition-opacity duration-300 ${settled ? "opacity-100" : "opacity-0"}`}
      >
        {detail?.logoUrl ? (
          <img
            src={detail.logoUrl}
            alt=""
            className="h-12 w-full object-contain object-left-bottom sm:h-16"
          />
        ) : (
          <p className="line-clamp-2 text-lg leading-tight font-bold sm:text-xl">{title}</p>
        )}
        <p className="mt-2.5 line-clamp-2 text-[0.8125rem] font-medium text-white/80">
          {note ?? [length, year].filter(Boolean).join(", ")}
        </p>
      </div>
    </div>
  );
}

/** Official title logo over landscape artwork. Loads once the card is on screen. */
export function TitleLogo({ tmdbId, type, hasActions = false }: TitleLogoProps) {
  const { ref, detail } = useVisibleDetail(tmdbId, type);
  const [loaded, setLoaded] = useState(false);

  return (
    <div
      ref={ref}
      className={`pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent p-3.5 pt-12 transition-opacity duration-300 ${
        loaded ? "opacity-100" : "opacity-0"
      } ${hasActions ? "max-md:pb-16" : ""}`}
    >
      {detail?.logoUrl ? (
        <img
          src={detail.logoUrl}
          alt=""
          className={`h-10 w-3/5 object-contain object-left-bottom transition-transform duration-200 sm:h-14 ${
            hasActions
              ? "md:group-focus-within/card:-translate-y-10 md:group-hover/card:-translate-y-10"
              : ""
          }`}
          onLoad={() => setLoaded(true)}
        />
      ) : null}
    </div>
  );
}
