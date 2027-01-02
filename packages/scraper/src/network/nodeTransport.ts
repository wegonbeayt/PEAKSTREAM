import type { LookupAddress } from "node:dns";
import type { IncomingMessage } from "node:http";
import { BlockedUrlError, type Transport } from "./safeFetch.ts";

const PRIVATE_IPV4: ReadonlyArray<readonly [string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4]
];
/** Parts of the public range that carry an IPv4 address inside them or are for documentation. */
const SPECIAL_IPV6: ReadonlyArray<readonly [string, number]> = [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20]
];

export interface NodeTransportOptions {
  resolve?: (hostname: string) => Promise<LookupAddress[]>;
  isPublicAddress?: (address: string) => boolean;
  /** Certificate authority to trust instead of the system ones. */
  ca?: string;
}

/**
 * Sends requests over Node's sockets, so that the address that was checked is the address that is
 * used. A plain `fetch` would look the name up again and could be given another answer.
 */
export async function createNodeTransport(options: NodeTransportOptions = {}): Promise<Transport> {
  // Loaded here because Cloudflare bundles this file but cannot run it.
  const [http, https, net, dns, stream, zlib] = await Promise.all([
    import("node:http"),
    import("node:https"),
    import("node:net"),
    import("node:dns/promises"),
    import("node:stream"),
    import("node:zlib")
  ]);

  const blocked = new net.BlockList();
  for (const [address, prefix] of PRIVATE_IPV4) blocked.addSubnet(address, prefix, "ipv4");
  for (const [address, prefix] of SPECIAL_IPV6) blocked.addSubnet(address, prefix, "ipv6");
  const publicIpv6 = new net.BlockList();
  publicIpv6.addSubnet("2000::", 3, "ipv6");

  const isPublicAddress =
    options.isPublicAddress ??
    ((address: string) => {
      const family = net.isIP(address);
      if (family === 4) return !blocked.check(address, "ipv4");
      return family === 6 && publicIpv6.check(address, "ipv6") && !blocked.check(address, "ipv6");
    });
  const resolve = options.resolve ?? ((hostname) => dns.lookup(hostname, { all: true }));

  async function publicAddresses(hostname: string): Promise<LookupAddress[]> {
    const addresses = await resolve(hostname);
    if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address)))
      throw new BlockedUrlError("it does not resolve to a public address");
    return addresses;
  }

  const lookup: import("node:net").LookupFunction = (hostname, lookupOptions, callback) => {
    publicAddresses(hostname).then(
      (addresses) => {
        const first = addresses[0]!;
        if (lookupOptions.all) callback(null, addresses);
        else callback(null, first.address, first.family);
      },
      (error: NodeJS.ErrnoException) => callback(error, "", 0)
    );
  };
  const agentOptions = { keepAlive: true, maxSockets: 32, maxTotalSockets: 256, lookup };
  const httpAgent = new http.Agent(agentOptions);
  const httpsAgent = new https.Agent(agentOptions);

  function decoded(message: IncomingMessage, headers: Headers) {
    const encoding = headers.get("content-encoding")?.trim().toLowerCase();
    const decoder =
      encoding === "gzip" || encoding === "x-gzip"
        ? zlib.createGunzip()
        : encoding === "deflate"
          ? zlib.createInflate()
          : encoding === "br"
            ? zlib.createBrotliDecompress()
            : undefined;
    if (!decoder) return message;
    headers.delete("content-encoding");
    headers.delete("content-length");
    return stream.pipeline(message, decoder, () => undefined);
  }

  return (url, { method, headers, body, signal }) =>
    new Promise<Response>((fulfil, reject) => {
      // Sockets skip the lookup when the host is already an IP address.
      const literal = url.hostname.replace(/^\[|\]$/g, "");
      if (net.isIP(literal) && !isPublicAddress(literal))
        return reject(new BlockedUrlError("it is not a public address"));
      if (signal.aborted) return reject(signal.reason);

      const outgoing = Object.fromEntries(headers);
      outgoing["accept-encoding"] ??= headers.has("range") ? "identity" : "gzip, deflate, br";
      const secure = url.protocol === "https:";
      const request = (secure ? https : http).request(
        url,
        {
          method,
          headers: outgoing,
          lookup,
          agent: secure ? httpsAgent : httpAgent,
          ...(options.ca ? { ca: options.ca } : {})
        },
        (message) => {
          const responseHeaders = new Headers();
          for (let index = 0; index < message.rawHeaders.length; index += 2) {
            try {
              responseHeaders.append(message.rawHeaders[index]!, message.rawHeaders[index + 1]!);
            } catch {
              // A malformed header is not worth losing the response for.
            }
          }
          const status = message.statusCode ?? 502;
          const empty = method === "HEAD" || [204, 205, 304].includes(status);
          if (empty) message.resume();
          const content = empty ? null : decoded(message, responseHeaders);
          fulfil(
            new Response(
              content && (stream.Readable.toWeb(content) as unknown as ReadableStream<Uint8Array>),
              {
                status,
                headers: responseHeaders
              }
            )
          );
        }
      );
      const abort = () => request.destroy(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      request.on("close", () => signal.removeEventListener("abort", abort));
      request.on("error", reject);
      request.end(body);
    });
}
