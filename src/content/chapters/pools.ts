import type { Chapter } from '../../core/spec';

const base = { flash: 3, lights: 3, theme: 'moon' as const };

export const moonPools: Chapter = {
  id: 'pools',
  name: 'Moon pools',
  blurb: 'Step into a pool and come up in its twin.',
  theme: 'moon',
  after: ['cat', 'frost'],
  gardens: [
    { ...base, id: 'pools-1', name: 'Reflection', seed: 'pools-1/181', width: 5, height: 5, turns: 4, openness: 0.4, pools: 1, hint: 'Two pools of one colour are joined. Step in to cross over.' },
    { ...base, id: 'pools-2', name: 'Deep water', seed: 'pools-2/126', width: 6, height: 5, turns: 5, openness: 0.4, pools: 1 },
    { ...base, id: 'pools-3', name: 'Two moons', seed: 'pools-3/133', width: 7, height: 5, turns: 6, openness: 0.4, pools: 2 },
    { ...base, id: 'pools-4', name: 'Pearl diver', seed: 'pools-4/39', width: 8, height: 6, turns: 7, openness: 0.35, pools: 2 },
    { ...base, id: 'pools-5', name: 'Moon pools', seed: 'pools-5/62', width: 9, height: 7, turns: 8, openness: 0.35, pools: 3 },
  ],
};
