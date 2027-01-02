# Domain context

Use these terms when describing code and tests.

## Content

**Content** is a movie or TV title identified by a TMDB content ID. A `ContentCard` supports grids and rows. A `ContentDetail` supports the detail modal. A `ContentPlayback` contains the identifiers needed to resolve a watch session.

**Catalog** is the read side of discovery. It turns provider metadata into PeakStream content shapes for home, browse, search, detail, seasons, credits, videos, and recommendations.

**Recommendation seed** is a watched, saved, or currently watched title used to choose related content. Folder scope can include or exclude saved titles from the seed set.

**Taste** is how strongly a viewer leans toward each genre, worked out from watch history, bookmarks, and interests. Films and series each have their own, and both learn from all titles.

**Interest** is a genre the viewer chose by hand on the Films or Series page. It is kept in browser storage and is part of every backup.

**Pick** is a suggested title together with the reason for it, such as "Because you saved Dune". Every reason names something the viewer really did. Never show an invented match score.

**Franchise** is a story told over several titles, listed in release order. Film franchises come from TMDB collections or a keyword and grow by themselves. TMDB has no collections for series, so `franchises.ts` lists those titles by hand.

## Playback

**Playback session** is the selected content, episode target, source list, selected provider, embed URL, resume position, and loading/error state needed by the video player.

**Stream source** is a provider URL candidate for one movie or episode. The provider catalog builds candidates; the playback session selects one.

**Server ranking** orders the stream sources of a title. Servers this viewer has played most come first, servers that failed in the last six hours come last, and ties keep the provider catalog order, which lists the most reliable servers first. The history stays in browser storage.

**Provider catalog** is the collection of external stream adapters and their URL, capability, origin, and progress metadata.

## Viewer state

**Bookmark** is a viewer's saved content, optionally grouped into folders, assigned a built-in or custom watch status, and targeted at one TV season.

**Watch history** is the viewer's recorded playback state, including completion and episode position.

**Watch progress** is the position and duration written during playback. It is kept in browser storage.

## Ownership rule

Catalog modules own content acquisition and normalization. Playback modules own source selection and session state. Library modules own bookmark, history, and progress. UI modules render these results and send user events through their interfaces.
