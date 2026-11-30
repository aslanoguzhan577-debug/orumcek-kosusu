// src/city-tex.js ? approved canvas painters and shader recipes, independent of three.js.
export const INK = '#1c1016';
export const FONT_H = "'Bangers', Impact, 'Arial Black', sans-serif";
export const FONT_B = "800 1px 'Baloo 2', 'Arial Black', sans-serif"; // size patched per use

export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Glow atlases: pixels of an always-on light (sign, ad, neon) get alpha 128. Canvas source-over
// onto opaque black never lowers alpha, so it is written raw afterwards.
export function markAlwaysOn(g, x, y, w, h) {
  const im = g.getImageData(x, y, w, h);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 128;
  g.putImageData(im, x, y);
}

function inkRect(g, x, y, w, h, fill, lw = 4) {
  if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
  g.lineWidth = lw; g.strokeStyle = INK; g.strokeRect(x, y, w, h);
}

// ===================================================================== FACADE ATLASES
// Chinatown and Neon (Midtown/Dawn: see MIDTOWN FACADES below):
// 1024 x 1024, 4 x 4 cells of 256 px. Cell (c, r): x = c*256, y = r*256 (canvas y down).
// Geometry uv: 1 unit = 1 window bay; texture.repeat = (0.25, 0.25), RepeatWrapping, so each
// atlas tile covers 4 x 4 bays and every bay shows a different cell. Wall pixels are WHITE /
// near-white: the building's vertex colour tints them (as today).
// The glow atlas (512 x 512, cells of 128) has the same layout at half scale: black = no light.
// Its ALPHA marks what the night hash may switch: alpha 255 = a window (switched per bay by
// uWinOn), alpha 128 = always on when lit (signs, ads, neon).

// --- shared window grammar of the Neon cells ---
const GLASS = { x: 64, y: 60, w: 128, h: 146 };

function mullions(g, x, y, col = '#f4efe6') {
  g.fillStyle = col;
  g.fillRect(x, y + 66, GLASS.w, 8);
  g.fillRect(x + 60, y, 8, GLASS.h);
  g.lineWidth = 3; g.strokeStyle = INK;
  g.strokeRect(x, y + 66, GLASS.w, 8);
  g.strokeRect(x + 60, y, 8, GLASS.h);
  g.lineWidth = 4; g.strokeRect(x, y, GLASS.w, GLASS.h);
}

function glowGlass(g, x, y, w, h, c0, c1) {
  const gr = g.createRadialGradient(x + w / 2, y + h * 0.45, 4, x + w / 2, y + h / 2, h * 0.75);
  gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}

// ===================================================================== MIDTOWN FACADES (stage 15)
// Midtown and Dawn: one day atlas 2048 x 1024 = 8 x 4 cells of 256 px (cell i: col i % 8, row
// floor(i / 8)) + one glow atlas 1024 x 512 with the same layout at half scale. One cell = one
// window bay x one floor of one of five archetypes (B brownstone, W brick walk-up, D art deco,
// L cast-iron loft, G glass tower); the shader (facadeHook2) picks shop / door / band / shaft /
// crown cells per bay and floor. Every cell is painted twice with the same code (pen): colour,
// then a CLASS MASK packed into alpha: wall 255 (vertex tint), trim 170 (painted colour),
// glass 85 (painted colour + sky sheen). Glow alpha: 255 = window the night hash may switch,
// 128 = always on (shops, signs, lobbies, lanterns, crowns).
// Owner 2026-11-11: no dot, tone or hatch pattern anywhere: flat paint, a few lines, gradients.
// Chinatown and Neon keep the 4 x 4 atlases above and facadeHook.
export const CELL = 256, COLS = 8, ROWS = 4, ATLAS_W = CELL * COLS, ATLAS_H = CELL * ROWS;
export const TYPES = ['B', 'W', 'D', 'L', 'G'];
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

export function packMask(rgba, mask) { // rgba, mask: Uint8ClampedArray of equal size; alpha <- mask red
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = mask[i - 3];
  return rgba;
}

// Both Midtown atlases for opts = CONFIG.city.facade ({ pal, crown, light }). canvas(w, h) makes a
// 2D canvas (the browser's, or a mock under node); scale = CONFIG.city.texScale (the painters work
// in full-size atlas pixels). Returns RGBA bytes, alpha = class mask, for two DataTextures (no
// canvas premultiply loss).
export function paintFacadePixels(opts, canvas, scale = 1) {
  const ctx = (w, h) => { const g = canvas(Math.round(w * scale), Math.round(h * scale)).getContext('2d'); g.scale(scale, scale); return g; };
  const col = ctx(ATLAS_W, ATLAS_H), msk = ctx(ATLAS_W, ATLAS_H), gc = ctx(ATLAS_W / 2, ATLAS_H / 2), gm = ctx(ATLAS_W / 2, ATLAS_H / 2);
  paintGlow(gc, gm, paintAtlas(col, msk, opts));
  const px = (a, b) => {
    const w = a.canvas.width, h = a.canvas.height;
    return { w, h, data: new Uint8Array(packMask(a.getImageData(0, 0, w, h).data, b.getImageData(0, 0, w, h).data).buffer) };
  };
  return { day: px(col, msk), glow: px(gc, gm) };
}

// Shader role rows per type index (TYPES order, then the party wall = TYPES.length):
// uRoleA = (shaft0, nShaft, band, bandEvery), uRoleB = (shop0, nShop, door, crown), uRoleC = (night density, 0, 0, 0).
export function roleRows() {
  const A = [], B = [], C = [];
  for (const t of TYPES) {
    const R = ROLES[t];
    A.push([R.shaft[0], R.shaft[1], R.band, SHAPE[t].band]); B.push([R.shop[0], R.shop[1], R.door, R.crown]); C.push([R.dens, 0, 0, 0]);
  }
  A.push([PARTY_CELL, 1, PARTY_CELL, 0]); B.push([PARTY_CELL, 1, PARTY_CELL, PARTY_CELL]); C.push([0, 0, 0, 0]);
  return { A, B, C };
}

// --- Chinatown: stucco walls, green frames, red shutters, balconies, and 4 sign cells ---
const CT_KINDS = ['shutRed', 'greenPlain', 'balcony', 'lanternWin', 'shutRed2', 'laundry', 'greenCurt', 'round',
  'balcony2', 'greenPlain2', 'shutOpen', 'lanternWin2', 'signA', 'signB', 'signC', 'signD'];

export function glyph(g, cx, cy, s, r) { // pseudo-CJK block: 3-6 brush strokes in a square (no font)
  g.lineCap = 'square'; g.lineWidth = s * 0.14;
  g.beginPath();
  g.moveTo(cx - s * 0.4, cy - s * 0.3); g.lineTo(cx + s * 0.4, cy - s * 0.3);         // top bar
  const n = 2 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const t = r();
    if (t < 0.35) { const yy = cy - s * 0.15 + r() * s * 0.5; g.moveTo(cx - s * 0.35, yy); g.lineTo(cx + s * 0.35, yy); }
    else if (t < 0.7) { const xx = cx - s * 0.3 + r() * s * 0.6; g.moveTo(xx, cy - s * 0.4); g.lineTo(xx, cy + s * 0.4); }
    else { g.moveTo(cx, cy - s * 0.1); g.lineTo(cx + (r() < 0.5 ? -1 : 1) * s * 0.4, cy + s * 0.4); }
  }
  g.stroke();
}

function ctWall(g, x0, y0, r) {
  g.fillStyle = '#ffffff'; g.fillRect(x0, y0, 256, 256);
  g.fillStyle = 'rgba(80,60,40,0.06)'; // stucco stains, vertical drips
  for (let i = 0; i < 6; i++) g.fillRect(x0 + r() * 250, y0 + r() * 120, 3 + r() * 6, 40 + r() * 90);
  g.fillStyle = '#ececec'; g.fillRect(x0, y0 + 244, 256, 12);           // floor band
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0 + 244); g.lineTo(x0 + 256, y0 + 244); g.stroke();
}

function ctCell(g, x0, y0, kind, r) {
  ctWall(g, x0, y0, r);
  if (kind.startsWith('sign')) { // vertical shop sign over two thirds of the bay
    const red = kind === 'signB' || kind === 'signD';
    const bg = red ? '#d8262c' : '#f6c64a', fg = red ? '#f6c64a' : '#b01a20';
    inkRect(g, x0 + 58, y0 + 8, 140, 240, bg, 8);
    g.lineWidth = 4; g.strokeStyle = fg; g.strokeRect(x0 + 70, y0 + 20, 116, 216);
    g.strokeStyle = fg;
    for (let i = 0; i < 3; i++) glyph(g, x0 + 128, y0 + 60 + i * 68, 52, r);
    return;
  }
  const x = x0 + 72, y = y0 + 44, w = 112, h = 150;
  // arched top window in a jade frame
  g.beginPath(); g.moveTo(x - 12, y + h + 10); g.lineTo(x - 12, y + 30); g.arc(x + w / 2, y + 30, w / 2 + 12, Math.PI, 0); g.lineTo(x + w + 12, y + h + 10); g.closePath();
  g.fillStyle = kind.includes('2') ? '#e98b6d' : '#2f9e7a'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + 30); g.arc(x + w / 2, y + 30, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath();
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#3d5f73'); gr.addColorStop(1, '#1d2f3c');
  g.fillStyle = gr; g.fill(); g.lineWidth = 4; g.stroke();
  g.save(); g.clip();
  if (kind === 'greenCurt') { g.fillStyle = '#f6c64a'; g.fillRect(x, y, 30, h); g.fillRect(x + w - 30, y, 30, h); }
  if (kind.startsWith('lanternWin')) { g.fillStyle = '#e8312f'; g.beginPath(); g.ellipse(x + w / 2, y + 70, 22, 18, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.fillStyle = '#f6c64a'; g.fillRect(x + w / 2 - 10, y + 50, 20, 4); g.fillRect(x + w / 2 - 10, y + 86, 20, 4); }
  if (kind === 'round') { g.fillStyle = '#f6c64a'; g.beginPath(); g.arc(x + w / 2, y + 60, 26, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.moveTo(x, y + 40); g.lineTo(x + 40, y); g.lineTo(x + 60, y); g.lineTo(x, y + 90); g.fill();
  g.restore();
  g.fillStyle = INK; g.fillRect(x + w / 2 - 2, y, 4, h); g.fillRect(x, y + 80, w, 4);
  if (kind.startsWith('shut')) { // red louvred shutters, one open on shutOpen
    for (const s of kind === 'shutOpen' ? [-1] : [-1, 1]) {
      const sx = s < 0 ? x - 46 : x + w + 2;
      inkRect(g, sx, y + 20, 44, h - 20, '#c8302a', 4);
      g.fillStyle = '#8a1c18'; for (let i = 0; i < 9; i++) g.fillRect(sx + 6, y + 30 + i * 14, 32, 4);
    }
  }
  if (kind.startsWith('balcony')) { // jade railing over the lower third + a potted plant
    inkRect(g, x0 + 30, y0 + 186, 196, 10, '#2f9e7a', 4);
    g.fillStyle = INK; for (let i = 0; i < 12; i++) g.fillRect(x0 + 36 + i * 16, y0 + 196, 4, 44);
    inkRect(g, x0 + 30, y0 + 236, 196, 8, '#2f9e7a', 4);
  }
  if (kind === 'laundry') { // a line with three garments across the bay
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 + 170); g.quadraticCurveTo(x0 + 128, y0 + 190, x0 + 256, y0 + 170); g.stroke();
    for (const [dx, c] of [[60, '#ffffff'], [120, '#3fb6e8'], [180, '#f6c64a']]) inkRect(g, x0 + dx - 16, y0 + 176, 32, 40, c, 3);
  }
}

function ctGlowCell(g, x0, y0, kind, r) {
  g.fillStyle = '#000000'; g.fillRect(x0, y0, 128, 128);
  if (kind.startsWith('sign')) { // signs: always-on (alpha 128), warm neon outline + glyphs
    const red = kind === 'signB' || kind === 'signD';
    g.fillStyle = red ? '#ff3b30' : '#ffc93c'; g.fillRect(x0 + 29, y0 + 4, 70, 120);
    g.strokeStyle = '#fff4c0'; g.lineWidth = 3; g.strokeRect(x0 + 35, y0 + 10, 58, 108);
    for (let i = 0; i < 3; i++) glyph(g, x0 + 64, y0 + 30 + i * 34, 26, r);
    markAlwaysOn(g, x0, y0, 128, 128);
    return;
  }
  const x = x0 + 36, y = y0 + 22, w = 56, h = 75;
  g.save(); g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + 15); g.arc(x + w / 2, y + 15, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); g.clip();
  const lantern = kind.startsWith('lanternWin') || kind === 'round';
  glowGlass(g, x, y, w, h, lantern ? '#ffb199' : '#ffe2a0', lantern ? '#ff4a3a' : '#ffa640');
  g.fillStyle = '#000'; g.fillRect(x + w / 2 - 1, y, 2, h); g.fillRect(x, y + 40, w, 2);
  g.restore();
}

export function drawChinatownAtlas(g) { const r = rng(2202); CT_KINDS.forEach((k, i) => ctCell(g, (i % 4) * 256, Math.floor(i / 4) * 256, k, r)); }
export function drawChinatownGlow(g) { const r = rng(2203); CT_KINDS.forEach((k, i) => ctGlowCell(g, (i % 4) * 128, Math.floor(i / 4) * 128, k, r)); }

// --- Neon Square: rows 0-1 = 8 curtain-wall / LED cells, rows 2-3 = 4 ads of 2 x 1 cells ---
export const NEON_ADS = [
  { t: 'AĞ SPREY', s: 'ŞİMDİ %50 DAHA YAPIŞKAN!', bg: '#ff2fa8', fg: '#ffe23a', ic: 'can' },
  { t: 'OSCORP', s: 'YARIN BUGÜNDEN İYİ. GALİBA.', bg: '#1e2140', fg: '#8cff3a', ic: 'atom' },
  { t: 'PİZZA AĞI', s: 'DİLİMİ AĞLA YAKALA!', bg: '#ffe23a', fg: '#e0262c', ic: 'pizza' },
  { t: 'STARK', s: 'ZIRH KİRALIK · SAATLİK', bg: '#c8202f', fg: '#ffd23a', ic: 'arc' },
];

function neonCell(g, x0, y0, i, r) {
  g.fillStyle = '#ffffff'; g.fillRect(x0, y0, 256, 256);
  // curtain wall: 4 x 3 glass panes, ink mullions, one neon band
  const pane = ['#3a4f8f', '#2c3a6e', '#47308a', '#253060'][i % 4];
  for (let cx = 0; cx < 4; cx++) for (let cy = 0; cy < 3; cy++) {
    const gr = g.createLinearGradient(0, y0 + cy * 80, 0, y0 + cy * 80 + 70);
    gr.addColorStop(0, '#6f86c8'); gr.addColorStop(1, pane);
    g.fillStyle = gr; g.fillRect(x0 + 8 + cx * 61, y0 + 14 + cy * 80, 55, 66);
  }
  g.fillStyle = INK;
  for (let cx = 0; cx <= 4; cx++) g.fillRect(x0 + 4 + cx * 61, y0 + 10, 5, 244);
  for (let cy = 0; cy <= 3; cy++) g.fillRect(x0 + 4, y0 + 10 + cy * 80, 249, 5);
  const band = ['#ff2fa8', '#22e6ff', '#ffe23a', '#7b3cff', '#8cff3a', '#22e6ff', '#ff2fa8', '#ffe23a'][i];
  if (i % 2 === 0) { g.fillStyle = band; g.fillRect(x0, y0 + 248, 256, 8); }
  if (i === 3 || i === 6) {
    g.fillStyle = '#14162a'; g.fillRect(x0 + 6, y0 + 92, 244, 72);
  }
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.moveTo(x0, y0 + 60); g.lineTo(x0 + 80, y0); g.lineTo(x0 + 110, y0); g.lineTo(x0, y0 + 110); g.fill();
}

function adIcon(g, kind, cx, cy, s, fg) {
  g.lineWidth = s * 0.08; g.strokeStyle = INK; g.fillStyle = fg;
  if (kind === 'can') { g.fillRect(cx - s * 0.25, cy - s * 0.3, s * 0.5, s * 0.75); g.strokeRect(cx - s * 0.25, cy - s * 0.3, s * 0.5, s * 0.75); g.fillRect(cx - s * 0.1, cy - s * 0.48, s * 0.2, s * 0.18); g.strokeRect(cx - s * 0.1, cy - s * 0.48, s * 0.2, s * 0.18); }
  if (kind === 'atom') { for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(cx, cy, s * 0.48, s * 0.17, i * Math.PI / 3, 0, 7); g.strokeStyle = fg; g.stroke(); } g.beginPath(); g.arc(cx, cy, s * 0.1, 0, 7); g.fill(); }
  if (kind === 'pizza') { g.beginPath(); g.moveTo(cx - s * 0.4, cy - s * 0.35); g.lineTo(cx + s * 0.4, cy - s * 0.35); g.lineTo(cx, cy + s * 0.45); g.closePath(); g.fillStyle = '#ffc04a'; g.fill(); g.stroke(); g.fillStyle = '#e0262c'; for (const [dx, dy] of [[-0.15, -0.15], [0.12, -0.1], [0, 0.12]]) { g.beginPath(); g.arc(cx + dx * s, cy + dy * s, s * 0.07, 0, 7); g.fill(); } }
  if (kind === 'arc') { g.beginPath(); g.arc(cx, cy, s * 0.4, 0, 7); g.fillStyle = '#bff6ff'; g.fill(); g.stroke(); g.beginPath(); g.arc(cx, cy, s * 0.22, 0, 7); g.fillStyle = '#ffffff'; g.fill(); g.stroke(); }
}

export function drawAd(g, x0, y0, W, H, ad, r, glow = false) {
  if (glow) { // glow version: lettering, icon and frame bright, background at 35 % (always on)
    g.fillStyle = '#000'; g.fillRect(x0, y0, W, H);
    g.fillStyle = ad.bg; g.globalAlpha = 0.35; g.fillRect(x0, y0, W, H); g.globalAlpha = 1;
  } else {
    g.fillStyle = ad.bg; g.fillRect(x0, y0, W, H);
  }
  adIcon(g, ad.ic, x0 + H * 0.5, y0 + H * 0.5, H * 0.7, ad.fg);
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let size = H * 0.42; g.font = `${size}px ${FONT_H}`;
  const maxW = W - H * 1.05;
  if (g.measureText(ad.t).width > maxW) { size *= maxW / g.measureText(ad.t).width; g.font = `${size}px ${FONT_H}`; }
  g.lineWidth = size * 0.16; g.strokeStyle = INK; g.strokeText(ad.t, x0 + H * 0.95, y0 + H * 0.4);
  g.fillStyle = glow ? '#ffffff' : ad.fg; g.fillText(ad.t, x0 + H * 0.95, y0 + H * 0.4);
  let s2 = H * 0.13; g.font = `800 ${s2}px 'Baloo 2', sans-serif`;
  if (g.measureText(ad.s).width > maxW) { s2 *= maxW / g.measureText(ad.s).width; g.font = `800 ${s2}px 'Baloo 2', sans-serif`; }
  g.fillStyle = glow ? ad.fg : '#ffffff'; g.lineWidth = s2 * 0.25; g.strokeText(ad.s, x0 + H * 0.97, y0 + H * 0.74); g.fillText(ad.s, x0 + H * 0.97, y0 + H * 0.74);
  g.lineWidth = Math.max(4, W / 64); g.strokeStyle = glow ? ad.fg : INK; g.strokeRect(x0 + 3, y0 + 3, W - 6, H - 6);
  if (glow) markAlwaysOn(g, x0, y0, W, H);
}

export function drawNeonAtlas(g) {
  const r = rng(3303);
  for (let i = 0; i < 8; i++) neonCell(g, (i % 4) * 256, Math.floor(i / 4) * 256, i, r);
  NEON_ADS.forEach((ad, i) => drawAd(g, (i % 2) * 512, 512 + Math.floor(i / 2) * 256, 512, 256, ad, r));
}
export function drawNeonGlow(g) {
  const r = rng(3304);
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) { // panes glow cool white/violet, the neon band is always on
    const x0 = (i % 4) * 128, y0 = Math.floor(i / 4) * 128;
    for (let cx = 0; cx < 4; cx++) for (let cy = 0; cy < 3; cy++) {
      if (r() < 0.3) continue;
      g.fillStyle = r() < 0.5 ? '#cfe0ff' : '#b8a8ff';
      g.fillRect(x0 + 4 + cx * 30.5, y0 + 7 + cy * 40, 27, 33);
    }
    if (i % 2 === 0) { g.fillStyle = ['#ff2fa8', '#ffe23a', '#8cff3a', '#ff2fa8'][i / 2]; g.fillRect(x0, y0 + 124, 128, 4); markAlwaysOn(g, x0, y0 + 124, 128, 4); }
  }
  NEON_ADS.forEach((ad, i) => drawAd(g, (i % 2) * 256, 256 + Math.floor(i / 2) * 128, 256, 128, ad, r, true));
}

// --- Subway tunnel / station tiles: one 1024 x 512 atlas, 4 x 2 cells of 256 ---
// cells: 0 tunnel concrete, 1 tunnel concrete + cable trays, 2 tunnel + emergency niche,
// 3 tile wall, 4 tile wall + mosaic name tablet left half, 5 right half, 6 tile + "42" mosaic,
// 7 tile + METRO arrow. Glow atlas 512 x 256: only the niche lamp and the tablets' frame.
export function drawTunnelAtlas(g) {
  for (let i = 0; i < 8; i++) {
    const x0 = (i % 4) * 256, y0 = Math.floor(i / 4) * 256;
    if (i < 3) {
      g.fillStyle = '#ffffff'; g.fillRect(x0, y0, 256, 256);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x0, y0 + 124, 256, 6);  // form-work joint
      g.fillRect(x0 + 126, y0, 6, 256);
      if (i === 1) for (let k = 0; k < 3; k++) inkRect(g, x0, y0 + 40 + k * 14, 256, 6, '#6b6f78', 2);
      if (i === 2) { inkRect(g, x0 + 80, y0 + 140, 96, 116, '#2a2d36', 5); inkRect(g, x0 + 110, y0 + 150, 36, 16, '#ffd36b', 3); }
    } else {
      g.fillStyle = '#ffffff'; g.fillRect(x0, y0, 256, 256);
      g.fillStyle = '#d9d4c7';                                            // grout
      for (let y = 0; y < 256; y += 16) g.fillRect(x0, y0 + y, 256, 2);
      for (let y = 0; y < 256; y += 16) for (let x = (y / 16) % 2 ? 0 : 16; x < 256; x += 32) g.fillRect(x0 + x, y0 + y, 2, 16);
      g.fillStyle = '#2f80c4'; g.fillRect(x0, y0 + 196, 256, 14);         // blue band
      g.fillStyle = '#f2b632'; g.fillRect(x0, y0 + 210, 256, 6);
      if (i === 4 || i === 5) { // name tablet across two cells: "ÖRÜMCEK CAD."
        inkRect(g, x0 + (i === 4 ? 24 : -8), y0 + 60, i === 4 ? 240 : 240, 96, '#7a2a1e', 6);
        g.fillStyle = '#f3e6c8'; g.fillRect(x0 + (i === 4 ? 34 : 2), y0 + 70, 220, 76);
        g.font = `64px ${FONT_H}`; g.textBaseline = 'middle'; g.fillStyle = '#1c1016';
        g.textAlign = i === 4 ? 'right' : 'left';
        g.fillText(i === 4 ? 'ÖRÜMCEK' : ' CAD.', x0 + (i === 4 ? 256 : 0), y0 + 110);
      }
      if (i === 6) { g.beginPath(); g.arc(x0 + 128, y0 + 100, 62, 0, 7); g.fillStyle = '#2f80c4'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.font = `76px ${FONT_H}`; g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.fillText('42', x0 + 128, y0 + 104); }
      if (i === 7) { inkRect(g, x0 + 30, y0 + 60, 196, 80, '#12161f', 5); g.font = `54px ${FONT_H}`; g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.fillText('METRO ►', x0 + 128, y0 + 102); }
    }
  }
}
// ===================================================================== SKYLINE MASK + SKY SHADER
// 2048 x 512, channels: R = far layer, G = near layer, B = lit window dots, A = 255.
// The sky shader paints sky gradient, sun/moon, stars and tints the two layers per phase.
export function drawSkylineMask(g, W = 2048, H = 512) {
  const r = rng(99);
  g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  const layer = (col, minH, maxH, minW, maxW, winChance) => {
    let x = -20;
    while (x < W) {
      const w = minW + r() * (maxW - minW), h = minH + r() * (maxH - minH);
      g.fillStyle = col; g.fillRect(x, H - h, w, h);
      if (r() < 0.25) g.fillRect(x + w * 0.25, H - h - 30 - r() * 40, w * 0.5, 60);
      if (r() < 0.12) g.fillRect(x + w * 0.5 - 2, H - h - 70, 4, 70);
      g.fillStyle = '#0000ff';
      for (let wy = H - h + 8; wy < H - 20; wy += 10) for (let wx = x + 5; wx < x + w - 5; wx += 8) if (r() < winChance) g.fillRect(wx, wy, 4, 5);
      x += w + (r() < 0.3 ? 8 : 0);
    }
  };
  layer('#ff0000', 90, 300, 40, 90, 0.35);
  g.globalCompositeOperation = 'source-over';
  // near layer overwrites R (so the near buildings are pure G)
  const near = () => {
    let x = -20;
    while (x < W) {
      const w = 50 + r() * 60, h = 70 + r() * 150;
      g.fillStyle = '#00ff00'; g.fillRect(x, H - h, w, h);
      if (r() < 0.25) g.fillRect(x + w * 0.25, H - h - 30 - r() * 40, w * 0.5, 60);
      g.fillStyle = '#00ff00';
      for (let wy = H - h + 8; wy < H - 20; wy += 10) for (let wx = x + 5; wx < x + w - 5; wx += 8) if (r() < 0.45) { g.fillStyle = '#00ffff'; g.fillRect(wx, wy, 4, 5); }
      x += w + (r() < 0.3 ? 8 : 0);
    }
  };
  near();
  // the stepped art-deco spire straight ahead (centre), near layer
  const cx = W / 2;
  g.fillStyle = '#00ff00';
  for (const [w, h] of [[64, 300], [46, 360], [30, 400], [16, 425]]) g.fillRect(cx - w / 2, H - h, w, h);
  g.fillRect(cx - 2, H - 470, 4, 50);
  g.fillStyle = '#00ffff';
  for (let wy = H - 290; wy < H - 20; wy += 10) for (let wx = cx - 28; wx < cx + 28; wx += 8) if (r() < 0.5) g.fillRect(wx, wy, 4, 5);
  g.fillRect(cx - 3, H - 476, 6, 6); // spire beacon (lit at night)
}

// ShaderMaterial for the skyline plane (700 x 175 m, as today). curve.js prepends curveWorld.
export const SKY_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * curveWorld( modelMatrix * vec4( position, 1.0 ) );
}`;
export const SKY_FRAG = /* glsl */`
uniform sampler2D uMask;
uniform vec3 uTop, uMid, uHorizon;      // sky gradient (v 1.0 / 0.45 / 0.2)
uniform vec3 uFar, uNear, uWin;          // far layer, near layer, lit window colour
uniform float uWinOn;                    // 0..1 window dots
uniform vec3 uSunCol; uniform vec3 uSun; // uSun = (u, v, radius in v units); radius 0 = none
uniform float uStars;                    // 0..1
uniform float uDots;                     // 0..1 halftone dots in the low sky
uniform float uDark;                     // 0..1 tunnel blackout
varying vec2 vUv;
float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  vec4 m = texture2D(uMask, vUv);
  float t = smoothstep(0.2, 0.45, vUv.y);
  vec3 sky = mix(uHorizon, uMid, t);
  sky = mix(sky, uTop, smoothstep(0.45, 1.0, vUv.y));
  // comic halftone in the lower sky: dots of the mid colour over the horizon band
  vec2 q = vec2(vUv.x * 4.0, vUv.y) * vec2(700.0, 175.0) / 2.2;   // ~2.2 m pitch on the plane
  q = vec2(q.x + q.y, q.y - q.x) * 0.70710678;
  float tone = (1.0 - smoothstep(0.18, 0.5, vUv.y)) * 0.55 * uDots;
  float d = length(fract(q) - 0.5);
  sky = mix(sky, uMid, (1.0 - smoothstep(0.62 * sqrt(tone) - 0.06, 0.62 * sqrt(tone) + 0.06, d)) * step(0.01, tone));
  // sun / moon: flat disc, ink ring, 3 rings of halo
  vec2 sp = vec2((vUv.x - uSun.x) * 4.0, vUv.y - uSun.y);
  float sd = length(sp);
  if (uSun.z > 0.0) {
    sky = mix(sky, mix(sky, uSunCol, 0.35), step(sd, uSun.z * 2.2));
    sky = mix(sky, mix(sky, uSunCol, 0.6), step(sd, uSun.z * 1.5));
    sky = mix(sky, vec3(0.11, 0.06, 0.09), step(sd, uSun.z * 1.06));
    sky = mix(sky, uSunCol, step(sd, uSun.z));
  }
  // stars: sparse 4-point twinkles above v 0.35
  vec2 sc = floor(vUv * vec2(320.0, 80.0));
  float s = step(0.985, h21(sc)) * smoothstep(0.35, 0.6, vUv.y) * uStars;
  vec2 f = fract(vUv * vec2(320.0, 80.0)) - 0.5;
  s *= step(min(abs(f.x), abs(f.y)), 0.08) * step(max(abs(f.x), abs(f.y)), 0.42);
  sky = mix(sky, vec3(1.0, 0.97, 0.85), s);
  vec3 col = mix(sky, uFar, m.r);
  col = mix(col, uNear, m.g);
  col = mix(col, uWin, m.b * uWinOn * max(m.r, m.g));
  gl_FragColor = vec4(mix(col, vec3(0.02, 0.02, 0.05), uDark), 1.0);
  #include <colorspace_fragment>
}`;

// ===================================================================== NIGHT WINDOWS
// Facade materials (toonMaterial(0xffffff, { map, emissiveMap, emissive: 0xffffff, vertexColors }))
// get this hook. U = the ONE shared uniforms object of daycycle.js.
export function facadeHook(U) {
  return function (shader) {
    shader.uniforms.uWinOn = U.uWinOn;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uWinOn;
float htHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance *= emissiveColor.a < 0.75 ? 1.0 : step( htHash( floor( vEmissiveMapUv * 4.0 ) ), uWinOn );
#endif`);
  };
}

// Midtown/Dawn facade (stage 15). U: uWinOn (the shared one above), uSheen, uWeather (CONFIG.city.facade
// light), uSkyTop / uSkyHor (the skyline material's uTop / uHorizon: the glass follows the day cycle),
// uRoleA/B/C (roleRows). aBld = (type index, floors incl. ground floor (99 = no crown), integer hash
// seed, door bay or -9); flat varyings: an interpolated seed made lit windows sparkle per pixel.
// Mirrored chunks (det(modelMatrix) < 0) mirror the cell back, so shop names never read backwards.
const FRAG_HEAD = /* glsl */`
uniform float uWinOn, uSheen, uWeather;
uniform vec3 uSkyTop, uSkyHor;
uniform vec4 uRoleA[ 6 ], uRoleB[ 6 ], uRoleC[ 6 ];
flat varying vec4 vBld; varying float vH; flat varying float vMir;
float bHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }`;
// cell choice: ground floor = shop / door bay, top floor = crown, every n-th floor = band, else a hashed shaft cell
const FRAG_MAP = /* glsl */`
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
const FRAG_COLOR = /* glsl */`
#if defined( USE_COLOR )
  float bWall = smoothstep( 0.74, 0.94, bCls );
  float bSh = vH < 0.0 ? mix( 0.62, 0.9, clamp( ( vH + 11.0 ) / 11.0, 0.0, 1.0 ) ) : 0.9 + 0.1 * min( 1.0, vH / 20.0 );
  diffuseColor.rgb *= mix( vec3( bSh ), vColor, bWall );    // the vertex tint colours only the wall
  float bWb = ( 1.0 - smoothstep( -11.0, -4.5, vH ) ) * uWeather;   // street level: a little darker, warmer
  diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.8, 0.76, 0.74 ), bWb * ( 0.35 + 0.65 * bWall ) );
#endif`;
const FRAG_EMIS = /* glsl */`
#ifdef USE_EMISSIVEMAP
  vec4 bEm = textureGrad( emissiveMap, bUv, bGx, bGy );
  float bOn = bEm.a < 0.75 ? 1.0 : step( bHash( bI * 1.31 + bS + 7.7 ), uWinOn * uRoleC[ bT ].x );
  totalEmissiveRadiance *= bEm.rgb * bOn;
#endif`;
const FRAG_SHEEN = /* glsl */`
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

// ===================================================================== WATER (Bridge)
// 512 x 512, RepeatWrapping, repeat (6, 6) on a 600 x 600 m plane; offset.y scrolls with distance.
export function drawWater(g) {
  const r = rng(5505);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);    // tinted by material.color per phase
  g.fillStyle = 'rgba(0,30,80,0.10)';
  for (let y = 0; y < 512; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < 512; x += 16) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { // comic wave ticks: a white "~" with an ink underside
    const x = r() * 512, y = r() * 512, w = 26 + r() * 30;
    for (const [dy, col, lw] of [[3, '#1c3f6e', 5], [0, '#ffffff', 5]]) {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      g.moveTo(x - w / 2, y + dy); g.quadraticCurveTo(x - w / 4, y - 7 + dy, x, y + dy); g.quadraticCurveTo(x + w / 4, y + 7 + dy, x + w / 2, y + dy);
      g.stroke();
    }
  }
}

// ===================================================================== BUGLE BILLBOARD ATLAS
// 1024 x 1024 = 8 slots of 512 x 256 (slot i: x = (i % 2) * 512, y = floor(i / 2) * 256).
// Redrawn ONLY at load, after game over and after a name change (never during a run).
export function drawBuglePage(g, x0, y0, W, H, { kicker, headline, sub, photo = 'spidey' }) {
  g.fillStyle = '#f4f1e6'; g.fillRect(x0, y0, W, H);
  // newsprint dots
  g.fillStyle = 'rgba(28,16,22,0.06)';
  for (let y = 4; y < H; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < W; x += 6) g.fillRect(x0 + x, y0 + y, 2, 2);
  // masthead
  g.fillStyle = '#12161f'; g.fillRect(x0 + 10, y0 + 10, W - 20, 46);
  g.font = `40px ${FONT_H}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  g.fillText('DAILY BUGLE', x0 + 22, y0 + 35);
  g.font = `800 15px 'Baloo 2', sans-serif`; g.textAlign = 'right'; g.fillStyle = '#ffd23a';
  g.fillText(kicker, x0 + W - 20, y0 + 35);
  // photo box (right third): halftone comic panel
  const px = x0 + W - 150, py = y0 + 66, pw = 138, ph = H - 78;
  g.fillStyle = '#ffd23a'; g.fillRect(px, py, pw, ph);
  g.fillStyle = 'rgba(224,38,44,0.55)';
  for (let y = 0; y < ph; y += 9) for (let x = (y / 9) % 2 ? 4.5 : 0; x < pw; x += 9) { g.beginPath(); g.arc(px + x, py + y, 1 + 3 * (y / ph), 0, 7); g.fill(); }
  if (photo === 'spidey') { // mask head, comic
    const cx = px + pw / 2, cy = py + ph * 0.52, rr = Math.min(pw, ph) * 0.36;
    g.fillStyle = '#d8262c'; g.beginPath(); g.ellipse(cx, cy, rr, rr * 1.12, 0, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    g.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 1.12); g.stroke(); }
    g.fillStyle = '#ffffff'; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * rr * 0.42, cy - rr * 0.1, rr * 0.3, rr * 0.2, s * 0.55, 0, 7); g.fill(); g.stroke(); }
  } else { // 'venom' : black blob, white eyes, teeth
    const cx = px + pw / 2, cy = py + ph * 0.52, rr = Math.min(pw, ph) * 0.38;
    g.fillStyle = '#12161f'; g.beginPath(); g.ellipse(cx, cy, rr, rr * 1.1, 0, 0, 7); g.fill();
    g.fillStyle = '#ffffff';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * rr * 0.1, cy - rr * 0.2); g.quadraticCurveTo(cx + s * rr * 0.9, cy - rr * 0.8, cx + s * rr * 0.75, cy + rr * 0.05); g.closePath(); g.fill(); }
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(cx - rr * 0.55 + i * rr * 0.18, cy + rr * 0.35); g.lineTo(cx - rr * 0.46 + i * rr * 0.18, cy + rr * 0.6); g.lineTo(cx - rr * 0.37 + i * rr * 0.18, cy + rr * 0.35); g.fill(); }
  }
  g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(px, py, pw, ph);
  // headline, up to 2 lines, Bangers, shrink to fit
  const tw = W - 190, words = headline.split(' ');
  let size = 64, lines;
  for (;;) {
    g.font = `${size}px ${FONT_H}`;
    lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > tw && cur) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
    if (lines.length <= 2 && lines.every((l) => g.measureText(l).width <= tw)) break;
    size -= 2;
  }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#12161f';
  const top = y0 + 66 + size * 0.92;
  lines.forEach((l, i) => g.fillText(l, x0 + 18, top + i * size * 0.98));
  // sub line + column rules
  g.font = `800 17px 'Baloo 2', sans-serif`; g.fillStyle = '#c8202f';
  g.fillText(sub, x0 + 18, y0 + H - 22);
  g.fillStyle = 'rgba(18,22,31,0.25)';
  g.fillRect(x0 + 18, y0 + H - 46, tw, 3);
  g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(x0 + 4, y0 + 4, W - 8, H - 8);
}

export function drawTopFive(g, x0, y0, W, H, list, me) {
  g.fillStyle = '#12161f'; g.fillRect(x0, y0, W, H);
  g.font = `40px ${FONT_H}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = INK;
  g.fillStyle = '#ffd23a'; g.fillText('ŞEHRİN EN HIZLILARI', x0 + W / 2, y0 + 30);
  const rows = list.length ? list : [{ n: '???', s: 0 }];
  rows.slice(0, 5).forEach((e, i) => {
    const y = y0 + 68 + i * 36;
    const mine = e.n === me;
    g.fillStyle = mine ? '#d8262c' : (i % 2 ? '#1c2233' : '#232a3e');
    g.fillRect(x0 + 14, y - 16, W - 28, 32);
    g.font = `30px ${FONT_H}`; g.textAlign = 'left'; g.fillStyle = i === 0 ? '#ffd23a' : '#ffffff';
    g.fillText(`${i + 1}. ${e.n || '???'}`, x0 + 26, y + 1);
    g.textAlign = 'right'; g.fillText(e.s.toLocaleString('tr-TR'), x0 + W - 26, y + 1);
  });
  g.strokeStyle = '#ffd23a'; g.lineWidth = 6; g.strokeRect(x0 + 4, y0 + 4, W - 8, H - 8);
}

export function drawRecordBoard(g, x0, y0, W, H, name, best) {
  g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip();   // the sunburst stays inside the slot
  g.fillStyle = '#d8262c'; g.fillRect(x0, y0, W, H);
  g.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < H; y += 10) for (let x = (y / 10) % 2 ? 5 : 0; x < W; x += 10) { g.beginPath(); g.arc(x0 + x, y0 + y, 2.6, 0, 7); g.fill(); }
  // sunburst behind the number
  g.save(); g.translate(x0 + W / 2, y0 + H * 0.62); g.fillStyle = 'rgba(255,210,58,0.35)';
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, -30); g.lineTo(W, 30); g.fill(); }
  g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `40px ${FONT_H}`; g.lineWidth = 9; g.strokeStyle = INK; g.fillStyle = '#ffffff';
  g.strokeText('ARANIYOR: ' + name, x0 + W / 2, y0 + 44); g.fillText('ARANIYOR: ' + name, x0 + W / 2, y0 + 44);
  g.font = `96px ${FONT_H}`; g.lineWidth = 14; g.fillStyle = '#ffd23a';
  const t = best.toLocaleString('tr-TR');
  g.strokeText(t, x0 + W / 2, y0 + H * 0.62); g.fillText(t, x0 + W / 2, y0 + H * 0.62);
  g.font = `800 18px 'Baloo 2', sans-serif`; g.fillStyle = '#ffffff'; g.fillText('REKOR PUAN · ÖDÜL: YOK, ONUR VAR', x0 + W / 2, y0 + H - 24);
  g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(x0 + 4, y0 + 4, W - 8, H - 8);
  g.restore();
}

export function paintBugle(g, slots, name, best, list) {
  for (let i = 0; i < slots.length; i++) {
    const x = (i % 4) * 512, y = Math.floor(i / 4) * 256, slot = slots[i];
    if (slot.type === 'wanted') drawRecordBoard(g, x, y, 512, 256, name, best);
    else if (slot.type === 'top5') drawTopFive(g, x, y, 512, 256, list, name);
    else {
      const [kicker, headline, sub, photo] = slot.row;
      drawBuglePage(g, x, y, 512, 256, { kicker, headline, sub, photo });
    }
  }
}

export function drawDistrictSign(g, x0, y0, W, H, text, sub, c1, c2) { // gate / arch name boards
  g.fillStyle = '#14162a'; g.fillRect(x0, y0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `92px ${FONT_H}`;
  g.lineWidth = 22; g.strokeStyle = c1; g.globalAlpha = 0.35; g.strokeText(text, x0 + W / 2, y0 + H * 0.45);
  g.globalAlpha = 1; g.lineWidth = 8; g.strokeStyle = c1; g.strokeText(text, x0 + W / 2, y0 + H * 0.45);
  g.fillStyle = '#ffffff'; g.fillText(text, x0 + W / 2, y0 + H * 0.45);
  g.font = `800 22px 'Baloo 2', sans-serif`; g.fillStyle = c2; g.fillText(sub, x0 + W / 2, y0 + H * 0.82);
  g.strokeStyle = c2; g.lineWidth = 6; g.strokeRect(x0 + 6, y0 + 6, W - 12, H - 12);
}


export const NAMES = [['CHINATOWN', 'FENERLER YANDI', '#e8312f', '#f6c64a'], ['KÖPRÜ', 'DERİN NEFES AL', '#ff8a5c', '#ffd36b'],
  ['METRO', 'SONRAKİ DURAK: GECE', '#2f80c4', '#f2b632'], ['NEON MEYDAN', 'ŞEHİR UYUMAZ', '#ff2fa8', '#22e6ff'],
  ['MIDTOWN', 'GÜNAYDIN ŞEHİR', '#2f80ed', '#ffd23a'], ['ÖRÜMCEK CAD.', 'PERON 1', '#2f80c4', '#f3ecd9']];
export const SHOPS = ['EJDER DÖNER', "WOK'N ROLL", 'ÇAYCI WONG', 'KUNG FU KUAFÖR', 'PANDA BÜFE', 'ŞANGHAY MANTI', 'BAMBU TERZİ', 'NOODLE USTA'];
const nameRect = (i) => [(i % 2) * 512, Math.floor(i / 2) * 128, 512, 128];
const shopRect = (i) => [(i % 2) * 512, 384 + Math.floor(i / 2) * 64, 512, 64];
export function drawTabela(g) {
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  NAMES.forEach(([t, sub, c1, c2], i) => {
    const [x, y, W, H] = nameRect(i);
    g.fillStyle = '#14162a'; g.fillRect(x, y, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = `78px ${FONT_H}`;
    g.lineWidth = 18; g.strokeStyle = c1; g.globalAlpha = 0.35; g.strokeText(t, x + W / 2, y + 50);
    g.globalAlpha = 1; g.lineWidth = 7; g.strokeText(t, x + W / 2, y + 50);
    g.fillStyle = '#fff'; g.fillText(t, x + W / 2, y + 50);
    g.font = "800 20px 'Baloo 2', sans-serif"; g.fillStyle = c2; g.fillText(sub, x + W / 2, y + 106);
    g.strokeStyle = c2; g.lineWidth = 6; g.strokeRect(x + 5, y + 5, W - 10, H - 10);
  });
  const BG = ['#c8202f', '#1f6f6b', '#f6c64a', '#7a1620'], FG = ['#f6c64a', '#f3e2c0', '#7a1620', '#f6c64a'];
  const r = rng(3303);
  SHOPS.forEach((t, i) => {
    const [x, y, W, H] = shopRect(i);
    g.fillStyle = BG[i % 4]; g.fillRect(x, y, W, H);
    g.strokeStyle = FG[i % 4]; g.lineWidth = 4; g.strokeRect(x + 5, y + 5, W - 10, H - 10);
    g.save(); g.strokeStyle = FG[i % 4]; g.fillStyle = FG[i % 4]; glyph(g, x + 36, y + 32, 34, r); glyph(g, x + W - 36, y + 32, 34, r); g.restore();
    g.font = `46px ${FONT_H}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = FG[i % 4];
    g.fillText(t, x + W / 2, y + 35);
  });
}

export function drawShore(g) {
  const r = rng(606);
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 64);
  for (let x = 0; x < 1024;) {
    const w = 6 + r() * 18, h = 8 + r() * 26 + (r() < 0.08 ? 22 : 0);
    g.fillStyle = '#ff0000'; g.fillRect(x, 64 - h, w, h);
    if (r() < 0.1) g.fillRect(x + w / 2 - 1, 64 - h - 10, 2, 10);
    g.fillStyle = '#ffff00';
    for (let wy = 64 - h + 3; wy < 60; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (r() < 0.3) g.fillRect(wx, wy, 2, 2);
    x += w;
  }
}
const BRIDGE_SKY_FRAG = SKY_FRAG
  .replace('uniform float uDark;', 'uniform float uDark; uniform float uCity; uniform sampler2D uShoreTex;')
  .replace('vec3 col = mix(sky, uFar, m.r);', `vec4 sh = texture2D(uShoreTex, vec2(vUv.x * 3.0, (vUv.y - 0.195) / 0.11)) * step(0.195, vUv.y) * step(vUv.y, 0.305) * (1.0 - uCity);
  m.rgb *= uCity;
  vec3 col = mix(sky, uNear, sh.r);
  col = mix(col, uWin, sh.g * uWinOn);
  col = mix(col, uFar, m.r);`);

export { BRIDGE_SKY_FRAG };
// 10 x 10 brush paths; r = rectangle, q = outward quadratic stroke.
export const CHINESE_STROKES = [
  [[1,4,9,4], [5,1,1,9,'q'], [5,4,9,9,'q']],
  [[1.5,2,8.5,2], [5,0.5,5,4.5], [3,4.5,7,4.5], [2.5,6,7.5,9.5,'r']],
  [[2,3,8,7,'r'], [5,0.5,5,9.5]],
  [[5,1,5,8], [1.5,4,1.5,8], [8.5,4,8.5,8], [1.5,8,8.5,8]],
  [[2.5,1,7.5,9,'r'], [2.5,5,7.5,5]],
  [[2,1.5,8,1.5], [2.5,5,7.5,5], [1,8.5,9,8.5], [5,1.5,5,8.5]],
  [[2,3,3,4.5], [8,3,7,4.5], [5,1,1.5,9.5,'q'], [5,5,9,9.5,'q']],
  [[1,3.5,9,3.5], [5,0.5,5,9.5], [5,3.5,1,8.5], [5,3.5,9,8.5]],
];

export function drawChineseAtlas(g) {
  for (let row = 0; row < 2; row++) for (let cell = 0; cell < 8; cell++) {
    g.save(); g.translate(cell * 128, row * 128);
    g.fillStyle = row ? '#f6c445' : '#c8102e'; g.fillRect(0, 0, 128, 128);
    g.translate(128 * 0.1, 128 * 0.1); g.scale(128 * 0.08, 128 * 0.08);
    g.strokeStyle = row ? '#c8102e' : '#f6c445';
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = 1.1;
    for (const [x0, y0, x1, y1, kind] of CHINESE_STROKES[cell]) {
      g.beginPath(); g.moveTo(x0, y0);
      if (kind === 'r') { g.lineTo(x1, y0); g.lineTo(x1, y1); g.lineTo(x0, y1); g.closePath(); }
      else if (kind === 'q') {
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, len = Math.hypot(x1 - x0, y1 - y0);
        let nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        if (nx * (mx - 5) + ny * (my - 5) < 0) { nx = -nx; ny = -ny; }
        g.quadraticCurveTo(mx + 0.6 * nx, my + 0.6 * ny, x1, y1);
      } else g.lineTo(x1, y1);
      g.stroke();
    }
    g.restore();
  }
}

export function drawHorizontalBanner(g, glyphs, width) {
  const height = 0.9, sag = 0.25, full = height + sag;
  g.clearRect(0, 0, 1024, 128); g.save(); g.scale(1024 / width, 128 / full);
  const top = (x) => sag * (1 - Math.abs(2 * x / width - 1));
  g.beginPath(); g.moveTo(0, 0); g.lineTo(width / 2, sag); g.lineTo(width, 0); g.lineTo(width, height);
  for (let i = 4; i >= 0; i--) {
    const middle = (i + 0.5) * width / 5, edge = i * width / 5;
    g.lineTo(middle, top(middle) + height - 0.2); g.lineTo(edge, top(edge) + height);
  }
  g.closePath(); g.clip();
  g.fillStyle = '#c8102e'; g.fillRect(0, 0, width, full);
  g.strokeStyle = '#f6c445'; g.lineWidth = 0.12; g.stroke();   // the clip keeps 0,06 m of it, as designed
  const size = height * 0.7 / 0.8, advance = height * 0.7 * 1.5;
  for (let i = 0; i < 4; i++) {
    const x = width / 2 + (i - 1.5) * advance - size / 2;
    g.drawImage(glyphs, (i % 2) * 128, 0, 128, 128, x, sag + (height - size) / 2, size, size);
  }
  g.restore();
}

const verticalRng = rng(3303);
export const VERTICAL_CHARACTERS = Array.from({ length: 4 }, () => {
  const row = [];
  for (let i = 0; i < 3; i++) {
    let next = Math.floor(verticalRng() * 8);
    if (next === row[i - 1]) next = (next + 1) % 8;
    row.push(next);
  }
  return row;
});
export function drawVerticalBanner(g, glyphs, pattern) {
  g.fillStyle = '#c8102e'; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 3; i++) g.drawImage(glyphs, VERTICAL_CHARACTERS[pattern][i] * 128, 0, 128, 128, 0, 64 + i * 128, 128, 128);
}

export function drawBlimpGlyphs(g) {
  g.fillStyle = '#12161f'; g.fillRect(0, 0, 1024, 128);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = "104px 'Bangers'"; g.lineWidth = 10; g.strokeStyle = '#d8262c'; g.fillStyle = '#ffd23a';
  for (let c = 0; c <= 10; c++) {
    const text = c === 10 ? 'x' : String(c);
    g.strokeText(text, c * 64 + 32, 64); g.fillText(text, c * 64 + 32, 64);
  }
  g.font = "58px 'Bangers'"; g.fillStyle = '#ffffff'; g.fillText('ÇARPAN', 896, 64);
  g.fillStyle = '#ffd23a';
  for (let x = 0; x < 1024; x += 14) { g.fillRect(x, 0, 6, 6); g.fillRect(x, 122, 6, 6); }
}

export function drawDragonScales(g) {
  g.fillStyle = '#d62828'; g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) for (let col = -1; col < 9; col++) {
    const x = col * 32 + (row % 2) * 16, y = row * 16;
    g.beginPath(); g.arc(x, y, 16, 0, Math.PI); g.closePath();
    g.fillStyle = '#f6c445'; g.fill(); g.strokeStyle = '#7a1010'; g.lineWidth = 1; g.stroke();
    g.beginPath(); g.arc(x, y + 2, 12, 0, Math.PI); g.closePath(); g.fillStyle = '#f08c00'; g.fill();
  }
  g.fillStyle = '#d62828'; g.fillRect(0, 256 * 0.88, 256, 256 * 0.12);
  g.strokeStyle = '#ffd23f'; g.lineWidth = 2;
  for (let x = 0; x < 256; x += 4) { g.beginPath(); g.moveTo(x, 256 * 0.88); g.lineTo(x, 256); g.stroke(); }
}
