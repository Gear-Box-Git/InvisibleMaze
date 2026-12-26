import type { ThemeName } from '../core/spec';
import { gain, glide, type Mixer, noiseLoop, sway } from './mixer';
import { struck } from './voices';

/** How loud each layer is in each kind of garden. The showers themselves belong to the rain feature. */
const LEVELS: Record<ThemeName, { sea: number; wind: number; crickets: number }> = {
  day: { sea: 0.1, wind: 0.02, crickets: 0 },
  rain: { sea: 0.09, wind: 0.045, crickets: 0 },
  night: { sea: 0.075, wind: 0.03, crickets: 0.009 },
};

/** Seconds between single far-off sounds. */
const GAP: Record<ThemeName, [number, number]> = { day: [5, 14], rain: [28, 55], night: [1e9, 1e9] };

/** The sea all around, wind in the trees, and what lives there. */
export class Ambience {
  private ctx: BaseAudioContext;
  private theme: ThemeName | null = null;
  private layers: Record<'sea' | 'wind' | 'crickets', GainNode>;
  private next = Infinity;

  constructor(private mixer: Mixer) {
    const ctx = (this.ctx = mixer.ctx);
    const layer = () => {
      const g = gain(ctx, 0);
      g.connect(mixer.ambience);
      return g;
    };
    this.layers = { sea: layer(), wind: layer(), crickets: layer() };

    // Two sets of waves that drift in and out of step, one on each side.
    for (const [i, period] of [7.7, 10.9].entries()) {
      const wave = noiseLoop(ctx, mixer.brown, 'lowpass', 720, 0.4, i * 2.7);
      wave.out.gain.value = 0.55;
      sway(ctx, wave.out.gain, 1 / period, 0.4);
      sway(ctx, wave.filter.frequency, 1 / period, 380);
      const side = ctx.createStereoPanner();
      side.pan.value = i ? 0.6 : -0.6;
      // Without the rumble that only blurs the music.
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 130;
      wave.out.connect(high).connect(side).connect(this.layers.sea);
    }
    const wind = noiseLoop(ctx, mixer.white, 'bandpass', 480, 1.4, 0);
    wind.out.gain.value = 0.5;
    sway(ctx, wind.out.gain, 0.071, 0.35);
    sway(ctx, wind.filter.frequency, 0.113, 170);
    wind.out.connect(this.layers.wind);

    for (const [pitch, rate, pan] of [[4300, 0.83, -0.7], [4750, 0.61, 0.65]] as const) {
      const src = ctx.createBufferSource();
      src.buffer = cricket(ctx, pitch, rate);
      src.loop = true;
      const side = ctx.createStereoPanner();
      side.pan.value = pan;
      src.connect(side).connect(this.layers.crickets);
      src.start();
    }
  }

  play(theme: ThemeName): void {
    if (theme === this.theme) return;
    this.theme = theme;
    const t = this.ctx.currentTime;
    for (const [name, g] of Object.entries(this.layers)) glide(g.gain, LEVELS[theme][name as keyof typeof this.layers], t, 0.8);
    this.next = t + this.gap(theme) * 0.5;
  }

  schedule(until: number): void {
    if (!this.theme) return;
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.1;
    while (this.next < until) {
      if (this.theme === 'day') this.bird(this.next);
      if (this.theme === 'rain') this.thunder(this.next);
      this.next += this.gap(this.theme);
    }
  }

  private gap(theme: ThemeName): number {
    const [a, b] = GAP[theme];
    return a + Math.random() * (b - a);
  }

  private bird(at: number): void {
    const side = this.ctx.createStereoPanner();
    side.pan.value = Math.random() * 1.6 - 0.8;
    side.connect(this.mixer.ambience);
    const f = 2300 + Math.random() * 900;
    const n = 2 + Math.floor(Math.random() * 3);
    const level = 0.012 + Math.random() * 0.012;
    for (let i = 0; i < n; i++)
      struck(this.ctx, side, 'sine', f * (1 + 0.06 * i), at + i * 0.13, 0.1, level, 0.02, f * (i === n - 1 ? 0.8 : 1.25));
  }

  /** Far away, more felt than heard. */
  private thunder(at: number): void {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.mixer.brown;
    src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 170;
    const g = gain(ctx, 0);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.22, at + 0.7);
    g.gain.linearRampToValueAtTime(0.09, at + 1.5);
    g.gain.linearRampToValueAtTime(0.15, at + 2.1);
    g.gain.exponentialRampToValueAtTime(0.0005, at + 5.5);
    src.connect(low).connect(g).connect(this.mixer.ambience);
    src.start(at, Math.random() * 5);
    src.stop(at + 5.6);
  }
}

/** A few seconds of one cricket: three quick pulses, then a rest. */
function cricket(ctx: BaseAudioContext, pitch: number, rest: number): AudioBuffer {
  const chirp = 0.15;
  const round = chirp + rest;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * round * 4), ctx.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const t = i / ctx.sampleRate;
    const inRound = t % round;
    // Every fourth round it stays quiet.
    if (inRound > chirp || t > round * 3) continue;
    d[i] = Math.sin(2 * Math.PI * pitch * t) * Math.sin((Math.PI * 3 * inRound) / chirp) ** 2;
  }
  return buffer;
}
