# Development validation — 0.1.0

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
