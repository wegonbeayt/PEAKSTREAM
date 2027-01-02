import { safeFetch } from "../network/safeFetch.ts";
import { findMedia, findMediaInText, originHeaders } from "./media.ts";
import type { Stream, StreamHeaders } from "../types.ts";
import { createLog } from "../network/log.ts";

const log = createLog("fetch");

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function requestHeaders(headers: StreamHeaders, url: string): Headers {
  const output = new Headers({
    "User-Agent": USER_AGENT,
    Accept: "text/html,application/json,*/*"
  });
  for (const [name, value] of Object.entries(headers)) output.set(name, value);
  if (!output.has("Referer")) output.set("Referer", originHeaders(url).Referer ?? "");
  return output;
}

export interface FetchOptions {
  signal?: AbortSignal;
  maxBytes?: number;
}

export async function fetchProvider(
  url: string,
  headers: StreamHeaders = {},
  options: FetchOptions = {}
): Promise<Response> {
  const response = await safeFetch(url, { ...options, headers: requestHeaders(headers, url) });
  if (![401, 403, 404].includes(response.status)) return response;
  await response.body?.cancel().catch(() => undefined);
  const fallback = { ...headers, ...originHeaders(url) };
  return safeFetch(url, { ...options, headers: requestHeaders(fallback, url) });
}

async function isRateLimited(response: Response): Promise<boolean> {
  if (response.status === 429) return true;
  if (response.status !== 503 && response.status !== 502) return false;
  const body = await response
    .clone()
    .text()
    .catch(() => "");
  return /429|too many requests/i.test(body);
}

const MAX_ATTEMPTS = 3;

export async function fetchWithRetry(
  url: string,
  headers: StreamHeaders = {},
  options: FetchOptions = {}
): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetchProvider(url, headers, options);
    if (attempt === MAX_ATTEMPTS || !(await isRateLimited(response))) return response;
    await response.body?.cancel().catch(() => undefined);
    options.signal?.throwIfAborted();
    const retryAfter = Number(response.headers.get("retry-after"));
    const delay =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 4000)
        : 400 * 2 ** attempt + Math.random() * 200;
    log(`rate limited (${response.status}), retry ${attempt} in ${Math.round(delay)}ms`);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

export async function resolveProvider(
  url: string,
  headers: StreamHeaders = {}
): Promise<Stream | null> {
  const response = await fetchWithRetry(url, headers);
  if (!response.ok) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (/mpegurl|m3u8/i.test(contentType)) {
    return {
      url: response.url || url,
      mediaType: "hls",
      headers: originHeaders(response.url || url)
    };
  }
  const text = await response.text();
  if (contentType.includes("json") || /^[\[{]/.test(text.trim())) {
    try {
      const stream = findMedia(JSON.parse(text), response.url || url);
      if (stream) return stream;
    } catch {}
  }
  return findMediaInText(text, response.url || url);
}

export async function isPlayableStream(stream: Stream): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  const headers = requestHeaders(stream.headers, stream.url);
  if (stream.mediaType === "file") headers.set("Range", "bytes=0-1023");

  try {
    const response = await safeFetch(stream.url, {
      headers,
      signal: controller.signal
    });
    if (!response.ok && response.status !== 206) {
      log(`media probe got HTTP ${response.status} from`, stream.url);
      return false;
    }
    if (stream.mediaType === "hls") {
      const body = (await response.text()).replace(/^\uFEFF/, "").trimStart();
      if (!body.startsWith("#EXTM3U")) {
        log("HLS probe did not return a playlist from", stream.url);
        return false;
      }
      return true;
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    await response.body?.cancel().catch(() => undefined);
    if (/text\/|html|json|xml/.test(contentType)) {
      log(`file probe returned ${contentType} from`, stream.url);
      return false;
    }
    return true;
  } catch (error) {
    log("media probe failed for", stream.url, error);
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
