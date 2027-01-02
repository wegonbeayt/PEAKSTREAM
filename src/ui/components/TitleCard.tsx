import { useState, type ReactNode } from "react";
import type { ContentType } from "@content/contentMetadata";
import { MetaLine, ScoreLabel } from "./UXPrimitives";

/** `wide` is a large landscape card that carries its title and facts on the artwork. */
export type TitleCardShape = "poster" | "landscape" | "wide";

interface TitleCardProps {
  title: string;
  type: ContentType;
  imageUrl?: string;
  imageLoading?: boolean;
  shape?: TitleCardShape;
  year?: number;
  score?: number;
  progress?: number;
  minutesLeft?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  /** One line under the facts, such as why a title is suggested. */
  note?: string;
  logo?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
}

/** Artwork and caption shared by every title in the app. The parent owns the click target. */
export function TitleCard({
  title,
  type,
  imageUrl,
  imageLoading = false,
  shape = "poster",
  year,
  score,
  progress,
  minutesLeft,
  seasonNumber,
  episodeNumber,
  note,
  logo,
  badge,
  actions
}: TitleCardProps) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const displayTitle = title.trim() || "Title unavailable";
  const showImage = imageUrl && failedUrl !== imageUrl;
  const inProgress = progress !== undefined && progress > 0;
  const progressLabel =
    minutesLeft === undefined
      ? `${Math.round(progress ?? 0)}%`
      : minutesLeft > 0
        ? `${minutesLeft} min left`
        : "Finished";
  const typeLabel = type === "tv" ? "Series" : "Film";
  const episodeLabel =
    type === "tv" && seasonNumber && episodeNumber
      ? `S${String(seasonNumber).padStart(2, "0")}·E${String(episodeNumber).padStart(2, "0")}`
      : null;

  return (
    <>
      <div
        className={`relative overflow-hidden rounded-xl bg-card ${shape === "poster" ? "aspect-2/3" : "aspect-video"}`}
      >
        {imageLoading ? (
          <div className="poster-skeleton h-full w-full" />
        ) : showImage ? (
          <img
            src={imageUrl}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.03]"
            loading="lazy"
            decoding="async"
            onError={() => setFailedUrl(imageUrl)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted px-3 text-center">
            <span className="line-clamp-3 text-xs font-medium text-muted-foreground">{displayTitle}</span>
          </div>
        )}
        {logo}
        {badge ? <div className="absolute top-2.5 left-2.5">{badge}</div> : null}
        {actions}
        {inProgress ? (
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-foreground/20">
            <div className="h-full bg-primary" style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
        ) : null}
      </div>
      {shape === "wide" ? null : (
      <div className="mt-3 min-w-0 px-0.5">
        <h3 className="truncate text-sm leading-tight font-semibold tracking-normal" title={displayTitle}>
          {title}
        </h3>
        <MetaLine
          parts={
            inProgress
              ? [
                  <b className="font-bold text-foreground">{progressLabel}</b>,
                  episodeLabel,
                  typeLabel
                ]
              : [
                  score !== undefined && score > 0 ? <ScoreLabel score={score} /> : null,
                  year || null,
                  episodeLabel,
                  typeLabel
                ]
          }
        />
        {note ? <p className="mt-1 truncate text-xs text-foreground/80">{note}</p> : null}
      </div>
      )}
    </>
  );
}
