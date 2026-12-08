import { env } from '$env/dynamic/private'

const SEARCH_URL = 'https://api.worldnewsapi.com/search-news'
const RETRIEVE_URL = 'https://api.worldnewsapi.com/retrieve-news'

/**
 * Matched against titles only: matching article bodies pulled in unrelated
 * stories that mention Palestine once in passing.
 */
const QUERY =
  'Gaza OR "West Bank" OR Palestine OR Palestinian -"Palestine Action"'

/**
 * Fetch far more than we show: when one story dominates the news, the filters
 * below can drop two thirds (100 → 34 on 6 Dec 2026).
 */
const FETCH_COUNT = 100
const SHOW_COUNT = 10

/** Below this many characters an article is a stub, not a full article. */
const MIN_TEXT_LENGTH = 700

/**
 * English prose is roughly a quarter common function words. Other languages
 * (whatever the API labels them), other scripts such as Arabic, and scraped
 * navigation menus score close to zero.
 */
const ENGLISH_WORDS = new Set([
  'the',
  'and',
  'of',
  'to',
  'in',
  'a',
  'is',
  'that',
  'for',
  'on',
  'was',
  'with',
  'said',
])
const MIN_ENGLISH_RATIO = 0.15

/**
 * Words in nearly every title this query returns, and filler words, so they
 * say nothing about which story an article is — ignored when spotting repeats.
 */
const TOPIC_WORDS = new Set([
  'gaza',
  'israel',
  'israeli',
  'israelis',
  'palestine',
  'palestinian',
  'palestinians',
  'west',
  'bank',
  'war',
  'the',
  'and',
  'for',
  'are',
  'was',
  'has',
  'had',
  'not',
  'but',
  'how',
  'why',
  'who',
  'its',
  'his',
  'her',
  'new',
  'out',
  'can',
  'may',
  'all',
  'now',
  'set',
  'says',
  'said',
  'with',
  'from',
  'over',
  'into',
  'after',
  'that',
  'this',
  'their',
  'there',
  'where',
  'what',
  'have',
  'will',
  'would',
  'could',
])

/** Two titles are the same story when they share this many other words. */
const REPEAT_MIN_SHARED = 2

const EXCERPT_LENGTH = 200

/**
 * Free plan: 50 points a day. A search of 100 costs 2 points (1 plus 0.01 per
 * result), so refreshing every 8 hours spends about 6 a day.
 */
export const NEWS_TTL_SECONDS = 8 * 60 * 60

export const NEWS_CACHE_HEADERS = {
  'cache-control': `public, max-age=300, s-maxage=${NEWS_TTL_SECONDS}, stale-while-revalidate=86400`,
}

/** An article as World News API returns it; any field may be missing. */
interface ApiArticle {
  id: number
  title?: string | null
  text?: string | null
  summary?: string | null
  url?: string | null
  image?: string | null
  publish_date?: string | null
  authors?: string[] | null
}

export interface NewsArticle {
  id: number
  title: string
  excerpt: string
  paragraphs: string[]
  url: string
  image: string | null
  /** e.g. "3 Dec 2026" */
  date: string
  authors: string[]
  /** publisher's domain, e.g. "arabnews.com" */
  source: string
}

class ApiError extends Error {
  constructor(readonly status: number) {
    super(`World News API responded with status ${status}`)
  }
}

async function callApi(
  url: string,
  params: Record<string, string>
): Promise<{ news?: ApiArticle[] }> {
  const key = env.WORLD_NEWS_KEY
  if (!key) throw new Error('WORLD_NEWS_KEY is not set')

  // header rather than ?api-key= so the key never lands in a logged URL
  const request = () =>
    fetch(`${url}?${new URLSearchParams(params)}`, {
      headers: { 'x-api-key': key },
      signal: AbortSignal.timeout(8000),
    })

  let response = await request()

  // 429: the free plan allows one request at a time and one per second, so
  // wait two seconds and try once more
  if (response.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 2000))
    response = await request()
  }

  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

const wordsOf = (value: string) =>
  value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

function isEnglish(text: string): boolean {
  const words = wordsOf(text)
  if (words.length === 0) return false
  const common = words.filter((word) => ENGLISH_WORDS.has(word)).length
  return common / words.length >= MIN_ENGLISH_RATIO
}

/**
 * Crude word root, so "kills" and "killed" count as the same word. Only
 * strips when at least three letters remain ("wing" stays "wing").
 */
function stem(word: string): string {
  for (const ending of ['ing', 'ed', 's']) {
    if (
      word.endsWith(ending) &&
      !word.endsWith('ss') &&
      word.length - ending.length >= 3
    ) {
      return word.slice(0, -ending.length)
    }
  }
  return word
}

const storyWords = (title: string) =>
  new Set(
    wordsOf(title)
      .filter((word) => word.length > 2 && !TOPIC_WORDS.has(word))
      .map(stem)
      .filter((word) => !TOPIC_WORDS.has(word))
  )

function isRepeat(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false
  let shared = 0
  for (const word of a) if (b.has(word)) shared++
  return shared >= REPEAT_MIN_SHARED
}

function toParagraphs(text: string): string[] {
  const paragraphs = text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)

  if (paragraphs.length > 1 || text.length < 1200) return paragraphs

  // some publishers come through as one unbroken block: break it every few
  // sentences so it can be read
  const sentences = text.match(/[^.!?]+[.!?]+["'’”)]*\s*|[^.!?]+$/g) ?? [text]
  const grouped: string[] = []
  for (let i = 0; i < sentences.length; i += 4) {
    grouped.push(
      sentences
        .slice(i, i + 4)
        .join('')
        .trim()
    )
  }
  return grouped.filter(Boolean)
}

function toExcerpt(title: string, summary: string, paragraphs: string[]) {
  // some summaries only repeat the title; fall back to the opening text
  const source =
    summary && !summary.startsWith(title.slice(0, 30))
      ? summary
      : paragraphs.join(' ')

  if (source.length <= EXCERPT_LENGTH) return source
  const cut = source.slice(0, EXCERPT_LENGTH)
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/**
 * Some publishers give a relative image path ("/sites/…/photo.png"), which
 * the browser would request from this site: resolve it against the article.
 */
function imageOf(image: string | null | undefined, articleUrl: string) {
  const value = image?.trim()
  if (!value) return null
  try {
    const resolved = new URL(value, articleUrl)
    return resolved.protocol === 'https:' || resolved.protocol === 'http:'
      ? resolved.href
      : null
  } catch {
    return null
  }
}

/** publish_date is "YYYY-MM-DD hh:mm:ss" with no stated timezone: show the day only. */
function formatDate(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '')
  if (!match) return ''
  const [, year, month, day] = match.map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function normalize(raw: ApiArticle): NewsArticle | null {
  const title = raw.title?.trim() ?? ''
  const text = raw.text?.trim() ?? ''
  const url = raw.url?.trim() ?? ''
  if (!title || !text || !url) return null

  const paragraphs = toParagraphs(text)

  return {
    id: raw.id,
    title,
    excerpt: toExcerpt(title, raw.summary?.trim() ?? '', paragraphs),
    paragraphs,
    url,
    image: imageOf(raw.image, url),
    date: formatDate(raw.publish_date),
    authors: (raw.authors ?? []).filter(Boolean),
    source: hostOf(url),
  }
}

/** Newest first, as the API sorted them; keeps the first article of each story. */
function selectArticles(list: ApiArticle[]): NewsArticle[] {
  const chosen: { article: NewsArticle; story: Set<string> }[] = []

  for (const raw of list) {
    const text = raw.text?.trim() ?? ''
    if (text.length < MIN_TEXT_LENGTH || !isEnglish(text)) continue

    const article = normalize(raw)
    if (!article) continue

    const story = storyWords(article.title)
    if (chosen.some((c) => isRepeat(c.story, story))) continue

    chosen.push({ article, story })
    if (chosen.length === SHOW_COUNT) break
  }

  return chosen.map((c) => c.article)
}

let latest: { at: number; articles: NewsArticle[] } | null = null
let inflight: Promise<NewsArticle[]> | null = null

/** Articles fetched one by one for older links, so each is paid for once. */
const retrieved = new Map<number, NewsArticle>()
const MAX_RETRIEVED = 100

async function refresh(): Promise<NewsArticle[]> {
  const data = await callApi(SEARCH_URL, {
    text: QUERY,
    'text-match-indexes': 'title',
    language: 'en',
    sort: 'publish-time',
    'sort-direction': 'DESC',
    number: String(FETCH_COUNT),
  })

  const articles = selectArticles(data.news ?? [])
  latest = { at: Date.now(), articles }
  return articles
}

export async function getLatestNews(): Promise<NewsArticle[]> {
  if (latest && Date.now() - latest.at < NEWS_TTL_SECONDS * 1000) {
    return latest.articles
  }

  // simultaneous requests share one API call (the free plan allows one at a time)
  inflight ??= refresh().finally(() => {
    inflight = null
  })

  try {
    return await inflight
  } catch (error) {
    // a stale list beats no list; after a 402 no new points arrive until
    // midnight UTC anyway
    if (latest) {
      console.error('World News API refresh failed, serving cached list:', error)
      return latest.articles
    }
    throw error
  }
}

/** null when the id doesn't exist. */
export async function getArticle(id: number): Promise<NewsArticle | null> {
  const listed = latest?.articles.find((article) => article.id === id)
  if (listed) return listed

  const known = retrieved.get(id)
  if (known) return known

  // an older link whose article has left the latest list: 0.1 points
  let data: { news?: ApiArticle[] }
  try {
    data = await callApi(RETRIEVE_URL, { ids: String(id) })
  } catch (error) {
    // the docs don't say how an unknown id is answered; treat a client
    // error as "not found" rather than an outage
    if (error instanceof ApiError && [400, 404].includes(error.status)) {
      return null
    }
    throw error
  }

  const raw = data.news?.[0]
  const article = raw ? normalize(raw) : null

  if (article) {
    if (retrieved.size >= MAX_RETRIEVED) {
      const oldest = retrieved.keys().next().value
      if (oldest !== undefined) retrieved.delete(oldest)
    }
    retrieved.set(id, article)
  }

  return article
}
