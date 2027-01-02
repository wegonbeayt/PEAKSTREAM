import { useLayoutEffect, useRef, useState } from "react";
import { Check, Play } from "lucide-react";
import { Button } from "@fishy/ui";
import { FRANCHISES, followOrder } from "@/features/collections/franchises";
import { useFranchise } from "@/features/collections/useFranchise";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import type { ContentCard, ContentType } from "@content/contentMetadata";
import { ContentModal } from "./ContentModal";
import { SectionHeading, SegmentedControl } from "./UXPrimitives";
import { useNearViewport } from "./useNearViewport";

const count = (items: readonly ContentCard[], type: ContentType, noun: string) => {
  const total = items.filter((item) => item.type === type).length;
  if (total === 0) return null;
  return `${total} ${total === 1 && type === "movie" ? "film" : noun}`;
};

/** A franchise in release order. It opens where the viewer is and offers the next title. */
export function FranchisePanel({ type, onPlay }: { type: ContentType; onPlay: PlayHandler }) {
  const { ref, near } = useNearViewport<HTMLElement>();
  const { slug, setSlug, titles, history } = useFranchise(type, near);
  const [opened, setOpened] = useState<ContentCard>();
  const listRef = useRef<HTMLOListElement>(null);

  const items = titles?.items ?? [];
  const { states, watched, next } = followOrder(items, history);
  const upNext = items[next];
  const nextState = states[next];

  // Long franchises open at the viewer's place. Only the list scrolls, never the page.
  useLayoutEffect(() => {
    const list = listRef.current;
    const first = list?.firstElementChild;
    const row = list?.children[next];
    if (!(first instanceof HTMLElement) || !(row instanceof HTMLElement)) return;
    list!.scrollTop = row.offsetTop - first.offsetTop;
    list!.scrollLeft = row.offsetLeft - first.offsetLeft;
  }, [titles?.slug]);

  if (titles === null || (titles && !upNext)) return null;

  const playNext = () => {
    if (!upNext?.tmdbId) return;
    const progress = history.find(({ _id }) => _id === upNext._id);
    const isSeries = upNext.type === "tv";
    onPlay(
      upNext.tmdbId,
      isSeries ? (progress?.seasonNumber ?? 1) : undefined,
      isSeries ? (progress?.episodeNumber ?? 1) : undefined,
      undefined,
      undefined,
      upNext.type
    );
  };

  return (
    <section ref={ref} className="page-shell-wide py-6 sm:py-9">
      <SectionHeading title="Franchises in order" />
      <div className="mb-4">
        <SegmentedControl
          label="Choose a franchise"
          value={slug ?? ""}
          options={FRANCHISES[type].map((franchise) => ({
            value: franchise.slug,
            label: franchise.name
          }))}
          onChange={setSlug}
        />
      </div>

      {titles && upNext ? (
        <div className="relative grid overflow-hidden rounded-xl bg-card lg:h-125 lg:grid-cols-[minmax(0,1fr)_25rem]">
          {titles.backdropUrl ? (
            <img
              key={titles.backdropUrl}
              src={titles.backdropUrl}
              alt=""
              className="absolute inset-x-0 top-0 h-72 w-full object-cover object-[center_25%] lg:h-full"
            />
          ) : null}
          <div className="absolute inset-x-0 top-0 h-72 bg-linear-to-t from-card via-card/75 to-transparent lg:h-full lg:bg-linear-to-r lg:from-background/95 lg:via-background/45" />

          <div className="relative flex min-h-72 flex-col justify-end p-5 sm:p-7 lg:p-9">
            <h3 className="title-display text-[clamp(2rem,4vw,3.75rem)]">
              {FRANCHISES[type].find((franchise) => franchise.slug === titles.slug)?.name}
            </h3>
            <p className="mt-3 text-sm font-medium text-foreground/80">
              {[count(items, "movie", "films"), count(items, "tv", "series")]
                .filter(Boolean)
                .join(", ")}
              , {items[0]?.year} to {items.at(-1)?.year}
            </p>
            {watched > 0 ? (
              <div className="mt-4 max-w-72">
                <p className="mb-2 text-[0.8125rem] font-semibold">
                  {watched} of {items.length} watched
                </p>
                <div className="media-progress">
                  <span style={{ width: `${(watched / items.length) * 100}%` }} />
                </div>
              </div>
            ) : null}
            <Button
              className="play-control mt-6 h-12 max-w-full gap-2.5 self-start px-6 text-base font-semibold hover:bg-primary/90"
              onClick={playNext}
            >
              <Play className="size-4.5 fill-current" />
              <span className="truncate">
                {nextState === "started" ? "Continue" : watched > 0 ? "Next:" : "Start with"}{" "}
                {upNext.title}
              </span>
            </Button>
          </div>

          <ol
            ref={listRef}
            className="no-scrollbar relative flex gap-3 overflow-x-auto p-5 pt-1 sm:px-7 lg:m-4 lg:block lg:max-h-117 lg:self-end lg:overflow-x-hidden lg:overflow-y-auto lg:rounded-xl lg:border lg:border-foreground/12 lg:bg-background/70 lg:p-2 lg:backdrop-blur-md"
          >
            {items.map((item, index) => (
              <li key={item._id} className="w-36 shrink-0 lg:w-auto">
                <Button
                  variant="ghost"
                  aria-haspopup="dialog"
                  onClick={() => setOpened(item)}
                  className={`h-auto w-full flex-col items-start justify-start gap-2 rounded-lg! p-0 text-left whitespace-normal lg:flex-row lg:items-center lg:gap-3 lg:p-2 ${
                    index === next ? "lg:bg-foreground/10" : ""
                  }`}
                >
                  <span className="relative aspect-video w-full shrink-0 overflow-hidden rounded-md bg-muted lg:w-26">
                    <img
                      src={item.backdropUrl ?? item.posterUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full object-cover ${states[index] === "watched" ? "opacity-50" : ""}`}
                    />
                    {states[index] === "watched" ? (
                      <span className="absolute inset-0 grid place-items-center">
                        <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-3.5!" aria-hidden="true" />
                        </span>
                      </span>
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[0.8125rem] leading-snug font-semibold">
                      {index + 1}. {item.title}
                    </span>
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                      {item.year}
                      {states[index] === "watched"
                        ? ", watched"
                        : states[index] === "started"
                          ? ", in progress"
                          : ""}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="poster-skeleton h-110 rounded-xl lg:h-125" aria-hidden="true" />
      )}

      {opened ? (
        <ContentModal
          key={opened._id}
          content={opened}
          isOpen
          onClose={() => setOpened(undefined)}
          onPlay={onPlay}
        />
      ) : null}
    </section>
  );
}
