import * as THREE from 'three';
import type { Cell } from '../core/grid';
import { Rng } from '../core/rng';
import { haloTexture } from './door';
import { cellCentre, roundedBox } from './geometry';
import type { Theme } from './themes';

/** Tiles that do something. Each class draws one kind and is told by its feature what happens. */

const glow = (color: string, opacity: number) =>
  new THREE.MeshBasicMaterial({ map: haloTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity });

const flat = (geo: THREE.BufferGeometry): THREE.BufferGeometry => geo.rotateX(-Math.PI / 2);

/** Pale, shiny tiles with a few skate marks. */
export function iceTiles(cells: readonly Cell[]): THREE.Group {
  const root = new THREE.Group();
  const rng = new Rng(cells.length * 17 + 3);
  const tiles = new THREE.InstancedMesh(
    roundedBox(0.985, 0.2, 0.985, 0.03),
    new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.05, emissive: '#9fd8e6', emissiveIntensity: 0.12 }),
    cells.length,
  );
  const marks: number[] = [];
  cells.forEach((c, i) => {
    const p = cellCentre(c, -0.1);
    tiles.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p));
    tiles.setColorAt(i, new THREE.Color('#bfe9f2').multiplyScalar(rng.range(0.94, 1.04)));
    for (let k = 0; k < 3; k++) {
      const a = rng.range(-0.9, -0.3);
      const l = rng.range(0.1, 0.26);
      const x = p.x + rng.range(-0.25, 0.25);
      const z = p.z + rng.range(-0.25, 0.25);
      const [dx, dz] = [Math.cos(a) * l, Math.sin(a) * l];
      const [nx, nz] = [-Math.sin(a) * 0.011, Math.cos(a) * 0.011];
      for (const [px, pz] of [[-dx - nx, -dz - nz], [-dx + nx, -dz + nz], [dx + nx, dz + nz], [-dx - nx, -dz - nz], [dx + nx, dz + nz], [dx - nx, dz - nz]] as const) marks.push(x + px, 0.004, z + pz);
    }
  });
  tiles.receiveShadow = true;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(marks, 3));
  root.add(tiles, new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })));
  return root;
}

export const POOL_COLORS = ['#7ff0ff', '#ffb8f0', '#ffe27a'] as const;

/** Moon pools: a bright round pool in a stone ring. Twins share a colour and a number of pearls. */
export class PoolTiles {
  readonly root = new THREE.Group();
  private pearls: THREE.Group[] = [];
  private pools: { cell: Cell; light: THREE.MeshBasicMaterial; flare: number }[] = [];
  private time = 0;

  constructor(pairs: readonly (readonly [Cell, Cell])[], theme: Theme) {
    pairs.forEach((pair, i) => {
      const color = POOL_COLORS[i % POOL_COLORS.length]!;
      for (const cell of pair) {
        const g = new THREE.Group();
        g.position.copy(cellCentre(cell));
        const rim = new THREE.Mesh(flat(new THREE.TorusGeometry(0.38, 0.055, 10, 36)), new THREE.MeshLambertMaterial({ color: theme.doorFrame }));
        rim.scale.y = 0.6;
        rim.receiveShadow = true;
        const water = new THREE.Mesh(flat(new THREE.CircleGeometry(0.37, 36)), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.62) }));
        water.position.y = 0.008;
        const light = glow(color, 0.6);
        const shine = new THREE.Mesh(flat(new THREE.PlaneGeometry(1.9, 1.9)), light);
        shine.position.y = 0.03;
        shine.renderOrder = 1;
        const pearls = new THREE.Group();
        for (let k = 0; k <= i; k++) {
          const a = (k / (i + 1)) * Math.PI * 2;
          const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
          pearl.position.set(Math.cos(a) * 0.2, 0.03, Math.sin(a) * 0.2);
          pearls.add(pearl);
        }
        this.pearls.push(pearls);
        this.pools.push({ cell, light, flare: 0 });
        g.add(rim, water, shine, pearls);
        this.root.add(g);
      }
    });
  }

  flare(c: Cell): void {
    for (const p of this.pools) if (p.cell.x === c.x && p.cell.y === c.y) p.flare = 1;
  }

  update(dt: number): void {
    this.time += dt;
    for (const p of this.pearls) p.rotation.y = this.time * 0.9;
    for (const p of this.pools) {
      p.flare = Math.max(0, p.flare - dt * 1.4);
      p.light.opacity = 0.45 + 0.1 * Math.sin(this.time * 2) + p.flare * 0.55;
    }
  }
}

export const GATE_COLORS = [
  { face: '#ffa04d', top: '#ffe0b0' },
  { face: '#4fc4f2', top: '#d3f3ff' },
] as const;

/** Turning stones: a round stone whose arrow points to the colour of the gates that are shut. */
export class StoneTiles {
  readonly root = new THREE.Group();
  private tops: THREE.Group[] = [];
  private press: number[] = [];
  private angle = 0;
  private target = 0;

  constructor(readonly cells: readonly Cell[], theme: Theme) {
    for (const c of cells) {
      const g = new THREE.Group();
      g.position.copy(cellCentre(c));
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.46, 0.08, 32), new THREE.MeshLambertMaterial({ color: theme.stone }));
      base.position.y = 0.01;
      base.receiveShadow = true;
      const top = new THREE.Group();
      top.position.y = 0.056;
      GATE_COLORS.forEach(({ face }, i) => {
        // Two half moons: the one in front is shut now.
        const half = new THREE.Mesh(flat(new THREE.CircleGeometry(0.34, 24, i ? 0 : Math.PI, Math.PI)), new THREE.MeshLambertMaterial({ color: face, emissive: face, emissiveIntensity: 0.25 }));
        half.position.z = i ? -0.015 : 0.015;
        half.receiveShadow = true;
        top.add(half);
      });
      const arrow = new THREE.Mesh(flat(new THREE.CircleGeometry(0.13, 3, -Math.PI / 2)), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      arrow.position.set(0, 0.006, 0.17);
      top.add(arrow);
      this.tops.push(top);
      this.press.push(0);
      g.add(base, top);
      this.root.add(g);
    }
  }

  turn(phase: 0 | 1, at?: Cell): void {
    this.target = phase * Math.PI;
    this.cells.forEach((c, i) => at && c.x === at.x && c.y === at.y && (this.press[i] = 1));
  }

  update(dt: number): void {
    this.angle += (this.target - this.angle) * (1 - Math.exp(-dt * 9));
    this.tops.forEach((t, i) => {
      this.press[i] = Math.max(0, this.press[i]! - dt * 2.5);
      t.rotation.y = this.angle;
      t.position.y = 0.056 - this.press[i]! * 0.025;
    });
  }
}

/** Lily pads on open water. A pad that was left dips, ripples and goes under. */
export class PadTiles {
  readonly root = new THREE.Group();
  private pads = new Map<string, { group: THREE.Group; ripple: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; down: number; sunk: boolean; phase: number }>();
  private time = 0;

  constructor(cells: readonly Cell[], theme: Theme) {
    const water = new THREE.InstancedMesh(flat(new THREE.PlaneGeometry(1, 1)), new THREE.MeshLambertMaterial({ color: new THREE.Color(theme.sea).offsetHSL(0, 0, 0.03) }), cells.length);
    water.receiveShadow = true;
    this.root.add(water);
    const rng = new Rng(cells.length * 7 + 1);
    const shape = new THREE.Shape();
    shape.moveTo(0.04, 0).absarc(0, 0, 0.44, 0.24, Math.PI * 2 - 0.24, false).closePath();
    const leaf = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 26 });
    flat(leaf);
    cells.forEach((c, i) => {
      const p = cellCentre(c, -0.03);
      water.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p));
      const group = new THREE.Group();
      group.position.set(p.x, -0.025, p.z);
      group.rotation.y = rng.range(0, 6);
      const mesh = new THREE.Mesh(leaf, new THREE.MeshLambertMaterial({ color: new THREE.Color('#5fb84a').offsetHSL(rng.range(-0.02, 0.02), 0, rng.range(-0.04, 0.03)) }));
      mesh.receiveShadow = true;
      group.add(mesh);
      if (rng.next() < 0.3) group.add(flower(rng));
      const ripple = new THREE.Mesh(flat(new THREE.RingGeometry(0.4, 0.44, 36)), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
      ripple.position.set(p.x, -0.015, p.z);
      this.root.add(group, ripple);
      this.pads.set(`${c.x},${c.y}`, { group, ripple, down: 0, sunk: false, phase: rng.range(0, 6) });
    });
  }

  sink(c: Cell): void {
    const p = this.pads.get(`${c.x},${c.y}`);
    if (p) p.sunk = true;
  }

  reset(): void {
    for (const p of this.pads.values()) p.sunk = false;
  }

  update(dt: number, walker: Cell): void {
    this.time += dt;
    for (const [key, p] of this.pads) {
      p.down = p.sunk ? Math.min(1, p.down + dt / 0.8) : Math.max(0, p.down - dt / 0.6);
      const [x, y] = key.split(',').map(Number) as [number, number];
      const weight = Math.max(0, 1 - Math.hypot(walker.x - x - 0.5, walker.y - y - 0.5) * 1.6);
      p.group.position.y = -0.025 + Math.sin(this.time * 1.6 + p.phase) * 0.006 - weight * 0.02 - p.down * p.down * 0.45;
      p.group.rotation.z = p.down * 0.25;
      p.group.visible = p.down < 0.98;
      const k = p.sunk ? p.down : 0;
      p.ripple.material.opacity = k > 0 && k < 1 ? 0.6 * (1 - k) : 0;
      p.ripple.scale.setScalar(0.6 + k * 0.55);
    }
  }
}

/** At the edge of its pad, clear of the walker's boots. */
function flower(rng: Rng): THREE.Group {
  const g = new THREE.Group();
  const petal = new THREE.SphereGeometry(0.06, 8, 6);
  petal.scale(0.6, 0.45, 1.3);
  const pink = new THREE.MeshLambertMaterial({ color: rng.next() < 0.5 ? '#ffd3dc' : '#fff3ee' });
  for (let k = 0; k < 6; k++) {
    const m = new THREE.Mesh(petal, pink);
    const a = (k / 6) * Math.PI * 2;
    m.position.set(Math.sin(a) * 0.06, 0.03, Math.cos(a) * 0.06);
    m.rotation.set(-0.5, a, 0, 'YXZ');
    g.add(m);
  }
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffc928' }));
  heart.position.y = 0.05;
  g.add(heart);
  g.position.set(-0.3, 0.05, 0);
  return g;
}

/** Bells hanging in slim arches that you walk through. */
export class BellArches {
  readonly root = new THREE.Group();
  private bells: { cell: Cell; swing: THREE.Group; metal: THREE.MeshStandardMaterial; halo: THREE.SpriteMaterial; age: number; rung: boolean }[] = [];

  constructor(cells: readonly Cell[], theme: Theme) {
    for (const cell of cells) {
      const { group, swing, metal, halo } = bellArch(theme.doorFrame);
      group.position.copy(cellCentre(cell));
      this.root.add(group);
      this.bells.push({ cell, swing, metal, halo, age: 9, rung: false });
    }
  }

  ring(c: Cell): void {
    for (const b of this.bells) if (b.cell.x === c.x && b.cell.y === c.y) Object.assign(b, { age: 0, rung: true });
  }

  reset(): void {
    for (const b of this.bells) b.rung = false;
  }

  update(dt: number): void {
    for (const b of this.bells) {
      b.age += dt;
      b.swing.rotation.x = Math.sin(b.age * 11) * 0.7 * Math.exp(-b.age * 1.5);
      const k = b.rung ? 1 : 0;
      b.metal.emissiveIntensity += (k * 0.55 - b.metal.emissiveIntensity) * Math.min(1, dt * 6);
      b.halo.opacity += (k * 0.45 + Math.max(0, 1 - b.age) * 0.5 - b.halo.opacity) * Math.min(1, dt * 8);
    }
  }
}

/** One bell in its arch, standing on the floor and as wide as a tile. */
export function bellArch(frame: string): { group: THREE.Group; swing: THREE.Group; metal: THREE.MeshStandardMaterial; halo: THREE.SpriteMaterial } {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: frame });
  const curve = new THREE.CatmullRomCurve3([[-0.42, 0], [-0.42, 1.1], [-0.27, 1.48], [0, 1.6], [0.27, 1.48], [0.42, 1.1], [0.42, 0]].map(([x, y]) => new THREE.Vector3(x!, y!, 0)), false, 'centripetal');
  const arch = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.042, 8), wood);
  arch.castShadow = true;
  const swing = new THREE.Group();
  swing.position.y = 1.56;
  const metal = new THREE.MeshStandardMaterial({ color: '#e0a32e', roughness: 0.35, metalness: 0.25, emissive: '#ffb52e', emissiveIntensity: 0, side: THREE.DoubleSide });
  const bell = new THREE.Mesh(new THREE.LatheGeometry([[0.001, -0.06], [0.06, -0.07], [0.095, -0.13], [0.11, -0.24], [0.165, -0.31]].map(([r, y]) => new THREE.Vector2(r, y)), 24), metal);
  bell.castShadow = true;
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshLambertMaterial({ color: '#7a3d18' }));
  clapper.position.y = -0.33;
  swing.add(bell, clapper);
  const halo = new THREE.SpriteMaterial({ map: haloTexture(), color: '#ffd070', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const shine = new THREE.Sprite(halo);
  shine.position.y = 1.36;
  shine.scale.setScalar(1.3);
  const plate = new THREE.Mesh(flat(new THREE.RingGeometry(0.3, 0.36, 32)), new THREE.MeshLambertMaterial({ color: '#ffc928', transparent: true, opacity: 0.85 }));
  plate.position.y = 0.006;
  group.add(arch, swing, shine, plate);
  return { group, swing, metal, halo };
}
