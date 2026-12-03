import { json } from '@sveltejs/kit'
import { getEvents } from '$lib/server/events'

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
