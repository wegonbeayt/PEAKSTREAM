import type {
  BookmarkGridItem,
  ContentCard,
  ContentId,
  ContentType,
  WatchHistoryItemMeta
} from "@content/contentMetadata";
import { MOVIE_GENRES, TV_GENRES } from "@/shared/config/mediaGenres";

export interface TasteGenre {
  slug: string;
  label: string;
  /** Genre name that the catalog understands. */
  query: string;
  /** The viewer picked it themselves. */
  chosen: boolean;
  /** 0 to 1: how much of the viewer's taste it makes up. */
  height: number;
}

export interface TasteSeed {
  tmdbId: string;
  title: string;
  reason: string;
  weight: number;
}

export interface Taste {
  genres: TasteGenre[];
  /** Titles of this type to find similar ones for, strongest first. */
  seeds: TasteSeed[];
}

export interface PickSource {
  reason: string;
  weight: number;
  cards: readonly ContentCard[];
}

export interface TastePick {
  card: ContentCard;
  reason: string;
}

const WEIGHT = { finished: 3, started: 2, saved: 2, chosen: 6 };
/** A genre needs at least this much behind it to reach full height, so one title never fills it. */
const FULL_HEIGHT = 12;
const MAX_SEEDS = 6;
const REPEAT_FACTOR = 0.8;

const TASTE_GENRES: Record<ContentType, readonly string[]> = {
  movie: [
    "action",
    "adventure",
    "animation",
    "comedy",
    "crime",
    "documentary",
    "drama",
    "family",
    "fantasy",
    "horror",
    "mystery",
    "romance",
    "sci-fi",
    "thriller"
  ],
  tv: [
    "action-adventure",
    "animation",
    "comedy",
    "crime",
    "documentary",
    "drama",
    "kids",
    "mystery",
    "reality",
    "sci-fi-fantasy",
    "war-politics",
    "western"
  ]
};

/** Films and series name genres differently, so "Sci-Fi & Fantasy" has to match "Science Fiction". */
function genreWords(name: string): string[] {
  return name.toLowerCase().replace("science fiction", "sci-fi").split(" & ");
}

function sharesGenre(label: string, names: readonly string[] = []): boolean {
  const words = genreWords(label);
  return names.some((name) => genreWords(name).some((word) => words.includes(word)));
}

/** Newer titles say more about what someone wants to watch now. */
const recency = (index: number) => Math.max(0.4, 1 - index * 0.03);

export function buildTaste(
  type: ContentType,
  history: readonly WatchHistoryItemMeta[],
  bookmarks: readonly BookmarkGridItem[],
  interests: readonly string[]
): Taste {
  const signals = new Map<
    ContentId,
    {
      item: Pick<ContentCard, "title" | "type" | "tmdbId" | "genre">;
      weight: number;
      reason: string;
    }
  >();
  history.forEach((item, index) => {
    const finished = item.type === "movie" && item.completed;
    const verb = item.type === "tv" ? "watch" : finished ? "finished" : "started";
    signals.set(item._id, {
      item,
      weight: (finished ? WEIGHT.finished : WEIGHT.started) * recency(index),
      reason: `Because you ${verb} ${item.title}`
    });
  });
  bookmarks.forEach((item, index) => {
    const weight = WEIGHT.saved * recency(index);
    const watched = signals.get(item._id);
    if (watched) watched.weight += weight;
    else signals.set(item._id, { item, weight, reason: `Because you saved ${item.title}` });
  });

  const weighed = (type === "movie" ? MOVIE_GENRES : TV_GENRES)
    .filter(({ slug }) => TASTE_GENRES[type].includes(slug))
    .map(({ slug, label, query }) => {
      const matching = [...signals.values()].filter(({ item }) => sharesGenre(label, item.genre));
      const chosen = interests.includes(`${type}:${slug}`);
      return {
        slug,
        label,
        query: query ?? label,
        chosen,
        weight: matching.reduce((sum, { weight }) => sum + weight, chosen ? WEIGHT.chosen : 0)
      };
    });
  const top = Math.max(FULL_HEIGHT, ...weighed.map(({ weight }) => weight));

  return {
    // The square root keeps a small interest visible beside a genre with fifty titles.
    genres: weighed.map(({ weight, ...genre }) => ({ ...genre, height: Math.sqrt(weight / top) })),
    seeds: [...signals.values()]
      .filter(({ item }) => item.type === type && /^\d+$/.test(item.tmdbId ?? ""))
      .sort((left, right) => right.weight - left.weight)
      .slice(0, MAX_SEEDS)
      .map(({ item, weight, reason }) => ({
        tmdbId: item.tmdbId!,
        title: item.title,
        reason,
        weight
      }))
  };
}

const isDrawn = ({ genre }: ContentCard) => sharesGenre("Animation", genre);

/**
 * One still per genre: the best-rated title that has it as its main genre. No title stands for two
 * genres, and a cartoon only stands for the genres that are mostly cartoons.
 */
export function chooseArtwork(
  lists: ReadonlyArray<{ slug: string; label: string; cards: readonly ContentCard[] }>
): Record<string, string> {
  const used = new Set<ContentId>();
  const artwork: Record<string, string> = {};
  for (const { slug, label, cards } of lists) {
    const free = cards.filter(({ _id, backdropUrl }) => backdropUrl && !used.has(_id));
    const fitting = sharesGenre(label, ["Animation", "Family", "Kids"])
      ? free
      : free.filter((card) => !isDrawn(card));
    const main = fitting.filter(({ genre }) => sharesGenre(label, genre?.slice(0, 1)));
    const pool = [main, fitting, free].find(({ length }) => length > 0) ?? [];
    const [card] = [...pool].sort(
      (left, right) => (right.voteAverage ?? 0) - (left.voteAverage ?? 0)
    );
    if (!card?.backdropUrl) continue;
    used.add(card._id);
    artwork[slug] = card.backdropUrl;
  }
  return artwork;
}

/** The genres to look for new titles in: what the viewer chose first, then what they watch most. */
export function leadingGenres({ genres }: Taste, limit = 3): TasteGenre[] {
  return genres
    .filter(({ height }) => height > 0)
    .sort((left, right) => Number(right.chosen) - Number(left.chosen) || right.height - left.height)
    .slice(0, limit);
}

/**
 * Orders candidates by how strongly and how often the sources suggest them, and by how well their
 * genres fit. Each pick keeps the reason of the source that said the most for it. A reason counts
 * for less each time it is used, so one favourite title does not fill the whole row.
 */
export function rankPicks(
  { genres }: Taste,
  sources: readonly PickSource[],
  known: ReadonlySet<string>,
  limit: number
): TastePick[] {
  const candidates = new Map<ContentId, TastePick & { strongest: number; score: number }>();
  for (const { cards, reason, weight } of sources) {
    cards.forEach((card, index) => {
      if (known.has(card._id)) return;
      const value = weight * (1 - index / (cards.length * 1.5));
      const found = candidates.get(card._id);
      if (!found) {
        candidates.set(card._id, { card, reason, strongest: value, score: value });
        return;
      }
      found.score += value;
      if (value > found.strongest) Object.assign(found, { reason, strongest: value });
    });
  }

  const fit = (card: ContentCard) => {
    const matching = genres.filter(({ label }) => sharesGenre(label, card.genre));
    const total = matching.reduce((sum, { height }) => sum + height, 0);
    return total / Math.sqrt(matching.length || 1);
  };
  const remaining = [...candidates.values()].map(({ card, reason, score }) => ({
    card,
    reason,
    score: score + 2 * fit(card) + (card.voteAverage ?? 0) / 10
  }));
  const uses = new Map<string, number>();
  const worth = ({ reason, score }: (typeof remaining)[number]) =>
    score * REPEAT_FACTOR ** (uses.get(reason) ?? 0);

  const picks: TastePick[] = [];
  while (remaining.length > 0 && picks.length < limit) {
    const best = remaining.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    remaining.splice(remaining.indexOf(best), 1);
    uses.set(best.reason, (uses.get(best.reason) ?? 0) + 1);
    picks.push({ card: best.card, reason: best.reason });
  }
  return picks;
}
