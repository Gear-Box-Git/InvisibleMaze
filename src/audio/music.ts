import type { ThemeName } from '../core/spec';
import { gain, glide, type Mixer, sway } from './mixer';
import { barSeconds, beatSeconds, composeBar, hertz } from './score';
import { playNote, struck } from './voices';

const HEARTBEAT = 0.62;

/** Plays the score on the audio clock. Call `schedule` often; it writes each bar just before it is due. */
export class Music {
  private ctx: BaseAudioContext;
  private theme: ThemeName | null = null;
  /** Everything of the current piece goes through this, so one piece can fade out under the next. */
  private piece: GainNode | null = null;
  private bar = 0;
  private nextBar = 0;
  private nextBeat = 0;
  private strings: GainNode;
  private heart: GainNode;
  private curtain: BiquadFilterNode;
  private dipper: GainNode;
  private tense = 0;
  /** False when nobody would hear it, to save work. */
  audible = true;

  constructor(mixer: Mixer) {
    const ctx = (this.ctx = mixer.ctx);
    this.curtain = ctx.createBiquadFilter();
    this.curtain.type = 'lowpass';
    this.curtain.frequency.value = 9000;
    this.curtain.Q.value = 0.3;
    this.dipper = gain(ctx, 1);
    this.curtain.connect(this.dipper).connect(mixer.music);

    // Two notes a half step apart, trembling. Silent until something hunts you.
    this.strings = gain(ctx, 0);
    const tremble = gain(ctx, 0.6);
    sway(ctx, tremble.gain, 7.3, 0.4);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 750;
    for (const midi of [50, 62, 63]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hertz(midi);
      o.connect(low);
      o.start();
    }
    low.connect(tremble).connect(this.strings).connect(this.dipper);
    this.heart = gain(ctx, 0);
    this.heart.connect(this.dipper);
  }

  play(theme: ThemeName): void {
    if (theme === this.theme) return;
    const t = this.ctx.currentTime;
    const old = this.piece;
    if (old) {
      glide(old.gain, 0, t, 0.5);
      // Bars are written at most one bar ahead, so its last notes have ended by then.
      setTimeout(() => old.disconnect(), 9000);
    }
    this.theme = theme;
    this.piece = gain(this.ctx, 1);
    this.piece.connect(this.curtain);
    this.bar = 0;
    this.nextBar = t + (old ? 1.2 : 0.3);
  }

  /** 0 calm .. 1 hunted. */
  set tension(v: number) {
    if (v === this.tense) return;
    if (this.tense === 0) this.nextBeat = this.ctx.currentTime + 0.05;
    this.tense = v;
    glide(this.strings.gain, 0.05 * v, this.ctx.currentTime, v > 0 ? 0.25 : 0.7);
    glide(this.heart.gain, v, this.ctx.currentTime, v > 0 ? 0.05 : 0.7);
  }

  get tension(): number {
    return this.tense;
  }

  /** Further away, as if through a wall: while you are busy memorising. */
  set hushed(on: boolean) {
    glide(this.curtain.frequency, on ? 700 : 9000, this.ctx.currentTime, on ? 0.2 : 0.6);
  }

  /** Step back for a moment to let something else be heard. */
  dip(seconds: number, level = 0.25): void {
    const t = this.ctx.currentTime;
    glide(this.dipper.gain, level, t, 0.08);
    this.dipper.gain.setTargetAtTime(1, t + seconds, 0.7);
  }

  schedule(until: number): void {
    const { theme, piece, ctx } = this;
    if (!theme || !piece) return;
    // After a long pause, go on from here and don't rush to catch up.
    if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.05;
    while (this.nextBar < until) {
      const beat = beatSeconds(theme);
      if (this.audible)
        for (const n of composeBar(theme, this.bar))
          playNote(ctx, piece, n.voice, hertz(n.midi), this.nextBar + n.beat * beat, n.length * beat, n.force, n.pan);
      this.bar++;
      this.nextBar += barSeconds(theme);
    }
    if (this.tense === 0 || !this.audible) return;
    if (this.nextBeat < ctx.currentTime) this.nextBeat = ctx.currentTime + 0.05;
    for (; this.nextBeat < until; this.nextBeat += HEARTBEAT) {
      struck(ctx, this.heart, 'sine', 82, this.nextBeat, 0.2, 0.2, 0.008, 46);
      struck(ctx, this.heart, 'triangle', 164, this.nextBeat, 0.09, 0.05, 0.005, 90);
      struck(ctx, this.heart, 'sine', 74, this.nextBeat + 0.19, 0.18, 0.12, 0.008, 44);
    }
  }
}
