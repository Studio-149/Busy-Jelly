# Busy Jelly — product brief

Selected 6 December 2026. App ID: dev.studio149.busyjelly. Repository: Studio-149/Busy-Jelly. Proposed catalog category Dev & Monitoring. Independent Jellyfin compatibility, original purple-blue pixel jellyfish mascot; no official branding or copied artwork. The first product implementation is 0.1.0. This brief is the target scope; check VALIDATION.md for actual evidence and remaining differences.

## Native experience

Front idle: four compact library tiles for movies, series, episodes and songs (verify server count fields); small stream indicator if space permits. Rear: exact counts, connectivity, freshness and active stream summary. When playback begins, automatically show a readable title and progress with playback state and stream index; rear shows full metadata within its limited viewport, elapsed/remaining time, playing/paused and direct play/direct stream/transcoding only when known. A stopped stream is not the same as a paused stream. Live/unknown duration uses a live or unknown indicator, never a fake percentage. Music uses track and artist; episodes use series, S/E and episode title; movies use title. Keep all values legible at native size.

Scroll long titles horizontally at a comfortable pixel rate, hold at both ends, repeat without truncation. Short text is static. Separate title animation from progress refresh; preserve phase across unchanged media/session polls. Handle accented letters, non-Latin glyph availability, emoji, unknown glyphs and very long text safely; document any actual font limits. No unbounded allocations or queued scroll frames. A compact jellyfish idle/playing animation is optional only if it does not compromise readability.

Wheel selects among stable session identities (not arbitrary server order), OK opens view/privacy menu, Start/Pause toggles dashboard versus automatic Now Playing view (not remote playback). Back cancels menu or exits. Auto-cycle streams if enabled, only after the current title has completed at least one full readable scroll (and a minimum dwell); manual selection holds for a proposed 30 seconds or until that session ends. Do not jump on every poll. Return to idle only after a successful fresh session response confirms no media playback. Failed requests are not empty sessions. Smooth progress locally using last confirmed ticks and elapsed time only when playing; pause freezes, seek resynchronizes, clamp known duration, mark stale/offline promptly.

## Settings and privacy defaults

| Setting | Default |
|---|---|
| Server URL | blank |
| Dedicated API key (sensitive) | blank |
| Show media titles (including episode/artist metadata) | on |
| Show usernames | off |
| Show playback device names | off |
| Show library totals | on |
| Auto Now Playing | on |
| Scroll long titles | on |
| Auto-cycle active streams | on |
| Allow plaintext HTTP | off |
| Notification sounds | off |

Quick Privacy Mode on physical controls hides titles, series/artist names, usernames, device names and library counts on both displays; generic playback state, stream count and progress may remain. Persist the privacy choice locally across restarts without storing viewing history. Privacy mode overrides individual visibility toggles; turning it off restores prior preferences, not extra disclosures. On privacy activation, invalidate pending frames and cached visible text, suppress late responses from the previous privacy/config generation, and prioritize a redacted frame as soon as the current draw settles. Measure the physical delay; do not promise an instantaneous physical change or allow old text to reappear. When scrolling is disabled, use a stationary clipped/truncated title and a deliberate rear/detail view if permitted. No automatic exposure of hidden fields through setup or errors. Treat defaults and exact menu mapping as design decisions to verify on hardware.

## Connection and data contract

User enters own Jellyfin server base URL (including custom port and supported reverse proxy prefix) and dedicated API key via native Bar settings. Guide user to administration Dashboard / API Keys, verify navigation on supported version. Test connection via authenticated reads; actionable errors for invalid URL, wrong/revoked key, unreachable, certificate or incompatible reply. Success enters dashboard. Blank defaults; no host/key preconfigured. HTTPS preferred with matching hostname and trusted certificate. Never auto-follow redirects or bypass verification. Explicit trusted LAN HTTP only. Credential is sensitive and may have broad server privileges; do not call it a read-only key. Consider least-privilege alternatives if they preserve required visibility, but do not require a separate backend.

Use GET /Items/Counts and GET /Sessions with the modern Authorization: MediaBrowser header; [development contract](DEVELOPMENT.md) records verified server-side fields and remaining native qualification. Confirm response and authorization against supported versions and disposable Jellyfin. Verify server count semantics and active session filtering; NowPlayingItem and PlayState (position ticks, paused, play method) are candidates to validate, not guaranteed fields. Filter inactive sessions carefully without losing paused streams. Use header only, never URL token. No mutation endpoints. Poll sessions about 5–10s, counts about 60–300s; proposed cadence subject to physical memory/network tests. Avoid overlapping calls, retry with backoff, distinguish last good age separately for counts/session. Bound response size before parsing where runtime permits; test stock runtime limits as /Sessions may contain nested metadata. Cap displayed sessions, not silently report partial counts as complete. No artwork fetch, full library enumeration, viewing history or external service.

References: [Jellyfin API](https://api.jellyfin.org/), [Jellyfin session controller](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/SessionController.cs), [Homepage Jellyfin widget](https://gethomepage.dev/widgets/services/jellyfin/), [branding](https://jellyfin.org/docs/general/contributing/branding/), [BUSY agent guidance](https://go.busy.app/agents). Homepage is product inspiration, not a runtime dependency. Validate authentication and response shape on real server versions before promising support.

## Scope boundary

Single configured server. No play/pause commands, library modification, session killing, posters, multi-server federation or media download automation in v1. Development on PiCodex if available; isolated test service first, read-only existing server integration only with authorization. No private infrastructure details in public repository.
