import * as THREE from 'three';
import type { WallRun } from '../core/maze';
import { RAMP, type Showers } from '../core/rules/rain';
import { Rng } from '../core/rng';
import { disposeTree } from './geometry';
import { WALL_HEIGHT } from './walls';

const SPLASHES_PER_TILE = 105;
/** Fainter splashes where the water meets the floor, so it is clear which edge a wall stands on. */
const FOOT_SPLASHES_PER_TILE = 26;
const DRIPS_PER_TILE = 16;
const STREAKS = 1700;
const FLOOR_RINGS_PER_TILE = 3.2;
const SEA_RINGS = 260;
const HOOD_SPLASHES = 26;
const SEA_LEVEL = -1;
/** Rain also falls this far around the garden. */
const AROUND = 11;

/**
 * Everything seen of the rain. Each drop repeats a short life of its own, and at each new birth the
 * shader asks whether it is raining at that spot. So the picture needs no work per drop per frame,
 * and it always agrees with the rules in core/rules/rain.ts.
 */
export class RainView {
  readonly root = new THREE.Group();
  private uniforms = {
    uTime: { value: 0 },
    /** Births stop here, when the garden is finished. */
    uStop: { value: 1e9 },
    uStart: { value: 0 },
    uSweep: { value: 1 },
    uStay: { value: 1 },
    uAxis: { value: new THREE.Vector3() },
    uDrift: { value: new THREE.Vector2() },
    uWalker: { value: new THREE.Vector2() },
    /** Height of the picture in pixels. */
    uPixels: { value: 720 },
    uRatio: { value: 1 },
  };
  private buffer = new THREE.Vector2();

  constructor(runs: readonly WallRun[], width: number, height: number) {
    const rng = new Rng(77);
    this.root.add(
      this.wetFloor(width, height),
      this.rings(rng, width, height),
      this.streaks(rng, runs, width, height),
      this.splashes(rng, runs),
    );
  }

  /** Copy the state of the rules. Call once per frame. */
  update(rain: Showers, walkerX: number, walkerZ: number, renderer: THREE.WebGLRenderer): void {
    const u = this.uniforms;
    const a = rain.axis;
    u.uTime.value = rain.time;
    u.uStart.value = rain.shower.start;
    u.uSweep.value = rain.options.sweep;
    u.uStay.value = rain.options.stay;
    u.uAxis.value.set(a.x, a.y, a.k);
    u.uDrift.value.set(Math.sign(a.x), -Math.sign(a.y)).multiplyScalar(0.1);
    u.uWalker.value.set(walkerX, walkerZ);
    u.uPixels.value = renderer.getDrawingBufferSize(this.buffer).y;
    u.uRatio.value = renderer.getPixelRatio();
  }

  /** No new drops from now on; those in the air still land. */
  stop(): void {
    this.uniforms.uStop.value = Math.min(this.uniforms.uStop.value, this.uniforms.uTime.value);
  }

  reset(): void {
    this.uniforms.uStop.value = 1e9;
  }

  dispose(): void {
    this.root.removeFromParent();
    disposeTree(this.root);
  }

  private material(vertexShader: string, fragmentShader: string): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: COMMON + vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  /** Tiles darken where rain has just fallen, and dry slowly. */
  private wetFloor(width: number, height: number): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(width, height, width * 2, height * 2);
    geo.rotateX(-Math.PI / 2);
    geo.translate(width / 2, 0.004, -height / 2);
    const mesh = new THREE.Mesh(geo, this.material(WET_VERT, WET_FRAG));
    mesh.renderOrder = 0;
    return mesh;
  }

  /** Beads of water hopping along the top of every wall, and on the walker's hood. */
  private splashes(rng: Rng, runs: readonly WallRun[]): THREE.Points {
    const at: number[] = [];
    const spread: number[] = [];
    const seed: number[] = [];
    for (const r of runs) {
      for (const [density, y, wide] of [[SPLASHES_PER_TILE, WALL_HEIGHT, 0.03], [FOOT_SPLASHES_PER_TILE, 0.02, 0.055]] as const) {
        const n = Math.round((r.to - r.from) * density);
        for (let i = 0; i < n; i++) {
          const k = r.from + ((i + rng.next()) / n) * (r.to - r.from);
          at.push(r.axis === 'x' ? k : r.at, y, r.axis === 'x' ? -r.at : -k);
          spread.push(wide, wide, 0);
          seed.push(rng.next(), rng.next());
        }
      }
    }
    for (let i = 0; i < HOOD_SPLASHES; i++) {
      at.push(0, 0.93, 0);
      spread.push(0.14, 0.14, 1);
      seed.push(rng.next(), rng.next());
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setAttribute('aSpread', new THREE.Float32BufferAttribute(spread, 3));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 2));
    const points = new THREE.Points(geo, this.material(SPLASH_VERT, SPLASH_FRAG));
    points.frustumCulled = false;
    points.renderOrder = 8;
    return points;
  }

  /** Falling drops all around, and water running down the glass. */
  private streaks(rng: Rng, runs: readonly WallRun[], width: number, height: number): THREE.Mesh {
    const at: number[] = [];
    const spread: number[] = [];
    const shape: number[] = [];
    const seed: number[] = [];
    for (let i = 0; i < STREAKS; i++) {
      at.push(width / 2, 7, -height / 2);
      spread.push(width / 2 + AROUND, height / 2 + AROUND);
      // speed, length, opacity
      shape.push(rng.range(10, 13), rng.range(0.22, 0.42), rng.range(0.4, 0.8));
      seed.push(rng.next(), rng.next());
    }
    for (const r of runs) {
      const n = Math.round((r.to - r.from) * DRIPS_PER_TILE);
      for (let i = 0; i < n; i++) {
        const k = r.from + ((i + rng.next()) / n) * (r.to - r.from);
        const x = r.axis === 'x';
        at.push(x ? k : r.at, WALL_HEIGHT, x ? -r.at : -k);
        spread.push(x ? 0.05 : 0.035, x ? 0.035 : 0.05);
        shape.push(rng.range(1.2, 2.2), rng.range(0.05, 0.11), rng.range(0.45, 0.9));
        seed.push(rng.next(), rng.next());
      }
    }
    const geo = quads(seed.length / 2);
    geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    geo.setAttribute('aSpread', new THREE.InstancedBufferAttribute(new Float32Array(spread), 2));
    geo.setAttribute('aShape', new THREE.InstancedBufferAttribute(new Float32Array(shape), 3));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 2));
    const mesh = new THREE.Mesh(geo, this.material(STREAK_VERT, STREAK_FRAG));
    mesh.frustumCulled = false;
    mesh.renderOrder = 7;
    return mesh;
  }

  /** Rings on the tiles and on the sea. */
  private rings(rng: Rng, width: number, height: number): THREE.Mesh {
    const at: number[] = [];
    const spread: number[] = [];
    const seed: number[] = [];
    const add = (n: number, y: number, sx: number, sz: number, size: number) => {
      for (let i = 0; i < n; i++) {
        at.push(width / 2, y, -height / 2);
        spread.push(sx, sz, size * rng.range(0.6, 1.2));
        seed.push(rng.next(), rng.next());
      }
    };
    add(Math.round(width * height * FLOOR_RINGS_PER_TILE), 0.014, width / 2 - 0.12, height / 2 - 0.12, 0.15);
    add(SEA_RINGS, SEA_LEVEL + 0.015, width / 2 + AROUND, height / 2 + AROUND, 0.2);
    const geo = quads(seed.length / 2);
    geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    geo.setAttribute('aSpread', new THREE.InstancedBufferAttribute(new Float32Array(spread), 3));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 2));
    const mesh = new THREE.Mesh(geo, this.material(RING_VERT, RING_FRAG));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }
}

/** `n` copies of a square with corners at -1 and 1. */
function quads(n: number): THREE.InstancedBufferGeometry {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.instanceCount = n;
  return geo;
}

const COMMON = /* glsl */ `
uniform float uTime;
uniform float uStop;
uniform float uStart;
uniform float uSweep;
uniform float uStay;
uniform vec3 uAxis;
uniform vec2 uDrift;
uniform vec2 uWalker;
uniform float uPixels;
uniform float uRatio;

vec3 hash3(vec2 seed, float n) {
  vec3 p = fract(vec3(seed.x * 91.7 + n * 0.1031, seed.y * 57.3 + n * 0.1030, seed.x * 33.1 + n * 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float spotAge(vec2 xz, float t) {
  return t - uStart - (xz.x * uAxis.x - xz.y * uAxis.y + uAxis.z) * uSweep;
}
// The same as Showers.level.
float rainAt(vec2 xz, float t) {
  float age = spotAge(xz, t);
  return smoothstep(0.0, ${RAMP.toFixed(2)}, age) * smoothstep(0.0, ${RAMP.toFixed(2)}, uStay - age) * step(t, uStop);
}
// Pixels covered by one world unit at this clip-space w.
float pixelsPerUnit(float w) {
  return projectionMatrix[1][1] * uPixels * 0.5 / w;
}
const vec4 NOWHERE = vec4(2.0, 2.0, 2.0, 1.0);
`;

const WET_VERT = /* glsl */ `
varying float vWet;
void main() {
  float age = spotAge(position.xz, uTime);
  float dry = max(0.0, age - uStay);
  vWet = smoothstep(0.0, 1.2, age) * exp(-dry * 0.35);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const WET_FRAG = /* glsl */ `
varying float vWet;
void main() {
  gl_FragColor = vec4(0.32, 0.03, 0.09, vWet * 0.2);
}
`;

const SPLASH_VERT = /* glsl */ `
attribute vec3 aSpread;
attribute vec2 aSeed;
varying float vAlpha;
void main() {
  float life = 0.26 + aSeed.x * 0.3;
  float turn = uTime / life + aSeed.y * 7.0;
  float n = floor(turn);
  float k = fract(turn);
  vec3 r = hash3(aSeed, n);
  vec3 q = hash3(aSeed.yx, n + 19.0);
  vec3 p = position;
  p.xz += uWalker * aSpread.z + (r.xy - 0.5) * 2.0 * aSpread.xy;
  gl_Position = NOWHERE;
  gl_PointSize = 1.0;
  vAlpha = 0.0;
  if (rainAt(p.xz, uTime - k * life) * 0.92 <= r.z) return;
  // A few beads jump; most only shiver on the edge.
  float hop = 0.015 + 0.13 * q.z * q.z * q.z;
  p.xz += (q.xy - 0.5) * hop * 1.1 * k;
  p.y += hop * 4.0 * k * (1.0 - k);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = max(1.7 * uRatio, (0.022 + 0.022 * q.x) * (position.y < 0.1 ? 0.75 : 1.0) * pixelsPerUnit(gl_Position.w));
  vAlpha = 1.0 - smoothstep(0.7, 1.0, k);
}
`;

const SPLASH_FRAG = /* glsl */ `
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = vAlpha * (1.0 - smoothstep(0.75, 1.0, d));
  if (a < 0.02) discard;
  gl_FragColor = vec4(1.0, 1.0, 1.0, a);
}
`;

const STREAK_VERT = /* glsl */ `
attribute vec3 aAt;
attribute vec2 aSpread;
attribute vec3 aShape;
attribute vec2 aSeed;
varying float vAlpha;
varying vec2 vQ;
void main() {
  float drop = aAt.y > 2.0 ? aAt.y - (${SEA_LEVEL.toFixed(1)}) : aAt.y;
  float life = drop / aShape.x;
  float turn = uTime / life + aSeed.y * 7.0;
  float n = floor(turn);
  float k = fract(turn);
  vec3 r = hash3(aSeed, n);
  vec3 p = vec3(aAt.x, 0.0, aAt.z);
  p.xz += (r.xy - 0.5) * 2.0 * aSpread;
  gl_Position = NOWHERE;
  vAlpha = 0.0;
  vQ = position.xy;
  if (rainAt(p.xz, uTime - k * life) <= r.z) return;
  float y = aAt.y - k * drop;
  vec2 lean = aAt.y > 2.0 ? uDrift : vec2(0.0);
  float yy = y + position.y * aShape.y * 0.5;
  vec4 v = viewMatrix * vec4(p.x - lean.x * yy, yy, p.z - lean.y * yy, 1.0);
  vec3 along = mat3(viewMatrix) * vec3(-lean.x, 1.0, -lean.y);
  vec3 side = normalize(cross(along, v.xyz));
  float px = pixelsPerUnit(-v.z);
  v.xyz += side * position.x * max(0.013, 0.8 * uRatio / px);
  gl_Position = projectionMatrix * v;
  vAlpha = aShape.z * smoothstep(0.0, 0.1, k);
}
`;

const STREAK_FRAG = /* glsl */ `
varying float vAlpha;
varying vec2 vQ;
void main() {
  // Pointed at both ends.
  float a = vAlpha * (1.0 - smoothstep(0.4, 1.0, abs(vQ.x) + vQ.y * vQ.y * 0.7));
  if (a < 0.02) discard;
  gl_FragColor = vec4(0.94, 1.0, 1.0, a);
}
`;

const RING_VERT = /* glsl */ `
attribute vec3 aAt;
attribute vec3 aSpread;
attribute vec2 aSeed;
varying float vAlpha;
varying vec2 vQ;
void main() {
  float life = 0.55 + aSeed.x * 0.5;
  float turn = uTime / life + aSeed.y * 7.0;
  float n = floor(turn);
  float k = fract(turn);
  vec3 r = hash3(aSeed, n);
  vec3 p = aAt;
  p.xz += (r.xy - 0.5) * 2.0 * aSpread.xy;
  gl_Position = NOWHERE;
  vAlpha = 0.0;
  vQ = position.xy;
  if (rainAt(p.xz, uTime - k * life) <= r.z) return;
  p.xz += position.xy * aSpread.z * (0.5 + 0.5 * sqrt(k));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vAlpha = (1.0 - k) * 0.95;
}
`;

const RING_FRAG = /* glsl */ `
varying float vAlpha;
varying vec2 vQ;
void main() {
  float d = length(vQ);
  float px = fwidth(d);
  float a = vAlpha * (1.0 - smoothstep(px * 0.35, px * 1.15, abs(d - (1.0 - px * 1.3))));
  if (a < 0.02) discard;
  gl_FragColor = vec4(1.0, 0.97, 0.94, a);
}
`;
