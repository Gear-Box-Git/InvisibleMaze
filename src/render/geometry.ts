import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Cell } from '../core/grid';

/** Tiles to world. Takes continuous tile coordinates, where a tile's centre is at .5. */
export const toWorld = (p: Cell, y = 0): THREE.Vector3 => new THREE.Vector3(p.x, y, -p.y);
export const cellCentre = (c: Cell, y = 0): THREE.Vector3 => new THREE.Vector3(c.x + 0.5, y, -(c.y + 0.5));

export function roundedBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
}

/** Free every geometry and material below `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mat of mats) mat.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (o instanceof THREE.Light && 'shadow' in o) (o as THREE.DirectionalLight).shadow?.dispose();
  });
}
