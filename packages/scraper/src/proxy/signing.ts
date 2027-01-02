import type { StreamHeaders } from "../types.ts";

export type ProxyRoute = "m3u8-proxy" | "media-proxy" | "ts-proxy" | "subtitle-proxy";
export type SignProxyUrl = (
  route: ProxyRoute,
  url: string,
  headers: StreamHeaders
) => Promise<string>;

const HOUR_MS = 60 * 60 * 1000;
/** Long enough to pause a film and come back to it. */
const LIFETIME_MS = 6 * HOUR_MS;
const MIN_SECRET_LENGTH = 32;
const encoder = new TextEncoder();

let imported: { secret: string; key: Promise<CryptoKey> } | undefined;

function signingKey(secret: string): Promise<CryptoKey> {
  if (imported?.secret !== secret) {
    imported = {
      secret,
      key: crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign", "verify"]
      )
    };
  }
  return imported.key;
}

function signedText(route: string, url: string, headers: string, expires: string) {
  return encoder.encode(JSON.stringify([route, url, headers, expires]));
}

export function isUsableSecret(secret: string | undefined): secret is string {
  return secret !== undefined && secret.length >= MIN_SECRET_LENGTH;
}

/**
 * Makes proxy addresses that only this server can make. Without the signature, the proxies would
 * fetch whatever a visitor asks for, with whatever headers the visitor likes.
 */
export function createProxySigner(secret: string, now: number = Date.now()): SignProxyUrl {
  // Rounded, so that a playlist keeps the same addresses each time the player reloads it.
  const expires = String(Math.ceil(now / HOUR_MS) * HOUR_MS + LIFETIME_MS);
  return async (route, url, headers) => {
    const headerText = JSON.stringify(headers);
    const signature = await crypto.subtle.sign(
      "HMAC",
      await signingKey(secret),
      signedText(route, url, headerText, expires)
    );
    const query = new URLSearchParams({
      url,
      headers: headerText,
      expires,
      signature: btoa(String.fromCharCode(...new Uint8Array(signature)))
    });
    return `/api/${route}?${query}`;
  };
}

/** Returns what was signed, or null when the address was made up, changed, or is too old. */
export async function readProxyUrl(
  secret: string,
  route: ProxyRoute,
  query: URLSearchParams,
  now: number = Date.now()
): Promise<{ url: string; headers: StreamHeaders } | null> {
  const url = query.get("url") ?? "";
  const headers = query.get("headers") ?? "";
  const expires = query.get("expires") ?? "";
  let signature: Uint8Array<ArrayBuffer>;
  try {
    signature = Uint8Array.from(atob(query.get("signature") ?? ""), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
  const valid = await crypto.subtle.verify(
    "HMAC",
    await signingKey(secret),
    signature,
    signedText(route, url, headers, expires)
  );
  if (!valid || Number(expires) <= now) return null;
  return { url, headers: JSON.parse(headers) as StreamHeaders };
}
