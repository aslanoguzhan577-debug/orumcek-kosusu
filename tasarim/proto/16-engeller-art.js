// tasarim/proto/16-engeller-art.js — stage 16 obstacle looks (prototype only, not game code).
// Same contract as src/obstacle-art.js: every kind is ONE geometry with vertex colours (+ one outline
// hull geometry), origin at the middle of the near face on the track, extending toward -Z. The kit
// swaps these into the game's existing InstancedMeshes, so draw calls and textures stay +0.
// Sizes that matter for play come from CONFIG.obstacles and are never exceeded where a collider is.
// Opts: style A (boyalı çelik) / B (şantiye: ahşap, pas, beton) / C (MTA: mine levha, mavi çelik);
//       sign A (yalnız renk) / B (renk + eylem oku) / C (ok + kenar bandı, en güçlü).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../../src/config.js';

const OUTLINE_T = 0.045;
const _c = new THREE.Color();

// Action colours never change with the style (readability): jump = red/white, slide = yellow/black,
// lane change = orange/black + green "go"; the style only changes frames, materials and details.
export const STYLES = {
  A: { name: 'Boyalı çelik', frame: 0x3a3d45, frame2: 0x2a2d34, bolt: 0x9aa1ad, base: 0x5b616c, foot: 0x3a3d45, plate: 0x2a2d34, lamp: 0xffd36b },
  B: { name: 'Şantiye', frame: 0x8a5a33, frame2: 0x5e3b20, bolt: 0xb36a3a, base: 0x9a968c, foot: 0x7d786e, plate: 0x6e3a22, lamp: 0xffb04a },
  C: { name: 'MTA', frame: 0x3c4d66, frame2: 0x26334a, bolt: 0xc8ced8, base: 0x6f7682, foot: 0x3c4d66, plate: 0x1f4fa8, lamp: 0xfff0b0 },
};
export const SIGNS = { A: 'Yalnız renk kodu', B: 'Renk + eylem oku', C: 'Ok + parlak kenar bandı' };
const RED = 0xe63946, WHT = 0xf4f4f4, YEL = 0xffc93c, BLK = 0x22242a, INK = 0x15171c, ORG = 0xff8a1f;

function colorize(geo, hex) {
  _c.setHex(hex);
  const n = geo.getAttribute('position').count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([_c.r, _c.g, _c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// Copy of the game's ShapeBuilder (src/obstacle-art.js keeps it private) + bolts and chevrons.
export class Shape {
  constructor() { this.parts = []; this.hulls = []; }
  _place(g, o, x, y, z) {
    if (o.rx) g.rotateX(o.rx);
    if (o.ry) g.rotateY(o.ry);
    if (o.rz) g.rotateZ(o.rz);
    return g.translate(x, y, z);
  }
  box(w, h, d, x, y, z, color, o = {}) {
    if (o.visible !== false) this.parts.push(colorize(this._place(new THREE.BoxGeometry(w, h, d), o, x, y, z).toNonIndexed(), color));
    if (o.hull !== false) {
      const t = OUTLINE_T * 2, g = this._place(new THREE.BoxGeometry(w + t, h + t, d + t), o, x, y, z);
      g.deleteAttribute('uv');
      this.hulls.push(g.toNonIndexed());
    }
    return this;
  }
  // hex bolt head facing +Z (a shape, never a dot pattern: only at real joints, at most a few per part)
  bolt(x, y, z, color, r = 0.035) {
    const g = new THREE.CylinderGeometry(r, r, 0.03, 6).rotateX(Math.PI / 2).translate(x, y, z);
    this.parts.push(colorize(g.toNonIndexed(), color));
    return this;
  }
  // chevron of two bars, pointing up (dir 1) or down (dir -1), on the near face
  chevron(x, y, z, size, color, dir = 1, o = {}) {
    for (const a of [-1, 1]) this.box(size * 0.62, size * 0.2, 0.05, x + a * size * 0.22, y, z, color, { rz: -a * dir * 0.7, hull: o.hull ?? false });
    return this;
  }
  build() {
    const geometry = mergeGeometries(this.parts), outline = this.hulls.length ? mergeGeometries(this.hulls) : null;
    for (const g of [...this.parts, ...this.hulls]) g.dispose();
    return { geometry, outline };
  }
}

// ---- JUMP: low barrier (sawhorse with a striped plank). Plank top stays at O.height.
function low(P, sign) {
  const O = CONFIG.obstacles.low, zc = -O.depth / 2, s = new Shape();
  const plankH = 0.38, py = O.height - plankH / 2;
  for (const side of [-1, 1]) {
    const x = side * 0.8;
    // A-frame legs (sawhorse) + foot; B style: sandbag on the foot
    for (const a of [-1, 1]) s.box(0.1, O.height - 0.1, 0.1, x + a * 0.12, (O.height - 0.1) / 2, zc, P.frame, { rz: a * 0.28 });
    s.box(0.5, 0.08, O.depth + 0.1, x, 0.04, zc, P.foot);
    if (P === STYLES.B) s.box(0.4, 0.14, 0.3, x, 0.15, zc, 0xb8a27a);
    s.bolt(x, py, 0.012, P.bolt); s.bolt(x, py - 0.12, 0.012, P.bolt);
  }
  // plank: one hull, red/white segments; dark top rail cap reads as a solid edge
  s.box(O.width, plankH, 0.22, 0, py, zc, WHT, { visible: false });
  const n = 5, sw = O.width / n;
  for (let i = 0; i < n; i++) s.box(sw, plankH, 0.22, -O.width / 2 + sw * (i + 0.5), py, zc, i % 2 ? WHT : RED, { hull: false });
  s.box(O.width + 0.04, 0.05, 0.24, 0, O.height - 0.025, zc, P.frame2, { hull: false });
  // small hanging plate under the plank: the story detail ("KAPALI")
  s.box(0.5, 0.2, 0.03, 0, py - plankH / 2 - 0.14, zc + 0.1, P.plate);
  s.box(0.36, 0.05, 0.035, 0, py - plankH / 2 - 0.14, zc + 0.11, WHT, { hull: false });
  if (sign !== 'A') s.chevron(0, py, 0.005, 0.34, WHT, 1);            // up arrow on the plank = jump
  if (sign === 'C') s.box(O.width, 0.04, 0.02, 0, py - plankH / 2 + 0.03, 0.002, 0xfff6c8, { hull: false });
  return s.build();
}

// ---- SLIDE: overhead sign board (yellow/black), red/white bottom edge at O.bottom.
function high(P, sign) {
  const O = CONFIG.obstacles.high, zc = -O.depth / 2, s = new Shape(), h = O.top - O.bottom;
  for (const side of [-1, 1]) {
    const x = side * (O.width / 2 + 0.05);
    s.box(0.14, O.top, 0.14, x, O.top / 2, zc, P.frame);
    s.box(0.45, 0.08, O.depth, x, 0.04, zc, P.foot);
    s.box(0.22, 0.12, 0.2, x, O.top + 0.06, zc, P.lamp);             // warning lamp on each post
    for (const y of [O.bottom + 0.2, O.top - 0.2]) s.bolt(x, y, 0.075, P.bolt);
  }
  s.box(O.width, h, 0.16, 0, O.bottom + h / 2, zc, WHT, { visible: false });
  const bands = 5, bh = (h - 0.16) / bands;
  for (let i = 0; i < bands; i++) s.box(O.width, bh, 0.16, 0, O.bottom + 0.16 + bh * (i + 0.5), zc, i % 2 ? BLK : YEL, { hull: false });
  const n = 6, sw = O.width / n;
  for (let i = 0; i < n; i++) s.box(sw, 0.16, 0.17, -O.width / 2 + sw * (i + 0.5), O.bottom + 0.08, zc, i % 2 ? WHT : RED, { hull: false });
  // frame lip on top: board reads as a crafted sign, not a flat box
  s.box(O.width + 0.06, 0.06, 0.2, 0, O.top - 0.03, zc, P.frame2, { hull: false });
  if (sign !== 'A') { s.box(0.7, 0.7, 0.03, 0, O.bottom + 0.16 + h * 0.45, 0.005, INK, { hull: false }); s.chevron(0, O.bottom + 0.16 + h * 0.42, 0.012, 0.44, WHT, -1); }
  if (sign === 'C') s.box(O.width, 0.04, 0.02, 0, O.bottom + 0.02, 0.012, 0xfff6c8, { hull: false });
  return s.build();
}

// ---- LANE CHANGE: the old box-car look, now one complete geometry per production vehicle kind.
function car(P, color) {
  const O = CONFIG.obstacles.car, s = new Shape(), cabinLen = O.length - O.hood - O.trunk;
  const glass = 0x27384f, cabinH = O.height - O.hoodHeight, cy = O.hoodHeight + cabinH / 2;
  const bodyBottom = 0.25;
  s.box(O.width, O.hoodHeight - bodyBottom, O.length, 0, (O.hoodHeight + bodyBottom) / 2, -O.length / 2, color);
  s.box(O.width - 0.16, cabinH, cabinLen, 0, cy, -(O.hood + cabinLen / 2), color);
  for (const sx of [-1, 1]) for (const f of [0.65, O.length - 0.65]) {
    s.box(0.26, 0.42, 0.62, sx * (O.width / 2 - 0.08), 0.21, -f, 0x1b1b1f, { hull: false });
    s.box(0.04, 0.2, 0.3, sx * (O.width / 2 + 0.06), 0.21, -f, P.bolt, { hull: false });   // hub
  }
  s.box(O.width - 0.3, cabinH - 0.1, 0.04, 0, cy, -O.hood + 0.01, glass, { hull: false });
  s.box(O.width - 0.3, cabinH - 0.1, 0.04, 0, cy, -(O.hood + cabinLen) - 0.01, glass, { hull: false });
  for (const sx of [-1, 1]) {
    s.box(0.04, cabinH - 0.12, cabinLen - 0.3, sx * ((O.width - 0.16) / 2 + 0.01), cy, -(O.hood + cabinLen / 2), glass, { hull: false });
    s.box(0.02, O.hoodHeight - 0.35, 0.03, sx * (O.width / 2 + 0.01), 0.52, -(O.hood + cabinLen / 2), INK, { hull: false }); // door seam
    s.box(0.12, 0.08, 0.1, sx * (O.width / 2 + 0.06), O.hoodHeight + 0.05, -O.hood - 0.05, INK, { hull: false });          // mirror
    s.box(0.32, 0.16, 0.05, sx * 0.52, 0.6, 0.02, 0xfff3b0, { hull: false });
    s.box(0.3, 0.14, 0.05, sx * 0.52, 0.6, -O.length - 0.02, 0xd8242c, { hull: false });
  }
  s.box(0.5, 0.12, 0.05, 0, 0.6, 0.02, 0x2a2c33, { hull: false });
  s.box(0.34, 0.1, 0.03, 0, 0.42, 0.07, 0xf2efe4, { hull: false });                                       // plate
  s.box(O.width + 0.04, 0.14, 0.12, 0, 0.3, 0.0, 0x9aa1ad, { hull: false });
  s.box(O.width + 0.04, 0.14, 0.12, 0, 0.3, -O.length, 0x9aa1ad, { hull: false });
  const built = s.build();
  built.geometry.deleteAttribute('uv');
  const shell = colorize(built.outline, INK), pos = shell.getAttribute('position');
  // Reversed ink faces retain the old back-face outline inside one FrontSide mesh.
  for (let i = 0; i < pos.count; i += 3) for (let axis = 0; axis < 3; axis++) {
    const a = (i + 1) * 3 + axis, b = (i + 2) * 3 + axis, value = pos.array[a];
    pos.array[a] = pos.array[b]; pos.array[b] = value;
  }
  shell.computeVertexNormals();
  const geometry = mergeGeometries([built.geometry, shell]);
  built.geometry.dispose(); shell.dispose();
  return { geometry, outline: null };
}

// ---- RAMP onto the wagons: steel deck, side kerbs, yellow/black nose (the wedge itself is the game's).
function rampDetail(s, P) {
  const O = CONFIG.obstacles, W = O.wagon.width - 0.1, H = O.wagon.height, L = O.rampLength;
  const angle = Math.atan2(H, L), slope = Math.hypot(H, L);
  for (const sx of [-1, 1]) s.box(0.16, 0.12, slope, sx * (W / 2 - 0.08), H / 2 + 0.06, -L / 2, P.frame, { hull: false, rx: angle });
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; s.box(W - 0.4, 0.05, 0.14, 0, H * t + 0.03, -L * t, P.frame2, { hull: false, rx: angle }); }
  for (let i = 0; i < 4; i++) s.box(W / 4, 0.12, 0.06, -W / 2 + W / 8 + i * W / 4, 0.06, 0.01, i % 2 ? BLK : YEL, { hull: false });
  for (const sx of [-1, 1]) s.box(0.06, H * 0.9, 0.06, sx * (W / 2 - 0.1), H * 0.45, -L + 0.1, P.frame, { hull: false }); // back props
}
function ramp(P) {
  const O = CONFIG.obstacles, W = O.wagon.width - 0.1, H = O.wagon.height, L = O.rampLength, s = new Shape();
  s.parts.push(colorize(wedge(W, H, L), P === STYLES.B ? 0x6b5a48 : 0x4a505c));
  const hull = wedge(W, H, L, OUTLINE_T); hull.deleteAttribute('uv'); s.hulls.push(hull);
  rampDetail(s, P);
  return s.build();
}
function wedge(w, h, len, grow = 0) {
  const x = w / 2 + grow, z0 = grow, z1 = -len - grow, y0 = -grow, y1 = h + grow;
  const n0 = [-x, y0, z0], n1 = [x, y0, z0], f0 = [-x, y0, z1], f1 = [x, y0, z1], t0 = [-x, y1, z1], t1 = [x, y1, z1];
  const tris = [n0, n1, t1, n0, t1, t0, f0, t0, t1, f0, t1, f1, n0, f0, f1, n0, f1, n1, n0, t0, f0, n1, f1, t1];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(tris.length * 2), 2));
  geo.computeVertexNormals();
  return geo;
}

// ---- JUMP (row): rail gap ends — striped poles, warning diamond, concrete kerb at the lip, a lamp.
function gapEnds(P, sign) {
  const s = new Shape();
  for (const sx of [-1, 1]) {
    s.box(0.16, 3.4, 0.16, sx * 3.45, 1.7, 0.3, WHT, { visible: false });
    for (let i = 0; i < 6; i++) s.box(0.16, 0.567, 0.16, sx * 3.45, 0.283 + i * 0.567, 0.3, i % 2 ? WHT : RED, { hull: false });
    s.box(0.5, 0.18, 0.5, sx * 3.45, 0.09, 0.3, P.base);                                   // footing block
    s.box(1.0, 1.0, 0.04, sx * 3.45, 2.9, 0.4, BLK, { rz: Math.PI / 4 });
    s.box(0.9, 0.9, 0.06, sx * 3.45, 2.9, 0.41, YEL, { rz: Math.PI / 4, hull: false });
    s.box(0.12, 0.42, 0.07, sx * 3.45, 2.84, 0.42, BLK, { hull: false });
    for (const a of [-1, 1]) s.box(0.12, 0.3, 0.07, sx * 3.45 + a * 0.09, 3.04, 0.42, BLK, { rz: a * 0.7, hull: false });
    s.box(0.2, 0.14, 0.2, sx * 3.45, 3.47, 0.3, P.lamp, { hull: false });
  }
  for (const x of [-2.2, 0, 2.2]) {
    s.box(2.0, 0.12, 0.3, x, 0.06, 0.15, P.base, { hull: false });                          // broken kerb
    for (const r of [-0.72, 0.72]) {
      s.box(0.1, 0.1, 0.5, x + r, 0.12, 0.2, 0xc8ced8, { rx: -0.4, hull: false });
      s.box(0.1, 0.1, 0.5, x + r, 0.36, 0.02, 0xc8ced8, { rx: -0.9, hull: false });
      s.box(0.1, 0.1, 0.5, x + r, 0.68, -0.05, 0xff7a1a, { rx: -1.4, hull: false });
    }
    // ground chevrons before the lip: white in sign B/C (the jump colour family), a third one in C
    for (const z of sign === 'C' ? [2.0, 4.0, 6.0] : [2.0, 4.0]) for (const a of [-1, 1]) s.box(0.9, 0.022, 0.22, x + a * 0.36, 0.075, z, sign === 'A' ? YEL : WHT, { ry: -a * 0.6, hull: false });
  }
  return s.build();
}

// ---- SLIDE (row): signal gate frame — riveted portal, hooded lights, concrete feet, MTA-style placard.
function gateFrame(P, sign) {
  const s = new Shape();
  for (const sx of [-1, 1]) {
    s.box(0.3, 3.9, 0.3, sx * 3.78, 1.95, -0.175, P.frame);
    s.box(0.7, 0.3, 0.7, sx * 3.78, 0.15, -0.175, P.base);
    for (const y of [0.6, 1.6, 2.6]) s.bolt(sx * 3.78, y, -0.01, P.bolt, 0.045);
  }
  s.box(7.9, 0.5, 0.4, 0, 3.65, -0.175, P.frame);
  s.box(7.9, 0.1, 0.42, 0, 3.42, -0.175, YEL, { hull: false });
  for (const x of [-3.2, 3.2]) s.box(0.5, 0.5, 0.06, x, 3.65, 0.03, P.frame2, { hull: false, rz: Math.PI / 4 }); // gussets
  for (const x of [-2.2, 0, 2.2]) {
    s.box(0.7, 0.9, 0.25, x, 4.35, -0.05, INK);
    s.box(0.34, 0.34, 0.06, x, 4.55, 0.1, 0xff2d2d, { hull: false });
    s.box(0.34, 0.34, 0.06, x, 4.15, 0.1, 0x1d5c33, { hull: false });
    s.box(0.1, 0.1, 0.07, x + 0.08, 4.63, 0.1, 0xffffff, { hull: false });
    for (const y of [4.76, 4.36]) s.box(0.42, 0.05, 0.2, x, y, 0.16, INK, { hull: false });   // visors
  }
  s.box(1.6, 0.36, 0.04, 0, 3.65, 0.03, P.plate, { hull: false });                              // placard
  s.box(1.3, 0.08, 0.045, 0, 3.65, 0.035, WHT, { hull: false });
  if (sign === 'C') s.box(7.9, 0.05, 0.02, 0, 3.38, 0.05, 0xfff6c8, { hull: false });
  return s.build();
}
function gateShutter(P, sign) {
  const s = new Shape();
  s.box(7.2, 0.26, 0.2, 0, 1.08, -0.175, WHT, { visible: false });
  for (let i = 0; i < 12; i++) s.box(0.6, 0.26, 0.2, -3.3 + i * 0.6, 1.08, -0.175, i % 2 ? WHT : RED, { hull: false });
  for (let i = 0; i < 15; i++) s.box(0.07, 2.1, 0.07, -3.36 + i * 0.48, 2.25, -0.175, 0x55595f, { hull: false });
  for (const y of [1.9, 2.6, 3.28]) s.box(7.2, 0.06, 0.06, 0, y, -0.175, 0x55595f, { hull: false });
  for (const sx of [-1, 1]) s.box(0.12, 2.3, 0.1, sx * 3.6, 2.2, -0.175, P.frame2, { hull: false });  // side tube
  for (const x of [-2.2, 0, 2.2]) {
    s.box(0.3, 0.3, 0.08, x, 1.08, -0.03, 0xff2d2d, { hull: false });
    s.box(0.1, 0.1, 0.09, x + 0.07, 1.15, -0.03, 0xffffff, { hull: false });
    if (sign === 'A') for (const a of [-1, 1]) s.box(0.5, 0.12, 0.05, x + a * 0.2, 1.65, -0.13, YEL, { rz: a * 0.6, hull: false });
    else s.chevron(x, 1.62, -0.12, 0.5, YEL, -1);                                                  // down = slide
  }
  return s.build();
}

// ---- LANE CHANGE (row): swinging girder — bolted gusset plates at the truss joints, hook block, rust in B.
function girderBeam(P, sign) {
  const s = new Shape(), Y = P === STYLES.B ? 0xd98a1a : 0xf5b417, Y2 = P === STYLES.B ? 0x9c4a2a : 0xd9960a;
  for (const z of [-0.07, -0.43]) {
    for (const y of [0.37, 2.03]) s.box(4.4, 0.14, 0.14, 0, y, z, Y);
    for (const x of [-2.13, -1.065, 0, 1.065, 2.13]) s.box(0.1, 1.52, 0.1, x, 1.2, z, Y, { hull: false });
    for (let b = 0; b < 4; b++) s.box(0.08, 1.86, 0.08, -1.5975 + b * 1.065, 1.2, z, Y2, { rz: (b % 2 ? 1 : -1) * 0.611, hull: false });
  }
  for (const x of [-1.065, 1.065]) for (const y of [0.37, 2.03]) {
    s.box(0.26, 0.26, 0.03, x, y, 0.0, Y2, { hull: false });                                       // gusset
    s.bolt(x - 0.07, y, 0.02, P.bolt, 0.03); s.bolt(x + 0.07, y, 0.02, P.bolt, 0.03);
  }
  for (const x of [-2.13, 0, 2.13]) s.box(0.08, 0.08, 0.36, x, 2.03, -0.25, Y2, { hull: false });
  for (const sx of [-1, 1]) {
    s.box(0.12, 1.8, 0.5, sx * 2.2, 1.2, -0.25, YEL, { visible: false });
    for (let i = 0; i < 5; i++) s.box(0.12, 0.36, 0.5, sx * 2.2, 0.48 + i * 0.36, -0.25, i % 2 ? BLK : (sign === 'A' ? YEL : ORG), { hull: false });
    s.box(0.2, 0.16, 0.2, sx * 2.2, 2.2, -0.25, 0xffa51f, { hull: false });
    s.box(0.05, 1.85, 0.05, sx * 0.7, 2.7, -0.25, 0x2a2d34, { rz: sx * 0.862, hull: false });
  }
  s.box(0.14, 0.3, 0.14, 0, 3.2, -0.25, RED, { hull: false });
  s.box(0.5, 0.45, 0.4, 0, 3.5, -0.25, Y);
  s.box(0.3, 0.12, 0.42, 0, 3.78, -0.25, P.frame2, { hull: false });                               // hook block
  s.box(0.07, 12.3, 0.07, 0, 9.86, -0.25, 0x2a2d34, { hull: false });
  return s.build();
}

// Every kind the kit swaps, by the game's kind name. Kinds not listed (gapHole, gapPatch, girderJib,
// girderPad, girderGo, wagon, coin) keep the game's geometry: flat, far or the trains' stage.
export function buildAll(opts) {
  const P = STYLES[opts.style] || STYLES.A, sg = opts.sign || 'A';
  return {
    low: low(P, sg), high: high(P, sg),
    taxi: car(P, 0xffc933), coupe: car(P, 0x3b7de0), pickupTruck: car(P, 0xe0453a), ramp: ramp(P),
    gapEnds: gapEnds(P, sg), gateFrame: gateFrame(P, sg), gateShutter: gateShutter(P, sg), girderBeam: girderBeam(P, sg),
  };
}
