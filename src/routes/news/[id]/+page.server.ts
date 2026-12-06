import { error } from '@sveltejs/kit'
import type { Config } from '@sveltejs/adapter-vercel'
import type { PageServerLoad } from './$types'
import {
  getArticle,
  NEWS_CACHE_HEADERS,
  NEWS_TTL_SECONDS,
} from '$lib/server/news'

/** One shared copy per article for the whole deployment, as on /news. */
export const config: Config = {
  isr: { expiration: NEWS_TTL_SECONDS },
}

export const load: PageServerLoad = async ({ params, setHeaders }) => {
  // only numeric ids reach the API
  if (!/^\d+$/.test(params.id)) error(404, 'Article not found')

  let article
  try {
    article = await getArticle(Number(params.id))
  } catch (err) {
    console.error(`Error loading article ${params.id}:`, err)
    error(503, 'This article is unavailable right now.')
  }

  if (!article) error(404, 'Article not found')

  setHeaders(NEWS_CACHE_HEADERS)
  return { article }
}
