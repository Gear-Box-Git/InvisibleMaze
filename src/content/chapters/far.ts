import type { Chapter } from '../../core/spec';

// Pads go with nothing that needs a way back, so they are only met with fireflies here.
const base = { flash: 3, lights: 3 };

export const farIsland: Chapter = {
  id: 'far',
  name: 'Far island',
  blurb: 'Everything you have met on the way, two by two.',
  theme: 'dusk',
  last: true,
  gardens: [
    { ...base, id: 'far-1', name: 'Wind chimes', seed: 'far-1/105', width: 7, height: 5, turns: 7, openness: 0.4, theme: 'autumn', bells: 2, wind: { calm: 6, force: 1 }, hint: 'Bells to ring, and a wind that pushes.' },
    { ...base, id: 'far-2', name: 'Skating cat', seed: 'far-2/13', width: 7, height: 6, turns: 7, openness: 0.35, theme: 'frost', flash: 0, cat: 3, ice: 0.35, hint: 'The cat shows the walls. The ice does the rest.' },
    { ...base, id: 'far-3', name: 'Sinking stars', seed: 'far-3/34', width: 7, height: 6, turns: 7, openness: 0.45, theme: 'glade', flash: 0, pads: 0.5, fireflies: 3 },
    { ...base, id: 'far-4', name: 'Rain on the moon', seed: 'far-4/97', width: 8, height: 6, turns: 7, openness: 0.35, theme: 'moon', flash: 0, rain: true, pools: 2, shower: { sweep: 2.2, stay: 3, gap: 12 } },
    { ...base, id: 'far-5', name: 'Night shift', seed: 'far-5/58', width: 8, height: 7, turns: 8, openness: 0.35, theme: 'night', gates: 2, moth: true, mothSpeed: 3 },
    { ...base, id: 'far-6', name: 'The last door', seed: 'far-6/135', width: 9, height: 7, turns: 9, openness: 0.35, theme: 'dusk', bells: 2, pools: 2, ice: 0.2, cat: 3, hint: 'One last walk. Take your time.' },
  ],
};
