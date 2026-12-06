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

## Release gate

- [ ] Confirm results from the exact clean locked build and native emulator, inspect screenshots.
- [ ] Disposable Jellyfin with dedicated key: verify actual JSON fields, session semantics, counts, proxy prefix, wrong/revoked key, trusted HTTPS and self-signed rejection. No live server changes.
- [ ] Stock physical Bar: direct authenticated reads and representative real session response sizes, heap/resource measurement, slow/oversized cases, scroll speed, privacy-redaction latency, settings masking, clean exit.
- [ ] Validate all privacy toggles, multiple streams, pause/seek/live/stop, recovery and restart on target firmware.
- [ ] Verify native icons and actual synthetic screenshots, bundled license notices, current catalog preflight and independent build; no submission without authorization.

Official agent short URL was inaccessible; official firmware 1.5.1 JS docs and stream implementation were inspected directly. No real-server or physical acceptance is claimed here.
