import * as THREE from 'three';
import type { WallRun } from '../core/maze';
import { SUN, type Theme } from './themes';

export const WALL_HEIGHT = 0.74;
const THICK = 0.07;
const MAX_LIGHTS = 6;
const MAX_PINGS = 3;
/** Rings stay at full strength this long, then fade. */
const PING_HOLD = 0.5;
const PING_FADE = 0.35;

/** A round area in which the hidden walls can be seen. Change its fields freely; call remove() when done. */
export interface Reveal {
  x: number;
  z: number;
  /** World units. Walls fade out over the last 40 %. */
  radius: number;
  /** 0..1 */
  strength: number;
  remove(): void;
}

/**
 * The glass walls. They always exist; what shows is decided per pixel by:
 *   - `show` : the whole maze (opening flash, finish)
 *   - reveals: round areas (lantern, the lookout's lamp)
 *   - pings  : rings running along one stretch of wall (bumps)
 */
export class Walls {
  readonly root = new THREE.Group();
  /** Visibility of the whole maze, 0..1. Eased towards `showTarget`. */
  show = 0;
  showTarget = 0;
  private rise = 1;
  private reveals: Reveal[] = [];
  private pings: { at: THREE.Vector3; run: WallRun; age: number }[] = [];
  private uniforms = {
    uShow: { value: 0 },
    uRise: { value: 1 },
    uShadow: { value: 0 },
    uLights: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) },
    uPingAt: { value: Array.from({ length: MAX_PINGS }, () => new THREE.Vector4()) },
    // axis (0: runs along x, 1: along z), from, to, age
    uPingRun: { value: Array.from({ length: MAX_PINGS }, () => new THREE.Vector4(0, 0, 0, -1)) },
  };

  constructor(readonly runs: readonly WallRun[], width: number, height: number, theme: Theme) {
    this.uniforms.uShadow.value = theme.wallShadow;
    this.root.add(this.buildShadows(width, height), ...this.buildGlass(runs, theme.wallFace, theme.wallFaceAlpha, theme.wallTop));
  }

  /**
   * More glass, in its own colour, that shows and hides together with the walls. `rise` can be set
   * on its own: 1 for full height, near 0 for lying in the floor.
   */
  addGlass(runs: readonly WallRun[], face: string, top: string): { rise: number } {
    const own = { value: 1 };
    this.root.add(...this.buildGlass(runs, face, 0.72, top, own));
    return {
      get rise() { return own.value; },
      set rise(v) { own.value = v; },
    };
  }

  private buildGlass(runs: readonly WallRun[], face: string, faceAlpha: number, topColor: string, own = { value: 1 }): THREE.Object3D[] {
    const n = Math.max(1, runs.length);
    const sides = new THREE.BoxGeometry(1, 1, 1);
    sides.translate(0, 0.5, 0);
    // Box groups are +x, -x, +y, -y, +z, -z, six indices each. Split the top off, drop the bottom.
    const idx = [...sides.index!.array];
    const tops = sides.clone();
    tops.setIndex(idx.slice(12, 18));
    sides.setIndex([...idx.slice(0, 12), ...idx.slice(24, 36)]);
    sides.clearGroups();
    tops.clearGroups();

    const material = (color: string, alpha: number, top: boolean) =>
      new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, uOwn: own, uColor: { value: new THREE.Color(color) }, uAlpha: { value: alpha } },
        defines: top ? { IS_TOP: 1 } : {},
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: top ? THREE.FrontSide : THREE.DoubleSide,
      });
    const sideMesh = new THREE.InstancedMesh(sides, material(face, faceAlpha, false), n);
    const topMesh = new THREE.InstancedMesh(tops, material(topColor, 0.97, true), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    runs.forEach((r, i) => {
      const len = r.to - r.from + THICK;
      const mid = (r.from + r.to) / 2;
      const alongX = r.axis === 'x';
      // Hair-thin height differences keep crossing tops from flickering.
      m.compose(
        alongX ? new THREE.Vector3(mid, 0, -r.at) : new THREE.Vector3(r.at, 0, -mid),
        q,
        new THREE.Vector3(alongX ? len : THICK, WALL_HEIGHT - (alongX ? 0 : 0.002), alongX ? THICK : len),
      );
      sideMesh.setMatrixAt(i, m);
      topMesh.setMatrixAt(i, m);
    });
    if (!runs.length) sideMesh.count = topMesh.count = 0;
    sideMesh.frustumCulled = topMesh.frustumCulled = false;
    sideMesh.renderOrder = 5;
    topMesh.renderOrder = 6;
    return [sideMesh, topMesh];
  }

  /** Raise the whole maze out of the floor. */
  flashUp(): void {
    this.rise = 0;
    this.showTarget = 1;
  }

  hide(): void {
    this.showTarget = 0;
  }

  addReveal(x: number, z: number, radius: number, strength = 1): Reveal {
    const r: Reveal = {
      x, z, radius, strength,
      remove: () => {
        this.reveals = this.reveals.filter((o) => o !== r);
      },
    };
    if (this.reveals.length >= MAX_LIGHTS) this.reveals.shift();
    this.reveals.push(r);
    return r;
  }

  /** Send rings of light along `run` from a point on it. */
  ping(run: WallRun, x: number, y: number, z: number): void {
    if (this.pings.length >= MAX_PINGS) this.pings.shift();
    this.pings.push({ run, age: 0, at: new THREE.Vector3(run.axis === 'x' ? x : run.at, y, run.axis === 'x' ? -run.at : z) });
  }

  clear(): void {
    this.pings = [];
    this.reveals = [];
    this.show = this.showTarget = 0;
  }

  update(dt: number): void {
    // Up quickly, away a touch slower, so the eye can hold on to it.
    const speed = this.showTarget > this.show ? 6 : 2.6;
    const d = this.showTarget - this.show;
    this.show += Math.sign(d) * Math.min(Math.abs(d), dt * speed);
    this.rise = Math.min(1, this.rise + dt / 0.45);
    const k = 1 - this.rise;
    this.uniforms.uShow.value = this.show;
    this.uniforms.uRise.value = 1 - k * k * k + Math.sin(this.rise * Math.PI) * 0.06;
    this.uniforms.uLights.value.forEach((v, i) => {
      const r = this.reveals[i];
      if (r) v.set(r.x, r.z, r.radius, r.strength);
      else v.set(0, 0, 1, 0);
    });
    for (const p of this.pings) p.age += dt;
    this.pings = this.pings.filter((p) => p.age < PING_HOLD + PING_FADE);
    this.uniforms.uPingRun.value.forEach((v, i) => {
      const p = this.pings[i];
      if (!p) {
        v.set(0, 0, 0, -1);
        return;
      }
      this.uniforms.uPingAt.value[i]!.set(p.at.x, p.at.y, p.at.z, 0);
      const x = p.run.axis === 'x';
      v.set(x ? 0 : 1, x ? p.run.from : -p.run.to, x ? p.run.to : -p.run.from, p.age);
    });
  }

  /**
   * Wall shadows are drawn as flat shapes on the tiles instead of through the shadow map, so they
   * can be half-transparent and fade together with the piece of wall that throws them.
   */
  private buildShadows(width: number, height: number): THREE.Mesh {
    const pos: number[] = [];
    const foot: number[] = [];
    const tip: number[] = [];
    for (const r of this.runs) {
      const x = r.axis === 'x';
      const a = [x ? r.from : r.at, x ? -r.at : -r.from] as const;
      const b = [x ? r.to : r.at, x ? -r.at : -r.to] as const;
      for (const [p, t] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]] as const) {
        pos.push(p[0], 0, p[1]);
        foot.push(p[0], p[1]);
        tip.push(t);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aFoot', new THREE.Float32BufferAttribute(foot, 2));
    geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
    const reach = new THREE.Vector2(-SUN.x / SUN.y, -SUN.z / SUN.y).multiplyScalar(WALL_HEIGHT);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, uReach: { value: reach }, uSize: { value: new THREE.Vector2(width, height) } },
      vertexShader: SHADOW_VERT,
      fragmentShader: SHADOW_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Where two shadows overlap, only the first one darkens the floor.
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }
}

const VISIBILITY = /* glsl */ `
uniform float uShow;
uniform vec4 uLights[${MAX_LIGHTS}];
float areaVisibility(vec3 p) {
  float v = uShow;
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    vec4 l = uLights[i];
    v = max(v, l.w * (1.0 - smoothstep(l.z * 0.6, l.z, distance(p.xz, l.xy))));
  }
  return v;
}
`;

const SHADOW_VERT = /* glsl */ `
uniform float uRise;
uniform vec2 uReach;
attribute vec2 aFoot;
attribute float aTip;
varying vec2 vFoot;
varying float vTip;
varying vec2 vFloor;
void main() {
  vFoot = aFoot;
  vTip = aTip;
  vFloor = aFoot + uReach * aTip * uRise;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(vFloor.x, 0.006, vFloor.y, 1.0);
}
`;

const SHADOW_FRAG = /* glsl */ `
uniform float uShadow;
uniform vec2 uSize;
varying vec2 vFoot;
varying float vTip;
varying vec2 vFloor;
${VISIBILITY}
void main() {
  if (vFloor.x < 0.0 || vFloor.x > uSize.x || vFloor.y > 0.0 || vFloor.y < -uSize.y) discard;
  float a = areaVisibility(vec3(vFoot.x, 0.0, vFoot.y)) * uShadow * (1.0 - 0.45 * vTip);
  if (a < 0.01) discard;
  gl_FragColor = vec4(0.16, 0.02, 0.06, a);
}
`;

const VERT = /* glsl */ `
uniform float uRise;
uniform float uOwn;
varying vec3 vW;
varying float vUp;
void main() {
  vec3 p = position;
  vUp = p.y;
  p.y *= uRise * uOwn;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
uniform vec4 uPingAt[${MAX_PINGS}];
uniform vec4 uPingRun[${MAX_PINGS}];
varying vec3 vW;
varying float vUp;
${VISIBILITY}
float pingVisibility(vec3 p) {
  float v = 0.0;
  for (int i = 0; i < ${MAX_PINGS}; i++) {
    vec4 r = uPingRun[i];
    if (r.w < 0.0) continue;
    vec3 at = uPingAt[i].xyz;
    float off = r.x < 0.5 ? abs(p.z - at.z) : abs(p.x - at.x);
    float along = r.x < 0.5 ? p.x : p.z;
    if (off > 0.05 || along < r.y - 0.05 || along > r.z + 0.05) continue;
    float d = distance(p, at);
    float front = r.w * 7.0 + 0.25;
    float reach = 1.0 - smoothstep(0.5, 2.0, d);
    float wave = 0.5 + 0.5 * cos((d - r.w * 1.1) * 21.0);
    float rings = smoothstep(0.35, 0.8, wave);
    float core = 1.0 - smoothstep(0.08, 0.2, d);
    float s = max(core, reach * (0.2 + 0.8 * rings)) * (1.0 - smoothstep(front - 0.2, front, d));
    s *= 1.0 - smoothstep(${PING_HOLD.toFixed(2)}, ${(PING_HOLD + PING_FADE).toFixed(2)}, r.w);
    v = max(v, s);
  }
  return v;
}
void main() {
  float area = areaVisibility(vW);
  float ping = pingVisibility(vW);
  #ifdef IS_TOP
    float a = max(area * uAlpha, ping);
    vec3 c = uColor;
  #else
    // Glass: clearer in the middle, a bright line under the top edge.
    float a = max(area * uAlpha * (0.86 + 0.24 * abs(vUp - 0.45)), ping * 0.95);
    vec3 c = mix(uColor, vec3(0.94, 1.0, 0.98), ping);
  #endif
  if (a < 0.004) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}
`;
