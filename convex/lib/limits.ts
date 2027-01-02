import { parseContentId } from "@content/contentMetadata";

/** Rejects text longer than the app ever sends, so nobody can fill the database with junk. */
export function requireMaxLength(name: string, value: string | undefined, max: number) {
  if (value !== undefined && value.length > max) throw new Error(`${name} is too long`);
}

export function requireMediaFields(args: { contentId: string; title: string; posterUrl: string }) {
  requireMaxLength("Content ID", args.contentId, 100);
  requireMaxLength("Title", args.title, 500);
  requireMaxLength("Poster URL", args.posterUrl, 1000);
  if (args.posterUrl && !/^(https:\/\/|\/|~)/.test(args.posterUrl)) {
    throw new Error("Poster URL must use HTTPS");
  }
}

/** Returns the TMDB ID of a series, or null when the content ID is not a real one. */
export function parseSeriesId(contentId: string): string | null {
  const parsed = parseContentId(contentId);
  return parsed?.type === "tv" && /^[1-9]\d{0,9}$/.test(parsed.tmdbId) ? parsed.tmdbId : null;
}
