# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SvelteKit (Svelte 5, TypeScript, SCSS) site at https://palestinedispatch.org: a Mapbox map of displacement events in Palestine (IDMC), a news section (World News API) and a Voices page (The Floutist Substack RSS). Deployed on Vercel with `@sveltejs/adapter-vercel` (kept at ^6; 7.x needs SvelteKit 3).

## Commands

- `npm run dev`: dev server on port 5173 (`vite.config.ts`, `host: true`)
- `npm run check`: `svelte-kit sync` + `svelte-check` (type checking)
- `npm run build`: production build

There are no tests and no lint script. Prettier config is in `.prettierrc` (no semicolons, single quotes, 2 spaces, width 80).

Env vars (see `.env.example`): `PUBLIC_MAPBOX_TOKEN`, read in the browser through `$env/static/public`; `WORLD_NEWS_KEY`, read on the server only through `$env/dynamic/private`.

## Architecture

All external APIs are called from server-only modules in `src/lib/server/` (`events.ts`, `news.ts`, `voices.ts`). Pages can't import `$lib/server`, so values a page needs, such as `SECTION_URL` on Voices, are passed through its `+page.server.ts` load.

Each server module keeps the last good result in module memory and serves it if the upstream API fails. `news.ts` also merges simultaneous refreshes into one in-flight call, because the free plan allows one request at a time.

Data flow per section:
- **Map:** `+page.svelte` fetches `/api/events` from the browser. `api/events/+server.ts` wraps `getEvents()` and sets CDN cache headers (1 h). The side panel figures come from `getSummary()` in `+layout.server.ts`, which returns `summary: null` on failure so the panel still renders.
- **News:** `news/+page.server.ts` and `news/[id]/+page.server.ts` use Vercel ISR (`export const config = { isr: { expiration: NEWS_TTL_SECONDS } }`, 8 h). On failure the list load throws a 503, so ISR keeps the last good copy instead of storing an error page. An article not in the latest list is fetched by id and kept in an in-memory map of up to 100.
- **Voices:** `voices/+page.server.ts` caches for 24 h through `cache-control`. On failure it sets `no-store` and returns an `error` string.

News filtering in `news.ts` (title-only query, minimum text length, an English common-word ratio, repeat-story detection by shared title words) fetches 50 articles to show 10.

## Constraints

- World News API free plan: 50 points a day. A search costs about 1.5 points. Every dev server restart fetches the news again, so avoid unnecessary restarts, and keep `NEWS_TTL_SECONDS` changes in mind against the daily budget.
- Fonts load from `assets.thomasthorstensson.photography`, which is controlled by a CORS allow-list outside this repo.
- Netlify leftovers from before the Vercel move: `netlify.toml`, and `netlify-cdn-cache-control` headers in `news.ts`, `voices.ts` and `api/events/+server.ts`. Vercel ignores them.
