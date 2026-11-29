# Glance Digest — submission description

**Problem.** Checking a Telegram channel means pulling out your phone and scrolling, even when there is nothing new that matters. The channels people follow for signal — announcements, community updates, news — deserve a faster check than a full phone session.

**Who it is for.** Anyone who follows public Telegram channels for updates and wants the latest posts at a glance, hands-free, without opening the phone app.

**How it works.** Glance Digest shows the newest posts of a public Telegram channel on the G2 display. The list view shows short snippets with relative times — one thing on screen, a few words. A tap opens the full post; tapping again moves to the next one; a double-tap returns to the list. A small Node backend reads the channel's public preview page and serves the latest posts as JSON; the glasses app renders them through the Even Hub SDK as a single glanceable text view. It is read-only by design: no account, no login, no sending — just public posts, at a glance. If the live fetch ever fails, the backend serves clearly labeled sample data instead of pretending.

**Track.** Track 01 · Messaging & News (Telegram). Also entered for Best Telegram integration.
