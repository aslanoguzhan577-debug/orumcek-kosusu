// skillBlackPanther.js — Black Panther: "Kinetic Release" (Vibranyum Şok)
//
// Gameplay (unchanged): 1 charge, 5.5 s, +14 m/s; on activation every obstacle within 16 m is
// shattered, then a growing kinetic barrier (1.5 -> 7.5 m, +2 m reach) keeps shattering what
// comes in; a hit is absorbed (shatter + 1.5 s grace).
// Look (vfxCore.js + own pools, everything built at load, no lights):
//   * absorb (0 - 0.16 s): violet streaks pour into him, the suit's kinetic lines fill from the
//     boots up, he coils into a crouch with his arms crossed (panther.js pose); everything within
//     reach is already locked inside growing vibranium crystal clusters;
//   * release (0.16 s): freeze frame, lilac comic panel, arms flung wide; a crystalline violet
//     shock wall (front arc only, never through the lens) and two ground rings race out, each
//     crystal cluster shatters into violet crystal rubble the moment the wall reaches it; a ring
//     of Wakandan glyphs flares under his feet; WHOOM!, halftone burst, camera kick;
//   * barrier: a faint faceted kinetic shell round him that ripples from the impact point and
//     flashes whenever it shatters something or absorbs a hit (the energy flows back in);
//     the glyph ring keeps glowing under him for the whole skill;
//   * two violet afterimages trail him on lane changes and jumps.
//   * no dome over the camera, nothing in front of the lens.

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { emit } from '../events.js';
import { game } from '../game.js';
import {
  chunkBurst, sparkBurst, burst, sticker, groundRing, impactFrame, hitStop, kick, sfx,
  ghostLayer, ghostMaterial, triggerCameraShake, ToonPool, canvasTex,
} from '../vfxCore.js';
import { toonMaterial } from '../models/toon.js';
import { createStreaks } from './skillIronMan.js';

export const VIBRANIUM_SVG_ICON = `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="50" r="44" fill="#2a1846" stroke="#1c1016" stroke-width="5"/>
  <polygon points="50,14 81,32 81,68 50,86 19,68 19,32" fill="none" stroke="#b48cff" stroke-width="4"/>
  <path d="M50 26 L50 74 M30 38 L70 62 M30 62 L70 38" stroke="#efe3ff" stroke-width="4" stroke-linecap="round"/>
  <circle cx="50" cy="50" r="8" fill="#efe3ff" stroke="#1c1016" stroke-width="3"/>
</svg>`;

const VIOLET = 0x6b3fb8, LILAC = 0xb48cff, PALE = 0xefe3ff;
const CRYSTAL = [0x5b3a8c, LILAC, PALE, 0x8a63d2];
const RING_R1 = 16, RING_LIFE = 0.5;
const DURATION = 5.5;
const RELEASE = 0.16;    // the coiled crouch before the shock (visual only: obstacles are gone at once)
const WALL_T = 0.3;      // the shock wall reaches 16 m (crystals shatter as it arrives)
const CRYSTALS = 48;

const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOTION = reduceMotion ? 0.25 : 1;
const _v = new THREE.Vector3();
const _c = new THREE.Color();
const _pos = new THREE.Vector3();
const _hit = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);

// the shock wall: an open cylinder band, faceted crystal stripes, jagged top, front arc only
const WALL_VERT = /* glsl */`
uniform float uR;
uniform float uH;
varying vec3 vP;
void main() {
  vec3 p = position;
  p.xz *= uR;
  p.y *= uH;
  vP = vec3(position.x, position.y, position.z);
  gl_Position = projectionMatrix * viewMatrix * curveWorld(modelMatrix * vec4(p, 1.0));
}`;
const WALL_FRAG = /* glsl */`
uniform float uA;
varying vec3 vP;
void main() {
  float ang = atan(vP.z, vP.x);
  float facet = fract(ang * 7.64);                       // ~48 facets round
  float jag = 0.55 + 0.45 * abs(sin(ang * 23.0)) * (0.6 + 0.4 * abs(sin(ang * 61.0)));
  if (vP.y > jag) discard;
  float front = smoothstep(0.3, -0.25, vP.z);            // never toward the camera
  float y = vP.y / jag;
  vec3 col = mix(vec3(0.42, 0.25, 0.85), vec3(0.75, 0.6, 1.0), step(0.5, facet));
  col = mix(col, vec3(1.0), step(0.86, y) + step(y, 0.08));  // lit rim at the top, white foot
  float a = uA * front * (1.0 - 0.55 * y);
  gl_FragColor = vec4(col * a, 1.0);
}`;

// kinetic barrier: faceted lattice shell, fresnel rim, ripple from the last hit
const SHELL_VERT = /* glsl */`
uniform vec3 uHitDir;
uniform float uHitT;
varying vec3 vL;
varying float vF;
varying float vRip;
void main() {
  vec3 n = normalize(position);
  float d = acos(clamp(dot(n, uHitDir), -1.0, 1.0));
  float front = d * 6.0 - uHitT * 22.0;
  float rip = sin(front) * exp(-uHitT * 3.0) * exp(-d * 0.8) * step(front, 0.0) * step(-9.5, front);
  vRip = max(rip, 0.0);
  vec3 p = position + n * rip * 0.09;
  vL = p;
  vec4 mv = viewMatrix * curveWorld(modelMatrix * vec4(p, 1.0));
  vF = 1.0 - abs(dot(normalize(normalMatrix * n), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const SHELL_FRAG = /* glsl */`
uniform float uOn;
uniform float uFlash;
uniform float uTime;
varying vec3 vL;
varying float vF;
varying float vRip;
void main() {
  vec3 q = vL * 4.2;
  float c1 = abs(fract(q.y + abs(q.x) * 0.58 + uTime * 0.15) - 0.5);
  float c2 = abs(fract(q.x * 0.58 + q.z * 0.58) - 0.5);
  float lat = 1.0 - smoothstep(0.035, 0.07, min(c1, c2));
  float rim = vF * vF * vF;
  float a = uOn * (rim * 0.55 + lat * (0.12 + 0.5 * rim)) + uFlash * (0.25 * lat + rim * 0.6) + vRip * 0.9;
  vec3 col = mix(vec3(0.42, 0.24, 0.9), vec3(0.93, 0.86, 1.0), clamp(vRip + uFlash * 0.5 + rim * 0.3, 0.0, 1.0));
  gl_FragColor = vec4(col * a, 1.0);
}`;

// ring of Wakandan glyphs under his feet (drawn once, white, tinted by the material)
function drawRunes(g, W) {
  g.clearRect(0, 0, W, W);
  const c = W / 2;
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, 6.283); g.stroke(); };
  ring(W * 0.47, 5);
  ring(W * 0.43, 2);
  ring(W * 0.3, 3);
  // glyphs between the two outer rings: chevrons, dots, bars, little triangles
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.save();
    g.translate(c + Math.cos(a) * W * 0.37, c + Math.sin(a) * W * 0.37);
    g.rotate(a + Math.PI / 2);
    g.lineWidth = 3;
    const k = i % 4;
    g.beginPath();
    if (k === 0) { g.moveTo(-7, 4); g.lineTo(0, -6); g.lineTo(7, 4); g.stroke(); }
    else if (k === 1) { g.arc(0, 0, 3.5, 0, 6.283); g.fill(); }
    else if (k === 2) { g.moveTo(-6, -6); g.lineTo(-6, 6); g.moveTo(0, -6); g.lineTo(0, 6); g.moveTo(6, -2); g.lineTo(6, 6); g.stroke(); }
    else { g.moveTo(0, -7); g.lineTo(6, 5); g.lineTo(-6, 5); g.closePath(); g.stroke(); }
    g.restore();
  }
  // inner hexagon and spokes (the claw-necklace triangle motif)
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = c + Math.cos(a) * W * 0.27, y = c + Math.sin(a) * W * 0.27;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    g.beginPath(); g.moveTo(c + Math.cos(a) * W * 0.12, c + Math.sin(a) * W * 0.12); g.lineTo(c + Math.cos(a) * W * 0.27, c + Math.sin(a) * W * 0.27); g.stroke();
  }
}

// kinetic lines: chevrons + seams in the mesh's own space, revealed from the floor upward
const LINES_VERT = /* glsl */`
varying vec3 vLocal;
varying float vWy;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * vec4(position + normal * 0.004, 1.0);
  vWy = w.y;
  vec4 mv = viewMatrix * curveWorld(w);
  mv.xyz -= normalize(mv.xyz) * 0.01;
  gl_Position = projectionMatrix * mv;
}`;
const LINES_FRAG = /* glsl */`
uniform float uCharge;
uniform float uTime;
uniform float uFloor;
uniform float uFade;
uniform vec3 uColor;
uniform vec3 uHot;
varying vec3 vLocal;
varying float vWy;
void main() {
  vec3 p = vLocal * 10.0;
  float c1 = abs(fract(p.y + abs(p.x) * 0.7) - 0.5);
  float c2 = abs(fract(p.x * 0.5 + 0.25) - 0.5) * 1.8;
  float d = min(c1, c2);
  float w = 0.055;
  float line = 1.0 - smoothstep(w - fwidth(d), w + fwidth(d), d);
  float h = vWy - uFloor;
  float reveal = step(h, uCharge * 1.9) * uFade;
  if (line * reveal < 0.5) discard;
  float pulse = 0.5 + 0.5 * sin(uTime * 9.0 - h * 7.0);
  gl_FragColor = vec4(mix(uColor, uHot, pulse * uCharge), 1.0);
}`;

export class BlackPantherSkill {
  constructor({ scene, player, obstacles, cameraRig, chaser } = {}) {
    this.scene = scene;
    this.player = player;
    this.obstacles = obstacles;
    this.cameraRig = cameraRig;
    this.chaser = chaser;

    this.name = 'panther';
    this.label = 'VİBRANYUM ŞOKU';
    this.duration = DURATION;
    this.maxTime = DURATION;
    this.timeRemaining = 0;
    this.timeAlive = 0;
    this.active = false;
    this.charges = 1;
    this.maxCharges = 1;
    this.mode = 'panther';
    this.vibraniumSvgIcon = VIBRANIUM_SVG_ICON;
    this.baseSpeed = null;
    this._lastShatterCheck = 0;

    this.charge = 0;   // 0..1 kinetic energy (suit lines)
    this.fade = 0;     // 0..1 overlay visibility (fades out after the skill)
    this.model = null;
    this.pose = null;
    this.overlay = null;
    this.trails = null;
    this.hist = new Float32Array(32 * 3); // x, y, t ring buffer for the afterimages
    this.histHead = 0;
    this.released = true;  // the release beat (RELEASE s after activation) has played
    this.absorbT = 9;      // seconds since the streaks last started pouring in
    this.wallT = 9;        // seconds since the shock wall left
    this.runeA = 0;        // glyph ring brightness (decays to the idle glow)
    this.flash = 0;        // barrier flash
    this.post = 0;         // fade-out after the skill
    this.linesMat = new THREE.ShaderMaterial({
      uniforms: {
        uCharge: { value: 0 }, uTime: { value: 0 }, uFloor: { value: 0 }, uFade: { value: 1 },
        uColor: { value: new THREE.Color(0x8a5cf0) }, uHot: { value: new THREE.Color(PALE) },
      },
      vertexShader: LINES_VERT, fragmentShader: LINES_FRAG, fog: false,
    });
    if (!scene) return; // logic-only use (tests)

    // vibranium crystal clusters (encase the obstacles, then shatter): outlined toon instances
    const cg = new THREE.OctahedronGeometry(0.5, 0).scale(0.55, 1.5, 0.55);
    const og = cg.clone();
    const pa = og.attributes.position, na = og.attributes.normal;
    for (let i = 0; i < pa.count; i++) { _v.fromBufferAttribute(pa, i).normalize(); na.setXYZ(i, _v.x, _v.y, _v.z); } // round normals: gap-free outline
    this.crystals = new ToonPool(scene, cg, CRYSTALS, toonMaterial(0xffffff, { emissive: 0x2b1658 }), 0.05, og);

    // shock wall (front arc), barrier shell, glyph ring, absorbing streaks
    this.wallMat = new THREE.ShaderMaterial({
      uniforms: { uR: { value: 1 }, uH: { value: 1 }, uA: { value: 0 } },
      vertexShader: WALL_VERT, fragmentShader: WALL_FRAG,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, 0.5, 0), this.wallMat);
    this.shellMat = new THREE.ShaderMaterial({
      uniforms: { uHitDir: { value: new THREE.Vector3(0, 0, -1) }, uHitT: { value: 9 }, uOn: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 } },
      vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    });
    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), this.shellMat);
    this.runes = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      map: canvasTex(256, 256, drawRunes), color: LILAC, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    this.streaks = createStreaks(22, 0x7d4dff, PALE, 2.6);
    this.wall.renderOrder = 12; this.shell.renderOrder = 12; this.runes.renderOrder = 4;
    for (const m of [this.wall, this.shell, this.runes, this.streaks]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  }

  // HeroSpecials.prepare (load time): overlay + afterimage copies of the Panther model
  prepare(model) {
    this.model = model;
    this.pose = (model.root && model.root.userData.fx) || null;
    this.overlay = ghostLayer(model, this.linesMat);
    this.trails = [ghostMaterial(VIOLET, 0.55, 0.3), ghostMaterial(LILAC, 0.32, 0.45)].map((m) => ghostLayer(model, m));
  }

  activate(duration) {
    if (this.active) return false;
    if (game && (game.halted || (this.player && this.player.controlsLocked))) return false;

    this.active = true;
    this.timeAlive = 0;
    // per-activation duration: the shock radius below stays normalized to it
    const dur = Number.isFinite(duration) && duration > 0 ? duration : DURATION;
    this.duration = dur;
    this.maxTime = dur;
    this.timeRemaining = dur;
    this._lastShatterCheck = 0;

    this.baseSpeed = game.state ? game.state.speed : 18;
    game.speedOverride = Math.min(CONFIG.topSpeed + 14, this.baseSpeed + 14);

    const p = this.player;
    const chest = new THREE.Vector3(p ? p.x : 0, (p ? p.y : 0) + 0.85, 0);
    this.charge = 0.3;
    this.fade = 1;
    this.post = 0;
    this.histHead = 0;
    this.hist.fill(0);

    // absorb: the energy pours in, he coils; the release itself plays RELEASE s later (_release)
    this.released = false;
    this.absorbT = 0;
    if (this.runes) this.runeA = 0.5;

    if (this.chaser && this.chaser.isNear && typeof this.chaser._dropBack === 'function') this.chaser._dropBack();

    this.shatterNearbyObstacles(16.0, true);

    emit('vibraniumShockwave', { position: chest });
    emit('specialOn', { mode: 'panther', duration: this.duration });
    return true;
  }

  // the release beat: freeze, panel, shock wall + rings, glyphs flare, WHOOM
  _release() {
    this.released = true;
    const p = this.player;
    const chest = _pos.set(p.x, p.y + 0.85, 0);
    this.charge = 0.45; // spent into the shock, builds up again as he runs
    hitStop(0.07);
    impactFrame({ at: chest, bg: 0xe9dcff, dot: 0xc9a8ff, line: 0x5b3a8c });
    groundRing({ x: p.x, y: p.floorY, z: 0 }, { r0: 0.5, r1: RING_R1, width: 0.7, life: RING_LIFE, color: 0xc9a8ff, edge: 0xffffff });
    groundRing({ x: p.x, y: p.floorY, z: 0 }, { r0: 0.3, r1: 7, width: 0.45, life: 0.42, color: VIOLET, edge: LILAC });
    burst('halftone', _v.set(p.x, p.y + 0.95, -0.4), { color: LILAC, size: 1.3, grow: 3.8, life: 0.45 });
    sparkBurst(chest, { n: 16, speed: 8, up: 0.1, colors: [LILAC, PALE, 0xffffff], scroll: false });
    sparkBurst(_v.set(p.x, p.floorY + 0.3, 0), { n: 14, speed: 12, up: -0.3, flat: 1, life: 0.4, width: 0.09, colors: [PALE, LILAC, 0xffffff], scroll: false, grav: 4 });
    sticker('whoom', _v.set(p.x > 0.5 ? -1.3 : 1.3, 2.4, -1.4), { follow: p.root, life: 0.85 });
    kick(0.5 * (reduceMotion ? 0.5 : 1));
    triggerCameraShake(this.cameraRig, 0.26 * MOTION, 0.35);
    this.wallT = 0;
    this.runeA = 1.6;
    this.flash = 1;
  }

  update(time, dt) {
    if (dt === undefined) { dt = time || 0.016; time = this.timeAlive; }
    this._visuals(dt);
    if (!this.active) return;
    if (game && game.halted) return;

    this.timeAlive += dt;
    if (!this.released && this.timeAlive >= RELEASE) this._release();
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.deactivate();
      return;
    }
    if (this.baseSpeed != null && game.state) game.speedOverride = Math.min(CONFIG.topSpeed + 14, this.baseSpeed + 14);

    // kinetic barrier radius (same curve as before: 1.5 -> 7.5 m, a little pulse)
    const progress = Math.min(1.0, this.timeAlive / this.duration);
    const expandEase = 1.0 - Math.pow(1.0 - Math.min(1.0, progress * 1.8), 3.0);
    const currentRadius = (1.5 + 6.0 * expandEase) * (1.0 + Math.sin(this.timeAlive * 34.0) * 0.055);
    if (this.timeAlive - this._lastShatterCheck > 0.06) {
      this._lastShatterCheck = this.timeAlive;
      this.shatterNearbyObstacles(Math.min(16.0, currentRadius + 2.0));
    }
    // absorbing: lines fill fast during the coil; afterwards they build up slowly
    this.charge = Math.min(1, this.charge + dt * (this.released ? 0.14 : 5));
  }

  _visuals(dt) {
    const p = this.player;
    this._fx(dt);
    if (!this.overlay || !p) return;
    const mine = p.model === this.model;
    if (!this.active) this.fade = Math.max(0, this.fade - dt * 2.5);
    const showLines = mine && this.fade > 0;
    this.overlay.setVisible(showLines);
    if (showLines) {
      const u = this.linesMat.uniforms;
      u.uCharge.value = this.charge;
      u.uTime.value += dt;
      u.uFloor.value = p.y;
      u.uFade.value = this.fade > 0.05 ? 1 : 0;
      // fade out top-down: the charge drains
      if (!this.active) this.charge = Math.max(0, this.charge - dt * 2.2);
      this.overlay.sync();
    }
    // afterimages: where he was 0.07 s / 0.14 s ago
    const t = this.timeAlive;
    const H = this.hist;
    const k = (this.histHead % 32) * 3;
    H[k] = p.x; H[k + 1] = p.y; H[k + 2] = t;
    this.histHead++;
    for (let i = 0; i < 2; i++) {
      const layer = this.trails[i];
      let on = false;
      if (this.active && mine) {
        const lag = 0.07 * (i + 1);
        for (let j = 1; j < 32 && j < this.histHead; j++) {
          const q = ((this.histHead - 1 - j + 3200) % 32) * 3;
          if (t - H[q + 2] >= lag) {
            const dx = H[q] - p.x, dy = H[q + 1] - p.y;
            if (dx * dx + dy * dy > 0.04) {
              on = true;
              layer.meshes[0].material.uniforms.uOffset.value.set(dx, dy, 0.15 * (i + 1));
            }
            break;
          }
        }
      }
      layer.setVisible(on);
      if (on) layer.sync();
    }
  }

  // own pools / meshes: crystals, wall, shell, glyphs, streaks, pose weights
  _fx(dt) {
    const p = this.player;
    if (!this.crystals || !p) return;
    const running = game.state && game.state.mode === 'running' && !game.halted;
    this.crystals.update(dt, running ? (game.state.speed || 0) * dt : 0);
    const on = this.active || this.post > 0;
    if (!this.active && this.post > 0) this.post = Math.max(0, this.post - dt);

    // absorbing streaks
    this.absorbT += dt;
    const sk = this.absorbT / (RELEASE + 0.02);
    this.streaks.visible = sk < 1;
    if (sk < 1) {
      this.streaks.position.set(p.x, p.y + 0.8, 0);
      this.streaks.material.uniforms.uT.value = sk;
    }

    // shock wall: R(t) inverts the crystal delays, so it reaches each cluster as it shatters
    this.wallT += dt;
    const wt = this.wallT / WALL_T;
    this.wall.visible = wt < 1.5;
    if (this.wall.visible) {
      const u = this.wallMat.uniforms;
      u.uR.value = 0.6 + RING_R1 * Math.sqrt(Math.min(1, wt));
      u.uH.value = 1.9 * (1 - 0.55 * Math.min(1, wt)) + 0.2;
      u.uA.value = Math.min(1, (1.5 - wt) * 1.6);
      this.wall.position.set(p.x, p.floorY, 0);
    }

    // glyph ring: flares on the release / a hit, then glows quietly under him
    const idle = this.active ? 0.35 + 0.08 * Math.sin(this.timeAlive * 6) : 0;
    this.runeA = Math.max(idle * Math.min(1, this.fade * 2), this.runeA - dt * 2.2);
    this.runes.visible = this.runeA > 0.02 && on;
    if (this.runes.visible) {
      const flare = Math.max(0, this.runeA - 0.45);
      this.runes.position.set(p.x, p.floorY + 0.03, 0);
      this.runes.scale.setScalar(4.2 + 2.6 * flare);
      this.runes.rotation.y += dt * (0.5 + flare * 3);
      this.runes.material.opacity = Math.min(1, this.runeA);
    }

    // kinetic shell
    this.flash = Math.max(0, this.flash - dt * 3.5);
    const su = this.shellMat.uniforms;
    su.uHitT.value += dt;
    su.uTime.value += dt;
    su.uFlash.value = this.flash;
    su.uOn.value = this.active && this.released ? 0.55 * Math.min(1, this.fade) : 0;
    // hidden while the shock wall is out: it reads as part of the release anyway (saves a draw call at the peak)
    this.shell.visible = this.active ? this.released && this.wallT > WALL_T * 1.5 : this.flash > 0.02;
    if (this.shell.visible) {
      this.shell.position.set(p.x, p.y + (p.sliding ? 0.45 : 0.82), 0);
      this.shell.scale.set(1.05, 1.2, 1.05);
    }

    // pose: coil during the absorb, arms flung wide on the release
    if (this.pose) {
      const a = this.absorbT;
      this.pose.crouch = this.active && !this.released ? Math.min(1, a / 0.05) : 0;
      this.pose.release = this.released && this.active ? Math.max(0, 1 - Math.max(0, this.timeAlive - RELEASE - 0.12) / 0.5) : 0;
    }
  }

  // the barrier flashes and ripples from where something struck it (world position)
  _ripple(x, y, z) {
    const p = this.player;
    _hit.set(x - p.x, y - (p.y + 0.82), z).normalize();
    this.shellMat.uniforms.uHitDir.value.copy(_hit);
    this.shellMat.uniforms.uHitT.value = 0;
    this.flash = 1;
  }

  // a cluster of vibranium crystals where an obstacle was, alive until it shatters
  _encase(x, y0, y1, z, life) {
    const C = this.crystals;
    if (!C) return;
    for (let i = 0; i < 5; i++) {
      const s = rnd(0.55, 1.0) * Math.min(1.6, 0.6 + (y1 - y0) * 0.55);
      const k = C.spawn(x + rnd(-0.75, 0.75), rnd(y0, Math.max(y0, y1 - 0.2)) + s * 0.3, z + rnd(-0.4, 0.4), 0, 0, 0,
        life + 0.02, s, s * 1.08, CRYSTAL[i % CRYSTAL.length], { floor: -100 });
      C.rot[k * 3] = rnd(-0.35, 0.35); C.rot[k * 3 + 2] = rnd(-0.35, 0.35);
    }
  }

  // every obstacle in reach: removed now; its crystal burst waits until the ring gets there
  shatterNearbyObstacles(radius = 16.0, release = false) {
    if (!this.obstacles || !this.obstacles.active) return 0;
    const list = this.obstacles.active;
    const px = this.player ? this.player.x : 0;
    let count = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (!o) continue;
      const nearFace = o.z;
      const farFace = o.z - (o.length || 0);
      if (!(nearFace >= -radius && farFace <= 4.0 && Math.abs(o.x - px) <= radius)) continue;
      const part = o.parts && o.parts[0];
      const cy = part ? (part.y0 + part.y1) * 0.5 : 1.0;
      const pos = _pos.set(o.x, cy, Math.min(nearFace, Math.max(farFace, -2)));
      const dist = Math.hypot(o.x - px, pos.z);
      // the release: locked in crystal at once, shattered when the shock wall arrives
      const delay = release ? RELEASE + Math.min(WALL_T, (dist / RING_R1) ** 2 * WALL_T) : 0.05;
      // (not right beside him: a cluster there would hide him from the chase camera)
      if (pos.z < -3) this._encase(o.x, part ? part.y0 : 0, part ? part.y1 : 1.2, pos.z, delay);
      chunkBurst(pos, { n: 10, force: 9, size: 0.24, colors: CRYSTAL, delay, floor: 0 });
      sparkBurst(pos, { n: 6, speed: 7, colors: [LILAC, PALE], delay });
      if (!release && this.shellMat) this._ripple(o.x, cy, pos.z);
      this.obstacles.remove(o);
      emit('vibraniumShatter', { position: pos.clone() });
      count++;
    }
    if (count > 0) {
      this.obstacles.grace(0.35);
      this.charge = Math.min(1, this.charge + 0.12 * count);
      sfx('crash', { position: new THREE.Vector3(px, 1, -3) });
    }
    return count;
  }

  absorbHit(hit) {
    if (!this.active) return false;
    const p = this.player;
    if (hit && hit.obstacle) {
      const o = hit.obstacle;
      const cy = o.parts && o.parts[0] ? (o.parts[0].y0 + o.parts[0].y1) * 0.5 : 1.0;
      const pos = hit.position ? hit.position.clone() : new THREE.Vector3(o.x, cy, o.z);
      chunkBurst(pos, { n: 12, force: 10, size: 0.26, colors: CRYSTAL });
      this.obstacles.remove(o);
    }
    this.shatterNearbyObstacles(16.0);
    const center = hit && hit.position ? hit.position : new THREE.Vector3(p ? p.x : 0, (p ? p.y : 0) + 0.85, 0);
    // a hit feeds the suit: full charge, a second, smaller release
    this.charge = 1;
    hitStop(0.06);
    impactFrame({ at: center, bg: 0xe9dcff, dot: 0xc9a8ff, line: 0x5b3a8c });
    groundRing({ x: p.x, y: p.floorY, z: 0 }, { r0: 0.4, r1: 8, width: 0.7, life: 0.4, color: LILAC, edge: PALE });
    sparkBurst(center, { n: 18, speed: 9, colors: [LILAC, PALE, 0xffffff] });
    kick(0.4 * (reduceMotion ? 0.5 : 1));
    triggerCameraShake(this.cameraRig, 0.24 * MOTION, 0.32);
    if (this.shellMat) {
      this._ripple(center.x, center.y, Math.min(center.z, -0.5));
      this.runeA = 1.4;
      this.absorbT = 0.04; // the energy pours back in
    }
    this.obstacles.grace(1.5);
    emit('vibraniumAbsorb', { position: center });
    return true;
  }

  deactivate() {
    if (this.baseSpeed != null) {
      game.speedOverride = null;
      this.baseSpeed = null;
    }
    if (!this.active) return;
    this.active = false;
    this.timeRemaining = 0;
    this.post = 0.6;
    this.flash = Math.max(this.flash, 0.6); // the shell flickers out
    if (this.obstacles && typeof this.obstacles.grace === 'function') this.obstacles.grace(0.35);
    emit('specialOff', { mode: 'panther' });
  }

  reset() {
    this.deactivate();
    this.timeAlive = 0;
    this.timeRemaining = 0;
    this.charge = 0;
    this.fade = 0;
    this.post = 0;
    this.flash = 0;
    this.runeA = 0;
    this.absorbT = 9;
    this.wallT = 9;
    this.released = true;
    if (this.overlay) this.overlay.setVisible(false);
    if (this.trails) for (const l of this.trails) l.setVisible(false);
    if (this.crystals) {
      this.crystals.clear();
      for (const m of [this.wall, this.shell, this.runes, this.streaks]) m.visible = false;
    }
    if (this.pose) { this.pose.crouch = 0; this.pose.release = 0; }
  }

  dispose() {
    this.reset();
  }
}

export function createBlackPantherSkill(params) {
  return new BlackPantherSkill(params);
}

export default createBlackPantherSkill;
