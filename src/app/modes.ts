import { lookoutMode } from '../lookout';
import type { App } from './app';

/** Another way to play, offered on the title screen next to the campaign. */
export interface Mode {
  id: string;
  label: string;
  open(app: App): void;
  /** Open straight from a link. True when these parameters are for this mode. */
  openFromUrl?(app: App, params: URLSearchParams): boolean;
}

/** One line per mode, so the daily maze and the lookout can be added without touching the title screen. */
export const MODES: readonly Mode[] = [
  lookoutMode,
];
