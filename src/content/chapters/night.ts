import type { Chapter } from '../../core/spec';

const base = { flash: 3, lights: 3, theme: 'night' as const, moth: true };

export const nightGarden: Chapter = {
  id: 'night',
  name: 'Night garden',
  blurb: 'Your light shows the way, and brings the moth.',
  theme: 'night',
  after: ['rain'],
  gardens: [
    { ...base, id: 'night-1', name: 'Dusk', seed: 'night-1/20', width: 6, height: 5, turns: 6, openness: 0.4, mothSpeed: 2.4, hint: 'The moth flies to your light. Look, then leave quickly.' },
    { ...base, id: 'night-2', name: 'Soft wings', seed: 'night-2/73', width: 7, height: 5, turns: 7, openness: 0.4, mothSpeed: 2.6 },
    { ...base, id: 'night-3', name: 'Moonless', seed: 'night-3/919', width: 8, height: 6, turns: 8, openness: 0.35, mothSpeed: 3 },
    { ...base, id: 'night-4', name: 'Lamp black', seed: 'night-4/497', width: 8, height: 7, turns: 9, openness: 0.35, mothSpeed: 3.3 },
    { ...base, id: 'night-5', name: 'Night garden', seed: 'night-5/480', width: 9, height: 7, turns: 10, openness: 0.3, mothSpeed: 3.6 },
  ],
};
