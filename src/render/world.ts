import * as THREE from 'three';
import { Rng } from '../core/rng';
import { roundedBox } from './geometry';
import { SUN, type Theme } from './themes';

export const SEA_LEVEL = -1;

/** Rock islands measured from the concept picture of the 9 x 7 garden. s: rock size, t: tree height, 0 for none. */
const ISLANDS = [
  { x: -2.5, z: -7.9, s: 1.0, t: 3.3 },
  { x: -2.9, z: -4.9, s: 1.05, t: 3.4 },
  { x: 2.9, z: -9.2, s: 0.95, t: 2.6 },
  { x: 5.7, z: -10.0, s: 0.98, t: 2.5 },
  { x: 10.2, z: -9.9, s: 0.95, t: 2.8 },
  { x: 14.4, z: -8.7, s: 1.1, t: 3.3 },
  { x: 12.1, z: -5.2, s: 1.0, t: 3.1 },
  { x: 11.5, z: -1.7, s: 1.05, t: 2.6 },
  { x: 11.3, z: 1.2, s: 0.8, t: 0 },
  { x: 7.9, z: 2.9, s: 0.55, t: 0 },
  { x: -2.9, z: -1.3, s: 0.95, t: 0 },
  { x: -6.5, z: -11.5, s: 1.1, t: 3.2 },
  { x: 0.2, z: -14.5, s: 1.1, t: 3 },
  { x: 8.6, z: -15.5, s: 1.2, t: 3.2 },
  { x: 18.5, z: -13, s: 1.2, t: 3.1 },
  { x: 16.2, z: -2.6, s: 1.1, t: 2.9 },
  { x: -7.2, z: -4.2, s: 1.1, t: 3.1 },
  { x: -5.2, z: 3.6, s: 1, t: 2.8 },
  { x: 2.6, z: 5.6, s: 0.7, t: 0 },
  { x: 13.4, z: 5.4, s: 1, t: 2.7 },
  { x: 4.4, z: 9.8, s: 1, t: 2.6 },
];

/** Keep each island's distance from the garden's nearest edge, whatever the garden's size. */
function place(v: number, concept: number, size: number): number {
  if (v < 0) return v;
  if (v > concept) return v - concept + size;
  return (v / concept) * size;
}

/** `holes`: tiles to leave out, by index, for a feature that lays its own. */
export function buildWorld(width: number, height: number, theme: Theme, holes: ReadonlySet<number> = new Set()): THREE.Group {
  const root = new THREE.Group();
  root.name = 'world';
  const lit = (color: string | number, extra: THREE.MeshLambertMaterialParameters = {}) =>
    new THREE.MeshLambertMaterial({ color, ...extra });
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Light
  const sun = new THREE.DirectionalLight(theme.sun, theme.sunLevel);
  const mid = new THREE.Vector3(width / 2, 0, -height / 2);
  sun.position.copy(mid).addScaledVector(SUN, 24);
  sun.target.position.copy(mid);
  sun.castShadow = true;
  const reach = Math.max(width, height) / 2 + 7;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  root.add(sun, sun.target, new THREE.HemisphereLight(theme.sky, theme.ground, theme.skyLevel));

  root.add(buildSea(theme, mid));

  // Tiles: each a slightly different coral, with soft edges and sand showing through at the corners.
  const rng = new Rng(width * 31 + height);
  const tiles = new THREE.InstancedMesh(roundedBox(0.975, 0.2, 0.975, 0.035), lit('#ffffff'), width * height);
  const m4 = new THREE.Matrix4();
  const base = new THREE.Color(theme.tile);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  for (let i = 0; i < width * height; i++) {
    const x = i % width;
    const y = Math.floor(i / width);
    m4.makeTranslation(x + 0.5, -0.1 - rng.next() * 0.008, -(y + 0.5));
    if (holes.has(i)) m4.makeScale(0, 0, 0);
    tiles.setMatrixAt(i, m4);
    const k = rng.range(-1, 1) * theme.tileVariation;
    tiles.setColorAt(i, new THREE.Color().setHSL(hsl.h + k * 0.05, hsl.s * (1 - Math.abs(k)), hsl.l * (1 + k)));
  }
  tiles.receiveShadow = true;
  root.add(tiles);
  mesh(new THREE.BoxGeometry(width, 0.1, height), lit(theme.grout), width / 2, -0.085, -height / 2, false);

  // Stone border, two steps down to the water, and the landing block by the start.
  const stone = lit(theme.stone);
  const b = 0.3;
  mesh(roundedBox(width + b * 2, 0.75, b, 0.05), stone, width / 2, -0.125, b / 2);
  mesh(roundedBox(width + b * 2, 0.75, b, 0.05), stone, width / 2, -0.125, -height - b / 2);
  mesh(roundedBox(b, 0.75, height + b * 2 - 0.02, 0.05), stone, -b / 2, -0.126, -height / 2);
  mesh(roundedBox(b, 0.75, height + b * 2 - 0.02, 0.05), stone, width + b / 2, -0.126, -height / 2);
  mesh(roundedBox(width + 1.36, 1.2, height + 1.36, 0.06), stone, width / 2, -0.95, -height / 2);
  mesh(roundedBox(0.8, 0.5, 0.62, 0.04), stone, 0.55, -0.3, 0.6);
  mesh(roundedBox(0.8, 0.9, 0.62, 0.04), stone, 0.55, -0.85, 1.12);

  // Islands
  const rockMat = lit(theme.rock, { flatShading: true });
  const treeMats = [theme.tree, ...(theme.trees ?? [])].map((c) => lit(c));
  const trunkMat = lit(theme.trunk);
  ISLANDS.forEach((isle, i) => {
    const r = new Rng(900 + i);
    const x = place(isle.x, 9, width);
    const z = -place(-isle.z, 7, height);
    const rock = mesh(rockGeometry(r), rockMat, x, SEA_LEVEL - 0.02, z);
    rock.scale.set(isle.s, isle.s * 0.82, isle.s);
    rock.rotation.y = r.range(0, 6);
    if (!isle.t) return;
    const top = SEA_LEVEL + isle.s * 0.72;
    mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 8), trunkMat, x, top + 0.12, z);
    const crown = mesh(treeGeometry(isle.t), treeMats[i % treeMats.length]!, x, top + 0.3, z);
    crown.rotation.set(r.range(-0.03, 0.03), r.range(0, 6), r.range(-0.03, 0.03));
  });
  return root;
}

export function rockGeometry(rng: Rng): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const bumps = Array.from({ length: 9 }, () => ({
    d: new THREE.Vector3(rng.range(-1, 1), rng.range(-0.3, 1), rng.range(-1, 1)).normalize(),
    k: rng.range(-0.3, 0.22),
  }));
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1;
    for (const b of bumps) r += b.k * Math.pow(Math.max(0, v.dot(b.d)), 3);
    // Flat-topped, wide at the waterline.
    v.multiplyScalar(r);
    if (v.y > 0.55) v.y = 0.55 + (v.y - 0.55) * 0.6;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function treeGeometry(h: number): THREE.BufferGeometry {
  const profile = [
    [0.001, 0], [0.2, 0.03], [0.33, 0.1], [0.36, 0.2], [0.34, 0.36], [0.27, 0.58], [0.16, 0.8], [0.06, 0.95], [0.001, 1],
  ];
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r!, y! * h)), 11);
}

export function buildSea(theme: Theme, mid: THREE.Vector3): THREE.Mesh {
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uNear = { value: new THREE.Color(theme.sea) };
    s.uniforms.uFar = { value: new THREE.Color(theme.seaFar) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSea;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSea; uniform vec3 uNear; uniform vec3 uFar;')
      .replace(
        '#include <color_fragment>',
        `float seaFar = smoothstep(4.0, -26.0, vSea.z);
         float swell = sin(vSea.x * 0.55 + vSea.z * 0.9) * sin(vSea.x * 0.21 - vSea.z * 0.43);
         diffuseColor.rgb = mix(uNear, uFar, seaFar) * (1.0 + 0.03 * swell);`,
      );
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(mid.x, SEA_LEVEL, mid.z - 20);
  sea.receiveShadow = true;
  return sea;
}
