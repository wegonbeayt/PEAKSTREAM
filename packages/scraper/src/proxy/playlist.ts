import type { StreamHeaders } from "../types.ts";
import type { ProxyRoute, SignProxyUrl } from "./signing.ts";

/** A three-hour film in two-second pieces has about 11,000 lines. */
const MAX_LINES = 30_000;

/** Points every address in a playlist at the proxies. */
export async function rewritePlaylist(
  content: string,
  playlistUrl: string,
  headers: StreamHeaders,
  sign: SignProxyUrl
): Promise<string> {
  const master = /#EXT-X-STREAM-INF/i.test(content);
  const lines = content.split("\n");
  if (lines.length > MAX_LINES) throw new Error("The playlist is too long");

  const proxied = (value: string, route: ProxyRoute) => {
    const target = new URL(value, playlistUrl);
    // Keys can be written into the playlist itself as data: addresses.
    return target.protocol === "data:" ? value : sign(route, target.href, headers);
  };

  const rewritten = await Promise.all(
    lines.map(async (line) => {
      const uri = line.match(/URI="([^"]+)"/)?.[1];
      if (uri) {
        const route = line.startsWith("#EXT-X-MEDIA:") ? "m3u8-proxy" : "ts-proxy";
        const address = await proxied(uri, route);
        return line.replace(`URI="${uri}"`, () => `URI="${address}"`);
      }
      if (!line.trim() || line.startsWith("#")) return line;
      return proxied(line.trim(), master ? "m3u8-proxy" : "ts-proxy");
    })
  );
  return rewritten.join("\n");
}
