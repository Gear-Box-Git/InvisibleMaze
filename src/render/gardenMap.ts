import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { Chapter, GardenSpec } from '../core/spec';
import { Door } from './door';
import { emblem } from './emblems';
import { roundedBox } from './geometry';
import { type Box, MAP_SEA, SCALE, SeaMap } from './seaMap';
import type { Stage } from './stage';
import { THEMES } from './themes';

export interface MapState {
  open(g: GardenSpec): boolean;
  finished(g: GardenSpec): boolean;
  /** Where the walker stands, if it is in this chapter. */
  here: GardenSpec;
}

/**
 * Where gardens sit: left to right on wide screens, front to back on tall ones. x right, z towards the viewer.
 * The camera looks from the left, so on tall screens the path leans right to run straight up the picture.
 * Each place uses one of the wide paths, so that its map can be told from the others at a glance.
 */
const LAYOUT = {
  wide: [
    [[0, 0], [3.2, -3.6], [6.3, -0.4], [10.1, -4.4], [13.3, -0.8]],
    [[0, -3.4], [3.4, 0], [6.9, -4], [10, -0.3], [13.4, -3.8]],
    [[0, 0], [3.6, -1.8], [6.4, -5.2], [10, -3.6], [13, -0.2]],
    [[0, -4.4], [2.8, -0.8], [6.6, 0], [9.8, -3.2], [13.4, -4.8]],
  ],
  tall: [[-1.3, 0], [2.7, -3], [1.1, -6.6], [5.2, -9.8], [3.6, -13.4]],
} as const;
/** Depth to keep clear in front of a garden for its label, and in front of the first ones for the chapter buttons. */
const LABEL = { wide: 1.5, tall: 1.4 };

/** One chapter as small gardens in the sea, joined by stepping stones. Closed gardens have no tiles and no door yet. */
export class GardenMap extends SeaMap {
  private doors: Door[] = [];
  private mark: ReturnType<typeof emblem> | null = null;

  constructor(stage: Stage, readonly chapter: Chapter, private state: MapState, private path = 0) {
    super(stage, THEMES[chapter.theme]);
    this.rebuild();
    stage.playIntro();
  }

  box(index: number): Box {
    const g = this.chapter.gardens[index]!;
    const c = this.spots[index]!;
    const w = (g.width * SCALE) / 2 + 0.25;
    const h = (g.height * SCALE) / 2 + 0.25;
    return this.boxAround(
      [[-w, -h, 0], [w, -h, 0], [-w, h, 0], [w, h, 0], [-w, h, MAP_SEA], [w, h, MAP_SEA], [w - 0.3, -h, 0.5]].map(([x, z, y]) => new THREE.Vector3(c.x + x!, y!, c.z + z!)),
    );
  }

  override update(dt: number): void {
    super.update(dt);
    for (const d of this.doors) d.update(dt);
    this.mark?.update(this.time);
  }

  protected build(): void {
    this.doors = [];
    const shape = this.tall ? 'tall' : 'wide';
    const spots = this.tall ? LAYOUT.tall : LAYOUT.wide[this.path % LAYOUT.wide.length]!;
    const gardens = this.chapter.gardens;
    // More or fewer than five gardens: spread them over the same path.
    const stretch = Math.max(1, (gardens.length - 1) / 4);
    this.spots = gardens.map((_, i) => {
      const t = gardens.length > 1 ? (i / (gardens.length - 1)) * (spots.length - 1) : 0;
      const a = spots[Math.floor(t)]!;
      const b = spots[Math.min(spots.length - 1, Math.floor(t) + 1)]!;
      const zig = spots[i < spots.length ? i : i - 2]!;
      const k = t % 1;
      const x = a[0] + (b[0] - a[0]) * k;
      const z = a[1] + (b[1] - a[1]) * k;
      return this.tall ? new THREE.Vector3(zig[0], 0, z * stretch) : new THREE.Vector3(x * stretch, 0, zig[1]);
    });

    const w = Math.max(...this.spots.map((s) => s.x));
    const h = -Math.min(...this.spots.map((s) => s.z));
    this.stage.extraFrame = this.spots.flatMap((s, i) => {
      const x = (gardens[i]!.width * SCALE) / 2 + 0.3;
      const z = (gardens[i]!.height * SCALE) / 2 + 0.3;
      return [
        new THREE.Vector3(s.x - x, 0, s.z - z),
        new THREE.Vector3(s.x + x, 0.7, s.z - z),
        new THREE.Vector3(s.x - x, 0, s.z + z + LABEL[shape]),
        new THREE.Vector3(s.x + x, 0, s.z + z + LABEL[shape]),
      ];
    });
    // On tall screens the heading lies over the far end.
    if (this.tall) this.stage.extraFrame.push(this.spots.at(-1)!.clone().add(new THREE.Vector3(1, 0, -5)));
    this.stage.frameGarden(0, 0);

    this.addSea(new THREE.Vector3(w / 2, 0, -h / 2), Math.max(w, h) / 2 + 5);

    gardens.forEach((g, i) => this.addGarden(g, this.spots[i]!));
    // From garden to garden, and in from the last place and out to the next.
    const along = this.tall ? new THREE.Vector3(1.2, 0, -5) : new THREE.Vector3(5, 0, -1.2);
    const pts = [this.spots[0]!.clone().sub(along), ...this.spots, this.spots.at(-1)!.clone().add(along)];
    this.addStones(pts.slice(1).map((p, i) => [pts[i]!, p] as const));
    this.addMark();
    const paths = this.spots.slice(1).map((p, i) => [this.spots[i]!, p] as const);
    const mark = this.mark?.root.position;
    this.addRocks(`map-${this.chapter.id}`, 26, { left: -6, right: w + 7, back: -h - 9, front: 3.5 }, (p) =>
      // A garden needs room around it, and more in front, where its label hangs and trees would rise over it.
      !this.spots.some((s) => Math.abs(p.x - s.x) < 2.5 && p.z - s.z > -2.2 && p.z - s.z < 3.6) &&
      !(mark && Math.abs(p.x - mark.x) < 2 && p.z - mark.z > -1.5 && p.z - mark.z < 3.5) &&
      !this.near(p, paths, 1.4));

    const here = gardens.findIndex((g) => g.id === this.state.here.id);
    if (here >= 0) {
      const g = gardens[here]!;
      this.addWalker(new THREE.Vector3(this.spots[here]!.x, 0, this.spots[here]!.z + (g.height % 2 ? 0 : SCALE / 2)), g.lights > 0);
    }
  }

  /** The place's landmark from the world map, on a rock where there is room for it. */
  private addMark(): void {
    this.mark = null;
    const paths = this.spots.slice(1).map((p, i) => [this.spots[i]!, p] as const);
    const xs = this.spots.map((s) => s.x);
    const zs = this.spots.map((s) => s.z);
    if (this.tall) return;
    let best: { p: THREE.Vector3; room: number } | null = null;
    for (let x = Math.min(...xs) + 1.5; x <= Math.max(...xs) - 1; x += 0.5)
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) {
        const p = new THREE.Vector3(x, 0, z);
        // Labels hang in front of gardens, so there it counts as closer.
        const room = Math.min(...this.spots.map((s) => Math.hypot(p.x - s.x, (p.z - s.z) * (p.z > s.z ? 0.75 : 1.1))));
        if (!this.near(p, paths, 1.5) && (!best || room > best.room)) best = { p, room };
      }
    if (!best || best.room < 2.3) return;
    const mark = emblem(this.chapter.id, this.theme);
    mark.root.position.set(best.p.x, MAP_SEA, best.p.z);
    this.root.add(mark.root);
    this.mark = mark;
  }

  private addGarden(g: GardenSpec, at: THREE.Vector3): void {
    // On the far island every garden has the colours of the place it reminds of.
    const theme = THEMES[g.theme];
    const open = this.state.open(g);
    const group = new THREE.Group();
    group.scale.setScalar(SCALE);
    group.position.set(at.x - (g.width * SCALE) / 2, 0, at.z + (g.height * SCALE) / 2);
    this.root.add(group);
    const { width: w, height: h } = g;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    };
    const stone = new THREE.MeshLambertMaterial({ color: theme.stone });
    const b = 0.42;
    add(roundedBox(w + b * 2, 0.9, b, 0.08), stone, w / 2, -0.2, b / 2);
    add(roundedBox(w + b * 2, 0.9, b, 0.08), stone, w / 2, -0.2, -h - b / 2);
    add(roundedBox(b, 0.9, h, 0.08), stone, -b / 2, -0.2, -h / 2);
    add(roundedBox(b, 0.9, h, 0.08), stone, w + b / 2, -0.2, -h / 2);
    add(roundedBox(w + 1.7, 1.2, h + 1.7, 0.1), stone, w / 2, -0.95, -h / 2);
    const floor = new THREE.MeshLambertMaterial({ color: open ? theme.grout : theme.rock });
    add(new THREE.BoxGeometry(w, 0.1, h), floor, w / 2, open ? -0.09 : -0.2, -h / 2);
    if (!open) return;

    const rng = new Rng(w * 31 + h);
    const tiles = new THREE.InstancedMesh(roundedBox(0.95, 0.2, 0.95, 0.05), new THREE.MeshLambertMaterial(), w * h);
    const base = new THREE.Color(theme.tile);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < w * h; i++) {
      tiles.setMatrixAt(i, m4.makeTranslation((i % w) + 0.5, -0.1, -(Math.floor(i / w) + 0.5)));
      tiles.setColorAt(i, base.clone().multiplyScalar(1 + rng.range(-1, 1) * theme.tileVariation));
    }
    tiles.receiveShadow = true;
    group.add(tiles);
    // Taller than in the garden, to read at this size. Its lamp is left out: five of them would cost too much.
    const door = new Door(w, h, theme);
    door.root.scale.setScalar(1.35);
    door.root.position.x = w - 0.7;
    for (const lamp of door.root.children.filter((o) => o instanceof THREE.PointLight)) door.root.remove(lamp);
    group.add(door.root);
    this.doors.push(door);
  }
}
