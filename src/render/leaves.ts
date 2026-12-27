import * as THREE from 'three';
import { type Cell, DELTA, type Dir, moved } from '../core/grid';
import type { Maze } from '../core/maze';
import { Rng } from '../core/rng';

const PER_TILE = 3.4;
const COLORS = ['#ffd45e', '#ffe9a8', '#f5a534', '#a3342b'];

interface Leaf {
  from: THREE.Vector3;
  to: THREE.Vector3;
  /** Seconds after the gust begins to stir. */
  start: number;
  flight: number;
  spin: number;
  caught: boolean;
}

/** Leaves carried by a gust. They fly along the rows until a hidden wall stops them, and lie there for a while. */
export class Leaves {
  readonly root = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private leaves: Leaf[] = [];
  private time = 0;
  private lying = 0;

  constructor(private maze: Maze) {
    const n = Math.ceil(maze.width * maze.height * PER_TILE);
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.14).quadraticCurveTo(0.115, -0.02, 0, 0.14).quadraticCurveTo(-0.115, -0.02, 0, -0.14);
    this.mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 4), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), n);
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]!));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    // Over the glass, or the pile on its far side would not show.
    this.mesh.renderOrder = 7;
    this.mesh.count = 0;
    this.root.add(this.mesh);
  }

  /** A new gust. `stay` is how long the leaves lie against the walls. */
  blow(dir: Dir, count: number, stir: number, stay: number): void {
    const { maze } = this;
    const rng = new Rng(count * 991 + maze.width);
    const d = DELTA[dir];
    this.time = 0;
    this.lying = stay;
    this.leaves = Array.from({ length: this.mesh.instanceMatrix.count }, () => {
      let c: Cell;
      let end: Cell;
      // Mostly where a wall will stop them, since that is what they are for.
      let tries = 5;
      do {
        c = end = { x: rng.int(maze.width), y: rng.int(maze.height) };
        while (!maze.blocked(end, dir)) end = moved(end, dir);
      } while (maze.isEdge(end, dir) && --tries);
      const start = new THREE.Vector3(c.x + rng.range(0.1, 0.9), rng.range(0.06, 0.5), -(c.y + rng.range(0.1, 0.9)));
      const caught = !maze.isEdge(end, dir);
      const to = start.clone();
      // Against the glass, or away over the border.
      const reach = caught ? 0.43 : 4;
      if (d.x) to.x = end.x + 0.5 + d.x * reach;
      else to.z = -(end.y + 0.5 + d.y * reach);
      to.y = caught ? 0.03 + rng.next() ** 2 * 0.55 : rng.range(0.5, 1.4);
      return { from: start, to, start: rng.range(0.05, 0.6), flight: Math.max(0.35, stir - 0.5 + start.distanceTo(to) / 7), spin: rng.range(-7, 7), caught };
    });
    this.mesh.count = this.leaves.length;
  }

  clear(): void {
    this.leaves = [];
    this.mesh.count = 0;
  }

  update(dt: number): void {
    if (!this.leaves.length) return;
    this.time += dt;
    const o = new THREE.Object3D();
    let alive = false;
    this.leaves.forEach((l, i) => {
      const t = this.time - l.start;
      const k = Math.min(1, Math.max(0, t / l.flight));
      const e = k * k * (1.6 - 0.6 * k);
      o.position.lerpVectors(l.from, l.to, e);
      o.position.y += Math.sin(k * Math.PI) * 0.18;
      const landed = Math.max(0, t - l.flight);
      // Slides down the glass once the wind lets go.
      if (l.caught) o.position.y = Math.max(0.03, o.position.y - Math.max(0, landed - 1.2) * 0.35);
      const size = Math.min(1, Math.max(0, t * 5)) * (l.caught ? Math.min(1, Math.max(0, (this.lying - landed) * 1.5)) : 1 - THREE.MathUtils.smoothstep(k, 0.75, 1));
      o.scale.setScalar(size);
      const a = l.spin * Math.min(t, l.flight);
      o.rotation.set(a, a * 0.7 + i, a * 0.4);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      if (size > 0 || k < 1) alive = true;
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!alive) this.clear();
  }
}
