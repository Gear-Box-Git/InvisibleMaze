// Records the game's sound to files in shots/sound/, faster than real time, and measures it.
// Run: node tools/listen.mjs          (needs Playwright; loudness needs ffmpeg)
//   music-*.wav   each piece from start to end, with sea and wind
//   play-*.wav    one garden played through: look, walk, a bump, the lantern, the door
//   effects.wav   every effect, 2.5 seconds apart
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openGame } from './harness.mjs';

const RATE = 44100;
const g = await openGame({ width: 320, height: 180 });
const out = 'shots/sound';
mkdirSync(out, { recursive: true });

/** Runs in the page. Steps `drive` along with an offline recording. */
await g.page.evaluate((RATE) => {
  window.record = async (seconds, setup, drive) => {
    const FRAME = 1 / 30;
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
    const sfx = setup(ctx);
    for (let i = 1; i * FRAME < seconds; i++)
      void ctx.suspend(i * FRAME).then(() => {
        drive(i * FRAME, FRAME);
        sfx.pump();
        return ctx.resume();
      });
    const audio = await ctx.startRendering();
    const [l, r] = [audio.getChannelData(0), audio.getChannelData(1)];
    const pcm = new Int16Array(l.length * 2);
    let peak = 0;
    for (let i = 0; i < l.length; i++) {
      peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
      pcm[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767;
      pcm[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767;
    }
    const bytes = new Uint8Array(pcm.buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { peak, data: btoa(text) };
  };
}, RATE);

function save(name, { peak, data }) {
  const pcm = Buffer.from(data, 'base64');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  const file = `${out}/${name}.wav`;
  writeFileSync(file, Buffer.concat([head, pcm]));
  let loud = '';
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    const log = execFileSync('sh', ['-c', 'ffmpeg -hide_banner -nostats -i "$0" -af ebur128 -f null - 2>&1', file]).toString();
    loud = `${log.match(/I:\s+(-?[\d.]+ LUFS)/g)?.pop() ?? ''}, range ${log.match(/LRA:\s+([\d.]+)/g)?.pop() ?? ''}`;
  } catch {
    // No ffmpeg: the peak will have to do.
  }
  console.log(`${file}  peak ${peak.toFixed(2)}  ${loud}`);
}

const music = ['day', 'rain', 'night'].map(async (theme) =>
  save(`music-${theme}`, await g.page.evaluate(async (theme) => {
    const { Sfx } = await import('/src/audio/sfx.ts');
    const { barSeconds, pieceBars } = await import('/src/audio/score.ts');
    const sfx = new Sfx();
    sfx.scene(theme);
    return window.record(barSeconds(theme) * pieceBars(theme) + 3, (ctx) => (sfx.attach(ctx), sfx), () => {});
  }, theme)));
await Promise.all(music);

for (const garden of ['court-2', 'rain-2', 'night-2'])
  save(`play-${garden}`, await g.page.evaluate(async (garden) => {
    const { Sfx } = await import('/src/audio/sfx.ts');
    const { gardenById } = await import('/src/content/gardens.ts');
    const { app } = window.maze;
    app.sfx = new Sfx();
    app.play(gardenById(garden));
    const s = app.game.session;
    let next = 0;
    let bumped = false;
    let lit = false;
    return window.record(26, (ctx) => (app.sfx.attach(ctx), app.sfx), (t, dt) => {
      app.update(dt);
      if (s.phase !== 'walk') next = t + 1;
      if (s.phase !== 'walk' || t < next || s.motionKind) return;
      next = t + 0.45;
      const wall = ['up', 'right', 'down', 'left'].find((d) => s.maze.runAt(s.cell, d));
      if (s.steps === 3 && !bumped && wall) {
        bumped = true;
        s.move(wall);
        next = t + 1.5;
      } else if (s.steps === 5 && !lit) {
        lit = true;
        s.raiseLantern();
        next = t + 1.1;
      } else {
        const [a, b] = s.maze.solve(s.cell);
        s.move(b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'up' : 'down');
      }
    });
  }, garden));

save('effects', await g.page.evaluate(async () => {
  const { Sfx } = await import('/src/audio/sfx.ts');
  const sfx = new Sfx();
  sfx.musicVolume = 0;
  const list = [
    () => sfx.step(), () => sfx.bump(1), () => sfx.bump(6), () => sfx.edge(), () => sfx.wallsUp(), () => sfx.tick(2),
    () => sfx.tick(1), () => sfx.wallsGone(), () => sfx.lantern(), () => sfx.empty(), () => sfx.win(),
    () => sfx.star(0), () => sfx.star(1), () => sfx.star(2), () => sfx.click(),
  ];
  let i = 0;
  return window.record(list.length * 2.5 + 1, (ctx) => (sfx.attach(ctx), sfx), (t) => {
    if (t > 0.5 + i * 2.5) list[i++]?.();
  });
}));
console.log('page errors:', g.errors);
await g.close();
