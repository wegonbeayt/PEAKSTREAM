# Security hardening

What protects PeakStream, where it lives, and what to know before changing it. The reasons are in `SECURITY_AUDIT.md`.

## Protections

| Protection                                                                                                                                             | Where                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| One guarded fetch for every outbound request: public addresses only, pinned connection, checked redirects, verified certificates, time and size limits | `packages/scraper/src/network/`                                    |
| Proxy links that only the server can make                                                                                                              | `packages/scraper/src/proxy/signing.ts`                            |
| Proxied files never shown as a page                                                                                                                    | `packages/scraper/src/proxy/routes.ts`                             |
| Limits per visitor and on parallel work                                                                                                                | `packages/scraper/src/proxy/rateLimit.ts`                          |
| One cached answer for equal anime requests, limits, and 60 seconds at most                                                                             | `api/anime.ts`, `vercel.json`                                      |
| Content security policy and other headers                                                                                                              | `vercel.json`, `public/_headers`                                   |
| Subtitles and names from other services shown as text                                                                                                  | `src/ui/components/custom-video-player/markup.ts`                  |
| Checked backup files                                                                                                                                   | `src/features/settings/backup.ts`                                  |
| Only ids accepted in addresses                                                                                                                         | `isCatalogId()` in `shared/content/contentMetadata.ts`             |
| No search text in statistics                                                                                                                           | `withoutQuery()` in `src/shared/analytics.ts`                      |
| Former sign-in data deleted                                                                                                                            | `clearSignInLeftovers()` in `src/shared/storage/browserStorage.ts` |
| Logs without links, tokens or foreign content                                                                                                          | `packages/scraper/src/network/log.ts`                              |

## Changed in round two

- New: `backup.ts`, `markup.ts`, and their tests; `tests/browser-rules.test.ts`.
- Changed: `vercel.json`, `public/_headers`, `public/sw.js`, `src/app/main.tsx`, `src/pages/SettingsPage.tsx`, `src/pages/WatchPage.tsx`, `src/shared/analytics.ts`, `src/shared/storage/browserStorage.ts`, `src/shared/storage/viewerStateStorage.ts`, `src/ui/components/ContentModal.tsx`, `src/ui/components/CustomVideoPlayer.tsx`, `shared/content/contentMetadata.ts`.
- No package was added and no feature was removed.

## Before you change something

- **A new service that the browser contacts** has to be added to `connect-src` in `vercel.json` and `public/_headers`. Otherwise the browser blocks it. A test keeps both files equal.
- **A new player** for the scraper has to be added to `packages/scraper/src/providers/catalog.ts`.
- **Files in `api/` and `functions/` become public addresses.** Keep tests and helpers elsewhere.
- **Statistics** no longer show what follows `?` in an address, such as campaign tags.
- **Accounts, uploads or payments** would need a new review first. None of the current protections cover them.

## Environment variables

Names only. All are optional.

| Name                                                        | Used for                                                                                             |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `TMDB_API_KEY`                                              | Own key for the film database                                                                        |
| `PROXY_SIGNING_SECRET`                                      | Turns on the scraper. Not needed for the live site                                                   |
| `OMDB_API_KEY`, `ANIMESCHEDULE_API_TOKEN`, `ANIDUB_API_KEY` | Ratings and release dates on Cloudflare                                                              |
| `VITE_UMAMI_WEBSITE_ID`, `VITE_UMAMI_SCRIPT_URL`            | Another statistics service. Its address would also have to be allowed in the content security policy |

Names that start with `VITE_` end up in the browser. Never put a secret in one.

## Manual steps

1. Switch off the retired service, and delete its unused credentials from the host's settings.
2. Add Vercel's rate-limit rule: **Firewall → Configure → New Rule**, request path starts with `/api`, 100 requests per 60 seconds per IP address, answer 429. The Hobby plan includes one such rule.
3. Do not deploy the scraper without `PROXY_SIGNING_SECRET`.
