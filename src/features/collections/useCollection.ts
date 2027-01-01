import { useEffect, useState } from "react";
import { makeContentId, type ContentCard } from "@content/contentMetadata";
import {
  collectContentCards,
  createTMDBClient,
  createTMDBRequest,
  DEFAULT_TMDB_API_KEY
} from "@fishy/providers/metadata/tmdb";
import { isBlockedContent } from "@/features/catalog/model/contentPolicy";
import type { Collection, Query } from "./collections";

const client = createTMDBClient(
  createTMDBRequest(import.meta.env.TMDB_API_KEY?.trim() || DEFAULT_TMDB_API_KEY)
);
const cache = new Map<string, Promise<ContentCard[]>>();

function load(query: Query, page: number): Promise<ContentCard[]> {
  const key = JSON.stringify([query, page]);
  let result = cache.get(key);
  if (!result) {
    result = client
      .list(`/discover/${query.type}`, { ...query.params, include_adult: "false", page })
      .then((data) => {
        const cards = collectContentCards([{ data, type: query.type }])
          .filter((item) => item.posterUrl && !isBlockedContent(item))
          .map((item) => ({ ...item, _id: makeContentId(item.type, item.tmdbId), new: item.isNew }));
        // The client turns request failures into empty lists, so never cache an empty one.
        if (cards.length === 0) cache.delete(key);
        return cards;
      });
    cache.set(key, result);
  }
  return result;
}

/** Interleaves movie and series results so both show up early in a mixed row. */
export function useCollection(collection: Collection, pages = 1, enabled = true) {
  const [state, setState] = useState<{ key: string; items: ContentCard[] }>({ key: "", items: [] });
  const key = `${collection.slug}:${pages}`;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const requests = Array.from({ length: pages }, (_, i) =>
      Promise.all(collection.queries.map((query) => load(query, i + 1))).then((lists) =>
        Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, n) =>
          lists.flatMap((l) => l[n] ?? [])
        ).flat()
      )
    );
    void Promise.all(requests).then((results) => {
      const unique = new Map(results.flat().map((item) => [item._id, item]));
      if (active) setState({ key, items: [...unique.values()] });
    });
    return () => {
      active = false;
    };
  }, [collection, pages, enabled, key]);

  const sameCollection = state.key.startsWith(`${collection.slug}:`);
  return { items: sameCollection ? state.items : [], isLoading: state.key !== key };
}
