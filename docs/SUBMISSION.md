# Busy Jelly Catalog handoff

First release: **1.0.0**, ID `dev.studio149.busyjelly`, category **Dev & Monitoring** (`dev-monitoring`). The front gallery starts with the library dashboard. All Catalog images are native-size synthetic emulator captures; personal sessions or credentials are not used in the gallery.

## Prepare a manifest from the reviewed source

Use the exact commit whose build and tests passed. From the app checkout:

```sh
sha=$(git rev-parse HEAD)
sed "s/SOURCE_COMMIT/$sha/g" docs/catalog/manifest.template.yml > /tmp/busy-jelly-manifest.yml
```

The generated file is the only file to add to a Catalog submission: `applications/dev.studio149.busyjelly/manifest.yml`. Do not copy the app archive, handoff files, extra previews, or tests into the Catalog. The Catalog builds from the public source pin. Check [the current contribution guide](https://github.com/busy-app/busy-apps-catalog/blob/main/CONTRIBUTING.md) and [PR template](https://github.com/busy-app/busy-apps-catalog/blob/main/.github/PULL_REQUEST_TEMPLATE.md) before opening it.

## Verify before filing

- Keep the 1.0.0 source pin public, with the lockfile, MIT license, runtime notices, and valid launcher icons.
- Use a clean locked build and verify both CI workflows against the exact pin. See [the test instructions](DEVELOPMENT.md) and [validation](VALIDATION.md).
- Verify the source-relative screenshots, manifest, and packaged archive using the official Catalog checks. Keep promo GIFs separate from the PNG gallery.
- Confirm the current [Terms for Authors](https://github.com/busy-app/busy-apps-catalog/blob/main/TERMS.md), author/write-access attestation, and AI disclosure with the submitter. Contest entry has its own opt-in and terms. Preparing a manifest does not submit the app or accept any terms.
