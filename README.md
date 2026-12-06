# Busy Jelly

Your media server, at a glance.

An independent, standalone Jellyfin monitor for BUSY Bar by Studio 149. **Status: development bootstrap (0.0.1).** The native launch/exit probe is not a functional monitor or catalog candidate.

## Planned experience

- Idle: library totals (movies, series, episodes, music) and active stream count.
- Playback: automatically switch to Now Playing with a readable scrolling title, progress, paused/playing state and playback method when available.
- Multiple streams: turn the wheel to select a stream, with optional automatic cycling.
- Privacy: independent visibility switches for titles, usernames, devices and library counts, plus quick on-device privacy mode.
- Direct connection to the user's Jellyfin server; no companion, telemetry or external backend. Read-only monitoring, no playback commands.

## Planned setup

Open Busy Jelly's settings in the Bar Web UI. Enter the Jellyfin server base URL and a dedicated API key created in Jellyfin's administration dashboard. Prefer trusted HTTPS. API keys may have broad privileges even though this app only reads data; protect the Bar and revoke the key in Jellyfin when no longer needed. HTTP is off by default and requires explicit trusted-LAN opt-in. Never expose a server just for this app.

## Develop

Use Node 24 (see `.nvmrc`). This repository has its own pinned package and lockfile, starter app manifest, settings schema, license notices and CI. Do not run the Lab's empty-directory scaffolder over it.

```sh
npm ci
npm run typecheck
npm test
npm run build
```

Expected output: `dist/dev.studio149.busyjelly.tgz`. The current probe displays a development screen, responds to OK and exits via Back. It makes no Jellyfin requests; settings are schema-only until implementation.

Start with [the first development task](docs/DEVELOPMENT.md). No private Lab checkout is required to build.

See [product and implementation brief](docs/APP-BRIEF.md), [privacy design](docs/PRIVACY.md), [acceptance plan](docs/VALIDATION.md) and [development instructions](AGENTS.md). Setup instructions and compatibility claims will be finalized after native verification.

Busy Jelly is not affiliated with Jellyfin or BUSY. Original artwork only. [MIT license](LICENSE).
