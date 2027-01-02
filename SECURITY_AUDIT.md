# Security audit

2 January 2027. Covers the code on `main` at `5b0618f` and the fixes on `security/hardening`.

This is a code review with tests and local attacks. It is not a penetration-test certificate, and it does not show that the site has no other weaknesses.

## Summary

The reported holes in the scraper and its media proxies were real. Each one was confirmed by attacking a copy of the server on a private machine. **None of them could be reached on peakstreamtv.vercel.app**, because that site runs one server function, `/api/anime`, and answers 404 for every scraper and proxy address. They mattered to anyone who ran the project on their own computer, and would have mattered as soon as the scraper was deployed.

All confirmed holes in the code are fixed on this branch. One item outside the code needs the owner: a retired service should be switched off (finding 5).

| #   | Finding                                                                    | Severity                             | Reachable on the live site | State                              |
| --- | -------------------------------------------------------------------------- | ------------------------------------ | -------------------------- | ---------------------------------- |
| 1   | Proxies fetched private and internal addresses (SSRF)                      | High; Critical on an ordinary server | No                         | Fixed                              |
| 2   | Proxies were open to anyone, with any headers                              | High                                 | No                         | Fixed                              |
| 3   | Proxied HTML was served as a page of this site                             | High                                 | No                         | Fixed                              |
| 4   | Certificates were not verified                                             | High                                 | No                         | Fixed                              |
| 5   | A retired service is still switched on                                     | Given to the owner directly          | Separate service           | **Owner must act**                 |
| 6   | No limits on requests, time, size or parallel work                         | Medium                               | No                         | Fixed in code; see remaining risks |
| 7   | Extra query text skipped the cache of `/api/anime`                         | Medium                               | **Yes**                    | Fixed                              |
| 8   | Every website could read the API (CORS `*`)                                | Medium                               | No                         | Fixed                              |
| 9   | Logs held signed links and upstream content                                | Low                                  | No                         | Fixed                              |
| 10  | 39 known problems in dependencies of the Android tool                      | Low                                  | No                         | Fixed                              |
| 11  | One search could trigger thousands of upstream requests                    | Medium                               | No                         | Fixed                              |
| 12  | A catch-all route forwarded requests, cookies included, to the old backend | Medium                               | No                         | Removed                            |

## Findings

### 1. Server-side request forgery

- **Where:** `target()` and all four routes in `packages/scraper/src/proxy/routes.ts`; `fetchProvider()` and `isPlayableStream()` in `providers/fetcher.ts`; the catch-all provider in `providers/catalog.ts`. `isHttpUrl()` in `providers/media.ts` only checked the scheme.
- **Attack:** ask `/api/ts-proxy` for `http://127.0.0.1:…`, a private address, or a cloud metadata address. Redirects, decimal and hexadecimal addresses, `localhost`, and addresses with credentials worked too.
- **Impact:** reads anything that the server can reach. On a cloud server that can include its credentials. Cloudflare blocks private addresses itself, so the impact there is lower.
- **Status:** confirmed. Returned the content of a private test server.
- **Fix:** every outbound request goes through `packages/scraper/src/network/safeFetch.ts`. It allows http and https on a short list of ports, and refuses credentials, local names, and every private, loopback, link-local, carrier, multicast, reserved and documentation range. For IPv6 it allows only public unicast, which also refuses IPv4 hidden inside IPv6. Names are resolved once, every answer must be public, and the connection uses the address that was checked, so DNS rebinding has nothing to change. Every redirect is judged the same way, with at most five.

### 2. Open proxy

- **Where:** the same routes, and the `headers` parameter.
- **Attack:** use the site as a free relay to any public address, with any headers, hidden behind the site's address.
- **Impact:** bandwidth bills, blocked IP addresses, and abuse complaints against the owner.
- **Status:** confirmed.
- **Fix:** the proxies only serve links that the server signed (`proxy/signing.ts`, HMAC-SHA-256). The signature covers the route, address, headers and expiry of about six hours. Visitors can no longer choose headers. The scrape routes only visit known players (`isPlayerUrl()`), which replaces the rule that matched every address. Video hosts change constantly, so a list of allowed video hosts would break playback; signing does not.

### 3. Foreign pages on this site's address

- **Where:** `media-proxy`, `ts-proxy` and `subtitle-proxy` repeated the upstream's `Content-Type`.
- **Attack:** send a visitor a link to the site's own proxy that shows an attacker's page.
- **Impact:** phishing under the site's name, and scripts that can read what the site stores in the browser.
- **Status:** confirmed. Not part of the earlier report.
- **Fix:** only audio and video types pass. Everything else becomes a plain download. All proxied answers also carry `nosniff` and a CSP that sandboxes them.

### 4. Certificates

- **Where:** `INSECURE_TLS` in `providers/fetcher.ts`, used in 16 files.
- **Attack:** someone on the network path answers in place of a provider.
- **Impact:** replaced video links and subtitles.
- **Status:** confirmed. A self-signed certificate for another name was accepted.
- **Fix:** removed everywhere, with no fallback. 39 provider and API hosts were tried from a browser: 32 have valid certificates, 2 did not respond, and 5 could not be checked because the test browser blocks them. No certificate error was seen.

### 5. Retired service

The site stopped using an outside service when accounts were removed. It should be switched off in its own dashboard. Nothing in this repository can do that. The details went to the owner directly, because this file is public.

### 6. Limits

- **Where:** all scraper routes. `/api/scrape/auto` tried up to 50 players with up to ten requests for each step and no time limit. Queues and caches could grow without end.
- **Fix:** limits per visitor and minute, by kind of request; at most 24 open streams per visitor; bounded queues, caches, body sizes and answer sizes; 15 seconds to answer and 20 seconds of silence at most; 3 attempts instead of 5; 60 seconds for the automatic search. Compressed answers are measured after unpacking. The local server now listens on the local computer only.

### 7. Cache bypass on `/api/anime`

- **Attack:** add `&x=1`, `&x=2`, and so on. Each one cost about forty upstream requests.
- **Status:** confirmed on the live site.
- **Fix:** unknown, repeated, reordered or invalid parameters are sent to the one cached answer. Uncached answers are limited to 60 per visitor and minute, with a ceiling on parallel work.

### 8. CORS

- **Fix:** removed. The site calls its API from its own origin, so no other origin needs access. `Cross-Origin-Resource-Policy: same-origin` also stops other sites from embedding proxied video. During development, Vite passes API calls on, so no exception is needed there either.

### 9. Logs and secrets

- **Fix:** `network/log.ts` keeps the host and drops paths, queries and upstream content. Errors sent to visitors no longer repeat internal details.
- No private keys were found in the code or in its 44 commits. The TMDB key in the code is public by design, since browsers use it. It is shared with the project this site was based on, so its owner could withdraw it.

### 10. Dependencies

- `tar`, `glob` and `uuid` are pinned to fixed versions, and the Android command-line tool is now a development dependency. `bun audit` reports no known problems. Creating an Android project with the pinned versions works.

### 11 and 12. Cloudflare API

- The Miruro search walked through every page up to the one asked for. It now stops at 20.
- Unknown API addresses were forwarded to the old backend. They now answer 404.

### Accounts and data isolation

Accounts, roles and the shared database were removed before this audit. Watchlists, history and settings stay in each visitor's browser, and no endpoint changes data for anyone else. There is therefore nothing to isolate on the server, and no check for user or admin roles to test. A test confirms that the API has no address that accepts changes.

## Headers

| Header                                                                                                   | Change                                           |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Content-Security-Policy                                                                                  | `wss:` and remote fonts removed; neither is used |
| Cross-Origin-Resource-Policy                                                                             | Added for `/api`                                 |
| X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy | Already correct                                  |
| Strict-Transport-Security                                                                                | Sent by Vercel                                   |

`https:` stays allowed for images, media, connections and frames. Players move between hosts and redirect inside their frames, so a fixed list would break them. Scripts may only come from this site. `public/_headers` gives a Cloudflare deployment the same rules.

## Remaining risks

- **Limits are counted per server instance.** A large attack is spread over several instances, each with its own count. The host's firewall has to hold the overall limit; see below.
- **Visitors behind one shared address share one limit.** This only concerns uncached answers.
- **Embedded players are third parties.** They can show adverts or try to open other pages. Sandboxing the frames would stop that, but many players refuse to run in a sandbox.
- **Providers choose the video address.** A hostile provider could point a viewer's stream at any public address, but not at a private one, and never as a page.
- **https may redirect to http**, because some video hosts do so.
- **The scraper was not tested against real providers.** The test machine cannot reach them, and the live site does not run the scraper. Its tests use local servers and cover playlists, keys, segments, ranges and subtitles.
- The Cloudflare deployment file in `.github/workflows` belongs to the original project and only runs on a `master` branch.

## Tests

| Check                             | Result                                                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Type check                        | Passed. `@fishy/ui` cannot be downloaded on the test machine, so its types were checked by the Vercel build only |
| Unit and integration tests        | 219 passed, 4 failed, 30 skipped                                                                                 |
| Production build                  | Passed on Vercel                                                                                                 |
| Cloudflare bundle                 | Builds, and answered correctly in Cloudflare's local runtime                                                     |
| Dependency audit                  | 0 known problems (39 before)                                                                                     |
| Original attacks repeated         | All refused                                                                                                      |
| Protections removed one at a time | Tests failed each time, as they should                                                                           |

The 4 failures exist on `main` too. They expect outdated provider addresses and anime titles, and have nothing to do with security. The 30 skipped tests need live providers.

The project has no separate linter; `bun run lint` is the type check.

## Deployment

1. Switch off the retired service (finding 5).
2. Add the free rate-limit rule in Vercel, under Firewall: path starts with `/api`, 100 requests per 60 seconds per IP address, then answer 429. The Hobby plan includes one such rule.
3. Do not deploy the scraper without `PROXY_SIGNING_SECRET`. It stays off until that is set; see `.env.example`.
4. Repeat `bun audit` and `bun run test` before each release.
