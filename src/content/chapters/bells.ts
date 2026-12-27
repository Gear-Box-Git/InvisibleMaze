import type { Chapter } from '../../core/spec';

const base = { flash: 3, lights: 3, theme: 'day' as const };

export const bellGarden: Chapter = {
  id: 'bells',
  name: 'Bell garden',
  blurb: 'The door is asleep. Ring every bell to wake it.',
  theme: 'day',
  after: ['courtyard'],
  gardens: [
    { ...base, id: 'bells-1', name: 'First bell', seed: 'bells-1/6', width: 5, height: 4, turns: 4, openness: 0.45, bells: 1, hint: 'The door is asleep. Walk through the bell to wake it.' },
    { ...base, id: 'bells-2', name: 'Two notes', seed: 'bells-2/51', width: 5, height: 5, turns: 5, openness: 0.45, bells: 2, hint: 'The walls near a bell answer when it rings.' },
    { ...base, id: 'bells-3', name: 'Round the houses', seed: 'bells-3/16', width: 6, height: 5, turns: 6, openness: 0.4, bells: 2 },
    { ...base, id: 'bells-4', name: 'Three chimes', seed: 'bells-4/35', width: 7, height: 5, turns: 7, openness: 0.4, bells: 3 },
    { ...base, id: 'bells-5', name: 'Bell garden', seed: 'bells-5/2', width: 8, height: 6, turns: 8, openness: 0.35, bells: 3 },
  ],
};
