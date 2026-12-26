/**
 * Small synthesised sounds, no files. Browsers only allow audio after a tap or key press,
 * so call unlock() from one. Everything is silent and harmless before that.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private level = 0.8;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain();
    this.out.gain.value = this.level;
    this.out.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** 0..1 */
  set volume(v: number) {
    this.level = v;
    if (this.out) this.out.gain.value = v;
  }

  get volume(): number {
    return this.level;
  }

  step(): void {
    this.hush(0.05, 900 + Math.random() * 300, 0.16);
    this.tone(150 + Math.random() * 20, 0.07, 0.1, 'sine', 0, 90);
  }

  /** A finger on the rim of a glass. */
  bump(): void {
    const f = 640 + Math.random() * 40;
    this.tone(120, 0.12, 0.22, 'sine', 0, 70);
    [1, 2.76, 5.4].forEach((k, i) => this.tone(f * k, 1.1 / (i + 1), 0.13 / (i + 1), 'sine'));
    this.tone(f * 1.006, 1.1, 0.07, 'sine');
  }

  edge(): void {
    this.tone(110, 0.09, 0.14, 'sine', 0, 70);
  }

  wallsUp(): void {
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.7, 0.05, 'triangle', i * 0.05));
  }

  wallsGone(): void {
    [784, 587, 392].forEach((f, i) => this.tone(f, 0.45, 0.04, 'sine', i * 0.06));
    this.hush(0.4, 2400, 0.05);
  }

  lantern(): void {
    this.tone(330, 0.9, 0.09, 'triangle', 0, 494);
    this.tone(988, 0.8, 0.03, 'sine', 0.08);
  }

  empty(): void {
    this.tone(190, 0.12, 0.09, 'triangle');
    this.tone(150, 0.16, 0.09, 'triangle', 0.1);
  }

  win(): void {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.9, 0.085, 'triangle', i * 0.1));
  }

  star(i: number): void {
    this.tone([784, 988, 1319][i] ?? 1319, 0.6, 0.09, 'triangle');
  }

  click(): void {
    this.tone(520, 0.06, 0.06, 'triangle', 0, 640);
  }

  /** One plucked or bell-like note. `to` glides the pitch. For features to build their own sounds. */
  tone(freq: number, seconds: number, gain: number, type: OscillatorType = 'sine', delay = 0, to?: number): void {
    if (!this.ctx || !this.out) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + seconds);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + seconds + 0.02);
  }

  /** A breath of filtered noise. */
  hush(seconds: number, freq: number, gain: number, delay = 0): void {
    if (!this.ctx || !this.out || !this.noise) return;
    const t = this.ctx.currentTime + delay;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    n.connect(f).connect(g).connect(this.out);
    n.start(t, Math.random() * 0.5);
    n.stop(t + seconds + 0.02);
  }
}
