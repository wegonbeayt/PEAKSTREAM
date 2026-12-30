import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "daily TMDB movie popularity snapshot",
  { hours: 24 },
  internal.domains.catalog.moviePopularity.captureDailySnapshot,
  {}
);

export default crons;
