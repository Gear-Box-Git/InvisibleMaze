import * as THREE from 'three';
import type { Theme } from './themes';

/** The glowing door on the back border, behind the last tile. */
export class Door {
  readonly root = new THREE.Group();
  private light: THREE.PointLight;
  private halo: THREE.Sprite;
  private panel: THREE.MeshBasicMaterial;
  private pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private time = 0;
  private open = 0;
  private target = 0;
  /** 1 awake and bright, 0 asleep. */
  private bright = 1;
  private awake = true;

  constructor(width: number, height: number, private theme: Theme) {
    this.root.position.set(width - 0.5, 0.2, -height - 0.15);
    const W = 0.4;
    const H = 0.92;
    const arch = (w: number, h: number) => {
      const s = new THREE.Shape();
      s.moveTo(-w, 0).lineTo(-w, h).absarc(0, h, w, Math.PI, 0, true).lineTo(w, 0).closePath();
      return s;
    };
    const frame = arch(W, H);
    frame.holes.push(new THREE.Path(arch(W - 0.12, H).getPoints(20)));
    const frameMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(frame, { depth: 0.16, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 4, curveSegments: 24 }),
      new THREE.MeshLambertMaterial({ color: theme.doorFrame, emissive: '#ffcf70', emissiveIntensity: 0.12 }),
    );
    frameMesh.position.z = -0.08;
    frameMesh.castShadow = true;
    this.panel = new THREE.MeshBasicMaterial({ color: '#fff96b' });
    const panel = new THREE.Mesh(new THREE.ShapeGeometry(arch(W - 0.1, H), 24), this.panel);
    panel.position.z = 0.02;
    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: haloTexture(), color: '#ffcf70', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.halo.position.set(0, 0.7, 0.1);
    this.light = new THREE.PointLight('#ffb03c', theme.doorGlow, 3.6, 1.6);
    this.light.position.set(0, 0.55, 0.45);
    this.pool = new THREE.Mesh(
      poolGeometry(0.5, 2.6, 2.4),
      new THREE.MeshBasicMaterial({ map: haloTexture(), color: '#ff8a1e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: theme.doorPool }),
    );
    this.pool.position.set(0, -0.195, 0.15);
    this.root.add(frameMesh, panel, this.halo, this.light, this.pool);
  }

  /** Flare up as the walker goes through. */
  setOpen(open: boolean): void {
    this.target = open ? 1 : 0;
  }

  /** A sleeping door is dark and lets nobody through. */
  setAwake(awake: boolean, atOnce = false): void {
    this.awake = awake;
    if (atOnce) this.bright = Number(awake);
  }

  update(dt: number): void {
    this.time += dt;
    this.open += (this.target - this.open) * Math.min(1, dt * 4);
    const breathe = 1 + Math.sin(this.time * 1.7) * 0.07;
    this.bright += (Number(this.awake) - this.bright) * Math.min(1, dt * 3);
    const lit = this.bright;
    this.light.intensity = lit * this.theme.doorGlow * breathe * (1 + this.open * 1.5);
    this.pool.material.opacity = lit * this.theme.doorPool * breathe * (1 + this.open * 0.4);
    this.halo.scale.setScalar((2.5 + this.open * 1.6) * breathe);
    this.halo.material.opacity = lit * ((this.theme.doorGlow > 5 ? 0.4 : 0.22) + this.open * 0.35);
    this.panel.color.set('#6d6a86').lerp(new THREE.Color('#fff96b'), lit).lerp(new THREE.Color('#ffffff'), this.open * 0.6);
  }
}

/** The part of a round pool of light that falls on the tiles: cut off at the back border and the right one. */
function poolGeometry(right: number, left: number, front: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(right + left, front);
  geo.rotateX(-Math.PI / 2);
  geo.translate((right - left) / 2, 0, front / 2);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * left), 0.5 - p.getZ(i) / (2 * front));
  return geo;
}

let haloMap: THREE.CanvasTexture | null = null;
/** Soft round glow. Shared by all glowing things, so never disposed. */
export function haloTexture(): THREE.CanvasTexture {
  if (haloMap) return haloMap;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,.42)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return (haloMap = new THREE.CanvasTexture(c));
}
