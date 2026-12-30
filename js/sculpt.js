// Carved figures, built as smooth blended volumes and then turned into meshes.
// They are simplified stand-ins for the real carvings.
import * as THREE from 'three';

const { min, max, hypot, abs, sin, cos, atan2, PI } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = hypot(a, b, c);
  const k1 = hypot(a / rx, b / ry, c / rz);
  return k1 < 1e-6 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return hypot(px - dx * h, py - dy * h, pz - dz * h) - (ra + (rb - ra) * h);
};
const bx = (x, y, z, cx, cy, cz, hx, hy, hz, r = 0) => {
  const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r;
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r;
};
const blend = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * .25;
};

// Surface nets: a compact way to mesh a volume.
export function mesh(f, lo, hi, step) {
  const nx = Math.ceil((hi[0] - lo[0]) / step) + 1, ny = Math.ceil((hi[1] - lo[1]) / step) + 1,
    nz = Math.ceil((hi[2] - lo[2]) / step) + 1;
  const v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++)
    v[q] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [], c = new Float32Array(8);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let q = 0; q < 8; q++) {
      c[q] = v[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
      if (c[q] < 0) mask |= 1 << q;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      n++;
    }
    const x = lo[0] + (i + sx / n) * step, y = lo[1] + (j + sy / n) * step, z = lo[2] + (k + sz / n) * step;
    id[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const e = step * .5, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z),
      gz = f(x, y, z + e) - f(x, y, z - e), l = hypot(gx, gy, gz) || 1;
    nor.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c2, d, flip) => {
    if (a < 0 || b < 0 || c2 < 0 || d < 0) return;
    flip ? idx.push(a, c2, b, a, d, c2) : idx.push(a, b, c2, a, c2, d);
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (j && k && s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (i && k && s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (i && j && s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  return g;
}

// Seated Buddha in meditation, 1.5 m high, facing +z.
function buddhaVolume(x, y, z) {
  const m = abs(x), sgn = x < 0 ? -1 : 1;
  let legs = cap(m, y, z, .14, .24, -.05, .5, .215, .17, .15, .115);
  legs = blend(legs, cap(m, y, z, .5, .2, .19, .1, .18, .33, .105, .075), .06);
  legs = blend(legs, cap(x, y, z, .28, .235, .28, -.16, .25, .34, .07, .05), .04);
  let body = ell(x, y, z, 0, .3, -.06, .25, .16, .19);
  body = blend(body, ell(x, y, z, 0, .56, -.05, .185, .25, .135), .1);
  body = blend(body, ell(x, y, z, 0, .83, -.05, .245, .19, .145), .1);
  body = blend(body, cap(m, y, z, 0, .97, -.06, .275, .95, -.06, .085, .085), .08);
  body = blend(body, cap(x, y, z, 0, .98, -.05, 0, 1.13, -.03, .083, .075), .05);
  let arm = cap(m, y, z, .335, .93, -.06, .4, .56, -.03, .085, .07);
  arm = blend(arm, cap(m, y, z, .4, .56, -.03, .1, .36, .27, .066, .045), .05);
  let head = ell(x, y, z, 0, 1.262, -.012, .124, .15, .134);
  head = blend(head, ell(x, y, z, 0, 1.18, .035, .075, .07, .075), .05);
  head = blend(head, ell(x, y, z, 0, 1.405, -.03, .055, .05, .055), .035);
  head = blend(head, cap(x, y, z, 0, 1.285, .112, 0, 1.225, .137, .011, .019), .018);
  head = blend(head, ell(x, y, z, 0, 1.165, .108, .036, .012, .012), .014);
  head = blend(head, cap(m, y, z, .022, 1.295, .114, .08, 1.3, .083, .008, .007), .014);
  head = blend(head, ell(m, y, z, .05, 1.268, .098, .027, .011, .014), .01);
  const ear = ell(m, y, z, .124, 1.215, -.015, .014, .088, .032);
  const hands = ell(x, y, z, .01 * sgn, .345, .32, .135, .032, .075);
  let d = blend(body, legs, .07);
  d = blend(d, arm, .045);
  d = blend(d, hands, .03);
  d = blend(d, head, .025);
  d = blend(d, ear, .012);
  // The edge of the robe, crossing from the left shoulder.
  const robe = abs((x * .77 - (y - .74) * .64)) - .008;
  if (y > .42 && y < 1 && z > 0) d -= .007 * clamp(1 - robe / .012, 0, 1);
  return min(d, bx(x, y, z, 0, .045, .08, .62, .05, .36, .012));
}

export const buddha = (part = 'whole') => {
  const f = part === 'whole' ? buddhaVolume
    : (x, y, z) => {
      // Only the lap, the hands and a stump of the body survive.
      const stump = bx(x, y, z, -.03, .5, -.05, .24, .17, .13, .05);
      return max(blend(buddhaVolume(x, y, z), stump, .05), y - (.585 + x * .16 + .018 * sin(x * 23) + .014 * cos(z * 31 + x * 9)));
    };
  return mesh(f, [-.72, -.03, -.34], [.72, part === 'whole' ? 1.52 : .72, .5], .0175);
};

// Frieze lion, one paw raised. About 0.34 m high, back against z = 0.
export const lion = () => mesh((x, y, z) => {
  let d = ell(x, y, z, 0, .135, .02, .062, .1, .05);
  const curl = .007 * cos(atan2(y - .245, x) * 13);
  d = blend(d, ell(x, y, z, 0, .245, .022, .098 + curl, .09 + curl, .036), .025);
  d = blend(d, ell(x, y, z, 0, .25, .055, .05, .05, .04), .015);
  d = blend(d, ell(x, y, z, 0, .232, .092, .026, .02, .022), .015);
  d = blend(d, cap(abs(x), y, z, .045, .1, .03, .078, .012, .035, .028, .022), .02);
  d = blend(d, cap(x, y, z, .055, .185, .03, .13, .235, .045, .022, .02), .02);
  d = blend(d, cap(x, y, z, -.055, .17, .03, -.105, .09, .05, .022, .02), .02);
  d = blend(d, cap(x, y, z, -.06, .05, .01, -.14, .13, .015, .013), .012);
  return blend(d, cap(x, y, z, -.14, .13, .015, -.125, .22, .015, .013, .02), .012);
}, [-.18, -.02, 0], [.18, .35, .135], .019);

// Frieze dwarf (gana), dancing. About 0.27 m high.
export const dwarf = (step = .018) => mesh((x, y, z) => {
  let d = ell(x, y, z, 0, .105, .03, .062, .058, .05);
  d = blend(d, ell(x, y, z, 0, .205, .03, .048, .05, .045), .012);
  d = blend(d, cap(x, y, z, .03, .07, .03, .09, .055, .045, .026, .02), .015);
  d = blend(d, cap(x, y, z, .09, .055, .045, .065, .005, .04, .02, .018), .015);
  d = blend(d, cap(x, y, z, -.03, .07, .03, -.055, .005, .04, .026, .02), .015);
  d = blend(d, cap(x, y, z, .05, .145, .03, .115, .13, .04, .017), .015);
  d = blend(d, cap(x, y, z, .115, .13, .04, .115, .21, .045, .016), .012);
  d = blend(d, cap(x, y, z, -.05, .145, .03, -.11, .1, .04, .017), .015);
  return blend(d, cap(x, y, z, -.11, .1, .04, -.05, .085, .075, .016), .012);
}, [-.15, -.03, 0], [.15, .275, .115], step);

// Guardstone: arched slab with a cobra-hooded king, a pot in one hand and a stem in the other.
export const guardstone = (w = .66, h = 1.5) => {
  const hw = w / 2;
  return mesh((x, y, z) => {
    const arch = (ix, top) => {
      const c = top - ix;
      return y > c ? hypot(x, y - c) - ix : max(abs(x) - ix, -y);
    };
    let slab = max(arch(hw, h), abs(z) - .1);
    slab = max(slab, -max(arch(hw - .055, h - .055), .27 - y, .035 - z));
    const Y = y - .27;
    const lean = .02 * sin(Y * 4.5), X = x - lean;
    let k = ell(X, Y, z, 0, .47, .06, .075, .075, .05);
    k = blend(k, ell(X, Y, z, .01, .64, .06, .085, .12, .05), .05);
    k = blend(k, cap(X, Y, z, -.1, .72, .055, .11, .72, .055, .035), .03);
    k = blend(k, cap(X, Y, z, -.035, .45, .06, -.055, .05, .055, .052, .03), .03);
    k = blend(k, cap(X, Y, z, .04, .45, .06, .065, .05, .055, .052, .03), .03);
    k = blend(k, ell(X, Y, z, -.065, .02, .085, .035, .018, .045), .02);
    k = blend(k, ell(X, Y, z, .075, .02, .085, .035, .018, .045), .02);
    k = blend(k, ell(X, Y, z, 0, .84, .075, .046, .06, .05), .02);
    k = blend(k, cap(X, Y, z, 0, .89, .07, 0, 1.02, .06, .05, .012), .015);
    k = blend(k, cap(X, Y, z, .12, .72, .06, .2, .66, .075, .027), .02);
    k = blend(k, cap(X, Y, z, .2, .66, .075, .19, .8, .09, .024), .015);
    k = blend(k, ell(X, Y, z, .19, .87, .08, .06, .055, .045), .012);
    k = blend(k, ell(X, Y, z, .19, .98, .065, .05, .075, .03), .015);
    k = blend(k, cap(X, Y, z, -.12, .72, .06, -.17, .52, .08, .027), .02);
    k = blend(k, cap(X, Y, z, -.12, .36, .055, -.215, .92, .05, .012, .035), .012);
    // Cobra hood behind the head.
    for (let i = -3; i <= 3; i++) {
      const a = i * .42, r = .165;
      k = blend(k, ell(X, Y, z, sin(a) * r, .87 + cos(a) * r, .045, .04, .05, .025), .02);
    }
    k = blend(k, max(ell(X, Y, z, 0, .88, .035, .155, .16, .025), .74 - Y), .02);
    // Two dwarfs at his feet.
    for (const s of [-1, 1]) {
      const u = x - s * .205;
      k = min(k, blend(ell(u, Y, z, 0, .13, .055, .052, .065, .04), ell(u, Y, z, 0, .25, .06, .042, .048, .04), .015));
      k = min(k, cap(abs(u), Y, z, .025, .08, .06, .035, .0, .06, .024));
      k = min(k, cap(u, Y, z, s * .03, .19, .06, s * -.045, .28, .07, .016));
    }
    return blend(slab, k, .012);
  }, [-hw - .03, -.02, -.13], [hw + .03, h + .03, .155], .0135);
};

// Stair balustrade: a makara at the top whose trunk runs down into a scroll.
// x is thickness, z runs outward from the top of the stair, y is up.
export const balustrade = (run, rise, thick) => mesh((x, y, z) => {
  const t = abs(x) - thick / 2, end = run - .12;
  const flat = (a, b, r) => hypot(z - a, y - b) - r;
  const bar = (z0, y0, z1, y1, r0, r1) => cap(0, y, z, 0, y0, z0, 0, y1, z1, r0, r1);
  let s = bar(.35, rise + .02, end - .3, .46, .25, .22);
  s = blend(s, flat(end - .16, .36, .36), .1);
  s = blend(s, bar(.14, rise + .1, .36, rise + .14, .17, .2), .1);
  s = blend(s, bar(.34, rise + .3, .44, rise + .36, .08, .05), .06);
  // Solid below the slope.
  const slope = (y - (rise + .1) + (z - .3) * (rise - .35) / (end - .55));
  s = min(s, max(slope, -z, z - end, -y));
  s = max(s, -y, -z - .05);
  // Rounded along the top, as the real ones are.
  const soft = .15;
  let d = min(max(s, t) + soft, 0) + hypot(max(s + soft, 0), max(t + soft, 0)) - soft;
  const cz = z - (end - .16), cy = y - .36, r = hypot(cz, cy);
  if (r < .35 && r > .06) d += .022 * clamp(cos(r * 46 - atan2(cy, cz)) * 1.6, 0, 1) * clamp((.35 - r) * 14, 0, 1);
  return max(d, -y);
}, [-thick / 2 - .04, -.03, -.08], [thick / 2 + .04, rise + .5, run + .32], .026);

// Makara-headed water spout from the lower platform.
export const gargoyle = () => mesh((x, y, z) => {
  let d = cap(x, y, z, 0, 0, -.1, 0, .02, .2, .1, .1);
  d = blend(d, ell(x, y, z, 0, .05, .24, .1, .08, .1), .04);
  d = blend(d, cap(x, y, z, 0, .08, .3, 0, .2, .42, .045, .025), .03);
  d = max(d, -cap(x, y, z, 0, -.03, .25, 0, -.03, .5, .045));
  return min(d, ell(abs(x), y, z, .075, .1, .22, .022, .022, .022));
}, [-.15, -.16, -.24], [.15, .27, .5], .024);

export { PI };
