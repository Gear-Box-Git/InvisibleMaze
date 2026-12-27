import type { Chapter } from '../../core/spec';

const base = { flash: 4, lights: 0, theme: 'day' as const };

export const firstSteps: Chapter = {
  id: 'first-steps',
  name: 'First steps',
  blurb: 'Look, then walk.',
  theme: 'day',
  gardens: [
    { ...base, id: 'first-1', name: 'The gate', seed: 'first-1/2', width: 3, height: 3, turns: 2, openness: 0.5, hint: 'Remember the walls. They stay solid after they vanish.' },
    { ...base, id: 'first-2', name: 'Two corners', seed: 'first-2/16', width: 4, height: 3, turns: 3, openness: 0.5, hint: 'Pick a route while the walls are up.' },
    { ...base, id: 'first-3', name: 'Stepping stones', seed: 'first-3/7', width: 4, height: 4, turns: 4, openness: 0.4, hint: 'A bump rings the wall, so you learn where it is.' },
    { ...base, id: 'first-4', name: 'Little square', seed: 'first-4/8', width: 5, height: 4, turns: 5, openness: 0.4 },
  ],
};
