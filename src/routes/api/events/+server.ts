import { json } from '@sveltejs/kit'
import { getEvents } from '$lib/server/events'

/**
 * When you use +page.server.ts, SvelteKit's internal data serialization (__data.json) can be tricky to cache cleanly on Netlify's
 * durable edge cache without accidentally caching stale page shells or missing cache hits across regions.
 * By separating it into:
 * 1. $lib/server/events.ts (talks to IDMC)
 * 2. routes/api/events/+server.ts (serves plain JSON with netlify-cdn-cache-control: public, durable, s-maxage=3600...)
 * Netlify's CDN can store that single JSON response across all edge nodes globally for an hour, meaning your IDMC API only gets hit
 * once per hour regardless of how many users load your site.
 */

/**
 * @param param0
 * @returns
 */
export async function GET({ setHeaders }) {
  setHeaders({
    'cache-control':
      'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
    // Netlify's CDN only: `durable` shares one cached copy across every edge
    // node, so the function runs about once an hour instead of once per node
    'netlify-cdn-cache-control':
      'public, durable, s-maxage=3600, stale-while-revalidate=86400',
  })

  try {
    return json(await getEvents())
  } catch (error) {
    console.error('Error fetching IDMC displacement events:', error)

    return json(
      {
        success: false,
        error: 'Failed to load displacement events from IDMC',
      },
      { status: 500 }
    )
  }
}
