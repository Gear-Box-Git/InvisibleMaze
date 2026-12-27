/**
 * Where the places lie on the world map, x right and z towards the viewer, for wide and for tall screens.
 * On tall screens the rows lean to the right, because the camera looks from the left.
 */
export const WORLD: Readonly<Record<string, { wide: readonly [number, number]; tall: readonly [number, number] }>> = {
  'first-steps': { wide: [0, 1.2], tall: [-1.7, 0.2] },
  courtyard: { wide: [3.6, -0.2], tall: [1.7, -0.2] },
  rain: { wide: [8, -2.8], tall: [-1.2, -4.3] },
  bells: { wide: [7.4, 2.2], tall: [1.8, -4.7] },
  wind: { wide: [6.4, 7.0], tall: [4.8, -5.1] },
  night: { wide: [12, -2.0], tall: [0.6, -9.0] },
  cat: { wide: [11.6, 3.3], tall: [3.6, -9.4] },
  frost: { wide: [10.6, 8.4], tall: [6.6, -9.8] },
  fireflies: { wide: [16, 0.7], tall: [3.7, -13.9] },
  pools: { wide: [15.2, 7.3], tall: [7.1, -14.3] },
  lilies: { wide: [20, 2.2], tall: [5.4, -18.6] },
  gates: { wide: [19.2, 8.5], tall: [8.8, -19.0] },
  far: { wide: [23.4, 6.5], tall: [8.9, -23.5] },
};
