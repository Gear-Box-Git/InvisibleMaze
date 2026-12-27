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
  /** Other colours for some of the trees. */
  trees?: readonly string[];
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

const night: Theme = {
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
  night,
  // Late summer light, trees turning.
  autumn: {
    ...day,
    sea: '#2a9c93',
    seaFar: '#58a89f',
    tile: '#e2694a',
    stone: '#f8dca6',
    rock: '#f0b877',
    tree: '#d98a2b',
    trees: ['#c8552f', '#e0a83a', '#8d9a45'],
    sun: '#ffe7c0',
  },
  // A cold morning: pale stone, snow on the trees.
  frost: {
    ...day,
    sea: '#3c94a8',
    seaFar: '#6fb1bf',
    tile: '#dd7f74',
    grout: '#e3b8a6',
    stone: '#eef0ee',
    rock: '#dfe8ec',
    tree: '#7fb5b0',
    trees: ['#a9cfcf', '#5f9f9c'],
    trunk: '#6b4a4c',
    print: '#7a4350',
    sun: '#fff4ea',
    sunLevel: 1.3,
    sky: '#e2f0ff',
    ground: '#e6d6d6',
    skyLevel: 2.2,
    wallFace: '#d8eef4',
    wallFaceAlpha: 0.62,
    wallShadow: 0.36,
  },
  // The sun is going down.
  dusk: {
    ...day,
    sea: '#3f8a93',
    seaFar: '#8e97a8',
    tile: '#e0664f',
    grout: '#c9786a',
    stone: '#f3c9a4',
    rock: '#dd9f86',
    tree: '#4c6d72',
    trees: ['#5d5f7c'],
    trunk: '#5b2f3b',
    sun: '#ffc796',
    sunLevel: 1.8,
    sky: '#f0dcf2',
    ground: '#e0a392',
    skyLevel: 1.95,
    doorPool: 0.45,
    doorGlow: 5,
  },
  // A sheltered lagoon.
  pond: {
    ...day,
    sea: '#1f9a86',
    seaFar: '#5fb59a',
    stone: '#f3e6b8',
    rock: '#dcc993',
    tree: '#4aa35c',
    trees: ['#2f8a63', '#7fb651'],
  },
  // Deep night between old trees.
  glade: {
    ...night,
    sea: '#17395a',
    seaFar: '#1f4763',
    tile: '#6b3560',
    grout: '#3f3559',
    stone: '#6f6f94',
    rock: '#4b5a78',
    tree: '#1d4d58',
    trees: ['#24435f', '#1b5a50'],
    sun: '#c6e4e6',
    sky: '#c4dcf0',
    ground: '#6f87a4',
    skyLevel: 2,
  },
  // Full moon.
  moon: {
    ...night,
    sea: '#2a3580',
    seaFar: '#46519c',
    tile: '#80407f',
    grout: '#5b4683',
    stone: '#a08fc4',
    rock: '#8478ad',
    tree: '#35449a',
    trees: ['#4a3d8c'],
    sun: '#e6e8ff',
    sunLevel: 1.35,
  },
};
