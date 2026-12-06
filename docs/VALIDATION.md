# Busy Jelly validation

The 0.1.0 implementation replaces the native bootstrap. Do not equate committed code, CI, official emulator behavior, real Jellyfin compatibility or physical hardware testing.

## Reproduce

```sh
npm ci
npm run typecheck
npm test
npm run build
BUSY_EMULATOR_DIR=/path/to/emulator npm run test:native
```

The focused tests cover URL/header validation, count/session models, streamed JSON projection (including chunk boundaries and oversized/malformed replies), GET-only routing, privacy projection, session ordering, progress, marquee acknowledgement and native bitmap dimensions. Native smoke uses a synthetic fixture on a single explicitly allowed port with stock emulator firmware 1.5.1/API 27.16.0. Check the CI job and native report for actual outcomes.

## Verified 0.1.0 evidence

The tested source is [`8c75b6f081e5a821921db3241c1cc27ff8a024e5`](https://github.com/Studio-149/Busy-Jelly/commit/8c75b6f081e5a821921db3241c1cc27ff8a024e5). The runtime code was introduced at `7da2775`; the next commit corrected a live-stream unit-test fixture (explicitly omit PositionTicks when the fixture represents unknown position). The corrected revision passed both workflows.

- [CI run 47602219381](https://github.com/Studio-149/Busy-Jelly/actions/runs/47602219381): Node 24, clean dependency install, typecheck, **16/16 focused tests**, native build and nonempty package check passed.
- [Official native emulator run 47602219403](https://github.com/Studio-149/Busy-Jelly/actions/runs/47602219403): stock 1.5.1 / API 27.16.0, **17/17 interactive checks** passed. Synthetic fixture, explicitly allowed port, no external Jellyfin service or real metadata. [Actual native screenshots and report](https://github.com/Studio-149/Busy-Jelly/actions/runs/47602219403/artifacts/15968100007). The preceding native run also passed on identical app code.
- Native checks include blank setup and no requests, wrong-key recovery, library tiles, a large nested synthetic session queue, actual title scrolling, wheel selection, quick privacy and persistence after restart, fresh idle, offline and recovery, launcher exit, and GET-only allowlisted remote requests. The focused model tests also cover episode/music/live/paused states, independent privacy projection, malformed and oversized response handling, stable session ordering and end-of-marquee dwell.
- Limits: this does not verify every privacy toggle on a physical screen, playback semantics on a real Jellyfin server, the physical TLS stack, latency, memory high-water mark or handling of all international glyphs. Native capture artifacts are test evidence, not a catalog gallery. Inspect and choose the final gallery later.

## Release gate

- [x] Confirm clean locked build and official synthetic native workflow results.
- [ ] Visually inspect native screenshots and qualify the physical display.
- [ ] Disposable Jellyfin with dedicated key: verify actual JSON fields, session semantics, counts, proxy prefix, wrong/revoked key, trusted HTTPS and self-signed rejection. No live server changes.
- [ ] Stock physical Bar: direct authenticated reads and representative real session response sizes, heap/resource measurement, slow/oversized cases, scroll speed, privacy-redaction latency, settings masking, clean exit.
- [ ] Validate all privacy toggles, multiple streams, pause/seek/live/stop, recovery and restart on target firmware.
- [ ] Verify native icons and actual synthetic screenshots, bundled license notices, current catalog preflight and independent build; no submission without authorization.

Official agent short URL was inaccessible; official firmware 1.5.1 JS docs and stream implementation were inspected directly. No real-server or physical acceptance is claimed here.


## Independent qualification on 2026-12-06

Baseline software: `28ba75a` / 0.1.0, firmware 1.5.1 and device API 27.16.0. PiCodex built from a clean checkout: typecheck and all 16 focused tests passed. On the physical Bar, controlled synthetic responses verified blank setup, rejected key, a reverse-proxy prefix, library counts, long titles, stream selection, Quick Privacy on the front, restart persistence, a delayed response that did not restore the title, offline recovery and Back-to-exit. A rear frame change was observed on privacy activation, but that result alone is not a full pixel-level redaction audit.

A separate disposable Jellyfin **12.4.0** instance accepted the app's modern Authorization header and dedicated key on both GET routes. The app parser successfully interpreted genuine empty library counts and a non-playing session without counting it as playback. Incorrect and revoked keys were refused. That test used a loopback-only server and did not connect to a household server.

An intermediate fast-render 0.1.1 prototype replaced the large rear title bitmap with two lines of native text and was built and run independently. Its stock emulator passed all 17 checks. On the physical unit, the timed sample observed **three title frame changes in five seconds**, versus one in the baseline sample; the sampled Quick Privacy front repaint improved from about **2.1 s to 0.8 s**. These are comparison samples, not latency guarantees. Stream switching was still slow in that run. The hardened scroll pacing in the 0.1.1 revision passed 18 focused tests and all 17 stock emulator checks locally with Node 24.16.0 and was then checked on physical firmware. The physical Bar reported OFFLINE on a disposable self-signed endpoint. Direct hardware verification against real Jellyfin and the trusted HTTPS path remain separate release gates.

No live-server configuration, playback or household data was used in these trials.


### Large-session responsiveness: 0.1.1 vs development 0.1.2

The same physical Bar, app settings and synthetic response (three streams, 130 nested queue entries each) were used in consecutive runs. The 0.1.2 client yields between bounded parsing slices so cached reads cannot monopolize input and display timers. Projection still discards fields outside its allowlist and validates the structure of skipped data.

| Physical sample | 0.1.1 | 0.1.2 |
|---|---:|---:|
| Long-title changes observed over 12 seconds | 5 | 6–8 |
| Title movement during that sample | 40 px | 64–73 px |
| Wheel press to second stream's short title | 3.87 s | 1.27–1.65 s |
| Quick Privacy confirmation to replacement front title | 1.22 s | 0.82–1.02 s |

These are stress spot checks over the baseline and development iterations, not latency guarantees. On the final 0.1.2 archive, the wheel-to-title sample was 1.61 s and the front privacy sample 0.82 s. The rear viewer/device line cleared and did not return during sampling. Privacy persisted across restart. Exiting privacy waited for fresh data instead of restoring old labels: the heavy-fixture retest displayed the fresh title after 13.66 seconds. The client now drains obsolete data without projecting it during a privacy or configuration change. Node 24.16.0: 20 focused tests and 17 stock emulator checks passed. That overnight run did not include hardware authentication to a real server. A later owner-authorized run qualified direct trusted LAN HTTPS on the stock Bar against Jellyfin 12.4.0: the dedicated key authenticated, the four front tiles matched the real library counts, and a live client stream appeared in Now Playing. No viewing details, network identifiers, or credentials were retained in repository evidence. No network or playback policy was changed.


### 0.1.3: library tiles and two-row series playback

Stock firmware 1.5.1 covers the Library Tiles wheel menu, subset layout and persistence, automatic episode view, separate title rows with remaining time and a progress rail, the pinned library playback cue, returning to automatic mode, and Quick Privacy redaction from a two-title playback view. The optional previous-archive test upgrades 0.1.2 while preserving connection and privacy preferences before exercising the new controls. Captures use invented media. Type checking, 21 focused tests, and 27 stock-emulator checks (including the upgrade) pass.

During development, the denser scenes exceeded 128 KiB in the stock emulator. This build reserves 192 KiB (below the firmware's 512 KiB limit); the native suite includes a large nested session fixture and restart. Original reply limits and serialized remote GETs are unchanged. No catalog submission.

### 0.1.4: library controls in the web interface

The four consecutive Library switches are native web settings. The app applies them on its normal settings poll and retains the current viewing mode. The tested upgrade preserves connection and existing privacy settings. The wheel menu no longer duplicates the four switches. Library Only keeps counts on screen; Auto Now Playing follows active playback. The playback cue, TV title rows, timing and Quick Privacy remain covered by the native suite.

### 0.1.5: adaptive library columns and per-type playback cues

The 72×16 front uses a full-width tile for one category, equal columns for two and three, and a 2×2 grid for four. It uses exact integers when they fit and compact values when they do not; the rear preserves exact totals. The categories are aggregate media types and do not enumerate Jellyfin libraries.

Playing markers use the projected session type, not extra requests. Films and music mark their own visible tiles; an episode marks Series, or Episodes if Series is hidden. Hidden categories do not relocate a marker to an unrelated tile. Paused and unknown playback states do not show a play marker. Unit tests cover multi-type playback, very large counts, and each layout. Stock native coverage checks real pixels for each tile-count setting and the Series-to-Episodes fallback with a synthetic title.

### 0.1.6: resilient Now Playing

A successful fast response schedules the next session check in three seconds; slower responses increase the wait to keep device load bounded. A short gap or transient failure no longer wipes an already active playback view. The progress position freezes and the play cue is no longer asserted while the rear says UPDATING. An outage longer than the bounded grace period, an authentication error, or a terminal protocol error still replaces playback with the connection status. The front has one progress rail at the bottom, not a second line under the title. No Jellyfin settings or playback are changed by the Bar app.

Type checking and 25 focused tests passed. The stock emulator passed 34 checks including the upgrade from 0.1.5, mixed library layouts, separate episode titles, a transient 503, and a 16.5-second synthetic session delay. A read-only sample on the home Bar reproduced the old error during live playback: 4 of 20 sampled 0.1.5 frames showed STREAM STALE. No test changed Jellyfin playback or history.

### 0.1.7: slow response-body recovery

A read-only check on the physical Bar confirmed the 0.1.6 `RESTART APP` warning while Jellyfin was still responding over HTTPS. On stock firmware 1.5.1, the 0.1.6 emulator negative control reproduced the same warning using a valid synthetic playback response delivered over 21.2 seconds. That build stopped polling once the age of a body exceeded 18 seconds, even while data was still coming in. The new reader can finish a slow, finite body while retaining the existing byte and memory limits. The view still indicates a delayed reply and clears after the bounded display grace period. No change to Jellyfin settings, watched state, privacy, request paths, or credentials.

Type checking, 25 focused tests, and all 34 stock emulator checks passed, including upgrade from 0.1.6 and the slow response-body test. The regression test changed the synthetic title as part of the delayed reply to verify that the new response actually reached the display.

### 0.1.8: playback cue holds its place

A short session delay keeps the last confirmed play cue in place but changes it to dim gray; the progress rail freezes during that period. The same nine pixels, tile layout and count are retained. The cue goes back to green after a successful playing response and clears on a confirmed pause or stop in Library Only. The existing timeout still ends the grace period.

Type checking, 26 focused tests and all 36 stock-emulator checks passed. The emulator verified the dim cue during a transient failure and the same cue turning bright again after recovery.

On the physical Bar, Quick Privacy hid the live title, Library Only preserved playback, Web category switches resized the library, and Show Library Totals hid the counts. Original preferences were restored and the playback session continued.

### 0.1.9: highlight the count without moving the label

The main library screen uses the existing digits as the playback cue, with no icon beside a tile label. White means no active playback in that category, mint means recently confirmed, and muted mint means the app is waiting for a fresh reply during the bounded grace period. A pixel-level test verifies that only number colors change in all four layouts. The Now Playing screen keeps its separate playback indicator and single progress rail.

The physical Bar matched the exact library frame with live highlighted digits, then returned to Now Playing with the original preferences intact. No Jellyfin history or settings were edited.

### 0.1.10: rear identities and direct controls

The rear uses separate optional USER and DEVICE rows, with ellipses based on the pixel advances of the stock small font. Both identity toggles default to off. Quick Privacy blanks both rows and the in-app menu has been removed. The wheel click toggles privacy; Start/Pause changes the view or retries a failed connection. Configuration is available in the Bar’s app Setup.

Stock emulator checks covered the two separate rows with an unusually wide synthetic username and verified that one OK clears both. The physical Bar also toggled Quick Privacy on and off with one wheel press per change and retained its original preferences. Store screenshots are exact stock-emulator PNGs made with synthetic data; the first selected cover shows the four-category front screen.

The media pass captured 34 synthetic front/rear pairs and three motions from the exact 0.1.10 archive. At that revision one stress case was still open: the stock emulator showed its generic crash banner under a fast, chunked response over 1 MiB; a separately paced response did not reliably reach the app’s terminal warning. The crash fixture is excluded from publication assets. The declared oversized-response warning and ordinary setup/recovery states were captured. Do not treat the media pack as full release approval.

### 0.1.11: acknowledge manual stream selection

Turning the wheel in Now Playing changes the selected stream immediately, including during the bounded update grace period, and shows its position (for example, STREAM 2/3) on the front without dropping the title or progress rail. The cue is held after the first acknowledged draw. Auto-cycle stays on by default and waits 30 seconds after manual selection. An OK press still changes only Quick Privacy. The stock emulator verifies the visible cue and changing streams while a failed poll is being retried.

### 0.1.12: reduce redraw contention during a session poll

The stale warning reproduced with two live streams and approximately 50 KiB responses. The server returned the body quickly to an independent client, and header-only LAN timing showed replies reached the Bar within a few seconds. On the Bar a slow poll spent 8.7 s parsing and 19.6 s resuming from cooperative yields. Fewer parser yields and less frequent background paint while fetching reduced repeat diagnostic samples from 32.1 s to 20.8–27.7 s on the same live server. Input and finished polls still request a draw immediately. Freshness limits, read-only request paths, TLS policy and privacy behavior are unchanged. The final candidate also caps the next successful-poll gap after a long reply; it does not extend the stale deadline. Temporary numeric instrumentation is not shipped.

### 1.0.0: bounded reception and automatic recovery

Stock firmware 1.5.1 / API 27.16.0 separates JS heap from the native receive queue. Increasing the JS heap alone did not resolve the earlier burst failure. The app now reads continuously into at most sixteen 8 KiB pages (128 KiB total), then projects the JSON with cooperative yields after transport finishes. Larger replies discard the pages and continue draining without retaining more data. The 320 KiB JS heap accommodates the capped pages, projection and normal display state. A finished oversized reply shows REPLY TOO LARGE and the serialized poll retries; a successful smaller reply restores the normal screen without an app or device restart. A server that sends indefinitely may still keep its current poll occupied. The protocol is still direct, read-only and limited to the two Jellyfin endpoints.

In the official emulator, both a declared oversized body and the earlier approximately 1.125 MiB unknown-length burst displayed REPLY TOO LARGE in the same run. Normal playback returned automatically with no input after the warning. A separate earlier full error sequence (404, rate limit, malformed reply, declared limit, then the streamed burst) also showed the intended oversized warning rather than the firmware crash screen. These oversized fixtures are synthetic and were not sent to a household server or physical device. The native regression suite covers an oversized response during playback and restoration of a different title.

Setup now prefixes the information and cycling settings with Both or Rear, and the optional sounds with Audio. Field IDs and defaults are unchanged. The front and rear Catalog screenshots were refreshed with synthetic data from the 1.0.0 archive. A first Catalog submission and author attestation are separate actions.

### 1.0.0: display modes set the request policy

The additive display-mode change kept settings schema version 1 and defaulted to Auto. This did not imply migration of values into the later Setup groups. Library Only uses only the counts endpoint and renders independently of playback. Its counts remain subject to the existing category toggles and Quick Privacy. Now Playing Only uses only the sessions endpoint and shows NO PLAYBACK when idle without falling back to totals. In Auto both routes remain eligible, including when a press of Start/Pause pins the temporary Library View. Start/Pause in a fixed mode refreshes only its applicable data. Settings are applied after an in-flight reply and on the next settings read.

The stock emulator tests count actual fixture requests, not just displayed pixels. The fixed modes never call the disabled route after the mode takes effect. The tests also exercise a cold start in Library Only, privacy, explicit refreshes in the fixed modes and returning to Auto. Build and tests run on PiCodex; no real media metadata appears in the fixtures.


### 1.0.0: grouped Setup, startup and offline privacy

The schema groups Connection, Library tiles, Privacy and Playback, with Display mode first. On firmware 1.5.1, an older pre-Catalog flat Settings document is retained, not automatically regrouped. Busy Jelly can read it; the physical preview upgrade explicitly saved matching grouped values and preserved Quick Privacy. See the [README](../README.md) before saving Setup over an older preview. Fresh installs use the grouped defaults.

The launcher jellyfish paddles while checking or connecting and disappears on a normal/error frame. The animation uses the existing display pipeline and requests no data. PiCodex emulator captures use only synthetic data. The physical Bar showed the Checking frame and three Connecting poses before live playback.

The native suite also exercises pressing OK during an outage, reconnecting with a private playback display, and restoring titles only after a second press. Fixed display modes and library tile controls continue to verify that disabled request paths stay quiet.
