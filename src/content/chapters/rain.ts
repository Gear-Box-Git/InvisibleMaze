import type { Chapter } from '../../core/spec';

const base = { flash: 0, lights: 3, theme: 'rain' as const, rain: true };

/** Showers start long and wide, then become quicker bands that show one part of the garden at a time. */
export const rainGarden: Chapter = {
  id: 'rain',
  name: 'Rain garden',
  blurb: 'No flash. Wait for a shower and read the splashes.',
  theme: 'rain',
  after: ['courtyard'],
  gardens: [
    { ...base, id: 'rain-1', name: 'First drops', seed: 'rain-1/154', width: 5, height: 4, turns: 5, openness: 0.4, shower: { sweep: 0.9, stay: 4, gap: 9 }, hint: 'Rain splashes on top of the walls. Watch, then walk when it stops.' },
    { ...base, id: 'rain-2', name: 'Passing shower', seed: 'rain-2/146', width: 6, height: 5, turns: 6, openness: 0.4, shower: { sweep: 1.4, stay: 3.6, gap: 10 } },
    { ...base, id: 'rain-3', name: 'Puddles', seed: 'rain-3/124', width: 7, height: 5, turns: 7, openness: 0.35, shower: { sweep: 1.8, stay: 3.2, gap: 11 } },
    { ...base, id: 'rain-4', name: 'Wet stone', seed: 'rain-4/30', width: 7, height: 6, turns: 8, openness: 0.35, shower: { sweep: 2.2, stay: 2.8, gap: 12 } },
    { ...base, id: 'rain-5', name: 'Rain garden', seed: 'rain-5/82', width: 8, height: 6, turns: 9, openness: 0.3, shower: { sweep: 2.6, stay: 2.6, gap: 12 } },
  ],
};
