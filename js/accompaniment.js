import { findChordVoicing, getChordQuality } from "./chords.js";
import { getPreferredChordShape } from "./chord-shapes.js";
import { getKey } from "./scales.js";
import { pitchToMidi } from "./pitch.js";
import {
  bassNoteForChord, chordNotesFromShape, parseChordSymbol, patternNoteIndexes,
  patternNoteVelocity, patternPlaybackProfile
} from "./play-along.js";

// Both the metronome scheduler and the .btab writer use these ordered hits.
export function playAlongStroke(tuning, symbol, pattern, index, stepDuration) {
  const family = pattern.instrument;
  const action = pattern.steps[index];
  const chord = chordVoicing(symbol, tuning, family !== "strum");
  const hits = family === "bass" && action !== "-"
    ? [bassNoteForChord(symbol, action, tuning)]
    : patternNoteIndexes(action, family, chord.length, pattern.targets?.[index], chord)
      .map(i => chord[i]).filter(Boolean);
  const { spread, duration } = patternPlaybackProfile(action, { stepDuration, noteCount: hits.length });
  const notes = hits.map((note, i) => ({
    ...note, duration, velocity: patternNoteVelocity(action, i, hits.length, pattern.accents?.[index] || 1)
  }));
  return { notes, spread };
}

function chordVoicing(symbol, tuning, includeDrone) {
  const { root, quality: qualityId } = parseChordSymbol(symbol);
  const rootKey = getKey(root);
  const quality = getChordQuality(qualityId);
  const importedShape = getPreferredChordShape({ instrumentId: tuning.instrument, tuning, rootPitchClass: rootKey.pitchClass, qualityId });
  if (importedShape) return chordNotesFromShape(importedShape, tuning, rootKey.pitchClass, includeDrone);
  const voicing = findChordVoicing(tuning, rootKey.pitchClass, qualityId);
  if (voicing) {
    let rootSeen = false;
    const notes = voicing.notes.map((note) => {
      const midi = pitchToMidi(tuning.strings.find((string) => string.number === note.string).pitch) + note.fret;
      const role = chordRoleForMidi(midi, rootKey.pitchClass, rootSeen);
      if (role === "root") rootSeen = true;
      return { midi, string: note.string, duration: 0.35, role };
    });
    if (includeDrone && tuning.strings.some((string) => string.kind === "drone")) {
      const drone = tuning.strings.find((string) => string.kind === "drone");
      notes.push({ midi: pitchToMidi(drone.pitch), string: drone.number, duration: 0.35, role: chordRoleForMidi(pitchToMidi(drone.pitch), rootKey.pitchClass) });
    }
    return notes.sort((a, b) => a.string - b.string);
  }
  return quality.intervals.map((interval, index) => {
    const midi = pitchToMidi(`${root}3`) + interval;
    return { midi, string: index + 1, duration: 0.35, role: chordRoleForMidi(midi, rootKey.pitchClass) };
  });
}

function chordRoleForMidi(midi, rootPitchClass, rootSeen = false) {
  const interval = (midi - rootPitchClass) % 12;
  if (interval === 0) return rootSeen ? "octave" : "root";
  if (interval === 7) return "fifth";
  return null;
}
