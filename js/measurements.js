// All sizes in metres. Sources and trust levels: docs/measurements.md
// Bearings are degrees clockwise from north. North is -Z, east is +X.

export const LOW = { r: 18.29, h: 1.30 };                 // lower platform
export const UP = { r: 12.19, h: 1.60 };                  // upper platform, height above the lower
export const Y1 = LOW.h;                                  // lower floor level
export const Y2 = LOW.h + UP.h;                           // upper floor level

export const DOORS = [0, 90, 180, 270];

export const STAIR = { risers: 8, rise: 0.20, tread: 0.34, clear: 2.15, rail: 0.38, r0: 12.45 };
export const MOON = { r: 1.42, thick: 0.10 };
export const GUARD = { w: 0.66, h: 1.50 };

export const PORCH = {
  wide: { half: 3.75, r1: 21.45 },
  narrow: { half: 2.25, r1: 23.30 },
  risers: 6, tread: 0.32, wall: 0.55, pillar: 2.4,
};

export const RING = {
  outer: { n: 32, r: 11.95, first: 7.5, step: 75 / 7, per: 8, h: 2.40, hBroken: 1.72 },
  middle: { n: 20, r: 8.30, first: 10, step: 17.5, per: 5, h: 4.90 },
  inner: { n: 16, r: 5.15, first: 17, step: 56 / 3, per: 4, h: 5.20 },
};

export const PARAPET = { h: 0.82, rIn: 11.78, rOut: 12.02 };

export const WALL = { rOut: 11.60, rIn: 10.84, h: 3.72, doorHalf: 1.17, doorTop: 2.62 };

export const STUPA = { r: 4.215, rDrum: 3.65, rDome: 3.10, tier1: 0.80, tier2: 1.55, today: 3.22 };

export const SEAT = { w: 2.4, d: 1.5, h: 0.86, r: 4.80 };
export const BUDDHA = 1.5;

// Surviving top of the brick wall, [bearing, height]. Read by eye from photos; approximate.
export const WALL_TODAY = [
  [[5.8, .9], [8.4, .95], [9, 2.6], [10.5, 3.72], [78, 3.72], [80, 3.1], [82, 1], [84.2, .9]],
  [[95.8, .9], [98, 1], [99, 3.2], [101, 3.72], [160, 3.72], [163, 3.2], [167, 1.6], [171, .95], [174.2, .9]],
  [[185.8, .9], [192, .95], [194, 2.4], [200, 3.1], [206, 2.6], [212, 1.5], [222, 1.1], [232, 1.3],
    [240, 2.2], [246, 3], [255, 3.4], [259, 2.2], [262, .95], [264.2, .9]],
  [[275.8, .9], [279, .95], [280, 3], [283, 3.72], [322, 3.72], [326, 3.2], [330, 2.4], [338, 2.2],
    [341, 3.3], [345, 3.72], [350, 3.6], [351.2, 2.4], [352, .9], [354.2, .9]],
];

// How sure we are of each part.
export const EVIDENCE = {
  place: { color: '#1f8a8c', label: 'Survives in place' },
  reset: { color: '#a5d8bd', label: 'Original stone, put back in 1906–07' },
  infer: { color: '#f0b429', label: 'Worked out from remains or a similar site' },
  imagine: { color: '#d6336c', label: 'Imagined' },
};
