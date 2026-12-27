import * as THREE from 'three';
import { Rng } from '../core/rng';
import { CatModel } from './cat';
import { Door, haloTexture } from './door';
import { roundedBox } from './geometry';
import { MothModel } from './moth';
import type { Theme } from './themes';
import { bellArch, GATE_COLORS, PadTiles, PoolTiles, StoneTiles } from './tiles';
import { rockGeometry, treeGeometry } from './world';

export interface Emblem {
  /** Stands with its waterline at y = 0. */
  root: THREE.Group;
  update(time: number): void;
}

/** How high above the water the landmark's floor is. */
const FLOOR = 0.62;

type Build = (g: THREE.Group, theme: Theme) => ((time: number, dt: number) => void) | void;

const part = (g: THREE.Object3D, geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, glow = 0): THREE.Mesh => {
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow }));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
};

const shine = (g: THREE.Object3D, color: string, size: number, x: number, y: number, z: number, opacity = 0.7): THREE.Sprite => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  g.add(s);
  return s;
};

const tree = (g: THREE.Object3D, theme: Theme, color: string, h: number, x: number, z: number): void => {
  part(g, new THREE.CylinderGeometry(0.05, 0.07, 0.35, 8), theme.trunk, x, 0.15, z);
  part(g, treeGeometry(h), color, x, 0.28, z).scale.set(0.8, 1, 0.8);
};

const glass = (g: THREE.Object3D, color: string, w: number, h: number, x: number, z: number, turn = 0): void => {
  const pane = new THREE.Group();
  pane.position.set(x, 0, z);
  pane.rotation.y = turn;
  const side = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.2, transparent: true, opacity: 0.72 }));
  side.position.y = h / 2;
  side.castShadow = true;
  part(pane, new THREE.BoxGeometry(w, 0.03, 0.09), '#ffffff', 0, h, 0, 0.5);
  pane.add(side);
  g.add(pane);
};

const door = (g: THREE.Object3D, theme: Theme, size: number, y: number, z: number): ((dt: number) => void) => {
  const d = new Door(1, 1, theme);
  // Its lamp would light the whole map, and its pool of light has no floor to fall on.
  for (const o of d.root.children.filter((c) => c instanceof THREE.PointLight || (c instanceof THREE.Mesh && c.geometry instanceof THREE.PlaneGeometry))) d.root.remove(o);
  d.root.position.set(0, y, z);
  d.root.scale.setScalar(size);
  g.add(d.root);
  return (dt) => d.update(dt);
};

const BUILD: Record<string, Build> = {
  'first-steps'(g, theme) {
    for (const [x, z] of [[-0.29, 0.32], [0.29, 0.32], [-0.29, -0.26], [0.29, -0.26]] as const) part(g, roundedBox(0.55, 0.12, 0.55, 0.03), theme.tile, x, 0.04, z);
    const update = door(g, theme, 1.05, 0.08, -0.62);
    return (_, dt) => update(dt);
  },
  courtyard(g) {
    const metal = '#7a3d18';
    part(g, new THREE.CylinderGeometry(0.36, 0.42, 0.12, 24), metal, 0, 0.06, 0);
    part(g, new THREE.CylinderGeometry(0.29, 0.29, 0.62, 24), '#ffc928', 0, 0.43, 0, 0.55);
    part(g, new THREE.ConeGeometry(0.4, 0.26, 24), metal, 0, 0.87, 0);
    part(g, new THREE.TorusGeometry(0.15, 0.03, 8, 24), '#fff1c4', 0, 1.07, 0);
    const halo = shine(g, '#ffd98a', 2, 0, 0.45, 0.3, 0.5);
    return (t) => { halo.material.opacity = 0.45 + 0.08 * Math.sin(t * 2.6); };
  },
  rain(g) {
    const cloud = new THREE.Group();
    for (const [x, y, z, r] of [[-0.36, 0, 0, 0.27], [0, 0.12, 0, 0.36], [0.38, 0.01, 0.02, 0.28], [0.05, -0.05, 0.2, 0.26]] as const) part(cloud, new THREE.IcosahedronGeometry(r, 2), '#f2fbff', x, y, z, 0.12);
    cloud.position.y = 1.25;
    g.add(cloud);
    const drops = Array.from({ length: 9 }, (_, i) => part(g, new THREE.CapsuleGeometry(0.024, 0.1, 4, 8), '#8fe0ff', -0.4 + (i % 3) * 0.4 + (i > 2 ? 0.1 : 0), 0, -0.2 + Math.floor(i / 3) * 0.2, 0.35));
    return (t) => {
      cloud.position.x = Math.sin(t * 0.7) * 0.06;
      drops.forEach((d, i) => { d.position.y = 1 - ((t * 0.9 + i * 0.37) % 1) * 0.95; });
    };
  },
  bells(g, theme) {
    const { group, swing } = bellArch(theme.doorFrame);
    group.scale.setScalar(0.95);
    g.add(group);
    return (t) => { swing.rotation.x = Math.sin(t * 3) * 0.28 * (0.6 + 0.4 * Math.sin(t * 0.5)); };
  },
  wind(g, theme) {
    tree(g, theme, theme.trees![0]!, 1, -0.55, -0.35);
    part(g, new THREE.CylinderGeometry(0.035, 0.045, 1.15, 10), theme.trunk, 0.12, 0.57, 0);
    const wheel = new THREE.Group();
    wheel.position.set(0.12, 1.15, 0.08);
    const sail = new THREE.Shape();
    sail.moveTo(0, 0).lineTo(0.5, 0.02).quadraticCurveTo(0.42, 0.3, 0.06, 0.24).closePath();
    ['#e9674c', '#ffc928', '#2a9c93', '#fff1c4'].forEach((color, i) => {
      const s = part(wheel, new THREE.ExtrudeGeometry(sail, { depth: 0.02, bevelEnabled: false }), color, 0, 0, i * 0.004, 0.1);
      s.rotation.z = (i * Math.PI) / 2;
    });
    part(wheel, new THREE.SphereGeometry(0.06, 12, 10), '#7a3d18', 0, 0, 0.04);
    g.add(wheel);
    return (t) => { wheel.rotation.z = -t * 1.5 - Math.sin(t * 0.8) * 1.2; };
  },
  night(g, theme) {
    tree(g, theme, theme.tree, 1.15, -0.62, -0.35);
    const moth = new MothModel();
    moth.root.traverse((o) => { o.frustumCulled = false; });
    const holder = new THREE.Group();
    holder.scale.setScalar(0.62);
    holder.add(moth.root);
    g.add(holder);
    shine(g, '#ffcf70', 1.5, 0.05, 0.4, 0, 0.45);
    return (t, dt) => moth.update(dt, { x: 0.15, y: 1.25 + Math.sin(t * 1.3) * 0.12, z: 0, heading: 0.5, spread: 1, beat: 0.45, rate: 1.1, wrap: 0, rear: 0.35 });
  },
  cat(g, theme) {
    glass(g, theme.wallFace, 1.5, 0.62, 0, 0);
    tree(g, theme, theme.tree, 1, 0.55, -0.55);
    const cat = new CatModel();
    const holder = new THREE.Group();
    holder.add(cat.root);
    g.add(holder);
    return (t, dt) => {
      const a = t * 0.55;
      cat.update(dt, { x: Math.sin(a) * 0.45, y: 0.64, z: 0, heading: Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2, walk: Math.min(1, Math.abs(Math.cos(a)) * 1.5), leap: 0 });
    };
  },
  frost(g, theme) {
    [[-0.5, -0.3, 1.25], [0.5, -0.4, 1]].forEach(([x, z, h], i) => {
      tree(g, theme, theme.trees![i]!, h!, x!, z!);
      part(g, new THREE.ConeGeometry(0.17, 0.42, 11), '#ffffff', x!, h! + 0.09, z!, 0.15);
    });
    for (const [x, z, h, r, lean] of [[0, 0.12, 0.85, 0.17, 0.05], [-0.24, 0.25, 0.5, 0.12, 0.35], [0.24, 0.26, 0.56, 0.13, -0.3]] as const) {
      const c = part(g, new THREE.CylinderGeometry(0.02, r, h, 6), '#a9e4f5', x, h / 2 - 0.02, z, 0.25);
      (c.material as THREE.MeshLambertMaterial).flatShading = true;
      c.rotation.z = lean;
    }
    const glint = shine(g, '#e2f8ff', 0.6, 0, 0.8, 0.25, 0.5);
    return (t) => { glint.material.opacity = Math.max(0, Math.sin(t * 1.6)) ** 6 * 0.9; };
  },
  fireflies(g, theme) {
    tree(g, theme, theme.tree, 1.45, -0.05, -0.2);
    tree(g, theme, theme.trees![0]!, 1.05, 0.5, 0);
    tree(g, theme, theme.trees![1]!, 0.9, -0.55, 0.05);
    const flies = Array.from({ length: 5 }, () => {
      const f = new THREE.Group();
      f.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: '#fbffc4' })));
      shine(f, '#d8ff7a', 0.5, 0, 0, 0, 0.9);
      g.add(f);
      return f;
    });
    return (t) => flies.forEach((f, i) => {
      const a = t * (0.5 + i * 0.07) + i * 1.3;
      f.position.set(Math.cos(a) * (0.75 + 0.1 * i), 0.45 + i * 0.22 + Math.sin(t * 1.4 + i) * 0.12, Math.sin(a) * 0.6 + 0.2);
    });
  },
  pools(g, theme) {
    const tiles = new PoolTiles([[{ x: 0, y: 0 }, { x: 1, y: 0 }]], theme);
    tiles.root.position.set(-1, 0.02, 0.35);
    g.add(tiles.root);
    // The moon that they reflect.
    part(g, new THREE.SphereGeometry(0.24, 24, 18), '#f3f0ff', 0, 0.95, -0.5, 0.75);
    const halo = shine(g, '#cfd6ff', 1.5, 0, 0.95, -0.45, 0.6);
    return (t, dt) => {
      tiles.update(dt);
      halo.scale.setScalar(1.5 + Math.sin(t * 1.3) * 0.08);
    };
  },
  lilies(g, theme) {
    part(g, new THREE.CylinderGeometry(0.86, 0.86, 0.04, 32), theme.sea, 0, 0.02, 0);
    const pads = new PadTiles([{ x: 0, y: 0 }, { x: 1, y: 0 }], theme);
    pads.root.children[0]!.visible = false;
    pads.root.position.set(-0.95, 0.09, 0.62);
    pads.root.scale.setScalar(0.9);
    g.add(pads.root);
    const bloom = new THREE.Group();
    bloom.position.set(0.05, 0.1, -0.3);
    const petal = new THREE.SphereGeometry(0.2, 12, 8);
    petal.scale(0.5, 0.28, 1.25);
    petal.translate(0, 0, 0.2);
    for (const [n, tilt, y, color] of [[8, -0.35, 0, '#ff9fb4'], [6, -0.85, 0.05, '#ffd3dc']] as const)
      for (let k = 0; k < n; k++) part(bloom, petal, color, 0, y, 0, 0.12).rotation.set(tilt, (k / n) * Math.PI * 2, 0, 'YXZ');
    part(bloom, new THREE.SphereGeometry(0.1, 14, 10), '#ffc928', 0, 0.16, 0, 0.3);
    bloom.scale.setScalar(1.15);
    g.add(bloom);
    return (t, dt) => {
      pads.update(dt, { x: -9, y: -9 });
      bloom.rotation.y = Math.sin(t * 0.4) * 0.3;
    };
  },
  gates(g, theme) {
    const stone = new StoneTiles([{ x: 0, y: 0 }], theme);
    stone.root.position.set(-0.5, 0.02, 0.85);
    g.add(stone.root);
    const [orange, blue] = GATE_COLORS;
    glass(g, orange.face, 0.7, 0.95, -0.42, -0.3, 0.45);
    glass(g, blue.face, 0.7, 0.95, 0.42, -0.3, -0.45);
    return (t, dt) => {
      stone.turn(Math.floor(t / 2.5) % 2 ? 1 : 0);
      stone.update(dt);
    };
  },
  far(g, theme) {
    part(g, roundedBox(1.5, 0.16, 1.2, 0.03), theme.stone, 0, 0.06, 0);
    part(g, roundedBox(1.15, 0.16, 0.8, 0.03), theme.stone, 0, 0.22, -0.15);
    const update = door(g, theme, 1.25, 0.3, -0.25);
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.085 : 0.19;
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const s = part(g, new THREE.ExtrudeGeometry(star, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), '#ffc928', 0, 2.2, -0.25, 0.4);
    return (t, dt) => {
      update(dt);
      s.rotation.y = Math.sin(t) * 0.7;
      s.position.y = 2.2 + Math.sin(t * 1.6) * 0.04;
    };
  },
};

/** The landmark of a place, on its own rock. `asleep`: not open yet, so it is carved in plain stone and stands still. */
export function emblem(id: string, theme: Theme, asleep = false): Emblem {
  const root = new THREE.Group();
  const rock = part(root, rockGeometry(new Rng(`rock-${id}`)), theme.rock, 0, 0, 0);
  (rock.material as THREE.MeshLambertMaterial).flatShading = true;
  rock.scale.set(1.38, 0.62, 1.3);
  part(root, new THREE.CylinderGeometry(0.98, 1.06, 0.24, 11), theme.stone, 0, FLOOR - 0.12, 0);
  const top = new THREE.Group();
  top.position.y = FLOOR;
  root.add(top);
  const tick = BUILD[id]?.(top, theme) ?? undefined;
  tick?.(0.6, 0.016);
  if (asleep) {
    const stone = new THREE.MeshLambertMaterial({ color: '#b9c0ad' });
    const gone: THREE.Object3D[] = [];
    root.traverse((o) => {
      if (o instanceof THREE.Sprite) gone.push(o);
      else if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.Material;
        // Glows are not things.
        if (m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity === 0)) gone.push(o);
        else {
          m.dispose();
          o.material = stone;
        }
      }
    });
    gone.forEach((o) => { o.visible = false; });
  }
  let last = 0;
  return {
    root,
    update(time) {
      if (asleep) return;
      tick?.(time, Math.min(0.1, Math.max(0, time - last)));
      last = time;
    },
  };
}
