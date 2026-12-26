import { describe, expect, it } from 'vitest';
import { barSeconds, composeBar, DOOR_MOTIF, pieceBars, SCALE } from '../src/audio/score';
import { Sfx } from '../src/audio/sfx';
import type { ThemeName } from '../src/core/spec';

const THEMES: ThemeName[] = ['day', 'rain', 'night'];
const BEATS = { day: 4, rain: 3, night: 4 };
const TUNES = new Set(['tine', 'keys', 'glass']);

describe.each(THEMES)('the music for %s', (theme) => {
  const bars = Array.from({ length: pieceBars(theme) }, (_, i) => composeBar(theme, i));

  it('is long enough not to wear thin, and every bar has something in it', () => {
    expect(pieceBars(theme) * barSeconds(theme)).toBeGreaterThan(90);
    for (const b of bars) expect(b.length).toBeGreaterThan(0);
  });

  it('starts every note inside its bar, at a playable pitch', () => {
    for (const n of bars.flat()) {
      expect(n.beat).toBeGreaterThanOrEqual(0);
      expect(n.beat).toBeLessThan(BEATS[theme]);
      expect(n.length).toBeGreaterThan(0);
      expect(n.midi).toBeGreaterThanOrEqual(33);
      expect(n.midi).toBeLessThanOrEqual(96);
    }
  });

  it('never fills more than the bar with one tune', () => {
    for (const b of bars) {
      const tune = b.filter((n) => TUNES.has(n.voice) && n.pan === 0.12);
      for (const n of tune) expect(n.beat + n.length).toBeLessThanOrEqual(BEATS[theme]);
    }
  });

  it('has no held tune note a half step above the chord under it', () => {
    for (const b of bars) {
      const pad = b.filter((n) => n.voice === 'pad').map((n) => n.midi);
      for (const n of b.filter((n) => TUNES.has(n.voice) && n.length >= 2))
        for (const p of pad) expect((n.midi - p + 120) % 12, `${n.midi} over ${pad}`).not.toBe(1);
    }
  });

  it('gives the same bar for the same number, and varies the next time round', () => {
    expect(composeBar(theme, 5)).toEqual(composeBar(theme, 5));
    const again = bars.map((_, i) => composeBar(theme, i + pieceBars(theme)));
    expect(again).not.toEqual(bars);
  });

  it('has a rising scale for the effects', () => {
    expect([...SCALE[theme]].sort((a, b) => a - b)).toEqual(SCALE[theme]);
    expect(SCALE[theme]).toContain(DOOR_MOTIF[0]);
  });
});

describe('Sfx before the first tap', () => {
  it('stays silent, harmless, and remembers its volumes', () => {
    const s = new Sfx();
    s.volume = 0.3;
    s.musicVolume = 0;
    s.scene('night');
    s.step();
    s.bump(3, 0.5);
    s.win();
    s.tone(440, 1, 0.1);
    s.hush(1, 440, 0.1);
    s.mood({ looking: true, tension: 1, glass: 1, door: 1 });
    s.pump();
    expect([s.volume, s.musicVolume]).toEqual([0.3, 0]);
  });
});
