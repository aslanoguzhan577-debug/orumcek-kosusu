// fx.js (G11) — comic-book effects. Subscribes to game events only; never touches game
// logic or game.state.
//
//   import { initFx } from './fx.js';  initFx(game);   // after game.scene/camera/cameraRig exist
//
// Parts
//   * two pooled THREE.Points systems (normal + additive): dust, sparks, debris, rings,
//     nano swirl. Fixed pools, custom shader (soft AA discs / 4-point stars / squares /
//     rings with an ink outline), no per-frame allocation. 2 draw calls while anything is alive.
//   * a pool of 5 comic text sprites (GÜM! ÇAT! FİŞŞ! ...) with prebuilt canvas textures.
//   * one forward shockwave ring mesh (ironSave) and two additive sole-glow sprites
//     (Örümcek Yayı), both built once and only moved/faded per frame.
//   * DOM layers (created here, styled in ui.css): speed lines, venom vignette, colour flash,
//     black "caught" splash.
// The effects run on their own rAF loop so they keep animating in 'over' mode (game systems
// only update while running). World-space effects scroll with the world only while running.
// prefers-reduced-motion: much weaker shake / flashes, no speed lines.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { events } from './events.js';
import { INK, groundRing, burst, sticker, impactFrame, chunkBurst, puffBurst as eventPuff, sparkBurst as eventSparks, hitStop, edgeLines, ComicMarks, canvasTex, rigOf } from './vfxCore.js';
import { laneX } from './world.js';

const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SHAKE_K = reduceMotion ? 0.25 : 1;
const FLASH_K = reduceMotion ? 0.35 : 1;

const SHAPE = { puff: 0, star: 1, square: 2, ring: 3, flat: 4, streak: 5, zig: 6 };

// ---------- particle system ----------
const VERT = /* glsl */`
attribute vec4 aColor;
attribute float aSize;
attribute float aShape;
attribute float aRot;
uniform float uScale;
varying vec4 vColor;
varying float vShape;
varying float vRot;
void main() {
  vec4 mv = viewMatrix * curveWorld(modelMatrix * vec4(position, 1.0)); // curve.js bend
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aSize * uScale / max(-mv.z, 0.1), 420.0);
  if (aSize <= 0.0 || aColor.a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; }
  vColor = aColor; vShape = aShape; vRot = aRot;
}`;
const FRAG = /* glsl */`
precision mediump float;
uniform float uOutline;
varying vec4 vColor;
varying float vShape;
varying float vRot;
void main() {
  vec2 p0 = gl_PointCoord * 2.0 - 1.0;
  vec2 p = p0;
  float c = cos(vRot), s = sin(vRot);
  p = mat2(c, -s, s, c) * p;
  float edge;
  float ink = 0.0;
  vec3 col = vColor.rgb;
  if (vShape < 0.5) {            // puff
    // cloud-like scalloped disc (lobes rotate with the particle), darker towards the rim
    float lobes = 0.86 + 0.1 * sin(6.0 * atan(p.y, p.x)) + 0.04 * sin(3.0 * atan(p.y, p.x) + 1.0);
    edge = length(p) - lobes;
    ink = smoothstep(-0.2, -0.13, edge) * 0.85;
    col *= mix(1.0, 0.82, smoothstep(-0.55, -0.15, edge));
  } else if (vShape < 1.5) {     // 4-point sparkle
    float k = sqrt(abs(p.x)) + sqrt(abs(p.y));
    edge = (k - 1.0) * 0.5;
    col = mix(vec3(1.0), col, smoothstep(-0.32, -0.05, edge));
  } else if (vShape < 2.5) {     // debris square
    edge = max(abs(p.x), abs(p.y)) - 0.72;
    ink = smoothstep(-0.34, -0.26, edge);
  } else if (vShape < 3.5) {     // ring
    float d = length(p);
    edge = max(d - 0.97, 0.74 - d);
  } else if (vShape < 4.5) {     // flat ground ring (squashed ellipse)
    float d = length(vec2(p0.x, p0.y * 2.6));   // not rotated: stays a flat ellipse
    edge = max(d - 0.97, 0.78 - d);
  } else if (vShape < 5.5) {     // speed streak: tapered line, long axis = local y
    float ax = abs(p.x), ay = abs(p.y);
    edge = max(ax - 0.17 * (1.0 - ay), ay - 1.0);
  } else {                       // spider-sense zigzag: yellow core, white rim, ink outline
    float ay = abs(p.y);
    float zx = (abs(fract(p.y * 1.5 + 0.25) * 2.0 - 1.0) - 0.5) * 0.8;
    float d = abs(p.x - zx) / 2.6;
    float hw = 0.27 * (1.0 - 0.4 * ay);
    edge = max(d - hw, ay - 0.97);
    col = mix(vec3(1.0), col, smoothstep(-0.02, 0.02, hw * 0.5 - d));
    ink = smoothstep(-0.07, -0.03, edge);
  }
  float w = max(fwidth(edge), 0.001);
  float a = clamp(0.5 - edge / w, 0.0, 1.0) * vColor.a;
  if (a <= 0.003) discard;
  col = mix(col, vec3(0.05, 0.05, 0.09), ink * uOutline);
  gl_FragColor = vec4(col, a);
}`;

class Particles {
  constructor(n, { additive, reserved = 0 }) {
    this.n = n;
    this.reserved = reserved;   // indices [0, reserved) are kept for orbiting particles
    this.head = reserved;
    this.dirty = false;
    this.alive = 0;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 4);
    this.size = new Float32Array(n);
    this.shape = new Float32Array(n);
    this.rot = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    this.delay = new Float32Array(n);
    this.grav = new Float32Array(n);
    this.drag = new Float32Array(n);
    this.s0 = new Float32Array(n);
    this.s1 = new Float32Array(n);
    this.a0 = new Float32Array(n);
    this.spin = new Float32Array(n);
    this.scroll = new Uint8Array(n);
    this.mode = new Uint8Array(n);       // 0 free, 1 orbit
    this.orb = new Float32Array(n * 4);  // angle, radius, phase, omega

    const g = new THREE.BufferGeometry();
    const dyn = (arr, k) => new THREE.BufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage);
    this.attrs = [dyn(this.pos, 3), dyn(this.col, 4), dyn(this.size, 1), dyn(this.shape, 1), dyn(this.rot, 1)];
    g.setAttribute('position', this.attrs[0]);
    g.setAttribute('aColor', this.attrs[1]);
    g.setAttribute('aSize', this.attrs[2]);
    g.setAttribute('aShape', this.attrs[3]);
    g.setAttribute('aRot', this.attrs[4]);

    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 }, uOutline: { value: additive ? 0 : 1 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = additive ? 6 : 5;
    this.points.name = additive ? 'fx-additive' : 'fx-normal';
  }

  // Returns the particle index.
  spawn(x, y, z, vx, vy, vz, life, s0, s1, shape, hex, a0 = 1, grav = 0, drag = 0, scroll = true, delay = 0, spin = 0) {
    const i = this.head;
    this.head = this.head + 1 >= this.n ? this.reserved : this.head + 1;
    return this._set(i, x, y, z, vx, vy, vz, life, s0, s1, shape, hex, a0, grav, drag, scroll, delay, spin);
  }

  _set(i, x, y, z, vx, vy, vz, life, s0, s1, shape, hex, a0, grav, drag, scroll, delay, spin) {
    // raw sRGB values: the shader writes them straight to the sRGB framebuffer
    const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
    const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = 0;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.delay[i] = delay;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.s0[i] = s0;
    this.s1[i] = s1;
    this.a0[i] = a0;
    this.size[i] = delay > 0 ? 0 : s0;
    this.shape[i] = shape;
    this.rot[i] = Math.random() * 6.283;
    this.spin[i] = spin;
    this.scroll[i] = scroll ? 1 : 0;
    this.mode[i] = 0;
    this.dirty = true;
    return i;
  }

  kill(i) {
    this.life[i] = 0;
    this.size[i] = 0;
    this.col[i * 4 + 3] = 0;
    this.mode[i] = 0;
    this.dirty = true;
  }

  clear() {
    for (let i = 0; i < this.n; i++) if (this.life[i] > 0) this.kill(i);
  }

  update(dt, dz, px, py, time) {
    let alive = 0;
    const { pos, vel, life, maxLife, col, size } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      alive++;
      const k = i * 3;
      if (this.delay[i] > 0) {
        this.delay[i] -= dt;
        if (this.scroll[i]) pos[k + 2] += dz;
        if (this.delay[i] > 0) continue;
        this.delay[i] = 0;
      }
      let t = 0;
      if (this.mode[i] === 1) {
        // orbiting nano swirl around the player
        const o = i * 4;
        this.orb[o] += this.orb[o + 3] * dt;
        const a = this.orb[o];
        const r = this.orb[o + 1];
        const h = ((this.orb[o + 2] + time * 0.55) % 1) * 1.75;
        pos[k] = px + Math.cos(a) * r;
        pos[k + 1] = py + 0.05 + h;
        pos[k + 2] = Math.sin(a) * r * 0.8;
        const fade = Math.min(1, h / 0.25, (1.75 - h) / 0.35);
        col[i * 4 + 3] = this.a0[i] * Math.max(0, fade);
        size[i] = this.s0[i];
      } else {
        life[i] -= dt;
        if (life[i] <= 0) { this.kill(i); continue; }
        t = 1 - life[i] / maxLife[i];
        const dr = 1 - Math.min(0.95, this.drag[i] * dt);
        vel[k] *= dr; vel[k + 1] = vel[k + 1] * dr - this.grav[i] * dt; vel[k + 2] *= dr;
        pos[k] += vel[k] * dt;
        pos[k + 1] += vel[k + 1] * dt;
        pos[k + 2] += vel[k + 2] * dt + (this.scroll[i] ? dz : 0);
        const e = 1 - (1 - t) * (1 - t);
        size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * e;
        const fadeOut = 1 - t;
        col[i * 4 + 3] = this.a0[i] * Math.min(1, t * 14 + 0.25) * fadeOut * Math.sqrt(fadeOut);
        this.rot[i] += this.spin[i] * dt;
      }
    }
    this.alive = alive;
    this.points.visible = alive > 0;
    if (alive > 0 || this.dirty) {
      for (const a of this.attrs) a.needsUpdate = true;
      this.dirty = alive > 0;
    }
  }
}

// ---------- 18: limb smears ----------
// Spider-Verse motion smears: short ribbons that follow the real hands / feet / chest of the hero
// (so a front flip draws a circle with the feet, a cartwheel a wheel, the web leap a long reach).
// Points are kept relative to the hero (his own rise and fall draws nothing, only the limbs'
// swing does) and each point's ink follows how fast the limb moved there (a slow limb leaves no
// stilt). Hero colour core, white highlight at the head, ink edges, the tail splits into
// dry-brush bristles. All trails share one mesh (1 draw call); points drift back a little.
const SMEAR_VERT = /* glsl */`
attribute vec4 aColor;
attribute vec2 aUv;
varying vec4 vColor;
varying vec2 vUv;
void main() {
  vColor = aColor; vUv = aUv;
  gl_Position = projectionMatrix * viewMatrix * curveWorld(modelMatrix * vec4(position, 1.0));
}`;
const SMEAR_FRAG = /* glsl */`
precision mediump float;
varying vec4 vColor;
varying vec2 vUv;
void main() {
  float s = abs(vUv.y), along = vUv.x;
  // dry-brush tail: the ribbon splits into four bristles that thin out
  float b = fract((vUv.y * 0.5 + 0.5) * 4.0);
  if (along > 0.55 && abs(b - 0.5) > 0.5 - (along - 0.55) * 1.05) discard;
  float w = max(fwidth(s), 0.002);
  float a = clamp((1.0 - s) / w, 0.0, 1.0) * vColor.a;
  if (a < 0.01) discard;
  vec3 col = mix(vec3(1.0), vColor.rgb, smoothstep(0.12, 0.34, s + along * 0.55));
  col = mix(col, vec3(0.11, 0.063, 0.086), smoothstep(0.62, 0.7, s));
  gl_FragColor = vec4(col, a);
}`;

export class Smears {
  constructor(trails, pts) {
    this.P = pts;
    this.list = Array.from({ length: trails }, () => ({ on: false, n: 0, p: new Float32Array(pts * 3), k: new Float32Array(pts), r: 1, g: 1, b: 1, w: 0.08, a: 0, limb: 0 }));
    const V = trails * pts * 2;
    const g = new THREE.BufferGeometry();
    const dyn = (k) => new THREE.BufferAttribute(new Float32Array(V * k), k).setUsage(THREE.DynamicDrawUsage);
    this.pos = dyn(3); this.uv = dyn(2); this.col = dyn(4);
    g.setAttribute('position', this.pos); g.setAttribute('aUv', this.uv); g.setAttribute('aColor', this.col);
    const idx = [];
    for (let v = 0; v < V; v += 2) if ((v / 2) % pts !== pts - 1) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: SMEAR_VERT, fragmentShader: SMEAR_FRAG,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    this.mesh.name = 'fx-smears';
    this.drift = 0.2;       // share of the street speed the old points move back with
  }

  // a free trail (or the faintest one) starts empty and emitting
  start(hex, width, limb, alpha = 1) {
    let t = this.list[0];
    for (const x of this.list) { if (!x.on && x.a <= 0) { t = x; break; } if (x.a < t.a) t = x; }
    t.on = true; t.n = 0; t.w = width; t.limb = limb; t.a = alpha; t.world = false; t.ox = NaN;
    t.r = ((hex >> 16) & 255) / 255; t.g = ((hex >> 8) & 255) / 255; t.b = (hex & 255) / 255;
    return t;
  }

  // newest point (relative to the hero) at the head; older points shift down the ribbon.
  // k (0..1) is how much ink this point gets; by default from the limb's speed since the last one
  push(t, x, y, z, k = -1, dt = 1 / 60) {
    const p = t.p;
    if (k < 0) k = t.n ? Math.min(1, Math.max(0, (Math.hypot(x - p[0], y - p[1], z - p[2]) / Math.max(dt, 1e-3) - 2.2) / 3.5)) : 0;
    p.copyWithin(3, 0, (this.P - 1) * 3);
    t.k.copyWithin(1, 0, this.P - 1);
    p[0] = x; p[1] = y; p[2] = z; t.k[0] = k;
    t.n = Math.min(this.P, t.n + 1);
  }

  clear() { for (const t of this.list) { t.on = false; t.n = 0; t.a = 0; } this.mesh.visible = false; this.mesh.geometry.setDrawRange(0, 0); }

  // ox, oy: the hero's position this frame (points are stored relative to it)
  update(dt, dz, cam, ox = 0, oy = 0) {
    const P = this.P, cx = cam.position.x - ox, cy = cam.position.y - oy, cz = cam.position.z;
    let v = 0, quads = 0;
    for (const t of this.list) {
      if (t.n === 0 || t.a <= 0) continue;
      const p = t.p;
      for (let i = 3; i < t.n * 3; i += 3) p[i + 2] += dz * this.drift;
      if (t.world && t.ox === t.ox) { // world-anchored (lane swoosh): old points stay where they were
        const ddx = ox - t.ox, ddy = oy - t.oy;
        for (let i = t.on ? 3 : 0; i < t.n * 3; i += 3) { p[i] -= ddx; p[i + 1] -= ddy; }
      }
      t.ox = ox; t.oy = oy;
      if (!t.on) { // the tail catches up with the head, then the trail is gone
        this.push(t, p[0], p[1], p[2] + dz * this.drift, t.k[0]);
        t.a -= dt * 5;
        if (t.a <= 0 || t.n < 2) { t.n = 0; continue; }
      }
      if (t.n < 2) continue;
      for (let i = 0; i < P; i++) {
        const j = Math.min(i, t.n - 1) * 3, j0 = Math.max(0, j - 3), j1 = Math.min((t.n - 1) * 3, j + 3);
        const x = p[j], y = p[j + 1], z = p[j + 2];
        const tx = p[j0] - p[j1], ty = p[j0 + 1] - p[j1 + 1], tz = p[j0 + 2] - p[j1 + 2];
        const ex = cx - x, ey = cy - y, ez = cz - z;
        let sx = ty * ez - tz * ey, sy = tz * ex - tx * ez, sz = tx * ey - ty * ex;
        const L = Math.hypot(sx, sy, sz);
        const k = i / (P - 1);
        const ink = t.k[Math.min(i, t.n - 1)];
        const half = i < t.n ? t.w * Math.pow(1 - k, 0.6) * Math.min(1, 0.45 + i * 0.4) * (0.35 + 0.65 * ink) : 0;
        if (L > 1e-6) { sx *= half / L; sy *= half / L; sz *= half / L; } else { sx = half; sy = sz = 0; }
        const a = t.a * ink * Math.min(1, Math.max(0, (3.2 - z) / 2.4));  // never big in front of the lens
        this.pos.setXYZ(v, ox + x + sx, oy + y + sy, z + sz); this.uv.setXY(v, k, 1); this.col.setXYZW(v, t.r, t.g, t.b, a); v++;
        this.pos.setXYZ(v, ox + x - sx, oy + y - sy, z - sz); this.uv.setXY(v, k, -1); this.col.setXYZW(v, t.r, t.g, t.b, a); v++;
      }
      quads += P - 1;
    }
    this.mesh.visible = quads > 0;
    this.mesh.geometry.setDrawRange(0, quads * 6);
    if (quads) this.pos.needsUpdate = this.uv.needsUpdate = this.col.needsUpdate = true;
  }
}

// per hero: [hands, feet] smear colours (shape language: Gwen pink/teal, Miles red + venom yellow ...)
export const HERO_INK = {
  spider: [0xe0262c, 0x2b5cd6], mcu: [0xe0262c, 0x2b5cd6], raimi: [0xc8202f, 0x2448b8],
  gwen: [0xff5fb0, 0x37d2e6], miles: [0xff2a3a, 0xffe14a], kitty: [0xff6fa8, 0xffd23a],
  ironman: [0xd4202c, 0xffc83a], panther: [0x8c5cff, 0xc9ccd4], batman: [0x4a5266, 0xffd23a],
  cap: [0x2f57b5, 0xe0262c], hulk: [0x4caf2e, 0x8b3fb8], iron: [0xffc83a, 0xe0262c],
};
// spider heroes land the superhero way (models/spiderman.js extras.acrobat)
const ACROBATS = { spider: 1, gwen: 1, miles: 1, mcu: 1, raimi: 1 };

// ---------- 18: comic mark sheet (one draw: road decals + small billboards) ----------
export const MARK = { crack: 0, palm: 1, skid: 2, web: 3, star: 4, speed: 5, bracket: 6, glint: 7, paper: 8, photo: 9, burst: 10, ring: 11 };
export function drawMarks(g, W, H) {
  const C = 128, INKC = '#1c1016';
  let seed = 41;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.clearRect(0, 0, W, H);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * C + C / 2, Math.floor(i / 4) * C + C / 2); fn(); g.restore(); };
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const inked = (w = 6) => { g.lineWidth = w; g.strokeStyle = INKC; g.stroke(); g.fillStyle = '#ffffff'; g.fill(); };
  cell(MARK.crack, () => { // ground crack: jagged ink rays from a chipped hole, tapering, some branch
    g.strokeStyle = INKC;
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * 6.283 + rand() * 0.45, r = 8, x = Math.cos(a) * r, y = Math.sin(a) * r;
      const L = 30 + rand() * 26;
      for (let k = 0; k < 4; k++) {
        a += (rand() - 0.5) * 0.8; r += L / 4;
        const nx = Math.cos(a) * r, ny = Math.sin(a) * r;
        g.lineWidth = 4.2 - k * 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        if (k === 1 && rand() < 0.6) {
          const b = a + (rand() < 0.5 ? -0.7 : 0.7);
          g.lineWidth = 2.4; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(b) * 14, ny + Math.sin(b) * 14); g.stroke();
        }
        x = nx; y = ny;
      }
    }
    poly(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, r = 6 + rand() * 4; return [Math.cos(a) * r, Math.sin(a) * r]; }));
    g.fillStyle = INKC; g.fill();
  });
  cell(MARK.palm, () => { // superhero palm smack: splayed glove print inside radial impact dashes
    g.strokeStyle = INKC;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283 + 0.13, r0 = 44 + (i % 2) * 5, r1 = 60;
      g.lineWidth = 4; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke();
    }
    g.beginPath(); g.ellipse(0, 8, 17, 19, 0, 0, 6.283);
    for (const [a, l] of [[-2.55, 22], [-1.95, 30], [-1.57, 33], [-1.2, 30], [-0.65, 22]]) {
      const x0 = Math.cos(a) * 14, y0 = 8 + Math.sin(a) * 16, x1 = Math.cos(a) * (14 + l), y1 = 8 + Math.sin(a) * (16 + l);
      g.moveTo(x1 + 6, y1); g.arc(x1, y1, 6, 0, 6.283); g.moveTo(x0, y0);
      g.lineTo(x1, y1);
    }
    g.lineWidth = 15; g.strokeStyle = INKC; g.stroke();
    g.lineWidth = 8; g.strokeStyle = '#ffffff'; g.stroke();
    g.beginPath(); g.ellipse(0, 8, 14, 16, 0, 0, 6.283); g.fillStyle = '#ffffff'; g.fill();
  });
  cell(MARK.skid, () => { // two tapered rubber streaks, along the cell's height (= along the track)
    g.fillStyle = INKC;
    for (const sx of [-20, 20]) {
      poly([[sx - 7, -60], [sx + 7, -60], [sx + 2.5, 60], [sx - 2.5, 60]]); g.globalAlpha = 0.85; g.fill();
    }
    g.globalAlpha = 1;
  });
  cell(MARK.web, () => { // web splat: eight spokes and three sagging rings, white on ink
    const N = 8, R = 56;
    g.beginPath();
    for (let i = 0; i < N; i++) { const a = (i / N) * 6.283; g.moveTo(0, 0); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
    for (let k = 1; k <= 3; k++) {
      const r = (R * k) / 3.2;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * 6.283, a1 = ((i + 1) / N) * 6.283, am = (a0 + a1) / 2;
        g.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
        g.quadraticCurveTo(Math.cos(am) * r * 0.78, Math.sin(am) * r * 0.78, Math.cos(a1) * r, Math.sin(a1) * r);
      }
    }
    g.lineWidth = 7; g.strokeStyle = INKC; g.stroke();
    g.lineWidth = 3.2; g.strokeStyle = '#ffffff'; g.stroke();
  });
  cell(MARK.star, () => { // dizzy star (tinted yellow at use)
    poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 22 : 54; return [Math.cos(a) * r, Math.sin(a) * r]; }));
    inked(8);
    g.beginPath(); g.ellipse(-12, -14, 8, 4, -0.6, 0, 6.283); g.fillStyle = 'rgba(28,16,22,.18)'; g.fill();
  });
  cell(MARK.speed, () => { // three motion lines, heavy at the right, tails to the left
    for (const [y, l, w] of [[-26, 104, 8], [0, 116, 11], [26, 92, 7]]) {
      poly([[60, y - w], [60, y + w], [60 - l, y + 1], [60 - l, y - 1]]); inked(5);
    }
  });
  cell(MARK.bracket, () => { // emanata: three dashes fanning out to the right
    g.beginPath();
    for (const a of [-0.62, 0, 0.62]) { g.moveTo(-44 + Math.cos(a) * 34, Math.sin(a) * 34); g.lineTo(-44 + Math.cos(a) * 100, Math.sin(a) * 100); }
    g.lineWidth = 13; g.strokeStyle = INKC; g.stroke();
    g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke();
  });
  cell(MARK.glint, () => { // coin glint: soft core, concave 4-point star, thin ring
    const grd = g.createRadialGradient(0, 0, 2, 0, 0, 40);
    grd.addColorStop(0, 'rgba(255,255,255,.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(-40, -40, 80, 80);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.283, b = a + Math.PI / 4;
      g.lineTo(Math.cos(a) * 60, Math.sin(a) * 60); g.lineTo(Math.cos(b) * 9, Math.sin(b) * 9);
    }
    g.closePath(); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.arc(0, 0, 30, 0, 6.283); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
  });
  cell(MARK.paper, () => { // a torn Bugle page: masthead band, two text columns, a photo box
    g.rotate(-0.05);
    poly([[-38, -52], [38, -52], [40, 50], [10, 46], [-6, 52], [-38, 49]]);
    g.fillStyle = '#f4f1e6'; g.fill(); g.lineWidth = 4; g.strokeStyle = INKC; g.stroke();
    g.fillStyle = INKC; g.fillRect(-32, -45, 64, 13);
    g.fillStyle = '#e0262c'; g.fillRect(-32, -28, 30, 22);
    g.fillStyle = 'rgba(28,16,22,.42)';
    for (let i = 0; i < 7; i++) {
      g.fillRect(2, -27 + i * 6, 29 - (i % 3) * 5, 2.6);
      if (i > 3) g.fillRect(-32, -27 + i * 6, 30 - (i % 2) * 7, 2.6);
    }
    for (let i = 0; i < 4; i++) g.fillRect(-32 + (i % 2) * 34, 22 + (i >> 1) * 7, 26, 2.6);
  });
  cell(MARK.photo, () => { // instant photo: white frame, dusk sky over the skyline, a red-blue swinger
    g.rotate(0.06);
    g.fillStyle = '#ffffff'; g.fillRect(-44, -54, 88, 108); g.lineWidth = 4; g.strokeStyle = INKC; g.strokeRect(-44, -54, 88, 108);
    const sky = g.createLinearGradient(0, -46, 0, 22);
    sky.addColorStop(0, '#3b6fd6'); sky.addColorStop(1, '#ffb36b');
    g.fillStyle = sky; g.fillRect(-36, -46, 72, 68);
    g.fillStyle = '#2a2440';
    for (const [x, w, h] of [[-36, 12, 30], [-24, 10, 44], [-14, 14, 24], [0, 9, 52], [9, 13, 34], [22, 14, 40]]) g.fillRect(x, 22 - h, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(14, -46); g.lineTo(2, -18); g.stroke();
    g.fillStyle = '#e0262c'; g.beginPath(); g.arc(1, -16, 5, 0, 6.283); g.fill();
    g.fillStyle = '#2b5cd6'; g.fillRect(-3, -12, 7, 9);
    g.strokeStyle = INKC; g.lineWidth = 3; g.strokeRect(-36, -46, 72, 68);
  });
  cell(MARK.burst, () => { // comic impact star
    poly(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * 6.283, r = i % 2 ? 26 + rand() * 6 : 50 + rand() * 10; return [Math.cos(a) * r, Math.sin(a) * r]; }));
    inked(7);
  });
  cell(MARK.ring, () => {
    g.beginPath(); g.arc(0, 0, 52, 0, 6.283);
    g.lineWidth = 11; g.strokeStyle = INKC; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.stroke();
  });
}

// ---------- comic text sprites ----------
const WORDS = {
  tiktik:{ t: 'TIK TIK', burst: null,     fill: '#ffffff', stroke: '#6b7280' },
  aaa:   { t: 'AAAA!',  bubble: true,    fill: '#e0262c' },
  cank:  { t: 'ÇANK!',  burst: '#d8dde6', fill: '#b01a20' },
  gum:   { t: 'GÜM!',   burst: '#ffd23a', fill: '#e0262c' },
  cat:   { t: 'ÇAT!',   burst: '#ffffff', fill: '#1a3cb0' },
  bam:   { t: 'BAM!',   burst: '#ff9f1c', fill: '#ffffff' },
  pat:   { t: 'PAT!',   burst: '#ffffff', fill: '#e0262c' },
  fiss:  { t: 'FİŞŞ!',  burst: null,      fill: '#ffffff', stroke: '#1a3cb0' },
  parca: { t: 'PARAMPARÇA!', burst: '#ff9f1c', fill: '#ffffff' },
  nano:  { t: 'NANO!',  burst: '#ffd23a', fill: '#1a3cb0' },
  hop:   { t: 'HOP!',   burst: null,      fill: '#ffe14a', stroke: '#e0262c' },
  his:   { t: 'HİS!',   burst: '#ffe14a', fill: '#d0192b' },
  smash: { t: 'SMASH!', burst: '#39ff14', fill: '#0a3d00' },
  venom: { t: 'VENOM BLAST!', burst: '#ffcc00', fill: '#ff3300' },
  gong:  { t: 'GONG!',  burst: '#38d5ff', fill: '#0e3a9c' },
  manset: { t: 'x2 MANŞET!', paper: true, fill: '#12161f' },
  plus1: { t: '+1', burst: '#16e0c6', fill: '#ffffff' },
  ham:   { t: 'HAM!',   burst: '#ffffff', fill: '#1b1622' },  // 19 Ağ Kuklası: Venom bites the cocoon
  // 14 near-miss style (near-miss.js): calm blue/cream, no flashing colours
  fiuu:  { t: 'FİUU!',  burst: null,      fill: '#ffffff', stroke: '#1a3cb0' },
  kil:   { t: 'KIL PAYI!', burst: '#fdf7e6', fill: '#1a3cb0' },
  vizz:  { t: 'VIZZ!',  burst: null,      fill: '#bfeaff', stroke: '#12161f' },
  ustuste: { t: 'ÜST ÜSTE!', burst: '#ffd23a', fill: '#1a3cb0' },
  usta:  { t: 'STİL USTASI!', burst: '#ffd23a', fill: '#e0262c' },
  gectin: { t: 'GEÇTİN!', burst: '#bfeaff', fill: '#1a3cb0' }, // 14 ghost race: outran the ghost
};
// Flaş Fotoğraf'ın üç kademesi (game.mult.run = 5 / 6 / 7): "xN" diyafon sticker'ı
for (let b = 5; b <= 7; b++) WORDS['x' + b] = { t: 'x' + b, shutter: true, fill: '#e0262c' };
const FONT = "'Bangers', Impact, 'Arial Black', sans-serif";

function drawWord(canvas, def, seed) {
  const W = canvas.width, H = canvas.height;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  let rnd = seed;
  const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
  if (def.bubble) {
    // wobbly speech bubble with a tail at the lower left (towards the speaker)
    const cx = W / 2, cy = H * 0.42, n = 36;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = 0.96 + 0.04 * Math.sin(a * 5 + 1) + (rand() - 0.5) * 0.02;
      const x = cx + Math.cos(a) * rr * W * 0.46;
      const y = cy + Math.sin(a) * rr * H * 0.36;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.moveTo(W * 0.3, H * 0.66);
    g.lineTo(W * 0.1, H * 0.95);
    g.lineTo(W * 0.46, H * 0.74);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#0d0d14';
    g.lineWidth = 16;
    g.fill('nonzero');
    g.stroke();
    // hide the stroke where the tail joins the bubble
    g.beginPath();
    g.moveTo(W * 0.32, H * 0.67);
    g.lineTo(W * 0.14, H * 0.9);
    g.lineTo(W * 0.43, H * 0.73);
    g.closePath();
    g.fill();
  }
  if (def.burst) {
    const cx = W / 2, cy = H / 2, n = 20;
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const outer = i % 2 === 0;
      const rr = outer ? (0.9 + rand() * 0.1) : 0.62 + rand() * 0.06;
      const x = cx + Math.cos(a) * rr * W * 0.5;
      const y = cy + Math.sin(a) * rr * H * 0.5;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fillStyle = def.burst;
    g.strokeStyle = '#0d0d14';
    g.lineWidth = 16;
    g.fill();
    g.stroke();
  }
  if (def.paper) {
    // katlanmış gazete sayfası: Künye bandı + gri yazı satırları
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(-0.06);
    const w = W * 0.84, h = H * 0.68;
    g.fillStyle = '#f4f1e6';
    g.strokeStyle = '#0d0d14';
    g.lineWidth = 14;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#0d0d14';
    g.fillRect(-w / 2 + 14, -h / 2 + 14, w - 28, h * 0.15);
    g.fillStyle = 'rgba(13,13,20,.3)';
    for (let i = 0; i < 6; i++) {
      const lw = (i % 3 === 2 ? 0.34 : 0.52) * w;
      g.fillRect(-w / 2 + 20, -h / 2 + h * 0.56 + i * (h * 0.07), lw, h * 0.03);
      g.fillRect(w / 2 - 20 - lw, -h / 2 + h * 0.56 + i * (h * 0.07), lw, h * 0.03);
    }
    g.restore();
  }
  if (def.shutter) {
    // fotoğraf makinesi diyafonu: mürekkep halka + kapanan altı kanat
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.42;
    g.beginPath(); g.arc(cx, cy, R, 0, 6.283);
    g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 14; g.strokeStyle = '#0d0d14'; g.stroke();
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + 0.55;
      g.moveTo(cx + Math.cos(a) * R * 0.3, cy + Math.sin(a) * R * 0.3);
      g.lineTo(cx + Math.cos(a + 1.05) * R * 0.95, cy + Math.sin(a + 1.05) * R * 0.95);
    }
    g.lineWidth = 10; g.strokeStyle = '#c9ccd4'; g.stroke();
    g.lineWidth = 8; g.strokeStyle = '#0d0d14';
    g.strokeRect(-W * 0.02, cy - R * 0.1, W * 0.04, R * 0.2);
  }
  let size = def.burst || def.paper || def.shutter ? 150 : 170;
  const maxW = W * (def.bubble ? 0.78 : def.burst ? 0.62 : def.paper ? 0.74 : def.shutter ? 0.5 : 0.9);
  g.font = `${size}px ${FONT}`;
  const w = g.measureText(def.t).width;
  if (w > maxW) { size = Math.floor(size * maxW / w); g.font = `${size}px ${FONT}`; }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(W / 2, (def.bubble ? H * 0.42 : H / 2) + size * 0.04);
  g.rotate(-0.08);
  g.lineWidth = Math.max(10, size * 0.14);
  g.strokeStyle = def.stroke || '#0d0d14';
  g.strokeText(def.t, 0, 0);
  if (def.stroke) { // double stroke: ink outside, colour inside
    g.lineWidth = Math.max(10, size * 0.14) * 1.9;
    g.strokeStyle = '#0d0d14';
    g.globalCompositeOperation = 'destination-over';
    g.strokeText(def.t, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }
  g.fillStyle = def.fill;
  g.fillText(def.t, 0, 0);
  g.restore();
}

// ---------- DOM layers ----------
// Pre-rendered speed-line image (tapered wedges from the screen edge inwards, centre clear).
function makeSpeedLines() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.translate(S / 2, S / 2);
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2;
    const r0 = S * (0.3 + rand() * 0.14);
    const r1 = S * (0.62 + rand() * 0.1);
    const w = 0.012 + rand() * 0.03;
    g.fillStyle = `rgba(255,255,255,${0.45 + rand() * 0.5})`;
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a - w) * r1, Math.sin(a - w) * r1);
    g.lineTo(Math.cos(a + w) * r1, Math.sin(a + w) * r1);
    g.closePath();
    g.fill();
  }
  return c.toDataURL('image/png');
}

// Örümcek Yayı: ağ desenli taban parıltısı — bir kez çizilir, iki sprite aynı dokuyu kullanır.
function makeSoleCanvas() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const C = S / 2, N = 8, R = C * 0.92;
  const grd = g.createRadialGradient(C, C, 2, C, C, C);
  grd.addColorStop(0, 'rgba(255,255,255,.95)');
  grd.addColorStop(0.4, 'rgba(150,225,255,.5)');
  grd.addColorStop(0.75, 'rgba(224,38,44,.26)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = 2.6;
  g.lineJoin = 'round';
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.283;
    g.beginPath(); g.moveTo(C, C); g.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R); g.stroke();
  }
  for (let k = 1; k <= 3; k++) {
    const r = (R * k) / 3.3;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * 6.283, a1 = ((i + 1) / N) * 6.283, sag = r * 0.8;
      g.beginPath();
      g.moveTo(C + Math.cos(a0) * r, C + Math.sin(a0) * r);
      g.quadraticCurveTo(C + Math.cos((a0 + a1) / 2) * sag, C + Math.sin((a0 + a1) / 2) * sag,
        C + Math.cos(a1) * r, C + Math.sin(a1) * r);
      g.stroke();
    }
  }
  return c;
}

function el(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}

function createDom() {
  const ui = document.getElementById('ui') || document.body;
  const root = el('div', 'fx');
  root.setAttribute('aria-hidden', 'true');
  const speed = el('div', 'fx-speed', root);
  const venom = el('div', 'fx-venom', root);
  const flash = el('div', 'fx-flash', root);
  const splash = el('div', 'fx-splash', root);
  const blobs = [[18, 30, .00], [78, 22, .05], [50, 55, .10], [12, 78, .14], [88, 72, .18], [50, 12, .22], [30, 95, .26]];
  for (const [x, y, d] of blobs) {
    const b = el('i', '', splash);
    b.style.left = x + '%';
    b.style.top = y + '%';
    b.style.setProperty('--d', d + 's');
    b.style.setProperty('--r', (Math.random() * 60 - 30) + 'deg');
  }
  speed.style.backgroundImage = `url(${makeSpeedLines()})`;
  speed.hidden = venom.hidden = splash.hidden = true;
  if (ui.firstChild) ui.insertBefore(root, ui.firstChild); else ui.appendChild(root);
  return { root, speed, venom, flash, splash };
}

// ---------- init ----------
export function initFx(game) {
  const scene = game.scene;
  const camera = game.camera;
  const dom = createDom();

  const normal = new Particles(360, { additive: false });
  const glow = new Particles(300, { additive: true, reserved: 28 });
  scene.add(normal.points, glow.points);
  const systems = [normal, glow];

  // 18: limb smears (1 draw) + comic mark sheet (1 draw), both built here and only refilled
  const smears = new Smears(8, 12);
  scene.add(smears.mesh);
  const marksTex = canvasTex(512, 384, drawMarks);
  const marks = new ComicMarks(scene, marksTex, 4, 3, 96);
  marks.mesh.name = 'fx-marks';
  // joints of every pre-built hero (rigOf walks the model once; never during a run)
  const rigs = new Map();
  for (const m of [...Object.values(game.skins || {}), game.iron && game.iron.ironModel]) if (m) rigs.set(m, rigOf(m));
  const rigNow = () => {
    const m = player().model;
    if (!rigs.has(m)) rigs.set(m, rigOf(m));
    return rigs.get(m);
  };
  const LIMB = { handR: 0, handL: 1, footR: 2, footL: 3, chest: 4 };
  // world position of a limb (fist / boot / chest) of the shown hero; false without a rig
  function limb(i, out) {
    const r = rigNow();
    if (!r) return false;
    const o = i === 0 ? r.hand : i === 1 ? r.elbowL : i === 2 ? r.kneeR : i === 3 ? r.kneeL : r.spine;
    o.updateWorldMatrix(true, false);
    if (i === 0) out.set(0, 0, 0); else if (i === 1) out.set(0, -0.17, 0); else if (i < 4) out.set(0, -0.2, 0); else out.set(0, 0.18, 0);
    o.localToWorld(out);
    return true;
  }
  const heroInk = () => HERO_INK[game.state.ironTime > 0 ? 'iron' : game.skin] || HERO_INK.spider;

  // ----- text sprites -----
  const wordTex = {};
  const buildTextures = () => {
    let seed = 7;
    for (const key in WORDS) {
      let tex = wordTex[key];
      if (!tex) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 384;
        tex = wordTex[key] = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
      }
      drawWord(tex.image, WORDS[key], seed += 977);
      tex.needsUpdate = true;
    }
  };
  buildTextures();
  if (document.fonts && document.fonts.load) {
    document.fonts.load("64px 'Bangers'", 'GÜMÇŞİ').then(buildTextures, () => {});
  }

  const texts = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.SpriteMaterial({ map: wordTex.pat, transparent: true, depthTest: false, depthWrite: false, fog: false });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    sprite.renderOrder = 10;
    sprite.name = 'fx-text';
    scene.add(sprite);
    texts.push({ sprite, active: false, t: 0, life: 0.8, baseW: 1, aspect: 0.75, scroll: true, vy: 0 });
  }
  let textHead = 0;
  const _v = new THREE.Vector3();
  function showText(key, x, y, z, widthFrac, life = 0.8, scroll = true, wobble = false, spin = false) {
    const s = texts[textHead];
    textHead = (textHead + 1) % texts.length;
    s.sprite.material.map = wordTex[key];
    s.rot0 = wobble ? 0 : (Math.random() - 0.5) * 0.35;
    s.wobble = wobble;
    s.spin = spin;
    s.sprite.material.rotation = s.rot0;
    s.sprite.position.set(x, y, z);
    // size relative to what the camera sees at that distance, so it fits any screen
    _v.set(x, y, z);
    const dist = camera.position.distanceTo(_v);
    const visW = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect;
    const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    s.baseW = Math.min(visW * widthFrac, visH * 0.45, 7);
    s.aspect = 0.75;
    // keep the (popped-up) sprite inside the screen: slide it along the camera's right vector
    _v.set(x, y, z).project(camera);
    const over = Math.abs(_v.x) + (s.baseW * 1.3) / visW - 0.97;
    if (over > 0) {
      _cr.setFromMatrixColumn(camera.matrixWorld, 0);
      s.sprite.position.addScaledVector(_cr, -Math.sign(_v.x) * over * visW * 0.5);
    }
    s.t = 0; s.life = life; s.scroll = scroll; s.active = true; s.calm = false;
    s.sprite.visible = true;
    s.sprite.material.opacity = 1;
    s.sprite.scale.set(0.01, 0.01, 1);
    return s;
  }

  // ----- shockwave ring (ironSave) -----
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffc83a, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 56), ringMat);
  ring.visible = false;
  ring.renderOrder = 7;
  ring.frustumCulled = false;
  scene.add(ring);
  let ringT = -1;
  const RING_TIME = 0.65;

  // ----- Örümcek Yayı: ağ desenli taban parıltısı (tek doku, iki sprite, hiç yeniden çizilmez) -----
  const soleTex = new THREE.CanvasTexture(makeSoleCanvas());
  soleTex.colorSpace = THREE.SRGBColorSpace;
  const soles = [];
  for (const dx of [-0.2, 0.2]) {
    const mat = new THREE.SpriteMaterial({
      map: soleTex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false, opacity: 0,
    });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    sp.renderOrder = 4;
    sp.name = 'fx-sole';
    scene.add(sp);
    soles.push({ sprite: sp, dx });
  }
  let springActive = false;
  let soleBoost = 0;      // set on take-off, decays: the glow flashes brighter with each jump
  let lastBoingMs = -1e9;

  // ----- DOM helpers -----
  const flashColors = {
    gold: 'radial-gradient(circle at 50% 55%, rgba(255,240,150,.95), rgba(255,170,30,.8) 40%, rgba(224,38,44,.75))',
    white: 'radial-gradient(circle, rgba(255,255,255,.9), rgba(255,255,255,.55))',
    red: 'radial-gradient(circle, rgba(255,60,60,.7), rgba(120,0,10,.7))',
    sense: 'radial-gradient(circle at 50% 55%, rgba(255,225,60,0) 36%, rgba(255,225,50,.6) 72%, rgba(255,200,0,.9))',
    green: 'radial-gradient(circle at 50% 55%, rgba(60,255,40,.9), rgba(20,180,10,.7) 40%, rgba(5,60,5,.8))',
    cyan: 'radial-gradient(circle at 50% 55%, rgba(180,250,255,.9), rgba(0,210,255,.7) 40%, rgba(10,50,140,.8))',
    electric: 'radial-gradient(circle at 50% 55%, rgba(255,255,220,.95), rgba(255,200,20,.85) 35%, rgba(255,80,0,.75))',
  };
  function flash(kind, alpha, ms) {
    const f = dom.flash;
    f.style.background = flashColors[kind];
    if (f.animate) {
      f.animate([{ opacity: 0 }, { opacity: alpha * FLASH_K, offset: 0.18 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
    }
  }
  let splashTimer = 0;
  function splashOn() {
    clearTimeout(splashTimer);
    dom.splash.hidden = false;
    dom.splash.classList.remove('on', 'off');
    void dom.splash.offsetWidth;
    dom.splash.classList.add('on');
  }
  function splashOff() {
    if (dom.splash.hidden) return;
    dom.splash.classList.remove('on');
    dom.splash.classList.add('off');
    clearTimeout(splashTimer);
    splashTimer = setTimeout(() => { dom.splash.hidden = true; dom.splash.classList.remove('off'); }, 320);
  }
  const shake = (s, sec) => {
    if (game.cameraRig && game.cameraRig.shake) game.cameraRig.shake(s * SHAKE_K, sec);
  };

  // ----- helpers -----
  const rnd = (a, b) => a + Math.random() * (b - a);
  const player = () => game.player;
  const floorY = () => (player().floorY || 0);
  const num = (v, d) => (Number.isFinite(v) ? v : d);

  function posOf(d, fallbackY) {
    const p = d && d.position;
    const pl = player();
    return {
      x: num(p && p.x, pl.x),
      y: num(p && p.y, pl.y + fallbackY),
      z: num(p && p.z, 0),
    };
  }

  function puffBurst(x, y, z, n, hex, spread, up, s0, s1, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(0.4, 1) * spread;
      normal.spawn(x + rnd(-0.1, 0.1), y, z + rnd(-0.1, 0.1),
        Math.cos(a) * sp, rnd(0.2, 1) * up, Math.sin(a) * sp * 0.6,
        rnd(life * 0.7, life), s0, s1, SHAPE.puff, hex, 0.95, -0.6, 3.2, true);
    }
  }
  function sparkBurst(sys, x, y, z, n, colors, speed, size, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(0.5, 1) * speed;
      sys.spawn(x, y, z, Math.cos(a) * sp, Math.sin(a) * sp + speed * 0.25, rnd(-0.4, 0.4) * sp,
        rnd(life * 0.6, life), size, size * 0.15, SHAPE.star, colors[i % colors.length], 1, 0, 3, true, 0, rnd(-6, 6));
    }
  }
  function debris(x, y, z, n, delay) {
    const cols = [0x5d5a62, 0x8d8f98, 0xe0262c, 0xf2f2f2, 0x2b2b33, 0xffb52e];
    for (let i = 0; i < n; i++) {
      normal.spawn(x + rnd(-0.4, 0.4), y + rnd(0, 0.8), z + rnd(-0.3, 0.3),
        rnd(-4.5, 4.5), rnd(2, 7), rnd(-3, 2),
        rnd(0.7, 1.2), rnd(0.18, 0.34), 0.1, SHAPE.square, cols[(Math.random() * cols.length) | 0],
        1, 16, 0.6, true, delay, rnd(-12, 12));
    }
  }

  // ----- event handlers -----
  let slideAcc = 0;
  let slideStreakAcc = 0;
  let slideT = 0, slideMarkAcc = 0, slideKind = -1;   // 18: 0 crouch-skate, 1 web-surf, 2 belly dive
  const slideTrails = [null, null];
  let laneTrail = null, laneStopAt = -1;
  const dizzy = [null, null, null];
  let dizzyUntil = -1;
  let simTime = 0;
  let ironActive = false;

  // detail.quiet: a hero special drew its own effect, only the sound plays (vfxCore sfx())
  const on = (name, fn) => events.addEventListener(name, (e) => { if (!e.detail || !e.detail.quiet) fn(e.detail || {}); });

  // M8: delayed effects share the paused FX clock.
  let rowLinesOff = -1, goblinHahaAt = -1, blastAt = -1, blastZ = Infinity;
  on('rowPass', (d) => {
    const pl = player();
    if (d.type === 'gap') showText('hop', pl.x, pl.y + 2.1, -1, 0.22);
    else if (d.type === 'gate') eventSparks({ x: pl.x, y: 1.0, z: 0 }, { n: 5, speed: 5, colors: [0xff2d2d, 0xffffff], up: 0.1 });
    else if (d.type === 'girder') { edgeLines(0.8); rowLinesOff = simTime + 0.25; }
  });
  on('ghostPassed', () => {
    const pl = player();
    const s = showText('gectin', pl.x + (pl.x > 0.3 ? -1.3 : 1.3), pl.y + 2.1, 0, 0.24, 1.0, true);
    s.calm = reduceMotion;
  });
  on('gapPatch', (d) => {
    showText('cank', 0, 1.8, d.position.z, 0.3);
    eventSparks({ x: 0, y: 0.2, z: d.position.z }, { n: 16, speed: 8, colors: [0xffc93c, 0xffffff], flat: 1 });
  });
  on('strikeSlam', (d) => {
    for (const lane of d.lanes) {
      const q = { x: laneX(lane), y: 0.1, z: -3 };
      chunkBurst(q, { n: 8, force: 7, size: 0.22, colors: [0x6f6a64, 0x3a3d45, 0x14141b] });
      eventPuff(q, { n: 6, ring: true, radius: 0.7, size: 0.5 });
      groundRing(q, { r0: 0.3, r1: 2.6, width: 0.4, life: 0.3, color: 0x14141b, edge: 0xff1f3d, scroll: true });
    }
    shake(0.18, 0.2);
    const x = laneX(d.lanes[0]);
    sticker('slak', { x: x + (x > 0.5 ? -1.3 : 1.3), y: 1.7, z: -2.5 }, { width: 0.3, life: 0.5 });
  });
  on('strikeHit', (d) => {
    hitStop(0.06); impactFrame({ at: d.position, bg: 0x14141b, dot: 0x3a0d16, line: 0xff1f3d }); flash('white', 0.3, 160);
  });
  on('eventDodge', (d) => eventSparks(d.position, { n: 4, speed: 4, colors: [0xffc700, 0xffffff], up: 0.8 }));
  on('bombLand', (d) => eventPuff(d.position, { n: 3, size: 0.3, rise: 0.6, scroll: true }));
  on('bombBlast', (d) => {
    burst('glow', d.position, { color: 0xff9a2e, size: 1.2, grow: 4, life: 0.25, additive: true });
    chunkBurst(d.position, { n: 10, force: 9, size: 0.24, colors: [0xff7a1a, 0xe2600f, 0x3da12e, 0x22242a] });
    eventPuff(d.position, { n: 6, size: 0.6, colors: [0x55505a, 0x8d8880] });
    shake(0.2, 0.25);
    if (blastAt !== simTime || blastZ !== d.position.z) sticker('boom', { x: d.position.x, y: 2.0, z: -1.5 }, { width: 0.32, life: 0.5 });
    blastAt = simTime; blastZ = d.position.z;
  });
  on('eventStart', (d) => {
    if (d.kind === 'venom') shake(0.25, 0.5);
    else { flash('green', 0.25, 200); goblinHahaAt = simTime + 1.5; }
  });
  on('eventEnd', () => { goblinHahaAt = -1; });
  on('eventReward', (d) => {
    eventSparks(d.position, { n: d.clean ? 30 : 16, speed: 7, colors: [0xffc700, 0xffe94a, 0xffffff], up: 1 });
    if (d.clean && d.kind === 'venom') {
      const p = { x: game.chaser.x, y: 1.2, z: game.chaser.gap };
      showText('gum', p.x, p.y, p.z, 0.3); eventPuff(p);
    } else if (d.clean && d.kind === 'goblin' && game.roadEvents?.art.goblin) {
      sticker('thwip', game.roadEvents.art.goblin.root.position, { width: 0.4, life: 0.8 });
    }
  });
  function updateEventFx() {
    if (rowLinesOff >= 0 && simTime >= rowLinesOff) { edgeLines(0); rowLinesOff = -1; }
    if (goblinHahaAt >= 0 && simTime >= goblinHahaAt) {
      const root = game.roadEvents?.art.goblin?.root;
      if (root?.visible) sticker('haha', root.position, { width: 0.4, life: 0.9 });
      goblinHahaAt = -1;
    }
  }

  // 18 "TING": a white glint snaps open and turns a quarter, gold sparks spray up. Coins taken
  // in a row build a chain: the glint grows a little each step, every 10th rings a gold halo.
  let coinChain = 0, lastCoinT = -1;
  on('coin', (d) => {
    const p = posOf(d, 1);
    coinChain = simTime - lastCoinT < 0.45 ? coinChain + 1 : 1;
    lastCoinT = simTime;
    const step = Math.min(coinChain, 10) / 10;
    sparkBurst(glow, p.x, p.y, p.z, 6, [0xffd23a, 0xffffff, 0xffb52e], 3.2 + step, 0.34, 0.42);
    const m = marks.stamp(MARK.glint, p.x, p.y + 0.15, p.z + 0.05, 0.3 + step * 0.16, 0.3 + step * 0.16, 0.18);
    m.growX = m.growY = 1.7; m.spin = (coinChain % 2 ? 1 : -1) * 4.5; m.scroll = true;
    m.r = 1; m.g = 0.96; m.b = 0.72;
    if (coinChain % 10 === 0) {
      const r = marks.stamp(MARK.ring, p.x, p.y, p.z, 0.6, 0.6, 0.32);
      r.growX = r.growY = 4.2; r.scroll = true; r.r = 1; r.g = 0.82; r.b = 0.23;
      sparkBurst(glow, p.x, p.y, p.z, Math.round(10 * rm), [0xffd23a, 0xfff2a0, 0xffffff], 5.5, 0.42, 0.5);
    }
  });

  // 14 "KIL PAYI!": the word sits over the dodged obstacle beside the player's head, low on the
  // screen where nothing is coming; a gap keeps its own HOP! (rowPass) and only adds the sting.
  // 18: the graze itself shows: emanata dashes fan out of the obstacle side, a white zip line
  // races past along it; a combo turns them gold (2+) and adds a red impact star (4+).
  const NEAR_WORDS = ['fiuu', 'kil', 'vizz'];
  let nearWord = 0;
  on('nearMiss', (d) => {
    const pl = player(), side = d.side || (pl.x > 0.3 ? -1 : 1);
    const gold = d.combo >= 2, top = d.combo >= 4;
    for (let k = 0; k < (reduceMotion ? 1 : 2); k++) {
      const m = marks.stamp(MARK.bracket, pl.x + side * (0.55 + k * 0.08), pl.y + 0.75 + k * 0.55, 0.15, 0.6, 0.6, 0.34);
      m.angle = side > 0 ? (k ? 0.35 : -0.2) : Math.PI - (k ? 0.35 : -0.2);
      m.growX = m.growY = 1.35; m.delay = k * 0.035;
      if (gold) { m.r = 1; m.g = 0.83; m.b = 0.23; }
      if (top) { m.r = 1; m.g = 0.35; m.b = 0.3; }
    }
    if (!reduceMotion) {
      for (let k = 0; k < 3; k++) streak(pl.x + side * rnd(0.45, 0.8), pl.y + rnd(0.3, 1.6), rnd(-0.8, 0), 0, 16, rnd(1.6, 2.4), 0.2, 0.75, false);
    }
    if (top) {
      const m = marks.stamp(MARK.burst, pl.x + side * 1.25, pl.y + 1.9, 0.1, 1.05, 1.05, 0.3);
      m.r = 1; m.g = 0.24; m.b = 0.2; m.alpha = 0.85; m.growX = m.growY = 1.45; m.spin = side * 1.2;
      glow.spawn(pl.x, pl.y + 1, 0.1, 0, 0, 0, 0.3, 0.6, 3.2, SHAPE.ring, 0xffd23a, 0.85, 0, 0, true);
    }
    if (d.type === 'gap') return;
    const key = d.combo >= 4 ? 'usta' : d.combo >= 2 ? 'ustuste' : NEAR_WORDS[nearWord++ % NEAR_WORDS.length];
    const s = showText(key, pl.x + side * 1.25, pl.y + 1.9, 0.2, d.combo >= 4 ? 0.26 : 0.22, 0.75, true);
    s.calm = reduceMotion;
  });

  // ----- jump / land / slide -----
  // Streaks are tapered lines (shape 'streak'); rot 0 = vertical, PI/2 = horizontal.
  const dustCol = 0xe9e3d6;
  const chunkCols = [0x6b5a48, 0x4d4a50, 0xa08a66, 0xd6c9aa];
  let airMaxY = 0;
  let lastHopMs = -1e9;
  const metalCols = [0xffd23a, 0xffffff, 0xd8dde6, 0xffb52e];
  const rm = reduceMotion ? 0.5 : 1;

  function streak(x, y, z, vy, vz, len, life, a, horizontal) {
    const i = normal.spawn(x, y, z, 0, vy, vz, life, len, len * 0.8, SHAPE.streak, 0xf6fbff, a, 0, 0, true);
    normal.rot[i] = horizontal ? Math.PI / 2 : 0;
    normal.spin[i] = 0;
  }
  function chunks(x, y, z, n, spread, up, back) {
    for (let i = 0; i < n; i++) {
      normal.spawn(x + rnd(-0.3, 0.3), y, z + rnd(0, 0.3),
        rnd(-1, 1) * spread, rnd(0.4, 1) * up, rnd(0.2, 1) * back,
        rnd(0.35, 0.6), rnd(0.16, 0.28), 0.08, SHAPE.square, chunkCols[(Math.random() * 4) | 0],
        1, 22, 0.8, true, 0, rnd(-14, 14));
    }
  }

  on('jump', () => {
    if (game.halted) return;
    const pl = player();
    const fy = floorY();
    airMaxY = pl.y;
    const apex = pl.vy > 0 ? (pl.vy * pl.vy) / (2 * (CONFIG.gravity || 42)) : 1.5;
    const big = THREE.MathUtils.clamp(apex / 2.4, 0.6, 1.3);
    // dust kicked off the ground (sideways + backwards) and a flat ring under the feet
    puffBurst(pl.x, fy + 0.1, 0.25, Math.round(8 * rm), dustCol, 3.2 * big, 1.3, 0.4, 1.0, 0.45);
    normal.spawn(pl.x, fy + 0.06, 0.1, 0, 0, 0, 0.3, 0.7, 2.6 * big, SHAPE.flat, 0xf4efe6, 0.9, 0, 0, true);
    chunks(pl.x, fy + 0.12, 0.2, Math.round(5 * rm), 2.6, 4.2 * big, 3);
    // speed streaks left hanging below him as he rises
    if (!reduceMotion) {
      for (const dx of [-0.5, -0.3, 0.3, 0.5]) streak(pl.x + dx, fy + rnd(0.5, 0.9), 0.15, -1.5, 0, 1.5 * big, 0.3, 0.8, false);
    }
    // Iron Spider: the 4 gold arms slam the ground around his feet and push him up
    const iron = game.state.ironTime > 0;
    if (iron) {
      const n = reduceMotion ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const a = ((i + Math.random() * 0.4) / n) * Math.PI * 2 + 0.4;
        const ax = pl.x + Math.cos(a) * rnd(0.5, 0.7), az = Math.sin(a) * 0.45;
        sparkBurst(normal, ax, fy + 0.15, az, 4, metalCols, 5, 0.26, 0.4);
        puffBurst(ax, fy + 0.1, az, 2, dustCol, 2.2, 1.0, 0.35, 0.8, 0.35);
      }
      normal.spawn(pl.x, fy + 0.06, 0.1, 0, 0, 0, 0.22, 1.0, 3.8, SHAPE.flat, 0xffd23a, 0.95, 0, 0, true);
      normal.spawn(pl.x, fy + 0.07, 0.1, 0, 0, 0, 0.3, 0.6, 3.0, SHAPE.flat, 0xffffff, 0.85, 0, 0, true, 0.04);
    }
    // Örümcek Yayı: her adımda yerden beyaz ağ halkası fırlar, taban parıltısı alevlenir,
    // arada da "BOING!" sticker'ı (vfxCore havuzları; V yoksa kendileri hiçbir şey yapmaz)
    if (springActive) {
      const at = { x: pl.x, y: fy + 0.04, z: 0.1 };
      soleBoost = 1;
      groundRing(at, { r0: 0.3, r1: 3.6, width: 0.5, color: 0xffffff, edge: 0xbfe6ff, life: 0.5, scroll: true });
      burst('ring', at, { color: 0xffffff, size: 1.1, grow: 3.2, life: 0.42, alpha: 0.85, spin: 3 });
      groundRing({ x: pl.x, y: fy + 0.05, z: 0.35 }, { r0: 0.2, r1: 2.2, width: 0.3, color: 0xffd23a, life: 0.34, scroll: true });
      sparkBurst(glow, pl.x, fy + 0.25, 0.15, Math.round(9 * rm), [0xffffff, 0x9fd8ff, 0xffd23a], 6.5, 0.36, 0.5);
      const boingAt = performance.now();
      if (!reduceMotion && boingAt - lastBoingMs > 1400) {
        lastBoingMs = boingAt;
        sticker('boing', { x: pl.x + (pl.x > 0.3 ? -1.3 : 1.3), y: fy + 1.7, z: 0.3 }, { width: 0.2, life: 0.75 });
      }
    }
    // occasional comic word, always off to the side; high jumps get it more often
    const now = performance.now();
    const chance = apex > 2.4 ? 0.7 : 0.14;
    if (!iron && now - lastHopMs > 2800 && Math.random() < chance) {
      lastHopMs = now;
      const side = pl.x > 0.3 ? -1 : 1;
      showText('hop', pl.x + side * 1.5, fy + 1.1, 0, 0.2, 0.5, true);
    }
    startAir();
  });

  // 18: air smears from both fists (hero colour) and both boots (second colour), from take-off
  // until just after touch-down; whichever move the model plays, the ribbons draw its shape
  const air = [null, null, null, null];
  let airOn = false, airStopAt = -1, palmAt = -1;
  const _lv = new THREE.Vector3();
  function startAir() {
    stopAir();
    if (!rigNow()) return;
    const [hand, foot] = heroInk();
    for (let i = 0; i < 4; i++) {
      air[i] = smears.start(i < 2 ? hand : foot, i < 2 ? 0.1 : 0.115, i, reduceMotion ? 0.6 : 1);
      air[i].owner = 'air';
    }
    airOn = true;
    airStopAt = -1;
  }
  function stopAir() {
    for (const t of air) if (t && t.owner === 'air') { t.on = false; t.owner = null; }
    airOn = false;
  }
  // a smear owned by `owner` still follows its limb this frame
  function follow(t, owner, k = -1) {
    if (!t || t.owner !== owner || !t.on) return;
    const pl = player();
    if (limb(t.limb, _lv)) smears.push(t, _lv.x - pl.x, _lv.y - pl.y, _lv.z, k, fxDt);
  }
  let fxDt = 1 / 60;

  // Iron Spider's arms catch a high barrier while he slides under it. The barrier is gone
  // ~0.1 s later, so everything stays at the catch point (no world scroll) for a moment.
  on('ironGrab', (d) => {
    const pl = player();
    const p = posOf(d, 0.8);
    glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.2, 1.1, 2.0, SHAPE.star, 0xfff2a0, 1, 0, 0, false, 0, 2);
    glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.3, 0.5, 2.4, SHAPE.ring, 0xffe27a, 0.9, 0, 0, false);
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(2.5, 7);
      normal.spawn(p.x, p.y, p.z, Math.cos(a) * sp, Math.sin(a) * sp * 0.8 + 1, rnd(-1.5, 1.5),
        rnd(0.3, 0.55), 0.3, 0.1, SHAPE.star, metalCols[i % metalCols.length], 1, 6, 2.5, false, 0, rnd(-8, 8));
    }
    const side = pl.x > 0.3 ? -1 : 1;
    showText('cank', pl.x + side * 1.05, p.y + 1.0, p.z, 0.3, 0.8, false);
    shake(0.05, 0.1);
  });

  on('land', () => {
    if (game.halted) return;
    const pl = player();
    const fy = floorY();
    const drop = Math.max(0, airMaxY - fy);
    const k = THREE.MathUtils.clamp(drop / 2.4, 0.15, 1);
    // dust spray out to the sides
    const n = Math.round((6 + 8 * k) * rm);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      normal.spawn(pl.x + side * 0.2, fy + 0.1, 0.15 + rnd(0, 0.3),
        side * rnd(2.2, 4.8) * (0.6 + k * 0.6), rnd(0.4, 1.3), rnd(0.2, 1.5),
        rnd(0.35, 0.6), 0.4, 0.8 + k * 0.5, SHAPE.puff, dustCol, 0.95, -0.3, 3.4, true);
    }
    // impact ring on the ground (+ a second, bigger one for hard landings)
    normal.spawn(pl.x, fy + 0.06, 0.1, 0, 0, 0, 0.28 + 0.1 * k, 0.8, 2.2 + 2.6 * k, SHAPE.flat, 0xf4efe6, 0.95, 0, 0, true);
    if (k > 0.55) normal.spawn(pl.x, fy + 0.06, 0.1, 0, 0, 0, 0.4, 0.5, 4.2 + 1.4 * k, SHAPE.flat, 0xffffff, 0.6, 0, 0, true, 0.05);
    chunks(pl.x, fy + 0.1, 0.1, Math.round((3 + 5 * k) * rm), 3.4, 2.5 + 2.5 * k, 2);
    if (k > 0.3) sparkBurst(normal, pl.x, fy + 0.25, 0.1, Math.round(4 * k * rm) + 1, [0xffd23a, 0xffffff], 3.2, 0.2, 0.3);
    // horizontal speed lines flying out sideways along the ground
    if (!reduceMotion && k > 0.3) {
      for (const side of [-1, 1]) {
        const i1 = normal.spawn(pl.x + side * 0.6, fy + 0.2, 0.2, side * 9, 0, 0, 0.2, 1.3, 1.0, SHAPE.streak, 0xffffff, 0.85, 0, 0, true);
        normal.rot[i1] = Math.PI / 2;
        normal.spin[i1] = 0;
      }
    }
    if (k > 0.45) shake(0.025 + 0.05 * k, 0.1);
    // 18: the deck cracks under him (bigger with the fall), the crack slides away with the street
    if (drop > 2.3) { // only a real fall (spring shoes, a roof drop) cracks the deck
      const c = marks.stamp(MARK.crack, pl.x, fy + 0.02, 0.15, 0.9 + 0.5 * k, 0.9 + 0.5 * k, 0.8);
      c.ground = c.scroll = true; c.alpha = 0.55; c.angle = rnd(0, 6.28); c.growX = c.growY = 1.12;
    }
    airStopAt = simTime + 0.07;
    // spider heroes touch the deck with their left fingertips: the print lands with the hand
    palmAt = ACROBATS[game.skin] && game.state.ironTime <= 0 ? simTime + 0.085 : -1;
  });
  function palmPrint() {
    const fy = floorY();
    if (!limb(LIMB.handL, _lv) || _lv.y > fy + 0.5) return;
    const m = marks.stamp(MARK.palm, _lv.x, fy + 0.02, _lv.z, 0.62, 0.62, 0.75);
    m.ground = m.scroll = true; m.angle = 0.25; m.alpha = 0.9; m.growX = m.growY = 1.1;
    sparkBurst(normal, _lv.x, fy + 0.1, _lv.z, Math.round(5 * rm), [0xffffff, heroInk()[0], 0xffd23a], 3, 0.22, 0.28);
    normal.spawn(_lv.x, fy + 0.05, _lv.z, 0, 0, 0, 0.22, 0.3, 1.5, SHAPE.flat, 0xffffff, 0.85, 0, 0, true);
  }

  on('slide', () => {
    if (game.halted) return;
    const pl = player();
    const fy = floorY();
    slideAcc = 0;
    slideStreakAcc = 0;
    slideT = slideMarkAcc = 0;
    slideKind = -1;
    stopAir();
    // short whoosh: horizontal lines racing past at the start
    if (!reduceMotion) {
      for (const dx of [-0.7, 0.7, 0]) {
        const i0 = normal.spawn(pl.x + dx, fy + rnd(0.25, 0.9), 0.4, 0, 0, 9, 0.22, 1.4, 1.1, SHAPE.streak, 0xf6fbff, 0.8, 0, 0, true);
        normal.rot[i0] = Math.PI / 2;
        normal.spin[i0] = 0;
      }
    }
    puffBurst(pl.x, fy + 0.12, 0.35, Math.round(5 * rm), dustCol, 2.4, 0.9, 0.35, 0.8, 0.35);
  });

  // 18 lane change: motion lines left hanging on the side he came from, a hero-colour swoosh
  // off his chest, a kick of dust from the push-off foot
  on('lane', (d) => {
    if (game.halted || game.state.mode !== 'running' || game.state.intro) return;
    const pl = player(), dir = d.dir < 0 ? -1 : 1;
    const m = marks.stamp(MARK.speed, pl.x - dir * 0.45, pl.y + 0.95, 0.2, 0.85, 0.5, 0.2);
    m.angle = dir > 0 ? 0 : Math.PI; m.vx = dir * 3; m.growX = 1.3; m.alpha = 0.95;
    if (pl.grounded) puffBurst(pl.x - dir * 0.15, floorY() + 0.1, 0.3, Math.round(3 * rm), dustCol, 1.8, 0.6, 0.3, 0.7, 0.3);
    if (laneTrail && laneTrail.owner === 'lane') laneTrail.on = false;
    if (rigNow()) {
      laneTrail = smears.start(heroInk()[0], 0.22, LIMB.chest, reduceMotion ? 0.5 : 0.85);
      laneTrail.owner = 'lane'; laneTrail.world = true;
      laneStopAt = simTime + 0.14;
    }
  });

  // Catch cam: crash / 2nd stumble emit their event first and the chaser halts the world
  // right afterwards (same synchronous call). A microtask therefore sees game.halted already
  // set, without waiting a frame. While halted the shot must stay clear: only a few small
  // sparks ahead of the player (where the hit happened), no text, ring, smoke, flash or shake.
  let lastSaveMs = -1e9;
  const microtask = typeof queueMicrotask === 'function' ? queueMicrotask : (fn) => Promise.resolve().then(fn);

  function catchSparks(p) {
    sparkBurst(glow, p.x, p.y - 0.2, p.z - 0.7, 6, [0xffd23a, 0xffffff], 3, 0.22, 0.3);
  }

  on('stumble', (d) => {
    const p = posOf(d, 0.8);
    microtask(() => {
      if (game.halted) { catchSparks(p); return; }
      const pl = player();
      const x = pl.x, y = pl.y + 0.8;
      puffBurst(x, y - 0.3, 0.1, 6, 0xf4efe6, 2.8, 1.5, 0.5, 1.1, 0.4);
      sparkBurst(glow, x, y, 0.2, 6, [0xffd23a, 0xffffff], 4.2, 0.36, 0.35);
      showText('pat', x, y + 1.1, 0, 0.3, 0.6, true);
      shake(0.08, 0.22);
      // 18: three cartoon stars circle his head for a moment (drawn in the frame loop)
      for (let k = 0; k < 3; k++) {
        const m = dizzy[k] = marks.stamp(MARK.star, x, y + 1, 0, 0.32, 0.32, 1.0);
        m.r = 1; m.g = 0.88; m.b = 0.29; m.delay = k * 0.04;
      }
      dizzyUntil = simTime + 1.0;
    });
  });

  on('crash', (d) => {
    const p = posOf(d, 0.9);
    microtask(() => {
      // Iron Spider absorbed it: ironSave draws its own (bigger) effects
      if (performance.now() - lastSaveMs < 150) return;
      if (game.halted) { catchSparks(p); return; }
      sparkBurst(glow, p.x, p.y, p.z, 18, [0xffd23a, 0xff8a1f, 0xffffff, 0xe0262c], 9, 0.7, 0.65);
      glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.22, 1.2, 4.2, SHAPE.ring, 0xffe27a, 0.95, 0, 0, true);
      puffBurst(p.x, p.y, p.z, 8, 0x6b6670, 4.5, 2.5, 0.7, 1.6, 0.7);
      debris(p.x, p.y, p.z, 12, 0);
      const key = ['gum', 'cat', 'bam'][(Math.random() * 3) | 0];
      showText(key, p.x, p.y + 2.0, p.z, 0.46, 0.85, true);
      const b = marks.stamp(MARK.burst, p.x, p.y, p.z + 0.1, 1.7, 1.7, 0.34);
      b.r = 1; b.g = 0.84; b.b = 0.36; b.growX = b.growY = 1.35; b.scroll = true;
      const c = marks.stamp(MARK.crack, p.x, p.y, p.z + 0.15, 1.5, 1.5, 0.5);
      c.angle = rnd(0, 6.28); c.scroll = true;
      shake(0.4, 0.55);
      flash('white', 0.45, 220);
    });
  });

  on('caught', () => {
    shake(0.1, 0.3);
    splashOn();
  });

  on('pickup', (d) => {
    const pl = player();
    const iron = d.type === 'iron';
    const sense = d.type === 'sense', magnet = d.type === 'magnet';
    const decoy = d.type === 'decoy', wall = d.type === 'wall', tracer = d.type === 'tracer';
    const ringCol = iron ? 0xffd23a : sense ? 0xffe14a : magnet ? 0xe0262c
      : decoy ? 0xf2f6ff : wall ? 0xd9603a : tracer ? 0x16e0c6 : 0x9fd8ff;
    const ring2 = magnet ? 0xd8dde6 : 0xffffff;
    const sparks = iron ? [0xffd23a, 0xe0262c, 0xffffff] : sense ? [0xffe14a, 0xffffff, 0xffc83a]
      : magnet ? [0xe0262c, 0xd8dde6, 0xffffff] : decoy ? [0xffffff, 0xdfe8f5, 0xe0262c]
      : wall ? [0xffd9a8, 0xd9603a, 0xffffff] : tracer ? [0x16e0c6, 0xeafaff, 0xffd23a]
      : [0xffffff, 0x4aa8ff, 0x9fd8ff];
    const y = pl.y + 0.9;
    glow.spawn(pl.x, y, 0.2, 0, 0, 0, 0.45, 0.6, 3.4, SHAPE.ring, ringCol, 0.95, 0, 0, true);
    glow.spawn(pl.x, y, 0.2, 0, 0, 0, 0.3, 0.3, 2.2, SHAPE.ring, ring2, 0.7, 0, 0, true, 0.07);
    sparkBurst(glow, pl.x, y, 0.2, 10, sparks, 4, 0.4, 0.5);
    if (sense) for (let i = 0; i < 4; i++) squiggle(0.6, 1.0, 0.7, 0.4, 1, 1.6, y);
    if (wall) puffBurst(pl.x, y - 0.4, 0.2, Math.round(6 * rm), 0xd9603a, 2.6, 1.6, 0.3, 0.7, 0.4);
    if (tracer) for (let i = 0; i < 3; i++) squiggle(0.5, 0.9, 0.55, 0.45, 0.9, 1.2, y);
  });

  on('web', (d) => {
    const pl = player();
    const f = d.from || {};
    const t = d.to || {};
    const fx = num(f.x, pl.x), fy = num(f.y, pl.y + 1), fz = num(f.z, 0);
    const tx = num(t.x, fx), ty = num(t.y, fy + 20), tz = num(t.z, fz);
    showText('fiss', fx + 0.5, fy + 0.7, fz, 0.3, 0.55, true);
    for (let i = 0; i < 10; i++) {
      const k = (i + 1) / 24; // first ~40 % of the line
      glow.spawn(fx + (tx - fx) * k, fy + (ty - fy) * k, fz + (tz - fz) * k,
        rnd(-0.4, 0.4), rnd(-0.2, 0.4), rnd(-0.2, 0.2),
        0.28, 0.4, 0.05, SHAPE.star, i % 2 ? 0xffffff : 0x9fd8ff, 1, 0, 2, true, i * 0.022, rnd(-5, 5));
    }
  });

  function startSwirl() {
    for (let i = 0; i < glow.reserved; i++) {
      const hex = i % 3 === 0 ? 0xe0262c : 0xffd23a;
      glow._set(i, 0, 0, 0, 0, 0, 0, 1e9, 0.2 + (i % 4) * 0.03, 0.2, SHAPE.star, hex, 1, 0, 0, false, 0, 0);
      glow.mode[i] = 1;
      glow.life[i] = 1e9;
      glow.orb[i * 4] = Math.random() * 6.283;
      glow.orb[i * 4 + 1] = rnd(0.55, 0.95);
      glow.orb[i * 4 + 2] = i / glow.reserved;
      glow.orb[i * 4 + 3] = (i % 2 ? 1 : -1) * rnd(4, 7.5);
      glow.col[i * 4 + 3] = 1;
    }
  }
  function stopSwirl() {
    for (let i = 0; i < glow.reserved; i++) if (glow.mode[i] === 1) glow.kill(i);
  }

  on('ironOn', () => {
    const pl = player();
    ironActive = true;
    startSwirl();
    flash('gold', 0.75, 520);
    glow.spawn(pl.x, pl.y + 0.9, 0.2, 0, 0, 0, 0.5, 0.6, 4.5, SHAPE.ring, 0xffd23a, 0.95, 0, 0, true);
    glow.spawn(pl.x, pl.y + 0.9, 0.2, 0, 0, 0, 0.4, 0.4, 3.2, SHAPE.ring, 0xe0262c, 0.85, 0, 0, true, 0.08);
    sparkBurst(glow, pl.x, pl.y + 0.9, 0.2, 12, [0xffd23a, 0xe0262c, 0xffffff], 5, 0.4, 0.5);
    showText('nano', pl.x, pl.y + 2.2, 0, 0.36, 0.7, true);
    shake(0.07, 0.25);
  });
  on('ironOff', () => {
    const pl = player();
    ironActive = false;
    stopSwirl();
    for (let i = 0; i < 18; i++) {
      normal.spawn(pl.x + rnd(-0.5, 0.5), pl.y + rnd(0.2, 1.6), rnd(-0.3, 0.3),
        rnd(-1.6, 1.6), rnd(0, 2.5), rnd(-1, 1),
        rnd(0.9, 1.4), rnd(0.14, 0.26), 0.08, SHAPE.square, i % 3 === 0 ? 0xb01a20 : 0xffc83a,
        1, 6, 0.5, true, 0, rnd(-9, 9));
    }
  });

  on('ironSave', (d) => {
    lastSaveMs = performance.now();
    const pl = player();
    ringT = 0;
    ring.visible = true;
    const list = Array.isArray(d.positions) ? d.positions : [];
    let n = 0;
    let ax = 0, ay = 1.5, az = -6;
    for (const p of list) {
      if (n >= 8) break;
      const x = num(p.x, 0), y = num(p.y, 0.8), z = num(p.z, -6);
      const delay = Math.min(0.55, Math.max(0, -z) / 40);
      debris(x, y, z, 6, delay);
      normal.spawn(x, y + 0.5, z, 0, 0.8, 0, 0.7, 0.8, 2.0, SHAPE.puff, 0x8d8f98, 0.9, -0.5, 2, true, delay);
      sparkBurst(glow, x, y + 0.5, z, 3, [0xffd23a, 0xffffff], 4, 0.42, 0.4);
      if (n === 0) { ax = x; ay = y; az = z; }
      n++;
    }
    showText('parca', num(ax, pl.x), num(ay, 1.2) + 1.8, Math.max(az, -9), 0.5, 1.0, true);
    shake(0.3, 0.5);
    flash('gold', 0.5, 380);
  });

  // ----- Hero Specials (Hulk Smash, Cap Shield Surf, Miles Venom Blast) -----
  on('hulkSmash', (d) => {
    const p = posOf(d, 1.0);
    flash('green', 0.45, 260);
    sparkBurst(glow, p.x, p.y, p.z, 16, [0x39ff14, 0x66ff22, 0xffffff], 8, 0.6, 0.5);
    puffBurst(p.x, p.y, p.z, 10, 0x6b6670, 4.5, 2.5, 0.7, 1.6, 0.7);
    debris(p.x, p.y, p.z, 14, 0);
    const w = ['smash', 'gum', 'bam'][(Math.random() * 3) | 0];
    showText(w, p.x, p.y + 1.8, p.z, 0.45, 0.85, true);
    shake(0.35, 0.45);
  });

  on('capShieldGong', (d) => {
    const p = posOf(d, 1.0);
    flash('cyan', 0.5, 300);
    glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.35, 0.6, 4.5, SHAPE.ring, 0x00f0ff, 0.95, 0, 0, true);
    glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.25, 0.4, 3.2, SHAPE.ring, 0xffffff, 0.85, 0, 0, true, 0.05);
    sparkBurst(glow, p.x, p.y, p.z, 14, [0x00f0ff, 0xffffff, 0x3388ff], 7, 0.5, 0.5);
    showText('gong', p.x, p.y + 1.6, p.z, 0.4, 0.85, true);
    shake(0.3, 0.35);
  });

  on('venomBlastNova', (d) => {
    const p = posOf(d, 1.0);
    flash('electric', 0.65, 350);
    glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.35, 0.8, 5.0, SHAPE.ring, 0xffea00, 0.95, 0, 0, true);
    sparkBurst(glow, p.x, p.y, p.z, 22, [0xffea00, 0xff7700, 0xffffff], 10, 0.8, 0.6);
    showText('venom', p.x, p.y + 1.8, p.z, 0.5, 0.9, true);
    shake(0.32, 0.35);
  });

  // ----- spider-sense: yellow zigzag squiggles around the head (same look as the HUD logo) -----
  // Squiggles sit beside / above the head (never in front of the face), in the player's frame
  // (scroll = false). One per spawn; the pool is the normal system (ink outline).
  const headY = () => {
    const pl = player();
    return pl.y + (pl.sliding ? CONFIG.slideHeight * 0.6 : CONFIG.playerHeight * 0.78) - (game.decoy?.dazed ? 0.3 : 0);
  };
  function squiggle(rMin, rMax, size, life, a, outward, cy0) {
    const pl = player();
    let ang = rnd(-0.2, 1.75);                    // right side .. top; mirrored half the time
    if (Math.random() < 0.5) ang = Math.PI - ang;
    const r = rnd(rMin, rMax);
    const cy = (cy0 === undefined ? headY() : cy0);
    const c = Math.cos(ang), s = Math.sin(ang);
    const sz = size * rnd(0.85, 1.15);
    const i = normal.spawn(pl.x + c * r, cy + s * r * 0.9, -0.25 + rnd(-0.1, 0.1), c * outward, s * outward, 0,
      life, sz * 0.7, sz, SHAPE.zig, 0xffe14a, a, 0, 0, false);
    normal.rot[i] = ang - Math.PI / 2 + rnd(-0.6, 0.6);
    normal.spin[i] = 0;
  }
  let senseActive = false;
  let senseAcc = 0;
  on('senseOn', () => {
    senseActive = true;
    senseAcc = rnd(0.1, 0.2);
    const n = Math.round(5 * rm);
    for (let i = 0; i < n; i++) squiggle(0.6, 0.85, 0.7, 0.35, 1, 1.2);
    flash('sense', 0.3, 320);
  });
  on('senseOff', () => {
    senseActive = false;
    const n = Math.round(5 * rm);
    for (let i = 0; i < n; i++) squiggle(0.6, 0.8, 0.6, 0.55, 0.7, 0.9);
  });
  on('senseDodge', (d) => {
    const pl = player();
    const hy = headY();
    const n = Math.round(9 * rm);
    for (let i = 0; i < n; i++) squiggle(0.45, 0.7, 0.95, 0.38, 1, 2.8);
    glow.spawn(pl.x, hy, 0.1, 0, 0, 0, 0.3, 0.8, 3.0, SHAPE.ring, 0xffe14a, 0.9, 0, 0, false);
    flash('sense', 0.5, 300);
    // comic word beside his feet, towards the camera: the lower screen is where no obstacle is
    const side = d.action === 'left' ? 1 : d.action === 'right' ? -1 : (pl.x > 0.3 ? -1 : 1);
    showText('his', pl.x + side * 1.5, pl.y + 0.6, 1.8, 0.22, 0.6, false);
  });

  // ----- magnet: red pulse ring on the ground now and then; golden streak coin -> chest -----
  let magnetActive = false;
  let magAcc = 0;
  let trailWin = 0, trailN = 0;
  function magnetPulse(grow) {
    const pl = player();
    const fy = floorY();
    if (grow) {
      glow.spawn(pl.x, fy + 0.06, 0.1, 0, 0, 0, 0.8, 0.9, 4.4, SHAPE.flat, 0xff4a4a, 0.4, 0, 0, false);
      glow.spawn(pl.x, fy + 0.06, 0.1, 0, 0, 0, 0.6, 0.6, 3.0, SHAPE.flat, 0xd8dde6, 0.22, 0, 0, false, 0.12);
    } else {
      glow.spawn(pl.x, fy + 0.06, 0.1, 0, 0, 0, 0.45, 4.4, 0.7, SHAPE.flat, 0xff4a4a, 0.4, 0, 0, false);
    }
  }
  on('magnetOn', () => { magnetActive = true; magAcc = 0; });
  on('magnetOff', () => { magnetActive = false; magnetPulse(false); });
  on('magnetCoin', (d) => {
    const pl = player();
    const p = posOf(d, 1);
    const M = CONFIG.magnet || {};
    const T = M.flyTime || 0.32, arc = M.arc || 0.9;
    const tx = pl.x, ty = pl.y + (M.chest || 0.9), tz = 0;
    const now = performance.now();
    if (now - trailWin > 80) { trailWin = now; trailN = 0; }
    if (++trailN <= 8) {
      // comet: a gold streak (turned along its screen direction) with a chain of stars behind
      const g = 8 * arc / (T * T);
      const vx = (tx - p.x) / T, vz = (tz - p.z) / T, vy = (ty - p.y) / T + 4 * arc / T;
      _v.set(p.x, p.y, p.z).project(camera);
      _pp.set(p.x + vx * 0.05, p.y + vy * 0.05, p.z + vz * 0.05).project(camera);
      const h = glow.spawn(p.x, p.y, p.z, vx, vy, vz, T, 2.0, 0.7, SHAPE.streak, 0xffd23a, 0.95, g, 0, false);
      glow.rot[h] = Math.atan2(-(_pp.x - _v.x) * camera.aspect, -(_pp.y - _v.y));
      glow.spin[h] = 0;
      for (let i = 1; i <= 3; i++) {
        glow.spawn(p.x, p.y, p.z, vx, vy, vz, T, 0.85 - i * 0.12, 0.15, SHAPE.star,
          i === 1 ? 0xfff2a0 : 0xffd23a, 0.95 - i * 0.15, g, 0, false, i * 0.03, 4);
      }
    }
    glow.spawn(tx, ty, tz, 0, 0, 0, 0.16, 0.5, 0.9, SHAPE.star, 0xfff2a0, 0.9, 0, 0, false, T, 3);
  });

  // ----- Örümcek Yayı: taban parıltısı yalnızca süre varken -----
  on('springOn', () => {
    springActive = true;
    for (const s of soles) s.sprite.visible = true;
  });
  on('springOff', () => {
    springActive = false;
    soleBoost = 0;
    for (const s of soles) { s.sprite.visible = false; s.sprite.material.opacity = 0; }
  });

  // ----- Bugle Manşeti: gazete sayfası dönerek girer, sonra altın parıltı kuyruğu -----
  let bugleActive = false;
  let bugleAcc = 0, paperAcc = 0;
  on('bugleOn', () => {
    const pl = player();
    bugleActive = true;
    bugleAcc = 0;
    impactFrame({ bg: 0xf4f1e6, dot: 0xd9d2c0, line: INK, frames: 3, ms: 130 });
    flash('gold', 0.5, 320);
    showText('manset', pl.x, pl.y + 2.4, 0, 0.46, 1.15, true, false, true);
    sparkBurst(glow, pl.x, pl.y + 1.2, 0.2, Math.round(14 * rm), [0xffd23a, 0xfff2a0, 0xffffff], 6, 0.46, 0.5);
    shake(0.05, 0.2);
    // 18: the edition bursts open: torn pages fly out of the hero and tumble in the wind
    for (let i = 0; i < (reduceMotion ? 3 : 6); i++) {
      const a = (i / 6) * 6.283 + rnd(-0.3, 0.3);
      const m = marks.stamp(MARK.paper, pl.x + Math.cos(a) * 0.3, pl.y + 1.3 + Math.sin(a) * 0.3, 0.3, 0.75, 0.75, rnd(0.9, 1.3));
      m.vx = Math.cos(a) * rnd(2.2, 3.6); m.vy = Math.sin(a) * rnd(1.5, 3) + 1.5; m.vz = rnd(0.5, 2.5);
      m.grav = 2.5; m.spin = rnd(-5, 5); m.angle = rnd(0, 6.28); m.delay = i * 0.02;
    }
    paperAcc = 0.5;
  });
  on('bugleOff', (d) => {
    bugleActive = false;
    if (d.reset || game.state.mode !== 'running') return;
    const pl = player();   // the last page of the edition sways down past him
    const m = marks.stamp(MARK.paper, pl.x + (pl.x > 0.3 ? -0.9 : 0.9), pl.y + 2.6, -0.6, 0.5, 0.5, 1.7);
    m.vy = -1.5; m.spin = 1.3; m.angle = 0.4; m.scroll = true;
  });

  // ----- Flaş Fotoğraf: tam ekran beyaz flaş + diyafon "xN" sticker'ı (banner zaten ui.js'te) -----
  let lastFlashT = -9;
  on('flashBoost', (d) => {
    const pl = player();
    // three taps can come fast: one bright flash per 0.35 s at most (photosensitivity)
    if (simTime - lastFlashT > 0.35) { flash('white', 0.7, 280); lastFlashT = simTime; }
    // 18: Peter's camera: a lens star at the hero, then the instant photo pops out and flutters up
    const side = pl.x > 0.3 ? -1 : 1;
    const star = marks.stamp(MARK.glint, pl.x, pl.y + 1.2, 0.5, 1.2, 1.2, 0.26);
    star.growX = star.growY = 2.6; star.spin = 2;
    const ph = marks.stamp(MARK.photo, pl.x - side * 0.9, pl.y + 1.5, 0.2, 0.8, 0.95, 1.15);
    ph.delay = 0.06; ph.vy = 1.4; ph.vx = -side * 0.5; ph.spin = -side * (reduceMotion ? 0.3 : 1.1);
    ph.growX = ph.growY = 1.15; ph.scroll = false;
    const key = 'x' + (d.bonus || 5);
    if (wordTex[key]) showText(key, pl.x + (pl.x > 0.3 ? -1.5 : 1.5), pl.y + 2, 0, 0.26, 0.95, true, false, true);
    sparkBurst(glow, pl.x, pl.y + 1.3, 0.2, Math.round(12 * rm), [0xffffff, 0xffd23a], 8, 0.5, 0.42);
    shake(0.05, 0.14);
  });

  // ----- Ağ Salınışı: beyaz ağ izleri, binalara giden ağ çizgisi, THWIP! sticker'ı -----
  // Süre game.state.swingTime'tan okunur (bayrak yok): sistem onu her karede zaten güncelliyor.
  const SG = CONFIG.swing;
  let swingTrailAcc = 0, swingSparkAcc = 0, lastThwipMs = -1e9;
  let wallDustAcc = 0, wallLineAcc = 0, tracerGlintAcc = 0, decoyShineAcc = 0;
  const handPos = (side) => {
    const off = CONFIG.web.handOffset;        // the same point web.js starts its line from
    const pl = player();
    return { x: pl.x + side * off[0], y: pl.y + off[1], z: off[2] };
  };
  // a taut web shooting out of the hand: short white streaks a few metres along the hand -> anchor
  // ray. Only that first part is on screen; the anchor itself is high above the frame (like intro.js).
  function webShot(h, ax, ay, az, n, step, life, a) {
    const dx = ax - h.x, dy = ay - h.y, dz = az - h.z;
    const L = Math.hypot(dx, dy, dz) || 1;
    const rot = Math.atan2(dx, dy);            // 0 = vertical, towards the facade
    for (let i = 0; i < n; i++) {
      const k = (i + 1) * step;
      const s = 1.5 - i * 0.18;
      const w = normal.spawn(h.x + (dx / L) * k, h.y + (dy / L) * k, h.z + (dz / L) * k, 0, 0, 0,
        life, s, s * 0.8, SHAPE.streak, 0xf7fbff, a, 0, 0, true, i * 0.03);
      normal.rot[w] = rot;
      normal.spin[w] = 0;
    }
  }

  on('swingOn', () => {
    const pl = player();
    const fy = floorY();
    const side = pl.x > 0.3 ? -1 : 1;
    const h = handPos(side);
    impactFrame({ bg: 0xeaf6ff, dot: 0xc8ddf0, line: INK, frames: 3, ms: 120 });
    flash('cyan', 0.45, 340);
    sticker('thwip', { x: h.x + side * 0.95, y: h.y + 0.5, z: 0.15 }, { width: 0.24, life: 0.8, tilt: side * 0.18 });
    webShot(h, side * CONFIG.web.anchorSide, SG.height + SG.anchorRise, -SG.anchorAhead, 5, 1.1, 0.3, 0.8);
    sparkBurst(glow, h.x, h.y, h.z, Math.round(12 * rm), [0xffffff, 0xbfe6ff, 0xffd23a], 6.5, 0.42, 0.45);
    // the deck he pushed off: a web ring and dust right under his feet
    groundRing({ x: pl.x, y: fy + 0.05, z: 0.1 }, { r0: 0.3, r1: 4.2, width: 0.45, color: 0xffffff, edge: 0xbfe6ff, life: 0.55, scroll: true });
    puffBurst(pl.x, fy + 0.1, 0.2, Math.round(7 * rm), dustCol, 3.0, 1.3, 0.4, 0.9, 0.4);
    shake(0.06, 0.22);
  });

  // her yayda el yeniden şeridi binalara yapıştırır: tarafın üstüne THWIP! + gergin ağ çizgisi
  on('swingArc', (d) => {
    const side = d.side < 0 ? -1 : 1;
    const h = handPos(side);
    webShot(h, side * CONFIG.web.anchorSide, SG.height + SG.anchorRise, -SG.anchorAhead, 4, 1.0, 0.26, 0.7);
    sparkBurst(glow, h.x, h.y, h.z, Math.round(6 * rm), [0xffffff, 0xbfe6ff], 5, 0.32, 0.34);
    const now = performance.now();
    if (!reduceMotion && now - lastThwipMs > 850) {
      lastThwipMs = now;
      sticker('thwip', { x: h.x + side * 1.0, y: h.y + 0.4, z: 0.15 }, { width: 0.2, life: 0.62, tilt: side * 0.24 });
    }
  });

  on('swingOff', (d) => {
    swingTrailAcc = swingSparkAcc = 0;
    if (d.reset) return;                       // run restarted: no landing, the deck is gone
    const pl = player();
    const fy = floorY();
    puffBurst(pl.x, fy + 0.1, 0.2, Math.round(8 * rm), dustCol, 3.4, 1.4, 0.45, 1.0, 0.45);
    groundRing({ x: pl.x, y: fy + 0.05, z: 0.15 }, { r0: 0.3, r1: 3.4, width: 0.4, color: 0xffffff, edge: 0xbfe6ff, life: 0.5, scroll: true });
    if (!reduceMotion) for (const dx of [-0.5, 0.5]) streak(pl.x + dx, fy + 0.25, 0.3, 0, 6, 1.4, 0.25, 0.6, true);
    flash('cyan', 0.28, 240);
    shake(0.04, 0.14);
  });

  // ----- Ağ Kuklası: beyaz koza, Venom'un dili; Duvar Koşusu: tuğla tozu, hız çizgileri; -----
  // ----- Örümcek İzi: siber yeşil ağ şeridi, "+1" sticker'ı -----
  const DK = CONFIG.decoy, WL = CONFIG.wall, TR = CONFIG.tracer;
  const SILK = 0xf7fbff, SILK_EDGE = 0xdfe8f5, BRICK = [0xffd9a8, 0xd9603a, 0x8c2f18];
  const TRAIL = [0x16e0c6, 0xeafaff, 0xffd23a];
  const venomPos = () => {
    const c = game.chaser && game.chaser.root;
    return { x: num(c && c.position.x, 0), y: num(c && c.position.y, 0), z: num(c && c.position.z, CONFIG.chaser.farGap) };
  };
  // a doll-sized cocoon of silk: two flat rings, a puff and the throwing streaks
  function cocoon(x, y, z, s) {
    glow.spawn(x, y + 0.7 * s, z, 0, 0, 0, 0.42, 0.55 * s, 2.6 * s, SHAPE.ring, SILK, 0.95, 0, 0, true);
    glow.spawn(x, y + 0.7 * s, z, 0, 0, 0, 0.28, 0.35 * s, 1.7 * s, SHAPE.ring, SILK_EDGE, 0.7, 0, 0, true, 0.06);
    puffBurst(x, y + 0.5 * s, z, Math.round(7 * rm), SILK_EDGE, 2.2 * s, 1.3, 0.35, 0.85, 0.45);
  }

  on('decoyOn', (d) => {
    const p = posOf(d, 0.9);
    cocoon(p.x, floorY() + 0.1, p.z, 1.3);
    sticker('thwip', { x: p.x, y: p.y + 1.5, z: p.z }, { width: 0.2, life: 0.7, tilt: (p.x > 0 ? -1 : 1) * 0.2 });
    flash('white', 0.22, 200);
    shake(0.05, 0.16);
  });

  // Venom is told where the dinner is: a lasso of silk out of the doll, his ink lurching after it
  on('decoyLure', (d) => {
    const p = posOf(d, 0.9), v = venomPos();
    const dz = v.z - p.z, dy = v.y + 1.4 - (p.y + 1.1);
    for (let i = 0; i < 6; i++) {
      const k = 0.15 + (i / 6) * 0.85;
      const w = normal.spawn(p.x, p.y + 1.1 + dy * k, p.z + dz * k, 0, 0, 0,
        0.34, 1.5 - i * 0.16, (1.5 - i * 0.16) * 0.75, SHAPE.streak, SILK, 0.85, 0, 0, true, i * 0.03);
      normal.rot[w] = Math.PI / 2 + rnd(-0.22, 0.22);   // horizontal: the silk flies back at him
      normal.spin[w] = 0;
    }
    puffBurst(v.x, v.y + 1.5, v.z - 0.4, Math.round(6 * rm), 0x1b1622, 2.4, 1.2, 0.5, 1.2, 0.4);
    sparkBurst(glow, v.x, v.y + 1.6, v.z - 0.4, Math.round(6 * rm), [SILK, SILK_EDGE, 0xe0262c], 4.5, 0.4, 0.4);
    impactFrame({ bg: 0xefe6ef, dot: 0x1b1622, line: INK, frames: 2, ms: 90 });
    shake(0.09, 0.2);
  });

  // 19 the bait: he sits down dazed (stars circle his head), the road in front of him goes up in silk
  on('decoyUse', (d) => {
    const pl = player(), fy = floorY();
    puffBurst(pl.x, fy + 0.1, 0.1, Math.round(8 * rm), dustCol, 2.6, 0.9, 0.45, 1.0, 0.45);
    sparkBurst(glow, pl.x, pl.y + 0.9, -0.3, Math.round(8 * rm), [0xffd23a, 0xffffff], 4, 0.34, 0.35);
    showText('gum', pl.x, pl.y + 1.9, -0.2, 0.34, 0.36, true); // gone before the camera cuts round
    for (const q of d.positions || []) cocoon(q.x, Math.max(fy, q.y - 0.6), q.z, 1.6);
    const life = num(d.dazed, 2);
    for (let k = 0; k < 3; k++) {
      const m = dizzy[k] = marks.stamp(MARK.star, pl.x, pl.y + 1, 0, 0.32, 0.32, life);
      m.r = 1; m.g = 0.88; m.b = 0.29; m.delay = k * 0.04;
    }
    dizzyUntil = simTime + life;
    shake(0.08, 0.2);
  });

  // Venom sinks his teeth into the cocoon: HAM!, a burst of silk
  on('decoyBite', (d) => {
    const p = posOf(d, 1.2);
    cocoon(p.x, p.y - 0.5, p.z, 0.9);
    sparkBurst(glow, p.x, p.y + 0.2, p.z - 0.3, Math.round(10 * rm), [SILK, SILK_EDGE, 0xe0262c], 4.5, 0.4, 0.4);
    showText('ham', p.x + num(d.side, 1) * 0.8, p.y + 2.1, p.z - 0.4, 0.22, 0.75, false); // above and outside his head
    shake(0.05, 0.16);
  });

  // ...it is only silk: the cocoon goes flat with a sigh of fluff
  on('decoyFake', (d) => {
    const p = posOf(d, 1.3);
    puffBurst(p.x, p.y - 1.0, p.z - 0.3, Math.round(6 * rm), SILK_EDGE, 1.6, 0.8, 0.35, 0.8, 0.5);
  });

  // the camera cuts to / from the front shot: a calm ink-blue comic panel behind him for 3 frames
  // (reduced motion: the plain cut only)
  on('decoyCut', (d) => {
    if (d.calm || reduceMotion) return;
    impactFrame({ bg: 0x2a3f66, dot: 0x3d5687, line: INK, frames: 3, ms: 60 });
  });

  // shot out: Venom and the chewed cocoon go up in a cloud of silk
  on('decoyPoof', (d) => {
    const p = posOf(d, 0.9);
    cocoon(p.x, p.y - 0.6, p.z, 1.8);
    puffBurst(p.x, p.y, p.z, Math.round(8 * rm), 0x1b1622, 2.2, 1.1, 0.5, 1.2, 0.4);
  });

  on('wallOn', (d) => {
    const pl = player(), fy = floorY();
    const side = d.side < 0 ? -1 : 1;
    impactFrame({ bg: 0xffe9d2, dot: 0xd9603a, line: INK, frames: 3, ms: 110 });
    flash('white', 0.26, 200);
    groundRing({ x: pl.x, y: fy + 0.05, z: 0.1 }, { r0: 0.3, r1: 3.6, width: 0.42, color: 0xffffff, edge: 0xffd9a8, life: 0.5, scroll: true });
    puffBurst(pl.x, fy + 0.12, 0.25, Math.round(9 * rm), dustCol, 3.2, 1.5, 0.45, 1.0, 0.45);
    chunks(side * WL.x, fy + 1.2, 0, 6, 1.2, 2.2, 0.8);
    showText('hop', pl.x + side * 1.3, fy + 1.3, 0, 0.22, 0.55, true);
    if (!reduceMotion) for (let i = 0; i < 3; i++) streak(pl.x + side * rnd(0.3, 1.1), fy + rnd(0.4, 2.4), rnd(-0.4, 0.4), -8, 0, 2.2, 0.24, 0.55, false);
    sparkBurst(glow, pl.x, pl.y + 1, 0.1, Math.round(10 * rm), BRICK, 5.5, 0.36, 0.45);
    shake(0.1, 0.22);
  });

  // the landing: dust on the deck, a few bricks still falling
  on('wallOff', (d) => {
    wallDustAcc = wallLineAcc = 0;
    if (d.reset) return;
    const pl = player(), fy = floorY();
    puffBurst(pl.x, fy + 0.1, 0.25, Math.round(9 * rm), dustCol, 3.4, 1.4, 0.45, 1.0, 0.45);
    groundRing({ x: pl.x, y: fy + 0.05, z: 0.15 }, { r0: 0.3, r1: 3.2, width: 0.4, color: 0xffffff, edge: 0xffd9a8, life: 0.48, scroll: true });
    chunks(pl.x, fy + 0.5, 0.1, 5, 2.4, 1.6, 0.9);
    if (!reduceMotion) for (const dx of [-0.5, 0.5]) streak(pl.x + dx, fy + 0.25, 0.3, 0, 6, 1.3, 0.24, 0.55, true);
    flash('white', 0.2, 170);
    shake(0.05, 0.16);
  });

  on('tracerOn', (d) => {
    const pl = player();
    impactFrame({ bg: 0xeafffb, dot: 0x9ef7e6, line: INK, frames: 2, ms: 100 });
    flash('cyan', 0.32, 240);
    const h = { x: pl.x, y: pl.y + 1.2, z: 0 };
    webShot(h, h.x, TR.height, -(TR.ahead + 5), 5, 1.2, 0.3, 0.75);
    glow.spawn(pl.x, pl.y + 0.9, 0.2, 0, 0, 0, 0.4, 0.55, 3.2, SHAPE.ring, 0x16e0c6, 0.9, 0, 0, true);
    sparkBurst(glow, pl.x, pl.y + 1.1, 0.2, Math.round(12 * rm), TRAIL, 5.5, 0.42, 0.48);
    showText('fiss', pl.x + 0.6, pl.y + 1.7, 0, 0.26, 0.6, true);
  });

  // every 5 s on the strip: the "+1" pops out of the trace and climbs
  on('tracerStep', (d) => {
    const p = posOf(d, 1.7);
    showText('plus1', p.x, p.y, p.z, 0.2, 0.85, true, false, true);
    for (let i = 0; i < 5; i++) {
      glow.spawn(p.x + rnd(-0.25, 0.25), floorY() + 0.15 + i * 0.34, rnd(-0.15, 0.2),
        0, rnd(2.4, 4), rnd(0.4, 1.6), rnd(0.34, 0.5), 0.3, 0.02, SHAPE.star, TRAIL[i % 3], 1, 0, 2, true, 0, rnd(-6, 6));
    }
    sparkBurst(glow, p.x, p.y + 0.3, p.z, Math.round(8 * rm), TRAIL, 4.5, 0.36, 0.42);
  });

  on('tracerLost', (d) => {
    const p = posOf(d, 1.7);
    puffBurst(p.x, p.y - 0.5, p.z, Math.round(6 * rm), 0x8d8f98, 2.4, 1.2, 0.3, 0.7, 0.4);
    for (let i = 0; i < 4; i++) {
      normal.spawn(p.x + rnd(-0.4, 0.4), p.y - 0.2, p.z, rnd(-1, 1), -rnd(1.5, 3), rnd(-0.5, 0.5),
        rnd(0.3, 0.5), 0.16, 0.04, SHAPE.square, 0x8d8f98, 0.8, 0, 0, true, 0, rnd(-7, 7));
    }
    shake(0.04, 0.12);
  });

  on('tracerOff', (d) => {
    tracerGlintAcc = 0;
    if (d.reset) return;
    const pl = player(), x = game.tracer ? game.tracer.onX : pl.x;
    glow.spawn(x, floorY() + 0.2, 0.1, 0, 0, 0, 0.4, 0.4, 2.4, SHAPE.ring, 0x16e0c6, 0.7, 0, 0, true);
    if (!reduceMotion) for (let i = 0; i < 3; i++) streak(x + rnd(-0.6, 0.6), floorY() + 0.15, -rnd(0, 5), 0, 7, 1.6, 0.26, 0.4, true);
  });

  let venomOn = false;
  on('venomNear', () => { venomOn = true; dom.venom.hidden = false; });
  on('venomFar', () => { venomOn = false; dom.venom.hidden = true; });

  // ----- start-of-run intro clip (A1 emits intro {phase}); the camera looks from the front -----
  // Intro effects use scroll = false: they belong to the clip, not to the scrolling world.
  const _pp = new THREE.Vector3();
  const _cr = new THREE.Vector3();
  let introSpeedUntil = 0;
  let introVenomUntil = 0;

  function introStreak(x, y, z, vy, len, life, a, rot, delay = 0) {
    const i = normal.spawn(x, y, z, 0, vy, 0, life, len, len * 0.8, SHAPE.streak, 0xf6fbff, a, 0, 0, false, delay);
    normal.rot[i] = rot;
    normal.spin[i] = 0;
  }
  function hideText(key) {
    for (const t of texts) if (t.active && t.sprite.material.map === wordTex[key]) { t.active = false; t.sprite.visible = false; }
  }

  on('intro', (d) => {
    const ph = d.phase;
    const now = performance.now();
    player().root.getWorldPosition(_pp);
    _cr.setFromMatrixColumn(camera.matrixWorld, 0); // camera right
    const px = _pp.x, py = _pp.y, pz = _pp.z;
    switch (ph) {
      case 'swing':
        for (let i = 0; i < 3; i++) {
          introStreak(px + rnd(-0.7, 0.7), py + rnd(0.6, 1.6), pz + rnd(-0.3, 0.3), 0, rnd(1.4, 2.0), 0.3, 0.7, Math.PI / 2 + rnd(-0.5, 0.5));
        }
        break;
      case 'webEmpty': {
        const wx = px + _cr.x * 0.5, wy = py + 1.1, wz = pz + _cr.z * 0.5;
        showText('tiktik', wx + _cr.x * 0.9, wy + 0.35, wz + _cr.z * 0.9, 0.3, 1.0, false);
        puffBurst(wx, wy, wz, 3, 0xc9ccd4, 1.1, 0.6, 0.15, 0.4, 0.4);
        sparkBurst(normal, wx, wy, wz, 3, [0xffffff, 0xd8dde6], 2.4, 0.18, 0.3);
        break;
      }
      case 'fall':
        if (!reduceMotion) {
          for (let i = 0; i < 18; i++) {
            introStreak(px + rnd(-2.2, 2.2), py + rnd(-1, 2.5), pz + rnd(-1, 1), 7, rnd(1.2, 2.2), 0.45, 0.65, 0, i * 0.05);
          }
          introSpeedUntil = now + 1200;
        }
        break;
      case 'roll':
        puffBurst(px, py + 0.1, pz, Math.round(10 * rm), dustCol, 3.6, 1.2, 0.5, 1.2, 0.5);
        chunks(px, py + 0.12, pz, Math.round(5 * rm), 3, 3, 2);
        normal.spawn(px, py + 0.06, pz, 0, 0, 0, 0.35, 0.8, 3.4, SHAPE.flat, 0xf4efe6, 0.9, 0, 0, false);
        if (!reduceMotion) for (const sx of [-0.6, 0.6]) introStreak(px + sx, py + 0.15, pz, 0, 1.5, 0.4, 0.6, Math.PI / 2);
        shake(0.1, 0.18);
        break;
      case 'roar':
        introVenomUntil = now + 1400;
        dom.venom.hidden = false;
        shake(0.08, 0.9);
        break;
      case 'scream':
        showText('aaa', px + _cr.x * 1.05, py + 2.25, pz + _cr.z * 1.05, 0.44, 1.8, false, true);
        break;
      case 'run':
        hideText('aaa');
        if (!reduceMotion) introSpeedUntil = now + 900;
        break;
      case 'end':
        hideText('aaa');
        hideText('tiktik');
        introSpeedUntil = 0;
        if (introVenomUntil) { introVenomUntil = 0; if (!venomOn) dom.venom.hidden = true; }
        break;
      default:
    }
  });

  function clearAll() {
    if (rowLinesOff >= 0) edgeLines(0);
    rowLinesOff = goblinHahaAt = blastAt = -1; blastZ = Infinity;
    for (const s of systems) s.clear();
    smears.clear(); marks.clear();
    airOn = false; airStopAt = palmAt = laneStopAt = dizzyUntil = -1; slideKind = -1;
    coinChain = 0; lastCoinT = -1; paperAcc = speedDashAcc = 0;
    for (const t of texts) { t.active = false; t.sprite.visible = false; }
    ring.visible = false;
    ringT = -1;
    ironActive = false;
    senseActive = magnetActive = false;
    springActive = bugleActive = false;
    soleBoost = 0;
    lastBoingMs = -1e9;
    for (const s of soles) { s.sprite.visible = false; s.sprite.material.opacity = 0; }
    venomOn = false;
    dom.venom.hidden = true;
    introSpeedUntil = 0;
    introVenomUntil = 0;
    slideAcc = 0;
    wallDustAcc = wallLineAcc = tracerGlintAcc = decoyShineAcc = 0;
    splashOff();
  }
  on('start', clearAll);
  on('gameover', () => {
    venomOn = senseActive = magnetActive = springActive = bugleActive = false;
    dom.venom.hidden = true;
    for (const s of soles) { s.sprite.visible = false; s.sprite.material.opacity = 0; }
  });

  // 18: which slide the model plays, read off its spin group (models/spiderman.js SLIDE_MOVES):
  // the belly dive pitches flat (flip ~ -1.3), the web-surf rides turned (twist ~ +-0.8)
  function slideMoves(dt, fy, speed) {
    slideT += dt;
    const r = rigNow();
    if (!r || slideT < 0.14) return;
    const spin = r.pelvis.parent && r.pelvis.parent.parent;
    const kind = !spin ? 0 : spin.rotation.x < -0.8 ? 2 : Math.abs(spin.rotation.y) > 0.5 ? 1 : 0;
    if (kind !== slideKind) {
      for (const t of slideTrails) if (t && t.owner === 'slide') { t.on = false; t.owner = null; }
      slideKind = kind;
      if (kind > 0) for (let i = 0; i < 2; i++) {
        const t = slideTrails[i] = kind === 1
          ? smears.start(0xf7fbff, 0.07, i ? LIMB.footL : LIMB.footR, 0.9)     // web-surf: silk off the boots
          : smears.start(heroInk()[0], 0.065, i ? LIMB.handL : LIMB.handR, 1); // dive: fists cut ahead
        t.owner = 'slide'; t.world = true;
      }
    }
    for (const t of slideTrails) follow(t, 'slide', 0.9);
    slideMarkAcc -= dt;
    if (slideMarkAcc > 0) return;
    if (kind === 0) { // crouch-skate: rubber streaks behind both boots, long enough to join up
      slideMarkAcc = 0.045;
      for (const i of [LIMB.footR, LIMB.footL]) {
        if (!limb(i, _lv) || _lv.y > fy + 0.3) continue;
        const m = marks.stamp(MARK.skid, _lv.x, fy + 0.02, _lv.z + 0.1, 0.22, 0.12 + speed * 0.05, 0.7);
        m.ground = m.scroll = true; m.alpha = 0.45;
      }
    } else if (kind === 1) { // web-surf: the board leaves web prints on the deck
      slideMarkAcc = 0.09;
      const m = marks.stamp(MARK.web, player().x, fy + 0.02, 0.2, 0.85, 0.85, 0.8);
      m.ground = m.scroll = true; m.angle = rnd(0, 6.28); m.alpha = 0.85;
    } else { // belly dive: a V of spray off both fists, like a hull through water
      slideMarkAcc = 0.05;
      for (const i of [LIMB.handR, LIMB.handL]) {
        if (!limb(i, _lv)) continue;
        const side = i === LIMB.handR ? 1 : -1;
        normal.spawn(_lv.x, fy + 0.1, _lv.z, side * rnd(1.8, 3), rnd(0.6, 1.4), rnd(2, 4),
          rnd(0.25, 0.4), 0.22, 0.55, SHAPE.puff, dustCol, 0.85, -0.3, 2.5, true);
      }
    }
  }

  // ----- per-frame -----
  let last = performance.now();
  let speedO = -1;
  let speedAcc = 0;
  let raf = 0;
  let prevMode = game.state.mode;
  const dbg = { timeScale: 1 }; // console testing: slow motion

  function tick(now) {
    raf = requestAnimationFrame(tick);
    let dt = (now - last) / 1000;
    last = now;
    if (dt <= 0) return;
    dt = Math.min(dt, 1 / 20) * dbg.timeScale;
    if (document.hidden) return;
    frame(dt);
  }
  let speedDashAcc = 0;
  const _sp = new THREE.Vector3();
  // one FX frame (also stepped by hand from the console: fx._debug.step(dt))
  function frame(dt) {
    const st = game.state;
    fxDt = dt;
    // game.toMenu() emits no event: clear the ink splash, nano swirl, vignette etc. here
    if (st.mode === 'menu' && prevMode !== 'menu') clearAll();
    prevMode = st.mode;
    if (st.mode === 'paused' || st.runClosing) return;
    const running = st.mode === 'running';
    const dz = running && !game.halted ? st.speed * dt : 0;
    const pl = player();
    simTime += dt;
    updateEventFx();

    // track the highest point of the current air time (fall height for the landing effect)
    if (!pl.grounded && pl.y > airMaxY) airMaxY = pl.y;

    // 18: smears follow their limbs; the palm print lands with the hand
    const live = running && !game.halted;
    if (airOn) {
      if (!live || pl.sliding || (airStopAt >= 0 && simTime >= airStopAt)) stopAir();
      else for (const t of air) follow(t, 'air');
    }
    if (palmAt >= 0 && simTime >= palmAt) { palmAt = -1; if (live) palmPrint(); }
    if (laneTrail && laneTrail.owner === 'lane') {
      if (!live || simTime >= laneStopAt) { laneTrail.on = false; laneTrail.owner = null; }
      else follow(laneTrail, 'lane', 1);
    }
    if (dizzyUntil >= 0) { // three stars orbit his head, tilted like a halo
      const hy = headY() + 0.42;
      for (let k = 0; k < 3; k++) {
        const m = dizzy[k];
        if (!m || m.cell !== MARK.star || m.life <= 0) continue;
        const a = simTime * 7 + k * 2.094;
        m.x = pl.x + Math.cos(a) * 0.5; m.y = hy + Math.sin(a) * 0.12; m.z = Math.sin(a) * 0.3;
      }
      if (simTime >= dizzyUntil) dizzyUntil = -1;
    }

    // slide: spark spray under him + dust + ground streaks for as long as the slide lasts
    if (running && !game.halted && pl.sliding && pl.grounded) {
      const fy = floorY();
      slideAcc += dt;
      while (slideAcc > 0.03) {
        slideAcc -= 0.03;
        for (let k = 0; k < 3; k++) {
          const side = Math.random() < 0.5 ? -1 : 1;
          normal.spawn(pl.x + side * rnd(0.05, 0.3), fy + 0.12, rnd(-0.1, 0.35),
            side * rnd(0.6, 2.8), rnd(2, 5), rnd(1.5, 6),
            rnd(0.25, 0.42), 0.3, 0.1, SHAPE.star, [0xffd23a, 0xffffff, 0xff8a1f][(Math.random() * 3) | 0], 1, 15, 0.5, true, 0, rnd(-8, 8));
        }
        if (Math.random() < 0.4) {
          normal.spawn(pl.x + rnd(-0.25, 0.25), fy + 0.1, 0.35, rnd(-0.6, 0.6), rnd(0.3, 0.9), rnd(1, 2.5),
            rnd(0.28, 0.42), 0.25, 0.6, SHAPE.puff, dustCol, 0.85, -0.4, 2.5, true);
        }
      }
      if (!reduceMotion) {
        slideStreakAcc += dt;
        while (slideStreakAcc > 0.05) {
          slideStreakAcc -= 0.07;
          streak(pl.x + (Math.random() < 0.5 ? -1 : 1) * rnd(0.25, 0.5), fy + 0.05, 0.9, 0, 5, 1.1, 0.22, 0.55, false);
        }
      }
      slideMoves(dt, fy, st.speed);
    } else if (slideKind >= 0) {
      slideKind = -1;
      for (const t of slideTrails) if (t && t.owner === 'slide') { t.on = false; t.owner = null; }
    }

    // power-up auras
    if (running && !game.halted) {
      if (senseActive) {
        senseAcc -= dt;
        if (senseAcc <= 0) {
          senseAcc = rnd(0.2, 0.42);
          const n = Math.random() < 0.35 ? 2 : 1;
          for (let k = 0; k < n; k++) squiggle(0.62, 0.85, 0.6, 0.2, 0.9, 0.4);
        }
      }
      if (magnetActive) {
        magAcc -= dt;
        if (magAcc <= 0) { magAcc = 0.95; magnetPulse(true); }
      }
      if (bugleActive) { // altın parıltı kuyruğu: scroll onu kendiliğinden arkaya taşır
        bugleAcc -= dt;
        while (bugleAcc <= 0) {
          bugleAcc += 0.07;
          glow.spawn(pl.x + rnd(-0.35, 0.35), pl.y + rnd(0.3, 1.8), rnd(-0.1, 0.3),
            rnd(-0.6, 0.6), rnd(0.6, 1.8), rnd(-0.5, 0.6),
            rnd(0.35, 0.6), 0.24, 0.02, SHAPE.star, [0xffd23a, 0xfff2a0, 0xffb52e][(Math.random() * 3) | 0],
            0.9, -0.4, 1.2, true, 0, rnd(-7, 7));
        }
        paperAcc -= dt;
        if (paperAcc <= 0 && !reduceMotion) { // a page caught by the wind flies past him
          paperAcc = rnd(0.4, 0.7);
          const side = Math.random() < 0.5 ? -1 : 1;
          const m = marks.stamp(MARK.paper, side * rnd(1.4, 2.6), pl.y + rnd(1.6, 3), -rnd(5, 8), 0.65, 0.65, 1.1);
          m.vx = -side * rnd(0.6, 1.6); m.vy = -rnd(0.2, 0.8); m.vz = rnd(5, 8); m.spin = rnd(-6, 6); m.angle = rnd(0, 6.28);
        }
      }
      if (st.swingTime > 0) { // ağ kuyruğu: arkada kıvrılan beyaz şerit + uçuşan ağ parıltısı
        swingTrailAcc -= dt;
        while (swingTrailAcc <= 0) {
          swingTrailAcc += 0.055;
          const w = normal.spawn(pl.x + rnd(-0.22, 0.22), pl.y + rnd(0.2, 1.4), 0.1,
            0, rnd(-0.3, 0.4), rnd(1, 2.2), rnd(0.3, 0.5), 1.9, 1.4, SHAPE.streak, 0xf7fbff, 0.5, 0, 0, true);
          normal.rot[w] = Math.PI / 2 + rnd(-0.35, 0.35);
          normal.spin[w] = 0;
        }
        swingSparkAcc -= dt;
        while (swingSparkAcc <= 0) {
          swingSparkAcc += 0.12;
          glow.spawn(pl.x + rnd(-0.5, 0.5), pl.y + rnd(0.1, 1.6), rnd(-0.2, 0.3),
            rnd(-0.8, 0.8), rnd(0, 1.2), rnd(1.5, 4), rnd(0.3, 0.5), 0.28, 0.02, SHAPE.star,
            [0xffffff, 0xbfe6ff, 0xffd23a][(Math.random() * 3) | 0], 0.9, 0, 1.2, true, 0, rnd(-6, 6));
        }
      }
      if (st.decoyTime > 0 && game.decoy && game.decoy.spare > 0) { // affedilmiş bir tökezleme bekliyor
        decoyShineAcc -= dt;
        while (decoyShineAcc <= 0) {
          decoyShineAcc += 0.4;
          glow.spawn(pl.x + rnd(-0.55, 0.55), pl.y + rnd(0.5, 1.7), rnd(-0.25, 0.3),
            rnd(-0.4, 0.4), rnd(0.3, 1), rnd(0.6, 1.8), rnd(0.35, 0.55), 0.22, 0.02, SHAPE.star,
            Math.random() < 0.25 ? 0xe0262c : SILK, 0.85, 0, 1, true, 0, rnd(-6, 6));
        }
      }
      if (st.wallTime > 0) { // duvar: ayaklarının dibinde tuğla tozu ve çatlak parçaları
        const side = game.wall && game.wall.active ? game.wall.side : (pl.x >= 0 ? 1 : -1);
        const wx = side * WL.x;
        wallDustAcc -= dt;
        while (wallDustAcc <= 0) {
          wallDustAcc += 0.035;
          normal.spawn(wx - side * rnd(0.02, 0.3), pl.y + rnd(0.02, 0.5), rnd(-0.15, 0.35),
            rnd(-0.5, 0.5), -rnd(1.2, 3.4), rnd(1.5, 4.5), rnd(0.3, 0.5), 0.3, 0.7, SHAPE.puff,
            dustCol, 0.8, -0.3, 1.6, true);
          if (Math.random() < 0.5) {
            normal.spawn(wx - side * rnd(0.05, 0.35), pl.y + rnd(0.1, 1.1), rnd(-0.1, 0.4),
              rnd(-0.8, 0.8), -rnd(1, 3), rnd(2, 5), rnd(0.3, 0.55), 0.14, 0.05, SHAPE.square,
              BRICK[(Math.random() * BRICK.length) | 0], 1, 14, 0.7, true, 0, rnd(-12, 12));
          }
        }
        if (!reduceMotion) { // ve tuğlalar ondan uzağa kayar
          wallLineAcc -= dt;
          while (wallLineAcc <= 0) {
            wallLineAcc += 0.05;
            streak(wx - side * rnd(0.15, 0.55), pl.y + rnd(-1.2, 2.6), rnd(-1.5, 1.5),
              0, st.speed * 0.5, 2.6, 0.22, 0.5, true);
          }
        }
      }
      if (st.tracerTime > 0) { // şeritten yükselen parıltı: iz onun üstünde kaldığını gösterir
        tracerGlintAcc -= dt;
        while (tracerGlintAcc <= 0) {
          tracerGlintAcc += 0.09;
          const tx = (game.tracer ? game.tracer.onX : pl.x) + rnd(-TR.ribbonWidth / 2, TR.ribbonWidth / 2);
          glow.spawn(tx, floorY() + 0.12, rnd(-0.2, 0.2), rnd(-0.3, 0.3), rnd(1.2, 2.6), rnd(-0.4, 0.8),
            rnd(0.25, 0.45), 0.2, 0.02, SHAPE.star, TRAIL[(Math.random() * TRAIL.length) | 0],
            0.9, 0, 1, true, 0, rnd(-6, 6));
        }
      }
    }

    // 18 speed: past ~30 % of the speed range, long white dashes whip along the deck either
    // side of him (more and longer the faster he goes), drawn along their screen direction
    if (live && !reduceMotion && !st.intro) {
      const k = THREE.MathUtils.clamp((st.speed - CONFIG.startSpeed) / Math.max(1, CONFIG.maxSpeed - CONFIG.startSpeed), 0, 1);
      if (k > 0.3) {
        speedDashAcc -= dt;
        while (speedDashAcc <= 0) {
          speedDashAcc += 0.16 - 0.1 * k;
          let x = rnd(-3.4, 3.4);
          if (Math.abs(x - pl.x) < 0.7) x += x < pl.x ? -0.7 : 0.7;
          const y = floorY() + rnd(0.05, 0.6), z = -rnd(3, 14), vz = st.speed * 0.8;
          _v.set(x, y, z).project(camera);
          _sp.set(x, y, z + 1).project(camera);
          const h = normal.spawn(x, y, z, 0, 0, vz, 0.24, 1.4 + 1.6 * k, 1.2 + 1.4 * k, SHAPE.streak, 0xf6fbff, 0.35 + 0.3 * k, 0, 0, true);
          normal.rot[h] = Math.atan2(-(_sp.x - _v.x) * camera.aspect, -(_sp.y - _v.y));
          normal.spin[h] = 0;
        }
      }
    }

    // Örümcek Yayı: taban parıltısı ayakların üstünde durur, sıçrayışta alevlenir
    if (springActive) {
      soleBoost = Math.max(0, soleBoost - dt * 3);
      const w = 1 + 0.09 * Math.sin(simTime * 9);
      for (const s of soles) {
        s.sprite.position.set(pl.x + s.dx, pl.y + 0.12 + soleBoost * 0.06, 0.06);
        s.sprite.scale.setScalar((0.42 + soleBoost * 0.2) * w);
        s.sprite.material.opacity = THREE.MathUtils.clamp(0.5 + 0.16 * Math.sin(simTime * 9) + soleBoost * 0.5, 0, 1);
      }
    }

    // pixel scale for point sizes
    // (sizes are also boosted when the portrait camera pulls back, so effects stay readable)
    const pull = THREE.MathUtils.clamp(camera.position.z / CONFIG.camera.distance, 1, 2.2);
    const scale = pull * (game.renderer ? game.renderer.domElement.height : 800) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    for (const s of systems) {
      s.material.uniforms.uScale.value = scale;
      s.update(dt, dz, pl.x, pl.y, simTime);
    }
    smears.update(dt, dz, camera, pl.x, pl.y);
    marks.update(dt, dz, camera);

    // text sprites
    for (const s of texts) {
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) { s.active = false; s.sprite.visible = false; continue; }
      let sc;
      if (s.calm) sc = 1; // reduced motion: no pop, no rise
      else if (k < 0.15) { const u = k / 0.15; sc = 0.25 + 1.0 * (1 - (1 - u) * (1 - u)); } // pop in, overshoot
      else if (k < 0.3) sc = 1.25 - 0.25 * ((k - 0.15) / 0.15);
      else sc = 1;
      if (k > 0.72) { const u = (k - 0.72) / 0.28; sc *= 1 - 0.25 * u; s.sprite.material.opacity = 1 - u; }
      if (s.wobble) { // speech bubble: shakes with fright
        s.sprite.material.rotation = Math.sin(s.t * 24) * 0.09;
        sc *= 1 + 0.05 * Math.sin(s.t * 19);
      }
      if (s.spin) { // gazete sayfası / diyafon: dönerek yerine oturur
        const u = Math.min(1, s.t / (s.life * 0.32));
        s.sprite.material.rotation = s.rot0 + (1 - u) * (1 - u) * -2.6;
      }
      s.sprite.scale.set(s.baseW * sc, s.baseW * sc * s.aspect, 1);
      if (!s.wobble && !s.calm) s.sprite.position.y += dt * 0.6;
      if (s.scroll) s.sprite.position.z += dz;
    }

    // shockwave ring
    if (ringT >= 0) {
      ringT += dt;
      const k = ringT / RING_TIME;
      if (k >= 1) { ring.visible = false; ringT = -1; }
      else {
        const e = 1 - (1 - k) * (1 - k);
        ring.position.set(pl.x, pl.y + 0.9, -0.6 - e * 26);
        ring.scale.setScalar(0.8 + e * 9);
        ringMat.opacity = (1 - k) * 0.9;
      }
    }

    if (introVenomUntil && performance.now() > introVenomUntil) {
      introVenomUntil = 0;
      if (!venomOn) dom.venom.hidden = true;
    }

    // speed lines (cheap: updates the DOM at most ~8x per second, only when the value changes)
    speedAcc += dt;
    if (speedAcc > 0.12) {
      speedAcc = 0;
      let o = 0;
      if (running && !game.halted && !reduceMotion) {
        const k = THREE.MathUtils.clamp((st.speed - CONFIG.startSpeed) / Math.max(1, CONFIG.maxSpeed - CONFIG.startSpeed), 0, 1);
        o = k < 0.06 ? 0 : 0.1 + 0.4 * k * k;
        if (st.swingTime > 0) o = Math.max(o, 0.5); // Ağ Salınışı: yukarıda hep hız çizgisi
      }
      if (introSpeedUntil > performance.now()) o = Math.max(o, 0.45);
      o = Math.round(o * 40) / 40;
      if (o !== speedO) {
        speedO = o;
        dom.speed.hidden = o <= 0;
        dom.speed.style.opacity = String(o);
      }
    }
  }
  raf = requestAnimationFrame(tick);

  // console handle (game.fx._debug.step(dt) drives a hidden / stepped page)
  return game.fx = {
    dispose() {
      cancelAnimationFrame(raf);
      scene.remove(normal.points, glow.points, ring, smears.mesh, marks.mesh, ...soles.map((s) => s.sprite));
      for (const t of texts) scene.remove(t.sprite);
      dom.root.remove();
    },
    // all word textures, for the start-up warm-up (src/warmup.js)
    textures: [...Object.values(wordTex), soleTex, marksTex],
    // for console testing
    _debug: { dbg, normal, glow, texts, dom, smears, marks, step: (dt) => frame(dt), get ironActive() { return ironActive; }, get venomOn() { return venomOn; } },
  };
}
