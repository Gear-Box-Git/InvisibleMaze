import * as THREE from 'three';
import { WORLD } from '../content/world';
import type { Chapter } from '../core/spec';
import { type Emblem, emblem } from './emblems';
import { type Box, MAP_SEA, SeaMap } from './seaMap';
import type { Stage } from './stage';
import { THEMES } from './themes';

export interface WorldState {
  open(c: Chapter): boolean;
  /** Where the walker stands. */
  here: Chapter;
}

/** Depth to keep clear in front of an island for its label. */
const LABEL = 1.7;

/** Every place as one island in the sea. The ways between them are the ways they open. */
export class WorldMap extends SeaMap {
  private marks: Emblem[] = [];

  constructor(stage: Stage, private chapters: readonly Chapter[], private state: WorldState) {
    super(stage, THEMES.day);
    this.rebuild();
    stage.playIntro();
  }

  box(index: number): Box {
    const c = this.spots[index]!;
    return this.boxAround([[-1.2, 0, 0.9], [1.2, 0, 0.9], [-1, 1.5, -0.4], [1, 1.5, -0.4], [0, MAP_SEA, 1.3]].map(([x, y, z]) => new THREE.Vector3(c.x + x!, y!, c.z + z!)));
  }

  override update(dt: number): void {
    super.update(dt);
    for (const m of this.marks) m.update(this.time);
  }

  protected build(): void {
    const { chapters, state } = this;
    this.spots = chapters.map((c) => {
      const [x, z] = WORLD[c.id]![this.tall ? 'tall' : 'wide'];
      return new THREE.Vector3(x, 0, z);
    });
    const xs = this.spots.map((s) => s.x);
    const zs = this.spots.map((s) => s.z);
    const [left, right, back, front] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    this.stage.extraFrame = this.spots.flatMap((s) => [
      new THREE.Vector3(s.x - 1.3, 0, s.z),
      new THREE.Vector3(s.x + 1.3, 0, s.z),
      new THREE.Vector3(s.x, 1.9, s.z - 0.4),
      new THREE.Vector3(s.x, 0, s.z + LABEL),
    ]);
    // On tall screens the heading lies over the far end.
    if (this.tall) this.stage.extraFrame.push(new THREE.Vector3(right, 0, back - 6));
    this.stage.frameGarden(0, 0);
    this.addSea(new THREE.Vector3((left + right) / 2, 0, (back + front) / 2), Math.max(right - left, front - back) / 2 + 5);

    this.marks = chapters.map((c, i) => {
      const m = emblem(c.id, THEMES[c.theme], !state.open(c));
      m.root.position.set(this.spots[i]!.x, MAP_SEA, this.spots[i]!.z);
      this.root.add(m.root);
      return m;
    });

    const at = (id: string) => this.spots[chapters.findIndex((c) => c.id === id)]!;
    const ends = chapters.filter((c) => !c.last && !chapters.some((o) => o.after?.includes(c.id)));
    const ways = chapters.flatMap((c, i) => {
      const from = c.last ? ends.map((e) => e.id) : (c.after ?? []);
      return from.map((id) => ({ line: [at(id), this.spots[i]!] as const, open: state.open(c) && state.open(chapters.find((o) => o.id === id)!) }));
    });
    this.addStones(ways.filter((w) => w.open).map((w) => w.line));
    // Stones that lead nowhere yet are still under water.
    this.addStones(ways.filter((w) => !w.open).map((w) => w.line), '#5fb5a4');

    const lines = ways.map((w) => w.line);
    this.addRocks('world', 22, { left: left - 6, right: right + 6, back: back - 8, front: front + 4 }, (p) =>
      !this.spots.some((s) => Math.abs(p.x - s.x) < 2.4 && p.z - s.z > -2.2 && p.z - s.z < 4) && !this.near(p, lines, 1.1));

    const here = this.spots[chapters.indexOf(state.here)]!;
    this.addWalker(new THREE.Vector3(here.x - 0.78, MAP_SEA + 0.6, here.z + 0.72), true, 0.8);
  }
}
