import type { NodeTransportOptions } from "./nodeTransport.ts";

/** Ports that public streaming hosts use. 2053-2096 are Cloudflare's alternative HTTPS ports. */
const ALLOWED_PORTS: ReadonlySet<string> = new Set([
  "",
  "80",
  "443",
  "2053",
  "2083",
  "2087",
  "2096",
  "8080",
  "8443"
]);
const LOCAL_NAME = /(^|\.)(localhost|local|internal|intranet|lan|home\.arpa)$/;
const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);
/** Names that change where a request goes, or that unlock cloud metadata services. */
const FORBIDDEN_HEADER =
  /^(host|connection|keep-alive|content-length|transfer-encoding|upgrade|te|trailer|expect|via|forwarded|proxy-.*|x-forwarded-.*|x-real-ip|metadata.*|x-aws-.*|x-google-metadata.*)$/i;

const MAX_REDIRECTS = 5;
const HEADERS_TIMEOUT_MS = 15_000;
const IDLE_TIMEOUT_MS = 20_000;
/** Enough for any page, script, playlist or API answer. Media routes set their own limit. */
export const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

export interface SafeFetchInit {
  method?: string;
  headers?: HeadersInit;
  body?: string;
  signal?: AbortSignal;
  redirect?: "follow" | "manual";
  /** Reading the body fails once it is larger than this. */
  maxBytes?: number;
}

export interface TransportRequest {
  method: string;
  headers: Headers;
  body?: string;
  signal: AbortSignal;
}

/** Sends one request without following redirects. */
export type Transport = (url: URL, request: TransportRequest) => Promise<Response>;

export type SafeFetch = (input: string | URL, init?: SafeFetchInit) => Promise<Response>;

/** The address is not one that this server may request. */
export class BlockedUrlError extends Error {
  constructor(reason: string) {
    super(`Blocked address: ${reason}`);
    this.name = "BlockedUrlError";
  }
}

/** Rejects addresses that can be judged from their text. The transport judges the resolved IP. */
export function parsePublicUrl(
  input: string | URL,
  ports: ReadonlySet<string> | null = ALLOWED_PORTS
): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new BlockedUrlError("not a valid URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new BlockedUrlError("only http and https are allowed");
  if (url.username || url.password) throw new BlockedUrlError("it contains credentials");
  if (ports && !ports.has(url.port)) throw new BlockedUrlError("the port is not allowed");
  const host = url.hostname.replace(/\.$/, "");
  if (LOCAL_NAME.test(host) || (!host.includes(".") && !host.startsWith("[")))
    throw new BlockedUrlError("it is a local name");
  return url;
}

function outgoingHeaders(init: HeadersInit | undefined): Headers {
  const headers = new Headers(init);
  for (const name of [...headers.keys()]) if (FORBIDDEN_HEADER.test(name)) headers.delete(name);
  return headers;
}

/** Ends a body that grows past the limit or stops arriving. */
function limitBody(body: ReadableStream<Uint8Array>, maxBytes: number): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  let received = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const stalled = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("The upstream stopped sending data")),
          IDLE_TIMEOUT_MS
        );
      });
      try {
        const { done, value } = await Promise.race([reader.read(), stalled]);
        if (done) return controller.close();
        received += value.byteLength;
        if (received > maxBytes) throw new Error("The upstream response is too large");
        controller.enqueue(value);
      } catch (error) {
        controller.error(error);
        await reader.cancel(error).catch(() => undefined);
      } finally {
        clearTimeout(timer);
      }
    },
    cancel: (reason) => reader.cancel(reason)
  });
}

async function send(transport: Transport, url: URL, request: TransportRequest): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort(request.signal.reason);
  if (request.signal.aborted) abort();
  else request.signal.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(
    () => controller.abort(new Error("The upstream took too long to answer")),
    HEADERS_TIMEOUT_MS
  );
  try {
    return await transport(url, { ...request, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cloudflare itself refuses names that resolve to a private address, and has no socket to pin. It
 * also never allows a bare IP address.
 */
const workerTransport: Transport = async (url, request) => {
  if (/^\[|^[\d.]+$/.test(url.hostname)) throw new BlockedUrlError("it is a bare IP address");
  return fetch(url, { ...request, redirect: "manual" });
};

async function loadTransport(options?: NodeTransportOptions): Promise<Transport> {
  if (navigator.userAgent === "Cloudflare-Workers") return workerTransport;
  const { createNodeTransport } = await import("./nodeTransport.ts");
  return createNodeTransport(options);
}

export interface SafeFetchOptions extends NodeTransportOptions {
  /** `null` allows every port. */
  ports?: ReadonlySet<string> | null;
}

export function createSafeFetch({ ports, ...transportOptions }: SafeFetchOptions = {}): SafeFetch {
  let transport: Promise<Transport> | undefined;

  return async (input, init = {}) => {
    transport ??= loadTransport(transportOptions);
    const sendRequest = await transport;
    const headers = outgoingHeaders(init.headers);
    const signal = init.signal ?? new AbortController().signal;
    let { method = "GET", body } = init;
    let url = parsePublicUrl(input, ports);

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response = await send(sendRequest, url, {
        method,
        headers,
        signal,
        ...(body === undefined ? {} : { body })
      });
      const location =
        init.redirect !== "manual" && REDIRECT_STATUSES.has(response.status)
          ? response.headers.get("location")
          : null;
      if (location === null) {
        const result = new Response(
          response.body && limitBody(response.body, init.maxBytes ?? DEFAULT_MAX_BYTES),
          response
        );
        Object.defineProperty(result, "url", { value: url.href });
        return result;
      }

      await response.body?.cancel().catch(() => undefined);
      const next = parsePublicUrl(new URL(location, url), ports);
      if (next.origin !== url.origin) {
        headers.delete("authorization");
        headers.delete("cookie");
      }
      if (response.status === 303 || (response.status < 303 && method === "POST")) {
        method = "GET";
        body = undefined;
        headers.delete("content-type");
      }
      url = next;
    }
    throw new Error("The upstream redirected too many times");
  };
}

/** The only way this package may request an address. */
export const safeFetch: SafeFetch = createSafeFetch();
