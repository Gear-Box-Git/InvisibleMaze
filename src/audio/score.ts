import { Rng } from '../core/rng';
import type { ThemeName } from '../core/spec';

/**
 * The music as plain data: ask for a bar, get its notes. No sound is made here.
 *
 * All three pieces grow from the same four rising notes, the door motif (A D E F#).
 * Finishing a garden plays it too. Day is in D major, rain in B minor (the same notes, sadder),
 * night in D minor.
 */

export type Voice = 'pluck' | 'tine' | 'keys' | 'glass' | 'pad' | 'bass' | 'drone';

export interface Note {
  /** Beats from the start of the bar. */
  beat: number;
  /** In beats. */
  length: number;
  midi: number;
  /** 0..1, how hard it is played. */
  force: number;
  voice: Voice;
  /** -1 left .. 1 right */
  pan: number;
}

/** Which players take part in eight bars, and which tune they have. */
interface Section {
  chords: string;
  tune?: string;
  /** Who plays the tune. */
  lead?: Voice;
  arp?: 'full' | 'sparse';
  pad?: boolean;
  bass?: boolean;
  /** High single notes now and then. */
  sparkle?: number;
}

interface Piece {
  bpm: number;
  beats: number;
  arpVoice: Voice;
  sections: Section[];
}

const CHORDS: Record<string, { bass: number; notes: number[] }> = {
  D: { bass: 38, notes: [57, 62, 64, 66] },
  Dmaj7: { bass: 38, notes: [57, 61, 66, 69] },
  'D/F#': { bass: 42, notes: [57, 62, 66, 69] },
  Bm7: { bass: 35, notes: [57, 59, 62, 66] },
  Gmaj7: { bass: 43, notes: [55, 59, 62, 66] },
  G: { bass: 43, notes: [55, 59, 62, 67] },
  A: { bass: 45, notes: [57, 61, 64, 69] },
  Asus: { bass: 45, notes: [57, 59, 62, 64] },
  'F#m7': { bass: 42, notes: [57, 61, 64, 66] },
  Em7: { bass: 40, notes: [55, 59, 62, 64] },
  Dm: { bass: 38, notes: [57, 62, 65, 69] },
  'Dm/C': { bass: 36, notes: [57, 60, 65, 69] },
  Bb: { bass: 34, notes: [58, 62, 65, 69] },
  Gm: { bass: 43, notes: [58, 62, 67, 70] },
  Eb: { bass: 39, notes: [55, 58, 62, 67] },
  A7: { bass: 33, notes: [55, 57, 61, 64] },
  A7sus: { bass: 33, notes: [55, 57, 62, 64] },
};

// Tunes: note:beats, r is a rest, bars are split by |.
const DAY_A =
  'A4:1 D5:1 E5:.5 F#5:1.5 | E5:1 D5:1 B4:2 | B4:1 D5:1 E5:.5 D5:1.5 | A4:3 r:1 | ' +
  'A4:1 D5:1 E5:.5 F#5:1.5 | A5:1 F#5:1 E5:2 | D5:1 E5:1 F#5:.5 E5:.5 D5:1 | E5:3 r:1';
const DAY_A_END =
  'A4:1 D5:1 E5:.5 F#5:1.5 | E5:1 D5:1 B4:2 | B4:1 D5:1 E5:.5 D5:1.5 | A4:3 r:1 | ' +
  'A4:1 D5:1 E5:.5 F#5:1.5 | A5:1 F#5:1 E5:2 | D5:1 B4:1 A4:.5 B4:.5 E5:1 | D5:3 r:1';
const DAY_B =
  'B4:1.5 D5:.5 G5:2 | E5:1.5 C#5:.5 A4:2 | C#5:1.5 E5:.5 A5:2 | F#5:1 E5:1 D5:2 | ' +
  'G5:1.5 F#5:.5 E5:2 | D5:1 E5:1 F#5:2 | E5:3 r:1 | r:2 A4:1 B4:1';
const RAIN_A =
  'F#4:1 B4:1 C#5:1 | D5:2 B4:1 | A4:3 | r:1 A4:1 C#5:1 | D5:1 C#5:1 B4:1 | D5:2 F#5:1 | E5:3 | C#5:3';
const RAIN_B =
  'B4:2 D5:1 | E5:2 C#5:1 | F#5:2 E5:1 | D5:2 A4:1 | G4:1 B4:1 E5:1 | D5:3 | C#5:2 B4:1 | A4:3';
const NIGHT_A =
  'A4:1 D5:1 E5:1 F5:1 | r:4 | D5:2 C5:1 Bb4:1 | A4:4 | A4:1 D5:1 F5:1 A5:1 | G5:3 r:1 | G5:1.5 Eb5:.5 Bb4:2 | C#5:2 A4:2';
const NIGHT_B =
  'r:2 A5:2 | r:4 | r:1 F5:1 D5:2 | r:4 | r:2 E5:1 F5:1 | D5:4 | r:2 G4:1 Bb4:1 | A4:4';

const DAY_ROAD = 'Dmaj7 Bm7 Gmaj7 Asus Dmaj7 F#m7 Gmaj7 Asus';
const DAY_HOME = 'Dmaj7 Bm7 Gmaj7 Asus Dmaj7 F#m7 Gmaj7 D';
const DAY_HILL = 'G A F#m7 Bm7 Em7 Gmaj7 Asus A';
const RAIN_ROAD = 'Bm7 Gmaj7 D A Bm7 Gmaj7 Em7 F#m7';
const RAIN_HILL = 'G A Bm7 D/F# Em7 G A A';
const NIGHT_ROAD = 'Dm Dm/C Bb A7sus Dm Gm Eb A7';
const NIGHT_STILL = 'Dm Dm Bb Bb Dm Gm Gm A7sus';

// A garden can take minutes, so each piece leaves plenty of room between its tunes.
const PIECES: Record<ThemeName, Piece> = {
  day: {
    bpm: 88, beats: 4, arpVoice: 'pluck',
    sections: [
      { chords: DAY_ROAD, arp: 'sparse', pad: true },
      { chords: DAY_ROAD, tune: DAY_A, lead: 'tine', arp: 'full', pad: true, bass: true },
      { chords: DAY_HOME, tune: DAY_A_END, lead: 'tine', arp: 'full', pad: true, bass: true, sparkle: 0.3 },
      { chords: DAY_ROAD, arp: 'sparse', pad: true, bass: true, sparkle: 0.5 },
      { chords: DAY_HILL, tune: DAY_B, lead: 'keys', arp: 'sparse', pad: true, bass: true },
      { chords: DAY_HOME, tune: DAY_A_END, lead: 'glass', arp: 'full', pad: true, bass: true },
      { chords: DAY_ROAD, pad: true, sparkle: 0.7 },
    ],
  },
  rain: {
    bpm: 84, beats: 3, arpVoice: 'keys',
    sections: [
      { chords: RAIN_ROAD, arp: 'sparse', pad: true },
      { chords: RAIN_ROAD, tune: RAIN_A, lead: 'keys', arp: 'sparse', pad: true, bass: true },
      { chords: RAIN_HILL, arp: 'full', pad: true, bass: true, sparkle: 0.4 },
      { chords: RAIN_HILL, tune: RAIN_B, lead: 'tine', arp: 'sparse', pad: true, bass: true },
      { chords: RAIN_ROAD, pad: true, sparkle: 0.8 },
      { chords: RAIN_ROAD, tune: RAIN_A, lead: 'glass', arp: 'sparse', pad: true, bass: true },
    ],
  },
  night: {
    bpm: 58, beats: 4, arpVoice: 'pluck',
    sections: [
      { chords: NIGHT_STILL, pad: true, sparkle: 0.3 },
      { chords: NIGHT_ROAD, tune: NIGHT_A, lead: 'glass', pad: true, bass: true },
      { chords: NIGHT_STILL, arp: 'sparse', pad: true, sparkle: 0.3 },
      { chords: NIGHT_ROAD, tune: NIGHT_B, lead: 'glass', arp: 'sparse', pad: true, bass: true },
    ],
  },
};

/** Five notes that suit every chord of the theme, for effects and sparkles. Low to high. */
export const SCALE: Record<ThemeName, readonly number[]> = {
  day: [69, 71, 74, 76, 78, 81, 83, 86, 88, 90],
  rain: [69, 71, 74, 76, 78, 81, 83, 86, 88, 90],
  night: [69, 72, 74, 77, 79, 81, 84, 86, 89, 91],
};

/** A D E F# A: the door. Also at night, where the F# comes as a relief. */
export const DOOR_MOTIF: readonly number[] = [69, 74, 76, 78, 81];

const BARS = 8;

export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export const beatSeconds = (theme: ThemeName): number => 60 / PIECES[theme].bpm;
export const barSeconds = (theme: ThemeName): number => beatSeconds(theme) * PIECES[theme].beats;
/** Bars before the piece comes round again. */
export const pieceBars = (theme: ThemeName): number => PIECES[theme].sections.length * BARS;

const NAMES: Record<string, number> = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };

function parseBar(text: string): { beat: number; length: number; midi: number }[] {
  const out: { beat: number; length: number; midi: number }[] = [];
  let beat = 0;
  for (const token of text.trim().split(/\s+/)) {
    const [name, len] = token.split(':') as [string, string];
    const length = Number(len);
    if (name !== 'r') out.push({ beat, length, midi: NAMES[name.slice(0, -1)]! + 12 * (Number(name.slice(-1)) + 1) });
    beat += length;
  }
  return out;
}

/** The notes of one bar. `index` counts up for ever; the same index always gives the same bar. */
export function composeBar(theme: ThemeName, index: number): Note[] {
  const piece = PIECES[theme];
  const { beats } = piece;
  const section = piece.sections[Math.floor(index / BARS) % piece.sections.length]!;
  const bar = index % BARS;
  const chord = CHORDS[section.chords.split(' ')[bar]!]!;
  const rng = new Rng(`${theme}/${index}`);
  const notes: Note[] = [];
  const add = (voice: Voice, midi: number, beat: number, length: number, force: number, pan = 0) =>
    notes.push({ voice, midi, beat, length, force, pan });

  if (section.pad) chord.notes.forEach((m, i) => add('pad', m, 0, beats, 0.7, (i - 1.5) * 0.3));
  if (theme === 'night') add('drone', 38, 0, beats, 0.8);
  if (section.bass) {
    add('bass', chord.bass, 0, beats * 0.6, 0.8);
    if (theme === 'day' && rng.next() < 0.6) add('bass', chord.bass + 12, 2.5, 1, 0.45);
  }

  if (section.tune && section.lead)
    for (const n of parseBar(section.tune.split('|')[bar]!)) add(section.lead, n.midi, n.beat, n.length, 0.75 + rng.next() * 0.2, 0.12);

  if (section.arp) {
    // Up and down the chord in half beats, with holes, never the same twice.
    const shape = rng.next() < 0.5 ? [0, 1, 2, 3, 2, 1] : [0, 2, 1, 3, 1, 2];
    const keep = section.arp === 'full' ? 0.85 : 0.45;
    for (let i = 0; i < beats * 2; i++) {
      const strong = i % 2 === 0;
      if (i > 0 && rng.next() > keep * (strong ? 1.1 : 0.85)) continue;
      add(piece.arpVoice, chord.notes[shape[i % shape.length]!]!, i / 2, 1, (strong ? 0.5 : 0.36) + rng.next() * 0.1, i % 4 < 2 ? -0.35 : -0.1);
    }
  }

  if (section.sparkle && rng.next() < section.sparkle) {
    // A chord note, high up, so that it never rubs against the harmony.
    const m = chord.notes[Math.floor(rng.next() * chord.notes.length)]! + 24;
    const at = Math.floor(rng.next() * beats * 2) / 2;
    add('glass', m, at, 2, 0.3 + rng.next() * 0.15, 0.5);
    if (theme === 'rain' && at + 1 < beats) add('glass', m, at + 0.75, 1, 0.15, -0.5);
  }
  return notes;
}
