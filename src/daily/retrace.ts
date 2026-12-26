import type * as THREE from 'three';
import { type Cell, DIRS, moved, sameCell } from '../core/grid';
import type { Footprints } from '../render/footprints';
import type { GardenView } from '../render/gardenView';

const PARTS = 12;

/** Lay the prints for a whole walk again, as if it had just been walked. */
export function retrace(prints: Footprints, trail: readonly Cell[]): void {
  prints.clear();
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1]!;
    const b = trail[i]!;
    const dir = DIRS.find((d) => sameCell(moved(a, d), b))!;
    for (let k = i === 1 ? 0 : 1; k <= PARTS; k++)
      prints.follow(a.x + 0.5 + ((b.x - a.x) * k) / PARTS, -(a.y + 0.5 + ((b.y - a.y) * k) / PARTS), dir);
  }
}

/** At the end the prints are what matters: lay them over the glass, and let them glow at night. */
export function bringOut(view: GardenView): void {
  const { mesh } = view.footprints;
  // Above the walls, which never hide what is drawn later. The walker still does.
  mesh.renderOrder = 7;
  if (view.session.spec.theme !== 'night') return;
  const material = mesh.material as THREE.MeshLambertMaterial;
  material.color.set('#ffd66b');
  material.emissive.set('#ffc94a');
  material.emissiveIntensity = 0.55;
}
