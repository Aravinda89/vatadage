// Relief patterns drawn as height maps, then turned into normal and shade maps.
import * as THREE from 'three';

function canvas(w, h, base = '#777') {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  return [c, g];
}

function relief(c, strength, wrap, softness = 2) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
  let a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = src[i * 4] / 255;
  const X = wrap ? x => (x + w) % w : x => Math.min(w - 1, Math.max(0, x));
  const Y = wrap ? y => (y + h) % h : y => Math.min(h - 1, Math.max(0, y));
  // Average of each pixel and its neighbours: along the rows first, then down the columns.
  const rows = new Float32Array(w * h), left = Int32Array.from({ length: w }, (_, x) => X(x - 1)), right = Int32Array.from({ length: w }, (_, x) => X(x + 1));
  const blur = (from, to) => {
    for (let y = 0, i = 0; y < h; y++) for (let x = 0, r = y * w; x < w; x++, i++) rows[i] = from[r + left[x]] + from[i] + from[r + right[x]];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0, up = Y(y - 1) * w, down = Y(y + 1) * w; x < w; x++, i++) to[i] = (rows[up + x] + rows[i] + rows[down + x]) / 9;
  };
  for (let i = 0; i < softness; i++) { blur(a, b); [a, b] = [b, a]; }
  let wide = a.slice(), tmp = new Float32Array(w * h);
  for (let i = 0; i < 6; i++) { blur(wide, tmp); [wide, tmp] = [tmp, wide]; }
  const make = () => { const q = document.createElement('canvas'); q.width = w; q.height = h; return q; };
  const nC = make(), sC = make(), n = new ImageData(w, h), s = new ImageData(w, h);
  const N = n.data, S = s.data;
  for (let y = 0, k = 0, i = 0; y < h; y++) for (let x = 0, r = y * w, up = Y(y - 1) * w, down = Y(y + 1) * w; x < w; x++, k++, i += 4) {
    const nx = (a[r + left[x]] - a[r + right[x]]) * strength, ny = (a[down + x] - a[up + x]) * strength;
    const l = Math.sqrt(nx * nx + ny * ny + 1);
    N[i] = (nx / l * .5 + .5) * 255; N[i + 1] = (ny / l * .5 + .5) * 255; N[i + 2] = (1 / l * .5 + .5) * 255;
    S[i] = S[i + 1] = S[i + 2] = (.86 + (a[k] - wide[k]) * 2.6 + (a[k] - .5) * .35) * 255;
    N[i + 3] = S[i + 3] = 255;
  }
  nC.getContext('2d').putImageData(n, 0, 0);
  sC.getContext('2d').putImageData(s, 0, 0);
  return [nC, sC].map(q => {
    const t = new THREE.CanvasTexture(q);
    t.anisotropy = 8;
    if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

// Four-petalled flowers in a diagonal lattice, for the parapet panels. One tile holds two flowers.
export function flowerPanel(tile = .27) {
  const S = 256, [c, g] = canvas(S, S, '#3a3a3a');
  const flower = (x, y) => {
    g.save(); g.translate(x, y);
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      for (const [k, col] of [[1, '#8c8c8c'], [.78, '#bdbdbd'], [.5, '#e6e6e6']]) {
        g.fillStyle = col; g.beginPath(); g.ellipse(0, -43, 31 * k, 40 * k, 0, 0, 7); g.fill();
      }
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill();
    g.restore();
  };
  for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S], [S / 2, S / 2]]) flower(x, y);
  for (const [x, y] of [[S / 2, 0], [0, S / 2], [S, S / 2], [S / 2, S]]) {
    g.fillStyle = '#999'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill();
  }
  const maps = relief(c, 3.4, true);
  maps.forEach(t => t.repeat.set(1 / tile, 1 / tile));
  return maps;
}

function animal(g, kind, s) {
  // Drawn with +x forward and -y towards the animal's back.
  const e = (x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x * s, y * s, rx * s, ry * s, r, 0, 7); g.fill(); };
  const line = (w, ...p) => {
    g.lineWidth = w * s; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    p.forEach(([x, y], i) => i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.stroke();
  };
  g.fillStyle = g.strokeStyle = '#d2d2d2';
  if (kind === 'elephant') {
    line(.17, [-.3, .05], [-.34, .46]); line(.17, [-.1, .1], [-.06, .46]);
    line(.17, [.16, .1], [.12, .46]); line(.17, [.3, .05], [.36, .44]);
    e(0, -.08, .42, .3); line(.05, [-.4, -.1], [-.5, .2]);
    line(.12, [.5, -.02], [.62, .22], [.54, .4]);
    g.fillStyle = '#efefef'; e(.44, -.16, .19, .2); g.fillStyle = '#b5b5b5'; e(.34, -.12, .1, .15);
  } else if (kind === 'horse') {
    line(.09, [-.28, .02], [-.46, .24], [-.52, .44]); line(.09, [-.24, .02], [-.2, .26], [-.32, .44]);
    line(.09, [.24, .02], [.42, .2], [.38, .42]); line(.09, [.22, .02], [.3, .26], [.52, .34]);
    e(0, -.06, .36, .17); line(.17, [.26, -.12], [.42, -.36]); line(.06, [-.34, -.1], [-.54, .02], [-.56, .18]);
    g.fillStyle = '#efefef'; e(.5, -.38, .16, .08, .5);
  } else {
    line(.05, [0, .1], [-.02, .36]); line(.05, [.1, .1], [.12, .36]);
    e(0, -.02, .34, .2, -.2); line(.09, [.24, -.1], [.36, -.34], [.44, -.4]);
    g.fillStyle = '#efefef'; e(.46, -.4, .1, .075); line(.05, [.52, -.4], [.66, -.36]);
    line(.1, [-.28, -.04], [-.48, -.16]);
  }
}

// Moonstone bands, outermost first: flames, geese, elephants, horses, creeper, petals.
export function moonstone() {
  const W = 2048, R = W / 2, [c, g] = canvas(W, R, '#6e6e6e');
  const arc = (r, w, col) => { g.strokeStyle = col; g.lineWidth = w * R; g.beginPath(); g.arc(R, 0, r * R, 0, Math.PI); g.stroke(); };
  const around = (n, r, fn) => {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (i + .5) / n;
      g.save(); g.translate(R + Math.cos(a) * r * R, Math.sin(a) * r * R); g.rotate(a + Math.PI / 2); fn(i); g.restore();
    }
  };
  arc(.965, .06, '#8f8f8f');
  around(74, .965, () => {
    g.strokeStyle = '#e2e2e2'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath();
    g.moveTo(-14, 22); g.quadraticCurveTo(12, 14, 4, -6); g.quadraticCurveTo(-2, -22, 12, -24); g.stroke();
  });
  for (const r of [.93, .838, .795, .612, .575, .438, .402, .262]) arc(r, .011, '#b9b9b9');
  for (const [r, n] of [[.816, 62], [.594, 46], [.42, 34]]) {
    around(n, r, i => { g.fillStyle = i % 2 ? '#c9c9c9' : '#9c9c9c'; g.beginPath(); g.ellipse(0, 0, 15, i % 2 ? 9 : 12, 0, 0, 7); g.fill(); });
  }
  around(30, .884, () => animal(g, 'goose', R * .083));
  around(13, .704, () => animal(g, 'elephant', R * .148));
  around(12, .507, () => animal(g, 'horse', R * .118));
  around(9, .332, i => {
    g.strokeStyle = '#d6d6d6'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, R * .048, i % 2 ? 0 : 3.1, i % 2 ? 5.2 : 8.4); g.stroke();
    g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R * .024, 0, 5); g.stroke();
    g.fillStyle = '#eee'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
  });
  arc(.23, .055, '#5c5c5c');
  around(19, .23, () => { g.fillStyle = '#d5d5d5'; g.beginPath(); g.ellipse(0, 0, 17, 26, 0, 0, 7); g.fill(); });
  g.fillStyle = '#cfcfcf'; g.beginPath(); g.arc(R, 0, R * .195, 0, 7); g.fill();
  return relief(c, 5, false, 2);
}

// A spray of leaves on a clear ground.
export function leaves() {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  let q = 7;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 95; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 98, l = 15 + rnd() * 13, v = 150 + rnd() * 105 | 0;
    g.save(); g.translate(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); g.rotate(rnd() * 6.283);
    g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, l, l * .42, 0, 0, 7); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

// Placeholder for the lost wall paintings: a red ground with lotus roundels and borders.
export function mural() {
  const W = 512, H = 512, [c, g] = canvas(W, H, '#8a3a26');
  const band = (y, h, col) => { g.fillStyle = col; g.fillRect(0, y, W, h); };
  band(0, 26, '#e2b95d'); band(26, 10, '#3b2320'); band(H - 40, 40, '#e2b95d'); band(H - 50, 10, '#3b2320');
  for (let x = 16; x < W; x += 32) {
    g.fillStyle = '#7c2f22'; g.beginPath(); g.arc(x, H - 20, 9, 0, 7); g.arc(x, 13, 6, 0, 7); g.fill();
  }
  const lotus = (x, y, r) => {
    for (const [k, col] of [[1, '#efe0ba'], [.72, '#d99b4a'], [.42, '#f3ead0']]) {
      g.fillStyle = col;
      for (let i = 0; i < 12; i++) {
        g.save(); g.translate(x, y); g.rotate(i * Math.PI / 6 + (k < 1 ? .26 : 0));
        g.beginPath(); g.ellipse(0, -r * k * .62, r * k * .17, r * k * .4, 0, 0, 7); g.fill(); g.restore();
      }
    }
    g.fillStyle = '#8a3a26'; g.beginPath(); g.arc(x, y, r * .15, 0, 7); g.fill();
  };
  lotus(W / 2, 246, 128); lotus(0, 246, 74); lotus(W, 246, 74);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(1 / 1.3, 1);
  t.offset.y = -.4; // the band starts 1.4 m above the floor
  return t;
}
