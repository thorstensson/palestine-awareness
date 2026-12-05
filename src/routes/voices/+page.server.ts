import type { PageServerLoad } from './$types'
import {
  getVoices,
  SECTION_URL,
  VOICES_CACHE_HEADERS,
} from '$lib/server/voices'

export const load: PageServerLoad = async ({ setHeaders }) => {
  // $lib/server can't be imported by the page itself, so the link comes from here
  const sectionUrl = SECTION_URL

  try {
    const voices = await getVoices()
    setHeaders(VOICES_CACHE_HEADERS)
    return { voices, sectionUrl, error: null }
  } catch (error) {
    console.error('Error loading voices:', error)
    // never let the CDN hold an error page for a day
    setHeaders({ 'cache-control': 'no-store' })
    return {
      voices: [],
      sectionUrl,
      error: 'Voices are unavailable right now. Please try again later.',
    }
  }
}
