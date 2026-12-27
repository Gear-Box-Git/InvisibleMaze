import type { Chapter } from '../../core/spec';

const base = { flash: 3, lights: 3, theme: 'day' as const };

export const courtyard: Chapter = {
  id: 'courtyard',
  name: 'Courtyard',
  blurb: 'Three seconds, and a lantern for when you are lost.',
  theme: 'day',
  after: ['first-steps'],
  gardens: [
    { ...base, id: 'court-1', name: 'Lantern lesson', seed: 'court-1/2', width: 5, height: 5, turns: 5, openness: 0.4, hint: 'Lost? Raise the lantern to see the walls near you.' },
    { ...base, id: 'court-2', name: 'Long side', seed: 'court-2', width: 6, height: 5, turns: 6, openness: 0.4 },
    { ...base, id: 'court-3', name: 'Switchback', seed: 'court-3', width: 6, height: 5, turns: 7, openness: 0.35 },
    { ...base, id: 'court-4', name: 'Fountain walk', seed: 'court-4/7', width: 7, height: 5, turns: 8, openness: 0.35 },
    { ...base, id: 'court-5', name: 'Courtyard', seed: 'court-5/1', width: 7, height: 5, turns: 9, openness: 0.3 },
  ],
};
