import type { Chapter } from '../../core/spec';

const base = { flash: 0, lights: 2, theme: 'glade' as const };

export const fireflyWood: Chapter = {
  id: 'fireflies',
  name: 'Firefly wood',
  blurb: 'No flash. Fireflies light the walls they pass.',
  theme: 'glade',
  after: ['night', 'cat'],
  gardens: [
    { ...base, id: 'fireflies-1', name: 'Two sparks', seed: 'fireflies-1/10', width: 5, height: 5, turns: 5, openness: 0.4, fireflies: 2, hint: 'Touch a firefly and it comes with you for a while.' },
    { ...base, id: 'fireflies-2', name: 'Green lamps', seed: 'fireflies-2/229', width: 6, height: 5, turns: 6, openness: 0.4, fireflies: 2 },
    { ...base, id: 'fireflies-3', name: 'Under the trees', seed: 'fireflies-3/20', width: 7, height: 6, turns: 7, openness: 0.35, fireflies: 3 },
    { ...base, id: 'fireflies-4', name: 'Hide and seek', seed: 'fireflies-4/76', width: 8, height: 6, turns: 8, openness: 0.35, fireflies: 3 },
    { ...base, id: 'fireflies-5', name: 'Firefly wood', seed: 'fireflies-5/158', width: 9, height: 7, turns: 9, openness: 0.3, fireflies: 3 },
  ],
};
