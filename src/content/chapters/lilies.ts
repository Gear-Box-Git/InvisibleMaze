import type { Chapter } from '../../core/spec';

const base = { flash: 3.5, lights: 3, theme: 'pond' as const };

export const lilyPond: Chapter = {
  id: 'lilies',
  name: 'Lily pond',
  blurb: 'A lily pad carries you once, then it sinks.',
  theme: 'pond',
  after: ['fireflies', 'pools'],
  gardens: [
    { ...base, id: 'lilies-1', name: 'Wet boots', seed: 'lilies-1/7', width: 5, height: 4, turns: 4, openness: 0.5, pads: 0.4, hint: 'A pad sinks when you leave it, so there is no way back over it.' },
    { ...base, id: 'lilies-2', name: 'No way back', seed: 'lilies-2/28', width: 6, height: 5, turns: 5, openness: 0.5, pads: 0.5 },
    { ...base, id: 'lilies-3', name: 'Frog path', seed: 'lilies-3/8', width: 6, height: 6, turns: 6, openness: 0.45, pads: 0.6 },
    { ...base, id: 'lilies-4', name: 'Still water', seed: 'lilies-4/210', width: 7, height: 6, turns: 7, openness: 0.45, pads: 0.7 },
    { ...base, id: 'lilies-5', name: 'Lily pond', seed: 'lilies-5/87', width: 8, height: 6, turns: 8, openness: 0.4, pads: 0.8 },
  ],
};
