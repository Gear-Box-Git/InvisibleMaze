import type { Chapter } from '../../core/spec';

const base = { flash: 0, lights: 3, theme: 'rain' as const, rain: true };

export const rainGarden: Chapter = {
  id: 'rain',
  name: 'Rain garden',
  blurb: 'No flash. Wait for a shower and read the splashes.',
  gardens: [
    { ...base, id: 'rain-1', name: 'First drops', seed: 'rain-1', width: 5, height: 4, turns: 5, openness: 0.4, hint: 'Rain splashes on top of the walls. Watch, then walk.' },
    { ...base, id: 'rain-2', name: 'Passing shower', seed: 'rain-2', width: 6, height: 5, turns: 6, openness: 0.4 },
    { ...base, id: 'rain-3', name: 'Puddles', seed: 'rain-3', width: 7, height: 5, turns: 7, openness: 0.35 },
    { ...base, id: 'rain-4', name: 'Wet stone', seed: 'rain-4', width: 7, height: 6, turns: 8, openness: 0.35 },
    { ...base, id: 'rain-5', name: 'Rain garden', seed: 'rain-5', width: 8, height: 6, turns: 9, openness: 0.3 },
  ],
};
