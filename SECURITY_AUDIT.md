# Security audit

2 January 2027, in two rounds. Round one covered the scraper, its proxies and the API, and is live. Round two covered the browser side, subtitles, embeds, the Android project, hosting and the supply chain, starting from `d9f2948`.

What changed is in `SECURITY_HARDENING.md`, how it was tested in `SECURITY_TEST_REPORT.md`, and how to keep it that way in `SECURITY_OPERATIONS.md`.

This is a code review with tests and local attacks. It is not a penetration-test certificate, and it does not show that the site has no other weaknesses.

## Architecture

| Part                                            | What it is                                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Website                                         | React and Vite, served as static files by Vercel                                             |
| Server code on the live site                    | One read-only function, `/api/anime`, behind Vercel's cache                                  |
| Server code that is not deployed                | The scraper and media proxies in `packages/scraper`, and a Cloudflare version in `functions` |
| Accounts, roles, admin tools, uploads, database | None                                                                                         |
| Visitor data                                    | Watchlist, history and settings, kept in the visitor's own browser                           |
| Video                                           | Third-party players in frames                                                                |
| Android project                                 | The website in an app shell; not built or checked on a device here                           |

## Scope

Every item of the requested checklist was looked at. Password storage, sessions, login limits, CSRF, admin rights, uploads, storage buckets and database access do not apply, because the site has none of these. Anything that adds accounts or uploads later needs its own review first.

## Summary

The reported holes in the scraper and its media proxies were real. Each one was confirmed by attacking a copy of the server on a private machine. **None of them could be reached on peakstreamtv.vercel.app**, because that site runs one server function, `/api/anime`, and answers 404 for every scraper and proxy address. They mattered to anyone who ran the project on their own computer, and would have mattered as soon as the scraper was deployed.

All confirmed holes in the code are fixed, except finding 21, which the content security policy blocks. Two items outside the code need the owner: findings 5 and 20.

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

### Round two

| #   | Finding                                                           | Severity                    | Reachable on the live site | State              |
| --- | ----------------------------------------------------------------- | --------------------------- | -------------------------- | ------------------ |
| 13  | A subtitle file could put its own elements on top of the player   | Medium                      | No                         | Fixed              |
| 14  | Names of subtitles, audio tracks and servers were shown as HTML   | Medium                      | No                         | Fixed              |
| 15  | Visitor statistics received what people searched for              | Low                         | **Yes**                    | Fixed              |
| 16  | Tokens of the former sign-in service stayed in returning browsers | Low                         | **Yes**                    | Fixed              |
| 17  | The browser could send data to any https address                  | Low                         | **Yes**                    | Fixed              |
| 18  | Ids in addresses went into requests unchecked                     | Low                         | **Yes**                    | Fixed              |
| 19  | `/api/anime` could run for five minutes                           | Low                         | **Yes**                    | Fixed              |
| 20  | Unused credentials are still stored with the host                 | Given to the owner directly | No                         | **Owner must act** |
| 21  | The download tool loads a script from a CDN without checking it   | Low                         | No, blocked by the policy  | Open               |

"Fixed" in round two means fixed in the code. It reaches visitors once it is published.

The round also found three faults that are not about security, and fixed them: backup files with watch history could not be imported since accounts were removed, complete backups without anime were never accepted, and the settings window opened outside of the screen on phones.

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

### 13. Subtitles

- **Where:** `sanitizeSubtitleMarkup()` in `CustomVideoPlayer.tsx`. The player shows subtitles as HTML.
- **Attack:** end a subtitle file with a tag that is never closed. The cleaner only looked for complete tags, and the player's own markup then completed it. In a browser this placed an invisible link over the whole video.
- **Impact:** phishing. Scripts were already blocked by the content security policy.
- **Status:** confirmed in a browser. The custom player has no server on the live site.
- **Fix:** everything that is not plain formatting becomes text, instead of looking for what to remove. 17 samples are harmless in a real browser.

### 14. Names from other services

- **Where:** menu entries in `CustomVideoPlayer.tsx`. The names come from subtitle services, players and playlists.
- **Status:** confirmed by reading the code and the player library.
- **Fix:** they are escaped.

### 15. Statistics

- **Where:** `<Analytics />` in `src/app/main.tsx`.
- **Evidence:** the request that the live site sent contained the full search text.
- **Fix:** the part of the address after `?` is removed before it is sent.

### 16. Former sign-in service

- **Evidence:** cookies and storage entries with its tokens were still present in a browser that had used the site before.
- **Fix:** they are deleted on the next visit.

### 17. Content security policy

- **Fix:** connections are limited to the six services that the site uses, media to this site, and frames to https. Tried on 16 page views of the live site. Nothing was blocked that should work.

### 18. Ids in addresses

- **Attack:** a link with a crafted id could make the page ask the film database, or a player, for another path.
- **Impact:** small. Both only answer with public data.
- **Fix:** only numbers and IMDb ids are accepted.

### 19. Running time

- **Fix:** 60 seconds at most, set in `vercel.json`. Each upstream request already stopped after 10.

### 21. Download tool

`custom-video-player/downloads.ts` loads FFmpeg from a CDN without an integrity check. The policy blocks it on the live site, where the feature does not work anyway. Host the files on this site before the scraper is ever deployed.

### Checked without findings

- No open redirects, no links that could run scripts, and no use of `eval`.
- Messages from players are only accepted from their own frame and a known origin.
- Backup files are limited to 5 MB, and only known settings and library entries are read.
- No source maps, environment files or project files are published.
- Packages are pinned by a lockfile with checksums. No package runs an install script.
- Previews need a Vercel login. The API answers 405 to anything but reading.

### Accounts and data isolation

Accounts, roles and the shared database were removed before this audit. Watchlists, history and settings stay in each visitor's browser, and no endpoint changes data for anyone else. There is therefore nothing to isolate on the server, and no check for user or admin roles to test. A test confirms that the API has no address that accepts changes.

## Headers

| Header                                                                                                   | Change                                                              |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Content-Security-Policy                                                                                  | Scripts, fonts, media and connections limited to what the site uses |
| Cross-Origin-Resource-Policy                                                                             | Added for `/api`                                                    |
| X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy | Already correct                                                     |
| Strict-Transport-Security                                                                                | Sent by Vercel                                                      |

`https:` stays allowed for images and frames. Posters come from many hosts, and players move between hosts and redirect inside their frames, so fixed lists would break them. Styles may be inline, which the interface library needs. `public/_headers` gives a Cloudflare deployment the same rules.

## Remaining risks

- **Limits are counted per server instance.** A large attack is spread over several instances, each with its own count. The host's firewall has to hold the overall limit; see below.
- **Visitors behind one shared address share one limit.** This only concerns uncached answers.
- **Embedded players are the largest risk to visitors.** They are third parties that can show misleading adverts or open other pages when clicked. Nothing on this site controls what they show. Sandboxing the frames would limit them, but many refuse to run in a sandbox.
- **Providers choose the video address.** A hostile provider could point a viewer's stream at any public address, but not at a private one, and never as a page.
- **https may redirect to http**, because some video hosts do so.
- **The scraper was not tested against real providers.** The test machine cannot reach them, and the live site does not run the scraper. Its tests use local servers and cover playlists, keys, segments, ranges and subtitles.
- The Cloudflare deployment file in `.github/workflows` belongs to the original project and only runs on a `master` branch.

- **The Android app has no content security policy.** It loads the site's files from the device, where the host's headers do not apply.
- **Nobody is alerted when something goes wrong.** See `SECURITY_OPERATIONS.md`.

## Not verified

- Actual video playback. The test browser shows an empty player, on the live site as well.
- The scraper with real providers, and the Android app.
- The installed web app. The test browser does not register service workers.
- Account settings at GitHub and Vercel, such as two-factor sign-in.
- Load, denial of service, and a test by an independent person.

## Deployment

The steps are in `SECURITY_HARDENING.md`.
