# Scraper

`@fishy/scraper` owns provider page resolution, stream extraction, source selection,
and media proxying. It has no React, TSX, or presentation code. The package has
two entry points: the Hono server (`@fishy/scraper`) and a typed client
(`@fishy/scraper/client`) for websites that call that server.

## Use from a website

Run the server alongside your website and configure its origin once. The client
validates scraper responses and keeps route names and query parameters inside
the package.

```ts
import { createScraperClient } from "@fishy/scraper/client";

const scraper = createScraperClient({ baseUrl: window.location.origin });
const result = await scraper.scrape(embedUrl, signal);
const stream = result.source;
const options = result.sourceOptions;

const firstOption = options[0];
const selectedStream = firstOption
  ? await scraper.resolveSource(embedUrl, firstOption.key, signal)
  : stream;
```

`ScrapedStream.streamUrl` is a URL served through the scraper's media proxy and
can be passed to any player. `resolveSource` is for providers that expose
multiple servers. Both calls accept an optional `AbortSignal`.

## Run the server

The default export from `@fishy/scraper` is the Hono app. Mount it under the same origin as the
website: other origins cannot read its answers. It exposes stream resolution, alternate source
resolution, and media proxy routes. Pass these values with each request:

```ts
app.fetch(request, {
  // At least 32 random characters, the same on every instance. Keep it secret.
  PROXY_SIGNING_SECRET: process.env.PROXY_SIGNING_SECRET,
  // The visitor's address as the host reports it. Limits are counted per address.
  CLIENT_IP: addressFromTheHost
});
```

`bun run dev` listens on this computer only and makes its own secret.

## Security rules

- Every outbound request goes through `safeFetch`. It refuses private addresses, checks each
  redirect, connects to the address that it checked, and always verifies certificates. A test fails
  when other code calls `fetch`.
- The scrape routes only visit players listed in `providers/catalog.ts`. Add a new player's host
  there.
- The media proxies only serve links that this server signed, and those links expire.
- Proxied content is never served as a web page.
- Log through `createLog`, which drops paths and queries.

## Known to work

### Anime

- [MegaPlay](https://megaplay.buzz)
- [VidNest](https://vidnest.fun)

### Movies & TV

- [111movies](https://111movies.net)
- [FilmU](https://embed.filmu.in)
- [vidZen](https://vidzen.fun)
- [vidLove](https://vidlove.cc)

// not setup yet

## Downloads

The scraper can get downloads from the providers. examples: https://github.com/FishyServices/FishyStream/blob/master/src/ui/components/custom-video-player/downloads.ts
