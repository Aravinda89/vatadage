import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rad = d => d * Math.PI / 180;

// Repeatable random numbers, so the ruin looks the same every time.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Local frame at a bearing: +z points outward, y is up, x runs sideways.
export function place(r, y, deg, scale = 1, lateral = 0) {
  const a = rad(deg), m = new THREE.Matrix4().makeRotationY(Math.PI - a);
  const off = new THREE.Vector3(lateral, 0, r).applyMatrix4(m);
  const s = Array.isArray(scale) ? scale : [scale, scale, scale];
  m.scale(new THREE.Vector3(...s));
  m.setPosition(off.x, y, off.z);
  return m;
}

export function box(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function signedArea(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

// Keep the part of a profile below (or above) a height.
export function clip(profile, h, keepBelow = true) {
  const inside = p => keepBelow ? p[1] <= h : p[1] >= h, out = [];
  for (let i = 0; i < profile.length; i++) {
    const a = profile[i], b = profile[(i + 1) % profile.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (h - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * t, h]);
    }
  }
  return out;
}

// Sweep a closed [radius, height] profile between two bearings.
export function sweep(profile, deg0, deg1, y = 0, maxStep = 0.45) {
  const p = signedArea(profile) < 0 ? [...profile].reverse() : profile;
  const a0 = rad(deg0), a1 = rad(deg1), full = Math.abs(deg1 - deg0) >= 359.99;
  const rMax = Math.max(...p.map(q => q[0]));
  const n = Math.max(1, Math.ceil((a1 - a0) * rMax / maxStep));
  const pos = [], nor = [], uv = [], idx = [];
  const at = (r, h, a) => [r * Math.sin(a), h + y, -r * Math.cos(a)];
  for (let e = 0; e < p.length; e++) {
    const A = p[e], B = p[(e + 1) % p.length];
    const dr = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dr, dy);
    if (len < 1e-5 || (A[0] < 1e-5 && B[0] < 1e-5)) continue;
    const nr = dy / len, ny = -dr / len, base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n;
      pos.push(...at(A[0], A[1], a), ...at(B[0], B[1], a));
      nor.push(nr * Math.sin(a), ny, -nr * Math.cos(a), nr * Math.sin(a), ny, -nr * Math.cos(a));
      uv.push(a * rMax, A[1], a * rMax, B[1]);
    }
    for (let i = 0; i < n; i++) {
      const q = base + i * 2;
      idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
    }
  }
  if (!full) {
    const tris = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []);
    for (const [a, s] of [[a0, -1], [a1, 1]]) {
      const base = pos.length / 3;
      for (const q of p) {
        pos.push(...at(q[0], q[1], a));
        nor.push(s * Math.cos(a), 0, s * Math.sin(a));
        uv.push(q[0], q[1]);
      }
      for (const t of tris) idx.push(base + t[0], base + t[1], base + t[2]);
    }
  }
  // Turn every triangle to face the way its normal points.
  const v = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let i = 0; i < idx.length; i += 3) {
    const a = v(idx[i]), b = v(idx[i + 1]), c = v(idx[i + 2]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const k = idx[i] * 3;
    const d = (u[1] * w[2] - u[2] * w[1]) * nor[k] + (u[2] * w[0] - u[0] * w[2]) * nor[k + 1] +
      (u[0] * w[1] - u[1] * w[0]) * nor[k + 2];
    if (d < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Mirroring turns a shape inside out, so its triangles have to be reversed to match.
function reversed(g) {
  const i = Array.from(g.index.array);
  for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
  g.setIndex(i);
  return g;
}

function tidy(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  g.morphAttributes = {};
  g.clearGroups();
  return g;
}

// Collects shapes by material, then joins them into as few meshes as possible.
export class Builder {
  constructor(material) { this.material = material; this.parts = new Map(); this.group = new THREE.Group(); this.figures = []; }
  add(key, geometry, matrix) {
    const g = tidy(geometry.clone());
    if (matrix) {
      g.applyMatrix4(matrix);
      if (matrix.determinant() < 0) reversed(g);
    }
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
  }
  many(key, geometry, matrices) {
    if (!matrices.length) return [];
    const mirrored = matrices.filter(x => x.determinant() < 0);
    if (mirrored.length && mirrored.length < matrices.length)
      return [...this.many(key, geometry, matrices.filter(x => x.determinant() >= 0)), ...this.many(key, geometry, mirrored)];
    if (mirrored.length) geometry = geometry.userData.mirror ??= reversed(tidy(geometry.clone()));
    const m = new THREE.InstancedMesh(geometry, this.material(key), matrices.length);
    matrices.forEach((x, i) => m.setMatrixAt(i, x));
    m.castShadow = m.receiveShadow = true;
    m.computeBoundingSphere();
    this.group.add(m);
    return [m];
  }
  // Carved figures, in groups by bearing. Each group shows its close version only within reach metres.
  carve(key, { fine, coarse }, matrices, reach) {
    const groups = new Map(), at = new THREE.Vector3();
    for (const m of matrices) {
      at.setFromMatrixPosition(m);
      const k = Math.round(Math.atan2(at.x, -at.z) / Math.PI * 6 + 12) % 12;
      groups.set(k, [...groups.get(k) ?? [], m]);
    }
    for (const list of groups.values()) {
      const ball = new THREE.Box3().setFromPoints(list.map(m => at.setFromMatrixPosition(m).clone())).getBoundingSphere(new THREE.Sphere());
      this.figures.push({ near: this.many(key, fine, list), far: this.many(key, coarse, list), ball, reach });
    }
  }
  finish() {
    for (const [key, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list), this.material(key));
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
    this.parts.clear();
    return this.group;
  }
}
