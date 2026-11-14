// pickup-art.js — art for the power-up pickups. No game logic.
//
//   import { createWebPickup, createIronPickup, createSensePickup, createMagnetPickup,
//            createBuglePickup, createSpringPickup, createSwingPickup, createDecoyPickup,
//            createWallPickup, createTracerPickup } from './pickup-art.js';
//   const p = createWebPickup();   // { root, update(dt) }
//   scene.add(p.root); p.root.position.set(x, y, z);  // y = surface the item hovers over
//   every frame: p.update(dt);
//
// Sense = Funko head + yellow spider-sense squiggles, Magnet = red horseshoe magnet with silver
// tips and a spider badge, Bugle = folded Daily Bugle front page, Spring = web-strand coil with
// red soles, Swing = web strand over a steel beam with a gold spider swinging under it, Decoy =
// a web cocoon doll with a mask face, Wall = a brick slab a gold spider climbs, Tracer = the
// little red-gold spider-drone over a glowing web strip; same interface.
// drawPowerIcon(canvas, 'sense' | 'magnet' | 'bugle' | 'spring' | 'swing' | 'decoy' | 'wall' |
// 'tracer' | 'ironSpider' | 'heroSpecial' | 'web') paints the matching 2D HUD / market icon; the
// market-only Flaş Fotoğraf has no pickup, its icon is the press camera.
// All are about 1 m tall including the float: the lowest point hovers ~0.1 m above the
// origin (bottom centre), the highest reaches ~1.0 m. They spin and bob by themselves;
// every instance starts at a random phase, so pooled copies do not move in sync.
// Draw calls per instance: 4 (body, outline, symbol decal, glow sprite; the glow is a soft
// normal-blended halo because additive glow disappears against the bright sky and track).
// Geometries, materials and textures are shared by all instances; update() allocates nothing.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  toonMaterial, addOutline, roundCube, smoothNormals, facePatch,
  canvasTexture as canvasTextureWH,
} from './models/toon.js';
import { paintLenses } from './models/spiderman.js';

const INK = 0x111111;
const OUTLINE = 0.032;

// ---------- canvas textures ----------
function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function strokeInked(g, fill, inkWidth, fillWidth, path) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#111111';
  g.lineWidth = inkWidth;
  path();
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = fillWidth;
  path();
  g.stroke();
}

// white web: 8 spokes + 3 sagging rings, ink outline
function drawWeb(g, S) {
  const c = S / 2, R = S * 0.42;
  const spokes = 8;
  const path = () => {
    g.beginPath();
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + Math.PI / 8;
      g.moveTo(c, c);
      g.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R);
    }
    for (const k of [0.34, 0.62, 0.95]) {
      for (let i = 0; i < spokes; i++) {
        const a0 = (i / spokes) * Math.PI * 2 + Math.PI / 8;
        const a1 = ((i + 1) / spokes) * Math.PI * 2 + Math.PI / 8;
        const x0 = c + Math.cos(a0) * R * k, y0 = c + Math.sin(a0) * R * k;
        const x1 = c + Math.cos(a1) * R * k, y1 = c + Math.sin(a1) * R * k;
        const am = (a0 + a1) / 2;
        const sag = k * 0.86;
        g.moveTo(x0, y0);
        g.quadraticCurveTo(c + Math.cos(am) * R * sag, c + Math.sin(am) * R * sag, x1, y1);
      }
    }
  };
  strokeInked(g, '#ffffff', S * 0.075, S * 0.032, path);
}

// gold spider with ink outline
function drawSpider(g, S, fill = '#ffc83a') {
  const c = S / 2;
  const legs = () => {
    g.beginPath();
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const ang = (-0.55 + i * 0.36) ; // fan from upper to lower
        const y0 = c + (i - 1.5) * S * 0.045;
        const kx = c + sx * S * (0.2 + 0.05 * Math.cos(ang * 2));
        const ky = c + (i - 1.5) * S * 0.16 - S * 0.07;
        const ex = c + sx * S * 0.4;
        const ey = c + (i - 1.5) * S * 0.2 + S * 0.05;
        g.moveTo(c + sx * S * 0.05, y0);
        g.lineTo(kx, ky);
        g.lineTo(ex, ey);
      }
    }
  };
  strokeInked(g, fill, S * 0.09, S * 0.045, legs);
  g.lineWidth = S * 0.025;
  g.strokeStyle = '#111111';
  g.fillStyle = fill;
  g.beginPath(); g.ellipse(c, c - S * 0.12, S * 0.07, S * 0.07, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(c, c + S * 0.08, S * 0.1, S * 0.17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
}

function drawGlow(g, S) {
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
}

// ---------- shared resources (built on first use) ----------
let shared = null;

function addColors(geo, colorOfVertex) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.setHex(colorOfVertex(i, geo));
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function buildWebBody() {
  const N = 0x1d3a8a, B = 0x2f8cff, W = 0xffffff;
  // [radius, y, colour]; doubled points make hard colour edges
  const prof = [
    [0.00, 0.00, N], [0.22, 0.00, N], [0.28, 0.02, N], [0.305, 0.07, N], [0.31, 0.14, N],
    [0.31, 0.14, B], [0.31, 0.19, B],
    [0.31, 0.19, W], [0.31, 0.23, W], [0.31, 0.23, B],
    [0.31, 0.62, B],
    [0.31, 0.62, W], [0.31, 0.66, W], [0.31, 0.66, B],
    [0.31, 0.70, B], [0.31, 0.70, N], [0.305, 0.74, N], [0.28, 0.79, N], [0.22, 0.81, N],
    [0.16, 0.81, W], [0.10, 0.83, W], [0.10, 0.90, W], [0.085, 0.94, W], [0.0, 0.95, W],
  ];
  const pts = prof.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 24);
  const per = prof.length;
  return addColors(geo, (i) => prof[i % per][2]);
}

function buildIronBody() {
  const R = 0.36, CY = 0.5;
  const orb = new THREE.SphereGeometry(R, 24, 16).translate(0, CY, 0);
  addColors(orb, () => 0xd8232a);
  const ring = new THREE.TorusGeometry(0.46, 0.045, 8, 32).translate(0, CY, 0);
  addColors(ring, () => 0xffc83a);
  const ring2 = new THREE.TorusGeometry(0.4, 0.035, 8, 28).rotateY(Math.PI / 2).translate(0, CY, 0);
  addColors(ring2, () => 0xffa21f);
  const cap = new THREE.CylinderGeometry(0.1, 0.12, 0.08, 10).translate(0, CY + R + 0.02, 0);
  addColors(cap, () => 0xffc83a);
  const geo = mergeGeometries([orb, ring, ring2, cap]);
  for (const g of [orb, ring, ring2, cap]) g.dispose();
  return geo;
}

function buildShared() {
  const web = {};
  web.geo = buildWebBody();
  web.mat = toonMaterial(0xffffff, { vertexColors: true, emissive: 0x0b2a66 });
  // decal: two curved patches (front and back) hugging the canister
  const W = 0.31 + 0.006;
  const arc = 1.25;
  const a = new THREE.CylinderGeometry(W, W, 0.5, 14, 1, true, -arc / 2, arc).translate(0, 0.43, 0);
  const b = new THREE.CylinderGeometry(W, W, 0.5, 14, 1, true, Math.PI - arc / 2, arc).translate(0, 0.43, 0);
  web.decalGeo = mergeGeometries([a, b]);
  a.dispose(); b.dispose();
  web.decalMat = new THREE.MeshBasicMaterial({
    map: canvasTexture(256, drawWeb), transparent: true, depthWrite: false, toneMapped: false,
  });
  web.glowMat = new THREE.SpriteMaterial({
    map: canvasTexture(128, drawGlow), color: 0xa8e4ff, transparent: true, opacity: 0.85, depthWrite: false,
  });

  const iron = {};
  iron.geo = buildIronBody();
  iron.mat = toonMaterial(0xffffff, { vertexColors: true, emissive: 0x4a0c0c });
  // decal: front and back caps of a slightly larger sphere
  const R = 0.36 + 0.007;
  const L = 1.5;
  const f = new THREE.SphereGeometry(R, 16, 12, Math.PI / 2 - L / 2, L, Math.PI / 2 - L / 2, L).translate(0, 0.5, 0);
  const k = new THREE.SphereGeometry(R, 16, 12, (3 * Math.PI) / 2 - L / 2, L, Math.PI / 2 - L / 2, L).translate(0, 0.5, 0);
  iron.decalGeo = mergeGeometries([f, k]);
  f.dispose(); k.dispose();
  iron.decalMat = new THREE.MeshBasicMaterial({
    map: canvasTexture(256, drawSpider), transparent: true, depthWrite: false, toneMapped: false,
  });
  iron.glowMat = new THREE.SpriteMaterial({
    map: web.glowMat.map, color: 0xffa83a, transparent: true, opacity: 0.8, depthWrite: false,
  });
  return { web, iron };
}

// ---------- instance builder ----------
function makePickup(kind, glowBase, glowY) {
  if (!shared) shared = buildShared();
  const s = shared[kind];

  const root = new THREE.Group();
  root.name = kind === 'web' ? 'web-pickup' : 'iron-pickup';

  const spin = new THREE.Group(); // spins around Y and bobs
  const body = new THREE.Mesh(s.geo, s.mat);
  addOutline(body, OUTLINE, INK);
  const decal = new THREE.Mesh(s.decalGeo, s.decalMat);
  decal.renderOrder = 1;
  spin.add(body, decal);
  root.add(spin);

  const glow = new THREE.Sprite(s.glowMat);
  glow.scale.set(glowBase, glowBase, 1);
  glow.position.y = glowY;
  glow.renderOrder = 2;
  root.add(glow);

  const baseY = 0.1;                    // hover height of the lowest point
  let t = Math.random() * 20;
  const spinSpeed = kind === 'web' ? 1.5 : 2.0;

  const update = (dt) => {
    t += dt;
    spin.rotation.y += dt * spinSpeed;
    const bob = Math.sin(t * 2.6) * 0.055;
    spin.position.y = baseY + bob;
    glow.position.y = glowY + baseY + bob;
    const pulse = glowBase * (1 + 0.1 * Math.sin(t * 4.2));
    glow.scale.set(pulse, pulse, 1);
  };
  update(0);
  return { root, update };
}

export function createWebPickup() {
  return makePickup('web', 2.0, 0.47);
}

export function createIronPickup() {
  return makePickup('iron', 2.0, 0.5);
}

// ================= Spider-sense and Magnet =================
// 2D drawing helpers (also used for the HUD icons), then the 3D builders.

const HR = 0.23; // head half-size as a fraction of the logo square

function roundedSquare(g, x, y, w, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + w, r);
  g.arcTo(x + w, y + w, x, y + w, r);
  g.arcTo(x, y + w, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// face lenses: E maps face units (X = 1 at the side of the head, Y = 1 at the top) to pixels
function drawFaceLenses(g, cx, cy, unit, frameW) {
  const E = (X, Y) => [cx + X * unit, cy - (Y - 0.09) * unit];
  paintLenses(g, E, unit, { frameW });
}

// halftone dots (a hint) + 7 yellow zigzag squiggles around a head of half-size HR*S
const BOLTS = [ // [angle (deg, up = +), length, first zig side]
  [90, 0.165, 1], [58, 0.18, -1], [122, 0.18, 1], [28, 0.185, 1],
  [152, 0.185, -1], [-2, 0.155, -1], [182, 0.155, 1],
];
function drawSenseBolts(g, S, dots) {
  const c = S / 2;
  if (dots) {
    const step = S * 0.05, rin = HR * S * 1.08, rout = S * 0.485;
    g.fillStyle = 'rgba(255, 205, 20, 0.9)';
    for (let iy = -12; iy <= 12; iy++) {
      for (let ix = -12; ix <= 12; ix++) {
        const x = (ix + (iy & 1) * 0.5) * step, y = iy * step * 0.87;
        const rr = Math.hypot(x, y);
        if (rr < rin || rr > rout || -y < -0.35 * rr) continue; // none far below the head
        const k = 1 - (rr - rin) / (rout - rin);
        g.beginPath();
        g.arc(c + x, c + y, step * 0.36 * k, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const path = () => {
    g.beginPath();
    for (const [deg, len, side] of BOLTS) {
      const a = (deg * Math.PI) / 180;
      const ux = Math.cos(a), uy = -Math.sin(a), px = -uy, py = ux;
      const ext = Math.pow(Math.pow(Math.abs(ux), 3) + Math.pow(Math.abs(uy), 3), -1 / 3);
      const r0 = (HR * ext + 0.03) * S, L = len * S, amp = 0.036 * S * side;
      const off = [0, 1, -1, 1, 0];
      for (let i = 0; i < 5; i++) {
        const d = r0 + (L * i) / 4;
        const x = c + ux * d + px * amp * off[i], y = c + uy * d + py * amp * off[i];
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
    }
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#111111'; g.lineWidth = S * 0.088; path(); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = S * 0.058; path(); g.stroke();
  g.strokeStyle = '#ffd400'; g.lineWidth = S * 0.032; path(); g.stroke();
}

// the Funko head, front view, as a flat HUD picture
function drawSenseHead2D(g, S) {
  const c = S / 2, h = HR * S;
  roundedSquare(g, c - h, c - h, h * 2, h * 0.5);
  g.fillStyle = '#d0192b';
  g.fill();
  g.lineWidth = S * 0.04;
  g.strokeStyle = '#111111';
  g.lineJoin = 'round';
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; // vinyl shine
  g.lineWidth = S * 0.025;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(c - h * 0.82, c - h * 0.35);
  g.quadraticCurveTo(c - h * 0.82, c - h * 0.82, c - h * 0.35, c - h * 0.82);
  g.stroke();
  drawFaceLenses(g, c, c, h * 0.9, 0.09);
}

function drawMagnet2D(g, S) {
  const cx = S / 2, R = S * 0.18, cy = S * 0.6, tipTop = S * 0.32, tipBot = S * 0.46, tw = S * 0.2;
  const body = () => {
    g.beginPath();
    g.moveTo(cx - R, tipBot - S * 0.02);
    g.lineTo(cx - R, cy);
    g.arc(cx, cy, R, Math.PI, 0, true);
    g.lineTo(cx + R, tipBot - S * 0.02);
  };
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  g.strokeStyle = '#111111'; g.lineWidth = tw + S * 0.07; body(); g.stroke();
  g.strokeStyle = '#d8232a'; g.lineWidth = tw; body(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = S * 0.03; // shine on the outer side
  g.beginPath();
  g.arc(cx, cy, R + tw * 0.28, Math.PI * 0.95, Math.PI * 0.62, true);
  g.stroke();
  for (const sx of [-1, 1]) { // silver tips
    const x = cx + sx * R;
    g.fillStyle = '#111111';
    g.fillRect(x - tw / 2 - S * 0.035, tipTop - S * 0.035, tw + S * 0.07, tipBot - tipTop + S * 0.035);
    g.fillStyle = '#dfe4ea';
    g.fillRect(x - tw / 2, tipTop, tw, tipBot - tipTop);
    g.fillStyle = '#8b93a3';
    g.fillRect(x - tw / 2, tipBot - S * 0.045, tw, S * 0.045);
    g.fillStyle = '#ffffff';
    g.fillRect(x - tw / 2 + S * 0.025, tipTop + S * 0.012, S * 0.035, tipBot - tipTop - S * 0.07);
  }
  // attraction arcs over the tips
  g.lineCap = 'round';
  g.setLineDash([S * 0.05, S * 0.04]);
  for (const [rx, ry] of [[R, S * 0.2], [R + S * 0.115, S * 0.28]]) {
    g.strokeStyle = '#111111'; g.lineWidth = S * 0.07;
    g.beginPath(); g.ellipse(cx, tipTop - S * 0.02, rx, ry, 0, Math.PI, 0); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = S * 0.04;
    g.beginPath(); g.ellipse(cx, tipTop - S * 0.02, rx, ry, 0, Math.PI, 0); g.stroke();
  }
  g.setLineDash([]);
  // spider badge on the bend
  const bs = S * 0.2, bx = cx, by = cy + R;
  g.fillStyle = '#1d3a8a'; g.strokeStyle = '#111111'; g.lineWidth = S * 0.025;
  g.beginPath(); g.arc(bx, by, bs * 0.5, 0, Math.PI * 2); g.fill(); g.stroke();
  g.save(); g.translate(bx - bs / 2, by - bs / 2); drawSpider(g, bs); g.restore();
}

// HUD icon: draws into an existing canvas (any square size)
function drawIronSpider2D(g, S) {
  const c = S / 2;
  const r = S * 0.44;
  g.fillStyle = '#111111';
  g.beginPath(); g.arc(c, c, r + S * 0.03, 0, Math.PI * 2); g.fill();
  const grad = g.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r);
  grad.addColorStop(0, '#e0262c');
  grad.addColorStop(0.7, '#8a1014');
  grad.addColorStop(1, '#3b0608');
  g.fillStyle = grad;
  g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#f6b73c';
  g.lineWidth = S * 0.045;
  g.beginPath(); g.arc(c, c, r * 0.84, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#111111';
  g.lineWidth = S * 0.015;
  g.stroke();
  const ss = S * 0.65;
  g.save();
  g.translate(c - ss / 2, c - ss / 2);
  drawSpider(g, ss, '#ffdc40');
  g.restore();
}

function drawHeroSpecial2D(g, S) {
  const c = S / 2;
  const r = S * 0.44;
  const pts = 10;
  g.fillStyle = '#111111';
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = (i * Math.PI) / pts - Math.PI / 2;
    const rad = (i % 2 === 0 ? r + S * 0.04 : r * 0.72);
    const x = c + Math.cos(a) * rad;
    const y = c + Math.sin(a) * rad;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();

  const burstGrad = g.createRadialGradient(c, c, r * 0.1, c, c, r);
  burstGrad.addColorStop(0, '#fff455');
  burstGrad.addColorStop(0.5, '#ffaa00');
  burstGrad.addColorStop(1, '#dc2626');
  g.fillStyle = burstGrad;
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = (i * Math.PI) / pts - Math.PI / 2;
    const rad = (i % 2 === 0 ? r : r * 0.75);
    const x = c + Math.cos(a) * rad;
    const y = c + Math.sin(a) * rad;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();

  const bolt = () => {
    g.beginPath();
    g.moveTo(c + S * 0.04, c - S * 0.30);
    g.lineTo(c - S * 0.16, c - S * 0.02);
    g.lineTo(c - S * 0.01, c - S * 0.02);
    g.lineTo(c - S * 0.10, c + S * 0.30);
    g.lineTo(c + S * 0.18, c + S * 0.02);
    g.lineTo(c + S * 0.03, c + S * 0.02);
    g.closePath();
  };
  g.strokeStyle = '#111111';
  g.lineWidth = S * 0.065;
  g.lineJoin = 'miter';
  bolt();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.fill();
}

function drawWebIcon2D(g, S) {
  const c = S / 2;
  const r = S * 0.44;
  g.fillStyle = '#111111';
  g.beginPath();
  g.arc(c, c, r + S * 0.03, 0, Math.PI * 2);
  g.fill();

  const grad = g.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r);
  grad.addColorStop(0, '#2b7fff');
  grad.addColorStop(0.7, '#1442bb');
  grad.addColorStop(1, '#081c59');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, r, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = '#ffffff';
  g.lineWidth = S * 0.02;
  g.stroke();

  drawWeb(g, S * 0.85);
}

// ================= Bugle Manşeti, Örümcek Yayı, Flaş Fotoğraf =================
// One painter draws the Daily Bugle's page: at 512 px it is mapped onto the pickup, at 38-96 px
// it is the HUD / market icon — so the icon is always what runs down the track.

const PAGE_INK = '#14141c';
const PAGE_PAPER = '#f7f1de';
const PAGE_RED = '#d0192b';
const PAGE_BLUE = '#1d3a8a';
const PAGE_FONT = "'Bangers', Impact, 'Arial Black', sans-serif";

function lcg(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

// letter by letter: canvas letter-spacing is not everywhere yet
function spacedText(g, text, cx, cy, sp) {
  const chars = Array.from(text);
  let w = -sp;
  for (const ch of chars) w += g.measureText(ch).width + sp;
  let x = cx - w / 2;
  for (const ch of chars) { g.fillText(ch, x, cy); x += g.measureText(ch).width + sp; }
}

function burstShape(g, cx, cy, r1, r2, n, rot = 0) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? r1 : r2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}

function roundedBox(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

// a press photo: halftone dots over ink, bigger (lighter) at the top
function halftoneBlock(g, x, y, w, h, hex) {
  g.fillStyle = PAGE_INK;
  g.fillRect(x, y, w, h);
  const step = w / 11;
  g.fillStyle = hex;
  for (let iy = 0; iy * step < h; iy++) {
    for (let ix = 0; ix * step < w; ix++) {
      const t = (iy * step) / h;
      const r = step * 0.52 * (1.02 - t) * (0.72 + 0.28 * Math.sin(ix * 2.7 + iy * 1.4));
      if (r < 0.8) continue;
      g.beginPath();
      g.arc(x + ix * step + step * 0.5, y + iy * step + step * 0.5, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = PAGE_INK;
  g.lineWidth = h * 0.03;
  g.strokeRect(x, y, w, h);
}

// filler copy: rows of ink dashes of uneven length
function newsLines(g, x, y, w, n, gap, hex) {
  g.strokeStyle = hex;
  g.lineWidth = gap * 0.32;
  g.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const ww = w * (0.62 + 0.38 * Math.abs(Math.sin(i * 2.3 + x * 0.05)));
    g.beginPath();
    g.moveTo(x, y + i * gap);
    g.lineTo(x + ww, y + i * gap);
    g.stroke();
  }
}

function drawBuglePage(g, S, back) {
  const rand = lcg(back ? 4211 : 1301);
  const m = S * 0.055;
  g.fillStyle = PAGE_PAPER;
  g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(80,66,38,.11)';
  for (let i = 0; i < 320; i++) g.fillRect(rand() * S, rand() * S, S * 0.005, S * 0.005);

  g.fillStyle = PAGE_INK;                                    // nameplate rules
  g.fillRect(m, S * 0.05, S - m * 2, S * 0.008);
  g.fillRect(m, S * 0.2, S - m * 2, S * 0.018);

  g.textBaseline = 'alphabetic';
  g.font = `900 ${Math.round(S * 0.16)}px ${PAGE_FONT}`;     // masthead
  g.fillStyle = 'rgba(208,25,43,.5)';
  spacedText(g, back ? 'MANŞET' : 'BUGLE', S / 2 + S * 0.008, S * 0.186 + S * 0.008, S * 0.014);
  g.fillStyle = PAGE_INK;
  spacedText(g, back ? 'MANŞET' : 'BUGLE', S / 2, S * 0.186, S * 0.014);
  g.font = `700 ${Math.round(S * 0.033)}px ${PAGE_FONT}`;
  g.fillStyle = 'rgba(20,20,28,.7)';
  spacedText(g, back ? 'SKOR KÂĞIDI' : 'GÜNLÜK · İLK BASKI', S / 2, S * 0.238, S * 0.022);

  g.fillStyle = PAGE_RED;                                    // flash band
  g.fillRect(m, S * 0.255, S - m * 2, S * 0.05);
  g.font = `700 ${Math.round(S * 0.037)}px ${PAGE_FONT}`;
  g.fillStyle = PAGE_PAPER;
  spacedText(g, back ? 'ŞEHRİ KURTARDI' : 'ÇARPAN İKİYE KATLADI', S / 2, S * 0.293, S * 0.02);

  const hx = S * 0.375, hy = S * 0.435;                      // the headline
  g.save();
  g.translate(hx, hy);
  g.rotate(-0.06);
  burstShape(g, 0, 0, S * 0.25, S * 0.152, 11, 0.2);
  g.fillStyle = '#ffd23a';
  g.fill();
  g.lineWidth = S * 0.014;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.font = `900 ${Math.round(S * 0.3)}px ${PAGE_FONT}`;
  g.fillStyle = PAGE_RED;
  spacedText(g, 'x2', S * 0.016, S * 0.086 + S * 0.016, S * 0.004);
  g.fillStyle = PAGE_INK;
  spacedText(g, 'x2', 0, S * 0.086, S * 0.004);
  g.restore();

  const py = S * 0.615, ph = S * 0.31, pw = S * 0.4;         // photo + columns
  halftoneBlock(g, m, py, pw, ph, '#e9e3cf');
  g.save();
  g.translate(m + pw * 0.5 - ph * 0.31, py + ph * 0.5 - ph * 0.31);
  drawSpider(g, ph * 0.62, PAGE_PAPER);
  g.restore();
  g.font = `700 ${Math.round(S * 0.042)}px ${PAGE_FONT}`;
  g.fillStyle = PAGE_BLUE;
  g.fillText(back ? 'KAHRAMAN' : 'AĞ İZİNDE', m + pw + S * 0.045, py + S * 0.012);
  newsLines(g, m + pw + S * 0.045, py + S * 0.055, S - m * 2 - pw - S * 0.05, 4, S * 0.05, 'rgba(20,20,28,.5)');
  newsLines(g, m, py + ph + S * 0.03, S - m * 2, 1, S * 0.04, 'rgba(20,20,28,.35)');

  g.beginPath();                                             // folded corner
  g.moveTo(S - S * 0.17, 0);
  g.lineTo(S, 0);
  g.lineTo(S, S * 0.17);
  g.closePath();
  g.fillStyle = 'rgba(80,66,38,.3)';
  g.fill();
  g.beginPath();
  g.moveTo(S - S * 0.17, 0);
  g.lineTo(S, S * 0.17);
  g.lineTo(S - S * 0.06, S * 0.2);
  g.closePath();
  g.fillStyle = '#e4dabf';
  g.fill();
  g.lineWidth = S * 0.011;
  g.strokeStyle = PAGE_INK;
  g.stroke();

  const crease = g.createLinearGradient(0, S * 0.55, 0, S * 0.61);   // the fold it went through
  crease.addColorStop(0, 'rgba(80,66,38,0)');
  crease.addColorStop(0.5, 'rgba(80,66,38,.2)');
  crease.addColorStop(1, 'rgba(80,66,38,0)');
  g.fillStyle = crease;
  g.fillRect(0, S * 0.55, S, S * 0.06);

  g.lineWidth = S * 0.03;                                      // the sheet's ink frame
  g.strokeStyle = PAGE_INK;
  g.strokeRect(S * 0.015, S * 0.015, S * 0.97, S * 0.97);
}

// HUD / market icon: the front page, tilted like a sticker
function drawBugle2D(g, S) {
  const s = S * 0.9;
  g.save();
  g.translate(S / 2, S / 2);
  g.rotate(-0.1);
  g.translate(-s / 2, -s / 2);
  drawBuglePage(g, s, false);
  g.restore();
}

// HUD / market icon: the web coil with its red soles and a gold spider badge
function drawSpring2D(g, S) {
  const cx = S / 2, rx = S * 0.235, top = S * 0.24, bot = S * 0.7, turns = 3.6;
  const coil = () => {
    g.beginPath();
    const n = 96;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = u * turns * Math.PI * 2;
      const x = cx + Math.cos(a) * rx;
      const y = top + (bot - top) * u + Math.sin(a) * S * 0.055;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
  };
  strokeInked(g, '#f7fbff', S * 0.15, S * 0.09, coil);
  g.strokeStyle = 'rgba(120,190,255,.8)';
  g.lineWidth = S * 0.028;
  coil();
  g.stroke();
  for (const cy of [top - S * 0.03, bot + S * 0.03]) {
    g.beginPath(); g.ellipse(cx, cy, S * 0.31, S * 0.115, 0, 0, Math.PI * 2);
    g.fillStyle = PAGE_INK; g.fill();
    g.beginPath(); g.ellipse(cx, cy, S * 0.28, S * 0.09, 0, 0, Math.PI * 2);
    g.fillStyle = '#d8232a'; g.fill();
    g.beginPath(); g.ellipse(cx - S * 0.05, cy - S * 0.026, S * 0.15, S * 0.024, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,.42)'; g.fill();
  }
  const bs = S * 0.4;
  g.save();
  g.translate(cx - bs / 2, (top + bot) / 2 - bs / 2);
  drawSpider(g, bs, '#ffdc40');
  g.restore();
  g.lineCap = 'round';
  for (const [k, a] of [[1, 0.85], [0.7, 0.45]]) {           // launch arcs under the shoe
    g.strokeStyle = `rgba(120,190,255,${a})`;
    g.lineWidth = S * 0.034;
    g.beginPath();
    g.moveTo(cx - S * 0.3 * k, S * 0.88);
    g.quadraticCurveTo(cx, S * 0.96, cx + S * 0.3 * k, S * 0.88);
    g.stroke();
  }
}

// HUD / market icon: the press camera inside its flash burst
function drawFlash2D(g, S) {
  const cx = S / 2, cy = S * 0.58;
  burstShape(g, cx, cy - S * 0.06, S * 0.48, S * 0.3, 8, 0.39);
  g.fillStyle = '#fff3ae';
  g.fill();
  g.lineWidth = S * 0.022;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.fillStyle = PAGE_INK;                                    // viewfinder bump
  g.fillRect(cx - S * 0.2, cy - S * 0.3, S * 0.16, S * 0.09);
  roundedBox(g, cx - S * 0.35, cy - S * 0.24, S * 0.7, S * 0.44, S * 0.08);
  g.fillStyle = '#e8ecf6';
  g.fill();
  g.lineWidth = S * 0.045;
  g.stroke();
  g.fillStyle = PAGE_RED;                                    // the red grip stripe
  g.fillRect(cx + S * 0.18, cy - S * 0.2, S * 0.12, S * 0.1);
  g.beginPath();                                             // lens
  g.arc(cx - S * 0.04, cy, S * 0.155, 0, Math.PI * 2);
  g.fillStyle = PAGE_INK;
  g.fill();
  g.beginPath();
  g.arc(cx - S * 0.04, cy, S * 0.115, 0, Math.PI * 2);
  g.fillStyle = PAGE_BLUE;
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = S * 0.022;
  g.beginPath();
  g.arc(cx - S * 0.04, cy, S * 0.09, Math.PI * 1.15, Math.PI * 1.75);
  g.stroke();
  g.fillStyle = PAGE_INK;                                    // shutter button
  g.beginPath(); g.arc(cx + S * 0.24, cy - S * 0.27, S * 0.045, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffd23a';
  g.beginPath(); g.arc(cx + S * 0.24, cy - S * 0.285, S * 0.03, 0, Math.PI * 2); g.fill();
}

// HUD / market icon: a web strand thrown over a beam, a gold spider swinging under it
function drawSwing2D(g, S) {
  const cx = S / 2, cy = S * 0.46, R = S * 0.3, top = cy - R;
  g.save();
  g.translate(S / 2, S / 2);
  g.rotate(-0.06);                                    // a sticker, not a diagram
  g.translate(-S / 2, -S / 2);

  burstShape(g, cx, cy - S * 0.02, S * 0.47, S * 0.33, 12, 0.24); // the comic burst behind
  g.fillStyle = '#dceeff';
  g.fill();
  g.lineWidth = S * 0.026;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.save();                                            // halftone dots, clipped to the burst
  burstShape(g, cx, cy - S * 0.02, S * 0.47, S * 0.33, 12, 0.24);
  g.clip();
  g.fillStyle = 'rgba(120,180,255,.55)';
  for (let iy = 0; iy < 12; iy++) {
    for (let ix = 0; ix < 12; ix++) {
      const x = ix * S / 11, y = iy * S / 11;
      g.beginPath();
      g.arc(x, y, S * 0.012 * (0.5 + 0.5 * Math.sin(ix * 2.1 + iy * 1.7)), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();

  const arc = () => { g.beginPath(); g.arc(cx, cy, R, Math.PI, Math.PI * 2); };
  g.lineCap = 'round';
  for (const [k, a] of [[1.16, 0.5], [1.3, 0.28]]) {   // speed lines chasing the strand
    g.strokeStyle = `rgba(47,140,255,${a})`;
    g.lineWidth = S * 0.03;
    g.setLineDash([S * 0.08, S * 0.05]);
    g.beginPath(); g.arc(cx, cy, R * k, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    g.setLineDash([]);
  }
  strokeInked(g, '#ffffff', S * 0.115, S * 0.07, arc); // the web itself
  g.strokeStyle = 'rgba(150,205,255,.85)';
  g.lineWidth = S * 0.018;
  arc();
  g.stroke();

  const bw = S * 0.5, bh = S * 0.09;                   // the beam it is thrown over
  roundedBox(g, cx - bw / 2, top - bh / 2, bw, bh, bh * 0.45);
  g.fillStyle = PAGE_BLUE;
  g.fill();
  g.lineWidth = S * 0.05;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.35)';               // a vinyl highlight on the beam
  g.fillRect(cx - bw / 2 + bh * 0.3, top - bh * 0.28, bw - bh * 0.6, bh * 0.18);

  g.strokeStyle = '#111111';                           // the hanging thread
  g.lineWidth = S * 0.035;
  g.beginPath(); g.moveTo(cx, top + bh * 0.4); g.lineTo(cx, cy + R * 0.42); g.stroke();
  g.strokeStyle = '#ffffff';
  g.lineWidth = S * 0.016;
  g.beginPath(); g.moveTo(cx, top + bh * 0.4); g.lineTo(cx, cy + R * 0.42); g.stroke();

  const ss = S * 0.46;
  g.save();
  g.translate(cx - ss / 2, cy + R * 0.42 - ss * 0.34);
  drawSpider(g, ss, '#ffdc40');                        // ... and the spider riding it
  g.restore();
  g.restore();
}

export function drawPowerIcon(canvas, kind) {
  const g = canvas.getContext('2d');
  const S = canvas.width;
  g.clearRect(0, 0, S, S);
  if (kind === 'sense' || kind === 'spiderSense') {
    drawSenseBolts(g, S, S >= 160);
    drawSenseHead2D(g, S);
  } else if (kind === 'ironSpider' || kind === 'iron' || kind === 'ironCore') {
    drawIronSpider2D(g, S);
  } else if (kind === 'heroSpecial' || kind === 'heroCharge') {
    drawHeroSpecial2D(g, S);
  } else if (kind === 'web') {
    drawWebIcon2D(g, S);
  } else if (kind === 'bugle') {
    drawBugle2D(g, S);
  } else if (kind === 'spring') {
    drawSpring2D(g, S);
  } else if (kind === 'swing') {
    drawSwing2D(g, S);
  } else if (kind === 'flash') {
    drawFlash2D(g, S);
  } else if (kind === 'decoy') {
    drawDecoy2D(g, S);
  } else if (kind === 'wall') {
    drawWall2D(g, S);
  } else if (kind === 'tracer') {
    drawTracer2D(g, S);
  } else if (kind === 'event') {
    g.save();
    burstShape(g, S / 2, S / 2, S * 0.48, S * 0.3, 12, 0.24);
    g.fillStyle = '#ff1f3d'; g.fill(); g.strokeStyle = PAGE_INK; g.lineWidth = S * 0.026; g.stroke();
    burstShape(g, S / 2, S / 2, S * 0.36, S * 0.24, 12, 0.24);
    g.fillStyle = '#ffc93c'; g.fill();
    g.font = `bold ${S * 0.4}px 'Bangers', Impact, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAGE_INK;
    g.fillText('x+', S / 2, S / 2); g.restore();
  } else {
    drawMagnet2D(g, S);
  }
}

// ---------- 3D: shared resources ----------
const SENSE_R = 0.25;              // head half-size (m)
const SENSE_SPRITE = SENSE_R / HR; // size of the squiggle sprite (m)
const SENSE_YC = 0.4;              // head centre above the origin
const MG = { R: 0.2, r: 0.105, leg: 0.25, tip: 0.16, flat: 0.75 }; // magnet dims (m)
const MG_TIP_Y = MG.R + MG.r + MG.leg + MG.tip; // top of the tips above the lowest point

class UCurve extends THREE.Curve {
  constructor(R, L) { super(); this.R = R; this.L = L; this.tot = 2 * L + Math.PI * R; }
  getPoint(u, out = new THREE.Vector3()) {
    const { R, L, tot } = this, s = u * tot;
    if (s < L) return out.set(-R, L - s, 0);
    if (s < L + Math.PI * R) { const a = (s - L) / R; return out.set(-R * Math.cos(a), -R * Math.sin(a), 0); }
    return out.set(R, s - L - Math.PI * R, 0);
  }
}

function buildHeadGeo() {
  const geo = new THREE.SphereGeometry(SENSE_R, 28, 18);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    roundCube(v, 3);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smoothNormals(geo);
}

function buildMagnetBody() {
  const { R, r, leg, tip } = MG;
  const tube = new THREE.TubeGeometry(new UCurve(R, leg), 48, r, 12, false);
  addColors(tube, () => 0xd8232a);
  const parts = [tube];
  const rr = r * 1.06;
  // [radius, y, colour]; doubled points = hard colour edges (dark band at the base)
  const D = 0x4a4f5a, Sv = 0xdfe4ea;
  const prof = [
    [0, 0, D], [rr, 0, D], [rr, 0.03, D], [rr, 0.03, Sv], [rr, tip - 0.03, Sv],
    [rr - 0.015, tip - 0.012, Sv], [rr - 0.04, tip, Sv], [0, tip, Sv],
  ];
  const lathe = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 14);
  addColors(lathe, (i) => prof[i % prof.length][2]);
  for (const sx of [-1, 1]) parts.push(lathe.clone().translate(sx * R, leg, 0));
  lathe.dispose();
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.scale(1, 1, MG.flat);   // chunky but flat-ish, so the badge sits on it
  geo.translate(0, R + r, 0); // lowest point at y = 0
  return geo;
}

function drawBolts(g, S) { drawSenseBolts(g, S, true); }

function drawField(g, S) {
  const c = S / 2;
  g.lineCap = 'round';
  g.setLineDash([S * 0.045, S * 0.035]);
  for (const [rx, ry] of [[0.2, 0.26], [0.31, 0.4]]) {
    g.beginPath(); g.ellipse(c, c, (rx * S) / 0.9, (ry * S) / 0.9, 0, Math.PI, 0);
    g.strokeStyle = '#111111'; g.lineWidth = S * 0.05; g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = S * 0.026; g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = '#ffd400'; g.strokeStyle = '#111111'; g.lineWidth = S * 0.012;
  for (const [x, y, k] of [[0.5, 0.075, 1], [0.215, 0.2, 0.7], [0.785, 0.2, 0.7]]) { // sparkles
    const cx = S * x, cy = S * y, a = S * 0.04 * k, b = S * 0.012 * k;
    g.beginPath();
    g.moveTo(cx, cy - a); g.lineTo(cx + b, cy - b); g.lineTo(cx + a, cy); g.lineTo(cx + b, cy + b);
    g.lineTo(cx, cy + a); g.lineTo(cx - b, cy + b); g.lineTo(cx - a, cy); g.lineTo(cx - b, cy - b);
    g.closePath(); g.fill(); g.stroke();
  }
}

let shared2 = null;
function buildShared2() {
  if (!shared) shared = buildShared();
  const glowTex = shared.web.glowMat.map;
  // ----- sense
  const sense = {};
  sense.headGeo = buildHeadGeo();
  sense.headMat = toonMaterial(0xd0192b, {
    shade: 'soft', emissive: 0x3a0508, gloss: { color: 0xffffff, strength: 0.55, threshold: 0.95, soft: 0.012 },
  });
  const A = 0.9, B0 = 0.62, B1 = 0.68;
  sense.faceGeo = facePatch(SENSE_R, -A, A, -B0, B1, 0.008, { segX: 22, segY: 12, deform: (v) => roundCube(v, 3) });
  const FW = 256, FH = Math.round((FW * (B0 + B1)) / (2 * A));
  sense.faceMat = new THREE.MeshBasicMaterial({
    map: canvasTextureWH(FW, FH, (g, w, h) => drawFaceLenses(g, w / 2, h / 2, w * 0.47, 0.09)),
    transparent: true, depthWrite: false, toneMapped: false,
  });
  sense.boltMat = new THREE.SpriteMaterial({ map: canvasTexture(512, drawBolts), transparent: true, depthWrite: false });
  sense.glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffe14a, transparent: true, opacity: 0.8, depthWrite: false });
  // ----- magnet
  const mag = {};
  mag.geo = buildMagnetBody();
  mag.mat = toonMaterial(0xffffff, {
    vertexColors: true, shade: 'soft', emissive: 0x3a0a0c,
    gloss: { color: 0xffffff, strength: 0.5, threshold: 0.95, soft: 0.012 },
  });
  const zf = MG.r * MG.flat + 0.006, br = 0.088, by = MG.r;
  const f = new THREE.CircleGeometry(br, 20).rotateY(Math.PI).translate(0, by, -zf);
  const k = new THREE.CircleGeometry(br, 20).translate(0, by, zf);
  mag.badgeGeo = mergeGeometries([f, k]);
  f.dispose(); k.dispose();
  mag.badgeMat = new THREE.MeshBasicMaterial({
    map: canvasTexture(128, (g, S) => {
      g.fillStyle = '#1d3a8a'; g.fillRect(0, 0, S, S);
      g.strokeStyle = '#ffffff'; g.lineWidth = S * 0.06; g.strokeRect(0, 0, S, S);
      drawSpider(g, S);
    }), transparent: true, depthWrite: false, toneMapped: false,
  });
  mag.fieldMat = new THREE.SpriteMaterial({ map: canvasTexture(256, drawField), transparent: true, depthWrite: false });
  mag.glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff7b7b, transparent: true, opacity: 0.8, depthWrite: false });
  return { sense, mag };
}

export function createSensePickup() {
  if (!shared2) shared2 = buildShared2();
  const s = shared2.sense;
  const root = new THREE.Group();
  root.name = 'sense-pickup';
  const spin = new THREE.Group(); // bobs
  const head = new THREE.Group(); // sways, face toward the camera (+Z)
  const body = new THREE.Mesh(s.headGeo, s.headMat);
  addOutline(body, OUTLINE, INK);
  const face = new THREE.Mesh(s.faceGeo, s.faceMat);
  face.renderOrder = 1;
  head.add(body, face);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.position.z = -0.35; // behind the head: the halo must not wash over the outline
  const bolts = new THREE.Sprite(s.boltMat);
  bolts.renderOrder = 3;
  bolts.position.z = 0.3; // in front of the head: its corners swing out over the squiggles
  spin.add(head, glow, bolts);
  root.add(spin);

  let t = Math.random() * 20;
  const update = (dt) => {
    t += dt;
    spin.position.y = SENSE_YC + Math.sin(t * 2.6) * 0.05;
    head.rotation.y = Math.PI + Math.sin(t * 1.7) * 0.7;
    // comic flicker: the squiggles jump between two sizes at an uneven rhythm
    const fl = Math.sin(t * 17) + Math.sin(t * 7.3) > 0.4 ? 1.07 : 0.97;
    bolts.scale.setScalar(SENSE_SPRITE * fl);
    glow.scale.setScalar(2.0 * (1 + 0.1 * Math.sin(t * 4.2)));
  };
  update(0);
  return { root, update };
}

export function createMagnetPickup() {
  if (!shared2) shared2 = buildShared2();
  const s = shared2.mag;
  const root = new THREE.Group();
  root.name = 'magnet-pickup';
  const spin = new THREE.Group(); // spins and bobs
  const body = new THREE.Mesh(s.geo, s.mat);
  addOutline(body, OUTLINE, INK);
  const badge = new THREE.Mesh(s.badgeGeo, s.badgeMat);
  badge.renderOrder = 1;
  spin.add(body, badge);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.position.z = -0.35;
  const field = new THREE.Sprite(s.fieldMat.clone()); // own opacity per instance
  field.renderOrder = 3;
  root.add(spin, glow, field);

  const baseY = 0.1;
  let t = Math.random() * 20;
  const update = (dt) => {
    t += dt;
    spin.rotation.y += dt * 2.0;
    const bob = Math.sin(t * 2.6) * 0.055;
    spin.position.y = baseY + bob;
    glow.position.y = 0.4 + baseY + bob;
    field.position.y = MG_TIP_Y + baseY + bob;
    // the dashed field lines keep closing in on the tips: shrink and fade in a loop
    const k = (t * 1.3) % 1;
    field.scale.setScalar(0.9 * (1.2 - 0.3 * k));
    field.material.opacity = Math.sin(Math.PI * k);
    glow.scale.setScalar(1.9 * (1 + 0.1 * Math.sin(t * 4.2)));
  };
  update(0);
  return { root, update };
}

// ================= Bugle Manşeti and Örümcek Yayı (3D) =================
// The newspaper is one cream slab (the folded stack) with a painted page in front of each face,
// so it reads from every angle while it spins: 5 draw calls. The spring is a web-strand helix
// between two red soles with a gold spider badge on it: 6. Geometries, materials and page
// textures are shared; update() allocates nothing.

const BG = { w: 0.66, h: 0.66, t: 0.085, page: 0.6 };            // folded paper (m)
const SPR = {
  r: 0.2, tube: 0.034, turns: 4, coil: 0.5, padR: 0.28, padT: 0.08, flat: 0.72, badge: 0.145,
};
const SPR_TOP = SPR.padT * 2 + SPR.coil;                          // base at y = 0

class Helix extends THREE.Curve {
  getPoint(u, out = new THREE.Vector3()) {
    const a = u * SPR.turns * Math.PI * 2;
    return out.set(Math.cos(a) * SPR.r, SPR.padT + u * SPR.coil, Math.sin(a) * SPR.r);
  }
}

function buildSpringCoil() {
  const geo = new THREE.TubeGeometry(new Helix(), 72, SPR.tube, 8, false);
  return smoothNormals(geo);
}

function buildSpringPads() {
  const mk = (y) => new THREE.CylinderGeometry(SPR.padR, SPR.padR * 0.9, SPR.padT, 18, 1).translate(0, y, 0);
  const parts = [mk(SPR.padT / 2), mk(SPR.padT + SPR.coil + SPR.padT / 2)];
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.scale(1, 1, SPR.flat);          // an insole: oval, not a coin
  return geo;
}

let shared3 = null;
function buildShared3() {
  if (!shared) shared = buildShared();
  const glowTex = shared.web.glowMat.map;

  const bugle = {};
  bugle.padGeo = new THREE.BoxGeometry(BG.w, BG.h, BG.t).translate(0, BG.h / 2, 0);
  bugle.padMat = toonMaterial(0xe7dcc0, {
    shade: 'soft', emissive: 0x2a2416, gloss: { color: 0xffffff, strength: 0.35, threshold: 0.96, soft: 0.015 },
  });
  bugle.pageGeo = new THREE.PlaneGeometry(BG.page, BG.page).translate(0, BG.h / 2, 0);
  // the two pages, painted at 512 px; redrawn once Bangers is in, like fx.js's comic words
  const pages = [false, true].map((back) => ({ back, tex: canvasTexture(512, (g, S) => drawBuglePage(g, S, back)) }));
  if (document.fonts && document.fonts.load) {
    document.fonts.load("900 160px 'Bangers'", 'BUGLE MANŞET x2').then(() => {
      for (const p of pages) {
        const c = p.tex.image;
        drawBuglePage(c.getContext('2d'), c.width, p.back);
        p.tex.needsUpdate = true;
      }
    }, () => {});
  }
  bugle.frontMat = new THREE.MeshBasicMaterial({ map: pages[0].tex, toneMapped: false });
  bugle.backMat = new THREE.MeshBasicMaterial({ map: pages[1].tex, toneMapped: false });
  bugle.glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffd23a, transparent: true, opacity: 0.85, depthWrite: false });

  const spr = {};
  spr.coilGeo = buildSpringCoil();
  spr.coilMat = toonMaterial(0xf4f9ff, {
    shade: 'soft', emissive: 0x123a6e, gloss: { color: 0xffffff, strength: 0.6, threshold: 0.93, soft: 0.02 },
  });
  spr.padGeo = buildSpringPads();
  spr.padMat = toonMaterial(0xd8232a, {
    shade: 'soft', emissive: 0x3a0a0c, gloss: { color: 0xffffff, strength: 0.5, threshold: 0.95, soft: 0.012 },
  });
  const bz = SPR.r + 0.01, by = SPR.padT + SPR.coil / 2;
  const f = new THREE.CircleGeometry(SPR.badge, 18).translate(0, by, bz);
  const k = new THREE.CircleGeometry(SPR.badge, 18).rotateY(Math.PI).translate(0, by, -bz);
  spr.badgeGeo = mergeGeometries([f, k]);
  f.dispose(); k.dispose();
  spr.badgeMat = new THREE.MeshBasicMaterial({
    map: canvasTexture(128, (g, S) => {
      g.fillStyle = PAGE_RED;
      g.beginPath(); g.arc(S / 2, S / 2, S * 0.46, 0, Math.PI * 2); g.fill();
      g.lineWidth = S * 0.09;
      g.strokeStyle = PAGE_INK;
      g.stroke();
      g.save();
      g.translate(S * 0.13, S * 0.13);
      drawSpider(g, S * 0.74, '#ffdc40');
      g.restore();
    }), transparent: true, depthWrite: false, toneMapped: false,
  });
  spr.glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0x9fd8ff, transparent: true, opacity: 0.8, depthWrite: false });
  return { bugle, spr };
}

export function createBuglePickup() {
  if (!shared3) shared3 = buildShared3();
  const s = shared3.bugle;
  const root = new THREE.Group();
  root.name = 'bugle-pickup';
  const spin = new THREE.Group();   // spins, flutters, bobs
  const pad = new THREE.Mesh(s.padGeo, s.padMat);
  addOutline(pad, OUTLINE, INK);
  const front = new THREE.Mesh(s.pageGeo, s.frontMat);
  front.position.z = BG.t / 2 + 0.002;
  const back = new THREE.Mesh(s.pageGeo, s.backMat);
  back.position.z = -(BG.t / 2 + 0.002);
  back.rotation.y = Math.PI;
  spin.add(pad, front, back);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.position.z = -0.4;           // behind the page: the halo must not wash over the print
  root.add(spin, glow);

  const baseY = 0.1;
  let t = Math.random() * 20;
  const update = (dt) => {
    t += dt;
    spin.rotation.y += dt * 1.9;
    spin.rotation.z = Math.sin(t * 2.2) * 0.08; // a loose page in the wind
    const bob = Math.sin(t * 2.6) * 0.055;
    spin.position.y = baseY + bob;
    glow.position.y = BG.h / 2 + baseY + bob;
    const pulse = 2.1 * (1 + 0.1 * Math.sin(t * 4.2));
    glow.scale.set(pulse, pulse, 1);
  };
  update(0);
  return { root, update };
}

export function createSpringPickup() {
  if (!shared3) shared3 = buildShared3();
  const s = shared3.spr;
  const root = new THREE.Group();
  root.name = 'spring-pickup';
  const squash = new THREE.Group(); // its base stays put: this is the spring compressing
  const coil = new THREE.Mesh(s.coilGeo, s.coilMat);
  addOutline(coil, OUTLINE, INK);
  const pads = new THREE.Mesh(s.padGeo, s.padMat);
  addOutline(pads, OUTLINE, INK);
  const badge = new THREE.Mesh(s.badgeGeo, s.badgeMat);
  badge.renderOrder = 1;
  squash.add(coil, pads, badge);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.position.z = -0.35;
  root.add(squash, glow);

  const baseY = 0.1;
  let t = Math.random() * 20;
  const update = (dt) => {
    t += dt;
    squash.rotation.y += dt * 2.2;
    squash.scale.y = 1 + 0.16 * Math.sin(t * 3.4);   // press, release, press ...
    const bob = Math.sin(t * 2.6) * 0.05;
    squash.position.y = baseY + bob;
    glow.position.y = SPR_TOP * 0.5 + baseY + bob;
    glow.scale.setScalar(2.0 * (1 + 0.1 * Math.sin(t * 4.2)));
  };
  update(0);
  return { root, update };
}

// ================= Ağ Salınışı (3D) =================
// A strand of web thrown over a steel beam: a white half-ring on a blue vinyl beam with a gold
// spider swinging underneath it on its own thread. Body (ring + beam, vertex colours) with its ink
// outline, thread, spider decal, halo sprite: 5 draw calls. Geometries, materials and the decal
// texture are shared; update() allocates nothing.

const SW = { r: 0.42, tube: 0.055, beamR: 0.075, beamL: 0.72, yc: 0.155, hang: 0.35, decal: 0.19 };
const SW_PIVOT = SW.yc + SW.r;                      // where the strand rests on the beam
const SW_TOP = SW_PIVOT + SW.beamR;                 // ... and its highest point, y = 0 being the floor

function buildSwingBody() {
  const arc = new THREE.TorusGeometry(SW.r, SW.tube, 8, 22, Math.PI).translate(0, SW.yc, 0);
  const beam = new THREE.CylinderGeometry(SW.beamR, SW.beamR, SW.beamL, 12, 1)
    .rotateZ(Math.PI / 2).translate(0, SW.yc + SW.r, 0);
  const nArc = arc.attributes.position.count;
  const geo = mergeGeometries([arc, beam]);
  arc.dispose(); beam.dispose();
  addColors(geo, (i) => (i < nArc ? 0xf7fbff : 0x2f8cff)); // white strand, blue beam
  return geo;
}

let shared4 = null;
function buildShared4() {
  if (!shared) shared = buildShared();
  const sw = {};
  sw.bodyGeo = buildSwingBody();
  sw.bodyMat = toonMaterial(0xffffff, {
    vertexColors: true, shade: 'soft', emissive: 0x123a6e,
    gloss: { color: 0xffffff, strength: 0.6, threshold: 0.93, soft: 0.02 },
  });
  sw.threadGeo = new THREE.CylinderGeometry(0.022, 0.022, SW.hang, 6, 1).translate(0, -SW.hang / 2, 0);
  sw.threadMat = toonMaterial(0xf7fbff, { shade: 'soft', emissive: 0x123a6e });
  const dz = 0.006;
  const f = new THREE.CircleGeometry(SW.decal, 20).translate(0, -SW.hang, dz);
  const k = new THREE.CircleGeometry(SW.decal, 20).rotateY(Math.PI).translate(0, -SW.hang, -dz);
  sw.spiderGeo = mergeGeometries([f, k]);
  f.dispose(); k.dispose();
  sw.spiderMat = new THREE.MeshBasicMaterial({
    map: canvasTexture(128, (g, S) => {
      g.save();
      g.translate(S * 0.08, S * 0.08);              // the legs must stay inside the disc
      drawSpider(g, S * 0.84, '#ffdc40');
      g.restore();
    }), transparent: true, depthWrite: false, toneMapped: false,
  });
  sw.glowMat = new THREE.SpriteMaterial({ map: shared.web.glowMat.map, color: 0xbfe6ff, transparent: true, opacity: 0.8, depthWrite: false });
  return { sw };
}

export function createSwingPickup() {
  if (!shared4) shared4 = buildShared4();
  const s = shared4.sw;
  const root = new THREE.Group();
  root.name = 'swing-pickup';
  const spin = new THREE.Group(); // spins, bobs, leans
  const body = new THREE.Mesh(s.bodyGeo, s.bodyMat);
  addOutline(body, OUTLINE, INK);
  const pend = new THREE.Group(); // swings on the strand's crown
  pend.position.y = SW_PIVOT;
  const thread = new THREE.Mesh(s.threadGeo, s.threadMat);
  const spider = new THREE.Mesh(s.spiderGeo, s.spiderMat);
  spider.renderOrder = 1;
  pend.add(thread, spider);
  spin.add(body, pend);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.position.z = -0.35;
  root.add(spin, glow);

  const baseY = 0.1;
  let t = Math.random() * 20;
  const update = (dt) => {
    t += dt;
    spin.rotation.y += dt * 1.8;
    spin.rotation.z = Math.sin(t * 1.4) * 0.1;      // the whole thing leans, like a swing
    const bob = Math.sin(t * 2.6) * 0.05;
    spin.position.y = baseY + bob;
    pend.rotation.z = Math.sin(t * 2.2) * 0.38;     // ... and the spider swings under it
    glow.position.y = SW_TOP * 0.55 + baseY + bob;
    glow.scale.setScalar(2.0 * (1 + 0.1 * Math.sin(t * 4.2)));
  };
  update(0);
  return { root, update };
}

// ================= Ağ Kuklası, Duvar Koşusu, Örümcek İzi =================
// Decoy = a web-wrapped Spider-Man doll (the pickup is the same cocoon, small); Wall = a brick
// slab with a spider climbing it (in the world: a comic facade panel that scrolls past); Tracer =
// the little red-gold spider-drone (in the world: the drone itself + the glowing web ribbon it
// paints on the rails). Same pickup interface as above: { root, update(dt) }, ~1 m tall, spinning
// and bobbing by itself.
//
//   createDecoyDummy()    -> { root, update(dt), lean }  the 1.5 m doll left standing on the track
//   createTracerDrone()   -> { root, update(dt) }        the drone, ~0.6 m wide, legs pedalling
//   createWallPanel(side) -> { root, scroll(dz) }        one long facade strip, |x| = 3.65
//   createTracerRibbon(n) -> { root, seg(i, x0, z0, x1, z1, w), show(n), update(dt) }
//
// The ribbon is ONE InstancedMesh of flat quads: the power-up hands over the two ends of every
// segment, so no THREE matrix maths leaves this file (and the node tests never see them).

// ---------- shared drawing ----------
// a Spider-Man mask face in a circle of radius R: red vinyl, dark web print, big white lenses
function drawMaskFace(g, cx, cy, R) {
  g.save();
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = PAGE_RED;
  g.fillRect(cx - R, cy - R, R * 2, R * 2);
  const nx = cx, ny = cy + R * 0.55;                 // the web radiates from the chin
  g.strokeStyle = 'rgba(28,8,18,.8)';
  g.lineWidth = R * 0.055;
  for (let i = -5; i <= 5; i++) {
    const a = -Math.PI / 2 + i * 0.32;
    g.beginPath();
    g.moveTo(nx, ny);
    g.lineTo(nx + Math.cos(a) * R * 2.4, ny + Math.sin(a) * R * 2.4);
    g.stroke();
  }
  for (const k of [0.3, 0.55, 0.82, 1.1]) {
    g.beginPath();
    for (let i = -5; i <= 5; i++) {
      const a0 = -Math.PI / 2 + i * 0.32, a1 = -Math.PI / 2 + (i + 1) * 0.32;
      const x0 = nx + Math.cos(a0) * R * k, y0 = ny + Math.sin(a0) * R * k;
      const x1 = nx + Math.cos(a1) * R * k, y1 = ny + Math.sin(a1) * R * k;
      const am = (a0 + a1) / 2, sag = k * 0.9;
      if (i === -5) g.moveTo(x0, y0);
      g.quadraticCurveTo(nx + Math.cos(am) * R * sag, ny + Math.sin(am) * R * sag, x1, y1);
    }
    g.stroke();
  }
  g.restore();
  drawFaceLenses(g, cx, cy + R * 0.06, R * 0.78, 0.1);
  g.beginPath();
  g.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
  g.lineWidth = R * 0.16;
  g.strokeStyle = PAGE_INK;
  g.stroke();
}

// brick courses + one window: the wall's texture, for the pickup slab and the big panel alike
function drawBricks(g, S, { window = true } = {}) {
  g.fillStyle = '#b8563f';
  g.fillRect(0, 0, S, S);
  const rows = 8, bh = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r & 1) ? S / 8 : 0;
    for (let c = -1; c < 8; c++) {
      const x = off + (c * S) / 8, y = r * bh;
      g.fillStyle = r % 3 === 0 ? '#c9634a' : '#bb5a41';
      g.fillRect(x + S * 0.006, y + S * 0.006, S / 8 - S * 0.012, bh - S * 0.012);
    }
  }
  g.strokeStyle = 'rgba(20,16,22,.85)';
  g.lineWidth = S * 0.012;
  for (let r = 0; r <= rows; r++) {
    g.beginPath(); g.moveTo(0, r * bh); g.lineTo(S, r * bh); g.stroke();
    const off = (r & 1) ? S / 8 : 0;
    for (let c = 0; c <= 8; c++) {
      const x = off + (c * S) / 8;
      g.beginPath(); g.moveTo(x, r * bh); g.lineTo(x, r * bh + bh); g.stroke();
    }
  }
  let grad = g.createLinearGradient(0, S * 0.62, 0, S);        // grime toward the bottom
  grad.addColorStop(0, 'rgba(20,16,22,0)');
  grad.addColorStop(1, 'rgba(20,16,22,.45)');
  g.fillStyle = grad;
  g.fillRect(0, S * 0.62, S, S * 0.38);
  g.fillStyle = 'rgba(255,235,190,.16)';                       // sunlit top edge
  g.fillRect(0, 0, S, S * 0.16);
  if (!window) return;
  const wx = S * 0.2, wy = S * 0.14, ww = S * 0.42, wh = S * 0.42;
  g.fillStyle = PAGE_INK;
  g.fillRect(wx - S * 0.02, wy - S * 0.02, ww + S * 0.04, wh + S * 0.04);
  grad = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
  grad.addColorStop(0, '#9fd8ff');
  grad.addColorStop(0.5, '#3f74b8');
  grad.addColorStop(1, '#1d3a6e');
  g.fillStyle = grad;
  g.fillRect(wx, wy, ww, wh);
  g.fillStyle = 'rgba(255,255,255,.5)';                        // glass reflection
  g.beginPath();
  g.moveTo(wx, wy + wh * 0.55);
  g.lineTo(wx + ww * 0.55, wy);
  g.lineTo(wx + ww * 0.8, wy);
  g.lineTo(wx, wy + wh * 0.85);
  g.closePath();
  g.fill();
  g.fillStyle = PAGE_INK;                                      // mullion
  g.fillRect(wx, wy + wh * 0.46, ww, S * 0.025);
  g.fillStyle = '#e6e2d6';                                     // sill
  g.fillRect(wx - S * 0.04, wy + wh + S * 0.02, ww + S * 0.08, S * 0.05);
}

// the glowing web strip: ink edges, white core, cyan light, chevrons running forward
function drawRibbonTile(g, S) {
  g.clearRect(0, 0, S, S);
  const x0 = S * 0.1, x1 = S * 0.9;
  g.fillStyle = '#121a2e';
  g.fillRect(x0 - S * 0.05, 0, x1 - x0 + S * 0.1, S);   // ink bed: reads on any colour
  const grad = g.createLinearGradient(x0, 0, x1, 0);
  grad.addColorStop(0, '#7fd0ff');
  grad.addColorStop(0.28, '#ffffff');
  grad.addColorStop(0.72, '#ffffff');
  grad.addColorStop(1, '#7fd0ff');
  g.fillStyle = grad;
  g.fillRect(x0, 0, x1 - x0, S);
  g.strokeStyle = 'rgba(120,200,255,.85)';
  g.lineWidth = S * 0.02;
  for (let i = 0; i < 5; i++) {                          // web cross-threads
    const y = (i + 0.5) * S / 5;
    g.beginPath();
    g.moveTo(x0, y);
    g.quadraticCurveTo(S / 2, y + S * 0.05, x1, y);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,205,60,.9)';
  for (let i = 0; i < 3; i++) {                          // chevrons: the way to run
    const y = (i + 0.5) * S / 3;
    g.beginPath();
    g.moveTo(S * 0.5, y + S * 0.13);
    g.lineTo(S * 0.28, y - S * 0.09);
    g.lineTo(S * 0.38, y - S * 0.09);
    g.lineTo(S * 0.5, y + S * 0.02);
    g.lineTo(S * 0.62, y - S * 0.09);
    g.lineTo(S * 0.72, y - S * 0.09);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = S * 0.05;
  g.beginPath();
  g.moveTo(x0 + S * 0.03, 0); g.lineTo(x0 + S * 0.03, S);
  g.moveTo(x1 - S * 0.03, 0); g.lineTo(x1 - S * 0.03, S);
  g.stroke();
}

// ---------- 2D HUD / market icons ----------

// the web cocoon doll with the mask face, Venom's bite arrowed away from him
function drawDecoy2D(g, S) {
  const cx = S / 2, cy = S * 0.5;
  g.save();
  g.translate(cx, cy);
  g.rotate(0.05);
  g.translate(-cx, -cy);
  burstShape(g, cx, cy, S * 0.48, S * 0.34, 12, 0.1);
  g.fillStyle = '#e4f4ff';
  g.fill();
  g.lineWidth = S * 0.026;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.save();
  burstShape(g, cx, cy, S * 0.48, S * 0.34, 12, 0.1);
  g.clip();
  g.fillStyle = 'rgba(110,180,225,.5)';
  for (let iy = 0; iy < 12; iy++) {
    for (let ix = 0; ix < 12; ix++) {
      g.beginPath();
      g.arc(ix * S / 11, iy * S / 11, S * 0.012 * (0.5 + 0.5 * Math.sin(ix * 1.9 + iy * 2.3)), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();

  const rw = S * 0.24, rh = S * 0.33, ry = cy + S * 0.04;
  g.beginPath();
  g.ellipse(cx, ry, rw, rh, 0, 0, Math.PI * 2);
  g.fillStyle = '#f7fbff';
  g.fill();
  g.lineWidth = S * 0.055;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.lineWidth = S * 0.03;
  g.strokeStyle = 'rgba(150,190,220,.95)';
  for (const k of [-0.42, 0.08, 0.5]) {
    g.beginPath();
    g.ellipse(cx, ry + rh * k, rw * (1 - Math.abs(k) * 0.35), rh * 0.13, k * 0.5, 0, Math.PI * 2);
    g.stroke();
  }
  drawMaskFace(g, cx, ry - rh * 0.34, S * 0.15);

  g.setLineDash([S * 0.06, S * 0.045]);                  // and Venom fooled: a loop leading away
  g.strokeStyle = '#111111';
  g.lineWidth = S * 0.055;
  g.beginPath();
  g.moveTo(cx - rw * 0.8, ry + rh * 0.9);
  g.quadraticCurveTo(cx - S * 0.36, cy + S * 0.36, cx - S * 0.42, cy - S * 0.02);
  g.stroke();
  g.strokeStyle = '#ffd400';
  g.lineWidth = S * 0.024;
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = PAGE_INK;
  g.beginPath();
  g.moveTo(cx - S * 0.42, cy - S * 0.16);
  g.lineTo(cx - S * 0.35, cy - S * 0.02);
  g.lineTo(cx - S * 0.49, cy - S * 0.02);
  g.closePath();
  g.fill();
  g.restore();
}

// a brick facade with a spider climbing it and white up-chevrons
function drawWall2D(g, S) {
  const cx = S / 2;
  burstShape(g, cx, S * 0.5, S * 0.49, S * 0.35, 11, 0.42);
  g.fillStyle = '#ffe9c8';
  g.fill();
  g.lineWidth = S * 0.026;
  g.strokeStyle = PAGE_INK;
  g.stroke();

  const wx = S * 0.24, ww = S * 0.52, wy = S * 0.09, wh = S * 0.82;
  g.save();
  roundedBox(g, wx, wy, ww, wh, S * 0.05);
  g.clip();
  g.save();
  g.translate(wx, wy);
  g.scale(ww / S, wh / S);
  drawBricks(g, S);
  g.restore();
  g.restore();
  roundedBox(g, wx, wy, ww, wh, S * 0.05);
  g.lineWidth = S * 0.05;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.22)';                 // vinyl shine down the lit edge
  g.fillRect(wx + ww * 0.06, wy + wh * 0.04, ww * 0.1, wh * 0.92);

  g.save();                                             // the spider, head up the wall
  g.translate(wx + ww * 0.62, wy + wh * 0.66);
  g.rotate(-0.28);
  const ss = S * 0.42;
  g.translate(-ss / 2, -ss / 2);
  drawSpider(g, ss, '#ffdc40');
  g.restore();

  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {                          // speed chevrons going up
    const y = S * (0.72 - i * 0.17), a = 0.9 - i * 0.22;
    g.strokeStyle = `rgba(17,17,17,${a})`;
    g.lineWidth = S * 0.075;
    g.beginPath();
    g.moveTo(wx - S * 0.12, y);
    g.lineTo(wx - S * 0.03, y - S * 0.09);
    g.lineTo(wx - S * 0.12, y - S * 0.18);
    g.stroke();
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.lineWidth = S * 0.038;
    g.stroke();
  }
}

// seen from above: the drone at the head of a glowing web ribbon over the rails
function drawTracer2D(g, S) {
  roundedBox(g, S * 0.04, S * 0.04, S * 0.92, S * 0.92, S * 0.12);
  g.fillStyle = '#16233c';
  g.fill();
  g.lineWidth = S * 0.05;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  g.save();
  roundedBox(g, S * 0.04, S * 0.04, S * 0.92, S * 0.92, S * 0.12);
  g.clip();

  for (const lx of [S * 0.3, S * 0.5, S * 0.7]) {        // the three rails
    g.strokeStyle = 'rgba(160,190,225,.45)';
    g.lineWidth = S * 0.09;
    g.beginPath(); g.moveTo(lx, 0); g.lineTo(lx, S); g.stroke();
    g.strokeStyle = 'rgba(17,17,17,.7)';
    g.lineWidth = S * 0.016;
    g.beginPath(); g.moveTo(lx - S * 0.045, 0); g.lineTo(lx - S * 0.045, S); g.stroke();
    g.beginPath(); g.moveTo(lx + S * 0.045, 0); g.lineTo(lx + S * 0.045, S); g.stroke();
  }
  for (let i = 0; i < 7; i++) {                          // sleepers
    const y = S * (0.06 + i * 0.15);
    g.strokeStyle = 'rgba(120,90,60,.7)';
    g.lineWidth = S * 0.05;
    g.beginPath(); g.moveTo(S * 0.14, y); g.lineTo(S * 0.86, y); g.stroke();
  }

  const lane = (i) => S * (0.5 + [0, -0.2, 0.2, 0, 0.2][i]);
  const path = () => {
    g.beginPath();
    g.moveTo(lane(0), S * 1.06);
    g.lineTo(lane(1), S * 0.8);
    g.lineTo(lane(2), S * 0.54);
    g.lineTo(lane(3), S * 0.28);
    g.lineTo(lane(4), S * 0.14);
  };
  strokeInked(g, '#ffffff', S * 0.2, S * 0.13, path);     // the glowing trace
  g.strokeStyle = 'rgba(127,208,255,.9)';
  g.lineWidth = S * 0.05;
  path();
  g.stroke();

  const dx = lane(4), dy = S * 0.14, R = S * 0.115;       // the drone at its head
  g.lineCap = 'round';
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const oy = (i - 1) * R * 0.7;
      g.strokeStyle = PAGE_INK;
      g.lineWidth = S * 0.035;
      g.beginPath();
      g.moveTo(dx + sx * R * 0.5, dy + oy * 0.4);
      g.lineTo(dx + sx * R * 1.9, dy + oy - R * 0.3);
      g.stroke();
      g.strokeStyle = '#ffdc40';
      g.lineWidth = S * 0.018;
      g.stroke();
    }
  }
  g.beginPath();
  g.arc(dx, dy, R, 0, Math.PI * 2);
  g.fillStyle = '#d0192b';
  g.fill();
  g.lineWidth = S * 0.05;
  g.strokeStyle = PAGE_INK;
  g.stroke();
  drawMaskFace(g, dx, dy, R * 0.8);
  g.restore();
}

// ---------- 3D: shared resources ----------
const DK = { R: 0.3, hh: 0.44, sq: 0.92 };      // decoy cocoon: half width, half height, depth
const DK_CY = 0.1 + DK.hh;                       // its centre: the lowest point hovers at 0.1 m
const DR = { R: 0.2 };                           // tracer drone: body radius
const WALL = { x: 3.65, y0: 0.5, h: 13, len: 100, tile: 4 }; // the facade strip (m)

// a Funko-ish egg / lump: a round-cubed sphere, scaled and smoothed
function eggGeo(R, hh, sq, seg = 18) {
  const geo = new THREE.SphereGeometry(R, seg, Math.max(8, Math.round(seg * 0.7)));
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    roundCube(v, 3);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.scale(1, hh / R, sq);
  return smoothNormals(geo);
}

// the same sticker on a body's front and back
function twoSidedDisc(r, z, y, dz = 0.008) {
  const a = new THREE.CircleGeometry(r, 22).translate(0, y, z + dz);
  const b = new THREE.CircleGeometry(r, 22).rotateY(Math.PI).translate(0, y, -(z + dz));
  const geo = mergeGeometries([a, b]);
  a.dispose(); b.dispose();
  return geo;
}

function buildCocoonBands(R, hh, sq) {
  const parts = [];
  for (const [k, tilt] of [[0.9, 0.16], [0.55, -0.22], [0.1, 0.1], [-0.4, 0.2]]) {
    const r = R * (1.04 - Math.abs(k) * 0.4);
    parts.push(new THREE.TorusGeometry(r, 0.028, 5, 16)
      .rotateX(Math.PI / 2 + tilt).rotateZ(tilt * 0.7)
      .scale(1, 1, sq).translate(0, DK_CY + hh * k, 0));
  }
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return geo;
}

// the doll's vinyl body: head, torso, splayed arms and legs in one geometry, red mask head
function buildDummyBody() {
  const W = 0xf7fbff, Rd = 0xd0192b;
  const parts = [];
  const lump = (w, h, d, x, y, z, rot) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rot) g.rotateZ(rot);
    g.translate(x, y, z);
    return g;
  };
  parts.push(lump(0.42, 0.5, 0.3, 0, 0.94, 0));                 // torso
  parts.push(lump(0.36, 0.34, 0.26, 0, 1.36, 0));               // head (the mask)
  parts.push(lump(0.13, 0.46, 0.13, -0.26, 0.98, 0.02, 0.45));  // arms out, a scarecrow
  parts.push(lump(0.13, 0.46, 0.13, 0.26, 0.98, -0.02, -0.45));
  parts.push(lump(0.15, 0.68, 0.16, -0.11, 0.35, 0));
  parts.push(lump(0.15, 0.68, 0.16, 0.11, 0.35, 0.04));
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  const per = geo.attributes.position.count / parts.length;
  addColors(geo, (i) => (i >= per && i < per * 2 ? Rd : W));    // part 1 is the head
  return geo;
}

function buildDroneBody() {
  const body = eggGeo(DR.R, DR.R * 0.86, 1.1, 16);
  const n0 = body.attributes.position.count;
  const belly = new THREE.SphereGeometry(DR.R * 0.72, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    .translate(0, -DR.R * 0.05, 0);
  const geo = mergeGeometries([body, belly]);
  addColors(geo, (i) => (i < n0 ? 0xd0192b : 0xffc83a));
  body.dispose(); belly.dispose();
  return geo;
}

// four bent legs on one side, joined at the shoulder: one geometry, animated as two groups
function buildDroneLegs(side) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const dz = (i - 1.5) * DR.R * 0.44;
    const knee = DR.R * 1.5, drop = -DR.R * (0.45 + 0.3 * Math.abs(i - 1.5));
    const upper = new THREE.CylinderGeometry(0.022, 0.018, knee, 5, 1)
      .rotateZ(side * Math.PI * 0.34).translate(side * knee * 0.42, 0.02, dz);
    const lower = new THREE.CylinderGeometry(0.018, 0.012, knee * 0.85, 5, 1)
      .rotateZ(-side * Math.PI * 0.3).translate(side * knee * 0.9, drop, dz);
    parts.push(upper, lower);
  }
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return geo;
}

let shared5 = null;
function buildShared5() {
  if (!shared) shared = buildShared();
  const maskTex = canvasTexture(256, (g, S) => drawMaskFace(g, S / 2, S / 2, S * 0.46));
  const brickTex = canvasTexture(256, (g, S) => drawBricks(g, S));
  const ribbonTex = canvasTexture(128, drawRibbonTile);
  ribbonTex.wrapS = ribbonTex.wrapT = THREE.RepeatWrapping;

  const d = {};
  d.bodyGeo = eggGeo(DK.R, DK.hh, DK.sq);
  d.bodyGeo.translate(0, DK_CY, 0);
  d.bodyMat = toonMaterial(0xffffff, {
    shade: 'soft', emissive: 0x1b2f4d,
    rim: { color: 0xbfe6ff, threshold: 0.75, strength: 0.45, soft: 0.2 },
    gloss: { color: 0xffffff, strength: 0.5, threshold: 0.94, soft: 0.03 },
  });
  d.bandGeo = buildCocoonBands(DK.R, DK.hh, DK.sq);
  d.bandMat = toonMaterial(0xeaf2ff, { shade: 'soft', emissive: 0x2a4a72 });
  d.faceGeo = twoSidedDisc(DK.R * 0.6, DK.R * 0.98, DK_CY + DK.hh * 0.32);
  d.faceMat = new THREE.MeshBasicMaterial({ map: maskTex, transparent: true, depthWrite: false, toneMapped: false });
  d.glowMat = new THREE.SpriteMaterial({
    map: shared.web.glowMat.map, color: 0xdff4ff, transparent: true, opacity: 0.8, depthWrite: false,
  });

  const w = {};
  w.slabGeo = new THREE.BoxGeometry(0.66, 0.86, 0.2).translate(0, 0.53, 0);
  w.slabMat = toonMaterial(0xffffff, {
    map: brickTex, shade: 'soft', emissive: 0x2a1c18,
    gloss: { color: 0xffffff, strength: 0.35, threshold: 0.95, soft: 0.04 },
  });
  w.spiderGeo = twoSidedDisc(0.26, 0.1, 0.5);
  w.spiderMat = new THREE.MeshBasicMaterial({
    map: canvasTexture(128, (g, S) => { g.translate(S * 0.06, S * 0.06); drawSpider(g, S * 0.88, '#ffdc40'); }),
    transparent: true, depthWrite: false, toneMapped: false,
  });
  w.strandGeo = new THREE.CylinderGeometry(0.026, 0.026, 1.05, 5, 1).rotateZ(0.42).translate(0.1, 0.56, 0.13);
  w.strandMat = toonMaterial(0xf7fbff, { shade: 'soft', emissive: 0x24507a });
  w.glowMat = new THREE.SpriteMaterial({
    map: shared.web.glowMat.map, color: 0xffd9a0, transparent: true, opacity: 0.8, depthWrite: false,
  });

  const t = {};
  t.bodyGeo = buildDroneBody();
  t.bodyMat = toonMaterial(0xffffff, {
    vertexColors: true, shade: 'soft', emissive: 0x3a0a10,
    gloss: { color: 0xffffff, strength: 0.55, threshold: 0.93, soft: 0.03 },
  });
  t.legGeoL = buildDroneLegs(-1);
  t.legGeoR = buildDroneLegs(1);
  t.legMat = toonMaterial(0xffc83a, { shade: 'soft', emissive: 0x4a3000 });
  t.faceGeo = new THREE.CircleGeometry(DR.R * 0.6, 18).translate(0, 0.01, DR.R * 1.04);
  t.faceMat = d.faceMat;
  t.spoolGeo = new THREE.TorusGeometry(0.085, 0.03, 6, 12).rotateY(Math.PI / 2).translate(-0.02, -0.05, -DR.R * 0.95);
  t.nozzleGeo = new THREE.CylinderGeometry(0.035, 0.06, 0.12, 8, 1).rotateX(-Math.PI / 2).translate(0, -0.04, -DR.R * 1.1);
  t.ribbonGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  t.ribbonMat = new THREE.MeshBasicMaterial({
    map: ribbonTex, transparent: true, depthWrite: false, toneMapped: false,
    side: THREE.DoubleSide, opacity: 0.92,
  });
  t.glowMat = new THREE.SpriteMaterial({
    map: shared.web.glowMat.map, color: 0x9fe8ff, transparent: true, opacity: 0.85, depthWrite: false,
  });

  const p = {};
  p.geo = new THREE.PlaneGeometry(WALL.len, WALL.h, Math.round(WALL.len / 3), 3).rotateY(-Math.PI / 2);
  p.brickTex = brickTex;
  p.dummyBody = buildDummyBody();
  p.dummyFace = twoSidedDisc(0.16, 0.13, 1.36);
  p.dummyBands = (() => {
    const parts = [];
    for (const [y, r, tilt] of [[1.16, 0.25, 0.2], [0.88, 0.27, -0.25], [0.6, 0.17, 0.18], [0.32, 0.15, -0.2]]) {
      parts.push(new THREE.TorusGeometry(r, 0.032, 5, 14).rotateX(Math.PI / 2 + tilt).translate(0, y, 0));
    }
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    return geo;
  })();
  p.dummyBase = new THREE.CircleGeometry(0.42, 18).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
  return { d, w, t, p };
}

// ---------- pickups ----------

export function createDecoyPickup() {
  if (!shared5) shared5 = buildShared5();
  const s = shared5.d;
  const root = new THREE.Group();
  root.name = 'decoy-pickup';
  const spin = new THREE.Group();
  const body = new THREE.Mesh(s.bodyGeo, s.bodyMat);
  addOutline(body, OUTLINE, INK);
  const bands = new THREE.Mesh(s.bandGeo, s.bandMat);
  const face = new THREE.Mesh(s.faceGeo, s.faceMat);
  face.renderOrder = 1;
  spin.add(body, bands, face);
  root.add(spin);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.position.z = -0.35;
  root.add(glow);

  const baseY = 0.06;
  let t = Math.random() * 20;
  const update = (dt) => {
    t += dt;
    spin.rotation.y += dt * 1.35;
    spin.rotation.z = Math.sin(t * 1.9) * 0.09;         // the doll wobbles on its web
    const bob = Math.sin(t * 2.4) * 0.05;
    spin.position.y = baseY + bob;
    glow.position.y = DK_CY + baseY + bob;
    glow.scale.setScalar(1.9 * (1 + 0.1 * Math.sin(t * 4.6)));
  };
  update(0);
  return { root, update };
}

export function createWallPickup() {
  if (!shared5) shared5 = buildShared5();
  const s = shared5.w;
  const root = new THREE.Group();
  root.name = 'wall-pickup';
  const spin = new THREE.Group();
  const slab = new THREE.Mesh(s.slabGeo, s.slabMat);
  addOutline(slab, OUTLINE, INK);
  const spider = new THREE.Mesh(s.spiderGeo, s.spiderMat);
  spider.renderOrder = 1;
  const strand = new THREE.Mesh(s.strandGeo, s.strandMat);
  spin.add(slab, spider, strand);
  root.add(spin);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.position.z = -0.35;
  root.add(glow);

  const baseY = 0.06;
  let t = Math.random() * 20;
  const update = (dt) => {
    t += dt;
    spin.rotation.y += dt * 1.5;
    spin.rotation.x = Math.sin(t * 1.7) * 0.12;
    const bob = Math.sin(t * 2.5) * 0.055;
    spin.position.y = baseY + bob;
    glow.position.y = 0.5 + baseY + bob;
    glow.scale.setScalar(1.9 * (1 + 0.1 * Math.sin(t * 4.1)));
  };
  update(0);
  return { root, update };
}

export function createTracerPickup() {
  if (!shared5) shared5 = buildShared5();
  const s = shared5.t;
  const root = new THREE.Group();
  root.name = 'tracer-pickup';
  const spin = new THREE.Group();
  const pod = droneParts(s);
  pod.position.y = 0.62;
  const strip = new THREE.Mesh(s.ribbonGeo, s.ribbonMat);
  strip.scale.set(1.5, 1, 1.5);
  strip.position.y = 0.1;
  strip.renderOrder = 1;
  spin.add(pod, strip);
  root.add(spin);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 3;
  glow.position.set(0, 0.62, -0.3);
  root.add(glow);

  let t = Math.random() * 20;
  const [legsL, legsR] = pod.userData.legs;
  const spool = pod.userData.spool;
  const update = (dt) => {
    t += dt;
    spin.rotation.y += dt * 1.1;
    const bob = Math.sin(t * 3.1) * 0.05;
    spin.position.y = 0.04 + bob;
    pod.rotation.z = Math.sin(t * 2.2) * 0.08;
    legsL.rotation.z = Math.sin(t * 9) * 0.22;
    legsR.rotation.z = -legsL.rotation.z;
    spool.rotation.y = t * 4;
    strip.scale.x = 1.5 * (1 + 0.06 * Math.sin(t * 5));
    glow.position.y = 0.62 + bob;
    glow.scale.setScalar(1.7 * (1 + 0.12 * Math.sin(t * 4.4)));
  };
  update(0);
  return { root, update };
}

// the drone's parts in one group: body, mask face, web spool, nozzle, two leg groups
function droneParts(s) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(s.bodyGeo, s.bodyMat);
  addOutline(body, OUTLINE, INK);
  const face = new THREE.Mesh(s.faceGeo, s.faceMat);
  face.renderOrder = 1;
  const spool = new THREE.Mesh(s.spoolGeo, s.legMat);
  const nozzle = new THREE.Mesh(s.nozzleGeo, s.legMat);
  const legsL = new THREE.Mesh(s.legGeoL, s.legMat);
  const legsR = new THREE.Mesh(s.legGeoR, s.legMat);
  g.add(body, face, spool, nozzle, legsL, legsR);
  g.userData.legs = [legsL, legsR];
  g.userData.spool = spool;
  return g;
}

// ---------- world props ----------

// The doll Venom takes for Spider-Man: a 1.5 m web cocoon with the mask face, arms stuck out,
// standing on a puddle of web. update() only sways it; powerups/decoy.js tips lean over when used.
export function createDecoyDummy() {
  if (!shared5) shared5 = buildShared5();
  const { d, p } = shared5;
  const root = new THREE.Group();
  root.name = 'decoy-dummy';
  const lean = new THREE.Group();                        // sways and topples around its base
  const body = new THREE.Mesh(p.dummyBody, d.bodyMat);
  addOutline(body, 0.05, INK);
  const bands = new THREE.Mesh(p.dummyBands, d.bandMat);
  const face = new THREE.Mesh(p.dummyFace, d.faceMat);
  face.renderOrder = 1;
  const base = new THREE.Mesh(p.dummyBase, d.bandMat);
  lean.add(body, bands, face, base);
  root.add(lean);
  const glow = new THREE.Sprite(d.glowMat);
  glow.renderOrder = 2;
  glow.position.set(0, 0.9, -0.4);
  glow.scale.setScalar(2.2);
  root.add(glow);

  let t = Math.random() * 10;
  const update = (dt) => {
    t += dt;
    lean.rotation.z = Math.sin(t * 1.3) * 0.05;
    lean.rotation.x = Math.sin(t * 0.9 + 1) * 0.03;
  };
  update(0);
  return { root, update, lean };
}

// The drone that flies ahead of the player: the pickup's body with pedalling legs and a glow
// under the web nozzle. powerups/tracer.js moves root, update() only animates it.
export function createTracerDrone() {
  if (!shared5) shared5 = buildShared5();
  const s = shared5.t;
  const root = new THREE.Group();
  root.name = 'tracer-drone';
  const hover = new THREE.Group();
  const pod = droneParts(s);
  hover.add(pod);
  root.add(hover);
  const glow = new THREE.Sprite(s.glowMat);
  glow.renderOrder = 2;
  glow.scale.setScalar(1.5);
  hover.add(glow);

  let t = Math.random() * 10;
  const [legsL, legsR] = pod.userData.legs;
  const spool = pod.userData.spool;
  const update = (dt) => {
    t += dt;
    hover.position.y = Math.sin(t * 4.2) * 0.06;
    hover.rotation.z = Math.sin(t * 2.6) * 0.09;
    legsL.rotation.z = Math.sin(t * 13) * 0.3;
    legsR.rotation.z = -legsL.rotation.z;
    spool.rotation.y = t * 5;
    glow.scale.setScalar(1.3 + 0.18 * Math.sin(t * 6));
  };
  update(0);
  return { root, update };
}

// One long comic facade beside the track. It never moves: the brick texture's U scrolls, so the
// wall rushes past while the hero runs on it. side: -1 left, +1 right.
export function createWallPanel(side) {
  if (!shared5) shared5 = buildShared5();
  const p = shared5.p;
  const map = p.brickTex.clone();
  map.needsUpdate = true;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(WALL.len / WALL.tile, WALL.h / WALL.tile);
  const root = new THREE.Group();
  root.name = 'wall-panel';
  root.position.set(side * WALL.x, WALL.y0 + WALL.h / 2, -WALL.len / 2 + 9);
  root.scale.x = side;                                   // mirrored for the left side
  const mesh = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({
    map, side: THREE.DoubleSide, toneMapped: false,
  }));
  root.add(mesh);
  root.visible = false;
  let off = 0;
  return {
    root,
    scroll(dz) {
      off -= dz / WALL.tile;                             // the bricks rush past toward the camera
      map.offset.x = off;
    },
  };
}

// The glowing web strip: n flat quads, one per ribbon segment, in a single InstancedMesh.
// seg() lays the segment between two track points, w metres across; show(n) draws the first n.
export function createTracerRibbon(n) {
  if (!shared5) shared5 = buildShared5();
  const s = shared5.t;
  const mesh = new THREE.InstancedMesh(s.ribbonGeo, s.ribbonMat, n);
  mesh.name = 'tracer-ribbon';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.count = 0;
  const map = s.ribbonMat.map;
  map.repeat.set(1, 1);
  const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  let t = 0;
  return {
    root: mesh,
    seg(i, x0, z0, x1, z1, w) {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz) || 1e-4;
      _x.set((dz / len) * w, 0, (-dx / len) * w);
      _y.set(0, 1, 0);
      _z.set(-dx, 0, -dz);
      _m.makeBasis(_x, _y, _z).setPosition((x0 + x1) / 2, 0.14, (z0 + z1) / 2);
      mesh.setMatrixAt(i, _m);
    },
    show(count) {
      mesh.count = Math.max(0, Math.min(n, count));
      mesh.instanceMatrix.needsUpdate = true;
    },
    update(dt) {
      t += dt;
      map.offset.y = -t * 0.55;                          // the trace flows forward
      s.ribbonMat.opacity = 0.86 + 0.1 * Math.sin(t * 5.5);
    },
  };
}
