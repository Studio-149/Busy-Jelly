# Busy Jelly

Your media server, at a glance.

Independent, standalone Jellyfin monitoring for BUSY Bar by Studio 149. **Version 1.0.0. Not published in the BUSY Apps Catalog.** The current implementation is read-only and runs directly on the Bar.

![Original jellyfish launcher icons](docs/icon-preview.png)

## Connect

1. Put BUSY Bar on a network that can reach your Jellyfin server. Open the Bar Web UI, choose **Apps → Busy Jelly → Settings**.
2. Under **Connection**, enter the final Jellyfin server base URL, e.g. `https://media.example.net/jellyfin` or `https://media.example.net:9443`. A trailing `/web` or `/web/index.html` is accepted; remove any browser fragment or query. Use a hostname or IPv4 address. URLs with credentials, escapes or IPv6 literals are not supported.
3. In Jellyfin's administration dashboard, create a dedicated API key under API Keys and enter it in Busy Jelly's settings. The key can have administrator-level access even though this app only issues GETs. Marked sensitive means UI masking, not a guarantee of encrypted storage. Protect access to the Bar; revoke the dedicated key when no longer needed.
4. Save, launch Busy Jelly, or press Start to reload from Setup. Browser sign-in pages and access gateways that redirect requests are not supported; use a final Jellyfin API address. Connection testing uses read-only requests. Prefer HTTPS with a matching trusted certificate. HTTP requires explicit opt-in on a trusted LAN; no TLS bypass, silent downgrade or redirects. Never expose a server solely for this app.

## Use it

- The little launcher jellyfish paddles while the app checks settings or connects. It disappears when data or an error is ready.
- Library: one tile spans the front, two or three use equal columns, and four use a 2×2 grid. These are aggregate Movies, Series, Episodes and Songs totals, not individual libraries. Large front numbers abbreviate only when needed; the rear shows exact totals and active stream count. Unknown counts are not shown as zero.
- Automatic Now Playing: scrolling title, playing/paused indicator, elapsed and total time, and one bottom progress bar; the rear adds playback method, with separate optional username and device rows. For TV, the front has separate scrolling rows for series and episode, plus remaining time and progress. Unknown durations and live streams do not invent percentages. Hours are marked H on the display.
- Turn the wheel to select a stream; automatic cycling waits for a complete readable title scroll, with a manual selection hold. The app shows up to 12 streams in a stable order and reports the full observed active count (max 128 response entries).
- Set **Display mode** in Setup: **Auto** checks both endpoints and switches to playback when it starts; **Now Playing Only** checks sessions only and stays on No Playback when idle; **Library Only** checks counts only, without playback highlighting or transition sounds. Turning off every library tile skips count requests in any mode.
- In Auto, **Start/Pause** toggles the temporary **Library View**, which still checks sessions to highlight the category that is playing. In either fixed mode Start/Pause refreshes the selected data without changing modes. It never pauses Jellyfin itself. Turn the wheel in Now Playing to choose a stream; the front briefly shows the new stream number. **OK** toggles Quick Privacy and **Back** exits. All preferences live in the Bar’s app Setup or web interface. Saved changes apply when the app next reads settings; an in-flight reply may finish first.
- To choose library tiles, open **Bar Web UI → Apps → Busy Jelly → Settings**. Under **Library tiles**, toggle **Movies**, **Series**, **Episodes** or **Songs**. Changes apply on the next settings poll; no app restart is needed.
- Long titles scroll on the front and appear in overlapping pages on the rear, with a hold at each end. The front adjusts its scroll step to display acknowledgements so slow draws do not build a queue. Identical session polls preserve scroll position; the display advances only after acknowledgement. The compact original font uppercases/transliterates common Latin accents, substitutes unsupported glyphs with ?, and limits displayed title text to 256 characters.
- Setup starts with **Display mode**, followed by **Connection**, **Library tiles**, **Privacy**, and **Playback** (stream cycling and notifications). Setup labels say **Both** for information on both displays, **Rear** for usernames and devices, and **Audio** for notification sounds. Usernames and devices are off by default. Quick Privacy hides all these on both screens and survives restart. A draw already in flight cannot be recalled; a redacted frame is prioritized next. Optional transition sounds default off and are suppressed in Quick Privacy.

The foreground monitor waits about 3 seconds after an ordinary session reply before polling again. It adjusts that gap based on how long the reply took. Counts refresh about every 2 minutes and local settings about every 15 seconds. During a short session interruption the current playback view stays visible, but its progress freezes and the last confirmed playback highlight dims. A sustained failure replaces the playback screen with the connection status. The app never reports idle without a successful session response. No background monitoring while closed.

If you installed an earlier pre-Catalog build with one long settings list, check the grouped Setup before saving. The firmware does not automatically move saved values into groups. If you had switched all library totals off, leave all four library tiles off to keep that behavior.

## Develop

```sh
npm ci
npm run typecheck
npm test
npm run build
```

Node 24.16.0. Expected archive: `dist/dev.studio149.busyjelly.tgz`. Use the separate official emulator checkout and `BUSY_EMULATOR_DIR=/path/to/emulator npm run test:native` to exercise synthetic states. See [development contract](docs/DEVELOPMENT.md) and [validation](docs/VALIDATION.md). The [0.1.5 implementation](https://github.com/Studio-149/Busy-Jelly/commit/6cf9151ce75f27e3dccb7bc4ffc6011e89067985) passed [CI and build](https://github.com/Studio-149/Busy-Jelly/actions/runs/47642500772) and [stock emulator checks](https://github.com/Studio-149/Busy-Jelly/actions/runs/47642500690). [Synthetic screenshots and report](https://github.com/Studio-149/Busy-Jelly/actions/runs/47642500690/artifacts/15983949214). The physical Bar matched live Jellyfin library totals over trusted HTTPS. See the validation notes for live and synthetic coverage by build. Busy Jelly accepts replies up to 128 KiB. It discards larger replies, shows REPLY TOO LARGE, then checks again automatically. Keep session queues smaller if this warning persists.

No companion, Studio 149 account, external relay or telemetry. [Privacy](docs/PRIVACY.md) · [MIT License](LICENSE) · [Bundled notices](src/THIRD_PARTY_NOTICES.txt). Busy Jelly is not affiliated with Jellyfin or BUSY.
