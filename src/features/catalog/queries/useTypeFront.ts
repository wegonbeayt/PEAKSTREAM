import { useEffect, useMemo, useState } from "react";
import type { ContentFeatured, ContentType } from "@content/contentMetadata";
import { TMDB_GENRE_IDS } from "@fishy/providers/metadata/tmdb";
import { loadCards } from "@/features/collections/useCollection";
import { useBookmarks } from "@/features/library/useBookmark";
import { useMyWatchHistory } from "@/features/library/useWatchHistory";
import { readInterests, writeInterests } from "@/shared/storage/interestsStorage";
import {
  buildTaste,
  chooseArtwork,
  leadingGenres,
  rankPicks,
  type PickSource,
  type Taste,
  type TasteGenre,
  type TastePick
} from "../taste";
import { loadFeatured } from "./useContent";

const HERO_TITLES = 5;
const MAX_PICKS = 20;
const MIN_SIMILAR = 6;

interface PickBasis {
  taste: Taste;
  /** Watched and saved titles, which are not suggested again. */
  known: ReadonlySet<string>;
}

/** What the viewer's history, Watchlist, and chosen genres say about one type of title. */
export function useTaste(type: ContentType) {
  const history = useMyWatchHistory();
  const bookmarks = useBookmarks();
  const [interests, setInterests] = useState(readInterests);
  const taste = useMemo(
    () => buildTaste(type, history, bookmarks, interests),
    [type, history, bookmarks, interests]
  );

  // Picks follow the library as it was when the page opened. Otherwise saving a suggestion would
  // take it out of the row while the viewer is looking at it.
  const [opened] = useState({ history, bookmarks });
  const basis = useMemo<PickBasis>(
    () => ({
      taste: buildTaste(type, opened.history, opened.bookmarks, interests),
      known: new Set([...opened.history, ...opened.bookmarks].map(({ _id }) => _id))
    }),
    [type, opened, interests]
  );

  const save = (next: string[]) => {
    writeInterests(next);
    setInterests(next);
  };
  const toggleGenre = (slug: string) => {
    const key = `${type}:${slug}`;
    save(interests.includes(key) ? interests.filter((item) => item !== key) : [...interests, key]);
  };
  const clearGenres = () => save(interests.filter((item) => !item.startsWith(`${type}:`)));

  return { taste, basis, toggleGenre, clearGenres };
}

const loadGenre = (type: ContentType, query: string) =>
  loadCards(`/discover/${type}`, type, {
    sort_by: "popularity.desc",
    "vote_count.gte": 200,
    with_genres: TMDB_GENRE_IDS[type][query.toLowerCase()] ?? "",
    include_adult: "false"
  });

/** Titles similar to what the viewer knows, and popular ones in the genres they like most. */
async function loadSources(type: ContentType, taste: Taste) {
  const similar = taste.seeds.map(async (seed): Promise<PickSource> => ({
    ...seed,
    cards: await loadCards(`/${type}/${seed.tmdbId}/recommendations`, type)
  }));
  const popular = leadingGenres(taste).map(async (genre): Promise<PickSource> => ({
    reason: genre.chosen
      ? `Because you like ${genre.label}`
      : `Because you often pick ${genre.label}`,
    weight: genre.height * (genre.chosen ? 3 : 1.5),
    cards: await loadGenre(type, genre.query)
  }));
  return { similar: await Promise.all(similar), popular: await Promise.all(popular) };
}

/** A still for each genre card. Undefined while loading. */
export function useGenreArtwork(
  type: ContentType,
  genres: readonly TasteGenre[],
  enabled: boolean
) {
  const [artwork, setArtwork] = useState<Record<string, string>>();

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void Promise.all(
      genres.map(async ({ slug, label, query }) => ({
        slug,
        label,
        cards: await loadGenre(type, query)
      }))
    ).then((lists) => {
      if (active) setArtwork(chooseArtwork(lists));
    });
    return () => {
      active = false;
    };
  }, [type, enabled]);

  return artwork;
}

/** Suggestions with the reason for each. Empty without any taste, undefined while loading. */
export function useTastePicks(type: ContentType, { taste, known }: PickBasis) {
  const [sources, setSources] = useState<Awaited<ReturnType<typeof loadSources>>>();
  const signature = [
    ...taste.seeds.map(({ tmdbId }) => tmdbId),
    ...leadingGenres(taste).map(({ slug, chosen }) => `${slug}:${chosen}`)
  ].join();

  useEffect(() => {
    let active = true;
    void loadSources(type, taste).then((loaded) => {
      if (active) setSources(loaded);
    });
    return () => {
      active = false;
    };
  }, [type, signature]);

  return useMemo(() => {
    if (!sources) return { picks: undefined, because: undefined };
    const picks = rankPicks(taste, [...sources.similar, ...sources.popular], known, MAX_PICKS);
    // Each title appears in one row only.
    const shown = new Set([...known, ...picks.map(({ card }) => card._id)]);
    const because = sources.similar
      .map(({ reason, cards }) => ({ reason, cards: cards.filter(({ _id }) => !shown.has(_id)) }))
      .find(({ cards }) => cards.length >= MIN_SIMILAR);
    return { picks, because };
  }, [sources, taste, known]);
}

export interface HeroTitle extends ContentFeatured {
  /** Why the title is in the hero, in a few words. */
  lead?: string;
  reason?: string;
}

/**
 * The hero of the Films or Series page: the viewer's best pick, then this week's trending titles of
 * that type. Titles in the Home hero come last, so the pages do not open on the same one.
 */
export function useTypeHero(type: ContentType, picks: TastePick[] | undefined) {
  const [trending, setTrending] = useState<HeroTitle[]>();
  /** Chosen once per visit, so tapping genres further down does not start another trailer. */
  const [personal, setPersonal] = useState<HeroTitle | null>();

  useEffect(() => {
    let active = true;
    void Promise.all([loadCards(`/trending/${type}/week`, type), loadCards("/trending/all/week")])
      .then(([ranked, overall]) => {
        const onHome = new Set<string>(overall.slice(0, HERO_TITLES).map(({ _id }) => _id));
        const numbered = ranked.map((card, index) => ({ card, rank: index + 1 }));
        const lineup = [
          ...numbered.filter(({ card }) => !onHome.has(card._id)),
          ...numbered.filter(({ card }) => onHome.has(card._id))
        ].slice(0, HERO_TITLES);
        return Promise.all(
          lineup.map(async ({ card, rank }) => {
            const title = await loadFeatured(card);
            return title
              ? [
                  {
                    ...title,
                    lead: `No. ${rank} ${type === "movie" ? "film" : "series"} this week`
                  }
                ]
              : [];
          })
        );
      })
      .then((titles) => {
        if (active) setTrending(titles.flat());
      });
    return () => {
      active = false;
    };
  }, [type]);

  const ready = picks !== undefined;
  useEffect(() => {
    if (!picks || personal !== undefined) return;
    const pick = picks.find(({ card }) => card.backdropUrl);
    if (!pick) {
      setPersonal(null);
      return;
    }
    let active = true;
    void loadFeatured(pick.card).then((title) => {
      if (active) setPersonal(title && { ...title, lead: "Picked for you", reason: pick.reason });
    });
    return () => {
      active = false;
    };
  }, [ready]);

  return useMemo(() => {
    if (!trending || personal === undefined) return undefined;
    return personal ? [personal, ...trending.filter(({ _id }) => _id !== personal._id)] : trending;
  }, [trending, personal]);
}
