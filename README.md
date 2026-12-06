![Image](https://github.com/user-attachments/assets/a6c3f970-525c-4880-bdc7-fd974b715bee)
![Image](https://github.com/user-attachments/assets/dcc1349d-9af8-4fd9-8640-7b37bb660f57)
<br />
<br />

# Palestine Awareness

A SvelteKit application for visualizing displacement events in Palestine, alongside the latest news from Gaza and the West Bank. In the shadow of the atrocities taking place in Gaza, displacement is a daily reality for many Palestinians.

:pray: .T

## View & Consider

https://palestinedispatch.org/

## Features

### Displacement map

- Interactive Mapbox GL map of displacement events over the last 180 days
- Markers placed at IDMC's real per-location geocodes, not averaged centroids
- Clustered markers, with cluster labels counting reports rather than locations
- Conflict and disaster displacement shown in separate colours
- Approximate (district-level or coarser) placements drawn faded and outlined
- Grouped popups listing every report at a location, newest first, with figures and date ranges

### News

- The latest English-language articles on Gaza, the West Bank and Palestine, from outlets worldwide
- Full article text on the site, with a link to the original publisher
- Filtered for relevance: titles must mention Gaza, the West Bank or Palestine, and non-English text, very short stubs and repeats of the same story are dropped
- Small logo images and broken images are left out rather than stretched

### Voices

- Essays and reports from the West Bank, from the Palestinian Voices section of The Floutist on Substack
- Each title shown as a spoken line, with author and date, linking to the full piece on Substack
- A plain single column, no cards or images

### Side panel

- Map, News and Voices menu, the headline displacement figures (total displaced, events, Gaza, West Bank), shown on every page
- A column on the right on wide screens, a strip across the top on phones and tablets

## Tech Stack

- SvelteKit (Svelte 5) with TypeScript
- SCSS
- Mapbox GL JS
- IDMC Internal Displacement Updates (IDU) API
- World News API
- Substack RSS (The Floutist)
- Vercel

## How It Works

All data sources are fetched on the server, so API keys never reach the browser.

- **Displacement data** comes from the IDMC IDU feed for the last 180 days, filtered to Palestine and grouped into one marker per real location (`src/lib/server/events.ts`). It is kept in memory for an hour and served through `/api/events` for the map, and through the root layout for the side panel figures.
- **News** comes from World News API's Search News endpoint: 50 articles per fetch, filtered down to the newest 10 (`src/lib/server/news.ts`). The list is refreshed every 8 hours, which keeps the site well inside the free plan's 50 points a day. An article opened from an older link is fetched on its own.
- **Voices** come from the RSS feed of The Floutist's Palestinian Voices section (`src/lib/server/voices.ts`), read without an extra dependency. The section posts about once a month, so the list is refreshed once a day. No API key is needed.
- **Caching** for the news pages uses Vercel's ISR cache (`export const config` in `src/routes/news/+page.server.ts` and `news/[id]/+page.server.ts`). ISR keeps one shared copy per deployment, not one per CDN region, so the World News API is called about once every 8 hours, plus once after each new deploy. If a refresh fails, the page answers with a 503 and Vercel keeps serving the last good copy. The map data and Voices have no daily limit and are cached on Vercel's CDN through the `cache-control` header, which caches per region. For all three sources, the server also keeps the last good result in memory and serves it if an API fails.

## Project Structure

```
src/
  lib/
    components/SidePanel.svelte  menu, figures and logo, shared by every page
    images.ts                    hides failed and too-small news images
    server/events.ts             IDMC fetch, markers and summary
    server/news.ts               World News fetch, filters and caching
    server/voices.ts             Substack feed fetch and parsing
  routes/
    +layout.svelte               page shell with the side panel
    +layout.server.ts            loads the side panel figures
    +page.svelte                 the map
    api/events/+server.ts        displacement data for the map
    news/+page.svelte            article grid
    news/[id]/+page.svelte       full article
    voices/+page.svelte          Palestinian voices
  styles/                        SCSS variables, fonts and fluid type
```

## Development

Copy `.env.example` to `.env` and add your keys:

| Variable              | Purpose                                                           |
| --------------------- | ----------------------------------------------------------------- |
| `PUBLIC_MAPBOX_TOKEN` | Mapbox access token for the map                                   |
| `WORLD_NEWS_KEY`      | [World News API](https://worldnewsapi.com/) key (free plan works) |

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Type-check with:

```sh
npm run check
```

Each restart of the dev server fetches the news again, which costs about 1.5 of the free plan's 50 daily points.

For deployment, add the same two variables to the project's environment variables on Vercel.

## Data Sources

- Displacement event data is fetched live from the [IDMC IDU API](https://helix-tools-api.idmcdb.org/external-api/#/operations-tag-IDU).
- News articles are provided by [World News API](https://worldnewsapi.com/). Articles remain the work of their original publishers, linked from every article page.
- Voices are from [The Floutist — Palestinian Voices](https://thefloutist.substack.com/s/palestinian-voices) on Substack. Each piece remains the work of its author and is read in full on Substack.
