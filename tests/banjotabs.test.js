import test from "node:test";
import assert from "node:assert/strict";
import { BUILT_IN_TUNINGS } from "../js/tunings.js";
import { PATTERNS } from "../js/play-along.js";
import { exerciseSource, practiceLink } from "../js/banjotabs.js";

const tuning = BUILT_IN_TUNINGS[0];
const pattern = id => PATTERNS.find(p => p.id === id);
const base = { title: "Clawford — G", tuning, bpm: 80 };
const exercise = id => exerciseSource({ ...base, pattern: pattern(id), chords: ["G", "C"] });

test("Bum-Ditty keeps the silent eighth, physical brush order, drone and harmony", () => {
  const text = exercise("clawhammer-bum-ditty-2-4");
  assert.match(text, /5 = G4 @nut\(5\)/);
  assert.match(text, /meter 2\/4/);
  assert.match(text, /harmony "G"\s+\| 1\/8 3:0 @frail\s+1\/8 r\s+1\/8 \[3:0, 2:0, 1:0\] @brush\(direction=down, spread_ms=40\)\s+1\/8 5:0 @thumb/);
  assert.match(text, /harmony "C"[\s\S]*\[3:0, 2:1, 1:2\]/);
});

test("rolls honor written targets, including three-finger thumbs on long strings", () => {
  assert.match(exercise("roll-forward"), /3:0 @thumb\s+1\/8 2:0 @index\s+1\/8 1:0 @middle\s+1\/8 5:0 @thumb/);
  assert.match(exercise("roll-6-8"), /tempo 3\/8 = 80/);
});

test("custom patterns use live steps and tuning, not preset IDs", () => {
  const custom = { instrument: "banjo5-clawhammer", meter: { numerator: 3, denominator: 4 },
    subdivision: 2, steps: ["N", "-", "T", "B", "-", "T"] };
  const text = exerciseSource({ ...base, tuning: BUILT_IN_TUNINGS[1], pattern: custom, chords: ["G"] });
  assert.match(text, /2 = C4/);
  assert.match(text, /meter 3\/4/);
  assert.equal(text.match(/1\/8 r/g).length, 2);
  assert.match(text, /@brush\(direction=up/);
  assert.throws(() => exerciseSource({ ...base, pattern: { ...custom, steps: ["N"] }, chords: ["G"] }), /meter/i);
});

test("selected frets and physical drone positions export as relative frets", () => {
  assert.match(exerciseSource({ ...base, positions: [{string: 5, fret: 7, relativeFret: 2}] }), /1\/4 5:2/);
  const shape = [{string: 1, fret: 5}, {string: 3, fret: 4}];
  assert.match(exerciseSource({ ...base, shape, chord: "G" }), /\[3:4, 1:5\] @brush/);
  assert.throws(() => exerciseSource({ ...base, shape: [] }), /select/i);
  assert.throws(() => exerciseSource({ ...base, tuning: BUILT_IN_TUNINGS.find(t => t.instrument === "bass"), shape }), /bass/i);
});

test("links use only the fragment, preserve Unicode, reject unsafe targets and fall back for long URLs", () => {
  const source = exercise("roll-forward");
  const link = new URL(practiceLink("https://example.test/tabs/?lang=en#old", source));
  assert.equal(link.search, "?lang=en");
  const params = new URLSearchParams(link.hash.slice(1));
  assert.equal(params.get("v"), "1");
  assert.equal(params.get("mode"), "practice-3d");
  assert.equal(Buffer.from(params.get("tab"), "base64url").toString("utf8"), source);
  assert.equal(practiceLink(link, "a".repeat(9000)), null);
  for (const bad of ["javascript:alert(1)", "data:text/html,test", "https://user:pass@example.com/"]) {
    assert.throws(() => practiceLink(bad, source), /URL/);
  }
});

import { readFileSync } from "node:fs";
import { generateNotes } from "../js/mapping.js";
import { getKey, getScale } from "../js/scales.js";

test("the five exercises validated in BanjoTabs match the current producer byte for byte", () => {
  const scale = generateNotes({ tuning, key: getKey("G"), scale: getScale("major"), fifthMode: "open" });
  const fixtures = {
    scale: exerciseSource({ ...base, positions: scale.flatMap(n => n.positions) }),
    chord: exerciseSource({ ...base, chord: "C", shape: [2, 1, 0, 2].map((fret, i) => ({ string: i + 1, fret })) }),
    bumDitty: exercise("clawhammer-bum-ditty-2-4"),
    forward: exercise("roll-forward"),
    custom: exerciseSource({ ...base, chords: ["G", "C"], pattern: {
      instrument: "banjo5-clawhammer", meter: { numerator: 6, denominator: 8 },
      subdivision: 3, steps: ["N", "-", "B", "T", "N", "T"]
    } })
  };
  assert.deepEqual(fixtures, JSON.parse(readFileSync(new URL("./fixtures/clawford.json", import.meta.url), "utf8")));
});

test("practice offers an explicit safe new tab and an independent file download", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<button[^>]+id="practice-banjotabs"[^>]+aria-haspopup="dialog"[^>]*>Practice in BanjoTabs/);
  const target = html.match(/<input id="banjotabs-url" type="url"[^>]*value="([^"]+)"/)?.[1];
  assert.equal(target, "https://www.xhargh.se/BanjoTabs");
  assert.ok(practiceLink(target, exercise("roll-forward")).startsWith(target + "#v=1&mode=practice-3d&tab="));
  assert.match(html, /<a id="banjotabs-open" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /<a id="banjotabs-file" download="[^"]+\.btab"/);
});
