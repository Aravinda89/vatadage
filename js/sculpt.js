// The carved figures. Their poses and proportions were read by eye from photographs of the real
// carvings (see docs/measurements.md), then sculpted here in code. They are not scans.
import { GUARD, LOW, PORCH, STAIR } from './measurements.js';
import { Solid, clamp, hypot, join, mesh, mix } from './solids.js';

const { min, max, abs, sin, cos, atan2, PI } = Math;
const soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Reads a value off a list of [x, y] points.
const along = (p, x) => {
  if (x <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return mix(p[i - 1][1], p[i][1], (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  return p.at(-1)[1];
};
// Signed distance from a line on the front of a figure: positive on its right-hand side.
const beside = (p, x, y) => {
  let best = 1e9, s = 1;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], ux = p[i][0] - ax, uy = p[i][1] - ay, h = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy), 0, 1);
    const dx = x - ax - ux * h, dy = y - ay - uy * h, d = dx * dx + dy * dy;
    if (d < best) { best = d; s = ux * (y - ay) - uy * (x - ax) < 0 ? 1 : -1; }
  }
  return s * Math.sqrt(best);
};
const swell = (ends, middle) => t => mix(ends, middle, sin(PI * t));

// A close version for near views and a light one for far away.
const levels = (solid, lo, hi, fine, coarse, options) => ({
  fine: mesh(solid, lo, hi, fine, options), coarse: mesh(solid, lo, hi, coarse, options),
});

// ---- Faces ----

// A calm face with lowered eyes, in the real size of the Buddha statues, centred between nose and brow.
// bold thickens the finest lines, so that they still show on a small figure.
function calmFace(S, bold = 1) {
  S.ell([0, .085, -.02], [.142, .155, .16], .01);
  S.ell([0, -.006, .008], [.121, .15, .137], .06);
  S.both(() => S.ell([.062, -.032, .062], [.058, .062, .056], .05));
  S.ell([0, -.128, .094], [.038, .03, .032], .035);
  S.both(() => {
    S.dent([.058, .066, S.front(.058, .066)], [.052, .02, .05], .014);
    S.dent([.02, .05, S.front(.02, .05)], [.018, .026, .03], .006);
  });
  // Brows run into the ridge of the nose.
  const top = S.front(0, .07), low = S.front(0, -.02);
  S.both(() => S.strand([[.012, .058], [.03, .08], [.066, .091], [.098, .083], [.118, .064]], swell(.003, .0058), .012));
  S.tube([[0, .078, top - .006], [0, .03, (top + low) / 2 + .008], [0, -.018, low + .02]], [.0105, .015], .016);
  S.ell([0, -.0245, low + .019], [.0175, .0135, .0165], .012);
  S.both(() => S.ell([.0185, -.0275, low + .006], [.0135, .0105, .0165], .011));
  // Heavy lids over a narrow, downcast eye.
  S.both(() => {
    const z = S.front(.06, .044);
    S.ell([.06, .043, z - .0125], [.034, .0225, .0185], .024);
    S.strand([[.03, .028], [.045, .0195], [.064, .0175], [.09, .0285]], swell(.0015, .0028), .014, -.0015);
  });
  S.carve(() => S.both(() => S.strand([[.024, .0335], [.034, .0275], [.046, .0243], [.06, .0232], [.074, .0248], [.087, .029], [.099, .0355]], swell(.0009 * bold, .0024 * bold), .003)));
  // A small, full mouth.
  S.dent([0, -.052, S.front(0, -.052)], [.009, .016, .02], .005);
  S.strand([[-.041, -.0815], [-.02, -.0765], [-.008, -.0735], [0, -.0765], [.008, -.0735], [.02, -.0765], [.041, -.0815]], swell(.0025, .0085), .005, -.001);
  S.strand([[-.032, -.0885], [-.015, -.0945], [0, -.096], [.015, -.0945], [.032, -.0885]], swell(.003, .0105), .005, -.002);
  S.carve(() => S.strand([[-.043, -.0815], [-.02, -.0855], [-.007, -.0845], [0, -.0865], [.007, -.0845], [.02, -.0855], [.043, -.0815]], .0021 * bold, .003, .001));
  S.both(() => S.dent([.045, -.082, S.front(.045, -.082)], [.011, .011, .02], .005));
  S.dent([0, -.112, S.front(0, -.112)], [.03, .011, .02], .004);
}

// ---- Buddha ----

// Meditating Buddha, 1.5 m high with its plinth, facing +z. Proportions from the north statue.
function buddhaSolid(cracks) {
  const S = new Solid(), P = .93;
  S.box([0, .046, .06], [.64, .046, .37], .012);
  S.within({ at: [0, .088, 0], scale: P }, () => {
    // Folded legs, the right one on top, with the robe spread under them.
    S.ell([0, .0, .1], [.66, .085, .31], .02);
    S.both(() => S.cap([.13, .15, -.03], [.575, .125, .1], .145, .108, .05));
    S.cap([.57, .105, .13], [-.16, .1, .33], .098, .066, .05);
    S.cap([-.57, .115, .13], [.2, .185, .315], .098, .058, .035);
    // The right foot rests on the left calf, sole upward.
    S.within({ at: [.292, .2, .262], rot: [.3, .3, .05] }, () => {
      S.ell([0, 0, 0], [.118, .034, .05], .012);
      for (let i = 0; i < 5; i++) S.ell([.112 - i * i * .0025, .006, .034 - i * .0185], [.024 - i * .0022, .0125, .0108 - (i ? .0014 : 0)], .005);
    });
    // Body.
    S.ell([0, .22, -.05], [.25, .17, .19], .06);
    S.ell([0, .52, -.045], [.2, .27, .148], .08);
    S.ell([0, .82, -.05], [.245, .2, .152], .08);
    S.both(() => S.ell([.1, .87, .034], [.12, .1, .055], .09));
    S.both(() => S.cap([.05, 1.02, -.055], [.27, .945, -.055], .072, .1, .07));
    S.cap([0, .98, -.05], [0, 1.15, -.028], .1, .09, .04);
    // Arms resting in the lap.
    S.both(() => {
      S.ell([.306, .905, -.045], [.114, .115, .11], .06);
      S.cap([.318, .88, -.045], [.385, .43, -.005], .1, .082, .05);
      S.cap([.392, .42, -.005], [.13, .285, .29], .077, .046, .045);
      S.ell([.385, .405, -.01], [.078, .06, .078], .03);
    });
    // Hands: the right lies in the left, thumbs touching.
    S.box([.055, .258, .335], [.062, .017, .05], .016, .02);
    for (let i = 0; i < 4; i++) S.tube([[.0, .259, .3 + i * .024], [-.06, .258, .304 + i * .0235], [-.115 + abs(i - 1.3) * .012, .264, .31 + i * .021]], [.0135, .0095], .004);
    S.box([-.05, .29, .33], [.06, .017, .048], .016, .015);
    for (let i = 0; i < 4; i++) S.tube([[.0, .292, .296 + i * .024], [.058, .291, .3 + i * .0235], [.112 - abs(i - 1.3) * .012, .298, .306 + i * .021]], [.0135, .0095], .004);
    S.both(() => S.tube([[.092, .285, .275], [.055, .318, .292], [.006, .334, .306]], [.0165, .0105], .008));
    // The robe leaves the right shoulder bare. Its edge crosses the chest from the left shoulder.
    const edge = [[-.26, .725], [-.16, .69], [-.06, .69], [.02, .725], [.08, .81], [.112, .92], [.128, 1.07]];
    S.mark([0, .68, .02], .72, (x, y, z) => {
      if (z < -.2 || y > 1.1) return 0;
      const e = beside(edge, x, y);
      return (.0095 * soft(-.009, .009, e) - .0035 * soft(.016, .026, e) * soft(.044, .03, e)) * soft(-.31, -.2, x) * soft(-.2, -.12, z) * soft(1.1, 1.05, y);
    });
    S.within({ at: [0, 1.25, 0] }, () => {
      calmFace(S);
      // Plain cap of hair, its edge dipping to a point over the brow.
      const line = [[0, .137], [.13, .152], [.42, .165], [.72, .15], [1.05, .115], [1.4, .075], [1.65, .03], [1.95, -.04], [2.3, -.085], [3.2, -.1]];
      S.shape((x, y, z) => {
        const X = x / .1505, Y = (y - .087) / .1625, Z = (z + .021) / .1675, r = hypot(X, Y, Z);
        const over = (r - 1) * .15, edge = (along(line, atan2(abs(x), z + .02)) - y) * .8, h = max(.007 - abs(over - edge), 0);
        return max(over, edge) + h * h / .028;
      }, [0, .087, -.02], .19, .009);
      S.ell([0, .205, -.03], [.085, .045, .088], .03);
      S.ell([0, .244, -.028], [.036, .027, .036], .014);
      // Long ears with slit lobes.
      S.both(() => {
        S.ell([.144, .035, -.012], [.016, .055, .034], .008);
        S.tube([[.15, .045, .012], [.156, .082, .004], [.16, .088, -.022], [.162, .05, -.04], [.16, 0, -.032], [.157, -.05, -.02], [.15, -.12, -.008], [.146, -.152, 0]], [.0085, .0125], .005);
        S.tube([[.15, .045, .012], [.149, .0, .014], [.147, -.06, .012], [.146, -.12, .008], [.146, -.152, 0]], [.007, .011], .004);
        S.dent([.158, .035, -.01], [.02, .035, .02], .008);
      });
      // Breaks where the north statue has been put back together.
      if (cracks) S.carve(() => S.strand([[-.135, -.086], [-.11, -.083], [-.07, -.079], [-.028, -.066], [.004, -.055], [.028, -.057], [.06, -.047], [.093, -.044], [.135, -.046]], .0034, .001, .0005));
    });
    if (cracks) S.carve(() => S.strand([[-.43, .655], [-.36, .648], [-.25, .612], [-.165, .596], [-.09, .624], [0, .629], [.09, .634], [.16, .646], [.25, .668], [.34, .672], [.43, .695]], .005, .001, .0005));
  });
  return S;
}

const BODY = [[-.72, -.02, -.36], [.72, 1.13, .5]], HEAD = [[-.2, 1.1, -.24], [.2, 1.55, .26]], FACE = [[-.128, 1.128, .035], [.128, 1.41, .26]];
export function buddha(part = 'whole', q = 1) {
  const S = buddhaSolid(part === 'cracked');
  if (part === 'lap') {
    // Only the lap, the hands and a low, worn block of the body survive.
    S.box([-.01, .4, -.05], [.25, .14, .13], .05, .04);
    S.trim((x, y, z) => (y - (mix(.5, .3, soft(.2, .36, abs(x + .02))) + x * .13 + .014 * sin(x * 21 + z * 6) + .011 * cos(z * 27 + x * 9))) * .7, .02);
    return levels(S, BODY[0], [.72, .76, .5], .012 * q, .03, { shade: .05 });
  }
  const inner = FACE.map((p, i) => p.map(v => v + (i ? -.011 : .011)));
  return {
    // The finer the features, the finer the mesh: body, then head, then face.
    fine: join([mesh(S, ...BODY, .0108 * q, { shade: .05, hole: [[-9, 1.116, -9], [9, 9, 9]] }),
      mesh(S, ...HEAD, .0062 * q, { shade: .03, hole: inner }), mesh(S, ...FACE, .0032 * q, { shade: .03 })]),
    coarse: mesh(S, BODY[0], [.72, 1.55, .5], .028, { shade: .05 }),
  };
}

// ---- Lions ----

function paw(S, c, r, k = .008) {
  S.ell(c, r, k);
  for (const i of [-1, 0, 1]) S.ell([c[0] + i * r[0] * .58, c[1] - r[1] * .15, c[2] + r[2] * (.72 - .12 * abs(i))], [r[0] * .33, r[1] * .7, r[2] * .4], .002);
}

function lionHead(S) {
  // Two rows of mane locks, flicked at the tips.
  for (const [n, R, z, off, len] of [[16, .066, -.014, .5, .022], [14, .054, .006, 0, .021]]) for (let i = 0; i < n; i++) {
    const a = PI / 2 + (i + off) / n * 2 * PI, x = cos(a) * R, y = sin(a) * R * .95 - .004;
    S.ell([x, y, z], [.0128, len, .0135], .003, [0, 0, a - PI / 2 + .38]);
    S.ell([x + cos(a + .3) * .009, y + sin(a + .3) * .009, z + .0065], [.0066, .0135, .0075], .003, [0, 0, a - PI / 2 + .75]);
  }
  S.ell([0, 0, .002], [.049, .048, .044], .006);
  S.both(() => S.ell([.021, -.014, .03], [.023, .019, .019], .01));
  S.ell([0, -.04, .032], [.021, .011, .017], .008);
  S.ell([0, -.017, .043], [.024, .016, .02], .008);
  S.both(() => S.strand([[.004, .009], [.012, .02], [.024, .023], [.037, .012]], swell(.003, .006), .004));
  S.both(() => {
    const z = S.front(.0195, .006);
    S.ell([.0195, .006, z - .001], [.0098, .0074, .006], .002);
    S.dent([.0195, .006, z + .005], [.004, .004, .004], .003);
  });
  S.tube([[0, .016, .044], [0, -.002, .056]], [.006, .0085], .006, true);
  S.ell([0, -.007, .062], [.0125, .0068, .0066], .003);
  S.carve(() => {
    S.strand([[-.034, -.021], [-.024, -.03], [-.01, -.0275], [0, -.023], [.01, -.0275], [.024, -.03], [.034, -.021]], swell(.0016, .0032), .002);
  });
  S.both(() => S.ell([.0135, -.031, S.front(.0135, -.031) - .001], [.003, .005, .003], .001));
  S.both(() => S.ell([.042, .038, .012], [.0115, .0145, .009], .003, [0, 0, -.6]));
  S.both(() => S.dent([.042, .038, .022], [.007, .009, .008], .005));
}

const tail = (S, p) => {
  S.tube(p, [.0145, .011], .008);
  const [x, y, z] = p.at(-1);
  S.ell([x, y + .012, z], [.0155, .024, .0125], .006);
};

// Lions of the lower band, 0.35 m high, back against z = 0.
export function lion(kind, q = 1) {
  const S = new Solid();
  if (kind === 'side') { // seated in profile, face turned to the viewer, one paw up
    S.ell([-.05, .075, .036], [.062, .068, .046], .02);
    S.tube([[-.04, .085, .04], [-.012, .15, .046], [.01, .205, .05]], [.052, .05], .02);
    S.ell([-.042, .066, .07], [.044, .048, .024], .01);
    S.cap([-.03, .02, .078], [.028, .015, .084], .017, .0135, .01);
    paw(S, [.04, .0135, .087], [.022, .0125, .016]);
    S.ell([.022, .165, .066], [.046, .05, .036], .02);
    S.tube([[.045, .15, .074], [.064, .085, .079], [.066, .025, .081]], [.0245, .0155], .014);
    paw(S, [.071, .0135, .09], [.0225, .0135, .019]);
    S.tube([[.04, .172, .08], [.098, .14, .086], [.122, .182, .092]], [.0225, .015], .012);
    paw(S, [.124, .199, .096], [.0195, .0195, .015]);
    tail(S, [[-.09, .035, .03], [-.142, .04, .02], [-.152, .1, .018], [-.115, .145, .018], [-.108, .195, .018], [-.142, .235, .018]]);
    S.within({ at: [.012, .272, .062], rot: [0, .16, -.05] }, lionHead);
  } else { // squatting to the front
    S.ell([0, .1, .044], [.056, .072, .042], .02);
    S.both(() => { S.ell([.052, .062, .056], [.036, .05, .042], .014); paw(S, [.062, .0135, .088], [.025, .0135, .027]); });
    S.ell([0, .165, .056], [.056, .052, .04], .022);
    S.tube([[.045, .17, .074], [.088, .135, .08], [.066, .1, .1]], [.0235, .0155], .013);
    paw(S, [.062, .093, .106], [.0195, .015, .016]);
    S.tube([[-.045, .172, .074], [-.1, .145, .08], [-.118, .195, .09]], [.0235, .0155], .013);
    paw(S, [-.12, .211, .094], [.0195, .0195, .015]);
    tail(S, [[.05, .03, .025], [.115, .035, .018], [.145, .085, .018], [.112, .135, .018], [.112, .185, .018], [.142, .225, .018]]);
    S.within({ at: [0, .27, .068], rot: [.06, 0, .05] }, lionHead);
  }
  // Tufts running down the chest.
  for (const [x, y] of [[-.02, .198], [.004, .202], [.028, .198], [-.008, .178], [.016, .178], [.004, .158]])
    S.ell([x + (kind === 'side' ? .012 : 0), y, S.front(x + (kind === 'side' ? .012 : 0), y) - .002], [.0095, .015, .007], .002);
  return levels(S, [-.185, -.012, 0], [.185, .368, .15], .0056 * q, .015, { shade: .022 });
}

// ---- Dwarfs ----

// Arms are [elbow, hand] and legs [knee, foot], first the figure's side on +x, then the other.
const POSES = {
  lift: { head: [0, .212, .052], tilt: 0,
    arms: [[[.098, .165, .052], [.09, .228, .058]], [[-.098, .165, .052], [-.09, .228, .058]]],
    legs: [[[.09, .078, .076], [.058, .013, .064]], [[-.09, .078, .076], [-.058, .013, .064]]] },
  dance: { head: [-.008, .21, .052], tilt: .2,
    arms: [[[.1, .16, .052], [.1, .225, .06]], [[-.098, .122, .056], [-.048, .104, .096]]],
    legs: [[[.1, .078, .07], [.082, .013, .06]], [[-.072, .052, .084], [-.044, .013, .07]]] },
  rest: { head: [.006, .205, .054], tilt: -.16,
    arms: [[[.1, .122, .054], [.082, .075, .094]], [[-.1, .15, .048], [-.142, .178, .052]]],
    legs: [[[.102, .042, .07], [.03, .015, .09]], [[-.102, .042, .07], [-.03, .017, .098]]] },
  stand: { head: [.004, .222, .05], tilt: -.22,
    arms: [[[.082, .185, .055], [.088, .238, .06]], [[-.082, .125, .055], [-.026, .118, .092]]],
    legs: [[[.036, .045, .062], [.036, .013, .052]], [[-.04, .045, .062], [-.042, .013, .052]]] },
  plead: { head: [.006, .206, .054], tilt: .24,
    arms: [[[.088, .125, .058], [.052, .09, .096]], [[-.08, .182, .054], [-.074, .238, .06]]],
    legs: [[[.08, .07, .08], [.056, .013, .066]], [[-.066, .05, .086], [-.04, .013, .072]]] },
};

function gana(S, pose) {
  const { head, tilt, arms, legs } = POSES[pose];
  S.ell([0, .1, .046], [.06, .053, .048], .01);
  S.ell([0, .148, .04], [.05, .034, .036], .02);
  S.both(() => S.ell([.022, .152, .064], [.022, .016, .014], .01));
  legs.forEach(([knee, foot], i) => {
    const s = i ? -1 : 1;
    S.tube([[s * .026, .07, .046], knee, foot], [.031, .0165], .012, true);
    S.ell([foot[0] + s * .008, .011, foot[2] + .013], [.0185, .011, .024], .006);
    S.ring([foot[0], .027, foot[2]], .0165, .0036, .002);
  });
  // A short cloth wrapped round the hips, tied with a sash.
  S.ell([0, .062, .05], [.057, .03, .046], .008);
  S.strand([[-.056, .084], [-.034, .069], [0, .063], [.034, .069], [.056, .084]], .0055, .003);
  S.dent([0, .1, S.front(0, .1)], [.0085, .0085, .012], .007);
  arms.forEach(([elbow, hand], i) => {
    const s = i ? -1 : 1, shoulder = [s * .047, .16, .044], l = hypot(...hand.map((v, q) => v - elbow[q]));
    const d = hand.map((v, q) => (v - elbow[q]) / l), side = [-d[1], d[0], 0], out = (t, w) => hand.map((v, q) => v + d[q] * t + side[q] * w);
    S.tube([shoulder, elbow, hand], [.0195, .0122], .011, true);
    S.ell(out(.007, 0), [.0125, .0125, .0105], .005);
    for (const j of [-1, 0, 1]) S.cap(out(.008, j * .006), out(.0255 - abs(j) * .003, j * .0085), .0056, .0043, .002);
    S.ring(elbow.map((v, q) => mix(v, hand[q], .72)), .0118, .0034, .002, [0, 0, atan2(-d[0], d[1])]);
    S.ring(shoulder.map((v, q) => mix(v, elbow[q], .6)), .0152, .0036, .002, [0, 0, atan2(shoulder[0] - elbow[0], elbow[1] - shoulder[1])]);
  });
  S.strand([[-.036, .176], [-.022, .157], [0, .149], [.022, .157], [.036, .176]], .0042, .002);
  S.within({ at: head, rot: [-.08, 0, tilt] }, () => {
    S.ell([0, 0, 0], [.044, .042, .04], .008);
    S.both(() => S.ell([.02, -.013, .023], [.019, .017, .016], .008));
    S.both(() => S.ell([.044, -.003, 0], [.0085, .0145, .009], .003));
    S.both(() => S.ell([.048, -.021, .005], [.009, .009, .0075], .002));
    // Tight curls around the brow.
    S.ell([0, .015, -.009], [.046, .042, .039], .004);
    for (let i = 0; i < 9; i++) { const a = PI * (i + .5) / 9; S.ell([cos(a) * .042, .005 + sin(a) * .037, .014 + sin(a) * .008], [.0088, .0088, .0088], .0015); }
    for (let i = 0; i < 6; i++) { const a = PI * (i + 1) / 7; S.ell([cos(a) * .036, .013 + sin(a) * .04, -.003], [.01, .01, .01], .002); }
    S.both(() => S.dent([.0155, .004, S.front(.0155, .004)], [.0135, .0095, .012], .0035));
    S.both(() => S.strand([[.004, .0125], [.014, .0165], [.027, .0135]], .0026, .005));
    S.both(() => {
      const z = S.front(.0155, .0035);
      S.ell([.0155, .0035, z - .0005], [.0088, .0062, .0045], .0015);
    });
    S.carve(() => S.both(() => S.strand([[.0075, .001], [.0155, -.0012], [.0235, .0015]], .0014, .001)));
    S.tube([[0, .009, S.front(0, .009) - .002], [0, -.005, S.front(0, -.005) + .003]], [.004, .0062], .005, true);
    S.both(() => S.ell([.0052, -.0065, S.front(.0052, -.0065) - .001], [.0042, .0038, .0045], .002));
    S.strand([[-.0125, -.0275], [0, -.0305], [.0125, -.0275]], swell(.002, .0036), .003);
    S.strand([[-.015, -.0165], [0, -.0195], [.015, -.0165]], swell(.0016, .003), .003);
    S.carve(() => S.strand([[-.0195, -.0175], [-.01, -.0235], [0, -.025], [.01, -.0235], [.0195, -.0175]], .0018, .0015));
  });
}

// Dwarfs (ganas) of the upper band and the stairs, 0.27 m high.
export function dwarf(pose, q = 1, fine = .0058, coarse = .015) {
  const S = new Solid();
  S.within({ scale: .97 }, () => gana(S, pose));
  return levels(S, [-.17, -.012, 0], [.17, .285, .135], fine * q, coarse, { shade: .02 });
}

// ---- Guardstone ----

// A cobra king under a seven-headed hood. One hand raises a full pot, the other holds a
// flowering stem, and two dwarfs wait at his feet. The pot is on +x, the side nearer the stair.
function king(S) {
  // Snake hoods, fanned behind the crown.
  S.ell([-.028, 1.24, .036], [.13, .15, .016], .012);
  const root = [-.008, 1.13], snakes = [[-.072, 1.392], [-.15, 1.33], [-.176, 1.243], [-.142, 1.158], [.02, 1.383], [.083, 1.317], [.112, 1.226]];
  snakes.forEach(([x, y], i) => {
    const dx = x - root[0], dy = y - root[1], l = hypot(dx, dy), a = atan2(-dx, dy), z = .05 + (i % 2) * .006;
    const at = t => [root[0] + dx * t, root[1] + dy * t, z];
    S.within({ at: at(.66), rot: [0, 0, a] }, () => {
      // A spread hood with cross ridges down the middle, and a blunt head bent forward over it.
      S.ell([0, 0, 0], [.047, l * .39, .018], .003);
      S.mark([0, 0, .015], l * .36, (x, y, z) => z < 0 ? 0 : .0036 * soft(.03, .021, abs(x)) * soft(.012, .019, abs(x))
        + .0016 * cos((y + 9 * x * x) * 2 * PI / .021) * soft(.017, .012, abs(x)));
      S.ell([0, l * .335, .017], [.02, .023, .016], .008);
      S.ell([0, l * .335 - .003, .03], [.0145, .0135, .011], .006);
      S.both(() => S.ell([.0105, l * .335 + .006, .034], [.0042, .0036, .0036], .001));
      S.carve(() => S.strand([[-.0125, l * .335 - .006], [0, l * .335 - .0105], [.0125, l * .335 - .006]], .0014, .001));
    });
  });

  // Legs under a long cloth; his weight is on the pot side.
  S.tube([[.018, .73, .068], [-.05, .55, .078], [-.112, .43, .074]], [.066, .048], .03);
  S.tube([[.095, .73, .068], [.086, .56, .08], [.032, .425, .074]], [.066, .05], .02);
  S.ell([-.012, .5, .055], [.075, .1, .022], .03);
  S.tube([[-.105, .45, .072], [-.13, .35, .074], [-.137, .305, .078]], [.03, .021], .004);
  S.tube([[.036, .45, .072], [.018, .35, .074], [.014, .305, .08]], [.031, .022], .004);
  S.within({ at: [-.158, .292, .1], rot: [0, -.55, 0] }, () => foot(S));
  S.within({ at: [.018, .292, .102], rot: [0, .1, 0] }, () => foot(S));
  for (const [x, y] of [[-.132, .338], [.016, .338]]) S.ring([x, y, .076], .0235, .0052, .002);
  // Folds sweep across the legs, and the hem dips between the ankles.
  S.mark([.01, .57, .08], .24, (x, y, z) => {
    if (z < .045 || y > .74) return 0;
    const u = y + .42 * abs(x - (.03 - (.74 - y) * .2)) - .1 * x;
    return -.0016 * (1 - abs(sin(u * PI / .031))) ** 2 * soft(.4, .43, y) * soft(.74, .7, y);
  });
  S.strand([[-.168, .432], [-.13, .41], [-.07, .408], [-.02, .425], [.03, .4], [.078, .412]], .0062, .003);
  S.strand([[-.17, .446], [-.13, .424], [-.07, .422], [-.02, .439], [.03, .414], [.082, .426]], .0032, .002);

  // Body.
  S.ell([.055, .74, .07], [.098, .07, .046], .03);
  S.ell([.04, .845, .07], [.076, .078, .043], .035);
  S.ell([.02, .955, .07], [.105, .085, .045], .035);
  for (const x of [-.026, .066]) S.ell([x, .972, .096], [.046, .036, .022], .018);
  S.cap([-.1, 1.012, .066], [.128, 1.018, .066], .036, .036, .025);
  S.cap([.01, 1.02, .066], [.006, 1.11, .074], .035, .031, .015);
  S.dent([.042, .822, S.front(.042, .822)], [.008, .009, .012], .007);

  // Pleats and tassels hanging from a jewelled belt.
  for (const [x0, x1, x2, r] of [[.035, .012, -.022, .013], [.052, .032, .002, .012], [.068, .052, .026, .01]])
    S.tube(S.on([[x0, .75], [x1, .62], [x2, .49]], -.001), [r * .7, r], .004);
  for (const p of [[[-.036, .772], [-.01, .722], [.03, .742]], [[.07, .742], [.108, .722], [.145, .768]], [[-.034, .765], [-.02, .69], [.026, .73]], [[.078, .73], [.12, .69], [.146, .758]]])
    S.strand(p, .0046, .002);
  for (const [x, y, w] of [[-.024, .7, -.012], [.112, .7, .004], [-.004, .69, -.01], [.09, .69, 0]]) {
    S.strand([[x, y], [x + w * .5, y - .035], [x + w, y - .07]], .0042, .002);
    S.ell([x + w, y - .078, S.front(x + w, y - .078)], [.0068, .0125, .006], .002);
  }
  const belt = y => [[-.046, y + .008], [-.02, y - .006], [.05, y - .014], [.12, y - .006], [.152, y + .01]];
  S.strand(belt(.803), .0056, .002); S.strand(belt(.772), .0056, .002);
  S.beads(belt(.7875), 17, .0066, .001);
  S.ell([.052, .776, S.front(.052, .776)], [.026, .024, .011], .003);
  S.beads([[.032, .776], [.036, .793], [.052, .8], [.068, .793], [.072, .776], [.068, .76], [.052, .753], [.036, .76], [.032, .776]], 13, .0036, .001);
  // Sash ends flying out at the hips.
  // Each end is a fan of pleats that ripples and droops.
  for (const [x, dir, reach] of [[-.03, -1, .2], [.128, 1, .125]]) for (let i = 0; i < 6; i++) {
    const t = i / 5, l = reach * (1 - .28 * t), y = .762 - .034 * t;
    S.tube([[x, y, .066], [x + dir * l * .4, y - .016 - .034 * t, .053], [x + dir * l * .72, y - .004 - .062 * t, .049 - (i % 2) * .004], [x + dir * l, y - .03 - .088 * t, .045 - (i % 2) * .005]],
      [.009, .0135], .003);
  }

  // Jewellery on the chest.
  S.strand([[-.064, .905], [-.02, .894], [.035, .891], [.085, .898], [.112, .91]], .0058, .002);
  S.beads([[-.04, 1.052], [-.03, 1.024], [.008, 1.006], [.046, 1.024], [.056, 1.052]], 15, .0052, .001);
  S.strand([[-.056, 1.05], [-.044, 1.006], [.01, .982], [.062, 1.006], [.074, 1.05]], .0052, .002);
  S.beads([[-.066, 1.046], [-.056, .994], [.011, .964], [.074, .994], [.086, 1.046]], 21, .0044, .001);
  S.ell([.012, .952, S.front(.012, .952) + .001], [.0125, .0165, .008], .002);
  S.strand([[-.075, 1.028], [-.052, .965], [.0, .905], [.045, .845], [.09, .8]], .0042, .002);

  // Arm with the stem.
  limb(S, [-.114, 1.008, .068], [-.182, .862, .074], [-.143, .79, .102]);
  S.tube([[-.108, .694, .088], [-.128, .752, .106], [-.139, .795, .114], [-.165, .91, .096], [-.19, 1.03, .082], [-.207, 1.14, .076], [-.206, 1.3, .07]], [.0095, .0082], .003);
  S.within({ at: [-.14, .787, .108], rot: [0, 0, .28] }, () => {
    S.box([0, 0, 0], [.02, .0215, .0155], .012, .008);
    for (let i = 0; i < 4; i++) S.tube([[.02, .0165 - i * .0112, .002], [.008, .0165 - i * .0112, .02], [-.012, .0165 - i * .0112, .0195]], .0054, .0015);
    S.tube([[.012, .016, .01], [.006, .029, .018], [-.01, .026, .02]], .0058, .003);
  });
  S.ell([-.189, 1.035, .084], [.031, .019, .026], .004);
  S.ring([-.187, 1.02, .084], .022, .0055, .002, [0, 0, .12]);
  for (const [x, y, a, r] of [[-.215, 1.075, .5, 1], [-.17, 1.078, -.55, 1], [-.226, 1.128, .5, 1], [-.183, 1.135, -.6, .95], [-.232, 1.183, .45, .95], [-.187, 1.19, -.55, .95], [-.23, 1.236, .4, .85], [-.188, 1.243, -.5, .85], [-.208, 1.296, 0, 1.05]])
    S.within({ at: [x, y, .078], rot: [0, 0, a], scale: r }, () => {
      S.ell([0, 0, 0], [.0155, .026, .0175], .003);
      S.both(() => S.ell([.011, -.004, .003], [.0075, .0215, .011], .0012, [0, 0, -.2]));
      S.ell([0, -.004, .013], [.007, .02, .006], .001);
    });

  // Arm raising the pot.
  limb(S, [.132, 1.012, .068], [.195, .885, .078], [.198, 1.026, .086]);
  S.tube([[.198, 1.02, .086], [.2, 1.056, .088]], [.0195, .025], .008, true);
  S.ell([.203, 1.066, .09], [.037, .014, .031], .01, [0, 0, .06]);
  for (let i = 0; i < 4; i++) S.tube([[.216, 1.066, .078 + i * .0115], [.24, 1.076, .08 + i * .0115], [.247, 1.098, .082 + i * .011]], [.0062, .0046], .0015);
  S.tube([[.178, 1.062, .1], [.158, 1.074, .108], [.15, 1.092, .108]], [.0076, .0056], .003);
  S.ell([.2, 1.13, .084], [.054, .047, .046], .003);
  S.within({ at: [.2, 1.13, .084] }, () => {
    S.ring([0, .02, 0], .0495, .0036, .0015, undefined, .86); S.ring([0, .0, 0], .0535, .0036, .0015, undefined, .86);
    for (let i = -3; i <= 3; i++) S.ell([sin(i * .4) * .053, .01, cos(i * .4) * .045], [.0055, .0055, .0055], .001);
    S.cap([0, .04, 0], [0, .062, 0], .026, .023, .005);
    S.ring([0, .064, 0], .032, .0068, .002, undefined, .86);
  });
  for (const [x, y, a, r] of [[.163, 1.212, .8, .9], [.238, 1.21, -.8, .85], [.182, 1.228, .3, 1], [.217, 1.228, -.35, 1], [.166, 1.262, .5, .95], [.205, 1.27, -.2, 1], [.153, 1.306, .5, .85], [.184, 1.313, -.1, 1], [.158, 1.35, .35, 1]])
    S.within({ at: [x, y, .074], rot: [0, 0, a], scale: r }, () => {
      S.ell([0, 0, 0], [.0175, .028, .0165], .003);
      S.both(() => S.ell([.0115, -.002, .004], [.0075, .022, .01], .0012, [0, 0, -.25]));
      S.ell([0, -.002, .013], [.0068, .022, .006], .001);
    });

  // Locks on the shoulders, then the head under its tall crown.
  for (const [x, y] of [[-.05, 1.066], [-.064, 1.05], [-.054, 1.036], [.066, 1.066], [.08, 1.052], [.07, 1.036]]) S.ell([x, y, .098], [.0115, .0095, .0105], .002);
  S.within({ at: [.004, 1.15, .083], rot: [.05, .1, .16], scale: .4 }, () => {
    calmFace(S, 1.9);
    S.both(() => S.ell([.142, .03, -.01], [.018, .055, .034], .008));
    S.both(() => { S.ell([.156, -.055, .012], [.04, .042, .028], .004); S.dent([.158, -.055, .042], [.017, .018, .02], .012); });
    const tiers = [[.15, .152, .026], [.142, .21, .044], [.118, .285, .046], [.092, .357, .042], [.066, .42, .036], [.042, .474, .03]];
    for (const [r, y, h] of tiers) S.ell([0, y, -.018], [r, h, r * .98], .012);
    tiers.slice(0, 5).forEach(([r, y, h], i) => {
      const at = y + (i ? -h * .72 : 0), n = 9 - i;
      S.ring([0, at, -.018], r * (i ? .97 : 1), .0085, .003);
      for (let j = 0; j < n; j++) { const a = (j - (n - 1) / 2) * PI / n; S.ell([sin(a) * r * 1.01, at + h * .62, -.018 + cos(a) * r * 1.0], [r * .17, h * .34, r * .14], .003); }
    });
    S.ell([0, .205, .128], [.032, .058, .018], .004);
    S.ell([0, .205, .146], [.012, .022, .01], .002);
    S.cap([0, .49, -.018], [0, .535, -.018], .02, .009, .008);
  });

  S.within({ at: [-.2, .283, .028], scale: .95 }, () => gana(S, 'stand'));
  S.within({ at: [.19, .283, .028], scale: .93 }, () => gana(S, 'plead'));
}

function foot(S) {
  S.ell([0, 0, 0], [.024, .0165, .042], .01);
  for (let i = 0; i < 5; i++) S.ell([-.019 + i * .0092, -.006, .037 - abs(i - 1.2) * .0035], [.0052, .0066, .0098], .0015);
}

// A bare arm with an armlet and three bracelets.
function limb(S, a, b, c) {
  const at = (p, q, t) => p.map((v, i) => mix(v, q[i], t));
  S.tube([a, b], [.0345, .0265], .015, true);
  S.tube([b, c], [.027, .0185], .012, true);
  const lean = (p, q) => [0, 0, atan2(p[0] - q[0], q[1] - p[1])];
  const up = lean(b, a), down = c[1] > b[1] ? lean(b, c) : lean(c, b);
  S.ring(at(a, b, .42), .0305, .0056, .002, up);
  S.ell([...at(a, b, .36).slice(0, 2), a[2] + .032], [.0125, .0165, .0075], .003);
  for (const t of [.68, .78, .88]) S.ring(at(b, c, t), .0205, .0046, .001, down);
}

export function guardstone(q = 1) {
  const { w, h } = GUARD, hw = w / 2, S = new Solid(), base = .27, rim = .055, c = h - hw;
  const arch = (x, y, r) => y > c ? hypot(x, y - c) - r : abs(x) - r;
  const slab = .1, bevel = .012;
  S.shape((x, y, z) => {
    const e = max(arch(x, y, hw), -y) + bevel, f = z - slab + bevel;
    return min(max(e, f), 0) + hypot(max(e, 0), max(f, 0)) - bevel;
  }, [0, 0, 0], 1e6, 0);
  S.carve(() => S.shape((x, y, z) => max(arch(x, y, hw - rim), base - y, .035 - z), [0, 0, 0], 1e6, .01));
  king(S);
  // The flat back needs no carving.
  const p = [[-hw, 0], [hw, 0]], n = 40, back = { position: [], normal: [], uv: [], index: [] };
  for (let i = 0; i <= n; i++) p.push([cos(i / n * PI) * hw, c + sin(i / n * PI) * hw]);
  const add = (x, y, z, ...normal) => { back.position.push(x, y, z); back.normal.push(...normal); back.uv.push(1, 0); };
  p.forEach(([x, y], i) => {
    const [X, Y] = p[(i + 1) % p.length], l = hypot(X - x, Y - y), at = i * 4, N = [(Y - y) / l, (x - X) / l, 0];
    add(x, y, -.1, ...N); add(X, Y, -.1, ...N); add(X, Y, .012, ...N); add(x, y, .012, ...N);
    back.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  });
  p.forEach(([x, y], i) => { add(x, y, -.1, 0, 0, -1); if (i > 1) back.index.push(p.length * 4, p.length * 4 + i, p.length * 4 + i - 1); });
  const lo = [-hw - .02, -.012, 0], hi = [hw + .02, h + .02, .175], face = [[-.085, 1.075, .03], [.085, 1.262, .2]];
  const wide = face.map((p, i) => p.map(v => v + (i ? .009 : -.009)));
  return {
    fine: join([mesh(S, lo, hi, .0055 * q, { hole: face, shade: .022 }), mesh(S, ...wide, .0023 * q, { shade: .022 }), back]),
    coarse: join([mesh(S, lo, hi, .013, { shade: .022 }), back]),
  };
}

// ---- Stair sides and water spouts ----

// Stair balustrade: a makara at the top whose trunk runs down into a scroll.
// x is thickness, z runs outward from the top of the stair, y is up.
export const balustrade = (run, rise, thick) => {
  const slab = (z0, y0, z1, y1, r0, r1) => {
    const dz = z1 - z0, dy = y1 - y0, l = dz * dz + dy * dy;
    return (y, z) => { const h = clamp(((z - z0) * dz + (y - y0) * dy) / l, 0, 1); return hypot(z - z0 - dz * h, y - y0 - dy * h) - mix(r0, r1, h); };
  };
  const blend = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
  const end = run - .12, bars = [slab(.35, rise + .02, end - .3, .46, .25, .22), slab(.14, rise + .1, .36, rise + .14, .17, .2), slab(.34, rise + .3, .44, rise + .36, .08, .05)];
  return mesh((x, y, z) => {
    const t = abs(x) - thick / 2;
    let s = bars[0](y, z);
    s = blend(s, hypot(z - (end - .16), y - .36) - .36, .1);
    s = blend(s, bars[1](y, z), .1);
    s = blend(s, bars[2](y, z), .06);
    // Solid below the slope.
    const slope = (y - (rise + .1) + (z - .3) * (rise - .35) / (end - .55));
    s = min(s, max(slope, -z, z - end, -y));
    s = max(s, -y, -z - .05);
    // Rounded along the top, as the real ones are.
    const round = .15;
    let d = min(max(s, t) + round, 0) + hypot(max(s + round, 0), max(t + round, 0)) - round;
    const cz = z - (end - .16), cy = y - .36, r = hypot(cz, cy);
    if (r < .35 && r > .06) d += .022 * clamp(cos(r * 46 - atan2(cy, cz)) * 1.6, 0, 1) * clamp((.35 - r) * 14, 0, 1);
    return max(d, -y);
  }, [-thick / 2 - .04, -.03, -.08], [thick / 2 + .04, rise + .5, run + .32], .026);
};

// Makara-headed water spout from the lower platform.
export const gargoyle = () => {
  const S = new Solid();
  S.cap([0, 0, -.1], [0, .02, .2], .1, .1);
  S.ell([0, .05, .24], [.1, .08, .1], .04);
  S.cap([0, .08, .3], [0, .2, .42], .045, .025, .03);
  S.carve(() => S.cap([0, -.03, .25], [0, -.03, .5], .045, .045, 0));
  S.both(() => S.ell([.075, .1, .22], [.022, .022, .022], 0));
  return mesh(S, [-.15, -.16, -.24], [.15, .27, .5], .024);
};

// Everything the monument needs, slowest first. q above 1 gives lighter, rougher figures.
export const JOBS = {
  guard: guardstone,
  cracked: q => buddha('cracked', q),
  buddha: q => buddha('whole', q),
  lap: q => buddha('lap', q),
  rail: () => ({ fine: balustrade(STAIR.risers * STAIR.tread - .2, STAIR.risers * STAIR.rise, STAIR.rail) }),
  porchRail: () => ({ fine: balustrade(PORCH.risers * PORCH.tread - .1, LOW.h, STAIR.rail) }),
  lionSide: q => lion('side', q),
  lionFront: q => lion('front', q),
  lift: q => dwarf('lift', q),
  dance: q => dwarf('dance', q),
  rest: q => dwarf('rest', q),
  smallLift: q => dwarf('lift', q, .0105, .021),
  smallDance: q => dwarf('dance', q, .0105, .021),
  smallRest: q => dwarf('rest', q, .0105, .021),
  gargoyle: () => ({ fine: gargoyle() }),
};
