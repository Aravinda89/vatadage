// A small toolkit for carving in code. A Solid is a list of simple shapes that melt into
// each other; mesh() turns it into triangles. No three.js here, so it can run in a background thread.

const { min, max, abs, sin, cos, sqrt } = Math;
// Much faster than Math.hypot, which matters here: this runs millions of times.
export const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;

const ADD = 0, CUT = 1, MARK = 2;
const WORLD = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0], s: 1 };

function turned([a, b, c], flip) {
  const ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c), f = flip ? -1 : 1;
  return [cc * cb * f, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa,
    sc * cb * f, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa,
    -sb * f, cb * sa, cb * ca];
}
const times = (a, b) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]));
const toWorld = ({ m, t, s }, [x, y, z]) => [
  t[0] + s * (m[0] * x + m[1] * y + m[2] * z), t[1] + s * (m[3] * x + m[4] * y + m[5] * z), t[2] + s * (m[6] * x + m[7] * y + m[8] * z)];

// A smooth line through a few points.
export function curve(p, per = 5) {
  const out = [], at = i => p[clamp(i, 0, p.length - 1)];
  for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < per; j++) {
    const t = j / per, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    out.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
      (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  out.push([...p.at(-1)]);
  return out;
}

function run(ops, x, y, z) {
  let d = 1e3;
  for (let i = 0; i < ops.length; i++) {
    const o = ops[i];
    // Skip a shape that is too far away to change the answer.
    const u = x - o.cx, v = y - o.cy, w = z - o.cz, far = o.r + (o.mode === MARK ? 0 : o.mode === ADD ? d + o.k : o.k - d);
    if (far <= 0 || u * u + v * v + w * w > far * far) continue;
    const m = o.m, X = x - o.x, Y = y - o.y, Z = z - o.z, q = o.i;
    const e = o.f((m[0] * X + m[3] * Y + m[6] * Z) * q, (m[1] * X + m[4] * Y + m[7] * Z) * q, (m[2] * X + m[5] * Y + m[8] * Z) * q, (far - o.r) * q) * o.s;
    if (o.mode === MARK) { d -= e; continue; }
    const k = o.k;
    if (o.mode === ADD) {
      const h = k - abs(d - e);
      d = (d < e ? d : e) - (h > 0 ? h * h / (4 * k) : 0);
    } else {
      const h = k - abs(d + e);
      d = (d > -e ? d : -e) + (h > 0 ? h * h / (4 * k) : 0);
    }
  }
  return d;
}

export class Solid {
  constructor() { this.ops = []; this.frame = WORLD; this.mode = ADD; }

  // Work in a moved, turned, scaled or mirrored space.
  within({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1, flip = false }, draw) {
    const keep = this.frame;
    this.frame = { m: times(keep.m, turned(rot, flip)), t: toWorld(keep, at), s: keep.s * scale };
    draw(this);
    this.frame = keep;
    return this;
  }
  both(draw) { draw(1); return this.within({ flip: true }, () => draw(-1)); }
  carve(draw) { this.mode = CUT; draw(); this.mode = ADD; return this; }

  shape(f, c, r, k = .008, mode = this.mode) {
    const { m, t, s } = this.frame, [cx, cy, cz] = toWorld(this.frame, c);
    this.ops.push({ f, m, x: t[0], y: t[1], z: t[2], s, i: 1 / s, k: k * s, mode, cx, cy, cz, r: r * s });
    return this;
  }

  ell(c, r, k, rot) {
    const [a, b, d] = r, small = min(a, b, d);
    const f = (x, y, z) => {
      const X = x / a, Y = y / b, Z = z / d, k0 = sqrt(X * X + Y * Y + Z * Z), k1 = hypot(X / a, Y / b, Z / d);
      return k1 < 1e-6 ? -small : k0 * (k0 - 1) / k1;
    };
    return this.within({ at: c, rot }, () => this.shape(f, [0, 0, 0], max(a, b, d), k));
  }
  box(c, h, round, k, rot) {
    const f = (x, y, z) => {
      const a = abs(x) - h[0] + round, b = abs(y) - h[1] + round, d = abs(z) - h[2] + round;
      return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - round;
    };
    return this.within({ at: c, rot }, () => this.shape(f, [0, 0, 0], hypot(...h), k));
  }
  // A ring lying flat, like a bracelet around the y axis.
  ring(c, r, thick, k, rot, squash = 1) {
    const f = (x, y, z) => hypot(hypot(x, z / squash) - r, y) - thick;
    return this.within({ at: c, rot }, () => this.shape(f, [0, 0, 0], (r + thick) * max(1, squash), k));
  }
  cap(a, b, ra, rb, k) { return this.tube([a, b], [ra, rb ?? ra], k, true); }

  // A rounded cord through points. r is one radius, [start, end], or a function of 0..1.
  tube(points, r, k, exact = false) {
    const p = exact ? points : curve(points), n = p.length;
    const size = typeof r === 'function' ? r : Array.isArray(r) ? t => mix(r[0], r[1], t) : () => r;
    const R = p.map((_, i) => size(i / (n - 1)));
    const lo = [0, 1, 2].map(q => min(...p.map(v => v[q]))), hi = [0, 1, 2].map(q => max(...p.map(v => v[q])));
    let seg = [];
    for (let i = 0; i < n - 1; i++) {
      const d = [0, 1, 2].map(q => p[i + 1][q] - p[i][q]);
      seg.push(...p[i], ...d, 1 / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] + 1e-12), R[i], R[i + 1] - R[i]);
    }
    // Spheres round every few pieces, to pass over the far ones quickly.
    const balls = [];
    for (let i = 0; i < n - 1; i += 4) {
      const q = p.slice(i, i + 5), c = [0, 1, 2].map(a => q.reduce((t, v) => t + v[a], 0) / q.length);
      balls.push(...c, max(...q.map((v, j) => hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]) + R[i + j])));
    }
    seg = Float64Array.from(seg);
    // Only distances under limit matter to the caller.
    const f = (x, y, z, limit) => {
      let best = limit;
      for (let b = 0; b < balls.length; b += 4) {
        const bx = x - balls[b], by = y - balls[b + 1], bz = z - balls[b + 2], br = best + balls[b + 3];
        if (br <= 0 || bx * bx + by * by + bz * bz > br * br) continue;
        for (let i = b * 9, end = min(seg.length, i + 36); i < end; i += 9) {
          const X = x - seg[i], Y = y - seg[i + 1], Z = z - seg[i + 2], a = seg[i + 3], e = seg[i + 4], c = seg[i + 5];
          let h = (X * a + Y * e + Z * c) * seg[i + 6];
          h = h < 0 ? 0 : h > 1 ? 1 : h;
          const u = X - a * h, v = Y - e * h, w = Z - c * h, d2 = u * u + v * v + w * w, r = seg[i + 7] + seg[i + 8] * h, far = best + r;
          if (far > 0 && d2 < far * far) best = sqrt(d2) - r;
        }
      }
      return best;
    };
    return this.shape(f, lo.map((v, q) => (v + hi[q]) / 2), hypot(...lo.map((v, q) => hi[q] - v)) / 2 + max(...R), k);
  }

  // How far forward the stone comes at x, y.
  front(x, y, from = .6) {
    const { m, s } = this.frame;
    for (let z = from, i = 0; i < 90; i++) {
      const d = run(this.ops, ...toWorld(this.frame, [x, y, z])) / s;
      if (d < 4e-4 || z < -.6) return z;
      z -= max(d * .85, 2e-4);
    }
    return 0;
  }
  on(points, lift = 0, from) { return points.map(([x, y]) => [x, y, this.front(x, y, from) + lift]); }

  // A cord laid over whatever is already carved: a hem, a fold, a necklace. In carve(), a groove.
  strand(points, r, k = .004, lift = 0, from) {
    return this.tube(this.on(curve(points), lift, from), r, k, true);
  }
  beads(points, n, r, k = .002, lift = 0, from) {
    const p = this.on(curve(points, 8), lift, from), far = [0];
    for (let i = 1; i < p.length; i++) far.push(far[i - 1] + hypot(...p[i].map((v, q) => v - p[i - 1][q])));
    for (let j = 0; j < n; j++) {
      const d = far.at(-1) * (n > 1 ? j / (n - 1) : .5);
      let i = 1;
      while (i < far.length - 1 && far[i] < d) i++;
      const t = (d - far[i - 1]) / (far[i] - far[i - 1] || 1);
      this.ell(p[i - 1].map((v, q) => mix(v, p[i][q], t)), [r, r, r], k);
    }
    return this;
  }
  // Raise the surface by f(x, y, z) metres near c. It fades out at the edge.
  mark(c, r, f) {
    return this.shape((x, y, z) => {
      const X = x - c[0], Y = y - c[1], Z = z - c[2], e = 1 - (X * X + Y * Y + Z * Z) / (r * r);
      return e <= 0 ? 0 : f(x, y, z) * min(1, e * 4);
    }, c, r, 0, MARK);
  }
  // Press a soft hollow into the surface.
  dent(c, r, depth) {
    return this.shape((x, y, z) => {
      const e = 1 - ((x - c[0]) / r[0]) ** 2 - ((y - c[1]) / r[1]) ** 2 - ((z - c[2]) / r[2]) ** 2;
      return e <= 0 ? 0 : -depth * e * e;
    }, c, max(...r), 0, MARK);
  }
  // Keep only what lies inside f.
  trim(f, k = .004) { return this.shape((x, y, z) => -f(x, y, z), [0, 0, 0], 1e6, k, CUT); }
}

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

// Turns a Solid, or a plain distance function, into triangles (surface nets).
// uv.x records how open each point is (0 in a deep hollow) and uv.y how sharp an edge it is on.
// hole: a box to leave out, so that a finer mesh can fill it.
export function mesh(solid, lo, hi, step, { hole, shade = .03 } = {}) {
  const [nx, ny, nz] = lo.map((v, q) => Math.ceil((hi[q] - v) / step) + 1);
  const v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  const plain = typeof solid === 'function', B = 5, reach = step * (B + 1) * .87;
  const bx = Math.ceil(nx / B), by = Math.ceil(ny / B), near = [], busy = [];
  // Creases sharper than the mesh can show would come out jagged, so ease them a little.
  const ease = step * .9, all = plain ? null : solid.ops.map(({ f, m, x, y, z, s, i, k, mode, cx, cy, cz, r }) => ({ f, m, x, y, z, s, i, k: max(k, ease), mode, cx, cy, cz, r }));
  // Work block by block, with only the shapes that matter there, and skip blocks far from the surface.
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const c = [lo[0] + (I + B / 2 - .5) * step, lo[1] + (J + B / 2 - .5) * step, lo[2] + (K + B / 2 - .5) * step];
    const ops = plain ? null : all.filter(o => hypot(c[0] - o.cx, c[1] - o.cy, c[2] - o.cz) - o.r < reach + max(o.k, shade));
    near.push(ops);
    const f = plain ? solid : (x, y, z) => run(ops, x, y, z), d = f(...c), skip = abs(d) > reach * 1.5;
    if (!skip) busy.push([I, J, K]);
    for (let k = K; k < min(nz, K + B); k++) for (let j = J; j < min(ny, J + B); j++) for (let i = I; i < min(nx, I + B); i++)
      v[at(i, j, k)] = skip ? d : f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], uv = [], idx = [], c = new Float32Array(8);
  const cells = visit => {
    for (const [I, J, K] of busy) for (let k = K; k < min(nz - 1, K + B); k++) for (let j = J; j < min(ny - 1, J + B); j++)
      for (let i = I; i < min(nx - 1, I + B); i++) visit(i, j, k);
  };
  cells((i, j, k) => {
    let bits = 0;
    for (let q = 0; q < 8; q++) {
      c[q] = v[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
      if (c[q] < 0) bits |= 1 << q;
    }
    if (bits === 0 || bits === 255) return;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      n++;
    }
    const x = lo[0] + (i + sx / n) * step, y = lo[1] + (j + sy / n) * step, z = lo[2] + (k + sz / n) * step;
    if (hole && x > hole[0][0] && x < hole[1][0] && y > hole[0][1] && y < hole[1][1] && z > hole[0][2] && z < hole[1][2]) return;
    id[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const ops = near[(i / B | 0) + bx * ((j / B | 0) + by * (k / B | 0))], f = plain ? solid : (a, b, d) => run(ops, a, b, d);
    const e = step * .55;
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = hypot(gx, gy, gz) || 1;
    gx /= l; gy /= l; gz /= l;
    nor.push(gx, gy, gz);
    const out = h => clamp(f(x + gx * h, y + gy * h, z + gz * h) / h, -1, 1), t = shade * .3;
    uv.push(clamp(.5 * out(t) + .5 * out(shade), 0, 1), clamp(1 - out(-t), 0, 1));
  });
  const quad = (a, b, c2, d, flip) => {
    if (a < 0 || b < 0 || c2 < 0 || d < 0) return;
    flip ? idx.push(a, c2, b, a, d, c2) : idx.push(a, b, c2, a, c2, d);
  };
  cells((i, j, k) => {
    const s = v[at(i, j, k)] < 0;
    if (j && k && s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (i && k && s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (i && j && s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  });
  return { position: new Float32Array(pos), normal: new Float32Array(nor), uv: new Float32Array(uv), index: new Uint32Array(idx) };
}

// Several meshes as one.
export function join(list) {
  const out = {};
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    out[name] = new Float32Array(list.reduce((n, g) => n + g[name].length, 0));
    list.reduce((n, g) => (out[name].set(g[name], n), n + g[name].length), 0);
  }
  out.index = new Uint32Array(list.reduce((n, g) => n + g.index.length, 0));
  let at = 0, base = 0;
  for (const g of list) {
    for (let i = 0; i < g.index.length; i++) out.index[at++] = g.index[i] + base;
    base += g.position.length / 3;
  }
  return out;
}
