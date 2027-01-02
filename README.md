# PeakStream

Live Url: https://peakstreamtv.vercel.app

A free and open-source streaming platform for streaming movies and TV shows and anime.

Built to be fast, simple, and modern without unnecessary clutter.

## Features

- Fast streaming experience
- Free and Open source

## Development — Setup & Run

Clone the repo

```bash
git clone https://github.com/FishyServices/FishyStream.git
cd FishyStream
```

Environment

1. Copy `.env.example` to `.env`:

2. Edit `.env`. Every value is optional; each one turns on the feature it names.

- Anime release dates: create an application in your AnimeSchedule account, then configure `ANIMESCHEDULE_API_TOKEN`
- AniDub's anonymous API quota is 100 lookups per day per server IP. Configure the optional `ANIDUB_API_KEY` as a Cloudflare Pages secret to raise the quota.
