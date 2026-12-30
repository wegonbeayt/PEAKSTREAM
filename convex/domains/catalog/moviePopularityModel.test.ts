import { describe, expect, it } from "vitest";
import { withMoviePopularityMovements, type MoviePopularityRank } from "./moviePopularityModel";

const current: MoviePopularityRank[] = [
  { tmdbId: 1, title: "Moved up", rank: 2 },
  { tmdbId: 2, title: "Moved down", rank: 4 },
  { tmdbId: 3, title: "Unchanged", rank: 3 },
  { tmdbId: 4, title: "Entered chart", rank: 1 }
];

describe("withMoviePopularityMovements", () => {
  it("compares chart positions without treating missing history as a rank change", () => {
    const previous: MoviePopularityRank[] = [
      { tmdbId: 1, title: "Moved up", rank: 5 },
      { tmdbId: 2, title: "Moved down", rank: 2 },
      { tmdbId: 3, title: "Unchanged", rank: 3 }
    ];

    expect(withMoviePopularityMovements(current, previous, previous)).toEqual([
      expect.objectContaining({ tmdbId: 1, weeklyRankChange: 3, monthlyRankChange: 3 }),
      expect.objectContaining({ tmdbId: 2, weeklyRankChange: -2, monthlyRankChange: -2 }),
      expect.objectContaining({ tmdbId: 3, weeklyRankChange: 0, monthlyRankChange: 0 }),
      expect.objectContaining({
        tmdbId: 4,
        weeklyRankChange: null,
        weeklyWasRanked: false,
        monthlyRankChange: null,
        monthlyWasRanked: false
      })
    ]);
  });

  it("leaves movement unavailable until a comparison snapshot exists", () => {
    expect(withMoviePopularityMovements(current, undefined, undefined)).toEqual(
      current.map((movie) =>
        expect.objectContaining({
          tmdbId: movie.tmdbId,
          weeklyRankChange: null,
          weeklyWasRanked: false,
          monthlyRankChange: null,
          monthlyWasRanked: false
        })
      )
    );
  });
});
