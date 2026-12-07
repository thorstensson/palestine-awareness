import { json } from '@sveltejs/kit'
import type { Config } from '@sveltejs/adapter-vercel'
import type { RequestHandler } from './$types'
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

export const GET: RequestHandler = async ({ setHeaders }) => {
  try {
    const articles = await getLatestNews()
    setHeaders(NEWS_CACHE_HEADERS)

    // the list only needs card fields, not every article's full text
    return json(
      articles.map(({ id, title, excerpt, image, date, source }) => ({
        id,
        title,
        excerpt,
        image,
        date,
        source,
      }))
    )
  } catch (err) {
    console.error('Error loading news:', err)
    // a 503 counts as a failed refresh: ISR keeps serving the last good copy
    // and retries, where a 200 error response would be stored for 8 hours
    return json({ error: 'News is unavailable' }, { status: 503 })
  }
}
