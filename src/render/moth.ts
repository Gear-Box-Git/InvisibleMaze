import * as THREE from 'three';
import { disposeTree } from './geometry';

const PALE = '#e2dcec';
const RUST = '#a25a5c';
const DARK = '#2a2149';
const SPOT = '#ffd84d';

export interface MothPose {
  /** World position of the body. */
  x: number;
  y: number;
  z: number;
  /** World direction to face. */
  heading: number;
  /** 0 wings folded over the back, 1 spread wide. */
  spread: number;
  /** How far the wings beat, 0..1. */
  beat: number;
  /** Beats per second. */
  rate: number;
  /** 0..1 wings close downwards around whatever is below. */
  wrap: number;
  /** 0..1 reared up, showing its wings to whoever is in front. */
  rear: number;
}

/** The giant pale moth. Faces +z; the body lies along z and the wings reach out along x. */
export class MothModel {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private sides: { s: number; hinge: THREE.Group; fore: THREE.Group; hind: THREE.Group }[] = [];
  private feelers: THREE.Group[] = [];
  private phase = 0;
  private time = 0;
  /** Goes from 0 to 1 at each downstroke, so that a sound can follow it. */
  beats = 0;

  constructor() {
    const pale = new THREE.MeshLambertMaterial({ color: '#d8d0ea', emissive: '#d8d0ea', emissiveIntensity: 0.12 });
    const dark = new THREE.MeshLambertMaterial({ color: DARK });
    const rust = new THREE.MeshLambertMaterial({ color: RUST });
    const ball = (r: number, sx: number, sy: number, sz: number, z: number, y = 0) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), pale);
      m.scale.set(sx, sy, sz);
      m.position.set(0, y, z);
      m.castShadow = true;
      this.body.add(m);
      return m;
    };
    ball(0.2, 1, 0.95, 1.15, 0.05); // chest
    ball(0.13, 1, 0.95, 2.6, -0.42, -0.01); // tail
    ball(0.125, 1, 1, 1, 0.34, 0.01); // head
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), dark);
      eye.position.set(s * 0.085, 0.045, 0.415);
      this.body.add(eye);
      const feeler = new THREE.Group();
      feeler.position.set(s * 0.05, 0.09, 0.42);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.08, 0.05, 0.16), new THREE.Vector3(s * 0.25, 0.05, 0.36),
      ]);
      feeler.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.013, 6), rust));
      this.body.add(feeler);
      this.feelers.push(feeler);
    }

    const cloth = new THREE.MeshLambertMaterial({ color: PALE, emissive: PALE, emissiveIntensity: 0.14 });
    const spots = [
      new THREE.MeshLambertMaterial({ color: DARK }),
      new THREE.MeshLambertMaterial({ color: SPOT, emissive: SPOT, emissiveIntensity: 0.45 }),
      new THREE.MeshLambertMaterial({ color: DARK }),
    ];
    const foreShape = wingOutline(1.8, 0.62);
    const hindShape = wingOutline(1.28, 0.5);
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(s * 0.09, 0.07, 0.06);
      const fore = wing(foreShape, s, 1.2, 0.2, cloth, rust, spots);
      const hind = wing(hindShape, s, 0.84, 0.155, cloth, rust, spots);
      fore.position.set(0, 0.025, 0.06);
      hind.position.set(0, 0, -0.08);
      hinge.add(fore, hind);
      this.body.add(hinge);
      this.sides.push({ s, hinge, fore, hind });
    }
    this.root.add(this.body);
  }

  update(dt: number, p: MothPose): void {
    this.time += dt;
    const before = Math.floor(this.phase);
    this.phase += dt * p.rate;
    this.beats = Math.floor(this.phase) - before;
    const a = this.phase * Math.PI * 2;
    this.root.position.set(p.x, p.y + Math.sin(a + 2.2) * 0.07 * p.beat, p.z);
    this.root.rotation.y = p.heading;
    this.root.scale.setScalar(THREE.MathUtils.lerp(0.56, 1, p.spread));
    // Nose up a little in the air.
    this.body.rotation.x = -0.12 * p.beat - p.rear * 0.85;
    const breath = Math.sin(this.time * 1.5) * 0.035 * (1 - p.beat);
    const lift = THREE.MathUtils.lerp(-0.2 + breath, 0.16 + Math.sin(a) * 0.55 * p.beat + breath, p.spread) - p.wrap * 0.8;
    const lag = Math.sin(a - 0.6) * 0.12 * p.beat - p.wrap * 0.12;
    for (const { s, hinge, fore, hind } of this.sides) {
      hinge.rotation.z = s * lift;
      // Forward sweep when spread; laid back over the tail when folded.
      fore.rotation.y = -s * THREE.MathUtils.lerp(-1.2, 0.46, p.spread);
      hind.rotation.y = -s * THREE.MathUtils.lerp(-1.42, -0.68, p.spread);
      hind.rotation.z = s * lag;
    }
    this.feelers.forEach((f, i) => (f.rotation.y = Math.sin(this.time * 1.9 + i * 2) * 0.08));
  }

  dispose(): void {
    this.root.removeFromParent();
    disposeTree(this.root);
  }
}

/** A soft warm spot on the tiles where the light was, in a ring that closes in: the place to be away from. */
export class LandingMark {
  readonly root: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(radius: number, width: number, height: number) {
    const reach = radius * 2.3;
    const geo = new THREE.PlaneGeometry(reach * 2, reach * 2);
    geo.rotateX(-Math.PI / 2);
    this.root = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: {
        uSize: { value: new THREE.Vector2(width, height) },
        uRadius: { value: radius },
        uStrength: { value: 0 },
        uNear: { value: 0 },
      },
      vertexShader: MARK_VERT,
      fragmentShader: MARK_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.root.position.y = 0.014;
    this.root.renderOrder = 3;
    this.root.visible = false;
  }

  place(x: number, z: number): void {
    this.root.position.set(x, this.root.position.y, z);
  }

  /** near: 0 when the light goes up, 1 when the moth touches down. */
  update(strength: number, near: number): void {
    this.root.visible = strength > 0.01;
    this.root.material.uniforms.uStrength!.value = strength;
    this.root.material.uniforms.uNear!.value = near;
  }

  dispose(): void {
    this.root.removeFromParent();
    disposeTree(this.root);
  }
}

const MARK_VERT = /* glsl */ `
varying vec2 vOff;
varying vec2 vFloor;
void main() {
  vOff = position.xz;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vFloor = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const MARK_FRAG = /* glsl */ `
uniform vec2 uSize;
uniform float uRadius;
uniform float uStrength;
uniform float uNear;
varying vec2 vOff;
varying vec2 vFloor;
void main() {
  // Only on the tiles, not on the border or the sea.
  if (vFloor.x < 0.0 || vFloor.x > uSize.x || vFloor.y > 0.0 || vFloor.y < -uSize.y) discard;
  float d = length(vOff);
  float glow = pow(max(0.0, 1.0 - d / (uRadius * 1.25)), 1.5) * 0.4;
  float at = uRadius * mix(2.2, 1.0, uNear);
  float ring = (1.0 - smoothstep(0.02, 0.05, abs(d - at))) * mix(0.12, 0.6, uNear);
  gl_FragColor = vec4(mix(vec3(1.0, 0.5, 0.22), vec3(1.0, 0.85, 0.55), step(glow, ring)), max(glow, ring) * uStrength);
}
`;

/** Teardrop: a point at the body, broad and round near the tip. Runs along +x. */
function wingOutline(length: number, half: number): THREE.Vector2[] {
  const edge: [number, number][] = [[0, 0.03], [0.2, 0.3], [0.45, 0.72], [0.7, 0.98], [0.88, 0.86], [0.975, 0.5]];
  const pts = [
    ...edge.map(([x, w]) => new THREE.Vector2(x * length, w * half)),
    new THREE.Vector2(length, 0.12 * half),
    ...edge.slice().reverse().map(([x, w]) => new THREE.Vector2(x * length * 0.97, -w * half * 0.95)),
  ];
  return new THREE.SplineCurve([...pts, pts[0]!.clone()]).getPoints(90).slice(0, -1);
}

/** The same outline, smaller all round by `by`. */
function inset(outline: THREE.Vector2[], by: number): THREE.Vector2[] {
  const n = outline.length;
  const ccw = THREE.ShapeUtils.isClockWise(outline) ? -1 : 1;
  return outline
    .map((p, i) => {
      const t = outline[(i + 1) % n]!.clone().sub(outline[(i + n - 1) % n]!).normalize();
      return new THREE.Vector2(p.x - t.y * by * ccw, p.y + t.x * by * ccw);
    })
    .filter((p) => outline.every((o) => o.distanceTo(p) > by * 0.93));
}

function wing(
  outline: THREE.Vector2[], side: number, spotAt: number, spotSize: number,
  cloth: THREE.Material, rim: THREE.Material, spots: THREE.Material[],
): THREE.Group {
  const g = new THREE.Group();
  const plate = (pts: THREE.Vector2[], thick: number, mat: THREE.Material) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x * side, p.y))), { depth: thick, bevelEnabled: false });
    geo.translate(0, 0, -thick / 2);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    g.add(m);
  };
  plate(outline, 0.03, rim);
  plate(inset(outline, 0.075), 0.044, cloth);
  [1, 0.66, 0.3].forEach((k, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(spotSize * k, spotSize * k, 0.052 + i * 0.008, 32), spots[i]!);
    m.position.x = spotAt * side;
    g.add(m);
  });
  return g;
}
