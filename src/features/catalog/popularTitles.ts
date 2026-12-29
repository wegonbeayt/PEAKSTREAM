import type { ContentCard } from "@content/contentMetadata";

/** Merges the homepage's popular films and series into one list, most popular first. */
export function popularTitles(
  categories: ReadonlyArray<{ id: string; content: ContentCard[] }> | undefined
): ContentCard[] {
  return (categories ?? [])
    .filter((category) => category.id === "movies" || category.id === "tvshows")
    .flatMap((category) => category.content)
    .sort((left, right) => (right.popularity ?? 0) - (left.popularity ?? 0));
}
