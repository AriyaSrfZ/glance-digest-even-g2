// Glance Digest backend — serves the latest posts of a public Telegram
// channel as JSON for the G2 app. Read-only: it fetches Telegram's public
// channel preview page (https://t.me/s/<channel>) and parses the posts.
// No Telegram account, no bot token, no secrets.
//
// If the live fetch or parse fails, it serves bundled sample data and marks
// the response source as "sample" so the app can label it honestly.

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const PORT = Number(process.env.PORT || 8787)
const CACHE_MS = 60_000
const MAX_POSTS = 8
const here = dirname(fileURLToPath(import.meta.url))

const cache = new Map()

function decodeEntities(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

function stripTags(html) {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function parsePosts(html, channel) {
  const posts = []
  // Each message block carries data-post="<channel>/<id>".
  const blocks = html.split('tgme_widget_message_wrap').slice(1)
  for (const block of blocks) {
    const idMatch = block.match(/data-post="[^"/]+\/(\d+)"/)
    const textMatch = block.match(/tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/)
    const timeMatch = block.match(/<time[^>]*datetime="([^"]+)"/)
    if (!idMatch || !textMatch) continue
    const text = stripTags(textMatch[1])
    if (!text) continue
    posts.push({
      id: idMatch[1],
      text,
      datetime: timeMatch ? timeMatch[1] : '',
      link: `https://t.me/${channel}/${idMatch[1]}`,
    })
  }
  // Preview pages list oldest first; the digest wants newest first.
  return posts.reverse().slice(0, MAX_POSTS)
}

async function loadSample(channel) {
  const raw = await readFile(join(here, 'sample.json'), 'utf8')
  const sample = JSON.parse(raw)
  return {
    channel,
    source: 'sample',
    fetchedAt: new Date().toISOString(),
    posts: sample.posts,
  }
}

async function getDigest(channel) {
  const cached = cache.get(channel)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.data
  try {
    const res = await fetch(`https://t.me/s/${channel}`, {
      headers: { 'user-agent': 'Mozilla/5.0 (GlanceDigest hackathon demo)' },
    })
    if (!res.ok) throw new Error(`t.me ${res.status}`)
    const html = await res.text()
    const posts = parsePosts(html, channel)
    if (posts.length === 0) throw new Error('no posts parsed')
    const data = {
      channel,
      source: 'live',
      fetchedAt: new Date().toISOString(),
      posts,
    }
    cache.set(channel, { at: Date.now(), data })
    return data
  } catch (err) {
    console.error(`live fetch failed for @${channel}:`, err.message)
    return loadSample(channel)
  }
}

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }
  const url = new URL(req.url, `http://localhost:${PORT}`)
  if (url.pathname === '/api/digest') {
    const channel = (url.searchParams.get('channel') || 'telegram').replace(/[^a-zA-Z0-9_]/g, '')
    const data = await getDigest(channel || 'telegram')
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
    return
  }
  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'not found' }))
})

server.listen(PORT, () => {
  console.log(`Glance Digest backend on http://localhost:${PORT}/api/digest?channel=telegram`)
})
