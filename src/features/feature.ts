import type { Sfx } from '../audio/sfx';
import type { GardenSession } from '../core/session';
import type { GardenSpec } from '../core/spec';
import type { GardenView } from '../render/gardenView';
import type { Hud } from '../ui/hud';

/** What a feature may touch while one garden is being played. */
export interface GardenContext {
  spec: GardenSpec;
  session: GardenSession;
  view: GardenView;
  hud: Hud;
  sfx: Sfx;
}

export interface FeatureInstance {
  /** Called once per frame, after the session and before the view is drawn. */
  update?(dt: number): void;
  /** Undo everything: listeners, objects, elements, sounds. */
  dispose?(): void;
}

/**
 * A self-contained part of the game, such as the lantern, the rain or the moth.
 * Add one by writing a file in this folder and listing it in index.ts.
 */
export interface GardenFeature {
  id: string;
  /** Is this feature part of this garden? */
  applies(spec: GardenSpec): boolean;
  start(ctx: GardenContext): FeatureInstance;
}
