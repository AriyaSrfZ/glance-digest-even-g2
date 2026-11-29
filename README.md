# Glance Digest

A glanceable digest of a public Telegram channel's latest posts on Even G2 smart glasses.

## Problem

Checking a Telegram channel means pulling out your phone, unlocking it, and scrolling. For the channels you follow for signal — announcements, community updates, news — most checks end with "nothing new that matters," but they still cost attention every time.

## Who it is for

People who follow public Telegram channels for updates and want the latest posts at a glance, hands-free, without opening the phone app.

## How it works

Glance Digest shows the newest posts of a public Telegram channel (default: `@telegram`) on the G2 display:

- **List view** — the latest posts as short snippets with relative times. One thing on screen, a few words, designed for a glance.
- **Tap** — opens the selected post in full text. Tapping again moves to the next post.
- **Double-tap** — returns to the list; on the list it opens the system exit dialog.

The app is read-only by design: no Telegram account, no login, no sending, no reactions. It displays public posts only.

## Track

Track 01 · Messaging & News (Telegram), also entered for Best Telegram integration.

## Architecture

```
Telegram public preview          Glance Digest backend           G2 app (WebView)
https://t.me/s/<channel>  ───▶   Node server (server/)    ───▶   Even Hub SDK bridge
                                 fetch + parse + cache           text containers
                                 JSON + CORS                     tap / double-tap
```

- `server/index.mjs` — a small dependency-free Node server. It fetches the channel's public preview page, parses the latest posts (text, timestamp, link), caches for 60 seconds, and serves JSON at `/api/digest?channel=<name>` with CORS enabled.
- `src/main.ts` — the Even Hub app. It waits for the SDK bridge, renders one full-screen text container (576×288), fetches the digest from the backend, and handles click / double-click events through `onEvenHubEvent`.
- `app.json` — the Even Hub manifest. It declares a `network` permission whitelisting the backend origin, per organizer guidance that external calls go through your own server.

### Sample-data fallback (honest disclosure)

If the live fetch of the Telegram preview page fails or returns no parseable posts, the backend serves the bundled posts in `server/sample.json` and marks the response `"source": "sample"`. The glasses UI then shows `SAMPLE` in the header instead of the channel name, so sample content is never presented as live. In normal operation the live fetch succeeds and real posts are shown.

## Setup

Prerequisites: Node.js and npm. For the simulator: `npm install -g @evenrealities/evenhub-simulator` (and `@evenrealities/evenhub-cli` for packaging/QR).

```bash
# 1. Install dependencies
npm install

# 2. Start the backend (terminal 1)
npm run server
# → http://localhost:8787/api/digest?channel=telegram

# 3. Start the app dev server (terminal 2)
npm run dev
# → http://localhost:5173

# 4. Run the simulator against the dev server (terminal 3)
evenhub-simulator http://localhost:5173
```

To point the app at a different channel, change `CHANNEL` in `src/main.ts`. To deploy the backend, host `server/` anywhere Node runs, set `API_BASE` in `src/main.ts` to its origin, and update the `network` whitelist in `app.json` to match.

Build for packaging:

```bash
npm run build
```

## What existed before Nov 23, 2026

Only the official Even Hub platform pieces: the Even Hub SDK (`@evenrealities/even_hub_sdk`), the Even Hub CLI and simulator, Vite, TypeScript, and Node.js — all public, pre-existing tools. The project was scaffolded following the official Even Hub first-app documentation. All application code in this repository (the G2 UI, the backend parser/server, and the sample fallback) was written during the hackathon build week (Nov 29, 2026). No pre-existing app code, datasets, or API keys are used; the app needs no credentials of any kind.
