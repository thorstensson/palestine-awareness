import type { PageServerLoad } from './$types'
import { getLatestNews, NEWS_CACHE_HEADERS } from '$lib/server/news'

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
  } catch (error) {
    console.error('Error loading news:', error)
    // never let the CDN hold an error page for 8 hours
    setHeaders({ 'cache-control': 'no-store' })
    return {
      articles: [],
      error: 'News is unavailable right now. Please try again later.',
    }
  }
}
