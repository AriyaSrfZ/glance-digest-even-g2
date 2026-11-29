import {
  waitForEvenAppBridge,
  TextContainerProperty,
  TextContainerUpgrade,
  CreateStartUpPageContainer,
  OsEventTypeList,
} from '@evenrealities/even_hub_sdk'

// Glance Digest — a glanceable digest of a public Telegram channel's latest
// posts on Even G2. Read-only: the app only displays posts fetched from the
// Glance Digest backend. No accounts, no sending, no funds.

const API_BASE = 'http://localhost:8787'
const CHANNEL = 'telegram'
const CONTAINER_ID = 1
const CONTAINER_NAME = 'main'
const LINE_WIDTH = 34
const MAX_POSTS = 5

interface Post {
  id: string
  text: string
  datetime: string
  link: string
}

interface Digest {
  channel: string
  source: 'live' | 'sample'
  fetchedAt: string
  posts: Post[]
}

type View = 'loading' | 'list' | 'detail' | 'error'

let view: View = 'loading'
let posts: Post[] = []
let source: 'live' | 'sample' = 'live'
let selected = 0

function wrap(text: string, width: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    if (line.length + word.length + 1 > width) {
      lines.push(line)
      line = word
      if (lines.length >= maxLines) break
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  if (line && lines.length < maxLines) lines.push(line)
  return lines
}

function snippet(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

function relativeTime(iso: string): string {
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return ''
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function renderList(): string {
  const header = source === 'sample' ? 'Glance Digest · SAMPLE' : `Glance Digest · @${CHANNEL}`
  const lines: string[] = [header, '']
  const visibleCount = Math.min(3, posts.length)
  const maxStart = Math.max(0, posts.length - visibleCount)
  const start = Math.min(Math.max(selected - 1, 0), maxStart)
  posts.slice(start, start + visibleCount).forEach((post, offset) => {
    const i = start + offset
    const marker = i === selected ? '>' : ' '
    lines.push(`${marker} ${snippet(post.text, 30)}`)
    lines.push(`  ${relativeTime(post.datetime)}`)
  })
  lines.push('', 'Tap: open · Double-tap: exit')
  return lines.join('\n')
}

function renderDetail(): string {
  const post = posts[selected]
  const lines: string[] = [
    source === 'sample' ? `SAMPLE · ${relativeTime(post.datetime)}` : `@${CHANNEL} · ${relativeTime(post.datetime)}`,
    '',
  ]
  lines.push(...wrap(post.text, LINE_WIDTH, 6))
  lines.push('', `Tap: next (${selected + 1}/${posts.length}) · Double-tap: back`)
  return lines.join('\n')
}

function render(): string {
  switch (view) {
    case 'loading':
      return 'Glance Digest\n\nLoading latest posts…'
    case 'error':
      return 'Glance Digest\n\nCould not load posts.\nCheck the backend, then reopen.'
    case 'list':
      return renderList()
    case 'detail':
      return renderDetail()
  }
}

const bridge = await waitForEvenAppBridge()

const mainText = new TextContainerProperty({
  xPosition: 0,
  yPosition: 0,
  width: 576,
  height: 288,
  borderWidth: 0,
  borderColor: 5,
  paddingLength: 4,
  containerID: CONTAINER_ID,
  containerName: CONTAINER_NAME,
  content: render(),
  isEventCapture: 1,
})

const result = await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [mainText],
  }),
)

if (result !== 0) {
  console.error('createStartUpPageContainer failed:', result)
}

function update() {
  bridge.textContainerUpgrade(
    new TextContainerUpgrade({
      containerID: CONTAINER_ID,
      containerName: CONTAINER_NAME,
      content: render(),
    }),
  )
}

bridge.onEvenHubEvent((event) => {
  const textEvent = event.textEvent
  // Clicks can arrive on textEvent (capturing text container) or sysEvent
  // (simulator buttons); route both through the same switch. CLICK_EVENT is
  // enum 0, which the SDK normalization drops to undefined, so an event with
  // a text/sys payload but no eventType is a click — only payload-less
  // events are ignored.
  const eventType = textEvent ? textEvent.eventType : event.sysEvent?.eventType
  if (!textEvent && !event.sysEvent) return

  switch (eventType) {
    case OsEventTypeList.CLICK_EVENT:
    case undefined: // SDK normalizes 0 to undefined in some cases
      if (view === 'list' && posts.length > 0) {
        view = 'detail'
      } else if (view === 'detail' && posts.length > 0) {
        selected = (selected + 1) % posts.length
      }
      break

    case OsEventTypeList.DOUBLE_CLICK_EVENT:
      if (view === 'detail') {
        view = 'list'
      } else {
        // Mode 1 shows the system exit-confirmation dialog (required on root).
        bridge.shutDownPageContainer(1)
        return
      }
      break

    default:
      return
  }

  update()
})

async function loadDigest() {
  try {
    const res = await fetch(`${API_BASE}/api/digest?channel=${CHANNEL}`)
    if (!res.ok) throw new Error(`backend ${res.status}`)
    const data = (await res.json()) as Digest
    posts = data.posts.slice(0, MAX_POSTS)
    source = data.source
    selected = 0
    view = posts.length > 0 ? 'list' : 'error'
  } catch (err) {
    console.error('digest load failed:', err)
    view = 'error'
  }
  update()
}

void loadDigest()
