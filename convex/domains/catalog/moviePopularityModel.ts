export interface MoviePopularityRank {
  tmdbId: number;
  title: string;
  posterPath?: string;
  rank: number;
}

export interface MoviePopularityMovement extends MoviePopularityRank {
  weeklyRankChange: number | null;
  weeklyWasRanked: boolean;
  monthlyRankChange: number | null;
  monthlyWasRanked: boolean;
}

function rankChanges(
  current: MoviePopularityRank[],
  previous: MoviePopularityRank[] | undefined
): Array<{ change: number | null; wasRanked: boolean }> {
  const previousRanks = new Map(previous?.map((movie) => [movie.tmdbId, movie.rank]));
  return current.map((movie) => {
    const previousRank = previousRanks.get(movie.tmdbId);
    return {
      change: previousRank === undefined ? null : previousRank - movie.rank,
      wasRanked: previousRank !== undefined
    };
  });
}

export function withMoviePopularityMovements(
  current: MoviePopularityRank[],
  weekly: MoviePopularityRank[] | undefined,
  monthly: MoviePopularityRank[] | undefined
): MoviePopularityMovement[] {
  const weeklyChanges = rankChanges(current, weekly);
  const monthlyChanges = rankChanges(current, monthly);

  return current.map((movie, index) => ({
    ...movie,
    weeklyRankChange: weeklyChanges[index]!.change,
    weeklyWasRanked: weeklyChanges[index]!.wasRanked,
    monthlyRankChange: monthlyChanges[index]!.change,
    monthlyWasRanked: monthlyChanges[index]!.wasRanked
  }));
}
