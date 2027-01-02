import { Hono, type Context } from "hono";
import { createLog } from "../network/log.ts";
import { TtlCache } from "../network/ttlCache.ts";
import { fetchWithRetry, type FetchOptions } from "../providers/fetcher.ts";
import type { ScrapeBindings, StreamHeaders } from "../types.ts";
import { rewritePlaylist } from "./playlist.ts";
import {
  createGate,
  createStreamCounter,
  limitRequests,
  type RateLimitGroup
} from "./rateLimit.ts";
import { createProxySigner, isUsableSecret, readProxyUrl, type ProxyRoute } from "./signing.ts";

type ScraperContext = Context<{ Bindings: ScrapeBindings }>;

const MEGABYTE = 1024 * 1024;
const MAX_PLAYLIST_BYTES = 5 * MEGABYTE;
const MAX_SUBTITLE_BYTES = 5 * MEGABYTE;
const MAX_SEGMENT_BYTES = 200 * MEGABYTE;
const MAX_MEDIA_BYTES = 30 * 1024 * MEGABYTE;

/**
 * Proxied content comes from strangers but is served from this site's own address. It must never
 * run as a page here, and other sites must not be able to play it from here.
 */
const PROXY_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff"
};
const MEDIA_TYPE =
  /^(?:(?:video|audio)\/[\w.+-]+|application\/(?:octet-stream|mp4|x-mpegurl|vnd\.apple\.mpegurl))$/i;

const log = createLog("proxy");
const withPlaylistSlot = createGate(8, 64);
const openStream = createStreamCounter(24, 500);
const playlists = new TtlCache<Promise<string>>(20_000, 100);

class UpstreamError extends Error {}

function mediaType(response: Response, fallback: string): string {
  const type = response.headers.get("content-type")?.split(";")[0]?.trim();
  if (!type) return fallback;
  return MEDIA_TYPE.test(type) ? type : "application/octet-stream";
}

/** Reads a signed address, or answers the request itself. */
async function signedTarget(
  c: ScraperContext,
  route: ProxyRoute,
  group: RateLimitGroup
): Promise<{ url: string; headers: StreamHeaders; secret: string } | Response> {
  const limited = limitRequests(group, c.env?.CLIENT_IP);
  if (limited) return limited;
  const secret = c.env?.PROXY_SIGNING_SECRET;
  if (!isUsableSecret(secret)) return c.text("The proxy is not configured", 503);
  const target = await readProxyUrl(secret, route, new URL(c.req.url).searchParams);
  return target ? { ...target, secret } : c.text("This link is not valid or has expired", 403);
}

async function load(
  kind: string,
  url: string,
  headers: StreamHeaders,
  options: FetchOptions
): Promise<Response> {
  const response = await fetchWithRetry(url, headers, options);
  if (response.ok) return response;
  await response.body?.cancel().catch(() => undefined);
  log(`${kind} upstream ${response.status} from`, url);
  throw new UpstreamError(`Upstream returned ${response.status}`);
}

/** Passes a body on and reports once, when it ends for any reason. */
function streamed(body: ReadableStream<Uint8Array> | null, done: () => void) {
  if (!body) {
    done();
    return null;
  }
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const chunk = await reader.read();
        if (chunk.done) {
          done();
          controller.close();
        } else {
          controller.enqueue(chunk.value);
        }
      } catch (error) {
        done();
        controller.error(error);
      }
    },
    cancel(reason) {
      done();
      return reader.cancel(reason);
    }
  });
}

/** Sends media on to the viewer while it is still arriving. */
async function relay(
  c: ScraperContext,
  kind: string,
  url: string,
  headers: StreamHeaders,
  maxBytes: number,
  answer: (upstream: Response) => { status: number; headers: Record<string, string> }
): Promise<Response> {
  const release = openStream(c.env?.CLIENT_IP);
  try {
    const upstream = await load(kind, url, headers, { signal: c.req.raw.signal, maxBytes });
    const { status, headers: extra } = answer(upstream);
    return new Response(streamed(upstream.body, release), {
      status,
      headers: { ...PROXY_HEADERS, ...extra }
    });
  } catch (error) {
    release();
    throw error;
  }
}

export function registerProxyRoutes(app: Hono<{ Bindings: ScrapeBindings }>): void {
  app.get("/api/m3u8-proxy", async (c) => {
    const target = await signedTarget(c, "m3u8-proxy", "playlist");
    if (target instanceof Response) return target;
    const { url, headers, secret } = target;
    const key = `${url}|${JSON.stringify(headers)}`;
    let playlist = playlists.get(key);
    if (!playlist) {
      playlist = withPlaylistSlot(async () => {
        const response = await load("playlist", url, headers, { maxBytes: MAX_PLAYLIST_BYTES });
        return rewritePlaylist(
          await response.text(),
          response.url || url,
          headers,
          createProxySigner(secret)
        );
      });
      playlists.set(key, playlist);
      playlist.catch(() => playlists.delete(key));
    }
    return c.body(await playlist, 200, {
      ...PROXY_HEADERS,
      "Content-Type": "application/vnd.apple.mpegurl"
    });
  });

  app.get("/api/media-proxy", async (c) => {
    const target = await signedTarget(c, "media-proxy", "media");
    if (target instanceof Response) return target;
    const range = c.req.header("range");
    const headers = {
      ...target.headers,
      "Accept-Encoding": "identity",
      ...(range && /^bytes=\d*-\d*$/.test(range) ? { Range: range } : {})
    };
    return relay(c, "media", target.url, headers, MAX_MEDIA_BYTES, (upstream) => {
      const extra: Record<string, string> = { "Content-Type": mediaType(upstream, "video/mp4") };
      for (const name of ["Accept-Ranges", "Content-Length", "Content-Range"]) {
        const value = upstream.headers.get(name);
        if (value) extra[name] = value;
      }
      if (c.req.query("download") === "1")
        extra["Content-Disposition"] = `attachment; filename="peakstream-video.mp4"`;
      return { status: upstream.status, headers: extra };
    });
  });

  app.get("/api/ts-proxy", async (c) => {
    const target = await signedTarget(c, "ts-proxy", "media");
    if (target instanceof Response) return target;
    return relay(c, "segment", target.url, target.headers, MAX_SEGMENT_BYTES, (upstream) => ({
      status: 200,
      headers: { "Content-Type": mediaType(upstream, "video/mp2t") }
    }));
  });

  app.get("/api/subtitle-proxy", async (c) => {
    const target = await signedTarget(c, "subtitle-proxy", "subtitles");
    if (target instanceof Response) return target;
    return relay(c, "subtitle", target.url, target.headers, MAX_SUBTITLE_BYTES, () => ({
      status: 200,
      headers: { "Content-Type": "text/vtt; charset=utf-8" }
    }));
  });
}

export function proxyFailure(c: ScraperContext, error: unknown): Response | null {
  if (!(error instanceof UpstreamError)) return null;
  return c.text(error.message, 502, PROXY_HEADERS);
}
