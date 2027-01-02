import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@fishy/ui";
import { useTaste, useTastePicks, useTypeHero } from "@/features/catalog/queries/useTypeFront";
import { useTrendingTopTen } from "@/features/catalog/queries/useTrendingTopTen";
import { NEW_ROW, TYPE_ROWS } from "@/features/collections/collections";
import { CollectionRow } from "@/features/collections/CollectionRows";
import { useContinueWatching } from "@/features/library/useWatchHistory";
import { useAppSettings } from "@/features/settings/useAppSettings";
import { MOVIE_GENRES, TV_GENRES } from "@/shared/config/mediaGenres";
import type { PlayHandler } from "@/shared/navigation/watchNavigation";
import type { ContentType } from "@content/contentMetadata";
import { ContentRow } from "./ContentRow";
import { ContinueWatchingRow } from "./ContinueWatchingRow";
import { FranchisePanel } from "./FranchisePanel";
import { GenrePicker } from "./GenrePicker";
import { Hero } from "./Hero";
import { TypeMark } from "./UXPrimitives";

/** The page's own name over its hero, with a shortcut to every genre. */
function PageBar({ type, title }: { type: ContentType; title: string }) {
  const genres = type === "movie" ? MOVIE_GENRES : TV_GENRES;
  return (
    <div className="page-shell-wide absolute inset-x-0 top-4 z-10 flex items-center gap-4 md:top-23">
      <h1 className="title-display flex items-center gap-[0.35em] text-[clamp(2rem,3.2vw,3rem)]">
        <TypeMark type={type} className="h-[0.7em] w-auto shrink-0" />
        {title}
      </h1>
      <DropdownMenu>
        <DropdownMenuTrigger className="round-control inline-flex h-10 items-center gap-1.5 px-4 text-[0.8125rem] font-semibold max-md:h-11">
          Genres
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={10} className="grid w-80 grid-cols-2">
          {genres
            .filter(({ slug }) => slug !== "all")
            .map(({ slug, label, href }) => (
              <DropdownMenuItem key={slug} render={<Link to={href} />}>
                {label}
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

interface TypeFrontProps {
  type: ContentType;
  title: string;
  onPlay: PlayHandler;
}

/** What opens the Films and Series pages: a hero, the viewer's taste, and rows of that type only. */
export function TypeFront({ type, title, onPlay }: TypeFrontProps) {
  const { settings } = useAppSettings();
  const { taste, basis, toggleGenre, clearGenres } = useTaste(type);
  const { picks, because } = useTastePicks(type, basis);
  const hero = useTypeHero(type, picks);
  const continueWatching = useContinueWatching(settings.showContinueWatchingRow, 100).filter(
    (item) => item.type === type
  );
  const trending = useTrendingTopTen();
  const noun = title.toLowerCase();
  const bar = <PageBar type={type} title={title} />;

  return (
    <>
      {hero?.length ? (
        <Hero
          contents={hero}
          onPlay={onPlay}
          autoPlayTrailer={settings.autoPlayTrailers}
          page={{ type, bar }}
        />
      ) : (
        // Keeps the hero's place while it loads, and only the page name when TMDB has no titles.
        <div
          className={`relative ${hero ? "h-24 md:h-40" : "h-[calc(100svh-9rem)] min-h-130 md:h-svh md:max-h-270"}`}
        >
          {bar}
        </div>
      )}

      <ContinueWatchingRow
        content={continueWatching.slice(0, 20)}
        onPlay={onPlay}
        viewAllHref="/history"
      />

      <GenrePicker type={type} genres={taste.genres} onToggle={toggleGenre} onReset={clearGenres} />

      <ContentRow
        // New picks start from the first one instead of wherever the row was scrolled to.
        key={picks?.map(({ card }) => card._id).join()}
        title={`${title} picked for you`}
        content={(picks ?? []).map(({ card, reason }) => ({ ...card, note: reason }))}
        onPlay={onPlay}
        shape="wide"
      />

      {because ? (
        <ContentRow title={because.reason} content={because.cards} onPlay={onPlay} />
      ) : null}

      <ContentRow
        title={`The Peak 10 ${noun} this week`}
        content={trending.byType[type]}
        onPlay={onPlay}
        ranked
      />

      <CollectionRow collection={NEW_ROW[type]} onPlay={onPlay} />
      <FranchisePanel type={type} onPlay={onPlay} />
      {TYPE_ROWS[type].map(([collection, shape]) => (
        <CollectionRow
          key={collection.slug}
          collection={collection}
          shape={shape}
          onPlay={onPlay}
        />
      ))}
    </>
  );
}
