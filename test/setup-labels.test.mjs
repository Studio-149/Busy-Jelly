import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { fields } = JSON.parse(readFileSync(new URL("../src/appmeta/settings.json", import.meta.url), "utf8"));

test("Setup labels make screen and audio scope visible without descriptions", () => {
  for (const key of ["show_titles", "show_totals", "library_movies", "library_series", "library_episodes", "library_songs", "auto_cycle"]) {
    assert.match(fields[key].label, /^Both: /, key);
  }
  for (const key of ["show_users", "show_devices"]) {
    assert.match(fields[key].label, /^Rear: /, key);
  }
  assert.match(fields.notification_sounds.label, /^Audio: /);
  for (const key of ["address", "api_key", "plain_http"]) {
    assert.doesNotMatch(fields[key].label, /^(Both|Front|Rear|Audio): /, key);
  }
});

test("Display mode offers three polling policies without a settings reset",()=>{
 const mode=JSON.parse(readFileSync(new URL("../src/appmeta/settings.json",import.meta.url),"utf8"));
 assert.equal(mode.version,1);
 assert.deepEqual(mode.fields.display_mode.options.map(o=>o.value),["auto","playing","library"]);
 assert.equal(mode.fields.display_mode.default,"auto");
});
