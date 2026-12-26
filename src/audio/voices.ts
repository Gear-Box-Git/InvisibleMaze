import { gain } from './mixer';
import type { Voice } from './score';

/** Plays one note of an instrument into `out`. Times are on the audio clock. */
export function playNote(ctx: BaseAudioContext, out: AudioNode, voice: Voice, freq: number, at: number, seconds: number, force: number, pan: number): void {
  const side = ctx.createStereoPanner();
  side.pan.value = pan;
  side.connect(out);
  VOICES[voice](ctx, side, freq, at, seconds, force);
}

type Play = (ctx: BaseAudioContext, out: AudioNode, freq: number, at: number, seconds: number, force: number) => void;

const VOICES: Record<Voice, Play> = {
  /** Soft wooden bars. */
  pluck(ctx, out, f, t, _s, v) {
    struck(ctx, out, 'sine', f, t, 0.9, 0.11 * v);
    struck(ctx, out, 'sine', f * 3.98, t, 0.12, 0.05 * v);
  },
  /** A thumb piano. */
  tine(ctx, out, f, t, _s, v) {
    struck(ctx, out, 'triangle', f, t, 1.5, 0.12 * v);
    struck(ctx, out, 'sine', f * 2.01, t, 0.7, 0.045 * v);
    struck(ctx, out, 'sine', f * 5.42, t, 0.09, 0.03 * v);
  },
  /** An electric piano: one wave bends the other, brightest at the start. */
  keys(ctx, out, f, t, s, v) {
    const length = Math.max(1.2, s * 1.6);
    const mod = ctx.createOscillator();
    mod.frequency.value = f * 2;
    const depth = gain(ctx, 0);
    depth.gain.setValueAtTime(f * 2 * v, t);
    depth.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.6);
    const o = ctx.createOscillator();
    o.frequency.value = f;
    mod.connect(depth).connect(o.frequency);
    o.connect(fade(ctx, t, 0.006, length, 0.11 * v)).connect(out);
    run(o, t, length);
    run(mod, t, length);
  },
  /** A small glass bell. */
  glass(ctx, out, f, t, _s, v) {
    struck(ctx, out, 'sine', f, t, 2.4, 0.1 * v);
    struck(ctx, out, 'sine', f * 1.003, t, 2, 0.05 * v);
    struck(ctx, out, 'sine', f * 2.76, t, 0.5, 0.022 * v);
  },
  pad(ctx, out, f, t, s, v) {
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 900;
    const g = gain(ctx, 0);
    const rise = Math.min(1.1, s * 0.45);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.021 * v, t + rise);
    g.gain.setValueAtTime(0.021 * v, t + s);
    g.gain.linearRampToValueAtTime(0, t + s + rise);
    low.connect(g).connect(out);
    for (const detune of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(low);
      run(o, t, s + rise);
    }
  },
  bass(ctx, out, f, t, s, v) {
    const length = Math.max(1, s * 1.2);
    struck(ctx, out, 'sine', f, t, length, 0.17 * v, 0.02);
    // Small speakers can't play the lowest notes; this lets them hint at it.
    struck(ctx, out, 'triangle', f * 2, t, length * 0.6, 0.05 * v, 0.02);
  },
  drone(ctx, out, f, t, s, v) {
    const g = gain(ctx, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.055 * v, t + s * 0.5);
    g.gain.linearRampToValueAtTime(0, t + s * 1.25);
    g.connect(out);
    [[1, 1], [1.5, 0.6], [2.004, 0.5]].forEach(([k, part]) => {
      const o = ctx.createOscillator();
      o.frequency.value = f * k!;
      o.connect(gain(ctx, part!)).connect(g);
      run(o, t, s * 1.25);
    });
  },
};

/** A wave that starts at once and dies away. */
export function struck(ctx: BaseAudioContext, out: AudioNode, type: OscillatorType, freq: number, at: number, seconds: number, level: number, attack = 0.005, to?: number): void {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + seconds);
  o.connect(fade(ctx, at, attack, seconds, level)).connect(out);
  run(o, at, seconds);
}

export function fade(ctx: BaseAudioContext, at: number, attack: number, seconds: number, level: number): GainNode {
  const g = gain(ctx, 0);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(level, at + Math.min(attack, seconds / 2));
  g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  return g;
}

function run(o: OscillatorNode, at: number, seconds: number): void {
  o.start(at);
  o.stop(at + seconds + 0.02);
}
