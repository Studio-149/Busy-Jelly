import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { configOf, visible } from "../src/config.ts";

const { version, fields } = JSON.parse(readFileSync(new URL("../src/appmeta/settings.json", import.meta.url), "utf8"));

test("Setup starts with Display mode, then four focused groups", () => {
  assert.deepEqual(Object.keys(fields), ["display_mode", "connection", "library", "privacy", "playback"]);
  assert.deepEqual(Object.keys(fields.connection.fields), ["address", "api_key", "plain_http"]);
  assert.deepEqual(Object.keys(fields.library.fields), ["library_movies", "library_series", "library_episodes", "library_songs"]);
  assert.deepEqual(Object.keys(fields.privacy.fields), ["show_titles", "show_users", "show_devices"]);
  assert.deepEqual(Object.keys(fields.playback.fields), ["auto_cycle", "notification_sounds"]);
  for (const k of ["connection", "library", "privacy", "playback"]) assert.equal(fields[k].type, "group");
  for (const f of Object.values(fields.library.fields)) assert.match(f.description, /both screens/);
  assert.match(fields.privacy.fields.show_titles.label, /^Both: /);
  for (const k of ["show_users", "show_devices"]) assert.match(fields.privacy.fields[k].label, /^Rear: /);
  assert.match(fields.playback.fields.notification_sounds.label, /^Audio: /);
});

test("Display mode offers three polling policies",()=>{
 assert.equal(version,1);
 assert.deepEqual(fields.display_mode.options.map(o=>o.value),["auto","playing","library"]);
 assert.equal(fields.display_mode.default,"auto");
});

test("Grouped settings drive the app; the retired switch cannot hide enabled tiles", () => {
 const connection={address:"https://media.example",api_key:"fixture"};
 const library={library_movies:false,library_series:true,library_episodes:false,library_songs:false};
 const result=configOf({connection,library,privacy:{show_titles:false,show_devices:true},playback:{auto_cycle:false},display_mode:"library",show_totals:false});
 assert.equal(result.mode,"library");
 assert.equal(result.libraryMask,2);
 assert.equal(result.prefs.titles,false);
 assert.equal(result.prefs.devices,true);
 assert.equal(result.prefs.cycle,false);
 assert.equal(result.prefs.totals,true);
 assert.equal(visible(result.prefs,true).totals,false);
});

test("Unsaved flat preview preferences remain safe until written as groups", () => {
 const config=configOf({address:"https://media.example",api_key:"fixture",show_titles:false,show_totals:false,auto_cycle:false});
 assert.equal(config.libraryMask,0);
 assert.equal(config.prefs.titles,false);
 assert.equal(config.prefs.cycle,false);
});
