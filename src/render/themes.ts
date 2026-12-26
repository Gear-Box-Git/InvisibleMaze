import * as THREE from 'three';
import type { ThemeName } from '../core/spec';

/** Direction towards the sun or moon. Shadows fall to the right and slightly back. */
export const SUN = new THREE.Vector3(-0.78, 0.66, 0.3).normalize();

/** Colours are what the surface should look like in full light, sampled from the concept pictures. */
export interface Theme {
  sea: string;
  seaFar: string;
  tile: string;
  tileVariation: number;
  grout: string;
  stone: string;
  rock: string;
  tree: string;
  trunk: string;
  doorFrame: string;
  print: string;
  sun: string;
  sunLevel: number;
  sky: string;
  ground: string;
  skyLevel: number;
  /** Opacity of the painted pool of light in front of the door. */
  doorPool: number;
  /** Warm light the door throws on the tiles near it. */
  doorGlow: number;
  coatGlow: number;
  wallFace: string;
  wallFaceAlpha: number;
  wallTop: string;
  wallShadow: number;
}

const day: Theme = {
  sea: '#22a68f',
  seaFar: '#48a99f',
  tile: '#ea6a50',
  tileVariation: 0.07,
  grout: '#e79a6c',
  stone: '#ffe2b0',
  rock: '#ffc684',
  tree: '#33996c',
  trunk: '#7b3a2a',
  doorFrame: '#fff1c4',
  print: '#7f3436',
  sun: '#fff0d8',
  sunLevel: 1.6,
  sky: '#e4f4ff',
  ground: '#ffcf9c',
  skyLevel: 2.2,
  doorPool: 0.3,
  doorGlow: 3,
  coatGlow: 0.1,
  wallFace: '#e4f3ea',
  wallFaceAlpha: 0.58,
  wallTop: '#ffffff',
  wallShadow: 0.32,
};

export const THEMES: Record<ThemeName, Theme> = {
  day,
  rain: {
    ...day,
    sea: '#2fada3',
    seaFar: '#50b3ab',
    tile: '#e97761',
    stone: '#f3deb0',
    rock: '#ecc592',
    tree: '#2f8f6c',
    sun: '#eef6f4',
    sunLevel: 0.75,
    sky: '#e6f6fb',
    skyLevel: 2.95,
    doorGlow: 4,
  },
  night: {
    sea: '#21205f',
    seaFar: '#2b2966',
    tile: '#742f68',
    tileVariation: 0.06,
    grout: '#4d2f63',
    stone: '#84659c',
    rock: '#68497f',
    tree: '#26286d',
    trunk: '#2a1b3d',
    doorFrame: '#9a7fc0',
    print: '#35203f',
    sun: '#d6ccf4',
    sunLevel: 1.0,
    sky: '#d2ccf4',
    ground: '#927ab4',
    skyLevel: 2.15,
    doorPool: 0.75,
    doorGlow: 9,
    coatGlow: 0.16,
    wallFace: '#c4e2d8',
    wallFaceAlpha: 0.72,
    wallTop: '#ffffff',
    wallShadow: 0.25,
  },
};
