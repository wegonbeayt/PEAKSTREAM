import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createLog } from "./network/log.ts";
import { BlockedUrlError } from "./network/safeFetch.ts";
import {
  getSourceOptionsWithProviders,
  isPlayerUrl,
  resolveFirstWorkingWithProviders,
  resolveSourceWithProviders,
  resolveWithProviders
} from "./providers/catalog.ts";
import { BusyError, createGate, limitRequests, type RateLimitGroup } from "./proxy/rateLimit.ts";
import { proxyFailure, registerProxyRoutes } from "./proxy/routes.ts";
import { createProxySigner, isUsableSecret, type SignProxyUrl } from "./proxy/signing.ts";
import type { ScrapeBindings, Stream } from "./types.ts";

type ScraperContext = Context<{ Bindings: ScrapeBindings }>;

const MAX_CANDIDATES = 50;
const MAX_SOURCE_KEY_LENGTH = 100;

const app = new Hono<{ Bindings: ScrapeBindings }>();
const log = createLog("scraper");
const withScrapeSlot = createGate(8, 16);

async function proxiedTracks(stream: Stream, sign: SignProxyUrl): Promise<unknown> {
  if (!Array.isArray(stream.tracks)) return stream.tracks ?? null;
  const streamHeaders = { ...stream.headers };
  if (!streamHeaders.Referer && !streamHeaders.referer)
    streamHeaders.Referer = `${new URL(stream.url).origin}/`;

  return Promise.all(
    stream.tracks.map(async (track: unknown) => {
      if (typeof track !== "object" || track === null || !("file" in track)) return track;
      if (typeof track.file !== "string" || !URL.canParse(track.file)) return track;
      const url = new URL(track.file);
      const isSubtitle = /\.(vtt|srt|ass|ssa)$/i.test(url.pathname);
      if (url.protocol !== "https:" || url.port || url.username || url.password || !isSubtitle)
        return track;
      const trackHeaders =
        "headers" in track && typeof track.headers === "object" && track.headers !== null
          ? (track.headers as Record<string, string>)
          : {};
      const headers = { ...streamHeaders, ...trackHeaders };
      return { ...track, file: await sign("subtitle-proxy", url.href, headers) };
    })
  );
}

async function proxiedStream(stream: Stream, sign: SignProxyUrl) {
  const route = stream.mediaType === "hls" ? "m3u8-proxy" : "media-proxy";
  return {
    name: stream.name ?? "Stream",
    sourceKey: stream.sourceKey,
    streamUrl: await sign(route, stream.url, stream.headers),
    mediaType: stream.mediaType,
    tracks: await proxiedTracks(stream, sign),
    intro: stream.intro ?? null,
    outro: stream.outro ?? null
  };
}

/** Applies the limit and prepares the signer, or answers the request itself. */
function prepare(c: ScraperContext, group: RateLimitGroup): SignProxyUrl | Response {
  const limited = limitRequests(group, c.env?.CLIENT_IP);
  if (limited) return limited;
  const secret = c.env?.PROXY_SIGNING_SECRET;
  if (!isUsableSecret(secret)) return c.json({ error: "The scraper is not configured" }, 503);
  return createProxySigner(secret);
}

app.get("/api/scrape/source", async (c) => {
  const sign = prepare(c, "scrape");
  if (sign instanceof Response) return sign;
  const target = c.req.query("url") ?? "";
  if (!isPlayerUrl(target)) return c.json({ error: "Expected the address of a known player" }, 400);
  const sourceKey = c.req.query("source");
  if (!sourceKey || sourceKey.length > MAX_SOURCE_KEY_LENGTH)
    return c.json({ error: "Expected a source" }, 400);
  const stream = await withScrapeSlot(() => resolveSourceWithProviders(target, sourceKey));
  if (!stream) return c.json({ error: "Could not find a playable stream for this source" }, 404);
  return c.json(await proxiedStream(stream, sign));
});

app.get("/api/scrape", async (c) => {
  const sign = prepare(c, "scrape");
  if (sign instanceof Response) return sign;
  const target = c.req.query("url") ?? "";
  if (!isPlayerUrl(target)) return c.json({ error: "Expected the address of a known player" }, 400);
  const result = await withScrapeSlot(async () => {
    const stream = await resolveWithProviders(target);
    return stream && { stream, sourceOptions: await getSourceOptionsWithProviders(target) };
  });
  if (!result) return c.json({ error: "Could not find a playable stream" }, 404);
  return c.json({
    ...(await proxiedStream(result.stream, sign)),
    sourceOptions: result.sourceOptions
  });
});

app.post(
  "/api/scrape/auto",
  bodyLimit({
    maxSize: 64 * 1024,
    onError: (c) => c.json({ error: "The request is too large" }, 413)
  }),
  async (c) => {
    const sign = prepare(c, "scrapeAuto");
    if (sign instanceof Response) return sign;
    const body: unknown = await c.req.json().catch(() => null);
    const urls =
      typeof body === "object" && body !== null && "urls" in body && Array.isArray(body.urls)
        ? body.urls
        : [];
    if (
      urls.length === 0 ||
      urls.length > MAX_CANDIDATES ||
      !urls.every((url) => typeof url === "string")
    )
      return c.json({ error: `Expected between 1 and ${MAX_CANDIDATES} candidate urls` }, 400);

    const targets = [...new Set(urls)].filter(isPlayerUrl);
    const result = await withScrapeSlot(() =>
      resolveFirstWorkingWithProviders(targets, c.req.raw.signal)
    );
    if (!result) return c.json({ error: "Could not find a playable stream" }, 404);
    return c.json({
      ...(await proxiedStream(result.stream, sign)),
      sourceOptions: result.sourceOptions,
      resolvedUrl: result.target
    });
  }
);

registerProxyRoutes(app);

app.onError((error, c) => {
  if (error instanceof BusyError)
    return c.json({ error: "The server is busy. Try again in a moment." }, 503, {
      "Retry-After": "10"
    });
  if (error instanceof BlockedUrlError)
    return c.json({ error: "This address is not allowed" }, 403);
  const failure = proxyFailure(c, error);
  if (failure) return failure;
  // The details can name internal addresses, so they stay in the log.
  log("request failed:", error);
  return c.json({ error: "The source is unavailable" }, 502);
});

export default app;
