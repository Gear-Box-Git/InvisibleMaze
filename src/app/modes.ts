import { openDaily } from '../daily';
import type { App } from './app';

/** Another way to play, offered on the title screen next to the campaign. */
export interface Mode {
  id: string;
  label: string;
  open(app: App): void;
}

/** One line per mode, so the daily maze and the lookout can be added without touching the title screen. */
export const MODES: readonly Mode[] = [
  { id: 'daily', label: 'Daily maze', open: openDaily },
];
