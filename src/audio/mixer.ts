/**
 * The desk everything is plugged into.
 *
 *   sounds   ─┬─ volume ─┐
 *   ambience ─┴─ volume ─┼─ limiter ─ speakers
 *   music    ─── volume ─┘
 *
 * Sounds and music also go to one shared echo, so they seem to be in the same garden.
 */
export class Mixer {
  /** Effects go in here. */
  readonly sounds: GainNode;
  /** Sea, wind and animals: follows the sounds volume, but gets no echo. */
  readonly ambience: GainNode;
  readonly music: GainNode;
  /** One second of white noise. */
  readonly white: AudioBuffer;
  /** Six seconds of deep, soft noise that loops without a click. */
  readonly brown: AudioBuffer;

  constructor(readonly ctx: BaseAudioContext, sounds: number, music: number) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    const trim = gain(ctx, 1.7);
    // Whatever still gets past is rounded off, never cut.
    const round = ctx.createWaveShaper();
    round.curve = roundedEdge();
    limiter.connect(trim).connect(round).connect(ctx.destination);

    const echo = ctx.createConvolver();
    echo.buffer = echoShape(ctx);
    echo.connect(limiter);
    const bus = (level: number, wet: number) => {
      const g = gain(ctx, level);
      g.connect(limiter);
      if (wet) g.connect(gain(ctx, wet)).connect(echo);
      return g;
    };
    this.sounds = bus(sounds, 0.22);
    this.ambience = bus(sounds, 0);
    this.music = bus(music, 0.4);
    this.white = noise(ctx, 1, false);
    this.brown = noise(ctx, 6, true);
  }

  setSounds(v: number): void {
    glide(this.sounds.gain, v, this.ctx.currentTime, 0.03);
    glide(this.ambience.gain, v, this.ctx.currentTime, 0.03);
  }

  setMusic(v: number): void {
    glide(this.music.gain, v, this.ctx.currentTime, 0.03);
  }
}

export function gain(ctx: BaseAudioContext, value: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/** Straight up to 0.7, then bending towards 0.98. */
function roundedEdge(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1;
    const over = Math.max(0, Math.abs(x) - 0.7);
    curve[i] = Math.sign(x) * (Math.min(Math.abs(x), 0.7) + 0.28 * Math.tanh(over / 0.28));
  }
  return curve;
}

/** Move a dial smoothly, from wherever it is now. Replaces moves already planned. */
export function glide(param: AudioParam, to: number, at: number, seconds: number): void {
  param.cancelScheduledValues(at);
  param.setTargetAtTime(to, at, seconds);
}

/** A looping filtered noise, already running. */
export function noiseLoop(ctx: BaseAudioContext, buffer: AudioBuffer, type: BiquadFilterType, freq: number, q: number, offset: number): { filter: BiquadFilterNode; out: GainNode } {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const out = gain(ctx, 0);
  src.connect(filter).connect(out);
  src.start(0, offset);
  return { filter, out };
}

/** A slow wave that swings `param` up and down by `depth`. */
export function sway(ctx: BaseAudioContext, param: AudioParam, hertz: number, depth: number): void {
  const o = ctx.createOscillator();
  o.frequency.value = hertz;
  o.connect(gain(ctx, depth)).connect(param);
  o.start();
}

function noise(ctx: BaseAudioContext, seconds: number, brown: boolean): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * seconds);
  const blend = brown ? Math.floor(ctx.sampleRate * 0.5) : 0;
  const raw = new Float32Array(n + blend);
  let last = 0;
  for (let i = 0; i < raw.length; i++) {
    const w = Math.random() * 2 - 1;
    raw[i] = brown ? (last = (last + 0.02 * w) / 1.02) * 3.5 : w;
  }
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buffer.getChannelData(0);
  d.set(raw.subarray(0, n));
  // Lay the tail over the beginning, so that the end runs on into the start.
  for (let i = 0; i < blend; i++) {
    const k = i / blend;
    d[i] = raw[i]! * Math.sqrt(k) + raw[n + i]! * Math.sqrt(1 - k);
  }
  return buffer;
}

/** An open courtyard: two seconds of echo that gets darker as it fades. */
function echoShape(ctx: BaseAudioContext): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * 2.2);
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      low += (Math.random() * 2 - 1 - low) * (0.6 - 0.5 * t);
      d[i] = low * (1 - t) * Math.exp(-4.5 * t) * Math.min(1, i / 300);
    }
  }
  return buffer;
}
