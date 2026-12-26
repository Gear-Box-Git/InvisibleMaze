import { openDaily } from '../daily';
import { lookoutMode } from '../lookout';
import type { App } from './app';

/** Another way to play, offered on the title screen next to the campaign. */
export interface Mode {
  id: string;
  label: string;
  open(app: App): void;
  /** Start straight from a link, such as an invitation. Returns true if the address was for this mode. */
  openFromUrl?(app: App, params: URLSearchParams): boolean;
}

/** One line per mode, so the daily maze and the lookout can be added without touching the title screen. */
export const MODES: readonly Mode[] = [
  { id: 'daily', label: 'Daily maze', open: openDaily },
  lookoutMode,
];
