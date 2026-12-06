import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const json = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
const pkg = json("package.json"), lock = json("package-lock.json");
const manifest = json("src/appmeta/manifest.json"), settings = json("src/appmeta/settings.json");
test("consistent package, lock, and native identity", () => {
  assert.equal(manifest.id, "dev.studio149.busyjelly");
  assert.equal(manifest.name, "Busy Jelly");
  for (const p of [pkg, lock, lock.packages[""]]) {
    assert.equal(p.name, manifest.id);
    assert.equal(p.version, manifest.version);
  }
  assert.deepEqual(lock.packages[""].dependencies, pkg.dependencies);
  assert.deepEqual(lock.packages[""].devDependencies, pkg.devDependencies);
  assert.equal(manifest.api_version, "27.16.0");
  assert.ok(manifest.heap_size_kib >= 1 && manifest.heap_size_kib <= 512);
});
test("blank credentials and conservative privacy defaults", () => {
  const { connection, privacy, playback } = settings.fields;
  const f = {...connection.fields, ...privacy.fields, ...playback.fields};
  assert.equal(f.address.default, "");
  assert.equal(f.api_key.default, "");
  assert.equal(f.api_key.sensitive, true);
  for (const key of ["show_users", "show_devices", "plain_http", "notification_sounds"]) {
    assert.equal(f[key].type, "boolean");
    assert.equal(f[key].default, false);
  }
  for (const key of ["show_titles", "auto_cycle"]) {
    assert.equal(f[key].type, "boolean");
    assert.equal(f[key].default, true);
  }
});
