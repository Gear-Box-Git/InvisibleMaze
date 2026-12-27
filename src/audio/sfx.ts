import { type Mood as Key, MOOD, type ThemeName } from '../core/spec';
import { Ambience } from './ambience';
import { gain, glide, Mixer } from './mixer';
import { Music } from './music';
import { DOOR_MOTIF, hertz, SCALE } from './score';
import { fade, playNote, struck } from './voices';

/** How far ahead notes are written. Longer than any hiccup in the picture. */
const AHEAD = 0.5;

/** The sounds that follow a garden from moment to moment. */
export interface Mood {
  /** The walls are up and being memorised: the music steps back. */
  looking: boolean;
  /** 0 calm .. 1 something is after you */
  tension: number;
  /** The faint ring of glass while walls can be seen, 0..1 */
  glass: number;
  /** The warm hum of the door, 0..1 as you come closer */
  door: number;
}

export const CALM: Mood = { looking: false, tension: 0, glass: 0, door: 0 };

/**
 * All sound in the game, made in code without files. Browsers only allow audio after a tap or
 * key press, so call unlock() from one. Everything is silent and harmless before that.
 */
export class Sfx {
  private mixer: Mixer | null = null;
  private live: AudioContext | null = null;
  private music: Music | null = null;
  private ambience: Ambience | null = null;
  private glassHum: GainNode | null = null;
  private doorHum: GainNode | null = null;
  private moodNow = CALM;
  private moodAt = 0;
  private level = 0.8;
  private musicLevel = 0.7;
  private theme: Key = 'day';

  unlock(): void {
    if (!this.live) {
      if (typeof AudioContext === 'undefined') return;
      this.live = new AudioContext({ latencyHint: 'interactive' });
      this.attach(this.live);
      setInterval(() => this.pump(), 120);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void this.live!.suspend();
        else this.wake();
      });
    }
    this.wake();
  }

  /** Build everything on this audio context. The game uses unlock(); tools use this to record. */
  attach(ctx: BaseAudioContext): void {
    this.mixer = new Mixer(ctx, this.level, this.musicLevel);
    this.music = new Music(this.mixer);
    this.music.audible = this.musicLevel > 0;
    this.ambience = new Ambience(this.mixer);
    this.glassHum = this.hum([[74, 1], [81, 0.6], [88, 0.35]], 1.004);
    this.doorHum = this.hum([[50, 1], [57, 0.7], [62, 0.5], [69, 0.2]], 1.003);
    this.moodNow = CALM;
    this.play();
    this.pump();
  }

  /** Write the notes that are due soon. */
  pump(): void {
    if (!this.mixer) return;
    const now = this.mixer.ctx.currentTime;
    if (this.moodNow !== CALM && now - this.moodAt > 0.5) this.setMood(CALM);
    const until = now + AHEAD;
    this.music!.schedule(until);
    this.ambience!.schedule(until);
  }

  /** Effects and surroundings, 0..1 */
  set volume(v: number) {
    this.level = v;
    this.mixer?.setSounds(v);
  }

  get volume(): number {
    return this.level;
  }

  /** 0..1 */
  set musicVolume(v: number) {
    this.musicLevel = v;
    this.mixer?.setMusic(v);
    if (this.music) this.music.audible = v > 0;
  }

  get musicVolume(): number {
    return this.musicLevel;
  }

  // The garden around you

  /** Music, surroundings and the key of the effects. Going on in the same kind of garden does not restart the music. */
  scene(theme: ThemeName): void {
    this.theme = MOOD[theme];
    this.play();
  }

  private play(): void {
    this.music?.play(this.theme);
    this.ambience?.play(this.theme);
  }

  /** Call every frame while a garden is being played. When the calls stop, as in a pause, it all dies down by itself. */
  mood(m: Mood): void {
    if (!this.mixer) return;
    this.moodAt = this.mixer.ctx.currentTime;
    this.setMood(m);
  }

  // Effects. `pan` is -1 left .. 1 right.

  step(pan = 0): void {
    const night = this.theme === 'night';
    // Two feet for each tile.
    for (const delay of [0.02, 0.14]) {
      const k = 0.85 + Math.random() * 0.3;
      this.hush(0.05, (night ? 620 : 950) * k, night ? 0.13 : 0.19, delay, pan);
      this.tone(150 * k, 0.07, 0.09, 'sine', delay, 88, pan);
      if (this.theme === 'rain') this.hush(0.11, 2600 * k, 0.05, delay + 0.01, pan);
    }
  }

  /** A finger on the rim of a glass. Long walls ring lower. */
  bump(tiles = 2, pan = 0): void {
    const scale = SCALE[this.theme];
    const f = hertz(scale[Math.max(0, 7 - Math.round(tiles))]!);
    this.tone(120, 0.12, 0.16, 'sine', 0, 70, pan);
    this.hush(0.04, 3000, 0.09, 0, pan);
    [1, 2.76, 5.4].forEach((k, i) => this.tone(f * k, 1.4 / (i + 1), 0.075 / (i + 1), 'sine', 0, undefined, pan));
    this.tone(f * 1.006, 1.4, 0.045, 'sine', 0, undefined, pan);
    this.music?.dip(0.5, 0.55);
  }

  edge(pan = 0): void {
    this.tone(110, 0.1, 0.17, 'sine', 0, 70, pan);
    this.hush(0.05, 420, 0.12, 0, pan);
  }

  wallsUp(): void {
    const s = SCALE[this.theme];
    [0, 2, 3, 5, 7].forEach((n, i) => this.note(s[n]!, 1.1, 0.055, i * 0.055, i * 0.25 - 0.5));
    this.hush(0.5, 5200, 0.025);
  }

  /** One for each second left. */
  tick(left: number): void {
    const f = left <= 1 ? 880 : 587;
    this.tone(f, 0.09, 0.1, 'sine');
    this.tone(f * 3.98, 0.03, 0.03, 'sine');
  }

  wallsGone(): void {
    const s = SCALE[this.theme];
    [7, 5, 2, 0].forEach((n, i) => this.note(s[n]!, 0.7, 0.05, i * 0.07, 0.4 - i * 0.25));
    this.hush(0.6, 2400, 0.06);
  }

  lantern(): void {
    // The match, then the light.
    this.hush(0.16, 4200, 0.07);
    this.tone(294, 1, 0.09, 'triangle', 0.05, 440);
    const s = SCALE[this.theme];
    this.note(s[5]!, 1, 0.05, 0.1);
    this.note(s[7]!, 1, 0.035, 0.18);
  }

  empty(): void {
    this.hush(0.05, 2600, 0.06);
    this.tone(185, 0.12, 0.09, 'triangle', 0.03);
    this.tone(147, 0.18, 0.09, 'triangle', 0.13);
  }

  /** The door motif, and a chord to walk through the door on. */
  win(): void {
    DOOR_MOTIF.forEach((m, i) => this.note(m, 1.6, 0.1, i * 0.13, i * 0.15 - 0.3));
    this.note(86, 2, 0.07, 0.7);
    if (this.mixer) {
      const { ctx, sounds } = this.mixer;
      for (const m of [50, 57, 62, 66]) playNote(ctx, sounds, 'pad', hertz(m), ctx.currentTime + 0.25, 1.6, 1.6, 0);
    }
    this.hush(1.2, 1500, 0.03, 0.5);
    this.music?.dip(2.6, 0.12);
  }

  star(i: number): void {
    const m = [86, 90, 93][i] ?? 93;
    this.note(m, 0.9, 0.08, 0, i * 0.3 - 0.3);
    this.note(m + 12, 0.4, 0.02, 0.05);
  }

  click(): void {
    this.tone(520, 0.06, 0.07, 'triangle', 0, 640);
  }

  /** One plucked or bell-like note. `to` glides the pitch. For features to build their own sounds. */
  tone(freq: number, seconds: number, level: number, type: OscillatorType = 'sine', delay = 0, to?: number, pan = 0): void {
    const m = this.ready;
    if (m) struck(m.ctx, this.side(m, pan), type, freq, m.ctx.currentTime + delay, seconds, level, 0.008, to);
  }

  /** A breath of filtered noise. */
  hush(seconds: number, freq: number, level: number, delay = 0, pan = 0): void {
    const m = this.ready;
    if (!m) return;
    const t = m.ctx.currentTime + delay;
    const n = m.ctx.createBufferSource();
    n.buffer = m.white;
    n.loop = true;
    const f = m.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.8;
    n.connect(f).connect(fade(m.ctx, t, 0.004, seconds, level)).connect(this.side(m, pan));
    n.start(t, Math.random() * 0.5);
    n.stop(t + seconds + 0.02);
  }

  /** A glass bell from the scale. */
  private note(midi: number, seconds: number, level: number, delay = 0, pan = 0): void {
    this.tone(hertz(midi), seconds, level, 'triangle', delay, undefined, pan);
    this.tone(hertz(midi) * 2.76, seconds * 0.25, level * 0.2, 'sine', delay, undefined, pan);
  }

  /** Null while the tab is hidden, so that sounds don't pile up and all play on return. */
  private get ready(): Mixer | null {
    return this.live && document.hidden ? null : this.mixer;
  }

  private side(m: Mixer, pan: number): AudioNode {
    if (!pan) return m.sounds;
    const p = m.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(m.sounds);
    return p;
  }

  private wake(): void {
    if (this.live && this.live.state !== 'running' && !document.hidden) this.live.resume().catch(() => {});
  }

  /** A chord that is always there, turned down. Each note is doubled slightly off, so that it moves. */
  private hum(notes: [midi: number, part: number][], off: number): GainNode {
    const { ctx, sounds } = this.mixer!;
    const out = gain(ctx, 0);
    out.connect(sounds);
    for (const [midi, part] of notes)
      for (const k of [1, off]) {
        const o = ctx.createOscillator();
        o.frequency.value = hertz(midi) * k;
        o.connect(gain(ctx, part / 2)).connect(out);
        o.start();
      }
    return out;
  }

  private setMood(m: Mood): void {
    const { ctx } = this.mixer!;
    const old = this.moodNow;
    this.moodNow = m;
    this.music!.tension = m.tension;
    if (m.looking !== old.looking) this.music!.hushed = m.looking;
    if (m.glass !== old.glass) glide(this.glassHum!.gain, m.glass * 0.022, ctx.currentTime, 0.12);
    if (m.door !== old.door) glide(this.doorHum!.gain, m.door * 0.045, ctx.currentTime, 0.12);
  }
}
