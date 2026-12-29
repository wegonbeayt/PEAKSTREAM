import {
  buildMovieSources,
  buildTvFallbackSources,
  buildTvSources,
  getProviderByKey,
  groupSourcesByProviderCategory,
  pickPreferredSource,
  rankSources,
  type SourceBuilder
} from "../streaming/index.js";
import { getSeasonYear } from "./episodes.js";

export interface PlaybackSourceResolver extends SourceBuilder {
  groupSources: typeof groupSourcesByProviderCategory;
  pickSource: typeof pickPreferredSource;
  rankSources: typeof rankSources;
  getProvider: typeof getProviderByKey;
  getSeasonYear: typeof getSeasonYear;
}

export const providerSourceResolver: PlaybackSourceResolver = {
  buildMovieSources,
  buildTvFallbackSources,
  buildTvSources,
  groupSources: groupSourcesByProviderCategory,
  pickSource: pickPreferredSource,
  rankSources,
  getProvider: getProviderByKey,
  getSeasonYear
};
