import type { Chapter } from '../../core/spec';

const base = { flash: 4, lights: 3, theme: 'day' as const };

export const gateGarden: Chapter = {
  id: 'gates',
  name: 'Turning gates',
  blurb: 'A turning stone opens one colour and shuts the other.',
  theme: 'day',
  after: ['frost', 'pools'],
  gardens: [
    { ...base, id: 'gates-1', name: 'Orange door', seed: 'gates-1/25', width: 5, height: 5, turns: 4, openness: 0.4, gates: 1, hint: 'The orange gate is shut. Step on the turning stone to open it.' },
    { ...base, id: 'gates-2', name: 'And blue', seed: 'gates-2/13', width: 6, height: 5, turns: 5, openness: 0.4, gates: 2, hint: 'Each turn opens one colour and shuts the other.' },
    { ...base, id: 'gates-3', name: 'Clockwork', seed: 'gates-3/80', width: 7, height: 5, turns: 6, openness: 0.4, gates: 2 },
    { ...base, id: 'gates-4', name: 'Both ways', seed: 'gates-4/132', width: 7, height: 6, turns: 7, openness: 0.35, gates: 3 },
    { ...base, id: 'gates-5', name: 'Turning gates', seed: 'gates-5/204', width: 8, height: 7, turns: 8, openness: 0.35, gates: 3 },
  ],
};
