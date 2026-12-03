![Image](https://github.com/user-attachments/assets/a6c3f970-525c-4880-bdc7-fd974b715bee)
![Image](https://github.com/user-attachments/assets/dcc1349d-9af8-4fd9-8640-7b37bb660f57)
<br />
<br />

# Palestine Awareness

A SvelteKit application for visualizing displacement events in Palestine, alongside the latest news from Gaza and the West Bank. In the shadow of the atrocities taking place in Gaza, displacement is a daily reality for many Palestinians.

:pray: .T

## View & Consider

https://palestine-awareness.thomasthorstensson.com/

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

### Side panel

- Map and News menu, the headline displacement figures (total displaced, events, Gaza, West Bank), shown on every page
- A column on the right on wide screens, a strip across the top on phones and tablets

## Tech Stack

- SvelteKit (Svelte 5) with TypeScript
- SCSS
- Mapbox GL JS
- IDMC Internal Displacement Updates (IDU) API
- World News API
- Netlify

## How It Works

Both data sources are fetched on the server, so API keys never reach the browser.

- **Displacement data** comes from the IDMC IDU feed for the last 180 days, filtered to Palestine and grouped into one marker per real location (`src/lib/server/events.ts`). It is kept in memory for an hour and served through `/api/events` for the map, and through the root layout for the side panel figures.
- **News** comes from World News API's Search News endpoint: 50 articles per fetch, filtered down to the newest 10 (`src/lib/server/news.ts`). The list is refreshed every 8 hours, which keeps the site well inside the free plan's 50 points a day. An article opened from an older link is fetched on its own.
- **Caching** uses Netlify's CDN with the `durable` directive, so all edge nodes share one cached copy instead of each calling the APIs. If an API fails, the last good copy is served.

## Project Structure

```
src/
  lib/
    components/SidePanel.svelte  menu, figures and logo, shared by every page
    images.ts                    hides failed and too-small news images
    server/events.ts             IDMC fetch, markers and summary
    server/news.ts               World News fetch, filters and caching
  routes/
    +layout.svelte               page shell with the side panel
    +layout.server.ts            loads the side panel figures
    +page.svelte                 the map
    api/events/+server.ts        displacement data for the map
    news/+page.svelte            article grid
    news/[id]/+page.svelte       full article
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

For deployment, add the same two variables to the site's environment variables on Netlify.

## Data Sources

- Displacement event data is fetched live from the [IDMC IDU API](https://helix-tools-api.idmcdb.org/external-api/#/operations-tag-IDU).
- News articles are provided by [World News API](https://worldnewsapi.com/). Articles remain the work of their original publishers, linked from every article page.
