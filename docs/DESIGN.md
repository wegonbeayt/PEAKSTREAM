---
name: PeakStream
description: High-speed, cinematic, ad-free streaming aggregator for films, series, and anime.
colors:
  primary: "oklch(0.99 0 0)"
  primary-foreground: "oklch(0.12 0 0)"
  background: "oklch(0.1 0 0)"
  foreground: "oklch(0.975 0 0)"
  card: "oklch(0.165 0 0)"
  popover: "oklch(0.155 0 0)"
  muted: "oklch(0.22 0 0)"
  muted-foreground: "oklch(0.68 0 0)"
  accent: "oklch(0.26 0 0)"
  destructive: "oklch(0.62 0.18 25)"
  border: "oklch(0.32 0 0)"
typography:
  fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
  title-display: "clamp(2.5rem, 5.2vw, 5.25rem) / 800"
  section-title: "1.5rem, 2rem from sm / 700"
  eyebrow: "0.6875rem / 700 / uppercase / 0.22em"
---

# Design System: PeakStream

## Overview

PeakStream is monochrome: a near-black canvas, white controls, and grey secondary text. Artwork is the only strong colour on a page. Tokens and shared classes live in `src/index.css`; components come from `@fishy/ui`.

## Colors

- White (`--primary`) marks the one main action, the active filter, and progress. Its text is black.
- `--muted-foreground` is for metadata, inactive navigation, and descriptions.
- Hairlines and faint fills are made from `--color-foreground` at 3 to 16 percent, so they work in both themes.
- Ratings use a white star. Do not tint stars amber. The detail view shows source logos instead, in their own colours.
- The accent setting can replace `--primary`. The default accent is Monochrome (stored as `cyan`). The light theme uses the same neutral scale with a near-black primary.
- Colour is kept where it carries meaning: destructive actions, filler warnings, and the episode ratings table.

## Typography

Archivo is self-hosted from `public/fonts/` and used for everything except the wordmark.

- `.wordmark`: the PeakStream name, set in Bebas Neue capitals. Use it for the name only.
- `.title-display`: title names in the detail view, and page titles at a smaller size through `PageHeader`.
- `.section-title`: every row and section heading, through `SectionHeading`.
- `.eyebrow`: the wide-tracked capitals above a heading. Use it only for a short lead-in.
- Card titles are 14px semibold. Metadata is 12px.

## Layout

- `.page-shell-wide` is the page container, with 2.75rem side margins from `lg`.
- Desktop has a fixed top header (`.app-header`): wordmark, navigation pill, search, then install and account actions. It hides on scroll down and returns on scroll up.
- Mobile has `.app-topbar` and `.app-bottom-nav`, which respects `env(safe-area-inset-bottom)`.
- Content sits directly on the canvas. Do not wrap grids or rows in a panel.

## Shapes

- Controls are pills. They use `--radius-control`, which follows the corner shape setting.
- Artwork, rows, and panels use `rounded-xl`.
- Shared shapes for library buttons, inputs, selects, badges, menus, and tabs are set once in `src/index.css`.

## Components

- `TypeMark`: tells films and series apart without colour. A film is a single frame with the logo's play shape; a series is a stack of frames. It stands beside the page name on Films and Series.
- `Hero`: on Home it shows tonight's features. With `page` it opens Films or Series: page name and genres at the top, then a reel of its titles. Films use upright posters; series use wide stills and add the `EpisodeGuide`.
- `EpisodeGuide`: the next four episodes of the series in the hero, from where the viewer left off. Wide screens only.
- `GenrePicker`: genres to like on Films and Series, as landscape artwork with the genre's name. The still comes from the genre's best-rated popular title; cartoons only stand for Animation, Family, and Kids. It is built like `ServiceRail`, and plus and check mean the same as on title cards. What the viewer watches most comes first.
- `SectionHeading`: heading, fading rule, and actions on the right.
- `SegmentedControl`: a short set of exclusive options, such as All, Films, Series.
- `TitleCard`: artwork and caption for every title, in three shapes. `landscape` is the standard row card, with the title's logo over the artwork. `poster` is for grids, the Peak 10, and some rows. `wide` is large, three to a screen, and carries its logo and facts on the artwork instead of a caption.
- `ContentRow`: scrolling row with a type filter and previous and next buttons. `ranked` adds the outlined numerals.
- Rhythm on Home, Films, and Series: neighbouring rows never use the same shape, and tile rows or the `FranchisePanel` break up the cards. Use `wide` for at most two rows on a page, for what deserves the most attention. Rather leave a row out than add another.
- `FranchisePanel`: one franchise in release order. Its artwork and the next title to watch stand beside a numbered list that marks what was watched. It opens on the franchise the viewer watched last. Once per page.
- `ServiceRail`: streaming service logos on Home, Films, and Series. Each opens the catalog filtered to that service. Logos live in `public/services/`.
- `ServerChooser`: the row under the player with Reload player, Auto switch, the player type, and one chip per server. Chips are rounded rectangles and the active one is white. Servers are ranked, so they are labelled Main Server, Backup 1 to 5, then Server 1 onwards; the provider name is the tooltip.
- `TitleChips`, `MetaLine`, `ScoreLabel`: score, year, and other facts.
- `RatingBadges`: TMDB, IMDb, Metacritic, and Rotten Tomatoes scores in the detail view. Logos live in `public/ratings/`.
- `BackdropMedia`: full-bleed artwork with an optional ambient trailer. `TrailerVideo` plays the official YouTube trailer without visible player buttons. Its sound is on; when the browser refuses that, it turns on at the first click or key press. The artwork stays until YouTube's pause icon is gone, and the video is scaled so the black bars of cinema trailers fall outside the area. Keep the play button beside the title, not over the trailer.
- `ContentModal`: detail window layered over the dimmed page, with Episodes, Cast, Extras, and You may like as stacked sections.
- `Footer`: the wordmark and contact email under every page except the player and the sign-in screens.
- `.play-control` is the white play button. `.round-control` is the dark outlined control used over artwork.
- `.media-surface` is the faint bordered panel for settings, tools, and messages.

## Wording

Visible text says Films, Series, and Watchlist. Code and stored data keep `movie`, `tv`, and `bookmark`.

## Rules

- Keep touch targets at least 44px on mobile.
- Never make play or save available on hover only on touch screens.
- Use tokens instead of fixed colours in components.
