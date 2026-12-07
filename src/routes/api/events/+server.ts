import { json } from '@sveltejs/kit'
import { getEvents } from '$lib/server/events'

/**
 * @param param0
 * @returns
 */
export async function GET({ setHeaders }) {
  setHeaders({
    'cache-control':
      'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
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
