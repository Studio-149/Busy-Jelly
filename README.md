# Busy Jelly

Your media server, at a glance.

An independent, standalone Jellyfin monitor for BUSY Bar by Studio 149. **Status: development preparation — not yet a working or published app.**

## Planned experience

- Idle: library totals (movies, series, episodes, music) and active stream count.
- Playback: automatically switch to Now Playing with a readable scrolling title, progress, paused/playing state and playback method when available.
- Multiple streams: turn the wheel to select a stream, with optional automatic cycling.
- Privacy: independent visibility switches for titles, usernames, devices and library counts, plus quick on-device privacy mode.
- Direct connection to the user's Jellyfin server; no companion, telemetry or external backend. Read-only monitoring, no playback commands.

## Planned setup

Open Busy Jelly's settings in the Bar Web UI. Enter the Jellyfin server base URL and a dedicated API key created in Jellyfin's administration dashboard. Prefer trusted HTTPS. API keys may have broad privileges even though this app only reads data; protect the Bar and revoke the key in Jellyfin when no longer needed. HTTP is off by default and requires explicit trusted-LAN opt-in. Never expose a server just for this app.

See [product and implementation brief](docs/APP-BRIEF.md), [privacy design](docs/PRIVACY.md), [acceptance plan](docs/VALIDATION.md) and [development instructions](AGENTS.md). Setup instructions and compatibility claims will be finalized after native verification.

Busy Jelly is not affiliated with Jellyfin or BUSY. Original artwork only. [MIT license](LICENSE).
