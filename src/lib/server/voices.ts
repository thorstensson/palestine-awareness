/** The Floutist's "Palestinian Voices" section, as RSS (the newest 20 posts). */
const FEED_URL =
  'https://thefloutist.substack.com/feed?section=palestinian-voices'

export const SECTION_URL =
  'https://thefloutist.substack.com/s/palestinian-voices'

/** The section posts about once a month: refreshing once a day is plenty. */
export const VOICES_TTL_SECONDS = 24 * 60 * 60

export const VOICES_CACHE_HEADERS = {
  'cache-control': `public, max-age=300, s-maxage=${VOICES_TTL_SECONDS}, stale-while-revalidate=86400`,
  // Netlify's CDN only: one shared cached copy across every edge node
  'netlify-cdn-cache-control': `public, durable, s-maxage=${VOICES_TTL_SECONDS}, stale-while-revalidate=86400`,
}

export interface Voice {
  title: string
  author: string
  /** e.g. "20 Oct 2026" */
  date: string
  /** the post on Substack */
  url: string
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const point =
        code[1].toLowerCase() === 'x'
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10)
      return Number.isNaN(point) ? whole : String.fromCodePoint(point)
    }
    return ENTITIES[code.toLowerCase()] ?? whole
  })
}

/** Text of the first <tag> in an item: CDATA is taken as is, plain text decoded. */
function readTag(item: string, tag: string): string {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(
    item
  )
  if (!match) return ''
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(match[1])
  return (cdata ? cdata[1] : decodeEntities(match[1])).trim()
}

/** pubDate is RFC 822, e.g. "Tue, 20 Oct 2026 13:54:37 GMT". */
function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function parseFeed(xml: string): Voice[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? []
  const voices: Voice[] = []

  for (const item of items) {
    const title = readTag(item, 'title')
    const url = readTag(item, 'link')
    if (!title || !url) continue

    voices.push({
      title,
      author: readTag(item, 'dc:creator'),
      date: formatDate(readTag(item, 'pubDate')),
      url,
    })
  }

  return voices
}

let latest: { at: number; voices: Voice[] } | null = null
let inflight: Promise<Voice[]> | null = null

async function refresh(): Promise<Voice[]> {
  const response = await fetch(FEED_URL, {
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    throw new Error(`Substack feed responded with status ${response.status}`)
  }

  const voices = parseFeed(await response.text())
  latest = { at: Date.now(), voices }
  return voices
}

export async function getVoices(): Promise<Voice[]> {
  if (latest && Date.now() - latest.at < VOICES_TTL_SECONDS * 1000) {
    return latest.voices
  }

  inflight ??= refresh().finally(() => {
    inflight = null
  })

  try {
    return await inflight
  } catch (error) {
    // a stale list beats no list
    if (latest) {
      console.error('Substack feed refresh failed, serving cached list:', error)
      return latest.voices
    }
    throw error
  }
}
