import { useEffect, useRef, useState } from "react";
import type { ContentType } from "@content/contentMetadata";
import { useContentDetail } from "@/features/catalog/queries/useContent";

interface TitleLogoProps {
  tmdbId: string;
  type: ContentType;
  /** Keeps the logo clear of the card's action buttons. */
  hasActions?: boolean;
}

/** Official title logo over landscape artwork. Loads once the card is on screen. */
export function TitleLogo({ tmdbId, type, hasActions = false }: TitleLogoProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { detail } = useContentDetail(tmdbId, type, visible, false);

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
