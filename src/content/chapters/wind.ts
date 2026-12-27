import type { Chapter } from '../../core/spec';

const base = { flash: 3, lights: 3, theme: 'autumn' as const };

export const windGarden: Chapter = {
  id: 'wind',
  name: 'Windy garden',
  blurb: 'Gusts push you along. Leaves pile up where the walls are.',
  theme: 'autumn',
  after: ['courtyard'],
  gardens: [
    { ...base, id: 'wind-1', name: 'First breeze', seed: 'wind-1/1', width: 5, height: 4, turns: 4, openness: 0.4, wind: { calm: 7, force: 1, ways: ['right'] }, hint: 'A gust pushes you one tile. A wall behind you keeps it off.' },
    { ...base, id: 'wind-2', name: 'Loose leaves', seed: 'wind-2/20', width: 6, height: 5, turns: 6, openness: 0.4, wind: { calm: 7, force: 1, ways: ['right', 'left'] }, hint: 'Leaves stop at the walls, so watch where they pile up.' },
    { ...base, id: 'wind-3', name: 'Weathervane', seed: 'wind-3/22', width: 6, height: 6, turns: 7, openness: 0.35, wind: { calm: 6.5, force: 1 } },
    { ...base, id: 'wind-4', name: 'Hold your hat', seed: 'wind-4/139', width: 7, height: 6, turns: 8, openness: 0.35, wind: { calm: 6, force: 2 } },
    { ...base, id: 'wind-5', name: 'Windy garden', seed: 'wind-5/49', width: 8, height: 6, turns: 9, openness: 0.3, wind: { calm: 5.5, force: 2 } },
  ],
};
