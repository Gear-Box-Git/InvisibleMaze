import * as THREE from 'three';
import { haloTexture } from '../render/door';
import { roundedBox } from '../render/geometry';
import type { Theme } from '../render/themes';
import { Walker } from '../render/walker';

const SEA_LEVEL = -1;
/** Height of the platform the lookout stands on. Measured, like the place, from the concept picture. */
const TOP = 2.75;
const FIGURE_SCALE = 1.15;
const BEAM_SIDES = 64;

/** The lookout's tower, the friend in blue on it and, on the lookout's own screen, the beam of the lamp. */
export class Tower {
  readonly root = new THREE.Group();
  private friend = new Walker('#2b8ce0', 0.16);
  /** Turns the friend any way; the walker itself only knows four directions. */
  private pivot = new THREE.Group();
  private lamp = new THREE.Group();
  private lens = new THREE.Object3D();
  private beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private pool: THREE.Mesh | null = null;
  private glow = new THREE.PointLight('#d8fff0', 0, 5.5, 1.3);
  private aim = new THREE.Vector3();

  constructor(theme: Theme, private width: number, private height: number, private radius: number, lit: boolean) {
    const stone = new THREE.MeshLambertMaterial({ color: theme.stone });
    const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, parent: THREE.Object3D = this.root, mat: THREE.Material = stone) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const shaft = new THREE.LatheGeometry(
      [[0.74, SEA_LEVEL - 0.3], [0.72, SEA_LEVEL], [0.6, TOP - 0.42], [0.79, TOP - 0.2], [0.8, TOP - 0.03], [0.77, TOP], [0.001, TOP]].map(([r, y]) => new THREE.Vector2(r, y)),
      14,
    );
    const flat = shaft.toNonIndexed();
    flat.computeVertexNormals();
    shaft.dispose();
    add(flat, 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      add(roundedBox(0.11, 0.22, 0.11, 0.025), Math.cos(a) * 0.69, TOP + 0.08, Math.sin(a) * 0.69).rotation.y = -a;
    }

    this.friend.lanternVisible = false;
    const brown = new THREE.MeshLambertMaterial({ color: '#7a3d18' });
    add(new THREE.CylinderGeometry(0.085, 0.07, 0.24, 18).rotateX(Math.PI / 2), 0, 0, 0, this.lamp, brown);
    add(new THREE.CylinderGeometry(0.105, 0.09, 0.06, 18).rotateX(Math.PI / 2), 0, 0, 0.12, this.lamp, brown);
    const glass = lit ? new THREE.MeshBasicMaterial({ color: '#fdfff4' }) : new THREE.MeshLambertMaterial({ color: '#b9b4d6' });
    add(new THREE.SphereGeometry(0.09, 18, 12).scale(1, 1, 0.6), 0, 0, 0.145, this.lamp, glass).castShadow = false;
    this.lens.position.z = 0.17;
    this.lamp.add(this.lens);
    this.lamp.position.set(0.16, 0.6, 0.36);
    this.pivot.add(this.friend.root, this.lamp);
    this.pivot.position.y = TOP;
    this.pivot.scale.setScalar(FIGURE_SCALE);
    this.root.add(this.pivot);

    if (lit) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: '#eafff4', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }));
      halo.scale.setScalar(0.55);
      this.lens.add(halo);
      this.beam = this.buildBeam();
      this.pool = this.buildPool();
    }
  }

  /** World parts that must not move with the tower. Add these next to `root`. */
  get light(): THREE.Object3D[] {
    return this.beam && this.pool ? [this.beam, this.pool, this.glow] : [];
  }

  /** Left of the garden on wide screens, as in the concept; behind it on upright ones, where width is scarce. */
  place(tall: boolean): void {
    if (tall) this.root.position.set(this.width * 0.32, 0, -this.height - 1.9);
    else this.root.position.set(-2.04, 0, -0.54 * this.height);
    this.root.updateMatrixWorld(true);
  }

  /** Points the camera must keep in view. */
  get frame(): THREE.Vector3[] {
    const { x, z } = this.root.position;
    return [
      new THREE.Vector3(x - 0.6, TOP + 1.3, z),
      new THREE.Vector3(x + 0.6, TOP + 1.3, z),
      new THREE.Vector3(x - 0.8, TOP, z),
      new THREE.Vector3(x - 0.7, 0, z),
    ];
  }

  /** Turn to a point on the floor, in world units. The beam ends there. */
  update(dt: number, x: number, z: number): void {
    this.aim.set(x, 0, z);
    const at = this.root.position;
    this.friend.update(dt, { x: 0, y: 0, z: 0, facing: 'down', stride: 0, touch: 1, raise: 0 });
    this.friend.root.rotation.y = 0;
    this.pivot.rotation.y = Math.atan2(x - at.x, z - at.z);
    this.pivot.updateMatrixWorld(true);
    // Object3D.lookAt points +z at the target, which is the way the lamp was built.
    this.lamp.lookAt(this.aim);
    this.lamp.updateMatrixWorld(true);
    if (!this.beam || !this.pool) return;

    const tip = this.lens.getWorldPosition(new THREE.Vector3());
    const p = this.beam.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= BEAM_SIDES; i++) {
      const a = (i / BEAM_SIDES) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      p.setXYZ(i * 2, tip.x + c * 0.04, tip.y + s * 0.02, tip.z + s * 0.04);
      p.setXYZ(i * 2 + 1, x + c * this.radius * 0.97, 0.015, z + s * this.radius * 0.97);
    }
    p.needsUpdate = true;
    this.pool.position.set(x, 0.009, z);
    this.glow.position.set(x, 1.5, z);
    this.glow.intensity = 3.5;
  }

  private buildBeam(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const geo = new THREE.BufferGeometry();
    const n = (BEAM_SIDES + 1) * 2;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => i % 2), 1));
    const idx: number[] = [];
    for (let i = 0; i < BEAM_SIDES; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: 'attribute float aEnd; varying float vEnd; void main() { vEnd = aEnd; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying float vEnd;
          void main() {
            gl_FragColor = vec4(vec3(0.62, 0.80, 0.70), mix(0.62, 0.0, smoothstep(0.0, 1.0, vEnd)));
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    return mesh;
  }

  /** The bright circle on the tiles. */
  private buildPool(): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.radius * 2, this.radius * 2).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { uSize: { value: new THREE.Vector2(this.width, this.height) } },
        vertexShader: 'varying vec2 vAt; varying vec2 vFloor; void main() { vAt = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vFloor = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform vec2 uSize; varying vec2 vAt; varying vec2 vFloor;
          void main() {
            if (vFloor.x < 0.0 || vFloor.x > uSize.x || vFloor.y > 0.0 || vFloor.y < -uSize.y) discard;
            float d = length(vAt);
            float a = (1.0 - smoothstep(0.93, 0.98, d)) * mix(0.30, 0.17, d);
            gl_FragColor = vec4(1.0, 0.72, 0.72, a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    mesh.renderOrder = 1;
    return mesh;
  }
}
