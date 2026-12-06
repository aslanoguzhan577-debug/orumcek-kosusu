// city.js — pooled comic city and distance-driven day around the elevated track.
//
//   import { initCity } from './city.js';  initCity(game);
//
// What it builds
//   * A pool of VARIANTS: pre-built 20 m long city chunks (both sides of the track plus the
//     street far below, steel portal frames under the deck, cars, brownstones, brick walk-ups
//     with fire escapes, mid-rises with roof water tanks / billboards, glass towers and a back
//     wall of tall buildings). Every variant is TWO merged geometries:
//       - facade  : textured quads (shared district atlas pairs; Midtown/Dawn: five archetypes
//                   with shop floor, shaft and crown cells chosen in the shader, stage 15)
//       - plain   : everything else (vertex colours only)
//   * Every world segment owns one small Group with TWO meshes (facade + plain). When the
//     world recycles a segment (world.onRecycle) the meshes just swap to another variant
//     and the group is mirrored left/right. No allocation while running.
//   * One fog-free shader sky and skyline far ahead (1 draw call).
//   => draw calls added: 2 per segment (26 with 13 segments) + 1 skyline = 27.
//
// Geometry rules: the deck (TRACK.halfWidth ~3.7 m) and its fences (~3.9 m) are never
// touched; the nearest building face is at |x| >= CITY.frontMin (~7 m). The street is
// CITY.streetDrop metres below the running surface.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from './config.js';
import { toonMaterial } from './models/toon.js';
import { TRACK } from './world.js';
import { emit, events } from './events.js';
import { createAnnouncer, districtInfo, districtAt, dayPhaseAt, dressFor, segCentre, loopMetre, loopOf, loopFlavor } from './city-logic.js';
import { buildSlots, bugleDeck, heroSlot, recordPassed, SLOT } from './bugle-logic.js';
import { liveRow } from './bugle-live.js';
import { getRecords, topRecords } from './run-results.js';
import { createCityPieces } from './city-pieces.js';
import { createBoards } from './city-boards.js';
import { createChinatown } from './city-chinatown.js';
import { createDayCycle } from './daycycle.js';
import { createCityLife } from './city-life.js';
import { drawChinatownAtlas, drawChinatownGlow, drawNeonAtlas, drawNeonGlow,
  drawTunnelAtlas, drawWater, drawTabela, paintBugle, drawBuglePage, drawBlimpGlyphs, drawSkylineMask, drawShore, drawChineseAtlas, drawHorizontalBanner, drawVerticalBanner, facadeHook, SKY_VERT, BRIDGE_SKY_FRAG,
  facadeHook2, paintFacadePixels, roleRows, TYPES, SHAPE, PALETTES, LIGHTS, chooseType, choosePalette, hexToInt } from './city-tex.js';

// Existing chunk dimensions; district/day numbers live in CONFIG.city.
const CITY = {
  streetDrop: 11,      // m from running surface down to the street
  variants: 12,        // pre-built chunk variants
  crossStreetVariants: [3, 7, 10], // variants that contain a cross street gap
  depth: 9,            // depth of front buildings (m)
  frontMin: 7.0,       // nearest building face |x| (m); deck fences end at ~3.9
  frontMax: 9.0,
  backX: 26,           // |x| of the tall back wall that closes every view
  skylineZ: -166.5,    // just behind the last segment (-164)
  ...(CONFIG.city || {}),
};

const SY = -CITY.streetDrop;
const SEG_L = CONFIG.world.segmentLength;
const HALF_L = SEG_L / 2;

// ---------- helpers ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const randInt = (a, b, rng) => a + Math.floor(rng() * (b - a + 1));

const _c = new THREE.Color();
function mulHex(hex, f) {
  _c.setHex(hex);
  _c.multiplyScalar(f);
  return _c.getHex();
}

// Darker near the street (shadow under the elevated line), full colour high up.
function shade(y) {
  if (y < 0) return THREE.MathUtils.lerp(0.62, 0.9, THREE.MathUtils.clamp((y - SY) / -SY, 0, 1));
  return 0.9 + 0.1 * Math.min(1, y / 20);
}

const PAL = {
  brown: [0x8a4f3c, 0x7a4636, 0x9a6648, 0x6f4a3e, 0xa0674a],
  brick: [0xc0553f, 0xb34a38, 0xcc6a4a, 0xa8573f, 0xd07a52],
  mid: [0xe9d9b0, 0xf0cf7c, 0xaecae0, 0xeaa9a0, 0xa9d9b9, 0xf3e3c8],
  glass: [0x6ec6d9, 0x7ab0e8, 0x8bd6c0, 0xa9c8dc],
  stone: [0xcfc8bb, 0xbfb8aa, 0xd9d0c0],
  roof: 0x5d5a62,
  shop: [0x2e5a4d, 0x2a3556, 0x6a2230, 0x24262c, 0x7a4a1e],
  awning: [0xe8473a, 0x2f80ed, 0xf2b632, 0x3ebd7a, 0xf5f0e6],
  ad: [0xe64a3c, 0x2f80ed, 0xf2b632, 0x3ebd7a, 0x9b59b6, 0xff7a3d],
  car: [0xf6c026, 0xf6c026, 0xe0453a, 0x3b7de0, 0xf2f2f2, 0x3a9a5b],
  steel: 0x4c5562,
  asphalt: 0x6d717a,
  sidewalk: 0xc9c3b7,
};

// ---------- facade geometry builder (textured quads) ----------
// aBld (Midtown shader, facadeHook2) = (type index, floors incl. the ground floor (99 = no crown),
// integer hash seed, door bay or -9). Chinatown/Neon read only uv: 1 unit = 1 bay / 1 floor.
const TI = { B: 0, W: 1, D: 2, L: 3, G: 4, party: TYPES.length };
class Facade {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.bld = []; this.idx = []; }

  // Axis-aligned wall. axis 'x': wall at x=coord, runs along z (a = z).
  //                    axis 'z': wall at z=coord, runs along x (a = x).
  // nSign = outward normal sign along that axis. uvp = { uo, us, vo, vs, v0 }.
  quad(axis, coord, nSign, a0, a1, y0, y1, tint, uvp, bld) {
    if (a1 - a0 < 0.05 || y1 - y0 < 0.05) return;
    const stops = [y0];
    for (const s of [0, 20]) if (s > y0 + 0.01 && s < y1 - 0.01) stops.push(s);
    stops.push(y1);
    for (let i = 0; i < stops.length - 1; i++) this._q(axis, coord, nSign, a0, a1, stops[i], stops[i + 1], tint, uvp, bld);
  }

  _q(axis, coord, nSign, a0, a1, ya, yb, tint, uvp, bld) {
    const base = this.pos.length / 3;
    const pts = [[a0, ya], [a1, ya], [a1, yb], [a0, yb]];
    _c.setHex(tint);
    for (const [a, y] of pts) {
      if (axis === 'x') this.pos.push(coord, y, a); else this.pos.push(a, y, coord);
      this.nor.push(axis === 'x' ? nSign : 0, 0, axis === 'z' ? nSign : 0);
      this.uv.push((a - uvp.uo) * uvp.us, (uvp.v0 || 0) + (y - uvp.vo) * uvp.vs);
      const k = shade(y);
      this.col.push(_c.r * k, _c.g * k, _c.b * k);
      this.bld.push(bld[0], bld[1], bld[2], bld[3]);
    }
    // (p0,p1,p2) is counter-clockwise for normal -x (axis x) or +z (axis z)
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
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- plain geometry helpers ----------
function finishPlain(list, g, color, cx, cy, cz, rx = 0, ry = 0, rz = 0) {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(cx, cy, cz);
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  const arr = new Float32Array(p.count * 3);
  _c.setHex(color);
  for (let i = 0; i < p.count; i++) {
    const k = shade(p.getY(i));
    arr[i * 3] = _c.r * k; arr[i * 3 + 1] = _c.g * k; arr[i * 3 + 2] = _c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  list.push(g);
}
function pBox(list, cx, cy, cz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
  // long boxes (street, deck beams) get cuts every ~5 m so the curved world bends them smoothly
  finishPlain(list, new THREE.BoxGeometry(sx, sy, sz, 1, 1, Math.max(1, Math.round(sz / 5))), color, cx, cy, cz, rx, ry, rz);
}
function pCyl(list, cx, cy, cz, rTop, rBot, h, seg, color) {
  finishPlain(list, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), color, cx, cy, cz);
}

// ---------- building parts ----------
// Front + side walls of a block (|x| from r0 to r0+depth on side s, z from zA to zB, y from yA
// to yB) of archetype t. The ground floor (baseH, taller than the floors above) is its own quad
// (v 0..1); the shaft maps the rest to whole floors (v 1..). Front u reads left to right from the
// track. Side walls: D/L/G turn their windows round the corner, B/W show a blank party wall.
function addFront(F, s, r0, depth, zA, zB, yA, yB, tint, t, baseH, seed, door, noCrown) {
  const S = SHAPE[t], w = zB - zA, n = Math.max(1, Math.round(w / S.bay));
  const upper = Math.max(1, Math.round((yB - yA - baseH) / S.floor));
  const bld = [TI[t], noCrown ? 99 : upper + 1, seed, door]; // the shaft starts at v = 1 either way
  const front = { uo: s > 0 ? zA : zB, us: (s * n) / w };
  const xa = s * r0;
  if (baseH > 0) {
    F.quad('x', xa, -s, zA, zB, yA, yA + baseH, tint, { ...front, vo: yA, vs: 1 / baseH, v0: 0 }, bld);
    F.quad('x', xa, -s, zA, zB, yA + baseH, yB, tint, { ...front, vo: yA + baseH, vs: upper / (yB - yA - baseH), v0: 1 }, bld);
  } else F.quad('x', xa, -s, zA, zB, yA, yB, tint, { ...front, vo: yA, vs: upper / (yB - yA), v0: 1 }, bld);
  const xb = s * (r0 + depth), xmin = Math.min(xa, xb), xmax = Math.max(xa, xb);
  const sideBld = [t === 'W' || t === 'B' ? TI.party : TI[t], bld[1], seed + 11, -9];
  const vs = { vo: yA, vs: (upper + (baseH > 0 ? 1 : 0)) / (yB - yA), v0: baseH > 0 ? 0 : 1 };
  F.quad('z', zA, -1, xmin, xmax, yA, yB, tint, { uo: xmax, us: -1 / S.bay, ...vs }, sideBld);
  F.quad('z', zB, 1, xmin, xmax, yA, yB, tint, { uo: xmin, us: 1 / S.bay, ...vs }, sideBld);
  return n;
}

// roof slab, parapets, ink corner lines (the cornice is the archetype's, in extras)
function roofAndInk(P, s, r0, depth, zA, zB, yA, yB, tint, roofCol) {
  const w = zB - zA, zc = (zA + zB) / 2, par = mulHex(tint, 1.08);
  pBox(P, s * (r0 + depth / 2), yB + 0.08, zc, depth, 0.16, w, roofCol);
  pBox(P, s * (r0 + 0.12), yB + 0.4, zc, 0.24, 0.5, w, par);
  pBox(P, s * (r0 + depth - 0.12), yB + 0.4, zc, 0.24, 0.5, w, par);
  pBox(P, s * (r0 + depth / 2), yB + 0.4, zA + 0.12, depth, 0.5, 0.24, par);
  pBox(P, s * (r0 + depth / 2), yB + 0.4, zB - 0.12, depth, 0.5, 0.24, par);
  pBox(P, s * (r0 - 0.03), (yA + yB) / 2, zA + 0.06, 0.1, yB - yA, 0.12, 0x1c1016);
  pBox(P, s * (r0 - 0.03), (yA + yB) / 2, zB - 0.06, 0.1, yB - yA, 0.12, 0x1c1016);
}

// The old shop's rng calls (shop colour, awning roll and colour), kept so the sequence stays the
// same; returns the awning colour or null. The shop front itself is painted in the atlas now.
function shopRng(w, rng) {
  if (w < 3) return null;
  pick(PAL.shop, rng);
  return rng() < 0.75 ? pick(PAL.awning, rng) : null;
}

// Archetype depth, boxes only (merged into the plain mesh: +0 draw calls): storefront ledge on the
// base/shaft line, brownstone stoop, deco piers + lobby canopy + setback tiers, loft columns,
// awning (W, L), bracketed cornice. T = the type's palette entry, n bays, door bay (-1 = none).
function extras(P, s, r0, depth, zA, zB, yA, yB, t, T, tint, n, door, baseH, crown, awning) {
  const w = zB - zA, zc = (zA + zB) / 2, bayZ = (k) => (s > 0 ? zA + ((k + 0.5) * w) / n : zB - ((k + 0.5) * w) / n);
  const trim = hexToInt(T.trim), accent = hexToInt(T.accent);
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
  const corn = t === 'W' ? accent : trim;
  if (crown === 'C') { pBox(P, s * (r0 - 0.1), yB + 0.05, zc, 0.32, 0.2, w + 0.1, mulHex(tint, 1.12)); return; }
  pBox(P, s * (r0 - 0.42), yB - 0.2, zc, 0.84, 0.5, w + 0.3, corn); // projecting cornice
  pBox(P, s * (r0 - 0.05), yB - 0.5, zc, 0.12, 0.1, w, 0x1c1016);
  const nb = Math.min(5, n + 1);
  for (let k = 0; k < nb; k++) pBox(P, s * (r0 - 0.24), yB - 0.72, zA + 0.3 + (k * (w - 0.6)) / Math.max(1, nb - 1), 0.48, 0.5, 0.2, corn);
  if (crown === 'B') pBox(P, s * (r0 + 0.3), yB + 0.75, zc, 0.6, 1.1, Math.min(4, w * 0.4), corn); // raised name block
}

function addFireEscape(P, s, r0, zc, yA, floors, floorH) {
  const steel = 0x2c2f36;
  const px = s * (r0 - 0.5);
  const fx = s * (r0 - 1.0);
  for (let f = 1; f < floors; f++) {
    const y = yA + f * floorH + 0.5;
    pBox(P, px, y, zc, 1.0, 0.07, 2.6, steel);
    pBox(P, fx, y + 0.95, zc, 0.06, 0.06, 2.6, steel);
    pBox(P, px, y + 0.95, zc - 1.3, 1.0, 0.06, 0.06, steel);
    pBox(P, px, y + 0.95, zc + 1.3, 1.0, 0.06, 0.06, steel);
    pBox(P, fx, y + 0.5, zc - 1.3, 0.05, 0.95, 0.05, steel);
    pBox(P, fx, y + 0.5, zc + 1.3, 0.05, 0.95, 0.05, steel);
    if (f < floors - 1) {
      const L = Math.hypot(floorH, 2.2);
      const ang = Math.atan2(floorH, 2.2) * (f % 2 ? 1 : -1);
      pBox(P, px, y + floorH / 2, zc, 0.5, 0.07, L, steel, ang);
    }
  }
}

function addWaterTower(P, x, y, z) {
  const wood = 0x8d5d3c;
  for (const dx of [-0.65, 0.65]) for (const dz of [-0.65, 0.65]) pBox(P, x + dx, y + 0.8, z + dz, 0.14, 1.6, 0.14, 0x3d3a40);
  pBox(P, x, y + 1.62, z, 1.7, 0.1, 1.7, 0x3d3a40);
  pCyl(P, x, y + 2.55, z, 0.95, 0.95, 1.7, 10, wood);
  pCyl(P, x, y + 2.2, z, 1.0, 1.0, 0.07, 10, 0x2f2f33);
  pCyl(P, x, y + 2.95, z, 1.0, 1.0, 0.07, 10, 0x2f2f33);
  pCyl(P, x, y + 3.75, z, 0.02, 1.1, 0.8, 10, 0x56463b);
}

function addBillboard(P, anchors, s, cx, y, cz, wB, rng) {
  const ry = -s * 0.5; // faces +z (towards the camera), turned a bit towards the track
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const at = (lx, ly, lz) => [cx + lx * cs + lz * sn, y + ly, cz - lx * sn + lz * cs];
  const hB = 2.6;
  const base = pick(PAL.ad, rng);
  for (const lx of [-wB * 0.32, wB * 0.32]) {
    const p = at(lx, 0.7, 0);
    pBox(P, p[0], p[1], p[2], 0.2, 1.4, 0.2, 0x35363c, 0, ry);
  }
  let p = at(0, 1.4 + hB / 2, 0);
  pBox(P, p[0], p[1], p[2], wB, hB, 0.24, 0x2f3036, 0, ry);
  p = at(0, 1.4 + hB / 2, 0.14);
  pBox(P, p[0], p[1], p[2], wB - 0.4, hB - 0.4, 0.06, base, 0, ry);
  p = at(0, 1.4 + hB / 2, 0.2);
  anchors.push({ kind: 'bugle', x: p[0], y: p[1], z: p[2], ry, w: 4.4, h: 2.2 });
}

function addBladeSign(P, s, r0, y, z, rng) {
  pBox(P, s * (r0 - 0.5), y, z, 1.0, 0.08, 0.08, 0x2c2f36);
  pBox(P, s * (r0 - 0.7), y - 0.7, z, 0.9, 1.3, 0.14, pick(PAL.ad, rng));
  pBox(P, s * (r0 - 0.7), y - 0.7, z + 0.09, 0.6, 0.8, 0.04, 0xf7f1e4);
}

function addRoofClutter(P, s, r0, depth, zA, zB, yB, rng) {
  const w = zB - zA;
  const zc = (zA + zB) / 2;
  if (w > 3.5) {
    const n = randInt(1, 2, rng);
    for (let i = 0; i < n; i++) {
      const x = s * (r0 + 2 + rng() * (depth - 4));
      const z = zA + 1 + rng() * (w - 2);
      pBox(P, x, yB + 0.6, z, 1.5, 0.9, 1.1, 0xa2a8b0);
      pCyl(P, x, yB + 1.1, z, 0.35, 0.35, 0.12, 8, 0x3d3a40);
    }
  }
  return zc;
}

// ---------- building types ----------
// The old types decide footprints and heights (unchanged rng sequence: billboards, Bugle anchors,
// cars stay put); ctx.r2 (a second rng) picks the archetype, its wall colour, door bay and seeds.
const STY = {
  brown: { fl: [4, 5], floorH: 3.2 },
  walk: { fl: [5, 7], floorH: 3.0 },
  mid: { fl: [8, 12], floorH: 3.2 },
  tower: { fl: [20, 32], floorH: 1.9 },
};

// two neighbours never share an archetype; two towers in a row differ in wall colour
function choose(ctx, old, floors, force) {
  const type = force || chooseType(old, ctx.prev, ctx.r2, floors);
  ctx.prev = { type, pal: choosePalette(type, ctx.prev, ctx.r2, ctx.P[type].walls.length) };
  return ctx.prev;
}

function makeBuilding(F, P, anchors, s, type, zA, zB, front, rng, ctx) {
  const b = { side: s, front, zA, zB, base: SY };
  F.buildings.push(b);
  const sty = STY[type];
  const depth = CITY.depth;
  const w = zB - zA;
  const zc = (zA + zB) / 2;
  const PS = ctx.P, tintOf = (t, i) => hexToInt(PS[t].walls[i]);

  if (type === 'tower') {
    const podH = 10;
    pick(PAL.stone, rng); // rng order
    const pod = choose(ctx, 'mid', 3, 'D'), podTint = tintOf('D', pod.pal); // deco podium, no crown
    const pn = addFront(F, s, front, depth, zA, zB, SY, SY + podH, podTint, 'D', SHAPE.D.base, Math.floor(ctx.r2() * 97), Math.floor(ctx.r2() * 3), true);
    roofAndInk(P, s, front, depth, zA, zB, SY, SY + podH, podTint, PAL.roof);
    extras(P, s, front, depth, zA, zB, SY, SY + podH, 'D', PS.D, podTint, pn, -1, SHAPE.D.base, 'C', shopRng(w, rng));
    const floors = randInt(sty.fl[0], sty.fl[1], rng);
    const top = SY + podH + floors * sty.floorH;
    const r0 = front + 1.6;
    const zA2 = zA + 0.6, zB2 = zB - 0.6;
    pick(PAL.glass, rng); // rng order
    const g = choose(ctx, 'tower', floors, 'G'), tint = tintOf('G', g.pal);
    b.type = 'G'; b.pal = g.pal;
    addFront(F, s, r0, depth - 1.6, zA2, zB2, SY + podH, top, tint, 'G', 0, Math.floor(ctx.r2() * 97), -9, false);
    roofAndInk(P, s, r0, depth - 1.6, zA2, zB2, SY + podH, top, tint, 0x474b55);
    // crown + antenna
    const cx = s * (r0 + (depth - 1.6) / 2);
    const zc2 = (zA2 + zB2) / 2;
    pBox(P, cx, top + 1.6, zc2, (depth - 1.6) * 0.6, 3, (zB2 - zA2) * 0.6, mulHex(tint, 0.55));
    pCyl(P, cx, top + 5.5, zc2, 0.05, 0.12, 5, 6, 0x35363c);
    if (rng() < 0.5) pBox(P, cx, top + 3.4, zc2, 0.2, 0.25, 0.2, 0xe8473a);
    return;
  }

  const floors = randInt(sty.fl[0], sty.fl[1], rng);
  const yB = SY + floors * sty.floorH;
  pick(type === 'brown' ? PAL.brown : type === 'walk' ? PAL.brick : PAL.mid, rng); // rng order
  const c = choose(ctx, type, floors), t = c.type, tint = tintOf(t, c.pal), S = SHAPE[t];
  b.type = t; b.pal = c.pal;
  const n = Math.max(1, Math.round(w / S.bay));
  const door = t === 'B' ? (ctx.r2() < 0.5 ? 0 : n - 1) : Math.floor(ctx.r2() * n);
  addFront(F, s, front, depth, zA, zB, SY, yB, tint, t, S.base, Math.floor(ctx.r2() * 97), door, false);
  roofAndInk(P, s, front, depth, zA, zB, SY, yB, tint, PAL.roof);
  extras(P, s, front, depth, zA, zB, SY, yB, t, PS[t], tint, n, door, S.base, ctx.crown, shopRng(w, rng));

  const feZ = type === 'walk' && w > 4.5 ? zc + (rng() - 0.5) * (w - 4) : null; // rng order: rolled for every walk-up
  if (feZ !== null && t === 'W') addFireEscape(P, s, front, feZ, SY + S.base - S.floor, Math.round((yB - SY - S.base) / S.floor) + 1, S.floor);
  if (type !== 'mid' && rng() < 0.4) addBladeSign(P, s, front, SY + sty.floorH * 2.4, zA + 0.8 + rng() * (w - 1.6), rng);
  if (type === 'mid' && rng() < 0.5) addBladeSign(P, s, front, SY + sty.floorH * 3.4, zA + 0.8 + rng() * (w - 1.6), rng);

  addRoofClutter(P, s, front, depth, zA, zB, yB, rng);
  const wtChance = type === 'brown' ? 0.25 : 0.5;
  if (w >= 5 && rng() < wtChance) addWaterTower(P, s * (front + 2.2 + rng() * 2), yB + 0.15, zA + 1.5 + rng() * (w - 3));
  const bbChance = type === 'mid' ? 0.4 : type === 'walk' ? 0.25 : 0;
  if (w >= 6.5 && rng() < bbChance) {
    addBillboard(P, anchors, s, s * (front + depth * 0.35), yB + 0.15, zc, Math.min(6, w - 1.2), rng);
  }
}

// ---------- street level ----------
function carPanel(P, points, color, outward) {
  const a = new THREE.Vector3().fromArray(points[0]);
  const ab = new THREE.Vector3().fromArray(points[1]).sub(a);
  const ac = new THREE.Vector3().fromArray(points[2]).sub(a);
  const reverse = ab.cross(ac).dot(new THREE.Vector3(...outward)) < 0;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex(reverse ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  finishPlain(P, g, color, 0, 0, 0);
}

function addCar(P, x, z, color) {
  // Reuse the existing colour draw: two palette entries per silhouette, no extra RNG.
  const taxi = color === 0xf6c026;
  const pickup = color === 0xf2f2f2 || color === 0x3a9a5b;
  const roof = pickup ? 1.55 : taxi ? 1.46 : 1.28;
  const rearRoof = pickup ? -0.18 : taxi ? -0.85 : -0.45;
  const rearBase = pickup ? -0.18 : taxi ? -1.2 : -1.85;
  const frontRoof = pickup ? 0.8 : taxi ? 0.65 : 0.4;
  const frontBase = 1.15;
  const halfCab = pickup ? 0.84 : 0.8;
  const profile = [[rearBase, 0.81], [rearRoof, roof], [frontRoof, roof], [frontBase, 0.81]];
  const glass = 0x345365, tire = 0x23242a;
  const cut = 0.06 / (roof - 0.81);
  const backGlassLow = rearBase + (rearRoof - rearBase) * cut;
  const backGlassHigh = rearRoof + (rearBase - rearRoof) * cut;
  const frontGlassLow = frontBase + (frontRoof - frontBase) * cut;
  const frontGlassHigh = frontRoof + (frontBase - frontRoof) * cut;
  pBox(P, x, SY + 0.5, z, 1.9, 0.62, 4.3, color);

  // A painted four-sided cabin prism gives the taxi, fastback and pickup distinct roofs.
  for (const side of [-1, 1]) {
    const sideX = x + side * halfCab;
    carPanel(P, profile.map(([f, y]) => [sideX, SY + y, z + f]), color, [side, 0, 0]);
    carPanel(P, [
      [sideX + side * 0.008, SY + 0.87, z + backGlassLow + 0.04],
      [sideX + side * 0.008, SY + roof - 0.06, z + backGlassHigh + 0.04],
      [sideX + side * 0.008, SY + roof - 0.06, z + frontGlassHigh - 0.04],
      [sideX + side * 0.008, SY + 0.87, z + frontGlassLow - 0.04]
    ], glass, [side, 0, 0]);
    // Flat outside tyre faces are enough below the viaduct; no hidden axle boxes.
    for (const f of [-1.35, 1.35]) {
      const wheelX = x + side * 1.01;
      carPanel(P, [
        [wheelX, SY + 0.03, z + f - 0.35], [wheelX, SY + 0.53, z + f - 0.35],
        [wheelX, SY + 0.53, z + f + 0.35], [wheelX, SY + 0.03, z + f + 0.35]
      ], tire, [side, 0, 0]);
    }
  }
  for (let i = 0; i < profile.length; i++) {
    const [za, ya] = profile[i], [zb, yb] = profile[(i + 1) % profile.length];
    carPanel(P, [
      [x - halfCab, SY + ya, z + za], [x + halfCab, SY + ya, z + za],
      [x + halfCab, SY + yb, z + zb], [x - halfCab, SY + yb, z + zb]
    ], color, [0, zb - za, ya - yb]);
  }
  for (const [base, top, direction] of [[frontGlassLow, frontGlassHigh, 1], [backGlassLow, backGlassHigh, -1]]) {
    carPanel(P, [
      [x - halfCab + 0.09, SY + 0.87, z + base + direction * 0.009],
      [x + halfCab - 0.09, SY + 0.87, z + base + direction * 0.009],
      [x + halfCab - 0.09, SY + roof - 0.06, z + top + direction * 0.009],
      [x - halfCab + 0.09, SY + roof - 0.06, z + top + direction * 0.009]
    ], glass, [0, 0, direction]);
  }
  if (taxi) pBox(P, x, SY + roof + 0.12, z - 0.1, 0.5, 0.18, 0.25, 0xfff2b0);
  if (pickup) {
    carPanel(P, [[x - 0.8, SY + 0.825, z - 2.05], [x + 0.8, SY + 0.825, z - 2.05],
      [x + 0.8, SY + 0.825, z - 0.25], [x - 0.8, SY + 0.825, z - 0.25]], 0x33423d, [0, 1, 0]);
    for (const side of [-1, 1]) {
      const wall = [
        [x + side * 0.9, SY + 0.81, z - 2.1], [x + side * 0.9, SY + 1.12, z - 2.1],
        [x + side * 0.9, SY + 1.12, z - 0.25], [x + side * 0.9, SY + 0.81, z - 0.25]
      ];
      carPanel(P, wall, color, [side, 0, 0]);
      carPanel(P, wall, 0x485b51, [-side, 0, 0]);
    }
    const tailgate = [[x - 0.9, SY + 0.81, z - 2.1], [x + 0.9, SY + 0.81, z - 2.1],
      [x + 0.9, SY + 1.12, z - 2.1], [x - 0.9, SY + 1.12, z - 2.1]];
    carPanel(P, tailgate, color, [0, 0, -1]);
    carPanel(P, tailgate, 0x485b51, [0, 0, 1]);
  }
}

function addPortalFrame(P, z) {
  const bottom = TRACK.deckBottom;
  const colH = bottom - SY;
  for (const x of [-3.15, 3.15]) {
    pBox(P, x, SY + colH / 2, z, 0.85, colH, 0.85, CITY_STEEL);
    pBox(P, x, SY + 0.3, z, 1.3, 0.6, 1.3, 0x626b78);
    pBox(P, x, SY + 3.2, z, 1.0, 0.18, 1.0, 0x626b78); // collar
  }
  pBox(P, 0, bottom - 0.5, z, 8.1, 1.0, 1.0, CITY_STEEL);
  // X-brace between the two columns
  const dx = 6.3, dy = 4.0;
  const ang = Math.atan2(dy, dx);
  const len = Math.hypot(dx, dy);
  pBox(P, 0, bottom - 1.0 - dy / 2, z, len, 0.22, 0.22, 0x626b78, 0, 0, ang);
  pBox(P, 0, bottom - 1.0 - dy / 2, z, len, 0.22, 0.22, 0x626b78, 0, 0, -ang);
}
const CITY_STEEL = PAL.steel;

function addLamp(P, x, z, s) {
  pCyl(P, x, SY + 2.3, z, 0.07, 0.1, 4.6, 6, 0x34373d);
  pBox(P, x - s * 0.5, SY + 4.6, z, 1.0, 0.08, 0.1, 0x34373d);
  pBox(P, x - s * 1.0, SY + 4.5, z, 0.5, 0.14, 0.26, 0xfff0b8);
}

// ---------- one chunk variant ----------
function layoutSide(F, P, anchors, s, rng, gap, ctx) {
  const ranges = gap
    ? [[-HALF_L, gap.c - gap.w / 2], [gap.c + gap.w / 2, HALF_L]]
    : [[-HALF_L, HALF_L]];
  const baseFront = CITY.frontMin + rng() * (CITY.frontMax - CITY.frontMin);
  let prev = '';
  let lampDone = false;
  ctx.prev = { type: '', pal: -1 };
  for (const [a, b] of ranges) {
    let z = a;
    while (b - z > 0.3) {
      const rem = b - z;
      let w = 5.5 + rng() * 5.5;
      if (rem - w < 4.5) w = rem;
      let type;
      const r = rng();
      type = r < 0.27 ? 'brown' : r < 0.57 ? 'walk' : r < 0.82 ? 'mid' : 'tower';
      if (type === prev && rng() < 0.7) type = type === 'walk' ? 'mid' : 'walk';
      if (type === 'tower' && w < 7.5) type = 'mid';
      prev = type;
      const front = baseFront + (rng() < 0.35 ? rng() * 1.0 : 0);
      makeBuilding(F, P, anchors, s, type, z, z + w, front, rng, ctx);
      // sidewalk in front of the building
      pBox(P, s * (front - 1.25), SY + 0.1, z + w / 2, 2.5, 0.2, w, PAL.sidewalk);
      if (!lampDone && w > 5 && rng() < 0.6) {
        addLamp(P, s * (front - 2.3), z + w / 2, s);
        lampDone = true;
      }
      z += w;
    }
  }
  // tall back wall: crowns of the four masonry types close the view, never two equal side by side
  let z = -HALF_L, prevT = '';
  while (HALF_L - z > 0.3) {
    let w = 6 + rng() * 6;
    if (HALF_L - z - w < 4) w = HALF_L - z;
    const H = 30 + rng() * 30;
    const floors = Math.round(H / 3.3);
    pick(rng() < 0.5 ? PAL.brick : PAL.mid, rng); // rng order
    let t = ['W', 'D', 'L', 'B'][Math.floor(ctx.r2() * 4)];
    if (t === prevT) t = t === 'D' ? 'L' : 'D';
    prevT = t;
    const walls = ctx.P[t].walls, tint = hexToInt(walls[Math.floor(ctx.r2() * walls.length)]);
    const n = Math.max(1, Math.round(w / 3.6));
    F.quad('x', s * CITY.backX, -s, z, z + w, SY, SY + floors * 3.3, mulHex(tint, 0.95), {
      uo: s > 0 ? z : z + w, us: (s * n) / w, vo: SY, vs: 1 / 3.3,
    }, [TI[t], floors, Math.floor(ctx.r2() * 97), -9]);
    z += w;
  }
}

// opts = CONFIG.city.facade ({ pal, crown, light }): palette and crown of the Midtown archetypes
function buildVariant(index, opts = CONFIG.city.facade) {
  const rng = mulberry32(7000 + index * 7919);
  const ctx = { r2: mulberry32(15015 + index * 104729), P: PALETTES[opts.pal], crown: opts.crown, prev: null };
  const F = new Facade();
  F.buildings = [];
  const P = [], anchors = [];
  const gap = CITY.crossStreetVariants.includes(index) ? { c: (rng() - 0.5) * 6, w: 7.5 } : null;

  // street + deck supports
  pBox(P, 0, SY - 0.3, 0, 76, 0.6, SEG_L, PAL.asphalt);
  addPortalFrame(P, -5);
  addPortalFrame(P, 5);
  for (const x of [-3.6, 3.6]) pBox(P, x, TRACK.deckBottom - 0.35, 0, 0.3, 0.7, SEG_L, CITY_STEEL);

  layoutSide(F, P, anchors, 1, rng, gap, ctx);
  layoutSide(F, P, anchors, -1, rng, gap, ctx);

  // cars (kept away from the columns)
  const lanes = [-5.4, -1.7, 1.7, 5.4];
  const nCars = randInt(1, 3, rng);
  const used = new Set();
  for (let i = 0; i < nCars; i++) {
    const x = lanes[Math.floor(rng() * lanes.length)];
    const z = (rng() - 0.5) * 12;
    const key = x + '|' + Math.round(z / 5);
    if (used.has(key)) continue;
    used.add(key);
    if (gap && Math.abs(z - gap.c) < 3) continue;
    addCar(P, x, z, pick(PAL.car, rng));
  }

  // cross street: zebra crossing over the avenue + dashed centre line
  if (gap) {
    for (let x = -6.5; x <= 6.5; x += 1.1) pBox(P, x, SY + 0.02, gap.c, 0.5, 0.04, 2.6, 0xeeeeee);
    for (const s of [-1, 1]) for (let x = 10; x < 36; x += 3.2) pBox(P, s * x, SY + 0.02, gap.c, 1.6, 0.04, 0.2, 0xf2d24a);
  }

  const plain = mergeGeometries(P);
  plain.computeBoundingSphere();
  for (const g of P) g.dispose();
  const mirroredAnchors = anchors.map((a) => ({ ...a, x: -a.x, ry: -a.ry }));
  const buildings = F.buildings, mirroredBuildings = buildings.map((b) => ({ ...b, side: -b.side }));
  return { facade: F.build(), plain, anchors, mirroredAnchors, buildings, mirroredBuildings };
}

// ---------- distant skyline: approved gradient, discs and two RGB masks ----------
function makeSkyline(atlases) {
  const col = () => ({ value: new THREE.Color() });
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMask: { value: atlases.skyline }, uTop: col(), uMid: col(), uHorizon: col(),
      uFar: col(), uNear: col(), uWin: col(), uWinOn: { value: 0 }, uSunCol: col(), uSun: { value: new THREE.Vector3() },
      uStars: { value: 0 }, uDots: { value: 1 }, uDark: { value: 0 }, uCity: { value: 1 },
      uShoreTex: { value: atlases.shore } },
    vertexShader: SKY_VERT, fragmentShader: BRIDGE_SKY_FRAG, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(700, 175), mat);
  mesh.position.set(0, -32 + 87.5, CITY.skylineZ);
  mesh.name = 'city-skyline';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

// ---------- public API ----------
export { buildVariant }; // the stage-15 prototype rebuilds variants for its RENK / TAÇ choices
export function createCitySight(game, portals, chinatown, life, cityShift) {
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), matrix = new THREE.Matrix4();
  const box = new THREE.Box3(), point = new THREE.Vector3();
  const ferryBox = new THREE.Box3(), partBox = new THREE.Box3();
  for (const mesh of portals.vapur.children) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    ferryBox.union(partBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrix));
  }
  const head = chinatown.dragon.head, weather = life.weather;
  for (const mesh of [head, weather]) if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const seen = { night: 0, snow: 0, ferry: 0, dragon: 0 };
  let runId = null;
  const visible = (local, transform) => {
    box.makeEmpty();
    for (let i = 0; i < 8; i++) {
      point.set(i & 1 ? local.max.x : local.min.x, i & 2 ? local.max.y : local.min.y, i & 4 ? local.max.z : local.min.z).applyMatrix4(transform);
      point.x += game.curve.offsetAt(point.z);
      box.expandByPoint(point);
    }
    if (!frustum.intersectsBox(box)) return false;
    let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
    for (let i = 0; i < 8; i++) {
      point.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(projection);
      x0 = Math.min(x0, point.x); x1 = Math.max(x1, point.x);
      y0 = Math.min(y0, point.y); y1 = Math.max(y1, point.y);
    }
    const canvas = game.renderer.domElement;
    return Math.max(0, Math.min(1, x1) - Math.max(-1, x0)) * (canvas.clientWidth || canvas.width) / 2
      * Math.max(0, Math.min(1, y1) - Math.max(-1, y0)) * (canvas.clientHeight || canvas.height) / 2 >= 1;
  };
  const sight = (id, lap) => { if (seen[id] !== lap) { seen[id] = lap; emit('citySight', { id, lap }); } };
  return () => {
    const st = game.state;
    if (st.mode !== 'running' || st.intro || st.runClosing || game.halted || document.hidden || !st.runId) return;
    if (runId !== st.runId) { runId = st.runId; for (const id in seen) seen[id] = 0; }
    const d = game.world.distance + cityShift, lap = loopOf(d), id = districtAt(d);
    game.album?.visit(id, lap);
    if (id === 'neon' && dayPhaseAt(d) === 'night' && loopMetre(d) >= CONFIG.album.nightMetre) sight('night', lap);
    projection.multiplyMatrices(game.camera.projectionMatrix, game.camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    const ferry = portals.vapur;
    if (seen.ferry !== lap && ferry.visible && ferry.parent?.visible && visible(ferryBox, ferry.matrixWorld)) sight('ferry', lap);
    if (seen.dragon !== lap && head.visible && head.count > 0) {
      head.getMatrixAt(0, matrix); matrix.premultiply(head.matrixWorld);
      if (visible(head.geometry.boundingBox, matrix)) sight('dragon', lap);
    }
    if (seen.snow !== lap && lap === CONFIG.album.snowLap && life.snowVisible && weather.visible && weather.count > 0) {
      for (let i = 0; i < weather.count; i++) {
        weather.getMatrixAt(i, matrix); matrix.premultiply(weather.matrixWorld);
        if (visible(weather.geometry.boundingBox, matrix)) { sight('snow', lap); break; }
      }
    }
  };
}

export function initCity(game) {
  const world = game.world;
  const textures = [];
  const rawShift = Number(new URLSearchParams(location.search).get('gun'));
  const cityShift = Number.isFinite(rawShift) ? Math.round(rawShift / 20) * 20 : 0;
  const scene = game.scene;

  const tex = (w, h, draw, repeat, srgb = true, scale = 1) => {
    const canvas = document.createElement('canvas'); canvas.width = w * scale; canvas.height = h * scale;
    const g = canvas.getContext('2d'); g.scale(scale, scale); draw(g, w, h);
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    textures.push(t);
    return t;
  };
  const scale = CONFIG.city.texScale;
  // 15 Midtown/Dawn: 2048 x 1024 day + 1024 x 512 glow atlas, alpha = class mask (city-tex.js)
  const dataTex = ({ data, w, h }) => {
    const t = new THREE.DataTexture(data, w, h);
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    textures.push(t);
    return t;
  };
  const midtown = paintFacadePixels(CONFIG.city.facade, (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), scale);
  const atlases = {
    midtown: dataTex(midtown.day),
    midtownGlow: dataTex(midtown.glow),
    chinatown: tex(1024, 1024, drawChinatownAtlas, [0.25, 0.25], true, scale),
    chinatownGlow: tex(512, 512, drawChinatownGlow, [0.25, 0.25], true, scale),
    neon: tex(1024, 1024, drawNeonAtlas, [0.25, 0.25], true, scale),
    neonGlow: tex(512, 512, drawNeonGlow, [0.25, 0.25], true, scale),
    tunnel: tex(1024, 512, drawTunnelAtlas, null, true, scale),
    skyline: tex(2048, 512, drawSkylineMask, null, false),
    shore: tex(1024, 64, drawShore, [1, 1], false),
    water: tex(512, 512, drawWater, [9, 9]),
    tabela: tex(1024, 1024, drawTabela, null, true, scale),
    bugle: tex(2048, 1024, () => {}),
    blimp: tex(1024, 128, drawBlimpGlyphs),
    chinese: tex(1024, 256, drawChineseAtlas),
  };
  const bannerCanvas = document.createElement('canvas'); bannerCanvas.width = 1024; bannerCanvas.height = 128;
  drawHorizontalBanner(bannerCanvas.getContext('2d'), atlases.chinese.image, TRACK.halfWidth * 2 + 1);
  const chineseSheet = document.createElement('canvas'); chineseSheet.width = 1024; chineseSheet.height = 896;
  const chineseContext = chineseSheet.getContext('2d');
  chineseContext.drawImage(atlases.chinese.image, 0, 0); chineseContext.drawImage(bannerCanvas, 0, 256);
  const verticalCanvas = document.createElement('canvas'); verticalCanvas.width = 128; verticalCanvas.height = 512;
  for (let i = 0; i < 4; i++) {
    drawVerticalBanner(verticalCanvas.getContext('2d'), atlases.chinese.image, i);
    chineseContext.drawImage(verticalCanvas, i * 128, 384);
  }
  atlases.chinese.image = chineseSheet; atlases.chinese.generateMipmaps = false; atlases.chinese.minFilter = THREE.LinearFilter;
  const anisotropy = Math.min(4, game.renderer.capabilities.getMaxAnisotropy());
  for (const t of [atlases.midtown, atlases.chinatown, atlases.neon, atlases.tunnel]) t.anisotropy = anisotropy;
  atlases.shore.generateMipmaps = false; atlases.shore.minFilter = THREE.LinearFilter;
  atlases.bugle.generateMipmaps = false; atlases.bugle.minFilter = THREE.LinearFilter;
  atlases.blimp.generateMipmaps = false; atlases.blimp.minFilter = THREE.LinearFilter;
  const skyline = makeSkyline(atlases);
  const U = { uWinOn: { value: 0 } };
  // Midtown glass reflects the skyline's own uTop / uHorizon (the day cycle writes them)
  const sky = skyline.material.uniforms, light = LIGHTS[CONFIG.city.facade.light], roles = roleRows();
  const rows = (list) => ({ value: list.map((r) => new THREE.Vector4(r[0], r[1], r[2], r[3])) });
  const U15 = { uWinOn: U.uWinOn, uSheen: { value: light.sheen }, uWeather: { value: light.weather },
    uSkyTop: sky.uTop, uSkyHor: sky.uHorizon, uRoleA: rows(roles.A), uRoleB: rows(roles.B), uRoleC: rows(roles.C) };
  const facadeMat = (day, glow, hook = facadeHook(U)) => {
    const m = toonMaterial(0xffffff, { map: day, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
    m.onBeforeCompile = hook;
    return m;
  };
  const facades = { midtown: facadeMat(atlases.midtown, atlases.midtownGlow, facadeHook2(U15)),
    chinatown: facadeMat(atlases.chinatown, atlases.chinatownGlow), neon: facadeMat(atlases.neon, atlases.neonGlow) };
  const plainMat = toonMaterial(0xffffff, { vertexColors: true });
  const materials = { plain: plainMat, glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    tunnel: new THREE.MeshBasicMaterial({ map: atlases.tunnel, vertexColors: true }) };
  const pieces = createCityPieces();
  const clampSize = CONFIG.city.bridge.clamp;
  const bridgeClamps = createBoards(null, CONFIG.world.segmentCount * 16,
    new THREE.BoxGeometry(clampSize, clampSize, clampSize), new THREE.MeshBasicMaterial({ color: 0x222222 }));
  const clampRect = [0, 0, 1, 1];
  scene.add(bridgeClamps.mesh);
  const boards = { tabela: createBoards(atlases.tabela, CONFIG.city.boards.tabela),
    ads: createBoards(atlases.neon, CONFIG.city.boards.ads), bugle: createBoards(atlases.bugle, CONFIG.city.boards.bugle) };
  for (const kind in boards) scene.add(boards[kind].mesh);
  const bugleRects = Array.from({ length: 16 }, (_, i) => [(i % 4) * 512, Math.floor(i / 4) * 256, 512, 256]);
  let signature = '', best = 0, boardNumber = 0, stumbleD = -1, prevScore = 0, recordSent = false, repaintTime = 0;
  const ctx = { score: 0, best: 0, mult: 1, d: 0, stumbleD: -1, night: false, loop: 1, dawn: false };
  // Cache every chooser state at load; the unchanged catalogue allocates its decks.
  const decks = [];
  for (const score of [0, 15500, 19500, 19950, 20001]) for (let flags = 0; flags < 16; flags++) {
    decks.push(bugleDeck({ score, best: 20000, mult: flags & 2 ? 5 : 1, d: 0,
      stumbleD: flags & 1 ? 0 : -1, night: !!(flags & 4), loop: flags & 8 ? 2 : 1, dawn: false }));
  }
  const currentDeck = () => {
    const left = ctx.best - ctx.score;
    const tier = ctx.best <= 0 ? 0 : left < 0 ? 4 : left <= 100 ? 3 : ctx.best >= 2000 && left <= 1000 ? 2 : ctx.best >= 10000 && left <= 5000 ? 1 : 0;
    const flags = (ctx.stumbleD >= 0 && ctx.d - ctx.stumbleD <= CONFIG.city.stumbleNews ? 1 : 0) |
      (ctx.mult >= 5 ? 2 : 0) | (ctx.night ? 4 : 0) | (ctx.loop >= 2 || ctx.dawn ? 8 : 0);
    return decks[tier * 16 + flags];
  };
  const refreshBugle = () => {
    let name = 'ÖRÜMCEK', skin = 'spider';
    const list = topRecords();
    try {
      name = (localStorage.getItem('spidey.name') || name).replace(/\s+/g, ' ').trim().slice(0, 12).toLocaleUpperCase('tr-TR') || 'ÖRÜMCEK';
      skin = localStorage.getItem('spidey.skin') || skin;
    } catch (e) { /* private mode or malformed scores: keep the existing save untouched */ }
    const nextBest = getRecords().bestScore, mult = game.mult.base;
    const next = `${name}|${skin}|${nextBest}|${list.length}|${mult}`;
    newsName = name;
    if (liveDirty) { liveDirty = false; signature = ''; } // a live page sits in G4: repaint the ordinary one
    if (next === signature) return;
    best = nextBest; signature = next;
    paintBugle(atlases.bugle.image.getContext('2d'), buildSlots({ name, best, mult, skin, runs: list.length }), name, best, list);
    atlases.bugle.needsUpdate = true;
  };
  const updateNewsContext = () => {
    const d = world.distance + cityShift;
    ctx.score = Math.floor(game.state.score); ctx.best = best; ctx.mult = game.state.multiplier;
    ctx.d = world.distance; ctx.stumbleD = stumbleD;
    ctx.night = dayPhaseAt(d) === 'night'; ctx.loop = loopOf(d); ctx.dawn = districtAt(d) === 'dawn';
  };
  // 14 live front page: slot G4 is repainted in a 512x256 canvas made at load and sent straight
  // into its rect of the atlas (texSubImage2D, a quarter megabyte; never the whole 8 MB atlas),
  // at most every CONFIG.city.liveEvery seconds; the next boards show it.
  const liveCanvas = document.createElement('canvas'); liveCanvas.width = 512; liveCanvas.height = 256;
  const liveSource = new THREE.Texture(liveCanvas), liveAt = new THREE.Vector2(1024, 1024 - 768 - 256); // G4, flipY rows
  let newsName = 'ÖRÜMCEK', liveBoards = 0, liveKm = 0, liveTime = -1e9, liveDirty = false, styleSent = false;
  const showLive = (kind, n, values) => {
    if (game.state.time - liveTime < CONFIG.city.liveEvery) return false;
    liveTime = game.state.time;
    const [kicker, headline, sub, photo] = liveRow(kind, n, { name: newsName, ...values }), g = liveCanvas.getContext('2d');
    drawBuglePage(g, 0, 0, 512, 256, { kicker, headline, sub, photo });
    atlases.bugle.image.getContext('2d').drawImage(liveCanvas, 1024, 768); // keep the CPU atlas truthful
    game.renderer?.copyTextureToTexture(liveSource, atlases.bugle, null, liveAt); // headless tests have no renderer
    liveBoards = CONFIG.city.liveBoards; liveDirty = true;
    return true;
  };
  const takeBugle = (seg, anchor) => {
    const deck = currentDeck();
    let slot = anchor.hero ? heroSlot(ctx) : deck[boardNumber % deck.length];
    if (!anchor.hero && liveBoards > 0) { liveBoards--; slot = SLOT.G4; }
    boardNumber++;
    boards.bugle.take(seg, anchor, bugleRects[slot], 2048, 1024);
  };
  const resetNews = () => {
    boardNumber = 0; stumbleD = -1; prevScore = 0; recordSent = false; repaintTime = 0;
    liveBoards = liveKm = 0; liveTime = -1e9; styleSent = false;
  };
  events.addEventListener('ghostPassed', (e) => showLive('ghost', 0, { rival: e.detail.name, dist: Math.round(e.detail.distance) }));
  events.addEventListener('nearMiss', (e) => { if (!styleSent && e.detail.combo >= CONFIG.nearMiss.maxCombo) styleSent = showLive('style', 0, {}); });
  const onStumble = () => { if (game.state.mode === 'running') stumbleD = world.distance; };
  const updateIdle = (dt) => {
    if (game.state.mode === 'running') return;
    repaintTime += dt;
    if (repaintTime < CONFIG.city.repaintEvery) return;
    repaintTime = 0; refreshBugle();
  };
  refreshBugle();
  const portals = {};
  for (const name of ['tower', 'vapur', 'midtownSign', 'gate', 'mouth', 'gantry']) {
    const group = portals[name] = new THREE.Group();
    for (const kind of ['plain', 'glow', 'tunnel']) {
      if (!pieces[name][kind]) continue;
      const mesh = new THREE.Mesh(pieces[name][kind], materials[kind]);
      mesh.matrixAutoUpdate = false; mesh.updateMatrix(); group.add(mesh);
    }
    group.visible = false;
  }
  // Cache district recipes and transformed portal anchors before recycling can run.
  const planAt = (d) => {
    const [id, k] = districtInfo(d), plan = dressFor(id, k, loopOf(d));
    const lastCt = (CONFIG.city.districts[2][1] - CONFIG.city.districts[1][1]) / SEG_L - 1;
    let dressName = plan.dress;
    if (id === 'chinatown' && k === lastCt) dressName = plan.dress === 'ctFest' ? 'ctFestEnd' : 'ctEnd';
    else if (plan.dress === 'ctFest' && k % 2) dressName = 'ctFestOdd';
    const dress = pieces[dressName], portal = plan.portal && pieces[plan.portal[0]];
    const anchors = { tabela: [], ads: [], bugle: [] };
    for (const kind in anchors) {
      if (dress?.anchors?.[kind]) anchors[kind].push(...dress.anchors[kind]);
      if (portal?.anchors[kind]) {
        const [, z, ry] = plan.portal, co = Math.cos(ry), si = Math.sin(ry);
        for (const a of portal.anchors[kind]) anchors[kind].push({ ...a,
          hero: kind === 'bugle' && plan.portal[0] === 'gantry',
          x: a.x * co + a.z * si, z: -a.x * si + a.z * co + z, ry: a.ry + ry });
      }
    }
    return { ...plan, dress, anchors };
  };
  const centreOffset = loopMetre(segCentre(0)) % SEG_L;
  const plans = Array.from({ length: CONFIG.city.loop / SEG_L }, (_, i) => planAt(i * SEG_L + centreOffset));
  const festivalPlans = Array.from({ length: plans.length }, (_, i) => planAt(CONFIG.city.loop + i * SEG_L + centreOffset));
  const beforeStart = planAt(-1);

  const variants = [];
  for (let i = 0; i < CITY.variants; i++) variants.push(buildVariant(i));

  // Deterministic variant sequence per segment serial: never repeats within the last 3.
  const seqRng = mulberry32(424242);
  const seq = [];
  // Cache one complete city loop at load; recycle never grows the sequence.
  while (seq.length < CONFIG.city.loop / SEG_L) {
    const recent = seq.slice(-3).map((q) => q.v);
    let v;
    do { v = Math.floor(seqRng() * variants.length); } while (recent.includes(v));
    seq.push({ v, flip: seqRng() < 0.5 });
  }
  const specFor = (serial) => seq[serial % seq.length];

  const assign = (seg) => {
    let c = seg.city;
    if (!c) {
      const group = new THREE.Group();
      group.name = 'city-chunk';
      const facade = new THREE.Mesh(variants[0].facade, facades.midtown);
      const plain = new THREE.Mesh(variants[0].plain, plainMat);
      for (const m of [facade, plain]) { m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); }
      const dressPlain = new THREE.Mesh(new THREE.BufferGeometry(), materials.plain);
      const dressGlow = new THREE.Mesh(new THREE.BufferGeometry(), materials.glow);
      const shellMesh = new THREE.Mesh(new THREE.BufferGeometry(), materials.tunnel);
      for (const m of [dressPlain, dressGlow, shellMesh]) {
        m.visible = false; m.matrixAutoUpdate = false; m.updateMatrix(); seg.group.add(m);
      }
      seg.group.add(group);
      c = seg.city = { group, facade, plain, dressPlain, dressGlow, shellMesh, portal: null };
    }
    const spec = specFor(seg.serial);
    c.variant = spec.v;
    c.facade.geometry = variants[spec.v].facade;
    c.plain.geometry = variants[spec.v].plain;
    c.group.scale.x = spec.flip ? -1 : 1;
    c.anchors = spec.flip ? variants[spec.v].mirroredAnchors : variants[spec.v].anchors;
    c.buildings = spec.flip ? variants[spec.v].mirroredBuildings : variants[spec.v].buildings;
    const d = segCentre(seg.serial) + cityShift;
    const plan = d < 0 ? beforeStart : (loopFlavor(loopOf(d)).festival ? festivalPlans : plans)[Math.floor(loopMetre(d) / SEG_L)];
    c.plan = plan;
    bridgeClamps.release(seg);
    for (const a of plan.dress?.anchors?.clamps || []) bridgeClamps.take(seg, a, clampRect, 1, 1);
    c.group.visible = plan.chunk;
    c.facade.material = facades[plan.facade] || facades.midtown;
    c.dressPlain.visible = !!plan.dress?.plain;
    if (c.dressPlain.visible) c.dressPlain.geometry = plan.dress.plain;
    c.dressGlow.visible = !!plan.dress?.glow;
    if (c.dressGlow.visible) c.dressGlow.geometry = plan.dress.glow;
    c.shellMesh.visible = !!plan.dress?.tunnel;
    if (c.shellMesh.visible) c.shellMesh.geometry = plan.dress.tunnel;
    for (const kind in boards) {
      boards[kind].release(seg);
      if (kind === 'bugle') {
        updateNewsContext();
        for (const a of plan.anchors.bugle) takeBugle(seg, a);
        if (plan.chunk && plan.facade === 'midtown') for (const a of c.anchors) takeBugle(seg, a);
      } else for (const a of plan.anchors[kind]) boards[kind].take(seg, a);
    }
    if (c.portal?.parent === seg.group) c.portal.visible = false;
    c.portal = null;
    if (plan.portal && portals[plan.portal[0]]) {
      const [name, z, ry] = plan.portal, portal = portals[name];
      seg.group.add(portal); portal.position.z = z; portal.rotation.y = ry; portal.visible = true;
      c.portal = portal;
    }
  };

  for (const seg of world.segments) assign(seg);
  const off = world.onRecycle((seg) => assign(seg));
  const chinatown = createChinatown(game, atlases.chinese, pieces, cityShift, variants, textures);
  const life = createCityLife(game, atlases.blimp, cityShift);
  const afterRender = createCitySight(game, portals, chinatown, life, cityShift);

  const waterMat = new THREE.MeshBasicMaterial({ map: atlases.water, fog: true });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 60).rotateX(-Math.PI / 2), waterMat);
  water.position.set(0, -40, -300); water.matrixAutoUpdate = false; water.updateMatrix();
  scene.add(skyline, water);
  const dayCycle = createDayCycle({ scene,
    hemi: scene.children.find((o) => o.isHemisphereLight), sun: scene.children.find((o) => o.isDirectionalLight),
    sky: skyline.material, tinted: [...Object.values(facades), plainMat], uniforms: U,
    coin: game.obstacles.art.coinMaterial,
    obstacle: game.obstacles.art.obstacleMaterial,
    glow: [materials.glow], boards: Object.values(boards).map((pool) => pool.mesh.material), water: waterMat, track: world.trackMaterial,
  });
  const announcer = createAnnouncer(emit);
  const updateScenery = (d, dt = 0) => {
    dayCycle.update(d);
    chinatown.update(d, game.state.time);
    life.update(dt, d);
    bridgeClamps.update();
    for (const seg of world.segments) {
      const c = seg.city;
      c.dressPlain.visible = !!c.plan.dress?.plain;
      c.dressGlow.visible = !!c.plan.dress?.glow;
    }
    water.visible = districtAt(d - 60) === 'bridge' || districtAt(d) === 'bridge' || districtAt(d + 120) === 'bridge';
    for (const kind in boards) boards[kind].update();
  };
  const reset = (d = 0) => {
    resetNews();
    life.reset();
    for (const seg of world.segments) assign(seg);
    updateScenery(d); announcer.reset();
  };
  const onStart = () => { refreshBugle(); reset(cityShift); };
  const onGameOver = () => {
    reset();
    life.reset();
    for (const seg of world.segments) {
      const c = seg.city;
      for (const kind in boards) boards[kind].release(seg);
      bridgeClamps.release(seg);
      c.group.visible = true; c.facade.material = facades.midtown;
      c.dressPlain.visible = c.dressGlow.visible = c.shellMesh.visible = false;
      c.portal = null;
    }
    for (const name in portals) portals[name].visible = false;
    bridgeClamps.update();
  };
  const system = game.addSystem({
    update(dt) {
      if (game.state.mode !== 'running' || game.halted) return;
      const d = world.distance + cityShift;
      updateScenery(d, dt); announcer.update(d);
      const score = Math.floor(game.state.score);
      if (!recordSent && recordPassed(prevScore, score, best)) { recordSent = true; emit('recordPass', { score }); }
      prevScore = score;
      const km = Math.floor(game.state.distance / 1000);
      if (km > liveKm) { liveKm = km; showLive('km', km - 1, { km }); }
    },
    reset,
  });
  events.addEventListener('gameover', onGameOver);
  events.addEventListener('menu', onGameOver);
  events.addEventListener('start', onStart);
  events.addEventListener('stumble', onStumble);
  updateScenery(cityShift);

  return {
    textures,
    atlases,
    facades,
    dayCycle,
    cityShift,
    skyline,
    variants,
    facadeUniforms: U15,
    pieces, materials, boards, portals, chinatown, bridgeClamps, life,
    updateIdle,
    afterRender,
    dispose() {
      dayCycle.update(0);
      chinatown.dispose();
      life.dispose();
      scene.remove(bridgeClamps.mesh);
      off();
      events.removeEventListener('gameover', onGameOver);
      events.removeEventListener('menu', onGameOver);
      events.removeEventListener('start', onStart);
      events.removeEventListener('stumble', onStumble);
      const i = game.systems.indexOf(system);
      if (i >= 0) game.systems.splice(i, 1);
      scene.remove(skyline, water);
      for (const kind in boards) scene.remove(boards[kind].mesh);
      for (const name in portals) portals[name].removeFromParent();
      for (const seg of world.segments) {
        if (seg.city) {
          const c = seg.city;
          seg.group.remove(c.group, c.dressPlain, c.dressGlow, c.shellMesh); seg.city = null;
        }
      }
    },
  };
}
