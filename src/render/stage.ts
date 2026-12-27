import * as THREE from 'three';
import { Sharpness } from './sharpness';

/** Camera solved from the concept pictures: seen from the front left, a long lens, tilted down. */
const YAW = THREE.MathUtils.degToRad(-20.8);
const PITCH = THREE.MathUtils.degToRad(36.2);
const PITCH_TALL = THREE.MathUtils.degToRad(48);
const FOV = 24.7;
const MIN_DISTANCE = 14;
/** Distance at which one walker is the subject of the picture. */
const CLOSE_UP = 8.5;

/** Owns the renderer, the scene and the camera. One stage lives for the whole app. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 120);
  private size = { w: 3, h: 3 };
  private home = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private shakeT = 0;
  private shakeDir = new THREE.Vector3();
  private introT = 1;
  private slide = new THREE.Vector2();
  private slideTo = new THREE.Vector2();
  private focus = new THREE.Vector3();
  private near = 0;
  private nearTo = 0;
  /** Extra objects the framing must include, such as the lookout's tower. World points. */
  extraFrame: THREE.Vector3[] = [];
  /** Nothing lies over the bottom of the picture, so use all of it. For maps. */
  roomy = false;
  private pixelRatio = Math.min(devicePixelRatio || 1, 2);
  private sharpness = new Sharpness(this.pixelRatio);

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const w = Math.max(1, innerWidth);
    const h = Math.max(1, innerHeight);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frame();
  }

  /** Tell how long the last frame really took, so that slow devices get fewer pixels. */
  pace(seconds: number): void {
    const ratio = this.sharpness.frame(seconds);
    if (!ratio) return;
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
  }

  /** Point the camera at a garden of this many tiles. */
  frameGarden(width: number, height: number): void {
    this.size = { w: width, h: height };
    this.near = this.nearTo = 0;
    this.frame();
  }

  /** Let the camera settle in from slightly further away. */
  playIntro(): void {
    this.introT = 0;
  }

  /** Slide the picture aside to make room for a panel. Fractions of the screen, right and down. */
  shift(x: number, y: number): void {
    this.slideTo.set(x, y);
  }

  /** Go close to a point in the garden, or back to the whole of it with null. Only for when nobody is trying to remember. */
  closeUp(at: THREE.Vector3 | null): void {
    this.nearTo = at ? 1 : 0;
    if (at) this.focus.copy(at);
  }

  /** A small knock, for a bump. World direction. */
  nudge(x: number, z: number): void {
    this.shakeT = 0.28;
    this.shakeDir.set(x, 0, z);
  }

  /** The floor point under a screen position, in world space. */
  screenToFloor(clientX: number, clientY: number): THREE.Vector3 | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2), this.camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  }

  /** Where a world point lands on screen, in CSS pixels. */
  toScreen(p: THREE.Vector3): { x: number; y: number } {
    const v = p.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  update(dt: number): void {
    this.introT = Math.min(1, this.introT + dt / 1.1);
    const k = Math.pow(1 - this.introT, 3);
    this.camera.position.copy(this.home).sub(this.aim).multiplyScalar(1 + k * 0.16);
    this.near += (this.nearTo - this.near) * (1 - Math.exp(-dt * 7));
    if (this.nearTo === 0 && this.near < 1e-3) this.near = 0;
    // On an upright phone the moth's wings need more room.
    const closer = Math.min(1, CLOSE_UP / Math.min(1, this.camera.aspect * 1.2) / this.camera.position.length());
    this.camera.position.multiplyScalar(1 + (closer - 1) * this.near);
    this.camera.position.add(this.aim).addScaledVector(this.focus, this.near).addScaledVector(this.aim, -this.near);
    this.camera.position.y += k * 0.8;
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const s = Math.sin(this.shakeT * 45) * this.shakeT * 0.16;
      this.camera.position.addScaledVector(this.shakeDir, s);
    }
    this.slide.lerp(this.slideTo, 1 - Math.exp(-dt * 5));
    if (this.slide.lengthSq() < 1e-7 && this.slideTo.lengthSq() === 0) this.camera.clearViewOffset();
    else this.camera.setViewOffset(innerWidth, innerHeight, -this.slide.x * innerWidth, -this.slide.y * innerHeight, innerWidth, innerHeight);
    this.camera.updateMatrixWorld();
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /** Take a picture of the scene in another size, without the screen noticing. */
  photograph(width: number, height: number, sharpness = 2): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    this.renderer.setPixelRatio(sharpness);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.frame();
    this.render();
    // The drawing buffer is only valid until this task ends.
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.canvas, 0, 0, width, height);
    this.resize();
    this.update(0);
    this.render();
    return out;
  }

  /** Move back along the fixed view direction until the garden and door just fit, then centre them. */
  private frame(): void {
    const { w, h } = this.size;
    const tall = this.camera.aspect < 1;
    const pitch = tall ? PITCH_TALL : PITCH;
    const back = new THREE.Vector3(Math.sin(YAW) * Math.cos(pitch), Math.sin(pitch), Math.cos(YAW) * Math.cos(pitch));
    const pts = [
      new THREE.Vector3(-0.3, 0.25, 0.3),
      new THREE.Vector3(w + 0.3, 0.25, 0.3),
      new THREE.Vector3(-0.3, 0.25, -h - 0.3),
      new THREE.Vector3(w + 0.3, 0.25, -h - 0.3),
      new THREE.Vector3(-0.3, -0.6, 0.4),
      new THREE.Vector3(w - 0.5, 1.7, -h - 0.2),
      ...this.extraFrame,
    ];
    // Room for the top bar on phones; the concept framing (door near the top edge) on wide screens.
    const marginX = tall ? 0.95 : this.roomy ? 0.88 : 0.8;
    const top = tall ? 0.7 : 0.86;
    const bottom = this.roomy ? -0.95 : tall ? -0.72 : -0.83;
    const target = new THREE.Vector3(w / 2, 0, -h / 2);
    const cam = this.camera;
    cam.clearViewOffset();
    let distance = 20;
    for (let i = 0; i < 24; i++) {
      cam.position.copy(target).addScaledVector(back, distance);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      const box = new THREE.Box2();
      for (const p of pts) {
        const q = p.clone().project(cam);
        box.expandByPoint(new THREE.Vector2(q.x, q.y));
      }
      const scale = Math.max((box.max.x - box.min.x) / (2 * marginX), (box.max.y - box.min.y) / (top - bottom));
      const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * distance;
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      target.addScaledVector(right, ((box.max.x + box.min.x) / 2) * halfH * cam.aspect);
      target.addScaledVector(up, ((box.max.y + box.min.y) / 2 - (top + bottom) / 2) * halfH);
      distance = Math.max(MIN_DISTANCE, distance * (1 + (scale - 1) * 0.8));
    }
    this.aim.copy(target);
    this.home.copy(target).addScaledVector(back, distance);
    cam.position.copy(this.home);
    cam.lookAt(target);
    cam.updateMatrixWorld();
  }
}
