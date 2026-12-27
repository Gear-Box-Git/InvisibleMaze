import * as THREE from 'three';
import type { Dir } from '../core/grid';

const MAX = 1200;
const SIZE = 1.18;
const SPACING = 0.27;

/** Prints left behind the walker. They stay until washed away or cleared. */
export class Footprints {
  readonly mesh: THREE.InstancedMesh;
  private alpha: THREE.InstancedBufferAttribute;
  private next = 0;
  private side = 1;
  private gap = SPACING * 0.5;
  private last: { x: number; z: number } | null = null;

  constructor(color: string) {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.085).quadraticCurveTo(0.062, -0.02, 0, 0.085).quadraticCurveTo(-0.062, -0.02, 0, -0.085);
    const geo = new THREE.ShapeGeometry(shape, 8);
    geo.rotateX(-Math.PI / 2);
    geo.scale(SIZE, 1, SIZE);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
    geo.setAttribute('aAlpha', this.alpha);
    const mat = new THREE.MeshLambertMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aAlpha; varying float vAlpha;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = aAlpha;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vAlpha;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nif (vAlpha < 0.01) discard;\ndiffuseColor.a *= vAlpha;');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
    this.mesh.receiveShadow = true;
  }

  /** Call every frame with the walker's place on the floor. */
  follow(x: number, z: number, facing: Dir): void {
    if (this.last) {
      const d = Math.hypot(x - this.last.x, z - this.last.z);
      if (d < 1e-5) return;
      this.gap -= d;
      if (this.gap <= 0) {
        this.gap += SPACING;
        this.print(x, z, facing);
      }
    }
    this.last = { x, z };
  }

  /** The walker left the floor: the next print starts afresh wherever they come down. */
  lift(): void {
    this.last = null;
  }

  /** Fade every print by this much. For rain, which can say how hard it falls at each print, 0..1. */
  wash(amount: number, at?: (x: number, z: number) => number): void {
    const a = this.alpha.array as Float32Array;
    for (let i = 0; i < this.mesh.count; i++) {
      if (!a[i]) continue;
      const m = this.mesh.instanceMatrix.array;
      a[i] = Math.max(0, a[i]! - amount * (at ? at(m[i * 16 + 12]!, m[i * 16 + 14]!) : 1));
    }
    this.alpha.needsUpdate = true;
  }

  clear(): void {
    (this.alpha.array as Float32Array).fill(0);
    this.alpha.needsUpdate = true;
    this.mesh.count = this.next = 0;
    this.last = null;
    this.gap = SPACING * 0.5;
  }

  private print(x: number, z: number, facing: Dir): void {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.mesh.count = Math.max(this.mesh.count, i + 1);
    this.side = -this.side;
    const angle = { up: 0, right: -Math.PI / 2, down: Math.PI, left: Math.PI / 2 }[facing];
    const off = this.side * 0.095;
    const m = new THREE.Matrix4().makeRotationY(angle + this.side * -0.12);
    m.setPosition(x + Math.cos(angle) * off, 0.012, z - Math.sin(angle) * off);
    this.mesh.setMatrixAt(i, m);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alpha.setX(i, 0.92);
    this.alpha.needsUpdate = true;
  }
}
