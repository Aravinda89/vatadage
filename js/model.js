// Builds the monument from the numbers in measurements.js.
// build('today') is the ruin; build('orig') is the building when new.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOW, Y1, Y2, DOORS, STAIR, MOON, PORCH, RING, WALL, WALL_TODAY, STUPA, SEAT } from './measurements.js';
import { Builder, box, clip, place, rad, seeded, sweep } from './geo.js';
import { JOBS } from './sculpt.js';
import { material } from './materials.js';

const carved = {};

function keep(name, shapes) {
  carved[name] = {};
  for (const [level, { index, position, normal, uv }] of Object.entries(shapes)) {
    const g = carved[name][level] = new THREE.BufferGeometry();
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
}

// Shares the carving between background threads.
const inBackground = (names, q, done) => new Promise((resolve, reject) => {
  const queue = [...names], crew = [], fail = why => { clearTimeout(patience); crew.forEach(w => w.terminate()); reject(why); };
  const patience = setTimeout(() => fail(new Error('No answer from the background threads')), 5000);
  let left = names.length;
  for (let i = Math.min(left, 6, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)); i > 0; i--) {
    const w = new Worker(new URL('./carver.js', import.meta.url), { type: 'module' });
    crew.push(w);
    w.onerror = fail;
    w.onmessage = ({ data }) => {
      clearTimeout(patience);
      if (data.name) { done(data.name, data.shapes); left--; }
      if (!left) { crew.forEach(x => x.terminate()); resolve(); }
      else if (queue.length) w.postMessage({ name: queue.shift(), q });
    };
  }
});

// The slow part, done once. tick reports how much is finished.
export async function carveAll(tick, q) {
  const names = Object.keys(JOBS), missing = () => names.filter(n => !carved[n]);
  const done = (name, shapes) => { keep(name, shapes); tick(1 - missing().length / names.length); };
  try { await inBackground(names, q, done); }
  catch { for (const n of missing()) { done(n, JOBS[n](q)); await tick(1 - missing().length / names.length); } }
}

const LOW_EDGE = [[17.9, 0], [18.62, 0], [18.62, .14], [18.5, .17], [18.5, .27], [18.42, .34], [18.24, .4], [18.24, .94],
  [18.36, .98], [18.42, 1.04], [18.5, 1.1], [18.5, 1.22], [18.42, 1.3], [17.9, 1.3]];
const UP_EDGE = [[11.5, 0], [12.8, 0], [12.8, .16], [12.7, .18], [12.7, .23], [12.76, .27], [12.76, .33], [12.66, .38], [12.42, .38],
  [12.42, .74], [12.6, .74], [12.66, .78], [12.66, .84], [12.58, .88], [12.4, .88], [12.4, 1.16], [12.58, 1.16], [12.66, 1.2],
  [12.72, 1.26], [12.72, 1.34], [12.5, 1.38], [12.28, 1.38], [12.28, 1.5], [12.19, 1.6], [11.5, 1.6]];
const W = WALL;
const WALL_FORM = [[W.rIn, 0], [W.rOut, 0], [W.rOut, 2.95], [W.rOut + .07, 3], [W.rOut + .07, 3.1], [W.rOut + .03, 3.13],
  [W.rOut + .03, 3.25], [W.rOut + .14, 3.32], [W.rOut + .14, 3.42], [W.rOut + .09, 3.45], [W.rOut + .09, 3.55],
  [W.rOut + .2, 3.62], [W.rOut + .2, W.h], [W.rIn, W.h]];
const STUPA_BASE = [[0, 0], [STUPA.r, 0], [STUPA.r, .12], [4.12, .16], [4.05, .2], [4.05, .56], [4.15, .62], [4.15, .77], [4.06, STUPA.tier1],
  [3.72, STUPA.tier1], [3.72, .9], [3.62, .96], [3.62, 1.32], [3.72, 1.38], [3.74, 1.49], [3.66, STUPA.tier2], [0, STUPA.tier2]];

const ringAngles = ring => DOORS.flatMap(d => Array.from({ length: ring.per }, (_, i) => d + ring.first + i * ring.step));

function chamfered(half, h, cut = .22) {
  const c = half * (1 - cut), s = new THREE.Shape();
  [[-half, -c], [-c, -half], [c, -half], [half, -c], [half, c], [c, half], [-c, half], [-half, c]]
    .forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

function capital(r, h) {
  const p = [[.40, 0], [.52, .06], [.52, .14], [.42, .2], [.46, .32], [.66, .5], [.9, .66], [1, .72], [1, .94], [.94, 1], [0, 1]];
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x * r, y * h)), 20);
}

function column(half, h, cap) {
  const parts = [chamfered(half, h - cap)];
  if (cap) parts.push(capital(half * 2.15, cap).translate(0, h - cap, 0).toNonIndexed());
  const foot = chamfered(half * 1.22, .12, .3);
  return mergeGeometries([...parts, foot]);
}

function halfDisc(r, thick) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI, false);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 60 });
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * r) + .5, 1 - p.getZ(i) / r);
  return g;
}

const disc = (r, y) => new THREE.CircleGeometry(r, 128).rotateX(-Math.PI / 2).translate(0, y, 0);

// Height of the surviving wall at a bearing, stepped like broken brickwork.
function wallHeights(points, step, random) {
  const out = [];
  const end = points[points.length - 1][0];
  for (let a = points[0][0]; a < end - 1e-6; a += step) {
    let i = 0;
    while (points[i + 1][0] < a + step / 2 && i < points.length - 2) i++;
    const [a0, h0] = points[i], [a1, h1] = points[i + 1];
    let h = h0 + (h1 - h0) * Math.min(1, Math.max(0, (a + step / 2 - a0) / (a1 - a0)));
    h = h > WALL.h - .02 ? WALL.h : Math.round((h + (random() - .5) * .26) / .058) * .058;
    const last = out[out.length - 1];
    if (last && Math.abs(last.h - h) < 1e-6) last.b = Math.min(a + step, end);
    else out.push({ a, b: Math.min(a + step, end), h });
  }
  return out;
}

function platforms(b) {
  b.add('stone|reset', sweep(LOW_EDGE, 0, 360, 0));
  b.add('paving|reset', disc(17.95, Y1 - .004));
  b.add('stone|reset', sweep(UP_EDGE, 0, 360, Y1));
  b.add('paving|reset', disc(11.6, Y2 - .004));

  // Two carved bands: lions below, dwarfs above, each figure between small pilasters.
  const n = 180, posts = [], figures = { lionSide: [], lionFront: [], lift: [], dance: [], rest: [] };
  for (let i = 0; i < n; i++) {
    const a = i * 360 / n + 1, off = Math.abs(((a + 45) % 90) - 45);
    if (off < 7.6) continue;
    figures[i % 3 === 1 ? 'lionFront' : 'lionSide'].push(place(12.42, Y1 + .385, a, [i % 4 < 2 ? 1 : -1, 1, 1]));
    figures[['dance', 'lift', 'rest', 'dance', 'rest'][i % 5]].push(place(12.4, Y1 + .885, a, [i % 4 < 2 ? 1 : -1, 1, 1]));
    posts.push(place(12.42, Y1 + .38, a + 1), place(12.4, Y1 + .88, a + 1, [1, .78, 1]));
  }
  for (const [name, at] of Object.entries(figures)) b.carve('carved|reset', carved[name], at, 7);
  const post = mergeGeometries([box(-.03, .03, 0, .36, -.02, .07), box(-.045, .045, .3, .36, -.02, .1), box(-.045, .045, 0, .05, -.02, .1)]);
  b.many('stone|reset', post, posts);
  b.many('stone|reset', carved.gargoyle.fine, [22, 45, 68, 112, 135, 158, 202, 225, 248, 292, 315, 338].map(a => place(18.4, 1.02, a, 1.1)));
}

function stairs(b, state) {
  const { risers, rise, tread, clear, rail, r0 } = STAIR, foot = r0 + (risers - 1) * tread, small = [], guards = [];
  const moon = halfDisc(MOON.r, MOON.thick);
  for (const d of DOORS) {
    const m = place(0, Y1, d);
    for (let k = 1; k <= risers; k++) {
      const z = r0 + (risers - k) * tread;
      b.add('stone|reset', box(-clear / 2, clear / 2, (k - 1) * rise, k * rise - .05, 11.7, z), m);
      b.add('stone|reset', box(-clear / 2, clear / 2, k * rise - .05, k * rise, 11.7, z + .035), m);
      for (let i = 0; i < 9; i++) small.push(place(z - .005, Y1 + (k - 1) * rise + (k === 1 ? .07 : .008), d, [(i + k) % 4 < 2 ? .52 : -.52, k === 1 ? .3 : .5, .6], (i - 4) * .226));
    }
    b.add('stone|reset', box(-1.32, 1.32, 0, .07, foot, foot + .16), m);
    for (const s of [-1, 1]) {
      b.add('stone|reset', carved.rail.fine, place(r0 - .15, Y1, d, 1, s * (clear + rail) / 2));
      guards.push(place(foot + .14, Y1, d, [-s, 1, 1], s * 1.44)); // the pot is held on the stair side
    }
    b.add('moon|reset', moon, place(foot + .16, Y1 + MOON.thick, d));
  }
  b.carve('carved|reset', carved.guard, guards, 9);
  stairDwarfs(b, small);
}

function stairDwarfs(b, list) {
  ['smallLift', 'smallRest', 'smallDance'].forEach((name, j) => b.carve('carved|reset', carved[name], list.filter((_, i) => (i * 7 + (i / 9 | 0)) % 3 === j), 6));
}

function porch(b, state, random) {
  const m = place(0, 0, 0), { wide, narrow, risers, tread, wall } = PORCH, rise = LOW.h / risers;
  const levels = [[.3, 0, .14], [.18, .14, .28], [.08, .28, .4], [-.04, .4, .94], [.1, .94, 1.04], [.2, 1.04, 1.22], [.12, 1.22, 1.298]];
  for (const [e, y0, y1] of levels) {
    b.add('stone|reset', box(-wide.half - e, wide.half + e, y0, y1, 17.4, wide.r1 + e), m);
    b.add('stone|reset', box(-narrow.half - e, narrow.half + e, y0, y1, 17.4, narrow.r1 + e), m);
  }
  b.add('paving|reset', box(-wide.half, wide.half, 1.29, 1.304, 17.7, wide.r1), m);
  b.add('paving|reset', box(-narrow.half, narrow.half, 1.29, 1.304, wide.r1 - .1, narrow.r1), m);
  const low = (x0, x1, z0, z1) => {
    b.add('stone|reset', box(x0, x1, 1.3, 1.3 + wall - .1, z0, z1), m);
    b.add('stone|reset', box(x0 - .05, x1 + .05, 1.3 + wall - .1, 1.3 + wall, z0 - .05, z1 + .05), m);
  };
  for (const s of [-1, 1]) {
    const side = (a, c, z0, z1) => low(Math.min(s * a, s * c), Math.max(s * a, s * c), z0, z1);
    side(3.3, 3.75, 18.7, wide.r1);
    side(2.2, 3.3, wide.r1 - .45, wide.r1);
    side(1.82, 2.25, wide.r1, narrow.r1);
    side(1.46, 1.82, narrow.r1 - .4, narrow.r1);
  }
  const spots = [[3.52, 18.95], [3.52, 21.22], [1.55, 18.95], [2.45, 21.22], [2.04, 22.2], [2.04, 23.05]];
  for (const s of [-1, 1]) for (const [x, z] of spots) {
    const base = x > 1.8 && !(x === 3.52 && z < 18.96) ? 1.3 + wall : 1.3, top = 1.3 + PORCH.pillar;
    if (state === 'today') {
      const h = (top - base) * (.62 + .42 * random());
      const g = chamfered(.15, h, .12).rotateZ((random() - .5) * .03);
      b.add('stone|reset', g, place(z, base, 0, 1, s * x));
    } else {
      b.add('stone|infer', column(.15, top + .25 - base, .36), place(z, base, 0, 1, s * x));
    }
  }
  const foot = narrow.r1 + .05 + (risers - 1) * tread, small = [];
  for (let k = 1; k <= risers; k++) {
    const z = narrow.r1 + .05 + (risers - k) * tread;
    b.add('stone|reset', box(-1.08, 1.08, (k - 1) * rise, k * rise - .05, 22.9, z), m);
    b.add('stone|reset', box(-1.08, 1.08, k * rise - .05, k * rise, 22.9, z + .035), m);
    if (k > 1 && k < risers) for (let i = 0; i < 10; i++) small.push(place(z - .005, (k - 1) * rise + .01, 0, [i % 2 ? .52 : -.52, .56, .6], (i - 4.5) * .205));
  }
  stairDwarfs(b, small);
  for (const s of [-1, 1]) b.add('stone|reset', carved.porchRail.fine, place(narrow.r1 - .1, 0, 0, 1, s * 1.27));
  b.add('stone|reset', halfDisc(1, .09), place(foot + .02, .09, 0));
  // Only the eastern of the two outer guardstones still stands.
  b.carve('carved|reset', carved.guard, [place(foot + .12, 0, 0, [.86, .9, .9], -1.42)], 6);
  if (state === 'orig') b.carve('carved|infer', carved.guard, [place(foot + .12, 0, 0, [-.86, .9, .9], 1.42)], 6);
}

function parapetAndColumns(b, state, random) {
  const ring = RING.outer, post = .82, gap = .62;
  const base = [[11.76, 0], [12.05, 0], [12.05, .07], [11.99, .11], [11.76, .11]];
  const panel = [[11.8, .11], [11.93, .11], [11.93, .66], [11.8, .66]];
  const pier = [[11.78, .11], [12, .11], [12, .66], [11.78, .66]];
  const rail = [[11.74, .66], [11.98, .66], [12.05, .71], [12.05, .78], [11.96, .82], [11.74, .82]];
  for (const d of DOORS) {
    for (let i = 0; i < ring.per - 1; i++) {
      const a0 = d + ring.first + i * ring.step + gap, a1 = a0 + ring.step - 2 * gap;
      b.add('stone|reset', sweep(base, a0, a1, Y2));
      b.add('stone|reset', sweep(rail, a0, a1, Y2));
      b.add('panel|reset', sweep(panel, a0 + post, a1 - post, Y2));
      b.add('stone|reset', sweep(pier, a0, a0 + post, Y2));
      b.add('stone|reset', sweep(pier, a1 - post, a1, Y2));
    }
    // Short returns beside each doorway.
    for (const [a0, a1] of [[d + 5.85, d + ring.first - gap], [d + 90 - ring.first + gap, d + 84.15]]) {
      b.add('panel|reset', sweep([[11.6, 0], [12, 0], [12, .7], [11.6, .7]], a0, a1, Y2));
      b.add('stone|reset', sweep([[11.58, .7], [12.05, .7], [12.05, .8], [11.98, .84], [11.58, .84]], a0, a1, Y2));
    }
  }
  const whole = column(.12, ring.h, .4), broken = chamfered(.13, ring.hBroken);
  const withCap = [], without = [];
  ringAngles(ring).forEach((a, i) => {
    const k = i % ring.per, kept = k < 2 || k > ring.per - 3;
    const m = place(11.98, Y2, a);
    if (state === 'today') m.multiply(new THREE.Matrix4().makeRotationZ((random() - .5) * .025))
      .multiply(new THREE.Matrix4().makeScale(1, kept ? 1 : .94 + random() * .1, 1));
    (kept ? withCap : without).push(m);
  });
  b.many('stone|reset', whole, withCap);
  b.many('stone|reset', broken, without);
  if (state === 'orig') {
    const top = mergeGeometries([chamfered(.12, ring.h - .4 - ring.hBroken).translate(0, ring.hBroken, 0),
      capital(.258, .4).translate(0, ring.h - .4, 0).toNonIndexed()]);
    b.many('stone|infer', top, without);
  }
}

function wall(b, state) {
  const random = seeded(11);
  for (const quarter of WALL_TODAY) {
    for (const { a, b: end, h } of wallHeights(quarter, .9, random)) {
      const low = h >= WALL.h ? WALL_FORM : clip(WALL_FORM, h);
      b.add(state === 'today' ? 'brick|place' : 'plaster|place', sweep(low, a, end, Y2));
      if (state === 'orig' && h < WALL.h) b.add('plaster|infer', sweep(clip(WALL_FORM, h, false), a, end, Y2));
    }
    if (state === 'orig') {
      const r = WALL.rIn;
      b.add('mural|imagine', sweep([[r - .03, 1.4], [r + .01, 1.4], [r + .01, 2.4], [r - .03, 2.4]], quarter[0][0], quarter.at(-1)[0], Y2));
    }
  }
  if (state !== 'orig') return;
  const { doorHalf: h, doorTop: t } = WALL;
  for (const d of DOORS) {
    b.add('plaster|infer', sweep(clip(WALL_FORM, t, false), d - 5.8, d + 5.8, Y2));
    const m = place(0, Y2, d);
    for (const s of [-1, 1]) {
      b.add('wood|imagine', box(Math.min(s * h, s * (h - .17)), Math.max(s * h, s * (h - .17)), 0, t, 10.9, 11.62), m);
      // Door leaves, folded back inside.
      b.add('wood|imagine', box(Math.min(s * h, s * (h - .07)), Math.max(s * h, s * (h - .07)), .04, t - .2, 9.85, 10.88), m);
    }
    b.add('wood|imagine', box(-h, h, t - .18, t + .02, 10.9, 11.66), m);
  }
}

function stupa(b, state) {
  if (state === 'today') {
    b.add('brick|place', sweep(STUPA_BASE, 0, 360, Y2));
    // The dome has lost its outer skin, so its brick courses show as small steps.
    const shape = [[3.1, 1.5], [3.13, 1.9], [3.07, 2.22], [2.82, 2.4], [2.5, 2.62], [2.05, 2.84], [1.5, 3.02], [.8, 3.17], [.3, STUPA.today]];
    const steps = [[0, 1.5], [3.1, 1.5], [3.13, 1.9], [3.07, 2.16]];
    for (let y = 2.16; y < STUPA.today - .07; y += .06) {
      const i = shape.findIndex(p => p[1] > y + .03), [r0, y0] = shape[i - 1], [r1, y1] = shape[i];
      const r = r0 + (r1 - r0) * (y + .03 - y0) / (y1 - y0);
      steps.push([r, y], [r, y + .06]);
    }
    steps.push([0, steps.at(-1)[1]]);
    b.add('brick|place', sweep(steps, 0, 360, Y2, .3));
    return;
  }
  b.add('plaster|place', sweep(STUPA_BASE, 0, 360, Y2));
  const dome = [[0, 1.5], [3.1, 1.5]];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18 * 1.36;
    dome.push([3.1 * Math.cos(t) + .16 * Math.sin(t * 2.3), STUPA.tier2 + .1 + 3.15 * Math.sin(t)]);
  }
  dome.push([0, dome.at(-1)[1]]);
  b.add('plaster|place', sweep(clip(dome, 2.22), 0, 360, Y2, .3));
  b.add('plaster|infer', sweep(clip(dome, 2.22, false), 0, 360, Y2, .3));
  const y = Y2 + 4.72;
  b.add('plaster|imagine', box(-.72, .72, y - .1, y + .1, -.72, .72));
  b.add('plaster|imagine', box(-.6, .6, y + .1, y + .72, -.6, .6));
  b.add('plaster|imagine', box(-.72, .72, y + .72, y + .86, -.72, .72));
  const spire = [[0, .86], [.44, .86]];
  for (let i = 0; i < 9; i++) { const r = .43 * (1 - i / 10.5); spire.push([r + .035, .92 + i * .19], [r + .035, 1.0 + i * .19], [r - .02, 1.06 + i * .19]); }
  spire.push([.05, 2.7], [0, 2.72]);
  b.add('plaster|imagine', sweep(spire, 0, 360, y, .1));
  b.add('gold|imagine', sweep([[0, 2.68], [.09, 2.68], [.15, 2.82], [.12, 2.96], [.04, 3.06], [.03, 3.3], [0, 3.36]], 0, 360, y, .06));
}

function statues(b, state) {
  const seat = [[1.2, .75, 0, .1], [1.12, .69, .1, .21], [1.02, .61, .21, .3], [1.07, .65, .3, .41], [.82, .47, .41, .68], [.97, .57, .68, .73], [1.1, .67, .73, SEAT.h]];
  for (const d of DOORS) {
    const m = place(SEAT.r, Y2, d);
    for (const [w, z, y0, y1] of seat) b.add('stone|place', box(-w, w, y0, y1, -z, z), m);
    const at = place(SEAT.r + .02, Y2 + SEAT.h, d);
    // Today only the lap survives on the east, and the north statue shows where it was mended.
    const now = { 0: 'cracked', 90: 'lap' }[d] ?? 'buddha';
    b.carve(state === 'orig' && d === 90 ? 'carved|infer' : 'carved|place', carved[state === 'today' ? now : 'buddha'], [at], 9);
  }
}

function innerColumns(b, state) {
  if (state === 'today') {
    for (const [a, h] of [[17, 1.05], [73, 1], [287, .75], [107, .3], [163, .35], [197, .3], [343, .25]])
      b.add('stone|place', chamfered(.15, h, .15), place(RING.inner.r, Y2, a));
    return;
  }
  for (const ring of [RING.middle, RING.inner])
    b.many('stone|infer', column(.16, ring.h, .5), ringAngles(ring).map(a => place(ring.r, Y2, a)));
}

function fallenStones(b, random) {
  for (let i = 0; i < 17; i++) {
    const a = 24 + random() * 44 + 90 * Math.floor(random() * 4), s = .3 + random() * .35;
    const g = box(-s, s, 0, .3 + random() * .28, -.22 - random() * .15, .22).rotateY(random() * .5);
    b.add('stone|place', g, place(16.4 + random() * 1.1, Y1, a));
  }
}

// ---- The lost roof ----

function slab(b, key, r0, y0, r1, y1, thick = .11) {
  b.add(key, sweep([[r0, y0], [r1, y1], [r1, y1 + thick], [r0, y0 + thick]], 0, 360, Y2, .3));
}

function rafters(b, n, r0, y0, r1, y1, size = .055) {
  const len = Math.hypot(r1 - r0, y1 - y0), g = box(-size, size, -size * 2, 0, 0, 1).scale(1, 1, len);
  const tilt = new THREE.Matrix4().makeRotationX(-Math.atan2(y1 - y0, r1 - r0));
  b.many('wood|imagine', g, Array.from({ length: n }, (_, i) => place(r0, Y2 + y0 - .01, i * 360 / n).multiply(tilt)));
}

const beam = (b, r, y, w = .13, h = .22) =>
  b.add('wood|imagine', sweep([[r - w, y], [r + w, y], [r + w, y + h], [r - w, y + h]], 0, 360, Y2));

const postsOn = (b, ring, y0, y1) =>
  b.many('wood|imagine', chamfered(.12, y1 - y0, .3), ringAngles(ring).map(a => place(ring.r, Y2 + y0, a)));

function lattice(b, r, y0, y1, n) {
  b.many('wood|imagine', box(-.035, .035, 0, y1 - y0, -.035, .035), Array.from({ length: n }, (_, i) => place(r, Y2 + y0, i * 360 / n)));
  beam(b, r, y0 - .05, .08, .1); beam(b, r, y1 - .08, .08, .1);
}

function finial(b, y, s) {
  b.add('gold|imagine', sweep([[0, 0], [.34, 0], [.38, .1], [.2, .2], [.16, .3], [.36, .52], [.34, .72], [.14, .9], [.07, 1.05], [.05, 1.6], [0, 1.72]].map(([r, h]) => [r * s, h * s]), 0, 360, Y2 + y, .08));
}

function roof(kind) {
  const b = new Builder(key => material(key, 0));
  if (kind === 'open') {
    const bowl = new THREE.LatheGeometry([[0, 0], [.09, 0], [.05, .06], [.05, .12], [.17, .2], [.19, .27], [.15, .26], [0, .22]].map(p => new THREE.Vector2(...p)), 16);
    for (const ring of [RING.outer, RING.middle, RING.inner])
      b.many('gold|imagine', bowl, ringAngles(ring).map(a => place(ring === RING.outer ? 11.98 : ring.r, Y2 + ring.h, a)));
    return b.finish();
  }
  // Low roof over the outer columns, tucked under the wall's cornice.
  slab(b, 'tiles|imagine', 11.62, 2.88, 13.25, 1.95, .1);
  rafters(b, 96, 11.62, 2.88, 13.2, 1.98, .04);
  beam(b, 11.98, RING.outer.h, .12, .2);
  // Main roof, from the wall to the middle columns.
  slab(b, 'tiles|imagine', 7.6, 6.95, 12.4, 3.5);
  rafters(b, 72, 7.6, 6.95, 12.3, 3.57);
  beam(b, 11.2, WALL.h, .3, .1);
  postsOn(b, RING.middle, RING.middle.h, 6.2);
  beam(b, RING.middle.r, 6.02);
  if (kind === 'cone') {
    lattice(b, 7.75, 6.92, 7.52, 120);
    slab(b, 'tiles|imagine', 4.6, 10, 8.9, 6.72);
    rafters(b, 48, 4.6, 10, 8.8, 6.8);
    postsOn(b, RING.inner, RING.inner.h, 9.25);
    beam(b, RING.inner.r, 9.12);
    lattice(b, 4.75, 9.98, 10.62, 72);
    slab(b, 'tiles|imagine', .12, 14.4, 5.9, 9.8);
    rafters(b, 32, .2, 14.3, 5.8, 9.86);
    finial(b, 14.35, 1);
  } else {
    lattice(b, 7.75, 6.92, 7.75, 120);
    const skin = [], n = 26;
    for (let i = 0; i <= n; i++) { const t = i / n * 1.53; skin.push([8.15 * Math.cos(t) + .5 * Math.sin(2 * t), 7.65 + 5.7 * Math.sin(t)]); }
    b.add('tiles|imagine', sweep([[8.55, 7.42], ...skin, ...[...skin].reverse().map(([r, y]) => [Math.max(r - .1, 0), y - .1]), [8.5, 7.34]], 0, 360, Y2, .3));
    postsOn(b, RING.inner, RING.inner.h, 11.55);
    beam(b, RING.inner.r, 11.4);
    beam(b, 7.9, 7.5, .12, .16);
    finial(b, 13.25, 1.15);
  }
  return b.finish();
}

function lamps(b) {
  const stand = new THREE.LatheGeometry([[0, 0], [.2, 0], [.2, .05], [.06, .1], [.035, .3], [.06, .42], [.035, .55], [.035, 1.0], [.19, 1.1], [.2, 1.16], [.04, 1.13], [.03, 1.3], [0, 1.36]].map(p => new THREE.Vector2(...p)), 16);
  b.many('gold|imagine', stand, DOORS.flatMap(d => [-1, 1].map(s => place(6.35, Y2, d, 1, s * 1.15))));
}

export function build(state) {
  const b = new Builder(key => material(key, state === 'today' ? 1 : 0)), random = seeded(5);
  platforms(b);
  stairs(b, state);
  porch(b, state, random);
  parapetAndColumns(b, state, random);
  wall(b, state);
  stupa(b, state);
  statues(b, state);
  innerColumns(b, state);
  if (state === 'today') return { group: (fallenStones(b, random), b.finish()), figures: b.figures };
  lamps(b);
  const group = b.finish(), roofs = { cone: roof('cone'), dome: roof('dome'), open: roof('open') };
  Object.values(roofs).forEach(r => group.add(r));
  return { group, roofs, figures: b.figures };
}

// ---- Surroundings, the same in both views ----

export function surroundings() {
  const group = new THREE.Group(), random = seeded(23);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(190, 96).rotateX(-Math.PI / 2), material('ground', 1));
  ground.receiveShadow = true;
  group.add(ground);

  // Trees are clouds of leaf cards. Their normals point away from the crown, which gives soft shading.
  const tree = () => {
    const pos = [], nor = [], uv = [], idx = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), front = new THREE.Vector3(0, 0, 1);
    for (let b = 0; b < 8; b++) {
      const c = [(random() - .5) * 6.4, 5.4 + random() * 4, (random() - .5) * 6.4], s = 1.7 + random() * 1.3;
      for (let i = 0; i < 58; i++) {
        const u = random() * 2 - 1, t = random() * 6.283, k = Math.sqrt(1 - u * u), d = s * (.55 + .5 * Math.sqrt(random()));
        const n = new THREE.Vector3(k * Math.cos(t), u, k * Math.sin(t));
        const o = [c[0] + n.x * d, c[1] + n.y * d * .72, c[2] + n.z * d], w = .75 + random() * .65, base = pos.length / 3;
        q.setFromUnitVectors(front, v.set(n.x + random() - .5, n.y + random() * .9, n.z + random() - .5).normalize());
        const out = new THREE.Vector3(o[0] * .16, (o[1] - 5.6) * .2, o[2] * .16).add(n.multiplyScalar(.45)).normalize();
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          v.set(x * w, y * w, 0).applyQuaternion(q);
          pos.push(o[0] + v.x, o[1] + v.y, o[2] + v.z);
          nor.push(out.x, out.y, out.z);
          uv.push(x / 2 + .5, y / 2 + .5);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]])
      g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    g.setIndex(idx);
    return g;
  };
  const trunk = new THREE.CylinderGeometry(.16, .4, 7, 8).translate(0, 3.5, 0);
  for (let t = 0; t < 3; t++) {
    const at = [];
    for (let i = 0; i < 92; i++) {
      const far = i > 44, a = random() * 360, r = far ? 100 + random() * 58 : 67 + random() * 33, // beyond the camera's reach
 s = (far ? 1.2 : .85) + random() * .8;
      if (Math.min(a, 360 - a) < 9 && !far) continue;
      at.push(place(r, -.1, a, [s, s * (.85 + random() * .35), s]));
    }
    for (const [g, key] of [[tree(), 'leaf'], [trunk, 'bark']]) {
      const m = new THREE.InstancedMesh(g, material(key, 1), at.length);
      at.forEach((x, i) => m.setMatrixAt(i, x));
      m.computeBoundingSphere();
      group.add(m);
    }
  }
  return group;
}

export { rad };
