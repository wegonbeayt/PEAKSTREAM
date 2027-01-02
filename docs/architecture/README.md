# Architecture map

PeakStream has five practical module groups.

## App and UI

`src/app/` starts the React tree, routing, settings, and analytics. `packages/mobile/` owns native platform detection and the Android project. `src/pages/` composes route-level views. `src/ui/components/` renders reusable views such as cards, rows, the content detail modal, and video players.

## Catalog

`src/features/catalog/queries/` reads TMDB and IMDb data through `packages/providers/`, normalizes provider results into shared content types, and serves discovery hooks. `src/features/catalog/model/` holds catalog-facing types and policy. `taste.ts` turns viewer state into taste and ranks picks; it has no storage or network access, so its tests need neither.

## Playback

`src/features/playback/` owns the playback session and diagnostics. `packages/providers/src/playback/` resolves stream sources, groups providers, chooses a source, and builds embed URLs. `src/ui/components/VideoPlayer.tsx` and `CustomVideoPlayer.tsx` consume the session.

## Server code

`api/` holds the Vercel functions and is the only server code that the live site runs. `packages/scraper/` resolves streams and proxies media for the custom player, and `functions/` mounts it on Cloudflare Pages. Every outbound request of the scraper goes through `packages/scraper/src/network/safeFetch.ts`.

## Viewer state

`src/features/library/` owns React access to bookmark, history, and progress. `src/shared/storage/` owns how they, settings, folders, and caches are kept in the browser. There is no account or database.

## Seam rules

- Keep provider-specific URL and response details behind `packages/providers/`.
- Keep browser storage behind storage modules.
- A seam earns its cost when two adapters or two test implementations need the same interface.
- Tests should cross the module interface. Helpers stay private unless callers need them.

For current file ownership, inspect the source tree and package scripts. This map records reasons and seams, not a second copy of every export.
