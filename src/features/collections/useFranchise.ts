import { useEffect, useState } from "react";
import type { TMDBListItem, TMDBListResponse } from "@fishy/providers/metadata/tmdb";
import { useMyWatchHistory } from "@/features/library/useWatchHistory";
import {
  parseContentId,
  type ContentCard,
  type ContentType,
  type WatchHistoryItemMeta
} from "@content/contentMetadata";
import { FRANCHISES, type Franchise } from "./franchises";
import { loadCards, request, toCards } from "./useCollection";

export interface FranchiseTitles {
  slug: string;
  /** Released titles, oldest first. */
  items: ContentCard[];
  backdropUrl?: string;
}

const KEYWORD_PAGES = [1, 2, 3];
const cache = new Map<string, Promise<FranchiseTitles>>();

const today = () => new Date().toISOString().slice(0, 10);

async function loadTitles(type: ContentType, { collections, keyword, titles }: Franchise) {
  if (keyword) {
    const date = type === "movie" ? "primary_release_date" : "first_air_date";
    const pages = await Promise.all(
      KEYWORD_PAGES.map((page) =>
        loadCards(`/discover/${type}`, type, {
          with_keywords: keyword,
          sort_by: `${date}.asc`,
          // Leaves out the short extras that share the keyword.
          "vote_count.gte": type === "movie" ? 1000 : 300,
          include_adult: "false",
          page
        })
      )
    );
    return { items: pages.flat() };
  }
  if (collections) {
    const parts = await Promise.all(
      collections.map(
        (id) =>
          request(`/collection/${id}`, {}) as Promise<{
            parts?: TMDBListItem[];
            backdrop_path?: string;
          }>
      )
    );
    const backdrop = parts[0]?.backdrop_path;
    return {
      items: toCards({ results: parts.flatMap((part) => part.parts ?? []) }, "movie"),
      backdropUrl: backdrop ? `https://image.tmdb.org/t/p/w1280${backdrop}` : undefined
    };
  }
  const cards = await Promise.all(
    (titles ?? []).map(async (id) => {
      const title = parseContentId(id)!;
      const detail = await request(`/${title.type}/${title.tmdbId}`, {});
      return toCards({ results: [detail] } as TMDBListResponse, title.type);
    })
  );
  return { items: cards.flat() };
}

function loadFranchise(type: ContentType, franchise: Franchise): Promise<FranchiseTitles> {
  const key = `${type}:${franchise.slug}`;
  let result = cache.get(key);
  if (!result) {
    result = loadTitles(type, franchise).then(
      ({ items, backdropUrl }: Omit<FranchiseTitles, "slug">) => {
        // TMDB can repeat a title on the next page.
        const unique = new Map(items.map((item) => [item._id, item]));
        const released = [...unique.values()]
          .filter(({ releaseDate }) => releaseDate && releaseDate <= today())
          .sort((left, right) => left.releaseDate!.localeCompare(right.releaseDate!));
        const best = [...released].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))[0];
        return {
          slug: franchise.slug,
          items: released,
          backdropUrl: backdropUrl ?? best?.backdropUrl?.replace("/w780/", "/w1280/")
        };
      }
    );
    result.catch(() => cache.delete(key));
    cache.set(key, result);
  }
  return result;
}

/** The franchise the viewer watched last, else the first one. */
async function findOpening(type: ContentType, history: readonly WatchHistoryItemMeta[]) {
  const franchises = FRANCHISES[type];
  if (!history.some((item) => item.type === type)) return franchises[0]!;
  const members = await Promise.all(
    franchises.map(async (franchise) => ({
      franchise,
      ids: new Set<string>(
        franchise.titles ??
          (await loadFranchise(type, franchise).catch(() => null))?.items.map(({ _id }) => _id)
      )
    }))
  );
  for (const { _id } of history) {
    const match = members.find(({ ids }) => ids.has(_id));
    if (match) return match.franchise;
  }
  return franchises[0]!;
}

/** One franchise at a time. `titles` stays on the previous one until the next has loaded. */
export function useFranchise(type: ContentType, enabled: boolean) {
  const history = useMyWatchHistory();
  const [slug, setSlug] = useState<string>();
  const [titles, setTitles] = useState<FranchiseTitles | null>();

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void findOpening(type, history).then((franchise) => {
      if (active) setSlug((chosen) => chosen ?? franchise.slug);
    });
    return () => {
      active = false;
    };
  }, [type, enabled]);

  useEffect(() => {
    const franchise = FRANCHISES[type].find((item) => item.slug === slug);
    if (!franchise) return;
    let active = true;
    loadFranchise(type, franchise)
      .then((loaded) => {
        if (active) setTitles(loaded);
      })
      .catch(() => {
        if (active) setTitles(null);
      });
    return () => {
      active = false;
    };
  }, [type, slug]);

  return { slug, setSlug, titles, history };
}
