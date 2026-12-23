import { pitchToMidi } from "./pitch.js";
import { playAlongStroke } from "./accompaniment.js";
import { meterStepCount } from "./play-along.js";

const profiles = { banjo5: "banjo", banjo4: "tenor_banjo", mandolin: "mandolin", guitar: "guitar", ukulele: "ukulele" };
const hands = { N: "frail", T: "thumb", I: "index", M: "middle" };
const quote = value => JSON.stringify(String(value).replace(/[\x00-\x1f]/g, " "));

function attack(tuning, notes, action, spread) {
  if (!notes.length) return "r";
  const frets = notes.map(note => {
    const string = tuning.strings.find(s => s.number === note.string);
    const fret = note.relativeFret ?? note.fret ?? (note.midi - pitchToMidi(string.pitch));
    if (!Number.isInteger(fret) || fret < 0 || fret > 24) throw new Error("This voicing has no playable fret in BanjoTabs.");
    return note.string + ":" + fret;
  });
  if (frets.length === 1) return frets[0] + (hands[action] ? " @" + hands[action] : "");
  const direction = notes[0].string > notes[1].string ? "down" : "up";
  return "[" + frets.join(", ") + "] @brush(direction=" + direction + ", spread_ms=" + Math.round(1000 * spread) + ")";
}

export function exerciseSource({ title, tuning, bpm, positions, shape, chord, pattern, chords }) {
  const profile = profiles[tuning.instrument];
  if (!profile) throw new Error("BanjoTabs has no profile for " + tuning.instrument + ".");
  if (!Number.isInteger(bpm) || bpm <= 0) throw new Error("Choose a positive whole-number tempo.");
  const { numerator, denominator } = pattern?.meter ?? { numerator: 4, denominator: 4 };
  const compound = denominator === 8;
  const lines = [
    "btab 1.0", "title " + quote(title), "instrument " + profile, "tuning {",
    ...tuning.strings.map(s => "  " + s.number + " = " + s.pitch +
      (s.kind === "drone" ? " @nut(" + s.startsAtPhysicalFret + ")" : "")),
    "}", "meter " + numerator + "/" + denominator,
    "tempo " + (compound ? "3/8" : "1/4") + " = " + bpm, "", "part Exercise {"
  ];
  function bar(steps, harmony) {
    if (harmony) lines.push("  harmony " + quote(harmony));
    lines.push("  | " + steps.join("  ") + " |");
  }
  if (pattern) {
    const { subdivision, steps } = pattern;
    if (meterStepCount(pattern.meter, subdivision) !== steps.length ||
        (compound ? subdivision !== 3 : ![1, 2].includes(subdivision))) {
      throw new Error("This pattern does not fit its meter.");
    }
    if (!steps.some(s => s !== "-")) throw new Error("Add a stroke to the custom pattern first.");
    const unit = compound || subdivision === 2 ? "1/8 " : "1/4 ";
    for (const symbol of chords) {
      bar(steps.map((action, i) => {
        const { notes, spread } = playAlongStroke(tuning, symbol, pattern, i, 60 / bpm / subdivision);
        return unit + attack(tuning, notes, action, spread);
      }), symbol);
    }
  } else if (shape) {
    if (!shape.length) throw new Error("Select at least one chord tone.");
    bar(["1/1 " + attack(tuning, [...shape].sort((a, b) => b.string - a.string), null, 0.025)], chord);
  } else {
    if (!positions?.length) throw new Error("Select some playable scale positions.");
    const sequence = positions.map(p => "1/4 " + attack(tuning, [p]));
    while (sequence.length % 4) sequence.push("1/4 r");
    for (let i = 0; i < sequence.length; i += 4) bar(sequence.slice(i, i + 4));
  }
  return [...lines, "}", ""].join("\n");
}

// BanjoTabs share format v1. Keep all source bytes in the fragment.
export function practiceLink(target, source) {
  let url;
  try { url = new URL(target); } catch { throw new Error("Enter the full BanjoTabs URL."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Use an HTTP or HTTPS URL without credentials.");
  }
  const bytes = new TextEncoder().encode(source);
  if (bytes.length >= 10240) return null;
  const payload = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  url.hash = "v=1&mode=practice-3d&tab=" + payload;
  return url.href.length < 10240 ? url.href : null;
}
