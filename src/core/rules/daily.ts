import type { GardenResult } from '../session';
import type { GardenSpec } from '../spec';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PREFIX = 'daily-';

type Plan = Pick<GardenSpec, 'width' | 'height' | 'turns' | 'openness' | 'hint' | 'theme' | 'flash' | 'rain' | 'moth'>;

const sun = { theme: 'day', flash: 3, hint: 'One attempt. Everyone gets this garden today.' } as const;
const rain = { theme: 'rain', flash: 0, rain: true, hint: 'One attempt. Watch where the drops splash, then walk.' } as const;
const night = { theme: 'night', flash: 3, moth: true, hint: 'One attempt. If the moth lands on you, it is over.' } as const;

/** Sunday first. The week starts gently on Monday and ends with the largest garden. */
const WEEK: readonly Plan[] = [
  { ...night, width: 9, height: 7, turns: 10, openness: 0.35 },
  { ...sun, width: 5, height: 5, turns: 5, openness: 0.4 },
  { ...sun, width: 6, height: 5, turns: 7, openness: 0.4 },
  { ...rain, width: 6, height: 5, turns: 6, openness: 0.4 },
  { ...sun, width: 7, height: 6, turns: 8, openness: 0.35 },
  { ...night, width: 7, height: 5, turns: 7, openness: 0.4 },
  { ...rain, width: 8, height: 6, turns: 8, openness: 0.35 },
];

/** The player's own calendar day, as 2026-12-26. */
export function dayKey(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Whole minutes until the player's calendar shows a new day. */
export function minutesToNext(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60000));
}

const parse = (day: string): Date => new Date(`${day}T00:00:00Z`);

/** Saturday 26 December */
export function dayName(day: string): string {
  const d = parse(day);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** The one garden everybody gets on this day. Depends on nothing but the date. */
export function dailyGarden(day: string): GardenSpec {
  return {
    ...WEEK[parse(day).getUTCDay()]!,
    id: PREFIX + day,
    name: dayName(day),
    seed: PREFIX + day,
    lights: 3,
    oneAttempt: true,
  };
}

/** The day a garden belongs to, or null when it is not a daily one. */
export const dayOf = (gardenId: string): string | null => (gardenId.startsWith(PREFIX) ? gardenId.slice(PREFIX.length) : null);

const count = (n: number, one: string, many = `${one}s`): string => `${n || 'no'} ${n === 1 ? one : many}`;

/** 24 steps, no bumps, 1 light */
export const tally = (r: Pick<GardenResult, 'steps' | 'bumps' | 'lightsUsed'>): string =>
  `${count(r.steps, 'step')}, ${count(r.bumps, 'bump')}, ${count(r.lightsUsed, 'light')}`;

/** The result in words, which gives nothing of the maze away. */
export function shareText(day: string, r: GardenResult, link?: string): string {
  const stars = [r.stars.door, r.stars.noBump, r.stars.noLantern].map((on) => (on ? '★' : '☆')).join('');
  const end = r.stars.door ? '' : 'Caught by the moth after ';
  return [`Invisible Maze, ${dayName(day)}`, `${stars} ${end}${tally(r)}`, link].filter(Boolean).join('\n');
}
