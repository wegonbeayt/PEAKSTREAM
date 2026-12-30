# Product truth

PeakStream is a free, open-source streaming hub for movies, TV shows, and anime. It finds metadata and playback sources from external providers, then presents them in one dark, touch-friendly app.

## Product promises

- Discovery stays quick: home, browse, search, curated picks, and recommendations show poster-led content.
- The home hero features titles from TMDB weekly movie trends and a compact TMDB worldwide-popularity panel. The home also shows ranked Top 10 movies using TMDB global popularity, weekly trends, and upcoming-movie feeds, followed by Popular series and New releases rails. PeakStream captures the TMDB global-popularity chart daily to show 7-day and 30-day rank movement; the comparison history is collected by PeakStream, not supplied by TMDB. These are external popularity signals, not verified streaming view counts, and never use PeakStream viewing history.
- Playback stays direct: a title opens a provider source with movie or episode context preserved.
- Personal state follows the viewer: bookmark folders, watch statuses, and optional target seasons, watch history, progress, and playback preferences work for signed-in users. Anime progress can also sync with linked AniList and MyAnimeList accounts.

## Scope

The app owns content presentation, provider selection, playback navigation, and viewer state. It can reconcile matching anime progress with linked tracking services. External metadata providers, streaming providers, Clerk, and Convex remain outside the app's ownership.

When a change affects product behaviour, update this file only when the promise or scope changes. Use the code and `package.json` for current implementation details.
