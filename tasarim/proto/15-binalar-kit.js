// tasarim/proto/15-binalar-kit.js — PROTOTYPE of stage 15 (building facades), not game code.
// Runs INSIDE the game page (15-binalar.html loads the game in a frame whose storage writes stay
// in memory) and swaps the facade/plain geometry and the facade material of every city segment.
// The builder below is src/city.js buildVariant with the SAME rng call sequence (footprints, heights,
// billboards, Bugle anchors, cars stay identical); every new decision uses a second rng.
// What the coder takes from here: Facade2 (+ aBld attribute), makeBuilding2 / extras2, FRAG_* chunks,
// bake(). See tasarim/15-binalar.md for the decisions.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { game } from '../../src/game.js';
import { CONFIG } from '../../src/config.js';
import { toonMaterial } from '../../src/models/toon.js';
import { TRACK } from '../../src/world.js';
import { events } from '../../src/events.js';
import { phaseAt } from '../../src/city-logic.js';
import * as X from './15-binalar-tex.js';

// ------------------------------------------------------------------ = src/city.js constants
const CITY = { streetDrop: 11, variants: 12, crossStreetVariants: [3, 7, 10], depth: 9, frontMin: 7.0, frontMax: 9.0, backX: 26, ...(CONFIG.city || {}) };
const SY = -CITY.streetDrop, SEG_L = CONFIG.world.segmentLength, HALF_L = SEG_L / 2;
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const randInt = (a, b, rng) => a + Math.floor(rng() * (b - a + 1));
const _c = new THREE.Color();
function mulHex(hex, f) { _c.setHex(hex); _c.multiplyScalar(f); return _c.getHex(); }
function shade(y) { if (y < 0) return THREE.MathUtils.lerp(0.62, 0.9, THREE.MathUtils.clamp((y - SY) / -SY, 0, 1)); return 0.9 + 0.1 * Math.min(1, y / 20); }
const PAL = {
  brown: [0x8a4f3c, 0x7a4636, 0x9a6648, 0x6f4a3e, 0xa0674a], brick: [0xc0553f, 0xb34a38, 0xcc6a4a, 0xa8573f, 0xd07a52],
  mid: [0xe9d9b0, 0xf0cf7c, 0xaecae0, 0xeaa9a0, 0xa9d9b9, 0xf3e3c8], glass: [0x6ec6d9, 0x7ab0e8, 0x8bd6c0, 0xa9c8dc],
  stone: [0xcfc8bb, 0xbfb8aa, 0xd9d0c0], roof: 0x5d5a62, shop: [0x2e5a4d, 0x2a3556, 0x6a2230, 0x24262c, 0x7a4a1e],
  awning: [0xe8473a, 0x2f80ed, 0xf2b632, 0x3ebd7a, 0xf5f0e6], ad: [0xe64a3c, 0x2f80ed, 0xf2b632, 0x3ebd7a, 0x9b59b6, 0xff7a3d],
  car: [0xf6c026, 0xf6c026, 0xe0453a, 0x3b7de0, 0xf2f2f2, 0x3a9a5b], steel: 0x4c5562, asphalt: 0x6d717a, sidewalk: 0xc9c3b7,
};
const INK = 0x1c1016;
const STY = { brown: { fl: [4, 5], floorH: 3.2, cellW: 3.0 }, walk: { fl: [5, 7], floorH: 3.0, cellW: 2.8 }, mid: { fl: [8, 12], floorH: 3.2, cellW: 3.2 }, tower: { fl: [20, 32], floorH: 1.9, cellW: 1.7 } };
const TI = { B: 0, W: 1, D: 2, L: 3, G: 4, party: 5 };

// ------------------------------------------------------------------ facade builder with aBld
// aBld = (type index, floors incl. ground floor (99 = no crown), hash seed, door bay or -9)
class Facade2 {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.bld = []; this.idx = []; }
  quad(axis, coord, nSign, a0, a1, y0, y1, tint, uvp, bld) {
    if (a1 - a0 < 0.05 || y1 - y0 < 0.05) return;
    const stops = [y0];
    for (const s of [0, 20]) if (s > y0 + 0.01 && s < y1 - 0.01) stops.push(s);
    stops.push(y1);
    for (let i = 0; i < stops.length - 1; i++) this._q(axis, coord, nSign, a0, a1, stops[i], stops[i + 1], tint, uvp, bld);
  }
  _q(axis, coord, nSign, a0, a1, ya, yb, tint, uvp, bld) {
    const base = this.pos.length / 3;
    _c.setHex(tint);
    for (const [a, y] of [[a0, ya], [a1, ya], [a1, yb], [a0, yb]]) {
      if (axis === 'x') this.pos.push(coord, y, a); else this.pos.push(a, y, coord);
      this.nor.push(axis === 'x' ? nSign : 0, 0, axis === 'z' ? nSign : 0);
      this.uv.push((a - uvp.uo) * uvp.us, (uvp.v0 || 0) + (y - uvp.vo) * uvp.vs);
      const k = shade(y);
      this.col.push(_c.r * k, _c.g * k, _c.b * k);
      this.bld.push(...bld);
    }
    const flip = axis === 'x' ? nSign > 0 : nSign < 0;
    if (flip) this.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    else this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aBld', new THREE.Float32BufferAttribute(this.bld, 4));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}

function finishPlain(list, g, color, cx, cy, cz, rx = 0, ry = 0, rz = 0) {
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  g.translate(cx, cy, cz); g.deleteAttribute('uv');
  const p = g.attributes.position, arr = new Float32Array(p.count * 3);
  _c.setHex(color);
  for (let i = 0; i < p.count; i++) { const k = shade(p.getY(i)); arr[i * 3] = _c.r * k; arr[i * 3 + 1] = _c.g * k; arr[i * 3 + 2] = _c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  list.push(g);
}
function pBox(list, cx, cy, cz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) { finishPlain(list, new THREE.BoxGeometry(sx, sy, sz, 1, 1, Math.max(1, Math.round(sz / 5))), color, cx, cy, cz, rx, ry, rz); }
function pCyl(list, cx, cy, cz, rTop, rBot, h, seg, color) { finishPlain(list, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), color, cx, cy, cz); }

// One block face set. Front u reads left-to-right from the track; the shader mirrors the cell on
// mirrored chunks (det(modelMatrix) < 0), so shop letters never read backwards.
function addFront(F, s, r0, depth, zA, zB, yA, yB, tint, t, baseH, seed, door, noCrown) {
  const S = X.SHAPE[t], w = zB - zA, n = Math.max(1, Math.round(w / S.bay));
  const upper = baseH > 0 ? Math.max(1, Math.round((yB - yA - baseH) / S.floor)) : Math.max(1, Math.round((yB - yA) / S.floor));
  const floors = noCrown ? 99 : upper + 1;
  const bld = [TI[t], floors, seed, door];
  const front = { uo: s > 0 ? zA : zB, us: (s * n) / w };
  const xa = s * r0;
  if (baseH > 0) {
    F.quad('x', xa, -s, zA, zB, yA, yA + baseH, tint, { ...front, vo: yA, vs: 1 / baseH, v0: 0 }, bld);
    F.quad('x', xa, -s, zA, zB, yA + baseH, yB, tint, { ...front, vo: yA + baseH, vs: upper / (yB - yA - baseH), v0: 1 }, bld);
  } else F.quad('x', xa, -s, zA, zB, yA, yB, tint, { ...front, vo: yA, vs: upper / (yB - yA), v0: 1 }, bld);
  // side walls: windows round the corner for D/L/G, blank party brick for row houses
  const xb = s * (r0 + depth), xmin = Math.min(xa, xb), xmax = Math.max(xa, xb);
  const sideBld = [t === 'W' || t === 'B' ? TI.party : TI[t], floors, seed + 11, -9];
  const vs = { vo: yA, vs: (upper + (baseH > 0 ? 1 : 0)) / (yB - yA), v0: baseH > 0 ? 0 : 1 };
  F.quad('z', zA, -1, xmin, xmax, yA, yB, tint, { uo: xmax, us: -1 / S.bay, ...vs }, sideBld);
  F.quad('z', zB, 1, xmin, xmax, yA, yB, tint, { uo: xmin, us: 1 / S.bay, ...vs }, sideBld);
  return { n, upper };
}

// roof slab, parapets, ink corner lines (= city.js addSolid without its one-size cornice)
function roofAndInk(P, s, r0, depth, zA, zB, yA, yB, tint, roofCol) {
  const w = zB - zA, zc = (zA + zB) / 2, par = mulHex(tint, 1.08);
  pBox(P, s * (r0 + depth / 2), yB + 0.08, zc, depth, 0.16, w, roofCol);
  pBox(P, s * (r0 + 0.12), yB + 0.4, zc, 0.24, 0.5, w, par);
  pBox(P, s * (r0 + depth - 0.12), yB + 0.4, zc, 0.24, 0.5, w, par);
  pBox(P, s * (r0 + depth / 2), yB + 0.4, zA + 0.12, depth, 0.5, 0.24, par);
  pBox(P, s * (r0 + depth / 2), yB + 0.4, zB - 0.12, depth, 0.5, 0.24, par);
  pBox(P, s * (r0 - 0.03), (yA + yB) / 2, zA + 0.06, 0.1, yB - yA, 0.12, INK);
  pBox(P, s * (r0 - 0.03), (yA + yB) / 2, zB - 0.06, 0.1, yB - yA, 0.12, INK);
}

// Type-specific depth: storefront ledge, stoop, deco piers + setbacks, loft columns, cornices.
// (only boxes: they merge into the existing plain mesh = +0 draw calls)
function extras(P, s, r0, depth, zA, zB, yA, yB, t, T, tint, n, door, baseH, crown, awning, r2) {
  const w = zB - zA, zc = (zA + zB) / 2, bayZ = (k) => (s > 0 ? zA + ((k + 0.5) * w) / n : zB - ((k + 0.5) * w) / n);
  const trim = X.hexToInt(T.trim), accent = X.hexToInt(T.accent);
  const edge = (k) => zA + (k * w) / n;
  if (t !== 'G' && baseH > 0) pBox(P, s * (r0 - 0.17), yA + baseH + 0.08, zc, 0.34, 0.24, w - 0.08, t === 'B' ? mulHex(tint, 0.85) : t === 'W' ? accent : trim);
  if (t === 'B' && door >= 0) { // three-step stoop with cheek walls in front of the door bay
    const z = bayZ(door), st = mulHex(tint, 0.85);
    for (let i = 0; i < 3; i++) { const d = 1.5 - i * 0.42; pBox(P, s * (r0 - d / 2), yA + 0.33 * (i + 0.5), z, d, 0.33, 1.4, st); }
    for (const dz of [-0.78, 0.78]) pBox(P, s * (r0 - 0.78), yA + 0.55, z + dz, 1.56, 1.1, 0.16, mulHex(tint, 0.7));
  }
  if (t === 'D') for (let k = 0; k <= n; k++) pBox(P, s * (r0 - 0.09), (yA + baseH + yB) / 2, edge(k), 0.18, yB - yA - baseH, 0.3, mulHex(tint, 1.07));
  if (t === 'L') for (let k = 0; k <= n; k++) pBox(P, s * (r0 - 0.1), yA + baseH / 2, edge(k), 0.2, baseH, 0.26, trim);
  if (t === 'D' && door >= 0) pBox(P, s * (r0 - 0.55), yA + baseH * 0.64, bayZ(door), 1.1, 0.12, (w / n) * 0.9, accent);
  if ((t === 'W' || t === 'L') && awning !== null) pBox(P, s * (r0 - 0.7), yA + baseH * 0.7, zc, 1.3, 0.08, (w - 0.5) * 0.7, awning, 0, 0, s * 0.38);
  // crown
  if (t === 'G') return;
  if (t === 'D') {
    if (crown === 'C') { pBox(P, s * (r0 - 0.08), yB + 0.1, zc, 0.36, 0.24, w + 0.1, mulHex(tint, 1.1)); return; }
    const tiers = crown === 'B' ? 3 : 2;
    let y = yB + 0.16;
    for (let i = 1; i <= tiers; i++) { // setback tiers stacked on the roof, each smaller and a shade darker
      const inset = i * 1.3, h = 2.4 - i * 0.4;
      if (depth - inset * 2 < 1 || w - inset * 2 < 1) break;
      pBox(P, s * (r0 + depth / 2), y + h / 2, zc, depth - inset * 2, h, w - inset * 2, mulHex(tint, 1 - i * 0.05));
      y += h;
    }
    if (crown === 'B') pCyl(P, s * (r0 + depth / 2), y + 2, zc, 0.04, 0.25, 4, 6, accent);
    return;
  }
  const corn = t === 'B' ? trim : t === 'W' ? accent : trim;
  if (crown === 'C') { pBox(P, s * (r0 - 0.1), yB + 0.05, zc, 0.32, 0.2, w + 0.1, mulHex(tint, 1.12)); return; }
  pBox(P, s * (r0 - 0.42), yB - 0.2, zc, 0.84, 0.5, w + 0.3, corn);                 // projecting cornice
  pBox(P, s * (r0 - 0.05), yB - 0.5, zc, 0.12, 0.1, w, INK);
  const nb = Math.min(5, n + 1);
  for (let k = 0; k < nb; k++) pBox(P, s * (r0 - 0.24), yB - 0.72, zA + 0.3 + (k * (w - 0.6)) / Math.max(1, nb - 1), 0.48, 0.5, 0.2, corn);
  if (crown === 'B') pBox(P, s * (r0 + 0.3), yB + 0.75, zc, 0.6, 1.1, Math.min(4, w * 0.4), corn); // raised name block
}

function addFireEscape(P, s, r0, zc, yA, floors, floorH) {
  const steel = 0x2c2f36, px = s * (r0 - 0.5), fx = s * (r0 - 1.0);
  for (let f = 1; f < floors; f++) {
    const y = yA + f * floorH + 0.5;
    pBox(P, px, y, zc, 1.0, 0.07, 2.6, steel); pBox(P, fx, y + 0.95, zc, 0.06, 0.06, 2.6, steel);
    pBox(P, px, y + 0.95, zc - 1.3, 1.0, 0.06, 0.06, steel); pBox(P, px, y + 0.95, zc + 1.3, 1.0, 0.06, 0.06, steel);
    pBox(P, fx, y + 0.5, zc - 1.3, 0.05, 0.95, 0.05, steel); pBox(P, fx, y + 0.5, zc + 1.3, 0.05, 0.95, 0.05, steel);
    if (f < floors - 1) { const L = Math.hypot(floorH, 2.2), ang = Math.atan2(floorH, 2.2) * (f % 2 ? 1 : -1); pBox(P, px, y + floorH / 2, zc, 0.5, 0.07, L, steel, ang); }
  }
}
function addWaterTower(P, x, y, z) {
  const wood = 0x8d5d3c;
  for (const dx of [-0.65, 0.65]) for (const dz of [-0.65, 0.65]) pBox(P, x + dx, y + 0.8, z + dz, 0.14, 1.6, 0.14, 0x3d3a40);
  pBox(P, x, y + 1.62, z, 1.7, 0.1, 1.7, 0x3d3a40); pCyl(P, x, y + 2.55, z, 0.95, 0.95, 1.7, 10, wood);
  pCyl(P, x, y + 2.2, z, 1.0, 1.0, 0.07, 10, 0x2f2f33); pCyl(P, x, y + 2.95, z, 1.0, 1.0, 0.07, 10, 0x2f2f33); pCyl(P, x, y + 3.75, z, 0.02, 1.1, 0.8, 10, 0x56463b);
}
function addBillboard(P, anchors, s, cx, y, cz, wB, rng) {
  const ry = -s * 0.5, cs = Math.cos(ry), sn = Math.sin(ry), at = (lx, ly, lz) => [cx + lx * cs + lz * sn, y + ly, cz - lx * sn + lz * cs], hB = 2.6, base = pick(PAL.ad, rng);
  for (const lx of [-wB * 0.32, wB * 0.32]) { const p = at(lx, 0.7, 0); pBox(P, p[0], p[1], p[2], 0.2, 1.4, 0.2, 0x35363c, 0, ry); }
  let p = at(0, 1.4 + hB / 2, 0); pBox(P, p[0], p[1], p[2], wB, hB, 0.24, 0x2f3036, 0, ry);
  p = at(0, 1.4 + hB / 2, 0.14); pBox(P, p[0], p[1], p[2], wB - 0.4, hB - 0.4, 0.06, base, 0, ry);
  p = at(0, 1.4 + hB / 2, 0.2); anchors.push({ kind: 'bugle', x: p[0], y: p[1], z: p[2], ry, w: 4.4, h: 2.2 });
}
function addBladeSign(P, s, r0, y, z, rng) {
  pBox(P, s * (r0 - 0.5), y, z, 1.0, 0.08, 0.08, 0x2c2f36); pBox(P, s * (r0 - 0.7), y - 0.7, z, 0.9, 1.3, 0.14, pick(PAL.ad, rng)); pBox(P, s * (r0 - 0.7), y - 0.7, z + 0.09, 0.6, 0.8, 0.04, 0xf7f1e4);
}
function addRoofClutter(P, s, r0, depth, zA, zB, yB, rng) {
  const w = zB - zA;
  if (w > 3.5) { const n = randInt(1, 2, rng); for (let i = 0; i < n; i++) { const x = s * (r0 + 2 + rng() * (depth - 4)), z = zA + 1 + rng() * (w - 2); pBox(P, x, yB + 0.6, z, 1.5, 0.9, 1.1, 0xa2a8b0); pCyl(P, x, yB + 1.1, z, 0.35, 0.35, 0.12, 8, 0x3d3a40); } }
}
// same rng calls as city.js addShop; returns the awning colour or null
function shopRng(w, rng) { if (w < 3) return null; pick(PAL.shop, rng); return rng() < 0.75 ? pick(PAL.awning, rng) : null; }

function makeBuilding2(F, P, anchors, s, type, zA, zB, front, rng, ctx) {
  F.buildings.push({ side: s, front, zA, zB, base: SY });
  const sty = STY[type], depth = CITY.depth, w = zB - zA, zc = (zA + zB) / 2, r2 = ctx.r2, O = ctx.opts, PS = X.PALETTES[O.pal];
  const tintOf = (t, i) => X.hexToInt(PS[t].walls[i % PS[t].walls.length]);
  if (type === 'tower') {
    const podH = 10;
    pick(PAL.stone, rng);
    const tP = choose(ctx, 'mid', 3, 'D');                 // podium: deco base, no crown
    const podTint = tintOf('D', tP.pal);
    const pd = addFront(F, s, front, depth, zA, zB, SY, SY + podH, podTint, 'D', X.SHAPE.D.base, Math.floor(r2() * 97), Math.floor(r2() * 3), true);
    roofAndInk(P, s, front, depth, zA, zB, SY, SY + podH, podTint, PAL.roof);
    extras(P, s, front, depth, zA, zB, SY, SY + podH, 'D', PS.D, podTint, pd.n, -1, X.SHAPE.D.base, 'C', shopRng(w, rng), r2);
    const floors = randInt(sty.fl[0], sty.fl[1], rng), top = SY + podH + floors * sty.floorH, r0 = front + 1.6, zA2 = zA + 0.6, zB2 = zB - 0.6;
    pick(PAL.glass, rng);
    const gi = choosePalette('G', ctx, r2), gTint = tintOf('G', gi);
    ctx.prev = { type: 'G', pal: gi };
    addFront(F, s, r0, depth - 1.6, zA2, zB2, SY + podH, top, gTint, 'G', 0, Math.floor(r2() * 97), -9, false);
    roofAndInk(P, s, r0, depth - 1.6, zA2, zB2, SY + podH, top, gTint, 0x474b55);
    const cx = s * (r0 + (depth - 1.6) / 2), zc2 = (zA2 + zB2) / 2;
    pBox(P, cx, top + 1.6, zc2, (depth - 1.6) * 0.6, 3, (zB2 - zA2) * 0.6, mulHex(gTint, 0.55));
    pCyl(P, cx, top + 5.5, zc2, 0.05, 0.12, 5, 6, 0x35363c);
    if (rng() < 0.5) pBox(P, cx, top + 3.4, zc2, 0.2, 0.25, 0.2, 0xe8473a);
    return;
  }
  const floors = randInt(sty.fl[0], sty.fl[1], rng), yB = SY + floors * sty.floorH;
  pick(type === 'brown' ? PAL.brown : type === 'walk' ? PAL.brick : PAL.mid, rng);
  const c = choose(ctx, type, floors), t = c.type, tint = tintOf(t, c.pal), S = X.SHAPE[t];
  const n = Math.max(1, Math.round(w / S.bay));
  const door = t === 'G' ? -9 : t === 'B' ? (r2() < 0.5 ? 0 : n - 1) : Math.floor(r2() * n);
  addFront(F, s, front, depth, zA, zB, SY, yB, tint, t, S.base, Math.floor(r2() * 97), door, false);
  roofAndInk(P, s, front, depth, zA, zB, SY, yB, tint, PAL.roof);
  const awning = shopRng(w, rng);
  extras(P, s, front, depth, zA, zB, SY, yB, t, PS[t], tint, n, door, S.base, O.crown, awning, r2);
  const feZ = type === 'walk' && w > 4.5 ? zc + (rng() - 0.5) * (w - 4) : null;
  if (feZ !== null && t === 'W') addFireEscape(P, s, front, feZ, SY + S.base - S.floor, Math.round((yB - SY - S.base) / S.floor) + 1, S.floor);
  if (type !== 'mid' && rng() < 0.4) addBladeSign(P, s, front, SY + sty.floorH * 2.4, zA + 0.8 + rng() * (w - 1.6), rng);
  if (type === 'mid' && rng() < 0.5) addBladeSign(P, s, front, SY + sty.floorH * 3.4, zA + 0.8 + rng() * (w - 1.6), rng);
  addRoofClutter(P, s, front, depth, zA, zB, yB, rng);
  const wtChance = type === 'brown' ? 0.25 : 0.5;
  if (w >= 5 && rng() < wtChance) addWaterTower(P, s * (front + 2.2 + rng() * 2), yB + 0.15, zA + 1.5 + rng() * (w - 3));
  const bbChance = type === 'mid' ? 0.4 : type === 'walk' ? 0.25 : 0;
  if (w >= 6.5 && rng() < bbChance) addBillboard(P, anchors, s, s * (front + depth * 0.35), yB + 0.15, zc, Math.min(6, w - 1.2), rng);
}
function choose(ctx, old, floors, force) {
  const t = force || X.chooseType(old, ctx.prev, ctx.r2, floors);
  const pal = choosePalette(t, ctx, ctx.r2);
  ctx.prev = { type: t, pal };
  return { type: t, pal };
}
function choosePalette(t, ctx, r2) { return X.choosePalette(t, ctx.prev, r2, X.PALETTES[ctx.opts.pal][t].walls.length); }

function addCar(P, x, z, color) {
  const y = SY; pBox(P, x, y + 0.5, z, 1.9, 0.62, 4.3, color); pBox(P, x, y + 1.08, z - 0.1, 1.7, 0.55, 2.3, 0x9fd2ea); pBox(P, x, y + 1.4, z - 0.1, 1.72, 0.1, 2.05, color);
  pBox(P, x, y + 0.28, z + 1.35, 2.05, 0.5, 0.7, 0x23242a); pBox(P, x, y + 0.28, z - 1.35, 2.05, 0.5, 0.7, 0x23242a); if (color === 0xf6c026) pBox(P, x, y + 1.55, z - 0.1, 0.5, 0.18, 0.25, 0xfff2b0);
}
function addPortalFrame(P, z) {
  const bottom = TRACK.deckBottom, colH = bottom - SY;
  for (const x of [-3.15, 3.15]) { pBox(P, x, SY + colH / 2, z, 0.85, colH, 0.85, PAL.steel); pBox(P, x, SY + 0.3, z, 1.3, 0.6, 1.3, 0x626b78); pBox(P, x, SY + 3.2, z, 1.0, 0.18, 1.0, 0x626b78); }
  pBox(P, 0, bottom - 0.5, z, 8.1, 1.0, 1.0, PAL.steel);
  const dx = 6.3, dy = 4.0, ang = Math.atan2(dy, dx), len = Math.hypot(dx, dy);
  pBox(P, 0, bottom - 1.0 - dy / 2, z, len, 0.22, 0.22, 0x626b78, 0, 0, ang); pBox(P, 0, bottom - 1.0 - dy / 2, z, len, 0.22, 0.22, 0x626b78, 0, 0, -ang);
}
function addLamp(P, x, z, s) { pCyl(P, x, SY + 2.3, z, 0.07, 0.1, 4.6, 6, 0x34373d); pBox(P, x - s * 0.5, SY + 4.6, z, 1.0, 0.08, 0.1, 0x34373d); pBox(P, x - s * 1.0, SY + 4.5, z, 0.5, 0.14, 0.26, 0xfff0b8); }

function layoutSide2(F, P, anchors, s, rng, gap, ctx) {
  const ranges = gap ? [[-HALF_L, gap.c - gap.w / 2], [gap.c + gap.w / 2, HALF_L]] : [[-HALF_L, HALF_L]];
  const baseFront = CITY.frontMin + rng() * (CITY.frontMax - CITY.frontMin);
  let prev = '', lampDone = false;
  ctx.prev = { type: '', pal: -1 };
  for (const [a, b] of ranges) {
    let z = a;
    while (b - z > 0.3) {
      const rem = b - z;
      let w = 5.5 + rng() * 5.5;
      if (rem - w < 4.5) w = rem;
      const r = rng();
      let type = r < 0.27 ? 'brown' : r < 0.57 ? 'walk' : r < 0.82 ? 'mid' : 'tower';
      if (type === prev && rng() < 0.7) type = type === 'walk' ? 'mid' : 'walk';
      if (type === 'tower' && w < 7.5) type = 'mid';
      prev = type;
      const front = baseFront + (rng() < 0.35 ? rng() * 1.0 : 0);
      makeBuilding2(F, P, anchors, s, type, z, z + w, front, rng, ctx);
      ctx.log.push(ctx.prev.type + ctx.prev.pal);
      pBox(P, s * (front - 1.25), SY + 0.1, z + w / 2, 2.5, 0.2, w, PAL.sidewalk);
      if (!lampDone && w > 5 && rng() < 0.6) { addLamp(P, s * (front - 2.3), z + w / 2, s); lampDone = true; }
      z += w;
    }
    ctx.log.push('|');
  }
  // tall back wall: crowns of all four masonry types close the view
  let z = -HALF_L;
  const PS = X.PALETTES[ctx.opts.pal];
  let bp = '';
  while (HALF_L - z > 0.3) {
    let w = 6 + rng() * 6;
    if (HALF_L - z - w < 4) w = HALF_L - z;
    const H = 30 + rng() * 30, floors = Math.round(H / 3.3);
    pick(rng() < 0.5 ? PAL.brick : PAL.mid, rng);
    let t = ['W', 'D', 'L', 'B'][Math.floor(ctx.r2() * 4)];
    if (t === bp) t = t === 'D' ? 'L' : 'D';
    bp = t;
    const tint = mulHex(X.hexToInt(PS[t].walls[Math.floor(ctx.r2() * PS[t].walls.length)]), 0.95), n = Math.max(1, Math.round(w / 3.6));
    F.quad('x', s * CITY.backX, -s, z, z + w, SY, SY + floors * 3.3, tint, { uo: s > 0 ? z : z + w, us: (s * n) / w, vo: SY, vs: 1 / 3.3, v0: 0 }, [TI[t], floors, Math.floor(ctx.r2() * 97), -9]);
    z += w;
  }
}

export function buildVariant2(index, opts) {
  const rng = mulberry32(7000 + index * 7919);
  const ctx = { r2: mulberry32(15015 + index * 104729), opts, prev: null, log: [] };
  const F = new Facade2(); F.buildings = [];
  const P = [], anchors = [];
  const gap = CITY.crossStreetVariants.includes(index) ? { c: (rng() - 0.5) * 6, w: 7.5 } : null;
  pBox(P, 0, SY - 0.3, 0, 76, 0.6, SEG_L, PAL.asphalt);
  addPortalFrame(P, -5); addPortalFrame(P, 5);
  for (const x of [-3.6, 3.6]) pBox(P, x, TRACK.deckBottom - 0.35, 0, 0.3, 0.7, SEG_L, PAL.steel);
  layoutSide2(F, P, anchors, 1, rng, gap, ctx);
  layoutSide2(F, P, anchors, -1, rng, gap, ctx);
  const lanes = [-5.4, -1.7, 1.7, 5.4], nCars = randInt(1, 3, rng), used = new Set();
  for (let i = 0; i < nCars; i++) {
    const x = lanes[Math.floor(rng() * lanes.length)], z = (rng() - 0.5) * 12, key = x + '|' + Math.round(z / 5);
    if (used.has(key)) continue; used.add(key);
    if (gap && Math.abs(z - gap.c) < 3) continue;
    addCar(P, x, z, pick(PAL.car, rng));
  }
  if (gap) {
    for (let x = -6.5; x <= 6.5; x += 1.1) pBox(P, x, SY + 0.02, gap.c, 0.5, 0.04, 2.6, 0xeeeeee);
    for (const s of [-1, 1]) for (let x = 10; x < 36; x += 3.2) pBox(P, s * x, SY + 0.02, gap.c, 1.6, 0.04, 0.2, 0xf2d24a);
  }
  const plain = mergeGeometries(P); plain.computeBoundingSphere();
  for (const g of P) g.dispose();
  return { facade: F.build(), plain, anchors, buildings: F.buildings, log: ctx.log };
}

// ------------------------------------------------------------------ facade material + shader
const FRAG_HEAD = /* glsl */`
uniform float uWinOn, uSheen, uWeather;
uniform vec3 uSkyTop, uSkyHor;
uniform vec4 uRoleA[ 6 ], uRoleB[ 6 ], uRoleC[ 6 ];
flat varying vec4 vBld; varying float vH; flat varying float vMir;
float bHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }`;
// cell choice: ground floor = shop / door bay, top floor = crown, every n-th floor = band, else a hashed shaft cell
export const FRAG_MAP = /* glsl */`
  vec2 bQ = vMapUv, bI = floor( bQ ), bF = fract( bQ );
  if ( vMir > 0.5 ) bF.x = 1.0 - bF.x;
  int bT = int( vBld.x + 0.5 );
  vec4 bA = uRoleA[ bT ], bB = uRoleB[ bT ];
  float bS = floor( vBld.z + 0.5 );   // integer seed: a hash of an interpolated float sparkles per pixel
  float bR = bHash( bI + bS );
  float bIdx = bA.x + min( floor( bR * bA.y ), bA.y - 1.0 );
  if ( bA.w > 0.5 && mod( bI.y, bA.w ) < 0.5 ) bIdx = bA.z;
  if ( bI.y > vBld.y - 1.5 ) bIdx = bB.w;
  if ( bI.y < 0.5 ) bIdx = abs( bI.x - vBld.w ) < 0.5 ? bB.z : bB.x + min( floor( bR * bB.y ), bB.y - 1.0 );
  vec2 bC = vec2( mod( bIdx, 8.0 ), floor( bIdx / 8.0 + 0.001 ) );
  bF = clamp( bF, 0.004, 0.996 );
  vec2 bUv = vec2( ( bC.x + bF.x ) / 8.0, ( bC.y + 1.0 - bF.y ) / 4.0 );
  vec2 bGx = dFdx( bQ ) * vec2( 0.125, 0.25 ), bGy = dFdy( bQ ) * vec2( 0.125, 0.25 );   // continuous: no mip seam at cell edges
  vec4 bTx = textureGrad( map, bUv, bGx, bGy );
  float bCls = bTx.a;                    // 1 wall, 0.66 trim, 0.33 glass
  diffuseColor.rgb *= bTx.rgb;`;
export const FRAG_COLOR = /* glsl */`
#if defined( USE_COLOR )
  float bWall = smoothstep( 0.74, 0.94, bCls );
  float bSh = vH < 0.0 ? mix( 0.62, 0.9, clamp( ( vH + 11.0 ) / 11.0, 0.0, 1.0 ) ) : 0.9 + 0.1 * min( 1.0, vH / 20.0 );
  diffuseColor.rgb *= mix( vec3( bSh ), vColor, bWall );    // the vertex tint colours only the wall
  float bWb = ( 1.0 - smoothstep( -11.0, -4.5, vH ) ) * uWeather;   // street level: a little darker, warmer
  diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.8, 0.76, 0.74 ), bWb * ( 0.35 + 0.65 * bWall ) );
#endif`;
export const FRAG_EMIS = /* glsl */`
#ifdef USE_EMISSIVEMAP
  vec4 bEm = textureGrad( emissiveMap, bUv, bGx, bGy );
  float bOn = bEm.a < 0.75 ? 1.0 : step( bHash( bI * 1.31 + bS + 7.7 ), uWinOn * uRoleC[ bT ].x );
  totalEmissiveRadiance *= bEm.rgb * bOn;
#endif`;
export const FRAG_SHEEN = /* glsl */`
  {
    float bGl = 1.0 - smoothstep( 0.22, 0.48, bCls );
    vec3 bN = normalize( normal ), bV = normalize( vViewPosition ), bRf = reflect( -bV, bN );
    float bFr = pow( 1.0 - clamp( dot( bN, bV ), 0.0, 1.0 ), 2.0 );
    vec3 bSky = mix( uSkyHor, uSkyTop, smoothstep( -0.1, 0.7, bRf.y ) );
    float bSt = exp( -pow( ( bRf.z * 0.8 + bRf.y * 0.55 - 0.05 ) * 3.0, 2.0 ) );   // soft streak, slides with the view
    float bLit = clamp( dot( totalEmissiveRadiance, vec3( 0.6 ) ), 0.0, 1.0 );
    float bK = bGl * uSheen * ( 1.0 - bLit );
    outgoingLight = mix( outgoingLight, bSky, bK * ( 0.18 + 0.5 * bFr ) ) + bSky * bSt * bK * 0.22;
  }`;

export function facadeHook2(U) {
  return function (sh) {
    for (const k of ['uWinOn', 'uSheen', 'uWeather', 'uSkyTop', 'uSkyHor', 'uRoleA', 'uRoleB', 'uRoleC']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aBld;\nflat varying vec4 vBld;\nvarying float vH;\nflat varying float vMir;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n  vBld = aBld; vH = position.y; vMir = determinant( mat3( modelMatrix ) ) < 0.0 ? 1.0 : 0.0;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <emissivemap_fragment>', FRAG_EMIS)
      .replace('#include <opaque_fragment>', FRAG_SHEEN + '\n#include <opaque_fragment>');
  };
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// paints both atlases into (re)used DataTextures; returns the ms it took
export function bake(opts, into) {
  const t0 = performance.now();
  const col = canvas(X.ATLAS_W, X.ATLAS_H), msk = canvas(X.ATLAS_W, X.ATLAS_H), gc = canvas(X.ATLAS_W / 2, X.ATLAS_H / 2), gm = canvas(X.ATLAS_W / 2, X.ATLAS_H / 2);
  const lights = X.paintAtlas(col.getContext('2d'), msk.getContext('2d'), opts);
  X.paintGlow(gc.getContext('2d'), gm.getContext('2d'), lights);
  const data = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const day = new Uint8Array(X.packMask(data(col), data(msk)).buffer), glow = new Uint8Array(X.packMask(data(gc), data(gm)).buffer);
  const mk = (arr, w, h) => {
    const t = new THREE.DataTexture(arr, w, h);
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = Math.min(4, game.renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
    return t;
  };
  if (into) { into.day.image.data.set(day); into.glow.image.data.set(glow); into.day.needsUpdate = into.glow.needsUpdate = true; into.canvases = { col, gc }; return performance.now() - t0; }
  const out = { day: mk(day, X.ATLAS_W, X.ATLAS_H), glow: mk(glow, X.ATLAS_W / 2, X.ATLAS_H / 2), canvases: { col, gc } };
  out.ms = performance.now() - t0;
  return out;
}

// ------------------------------------------------------------------ prototype state + hooks
export const PHASES = { GÜN: 600, AKŞAM: 3000, GECE: 4400 };
export const K = { on: true, street: true, phase: 'GÜN', opts: { pal: 'A', crown: 'A', light: 'A' }, vars: null, tex: null, mat: null, U: null, watch: true, frozen: false, installed: false };
const P0 = { sunPos: [0, 0, 0] };
const MID = { chunk: true, facade: 'midtown', dress: null, portal: null, anchors: { tabela: [], ads: [], bugle: [] } };
const rectOf = (i) => [(i % 4) * 512, Math.floor(i / 4) * 256, 512, 256];

function assign(seg) {
  const c = seg.city, city = game.city;
  if (!c || !K.vars) return;
  if (K.street && (c.plan.facade !== 'midtown' || !c.plan.chunk || c.plan.dress || c.plan.portal)) {
    c.plan = MID; c.group.visible = true;
    c.dressPlain.visible = c.dressGlow.visible = c.shellMesh.visible = false;
    if (c.portal) { c.portal.visible = false; c.portal = null; }
    for (const kind in city.boards) city.boards[kind].release(seg);
    city.bridgeClamps.release(seg);
    for (const a of c.anchors) city.boards.bugle.take(seg, a, rectOf(seg.serial % 8), 2048, 1024);
  }
  const v = c.variant, nv = K.vars[v];
  c.facade.geometry = K.on ? nv.facade : city.variants[v].facade;
  c.plain.geometry = K.on ? nv.plain : city.variants[v].plain;
  c.facade.material = K.on ? K.mat : city.facades.midtown;
}
export function redress() { if (!game.city) return; for (const seg of game.world.segments) assign(seg); game.city.bridgeClamps.update(); for (const k in game.city.boards) game.city.boards[k].update(); }

function phaseD(d) { return K.phase in PHASES ? PHASES[K.phase] : d; }
function buildVariants() {
  const old = K.vars;
  K.vars = Array.from({ length: CITY.variants }, (_, i) => buildVariant2(i, K.opts));
  if (old) for (const v of old) { v.facade.dispose(); v.plain.dispose(); }
}
export function install() {
  if (K.installed) return K;
  const city = game.city, sky = city.skyline.material.uniforms;
  const A = [], B = [], C = [];
  for (const t of X.TYPES) { const R = X.ROLES[t]; A.push(new THREE.Vector4(R.shaft[0], R.shaft[1], R.band, X.SHAPE[t].band)); B.push(new THREE.Vector4(R.shop[0], R.shop[1], R.door, R.crown)); C.push(new THREE.Vector4(R.dens, 0, 0, 0)); }
  A.push(new THREE.Vector4(X.PARTY_CELL, 1, X.PARTY_CELL, 0)); B.push(new THREE.Vector4(X.PARTY_CELL, 1, X.PARTY_CELL, X.PARTY_CELL)); C.push(new THREE.Vector4(0, 0, 0, 0));
  K.U = { uWinOn: { value: 0 }, uSheen: { value: X.LIGHTS.A.sheen }, uWeather: { value: X.LIGHTS.A.weather }, uSkyTop: sky.uTop, uSkyHor: sky.uHorizon,
    uRoleA: { value: A }, uRoleB: { value: B }, uRoleC: { value: C } };
  K.tex = bake(K.opts);
  const old = city.facades.midtown;
  K.mat = toonMaterial(0xffffff, { map: K.tex.day, emissiveMap: K.tex.glow, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
  K.mat.color = old.color;                                            // the day cycle's tint, shared
  Object.defineProperty(K.mat, 'emissiveIntensity', { get: () => old.emissiveIntensity, set() {} });
  K.mat.onBeforeCompile = facadeHook2(K.U);
  buildVariants();
  // the street stays Midtown under the chosen sky: wrap the day clock and the Chinatown dress
  const dc = city.dayCycle, dcUpdate = dc.update.bind(dc);
  dc.update = (d) => { const dd = phaseD(d); dcUpdate(dd); if (K.phase in PHASES) sky.uCity.value = 1; phaseAt(dd, P0); K.U.uWinOn.value = P0.winOn; };
  const ch = city.chinatown, chUpdate = ch.update.bind(ch);
  ch.update = (d, t) => chUpdate(K.street ? 100 : d, t);
  game.world.onRecycle(assign);
  const update = game.update.bind(game);
  game.update = (dt) => { if (!K.frozen) update(dt); };          // DUR: the owner inspects a still street
  for (const e of ['start', 'menu', 'gameover']) events.addEventListener(e, () => setTimeout(redress, 0));
  K.installed = true;
  redress(); dc.update(game.world.distance + city.cityShift);
  return K;
}
export function setFrozen(on) { K.frozen = on; }
export function setOn(on) { K.on = on; redress(); }
export function setPhase(name) { K.phase = name; game.city.dayCycle.update(game.world.distance + game.city.cityShift); }
export function setOpt(key, val) {
  K.opts[key] = val;
  if (key === 'light') { K.U.uSheen.value = X.LIGHTS[val].sheen; K.U.uWeather.value = X.LIGHTS[val].weather; }
  const ms = bake(K.opts, K.tex);
  if (key !== 'light') { buildVariants(); redress(); }
  return ms;
}
// watch mode: keep a run going with no collisions (all storage writes of the framed game stay in memory)
export function watchTick() {
  if (!K.watch) return;
  const m = game.state.mode;
  if (m === 'menu') game.start(); else if (m === 'over') game.restart();
  if (game.state.mode === 'running') { game.obstacles.grace(1e9); if (game.state.intro) game.intro.skip(); }
}

// ------------------------------------------------------------------ measurements
const triCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
export function stats() {
  const i = game.renderer.info, vs = game.city.variants, nv = K.vars || [];
  const avg = (list, f) => Math.round(list.reduce((s, v) => s + f(v), 0) / Math.max(1, list.length));
  const max = (list, f) => Math.max(0, ...list.map(f));
  const tri = (v) => triCount(v.facade) + triCount(v.plain);
  return {
    calls: i.render.calls, triangles: i.render.triangles, programs: i.programs?.length ?? 0, textures: i.memory.textures,
    variantTris: { oldAvg: avg(vs, tri), newAvg: avg(nv, tri), oldMax: max(vs, tri), newMax: max(nv, tri) },
    worstExtraTris: (max(nv, tri) - max(vs, tri)) * game.world.segments.length,
    texBytes: { newDay: X.ATLAS_W * X.ATLAS_H * 4 * 4 / 3, newGlow: X.ATLAS_W * X.ATLAS_H / 4 * 4 * 4 / 3, oldDay: 1024 * 1024 * 4 * 4 / 3, oldGlow: 512 * 512 * 4 * 4 / 3 },
    bakeMs: Math.round(K.tex?.ms ?? 0),
  };
}
