import type { Chapter } from '../../core/spec';

const base = { flash: 3, lights: 3, theme: 'frost' as const };

export const frostGarden: Chapter = {
  id: 'frost',
  name: 'Frost garden',
  blurb: 'On ice you slide until something stops you.',
  theme: 'frost',
  after: ['bells', 'wind'],
  gardens: [
    { ...base, id: 'frost-1', name: 'Thin ice', seed: 'frost-1/2', width: 5, height: 4, turns: 4, openness: 0.4, ice: 0.3, hint: 'You slide on ice until a wall or a dry tile stops you.' },
    { ...base, id: 'frost-2', name: 'Long slide', seed: 'frost-2/8', width: 6, height: 5, turns: 5, openness: 0.4, ice: 0.35, hint: 'Sliding into a wall is no bump. Let the walls stop you.' },
    { ...base, id: 'frost-3', name: 'Cold feet', seed: 'frost-3/52', width: 7, height: 5, turns: 6, openness: 0.4, ice: 0.4 },
    { ...base, id: 'frost-4', name: 'Snow light', seed: 'frost-4/74', width: 7, height: 6, turns: 7, openness: 0.35, ice: 0.45 },
    { ...base, id: 'frost-5', name: 'Frost garden', seed: 'frost-5/41', width: 8, height: 6, turns: 8, openness: 0.35, ice: 0.5 },
  ],
};
