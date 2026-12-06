import { error } from '@sveltejs/kit'
import type { Config } from '@sveltejs/adapter-vercel'
import type { PageServerLoad } from './$types'
import {
  getLatestNews,
  NEWS_CACHE_HEADERS,
  NEWS_TTL_SECONDS,
} from '$lib/server/news'

/**
 * Vercel's ISR keeps one shared copy for the whole deployment, so the
 * World News API is called about once per refresh, not once per CDN region.
 */
export const config: Config = {
  isr: { expiration: NEWS_TTL_SECONDS },
}

export const load: PageServerLoad = async ({ setHeaders }) => {
  try {
    const articles = await getLatestNews()
    setHeaders(NEWS_CACHE_HEADERS)

    // the list only needs card fields, not every article's full text
    return {
      articles: articles.map(({ id, title, excerpt, image, date, source }) => ({
        id,
        title,
        excerpt,
        image,
        date,
        source,
      })),
      error: null,
    }
  } catch (err) {
    console.error('Error loading news:', err)
    // a 503 counts as a failed refresh: ISR keeps serving the last good copy
    // and retries, where a 200 "unavailable" page would be stored for 8 hours
    error(503, 'News is unavailable right now. Please try again later.')
  }
}
