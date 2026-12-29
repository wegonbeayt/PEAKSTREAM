import { useState } from "react";
import { Play } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { TMDBItem } from "@/features/catalog/queries/useContent";
import { ContentModal } from "./ContentModal";
import { TitleCard } from "./TitleCard";
import { Button } from "@fishy/ui";
import { buildWatchPath } from "@/shared/navigation/watchNavigation";
import { isBlockedContent } from "@/features/catalog/model/contentPolicy";

interface SearchCardProps {
  item: TMDBItem;
}

export function SearchCard({ item }: SearchCardProps) {
  if (isBlockedContent({ tmdbId: item.tmdbId, type: item.type })) return null;

  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    navigate(buildWatchPath({ tmdbId: String(item.tmdbId), type: item.type }));
  };

  const handleCardClick = () => setShowModal(true);

  return (
    <>
      <div
        data-fishy-content-card
        className="group/card focus-ring relative w-full min-w-0 cursor-pointer rounded-xl select-none"
        onClick={handleCardClick}
        tabIndex={0}
        role="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="Enter Space"
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleCardClick();
          }
        }}
        aria-label={`${item.title} (${item.year})`}
      >
        <TitleCard
          title={item.title}
          type={item.type}
          imageUrl={item.posterUrl}
          year={item.year}
          score={item.voteAverage}
          actions={
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-linear-to-t from-black/75 to-transparent p-3 pt-12 transition-opacity duration-200 md:opacity-0 md:group-hover/card:opacity-100 md:group-focus-within/card:opacity-100">
              <Button
                size="icon"
                className="play-control max-md:size-11"
                onClick={handlePlay}
                aria-label={`Play ${item.title}`}
              >
                <Play className="ml-0.5 fill-current" />
              </Button>
            </div>
          }
        />
      </div>

      {showModal && (
        <ContentModal
          content={{
            _id: `tmdb:${item.type}:${item.tmdbId}` as import("@content/contentMetadata").ContentId,
            title: item.title,
            type: item.type,
            year: item.year,
            posterUrl: item.posterUrl,
            tmdbId: String(item.tmdbId),
            voteAverage: item.voteAverage
          }}
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          onPlay={(
            tmdbId: string,
            season?: number,
            episode?: number,
            provider?: string,
            dub?: boolean,
            type?: any
          ) =>
            navigate(
              buildWatchPath({
                tmdbId,
                type: type ?? item.type,
                season,
                episode,
                provider,
                dub
              })
            )
          }
        />
      )}
    </>
  );
}
