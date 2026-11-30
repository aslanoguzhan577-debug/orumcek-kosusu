// tasarim/proto/15-binalar-tex.js — PROTOTYPE painters of stage 15 (building facades), not game code.
// Pure canvas 2D + plain data, no three.js: runs under node with tools/mock-canvas.mjs.
// One day atlas 2048 x 1024 = 8 x 4 cells of 256 px (cell index i: col i % 8, row floor(i / 8)),
// one glow atlas 1024 x 512 with the same layout at half scale. One cell = one window bay x one floor.
// Every cell is painted twice with the same code: once in colour, once as a CLASS MASK (pen.mask):
//   wall  = 255 (tinted by the building's vertex colour), trim = 170 (keeps its painted colour),
//   glass = 85 (keeps its colour and takes the sky reflection in the shader).
// The kit packs colour RGB + mask into one RGBA DataTexture (alpha = class), so no canvas
// premultiply loss. Glow mask: 255 = window the night hash may switch, 128 = always on (shops, signs, crowns).
// NO dot, halftone, screen-tone or hatching anywhere (owner 2026-11-11): only flat paint, a few lines, gradients.
import { INK, FONT_H, rng } from '../../src/city-tex.js';

export const CELL = 256, COLS = 8, ROWS = 4, ATLAS_W = CELL * COLS, ATLAS_H = CELL * ROWS;
export const TYPES = ['B', 'W', 'D', 'L', 'G'];
export const TYPE_NAME = { B: 'brownstone', W: 'tuğla walk-up', D: 'art deco ofis', L: 'dökme demir loft', G: 'cam kule' };
// bay width, ground floor height, upper floor height (m); string course every `band` floors (0 = none)
export const SHAPE = {
  B: { bay: 2.6, base: 3.3, floor: 3.2, band: 0 },
  W: { bay: 2.8, base: 3.6, floor: 3.0, band: 3 },
  D: { bay: 3.0, base: 4.4, floor: 3.2, band: 4 },
  L: { bay: 3.6, base: 4.6, floor: 3.8, band: 0 },
  G: { bay: 3.0, base: 5.0, floor: 3.0, band: 8 },
};
// Atlas cell roles per type (contiguous runs). shader: uRoleA = (shaft0, nShaft, band, bandEvery),
// uRoleB = (shop0, nShop, door, crown), uRoleC = (night density, -, -, -).
export const ROLES = {
  B: { shaft: [0, 2], band: 0, shop: [2, 1], door: 3, crown: 4, dens: 0.75 },
  W: { shaft: [5, 3], band: 8, shop: [9, 2], door: 11, crown: 12, dens: 0.9 },
  D: { shaft: [13, 2], band: 15, shop: [16, 1], door: 17, crown: 18, dens: 0.55 },
  L: { shaft: [19, 2], band: 21, shop: [22, 2], door: 24, crown: 25, dens: 0.7 },
  G: { shaft: [26, 2], band: 28, shop: [29, 1], door: 29, crown: 30, dens: 0.6 },
};
// cell 31: blank party wall (side walls of brick buildings). B has no band cell (band 0 = shaft).
export const PARTY_CELL = 31;

// ------------------------------------------------------------------ palettes (exact colours)
// walls = vertex tints (multiply the white wall paint); trim/accent/glass are painted untinted.
export const PALETTES = {
  A: { name: 'Klasik New York',
    B: { walls: ['#7e5443', '#8c5d47', '#6f4a3d'], trim: '#2c4a3e', accent: '#e8dcc4' },
    W: { walls: ['#b5523c', '#a3483a', '#c26a4c', '#9a5a48'], trim: '#efe6d2', accent: '#2f4f4a', sign: '#1f2a44', letter: '#e8b84a' },
    D: { walls: ['#e6d9bf', '#d8c9ab', '#efe3cb'], trim: '#3f4a5c', accent: '#d6a03e' },
    L: { walls: ['#d3cbb8', '#bccbbf', '#e0d6c4'], trim: '#24302d', accent: '#8e2f2a' },
    G: { walls: ['#a9b9c8', '#8ea3b5', '#c3ccd4'], trim: '#26313d', accent: '#bfe3f0', glass: ['#4f86a6', '#1f3d5a'] },
    glass: ['#3d6383', '#1c2f47'] },
  B: { name: 'Canlı çizgi roman',
    B: { walls: ['#a4583a', '#b5653f', '#93503a'], trim: '#1f7a78', accent: '#f3e2b8' },
    W: { walls: ['#cf4630', '#bd3f2f', '#e0603f', '#c2513c'], trim: '#fff3d6', accent: '#23406e', sign: '#d8262c', letter: '#ffe23a' },
    D: { walls: ['#f2e1b0', '#f6d98e', '#ead7b8'], trim: '#1f8a86', accent: '#f2b632' },
    L: { walls: ['#bfe0cf', '#f0d9b5', '#cfd8ea'], trim: '#c8322b', accent: '#23406e' },
    G: { walls: ['#cfe7f2', '#b4d6ea', '#e6eef4'], trim: '#1d3557', accent: '#e8f7ff', glass: ['#3aa6c8', '#1d5f8a'] },
    glass: ['#3f78a8', '#1a3358'] },
  C: { name: 'Koyu mürekkep',
    B: { walls: ['#5e4036', '#6a463a', '#553a33'], trim: '#16181d', accent: '#c9b48e' },
    W: { walls: ['#8e3b30', '#7d352d', '#9a4a3a', '#7a4038'], trim: '#d9c9a8', accent: '#1a1c22', sign: '#14161c', letter: '#d9b25a' },
    D: { walls: ['#c4b596', '#b3a385', '#d0c2a4'], trim: '#202329', accent: '#b8893a' },
    L: { walls: ['#9aa09d', '#8b928f', '#aaa59a'], trim: '#5e1f1c', accent: '#16181d' },
    G: { walls: ['#6f8291', '#5d7080', '#83939f'], trim: '#141a22', accent: '#9cc3d6', glass: ['#2b5168', '#12243a'] },
    glass: ['#2c4a66', '#121f33'] },
};
export const CROWNS = { A: 'Ağır korniş (konsollu)', B: 'Kademeli taç (ışıklı)', C: 'Sade parapet' };
export const LIGHTS = {
  A: { name: 'Yumuşak', sheen: 0.55, weather: 0.5, depth: 1.0 },
  B: { name: 'Derin', sheen: 0.9, weather: 0.8, depth: 1.5 },
  C: { name: 'Düz', sheen: 0.2, weather: 0.2, depth: 0.45 },
};
export const hexToInt = (h) => parseInt(h.slice(1), 16);

// ------------------------------------------------------------------ street rhythm (pure)
// The game's layout decides footprints and heights (old types brown/walk/mid/tower); this maps
// each old type to a new archetype so that two neighbours never share type, and when they must
// (two towers), they never share a wall colour. r = a SECOND rng: the game's own sequence is untouched.
const CAND = { brown: [['B', 0.8], ['W', 0.2]], walk: [['W', 0.6], ['L', 0.25], ['B', 0.15]],
  mid: [['D', 0.5], ['L', 0.4], ['W', 0.1]], tower: [['G', 1]] };
export function chooseType(old, prev, r, floors = 6) {
  const list = CAND[old].filter(([t]) => !(t === 'W' && old === 'mid' && floors > 9));
  let x = r() * list.reduce((s, [, w]) => s + w, 0), pick = list[0][0];
  for (const [t, w] of list) { if ((x -= w) <= 0) { pick = t; break; } }
  if (pick === prev.type && list.length > 1) pick = list.find(([t]) => t !== prev.type)[0];
  return pick;
}
export function choosePalette(type, prev, r, n) {
  let i = Math.floor(r() * n);
  if (type === prev.type && i === prev.pal) i = (i + 1) % n;
  return i;
}

// ------------------------------------------------------------------ pen: one drawing code, two passes
const CLS = { wall: '#ffffff', trim: '#aaaaaa', glass: '#555555' };
const GCLS = { win: '#ffffff', always: '#808080' };
export function pen(g, mask, classes = CLS) {
  return {
    g, mask,
    style(cls, col) { return mask ? classes[cls] : col; },
    rect(x, y, w, h, cls, col) { g.fillStyle = this.style(cls, col); g.fillRect(x, y, w, h); },
    grad(x, y, w, h, cls, c0, c1) {
      if (mask) return this.rect(x, y, w, h, cls);
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
      g.fillStyle = gr; g.fillRect(x, y, w, h);
    },
    // colour-only overlays: shadows, soot, glare never change the class
    shade(x, y, w, h, a, col = '#000000') { if (mask || a <= 0) return; g.globalAlpha = Math.min(1, a); g.fillStyle = col; g.fillRect(x, y, w, h); g.globalAlpha = 1; },
    vshade(x, y, w, h, a0, a1, col = '0,0,0') {
      if (mask) return;
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, `rgba(${col},${Math.min(1, a0)})`); gr.addColorStop(1, `rgba(${col},${Math.min(1, a1)})`);
      g.fillStyle = gr; g.fillRect(x, y, w, h);
    },
    ink(x, y, w, h, lw = 4) { g.lineWidth = lw; g.strokeStyle = this.style('trim', INK); g.strokeRect(x, y, w, h); },
    box(x, y, w, h, cls, col, lw = 4) { this.rect(x, y, w, h, cls, col); if (lw) this.ink(x, y, w, h, lw); },
    path(build, cls, col, lw = 0) {
      g.beginPath(); build(g); g.fillStyle = this.style(cls, col); g.fill();
      if (lw) { g.lineWidth = lw; g.strokeStyle = this.style('trim', INK); g.stroke(); }
    },
    line(x0, y0, x1, y1, lw = 3, cls = 'trim', col = INK) {
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = lw; g.strokeStyle = this.style(cls, col); g.stroke();
    },
    text(s, x, y, size, cls, col, outline = 0) {
      g.font = `${size}px ${FONT_H}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (outline) { g.lineWidth = outline; g.strokeStyle = this.style('trim', INK); g.strokeText(s, x, y); }
      g.fillStyle = this.style(cls, col); g.fillText(s, x, y);
    },
  };
}

// ------------------------------------------------------------------ shared parts
const shapeRect = (x, y, w, h) => (g) => g.rect(x, y, w, h);
const shapeArch = (x, y, w, h, rise) => (g) => { // segmental (rise < w/2) or round (rise = w/2) top
  const r = (rise * rise + (w / 2) ** 2) / (2 * rise), cx = x + w / 2, cy = y + r;
  const a = Math.asin((w / 2) / r);
  g.moveTo(x, y + h); g.lineTo(x, y + rise); g.arc(cx, cy, r, -Math.PI / 2 - a, -Math.PI / 2 + a); g.lineTo(x + w, y + h); g.closePath();
};

function wallBrick(p, x0, y0) {
  p.rect(x0, y0, CELL, CELL, 'wall', '#ffffff');
  if (p.mask) return;
  p.g.fillStyle = '#ebebeb';
  for (let y = 8; y < CELL; y += 16) {
    p.g.fillRect(x0, y0 + y, CELL, 2);
    const off = (y / 16) % 2 ? 0 : 16;
    for (let x = off; x < CELL; x += 32) p.g.fillRect(x0 + x, y0 + y - 14, 2, 14);
  }
}
function wallStone(p, x0, y0, courses = 64, joint = '#ececec') {
  p.rect(x0, y0, CELL, CELL, 'wall', '#ffffff');
  if (p.mask) return;
  p.g.fillStyle = joint;
  for (let y = courses; y < CELL; y += courses) p.g.fillRect(x0, y0 + y - 1, CELL, 2);
}
function soot(p, x0, y0, r, n = 2) { for (let i = 0; i < n; i++) p.shade(x0 + 60 + r() * 130, y0 + 226, 5 + r() * 7, 30, 0.07, '#281e28'); }
function glare(p, x, y, w, h) {
  if (p.mask) return;
  const g = p.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath(); g.moveTo(x, y + h * 0.12); g.lineTo(x + w * 0.42, y); g.lineTo(x + w * 0.6, y); g.lineTo(x, y + h * 0.62); g.fill();
  g.restore();
}

// interiors drawn inside the glass (class glass): no stripes, no dots
function interior(p, kind, x, y, w, h, P) {
  const g = p.g;
  switch (kind) {
    case 'lace': p.rect(x, y, w, h * 0.55, 'glass', '#f3ede0'); p.shade(x, y + h * 0.55 - 6, w, 6, 0.18); break;
    case 'curtRed': case 'curtTeal': {
      const c = kind === 'curtRed' ? '#c9453c' : '#2f8f8b';
      for (const s of [0, 1]) p.path((gg) => { const ex = s ? x + w : x, d = s ? -1 : 1; gg.moveTo(ex, y); gg.lineTo(ex + d * w * 0.36, y); gg.quadraticCurveTo(ex + d * w * 0.16, y + h * 0.55, ex + d * w * 0.3, y + h); gg.lineTo(ex, y + h); gg.closePath(); }, 'glass', c, 3);
      break;
    }
    case 'blind': p.rect(x, y, w, h * 0.42, 'glass', '#ece2c6'); p.line(x, y + h * 0.42, x + w, y + h * 0.42, 3, 'glass', '#a8987a'); break;
    case 'plant':
      for (const [dx, dy, rr] of [[0.3, 0.72, 0.17], [0.46, 0.62, 0.2], [0.62, 0.74, 0.15]]) p.path((gg) => gg.arc(x + w * dx, y + h * dy, w * rr, 0, 7), 'glass', '#3f9a58');
      p.box(x + w * 0.3, y + h * 0.8, w * 0.34, h * 0.2, 'glass', '#b0583a', 3); break;
    case 'lamp':
      p.path((gg) => { gg.moveTo(x + w * 0.6, y + h * 0.36); gg.lineTo(x + w * 0.8, y + h * 0.36); gg.lineTo(x + w * 0.86, y + h * 0.52); gg.lineTo(x + w * 0.54, y + h * 0.52); gg.closePath(); }, 'glass', '#f2c14e', 2);
      p.rect(x + w * 0.69, y + h * 0.52, 4, h * 0.4, 'glass', '#2a2a33'); break;
    case 'cat': p.path((gg) => { const cx = x + w * 0.3, by = y + h; gg.ellipse(cx, by - 18, 15, 18, 0, 0, 7); gg.moveTo(cx + 11, by - 42); gg.ellipse(cx, by - 42, 11, 10, 0, 0, 7); gg.moveTo(cx - 10, by - 46); gg.lineTo(cx - 8, by - 60); gg.lineTo(cx - 2, by - 50); gg.moveTo(cx + 10, by - 46); gg.lineTo(cx + 8, by - 60); gg.lineTo(cx + 2, by - 50); }, 'glass', '#121019'); break;
    case 'person': p.path((gg) => { const cx = x + w * 0.66, by = y + h; gg.arc(cx, by - 56, 15, 0, 7); gg.moveTo(cx - 32, by); gg.quadraticCurveTo(cx - 32, by - 36, cx, by - 38); gg.quadraticCurveTo(cx + 32, by - 36, cx + 32, by); gg.closePath(); }, 'glass', '#16233b'); break;
    case 'art': p.box(x + w * 0.18, y + h * 0.22, w * 0.3, h * 0.34, 'glass', '#e8473a', 3); p.box(x + w * 0.56, y + h * 0.3, w * 0.24, h * 0.24, 'glass', '#f2b632', 3); break;
    case 'office': p.rect(x, y, w, 10, 'glass', '#dfe7f0'); p.rect(x + w * 0.1, y + h * 0.66, w * 0.8, 6, 'glass', '#2a3344'); break;
    case 'dark': p.shade(x, y, w, h, 0.25, '#0a0f1a'); break;
    case 'poster': p.box(x + w * 0.16, y + h * 0.16, w * 0.34, h * 0.44, 'glass', '#d8262c', 3); p.path((gg) => { gg.ellipse(x + w * 0.27, y + h * 0.34, 6, 9, 0.5, 0, 7); gg.ellipse(x + w * 0.39, y + h * 0.34, 6, 9, -0.5, 0, 7); }, 'glass', '#ffffff'); break;
    default: break;
  }
}

// one window: reveal, glass, interior, lintel shadow, sash, mullions, comic glare. Returns its glow rect.
function windowAt(p, o, P, D) {
  const { x, y, w, h, rise = 0, frame, mull = 'cross', kind = '', glass = P.glass, light = 'warm' } = o;
  const g = p.g, rev = 9;
  const shape = rise ? shapeArch : shapeRect;
  p.path(shape(x - rev, y - rev, w + rev * 2, h + rev, rise ? rise + rev * 0.5 : 0), 'wall', '#c2c2c2'); // reveal (wall, shaded)
  p.vshade(x - rev, y - rev, w + rev * 2, 30, 0.35 * D, 0);
  g.save(); g.beginPath(); shape(x, y, w, h, rise)(g); g.clip();
  p.grad(x, y - rise, w, h + rise, 'glass', glass[0], glass[1]);
  interior(p, kind, x, y, w, h, P);
  p.vshade(x, y - rise, w, 34 + rise, 0.5 * D, 0);        // lintel shadow inside the opening
  p.shade(x, y, 7, h, 0.16 * D); p.shade(x + w - 7, y, 7, h, 0.16 * D); // jamb shadows (symmetric: chunks mirror)
  glare(p, x, y - rise, w, h + rise);
  g.restore();
  g.lineWidth = 8; g.strokeStyle = p.style('trim', frame); g.beginPath(); shape(x, y, w, h, rise)(g); g.stroke();
  g.lineWidth = 3; g.strokeStyle = p.style('trim', INK); g.stroke();
  if (mull === 'cross' || mull === 'v' || mull === 'transom' || mull === 'grid') {
    const bar = (bx, by, bw, bh) => { p.rect(bx, by, bw, bh, 'trim', frame); p.ink(bx, by, bw, bh, 2); };
    if (mull === 'cross' || mull === 'v') bar(x + w / 2 - 4, y - rise * 0.9, 8, h + rise * 0.9);
    if (mull === 'cross') bar(x, y + h * 0.46, w, 8);
    if (mull === 'transom') { bar(x, y + h * 0.26, w, 8); bar(x + w / 2 - 4, y + h * 0.26, 8, h * 0.74); }
    if (mull === 'grid') for (const k of [1, 2]) bar(x + (w * k) / 3 - 3, y, 6, h);
  }
  return { x, y: y - rise, w, h: h + rise, light, kind, rise, mull };
}
function sill(p, x, y, w, D, col = '#d6d6d6', cls = 'wall') {
  p.box(x, y, w, 12, cls, col, 3);
  p.shade(x + 4, y + 12, w - 8, 10, 0.18 * D);
}

// ------------------------------------------------------------------ type painters
// Each returns the lights of the cell: [{x, y, w, h, light, kind, always}] in day pixels (cell-local).
const out = (...l) => l.filter(Boolean);

function paintB(p, x0, y0, role, v, T, P, D, crown, r) { // brownstone: tall narrow windows, carved hoods
  wallStone(p, x0, y0, 64, '#efefef');
  p.shade(x0, y0, 8, CELL, 0.05); p.shade(x0 + CELL - 8, y0, 8, CELL, 0.05);
  const L = [];
  if (role === 'shop') { // garden level: rusticated base, low window behind an iron railing
    for (let y = 22; y < CELL; y += 26) { p.rect(x0, y0 + y, CELL, 3, 'wall', '#d2d2d2'); }
    L.push(windowAt(p, { x: x0 + 74, y: y0 + 70, w: 108, h: 96, frame: T.trim, mull: 'v', kind: v ? 'plant' : 'lace' }, P, D));
    sill(p, x0 + 66, y0 + 170, 124, D);
    p.rect(x0 + 20, y0 + 196, 216, 6, 'trim', '#1c1d22');
    for (let x = 26; x < 236; x += 30) p.rect(x0 + x, y0 + 196, 5, 60, 'trim', '#1c1d22');
    return out(...L);
  }
  if (role === 'door') { // parlour door (the stoop is geometry in front of it)
    p.box(x0 + 62, y0 + 14, 132, 30, 'wall', '#e2e2e2', 3);                      // hood
    p.path((g) => { g.moveTo(x0 + 54, y0 + 14); g.lineTo(x0 + 202, y0 + 14); g.lineTo(x0 + 190, y0 + 2); g.lineTo(x0 + 66, y0 + 2); g.closePath(); }, 'wall', '#ececec', 3);
    p.shade(x0 + 66, y0 + 44, 124, 14, 0.3 * D);
    const t = windowAt(p, { x: x0 + 84, y: y0 + 54, w: 88, h: 34, frame: T.trim, mull: 'none', light: 'lamp' }, P, D);
    p.box(x0 + 80, y0 + 92, 96, 164, 'trim', T.trim, 4);                         // double door
    p.line(x0 + 128, y0 + 92, x0 + 128, y0 + 256, 3);
    for (const dx of [88, 136]) { p.ink(x0 + dx, y0 + 104, 32, 60, 2); p.ink(x0 + dx, y0 + 176, 32, 60, 2); }
    p.vshade(x0 + 80, y0 + 92, 96, 40, 0.35 * D, 0);
    for (const lx of [44, 194]) { p.box(x0 + lx, y0 + 96, 18, 30, 'trim', '#1c1d22', 2); p.rect(x0 + lx + 4, y0 + 102, 10, 18, 'trim', '#ffd36b'); }
    return out(t, { x: x0 + 44, y: y0 + 96, w: 168, h: 30, light: 'lamp', always: true, kind: 'lanterns' });
  }
  if (role === 'crown') {
    L.push(windowAt(p, { x: x0 + 82, y: y0 + 128, w: 92, h: 96, frame: T.trim, mull: 'v', kind: 'dark' }, P, D));
    sill(p, x0 + 74, y0 + 226, 108, D);
    if (crown === 'C') { p.box(x0, y0 + 64, CELL, 22, 'wall', '#e6e6e6', 3); return out(...L); }
    // frieze + bracketed cornice (painted part; the projecting cornice is geometry)
    p.box(x0, y0 + 18, CELL, 52, 'trim', T.trim, 3);
    p.box(x0, y0 + 70, CELL, 26, 'wall', '#dedede', 3);
    for (const bx of [10, 72, 134, 196]) { p.box(x0 + bx, y0 + 70, 46, 44, 'trim', T.trim, 3); p.shade(x0 + bx + 4, y0 + 114, 38, 10, 0.25 * D); }
    if (crown === 'B') p.path((g) => { g.moveTo(x0 + 40, y0 + 18); g.lineTo(x0 + 128, y0 + 2); g.lineTo(x0 + 216, y0 + 18); g.closePath(); }, 'trim', T.trim, 3);
    return out(...L);
  }
  // shaft / band: tall narrow window under a carved hood
  const arch = v === 0;
  L.push(windowAt(p, { x: x0 + 82, y: y0 + 56, w: 92, h: 152, rise: arch ? 26 : 0, frame: T.trim, mull: 'cross', kind: ['lace', 'plant', 'lamp', 'dark'][Math.floor(r() * 4)], light: v ? 'lamp' : 'warm' }, P, D));
  if (arch) { // segmental hood with a keystone
    p.path(shapeArch(x0 + 66, y0 + 14, 124, 30, 28), 'wall', '#e4e4e4', 3);
    p.box(x0 + 118, y0 + 14, 20, 30, 'wall', '#f2f2f2', 3);
  } else { // flat heavy lintel with ears and two consoles
    p.box(x0 + 62, y0 + 22, 132, 24, 'wall', '#e6e6e6', 3);
    p.box(x0 + 66, y0 + 46, 14, 12, 'wall', '#d8d8d8', 2); p.box(x0 + 176, y0 + 46, 14, 12, 'wall', '#d8d8d8', 2);
  }
  p.shade(x0 + 70, y0 + 46, 116, 10, 0.25 * D);
  sill(p, x0 + 70, y0 + 214, 116, D);
  soot(p, x0, y0, r, 1);
  return out(...L);
}

function paintW(p, x0, y0, role, v, T, P, D, crown, r) { // brick walk-up tenement
  wallBrick(p, x0, y0);
  p.shade(x0, y0, 10, CELL, 0.06); p.shade(x0 + CELL - 10, y0, 10, CELL, 0.06);
  if (role === 'shop') { // storefront: sign band, lit display window, kick plate (the awning is geometry)
    const names = ['BAKKAL', 'PİZZA'], icon = v;
    p.box(x0 + 6, y0 + 12, CELL - 12, 54, 'trim', T.sign, 4);
    p.text(names[v], x0 + 128, y0 + 40, 40, 'trim', T.letter, 6);
    p.box(x0 + 6, y0 + 74, CELL - 12, 150, 'trim', T.accent, 4);
    p.grad(x0 + 18, y0 + 84, CELL - 36, 130, 'glass', '#ffe9b8', '#d99a4a');
    if (icon === 0) for (let i = 0; i < 3; i++) { p.rect(x0 + 26, y0 + 112 + i * 34, CELL - 52, 5, 'glass', '#7a5232'); for (let k = 0; k < 6; k++) p.rect(x0 + 32 + k * 33, y0 + 92 + i * 34, 22, 20, 'glass', ['#d8262c', '#2f80ed', '#3ebd7a', '#f2b632'][(i + k) % 4]); }
    else { p.path((g) => { g.moveTo(x0 + 80, y0 + 110); g.lineTo(x0 + 176, y0 + 110); g.lineTo(x0 + 128, y0 + 200); g.closePath(); }, 'glass', '#f6b84a', 4); p.path((g) => { g.arc(x0 + 112, y0 + 132, 9, 0, 7); g.moveTo(x0 + 152, y0 + 130); g.arc(x0 + 144, y0 + 130, 8, 0, 7); g.moveTo(x0 + 136, y0 + 162); g.arc(x0 + 128, y0 + 162, 8, 0, 7); }, 'glass', '#d8262c'); }
    p.vshade(x0 + 18, y0 + 84, CELL - 36, 26, 0.3 * D, 0);
    glare(p, x0 + 18, y0 + 84, CELL - 36, 130);
    p.box(x0 + 6, y0 + 224, CELL - 12, 32, 'trim', T.accent, 4);
    return out({ x: x0 + 18, y: y0 + 84, w: CELL - 36, h: 130, light: 'shop', always: true, kind: 'shop' },
      { x: x0 + 6, y: y0 + 12, w: CELL - 12, h: 54, light: 'sign', always: true, kind: 'sign', text: names[v], col: T.letter });
  }
  if (role === 'door') {
    p.box(x0 + 52, y0 + 22, 152, 234, 'wall', '#dcdcdc', 3);                    // stone surround
    const t = windowAt(p, { x: x0 + 78, y: y0 + 40, w: 100, h: 36, frame: T.trim, mull: 'none', light: 'lamp' }, P, D);
    p.text('42', x0 + 128, y0 + 58, 28, 'trim', '#f6e7b8', 4);
    p.box(x0 + 76, y0 + 86, 104, 170, 'trim', T.accent, 4);
    p.grad(x0 + 92, y0 + 100, 72, 80, 'glass', P.glass[0], P.glass[1]);
    p.ink(x0 + 92, y0 + 100, 72, 80, 3);
    p.vshade(x0 + 76, y0 + 86, 104, 30, 0.35 * D, 0);
    return out(t, { x: x0 + 92, y: y0 + 100, w: 72, h: 80, light: 'lamp', always: true, kind: 'door' });
  }
  if (role === 'crown') {
    const L = windowAt(p, { x: x0 + 72, y: y0 + 128, w: 112, h: 92, frame: T.trim, mull: 'cross', kind: 'curtTeal' }, P, D);
    sill(p, x0 + 64, y0 + 222, 128, D);
    if (crown === 'C') { p.box(x0, y0 + 76, CELL, 18, 'wall', '#e2e2e2', 3); return out(L); }
    p.box(x0, y0 + 14, CELL, 62, 'trim', T.accent, 4);                           // pressed-metal cornice
    p.box(x0, y0 + 76, CELL, 16, 'trim', T.accent, 3);
    for (const bx of [16, 112, 208]) { p.box(x0 + bx, y0 + 30, 32, 62, 'trim', T.accent, 3); p.shade(x0 + bx + 4, y0 + 92, 24, 12, 0.3 * D); }
    for (const bx of [58, 154]) p.ink(x0 + bx, y0 + 30, 44, 30, 3);
    p.shade(x0, y0 + 92, CELL, 14, 0.22 * D);
    return out(L);
  }
  const kinds = [['blind', 'dark', 'plant'], ['curtRed', 'cat', 'curtTeal'], ['plant', 'poster', 'person']][v];
  const L = windowAt(p, { x: x0 + 72, y: y0 + 58, w: 112, h: 146, frame: T.trim, mull: 'cross', kind: kinds[Math.floor(r() * 3)], light: ['warm', 'tv', 'warm'][v] }, P, D);
  for (let i = 0; i < 7; i++) p.rect(x0 + 60 + i * 20, y0 + 30, 18, 18, 'wall', i % 2 ? '#d4d4d4' : '#dcdcdc'); // soldier-course lintel
  p.ink(x0 + 60, y0 + 30, 140, 18, 2);
  sill(p, x0 + 64, y0 + 212, 128, D, '#e8e8e8');
  if (v === 0) { p.box(x0 + 92, y0 + 168, 72, 44, 'trim', '#c9ccd2', 4); p.rect(x0 + 100, y0 + 176, 56, 4, 'trim', '#8d939c'); p.rect(x0 + 100, y0 + 192, 56, 4, 'trim', '#8d939c'); } // window AC
  if (role === 'band') { p.box(x0, y0 + 238, CELL, 18, 'wall', '#e4e4e4', 3); p.shade(x0, y0 + 230, CELL, 8, 0.18 * D); }
  soot(p, x0, y0, r, 2);
  return out(L);
}

function paintD(p, x0, y0, role, v, T, P, D, crown, r) { // art deco office: piers, spandrels, stepped crown
  wallStone(p, x0, y0, 128, '#efefef');
  const pier = (x) => { p.rect(x0 + x, y0, 34, CELL, 'wall', '#f7f7f7'); p.line(x0 + x + (x ? 0 : 34), y0, x0 + x + (x ? 0 : 34), y0 + CELL, 3); p.shade(x0 + x + (x ? 0 : 28), y0, 6, CELL, 0.12 * D); };
  if (role === 'shop' || role === 'door') {
    p.rect(x0, y0, CELL, CELL, 'wall', '#f2f2f2');
    p.box(x0, y0 + 8, CELL, 30, 'trim', T.trim, 3);                                // bronze frieze
    for (let i = 0; i < 4; i++) p.path((g) => { const cx = x0 + 32 + i * 64; g.moveTo(cx - 22, y0 + 34); g.lineTo(cx, y0 + 14); g.lineTo(cx + 22, y0 + 34); g.closePath(); }, 'trim', T.accent);
    if (role === 'door') { // lobby: tall bronze door under a sunburst transom
      p.path(shapeArch(x0 + 60, y0 + 50, 136, 92, 68), 'trim', T.trim, 4);
      p.path(shapeArch(x0 + 72, y0 + 62, 112, 74, 56), 'glass', '#ffe7a8');
      if (!p.mask) for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 7; p.line(x0 + 128, y0 + 136, x0 + 128 + Math.cos(a) * 52, y0 + 136 + Math.sin(a) * 52, 4, 'trim', T.accent); }
      p.box(x0 + 66, y0 + 142, 124, 114, 'trim', T.accent, 4);
      p.grad(x0 + 80, y0 + 152, 96, 104, 'glass', '#ffe7b0', '#c9904a'); p.ink(x0 + 80, y0 + 152, 96, 104, 3); p.line(x0 + 128, y0 + 152, x0 + 128, y0 + 256, 4, 'trim', T.accent);
      return out({ x: x0 + 72, y: y0 + 62, w: 112, h: 194, light: 'shop', always: true, kind: 'lobby' });
    }
    p.box(x0 + 14, y0 + 48, CELL - 28, 176, 'trim', T.accent, 4);
    p.grad(x0 + 26, y0 + 58, CELL - 52, 156, 'glass', '#fff3d2', '#e0b26a');
    for (const [dx, h, c] of [[40, 70, '#e8473a'], [86, 96, '#f2b632'], [132, 60, '#2f80ed'], [178, 84, '#3ebd7a']]) { // flower shop: bouquets in pots
      p.line(x0 + dx + 12, y0 + 214 - h, x0 + dx + 12, y0 + 200, 4, 'glass', '#2f7a3a');
      p.path((g) => { g.ellipse(x0 + dx + 12, y0 + 214 - h, 18, 22, 0, 0, 7); }, 'glass', c, 3);
      p.box(x0 + dx, y0 + 196, 24, 18, 'glass', '#b0583a', 3);
    }
    p.vshade(x0 + 26, y0 + 58, CELL - 52, 30, 0.3 * D, 0);
    glare(p, x0 + 26, y0 + 58, CELL - 52, 156);
    p.box(x0 + 14, y0 + 224, CELL - 28, 32, 'trim', T.trim, 3);
    return out({ x: x0 + 26, y: y0 + 58, w: CELL - 52, h: 156, light: 'shop', always: true, kind: 'shop' });
  }
  if (role === 'crown') {
    pier(0); pier(222);
    if (crown === 'C') {
      const L = windowAt(p, { x: x0 + 44, y: y0 + 96, w: 168, h: 110, frame: T.trim, mull: 'grid', kind: 'office', light: 'office' }, P, D);
      p.box(x0 + 34, y0 + 206, 188, 50, 'trim', T.trim, 3);
      return out(L);
    }
    // stepped gold crown: chevrons rising over a short top window
    const L = windowAt(p, { x: x0 + 44, y: y0 + 150, w: 168, h: 62, frame: T.trim, mull: 'grid', kind: 'office', light: 'office' }, P, D);
    p.box(x0 + 34, y0 + 212, 188, 44, 'trim', T.trim, 3);
    p.path((g) => { g.moveTo(x0 + 34, y0 + 140); g.lineTo(x0 + 34, y0 + 100); g.lineTo(x0 + 70, y0 + 100); g.lineTo(x0 + 70, y0 + 64); g.lineTo(x0 + 104, y0 + 64); g.lineTo(x0 + 104, y0 + 30); g.lineTo(x0 + 152, y0 + 30); g.lineTo(x0 + 152, y0 + 64); g.lineTo(x0 + 186, y0 + 64); g.lineTo(x0 + 186, y0 + 100); g.lineTo(x0 + 222, y0 + 100); g.lineTo(x0 + 222, y0 + 140); g.closePath(); }, 'trim', T.trim, 4);
    for (const [a, top] of [[54, 38], [84, 70]]) { // two gold chevrons
      p.line(x0 + a, y0 + 136, x0 + 128, y0 + top, 5, 'trim', T.accent);
      p.line(x0 + 128, y0 + top, x0 + 256 - a, y0 + 136, 5, 'trim', T.accent);
    }
    return out(L, crown === 'B' ? { x: x0 + 34, y: y0 + 30, w: 188, h: 110, light: 'crown', always: true, kind: 'crown' } : null);
  }
  pier(0); pier(222);
  const L = windowAt(p, { x: x0 + 48, y: y0 + 30, w: 160, h: 152, frame: T.trim, mull: 'grid', kind: v ? 'blind' : 'office', light: v ? 'warm' : 'office' }, P, D);
  p.box(x0 + 34, y0 + 192, 188, 64, 'trim', T.trim, 3);                         // spandrel panel
  p.line(x0 + 72, y0 + 244, x0 + 128, y0 + 206, 4, 'trim', T.accent); p.line(x0 + 128, y0 + 206, x0 + 184, y0 + 244, 4, 'trim', T.accent);
  if (role === 'band') { p.box(x0, y0 + 232, CELL, 24, 'trim', T.accent, 3); p.shade(x0, y0 + 224, CELL, 8, 0.2 * D); }
  return out(L);
}

function paintL(p, x0, y0, role, v, T, P, D, crown, r) { // cast-iron loft: wide windows between slim columns
  p.rect(x0, y0, CELL, CELL, 'wall', '#ffffff');
  const col = (x) => { p.box(x0 + x, y0, 22, CELL, 'wall', '#f4f4f4', 3); p.box(x0 + x - 4, y0 + 22, 30, 12, 'wall', '#e6e6e6', 2); p.shade(x0 + x + 16, y0, 6, CELL, 0.12 * D); };
  if (role === 'shop' || role === 'door') {
    p.box(x0, y0 + 6, CELL, 40, 'trim', T.trim, 4);
    if (role === 'shop') {
      const name = ['GALERİ', 'KAHVE'][v];
      p.text(name, x0 + 128, y0 + 27, 32, 'trim', '#f3e6c8', 5);
      p.box(x0 + 8, y0 + 54, CELL - 16, 176, 'trim', T.trim, 4);
      p.grad(x0 + 18, y0 + 64, CELL - 36, 156, 'glass', v ? '#ffe2b0' : '#fbfaf4', v ? '#c98a4a' : '#d8d2c4');
      if (v === 0) { p.box(x0 + 40, y0 + 92, 64, 50, 'glass', '#2f80ed', 3); p.box(x0 + 132, y0 + 84, 72, 66, 'glass', '#e8473a', 3); }
      else { p.path((g) => { g.moveTo(x0 + 96, y0 + 120); g.lineTo(x0 + 160, y0 + 120); g.lineTo(x0 + 150, y0 + 176); g.lineTo(x0 + 106, y0 + 176); g.closePath(); }, 'glass', '#f4efe6', 4); p.rect(x0 + 106, y0 + 132, 44, 14, 'glass', '#7a4a2a'); }
      p.rect(x0 + 18, y0 + 136, CELL - 36, 6, 'trim', T.trim);
      p.vshade(x0 + 18, y0 + 64, CELL - 36, 26, 0.3 * D, 0);
      glare(p, x0 + 18, y0 + 64, CELL - 36, 156);
      p.box(x0 + 8, y0 + 230, CELL - 16, 26, 'trim', T.accent, 3);
      return out({ x: x0 + 18, y: y0 + 64, w: CELL - 36, h: 156, light: 'shop', always: true, kind: 'shop' },
        { x: x0, y: y0 + 6, w: CELL, h: 40, light: 'sign', always: true, kind: 'sign', text: name, col: '#fff1c8' });
    }
    p.box(x0 + 52, y0 + 54, 152, 202, 'trim', T.trim, 4);
    const t = windowAt(p, { x: x0 + 70, y: y0 + 66, w: 116, h: 50, frame: T.trim, mull: 'v', light: 'lamp' }, P, D);
    p.box(x0 + 70, y0 + 126, 116, 130, 'trim', T.accent, 3); p.line(x0 + 128, y0 + 126, x0 + 128, y0 + 256, 3);
    p.text('112', x0 + 128, y0 + 27, 30, 'trim', '#f3e6c8', 5);
    return out(t);
  }
  col(0); col(234);
  if (role === 'crown') {
    const L = windowAt(p, { x: x0 + 34, y: y0 + 132, w: 188, h: 96, rise: 0, frame: T.trim, mull: 'v', kind: 'art', light: 'warm' }, P, D);
    if (crown === 'C') { p.box(x0, y0 + 84, CELL, 22, 'wall', '#e4e4e4', 3); return out(L); }
    p.box(x0, y0 + 24, CELL, 66, 'trim', T.trim, 4);                             // entablature
    for (const bx of [0, 234]) p.box(x0 + bx, y0 + 24, 22, 92, 'trim', T.trim, 3); // console over each column
    p.box(x0 + 40, y0 + 40, 176, 34, 'trim', T.accent, 3);
    p.shade(x0, y0 + 90, CELL, 14, 0.25 * D);
    if (crown === 'B') p.path((g) => { g.moveTo(x0 + 60, y0 + 24); g.lineTo(x0 + 128, y0 + 2); g.lineTo(x0 + 196, y0 + 24); g.closePath(); }, 'trim', T.trim, 3);
    return out(L);
  }
  const kinds = ['plant', 'art', 'lamp', 'dark'];
  const L = windowAt(p, { x: x0 + 34, y: y0 + 46, w: 188, h: 168, rise: v ? 0 : 22, frame: T.trim, mull: 'transom', kind: kinds[Math.floor(r() * 4)], light: v ? 'lamp' : 'warm' }, P, D);
  sill(p, x0 + 22, y0 + 216, 212, D, '#ececec');
  if (role === 'band') { p.box(x0, y0 + 0, CELL, 22, 'trim', T.trim, 3); }
  return out(L);
}

function paintG(p, x0, y0, role, v, T, P, D, crown, r) { // glass tower: curtain wall, 2 modules per cell
  const G = T.glass;
  p.rect(x0, y0, CELL, CELL, 'wall', '#ffffff');
  if (role === 'shop' || role === 'door') { // lobby: tall glass, thin frames, warm interior
    p.box(x0, y0 + 210, CELL, 46, 'wall', '#e2e2e2', 3);
    p.grad(x0 + 8, y0 + 8, CELL - 16, 202, 'glass', '#fff2d0', '#d9a860');
    p.rect(x0 + 8, y0 + 8, CELL - 16, 22, 'glass', '#f6f8fa');
    for (const x of [8, 128, 248]) p.rect(x0 + x - 4, y0 + 8, 8, 202, 'trim', T.trim);
    p.rect(x0 + 8, y0 + 120, CELL - 16, 6, 'trim', T.trim);
    glare(p, x0 + 8, y0 + 8, CELL - 16, 202);
    return out({ x: x0 + 8, y: y0 + 8, w: CELL - 16, h: 202, light: 'shop', always: true, kind: 'lobby' });
  }
  const module = (x, kind) => {
    p.grad(x0 + x, y0, 120, 196, 'glass', G[0], G[1]);
    interior(p, kind, x0 + x, y0, 120, 196, P);
    p.vshade(x0 + x, y0, 120, 20, 0.35 * D, 0);
    p.grad(x0 + x, y0 + 196, 120, 60, 'glass', '#1f2e40', '#141e2b');           // spandrel glass
  };
  if (role === 'crown') {
    module(4, 'office'); module(132, 'dark');
    if (crown !== 'C') { p.rect(x0, y0, CELL, 84, 'glass', '#18222e'); p.rect(x0, y0 + 84, CELL, 10, 'trim', T.accent); }
  } else if (role === 'band') { // mechanical floor: solid panel with four wide fins (no louvre lines)
    p.rect(x0, y0, CELL, CELL, 'trim', '#3a4452');
    for (const x of [24, 88, 152, 216]) p.box(x0 + x, y0 + 20, 16, 216, 'wall', '#e8e8e8', 2);
  } else {
    module(4, v ? 'blind' : 'office'); module(132, v ? 'office' : ['dark', 'office', 'blind'][Math.floor(r() * 3)]);
  }
  for (const x of [0, 128, 256]) p.rect(x0 + x - 5, y0, 10, CELL, 'wall', '#f0f0f0');
  p.rect(x0, y0 + 192, CELL, 8, 'wall', '#f0f0f0');
  for (const x of [0, 128, 256]) p.line(x0 + x, y0, x0 + x, y0 + CELL, 2);
  glare(p, x0, y0, CELL, 196);
  const L = role === 'band' ? [] : [{ x: x0 + 4, y: y0, w: 120, h: 196, light: 'office' }, { x: x0 + 132, y: y0, w: 120, h: 196, light: v ? 'cyan' : 'office' }];
  if (role === 'crown' && crown !== 'C') L.push({ x: x0, y: y0 + 84, w: CELL, h: 10, light: 'cyanLine', always: true, kind: 'crown' });
  return L;
}

function paintParty(p, x0, y0) { wallBrick(p, x0, y0); p.shade(x0, y0, CELL, CELL, 0.06); return []; }

const PAINT = { B: paintB, W: paintW, D: paintD, L: paintL, G: paintG };

// cell list: [index, type, role, variant]
export function cellList() {
  const list = [];
  for (const t of TYPES) {
    const R = ROLES[t];
    for (let k = 0; k < R.shaft[1]; k++) list.push([R.shaft[0] + k, t, 'shaft', k]);
    if (t !== 'B') list.push([R.band, t, 'band', 0]);
    for (let k = 0; k < R.shop[1]; k++) list.push([R.shop[0] + k, t, 'shop', k]);
    if (R.door !== R.shop[0]) list.push([R.door, t, 'door', 0]);
    list.push([R.crown, t, 'crown', 0]);
  }
  list.push([PARTY_CELL, 'W', 'party', 0]);
  return list;
}

// Paint the day atlas. g = colour context (2048 x 1024), m = mask context (same size).
// opts = { pal: 'A'|'B'|'C', crown: 'A'|'B'|'C', light: 'A'|'B'|'C' }. Returns the lights per cell index.
export function paintAtlas(g, m, opts = {}) {
  const P = PALETTES[opts.pal || 'A'], D = LIGHTS[opts.light || 'A'].depth, crown = opts.crown || 'A';
  const lights = {};
  for (const [pass, ctx] of [[false, g], [true, m]]) {
    if (!ctx) continue;
    const pp = pen(ctx, pass);
    for (const [i, t, role, v] of cellList()) {
      const x0 = (i % COLS) * CELL, y0 = Math.floor(i / COLS) * CELL, r = rng(1500 + i * 31);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, CELL, CELL); ctx.clip();
      const l = role === 'party' ? paintParty(pp, x0, y0) : PAINT[t](pp, x0, y0, role, v, P[t], P, D, crown, r);
      ctx.restore();
      if (!pass) lights[i] = l.map((q) => ({ ...q, x: q.x - x0, y: q.y - y0 }));
    }
  }
  return lights;
}

// Night glow atlas at half scale (1024 x 512). g = colour, m = mask (255 switchable / 128 always on).
const GLOW = { warm: ['#ffe59a', '#ffb54d'], lamp: ['#fff2c4', '#ffb238'], tv: ['#d4f1ff', '#5fb8ff'],
  office: ['#f4f8ff', '#b9cff2'], cyan: ['#e2fbff', '#86dcf2'], shop: ['#fff6d8', '#ffc768'],
  crown: ['#ffe7a0', '#ffb340'], cyanLine: ['#e8fdff', '#9ff0ff'], sign: ['#3a2a10', '#24180a'] };
export function paintGlow(g, m, lights) {
  const S = 0.5;
  for (const [pass, ctx] of [[false, g], [true, m]]) {
    if (!ctx) continue;
    ctx.fillStyle = pass ? GCLS.win : '#000000'; ctx.fillRect(0, 0, ATLAS_W * S, ATLAS_H * S);
    for (const key in lights) {
      const i = +key, x0 = (i % COLS) * CELL * S, y0 = Math.floor(i / COLS) * CELL * S;
      for (const q of lights[i]) {
        const x = x0 + q.x * S, y = y0 + q.y * S, w = q.w * S, h = q.h * S;
        if (pass) { ctx.fillStyle = q.always ? GCLS.always : GCLS.win; ctx.fillRect(x, y, w, h); continue; }
        const [c0, c1] = GLOW[q.light] || GLOW.warm;
        ctx.save(); ctx.beginPath();
        if (q.rise) shapeArch(x, y, w, h, q.rise * S)(ctx); else ctx.rect(x, y, w, h);
        ctx.clip();
        const gr = ctx.createRadialGradient(x + w / 2, y + h * 0.45, 2, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
        gr.addColorStop(0, c0); gr.addColorStop(1, c1); ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
        if (q.kind === 'sign') { ctx.font = `${h * 0.72}px ${FONT_H}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = q.col || '#ffe9a0'; ctx.fillText(q.text, x + w / 2, y + h / 2 + 1); }
        ctx.fillStyle = '#0b0710';
        if (q.kind === 'cat') { ctx.beginPath(); ctx.ellipse(x + w * 0.3, y + h - 9, 7.5, 9, 0, 0, 7); ctx.ellipse(x + w * 0.3, y + h - 21, 5.5, 5, 0, 0, 7); ctx.fill(); }
        if (q.kind === 'person') { ctx.beginPath(); ctx.arc(x + w * 0.66, y + h - 28, 7.5, 0, 7); ctx.moveTo(x + w * 0.66 - 16, y + h); ctx.quadraticCurveTo(x + w * 0.66, y + h - 40, x + w * 0.66 + 16, y + h); ctx.fill(); }
        if (q.kind === 'plant') { for (const [dx, dy, rr] of [[0.3, 0.72, 0.17], [0.46, 0.62, 0.2], [0.62, 0.74, 0.15]]) { ctx.beginPath(); ctx.arc(x + w * dx, y + h * dy, w * rr, 0, 7); ctx.fill(); } }
        if (q.kind === 'curtRed' || q.kind === 'curtTeal') { ctx.fillStyle = q.kind === 'curtRed' ? '#7a2414' : '#14504c'; ctx.fillRect(x, y, w * 0.26, h); ctx.fillRect(x + w * 0.74, y, w * 0.26, h); }
        if (q.kind === 'blind' || q.kind === 'lace') { ctx.fillStyle = 'rgba(70,40,10,0.45)'; ctx.fillRect(x, y, w, h * (q.kind === 'lace' ? 0.55 : 0.42)); }
        // sash bars stay dark at night, as in the day paint (arched tops: the bar starts under the arch)
        ctx.fillStyle = '#0b0710';
        const yb = y + (q.rise || 0) * S, hb = h - (q.rise || 0) * S;
        if (q.mull === 'cross' || q.mull === 'v') ctx.fillRect(x + w / 2 - 2, y, 4, h);
        if (q.mull === 'cross') ctx.fillRect(x, yb + hb * 0.46, w, 4);
        if (q.mull === 'transom') { ctx.fillRect(x, yb + hb * 0.26, w, 4); ctx.fillRect(x + w / 2 - 2, yb + hb * 0.26, 4, hb * 0.74); }
        if (q.mull === 'grid') for (const k of [1, 2]) ctx.fillRect(x + (w * k) / 3 - 1.5, y, 3, h);
        if (q.light === 'office' && !q.always && q.w * S > 50) ctx.fillRect(x, y + h - 3, w, 3); // curtain-wall transom line
        ctx.restore();
      }
    }
  }
}

// lights carry the interior kind of the cell's FIRST window (painters pick it once per cell)
export function packMask(rgba, mask) { // rgba, mask: Uint8ClampedArray of equal size; alpha <- mask red
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = mask[i - 3];
  return rgba;
}
