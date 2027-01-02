import { isPlayableStream, resolveProvider } from "./fetcher.ts";
import {
  get111MoviesSourceOptions,
  resolve111Movies,
  resolve111MoviesSource
} from "./catalog/111Movies.ts";
import { resolveMegaPlay } from "./catalog/megaPlay.ts";
import { resolveMegaVid } from "./catalog/megaVid.ts";
import { resolvePeachify } from "./catalog/broken/peachify.ts";
import { resolveVaplayer } from "./catalog/broken/vaplayer.ts";
import { resolveVideasy } from "./catalog/broken/videasy.ts";
import {
  getVidLoveSourceOptions,
  resolveVidLove,
  resolveVidLoveSource
} from "./catalog/vidLove.ts";
import { resolveVidNest } from "./catalog/vidNest.ts";
import { resolveVidRock } from "./catalog/vidRock.ts";
import { resolveVixSrc } from "./catalog/broken/vixSrc.ts";
import { resolveVidZee } from "./catalog/broken/vidZee.ts";
import { resolveVidZen } from "./catalog/vidZen.ts";
import {
  getVidBoltSourceOptions,
  resolveVidBolt,
  resolveVidBoltSource
} from "./catalog/vidBolt.ts";
import { getVidySourceOptions, resolveVidy, resolveVidySource } from "./catalog/vidy.ts";
import { resolveVidFast } from "./catalog/broken/vidFast.ts";
import { resolveAniEmbed } from "./catalog/aniEmbed.ts";
import { resolveCinezo } from "./catalog/cinezo.ts";
import { resolveTryEmbed } from "./catalog/broken/tryEmbed.ts";
import { getFilmuSourceOptions, resolveFilmu, resolveFilmuSource } from "./catalog/filmu.ts";
import { resolveZokoAnime } from "./catalog/zokoAnime.ts";
import {
  getDonghuaStreamSourceOptions,
  resolveDonghuaStream,
  resolveDonghuaStreamSource
} from "./catalog/donghuaStream.ts";
import type { Stream, StreamSourceOption } from "../types.ts";
import { createLog } from "../network/log.ts";
import { parsePublicUrl } from "../network/safeFetch.ts";
import { TtlCache } from "../network/ttlCache.ts";

const log = createLog("scraper");

export type Provider = {
  id: string;
  matches: (url: URL) => boolean;
  resolve: (url: string) => Promise<Stream | null>;
  sourceOptions?: (url: string) => Promise<StreamSourceOption[]>;
  resolveSource?: (url: string, sourceKey: string) => Promise<Stream | null>;
};

const vidNestProvider: Provider = {
  id: "vidnest",
  matches: (url) => url.hostname === "vidnest.fun",
  resolve: resolveVidNest
};

const oneOneOneMoviesProvider: Provider = {
  id: "111movies",
  matches: (url) => url.hostname === "111movies.net",
  resolve: resolve111Movies,
  sourceOptions: get111MoviesSourceOptions,
  resolveSource: resolve111MoviesSource
};

const megaPlayProvider: Provider = {
  id: "megaplay",
  matches: (url) => url.hostname === "megaplay.buzz",
  resolve: resolveMegaPlay
};

const megaVidProvider: Provider = {
  id: "megavid",
  matches: (url) => url.hostname === "megavid.buzz",
  resolve: resolveMegaVid
};

const zokoAnimeProvider: Provider = {
  id: "zokoanime",
  matches: (url) => url.hostname === "zokoanime.video",
  resolve: resolveZokoAnime
};

const vidRockProvider: Provider = {
  id: "vidrock",
  matches: (url) => ["vidrock.ru", "vidrock.to", "vidrock.net"].includes(url.hostname),
  resolve: resolveVidRock
};

const vidLoveProvider: Provider = {
  id: "vidlove",
  matches: (url) => url.hostname === "player.vidlove.cc",
  resolve: resolveVidLove,
  sourceOptions: getVidLoveSourceOptions,
  resolveSource: resolveVidLoveSource
};

const peachifyProvider: Provider = {
  id: "peachify",
  matches: (url) => url.hostname === "peachify.top",
  resolve: resolvePeachify
};

const vaplayerProvider: Provider = {
  id: "vaplayer",
  matches: (url) => url.hostname === "vaplayer.ru",
  resolve: resolveVaplayer
};

const videasyProvider: Provider = {
  id: "videasy",
  matches: (url) => url.hostname === "player.videasy.net",
  resolve: resolveVideasy
};

const vidZenProvider: Provider = {
  id: "vidzen",
  matches: (url) => url.hostname === "vidzen.fun",
  resolve: resolveVidZen
};

const vidBoltProvider: Provider = {
  id: "vidbolt",
  matches: (url) => url.hostname === "vidbolt.xyz",
  resolve: resolveVidBolt,
  sourceOptions: getVidBoltSourceOptions,
  resolveSource: resolveVidBoltSource
};

const vidyProvider: Provider = {
  id: "vidy",
  matches: (url) => url.hostname === "www.vidy.st",
  resolve: resolveVidy,
  sourceOptions: getVidySourceOptions,
  resolveSource: resolveVidySource
};

const vidZeeProvider: Provider = {
  id: "vidzee",
  matches: (url) => url.hostname === "player.vidzee.wtf",
  resolve: resolveVidZee
};

const vixSrcProvider: Provider = {
  id: "vixsrc",
  matches: (url) => url.hostname === "vixsrc.to",
  resolve: resolveVixSrc
};

const vidFastProvider: Provider = {
  id: "vidfast",
  matches: (url) =>
    [
      "vidfast.pro",
      "vidfast.in",
      "vidfast.io",
      "vidfast.me",
      "vidfast.net",
      "vidfast.pm",
      "vidfast.vc",
      "vidfast.bz",
      "vidfast.xyz"
    ].includes(url.hostname),
  resolve: resolveVidFast
};

const aniEmbedProvider: Provider = {
  id: "aniembed",
  matches: (url) => url.hostname === "aniembed.se",
  resolve: resolveAniEmbed
};

const cinezoProvider: Provider = {
  id: "cinezo",
  matches: (url) => url.hostname === "player.cinezo.live",
  resolve: resolveCinezo
};

const tryEmbedProvider: Provider = {
  id: "tryembed",
  matches: (url) => url.hostname === "tryembed.us.cc",
  resolve: resolveTryEmbed
};

const filmuProvider: Provider = {
  id: "filmu",
  matches: (url) => url.hostname === "embed.filmu.in",
  resolve: resolveFilmu,
  sourceOptions: getFilmuSourceOptions,
  resolveSource: resolveFilmuSource
};

const donghuaStreamProvider: Provider = {
  id: "donghuastream",
  matches: (url) => url.hostname === "donghuastream.org",
  resolve: resolveDonghuaStream,
  sourceOptions: getDonghuaStreamSourceOptions,
  resolveSource: resolveDonghuaStreamSource
};

const siteProviders: readonly Provider[] = [
  oneOneOneMoviesProvider,
  vidNestProvider,
  megaPlayProvider,
  megaVidProvider,
  zokoAnimeProvider,
  vidRockProvider,
  vidLoveProvider,
  peachifyProvider,
  vaplayerProvider,
  videasyProvider,
  vidZeeProvider,
  vidZenProvider,
  vidBoltProvider,
  vidyProvider,
  vixSrcProvider,
  vidFastProvider,
  aniEmbedProvider,
  cinezoProvider,
  tryEmbedProvider,
  filmuProvider,
  donghuaStreamProvider
];

/** Players that the site embeds but that have no resolver of their own. */
const OTHER_PLAYER_HOSTS: ReadonlySet<string> = new Set([
  "cinesrc.st",
  "ok.ru",
  "vidcore.to",
  "vidhawk.buzz",
  "vidlux.xyz",
  "vidsrc.mov",
  "vidsrc.to",
  "vidup.to",
  "www.2embed.cc",
  "zxcstream.xyz"
]);

const genericProvider: Provider = {
  id: "direct-fetch",
  matches: (url) =>
    OTHER_PLAYER_HOSTS.has(url.hostname) || siteProviders.some((provider) => provider.matches(url)),
  resolve: resolveProvider
};

export const providers: readonly Provider[] = [...siteProviders, genericProvider];

/** Visitors choose the address that gets scraped, so it has to belong to a known player. */
export function isPlayerUrl(target: string): boolean {
  try {
    const url = parsePublicUrl(target);
    return url.protocol === "https:" && !url.port && genericProvider.matches(url);
  } catch {
    return false;
  }
}

const recent = new TtlCache<Promise<Stream | null>>(30_000, 500);
/** How long to keep looking for a player that works. */
const AUTO_BUDGET_MS = 60_000;

async function runProviders(target: string): Promise<Stream | null> {
  const url = new URL(target);
  for (const provider of providers) {
    if (!provider.matches(url)) continue;
    try {
      const stream = await provider.resolve(target);
      if (stream) return stream;
      log(`${provider.id} returned no stream for`, target);
    } catch (error) {
      log(`${provider.id} failed for`, target, error);
    }
  }
  return null;
}

export async function resolveWithProviders(target: string): Promise<Stream | null> {
  const existing = recent.get(target);
  if (existing) return existing;
  const promise = runProviders(target);
  recent.set(target, promise);
  promise.then(
    (stream) => {
      if (!stream) recent.delete(target);
    },
    () => recent.delete(target)
  );
  return promise;
}

export async function resolveFirstWorkingWithProviders(
  targets: string[],
  signal?: AbortSignal
): Promise<{ target: string; stream: Stream; sourceOptions: StreamSourceOption[] } | null> {
  const deadline = Date.now() + AUTO_BUDGET_MS;
  for (const target of targets) {
    if (signal?.aborted || Date.now() > deadline) break;
    const stream = await resolveWithProviders(target).catch((error: unknown) => {
      log("candidate resolution failed for", target, error);
      return null;
    });
    if (!stream) continue;
    if (!(await isPlayableStream(stream))) {
      log("candidate stream failed playback probe:", target);
      continue;
    }
    const sourceOptions = await getSourceOptionsWithProviders(target).catch(() => []);
    return { target, stream, sourceOptions };
  }
  return null;
}

export async function getSourceOptionsWithProviders(target: string): Promise<StreamSourceOption[]> {
  const url = new URL(target);
  for (const provider of providers) {
    if (!provider.matches(url)) continue;
    return provider.sourceOptions ? provider.sourceOptions(target) : [];
  }
  return [];
}

export async function resolveSourceWithProviders(
  target: string,
  sourceKey: string
): Promise<Stream | null> {
  const url = new URL(target);
  for (const provider of providers) {
    if (!provider.matches(url)) continue;
    return provider.resolveSource ? provider.resolveSource(target, sourceKey) : null;
  }
  return null;
}
