import type { Chapter } from '../../core/spec';

const base = { flash: 0, lights: 3, theme: 'dusk' as const };

export const catWalk: Chapter = {
  id: 'cat',
  name: 'Cat walk',
  blurb: 'No flash. A cat strolls along the tops of the walls.',
  theme: 'dusk',
  after: ['bells'],
  gardens: [
    { ...base, id: 'cat-1', name: 'Soft paws', seed: 'cat-1/226', width: 5, height: 4, turns: 5, openness: 0.4, cat: 2.2, hint: 'Where the cat walks, there is a wall. Watch its paw prints.' },
    { ...base, id: 'cat-2', name: 'Evening round', seed: 'cat-2/8', width: 6, height: 5, turns: 6, openness: 0.4, cat: 2.4 },
    { ...base, id: 'cat-3', name: 'Nine lives', seed: 'cat-3/258', width: 7, height: 5, turns: 7, openness: 0.35, cat: 2.6 },
    { ...base, id: 'cat-4', name: 'Long whiskers', seed: 'cat-4/173', width: 7, height: 6, turns: 8, openness: 0.35, cat: 2.8 },
    { ...base, id: 'cat-5', name: 'Cat walk', seed: 'cat-5/100', width: 8, height: 6, turns: 9, openness: 0.3, cat: 3 },
  ],
};
