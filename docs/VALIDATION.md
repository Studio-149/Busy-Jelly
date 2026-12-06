# Release acceptance — product tests not yet executed

The checked-in 0.0.1 bootstrap has identity/settings unit tests and CI; these are not Jellyfin integration or emulator acceptance. See DEVELOPMENT.md for the staged first task.

- [ ] Fetch current BUSY instructions, verify the checked-in starter and committed lockfile, typecheck/tests/clean busy-cli build; audit bundled licenses.
- [ ] Confirm server versions, /Items/Counts and /Sessions semantics, Authorization MediaBrowser header and least-privilege options on disposable Jellyfin. Test wrong/revoked key, blank setup, proxy prefix, custom port, HTTPS trust/rejection and no downgrade/redirect.
- [ ] Fresh install makes no external request until configured; successful setup opens dashboard. No remote write endpoints; synthetic fixture asserts GET-only requests and allowed paths.
- [ ] Idle → movie/episode/music playing → paused → resumed → seek → stopped → idle; live/unknown duration and missing fields; multiple concurrent sessions, stable selection across reordering and disappearing session, manual hold and automatic cycling.
- [ ] Long title beginning/end holds, complete scrolling, short stationary title, unchanged title refresh doesn't reset, unsupported characters/very long strings bounded, both displays readable. Test on hardware with progress updates and simultaneous network requests.
- [ ] Individual privacy toggles and quick mode on both displays, prioritized redaction including pending draws and delayed responses (measure hardware latency); restart retains privacy setting but no viewing history. Test privacy exit restoring only previous preferences.
- [ ] Counts/session freshness independent; missing/malformed/oversize responses, timeout, offline/recovery, no false idle on failed poll. Measure representative busy-server payloads on stock device; bound heap, request overlap, render frequency and exit cleanup.
- [ ] Official emulator and physical Bar direct connection with no development backend; read-only existing server test if authorized. Record actual firmware, version, SHA and scope, separately distinguish emulator and physical HTTPS.
- [ ] Original native icons, synthetic native 72×16 and 160×80 gallery, enlarged preview. Catalog manifest and privacy links at exact source pin; local preflight; author checklist/AI disclosure only when authorized. Never claim approval or publication from local tests.

The previous BUSY agent short URL was inaccessible during preparation; re-fetch before implementation. No product, real-server or native-device tests are claimed by this plan; CI status is recorded separately.
