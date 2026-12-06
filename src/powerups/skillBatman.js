// skillBatman.js — Batman "Gece Pelerini" (Night Glide, 8 s) special skill.
//
// Gameplay (unchanged): time based (8 s); he climbs to 3.6 m over the first 0.8 s,
// glides pitched forward, lands over the last 1.0 s; stumble immunity; a hit is absorbed
// (lane cleared, 1.5 s grace) and ends the glide.
// Look ("comic + vinyl", vfxCore.js; everything built at load, pooled, no lights):
//   * take-off: the hanging cape unfurls like cloth, a wave running from his spine out to the
//     wingtips with an overshoot snap, then a ripple that dies down; a flurry of bats; the
//     Bat-Signal pops onto the clouds, a searchlight sweeping up to it;
//   * the glide: a big toon bat-wing cape (navy satin, cool moonlit rim, yellow emblem) with
//     travelling ripples and a slow wing pump every ~3 s (his arms sweep back with it,
//     models/batman.js); wind streaks and dusky mist tear past; two wingtip ribbons whip;
//   * the landing: the wings fold back into a hanging cape (tips first), a heavy crouched
//     superhero landing, a dark dust ring and an ink ground ring, the cape swings and settles;
//   * a hit: freeze frame, yellow comic panel, KAPOW!, a burst of bats, the cape folds away.
// prefers-reduced-motion: no camera kicks or shakes, fewer streaks and bats.

import * as THREE from 'three';
import { emit } from '../events.js';
import { game } from '../game.js';
import { toonMaterial } from '../models/toon.js';
import {
  ToonPool, canvasTex, chunkBurst, puffBurst, sparkBurst, spark, groundRing, sticker, impactFrame, hitStop, kick, sfx,
} from '../vfxCore.js';

export const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const BATMAN_GLIDE_TIME = 8;
export const FLY_ALTITUDE = 3.6;
export const TAKEOFF_TIME = 0.8;
export const LANDING_TIME = 1.0;
const GLIDE_PITCH_ANGLE = 0.52;
const CAPE_SEGMENTS_X = 48; // 8 columns per scallop, so every hem point lands on a column
const CAPE_SEGMENTS_Y = 12;
const CAPE_WINGSPAN = 2.8;
const CAPE_LENGTH = 1.1; // centre drop along the sheet; longer would dip into wagon roofs (2.88 m) at glide altitude
const CAPE_TILT = 0.42; // the sheet trails back ~24 deg; steeper faces the key light and loses the dark navy
const CAPE_COS = Math.cos(CAPE_TILT), CAPE_SIN = Math.sin(CAPE_TILT);
const NAVY = 0x23263a, YELLOW = 0xf4c922, BAT = 0x17171f;
const MIST = [0xc9d2ea, 0xb4bfdc, 0xe2e8f6]; // pale moonlit cloud wisps (darker read as floating rocks)
const DUST = [0x8a90a8, 0x6d7390, 0xa9aec2];
const TRAIL_N = 12;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _side = new THREE.Vector3(), _view = new THREE.Vector3();

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// ease with a ~10 % overshoot: a cloth edge snapping taut
export function snapOpen(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const a = x - 1;
  return 1 + 2.7 * a * a * a + 1.7 * a * a;
}

/** World-space trail ribbons (1 draw call for all of them): camera-facing strips that taper to
 * the tail, scroll with the world and can whip in the wind. Used by Batman, Kitty and Raimi.
 * colors (optional): [[headHex, tailHex], ...] per ribbon, for a vertexColors material. */
export class TrailRibbons {
  constructor(scene, count, n, material, width, colors = null) {
    this.count = count; this.n = n; this.width = width;
    this.len = 0; this.t = 0; this.whip = 0; this.whipFreq = 14;
    this.T = new Float32Array(count * n * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * n * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    if (colors) {
      const c = new Float32Array(count * n * 2 * 3), a = new THREE.Color(), b = new THREE.Color();
      for (let r = 0; r < count; r++) for (let i = 0; i < n; i++) {
        a.set(colors[r][0]).lerp(b.set(colors[r][1]), i / (n - 1));
        for (let s = 0; s < 2; s++) c.set([a.r, a.g, a.b], ((r * n + i) * 2 + s) * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    const idx = [];
    for (let r = 0; r < count; r++) for (let i = 0; i < n - 1; i++) {
      const a = (r * n + i) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }

  reset() { this.len = 0; this.mesh.visible = false; }

  // heads: one {x, y, z} per ribbon (the newest point); older points are left in the world
  step(dt, dz, heads, cam) {
    const T = this.T, n = this.n;
    this.t += dt;
    for (let r = 0; r < this.count; r++) {
      for (let i = n - 1; i > 0; i--) {
        const a = (r * n + i) * 3, b = a - 3;
        T[a] = T[b]; T[a + 1] = T[b + 1]; T[a + 2] = T[b + 2] + dz;
      }
      const a = r * n * 3, h = heads[r];
      T[a] = h.x; T[a + 1] = h.y; T[a + 2] = h.z;
    }
    this.len = Math.min(n, this.len + 1);
    const pos = this.mesh.geometry.attributes.position;
    const d = _d, side = _side, view = _view, p = _s;
    for (let r = 0; r < this.count; r++) {
      for (let i = 0; i < n; i++) {
        const j = Math.min(i, this.len - 1);
        const c = (r * n + j) * 3;
        p.set(T[c], T[c + 1], T[c + 2]);
        const nx = (r * n + Math.min(j + 1, this.len - 1)) * 3, m = (r * n + Math.max(j - 1, 0)) * 3;
        d.set(T[nx] - T[m], T[nx + 1] - T[m + 1], T[nx + 2] - T[m + 2]);
        view.subVectors(cam, p).normalize();
        side.crossVectors(d, view);
        if (side.lengthSq() < 1e-10) side.set(1, 0, 0); else side.normalize();
        const f = i / (n - 1);
        const w = this.width * (1 - f) * (p.z > 2.5 ? 0 : 1); // tapers, never near the lens
        const o = this.whip * f * Math.sin(i * 0.9 - this.t * this.whipFreq + r * 1.7); // wind whip grows to the tail
        const v = (r * n + i) * 2;
        pos.setXYZ(v, p.x + side.x * (o + w), p.y + side.y * (o + w), p.z + side.z * (o + w));
        pos.setXYZ(v + 1, p.x + side.x * (o - w), p.y + side.y * (o - w), p.z + side.z * (o - w));
      }
    }
    pos.needsUpdate = true;
    this.mesh.visible = this.len > 2;
  }
}

export const BAT_SVG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60" width="100%" height="100%" fill="currentColor">
  <path d="M 50 16 C 52 11, 54 6, 56 2 C 57 8, 60 11, 65 13 C 75 8, 86 11, 98 20 C 92 28, 89 38, 92 50
    C 83 45, 73 47, 65 54 C 60 46, 54 45, 50 51 C 46 45, 40 46, 35 54 C 27 47, 17 45, 8 50
    C 11 38, 8 28, 2 20 C 14 11, 25 8, 35 13 C 40 11, 43 8, 44 2 C 46 6, 48 11, 50 16 Z" />
</svg>`;

// the same bat outline, in metres (1 m wide), y up
const BAT_PTS = [[50, 16], [52, 11], [54, 6], [56, 2], [57, 8], [60, 11], [65, 13], [75, 8], [86, 11], [98, 20], [92, 28], [89, 38], [92, 50],
  [83, 45], [73, 47], [65, 54], [60, 46], [54, 45], [50, 51], [46, 45], [40, 46], [35, 54], [27, 47], [17, 45], [8, 50],
  [11, 38], [8, 28], [2, 20], [14, 11], [25, 8], [35, 13], [40, 11], [43, 8], [44, 2], [46, 6], [48, 11]];
function batPath(g, cx, cy, s) {
  g.beginPath();
  BAT_PTS.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, cx + (x - 50) * s, cy + (y - 28) * s));
  g.closePath();
}

// Bat-Signal: a soft lit oval on the clouds with the bat cut out of it
function drawSignal(g, W, H) {
  g.clearRect(0, 0, W, H);
  const grad = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
  grad.addColorStop(0, 'rgba(255,246,200,0.95)');
  grad.addColorStop(0.62, 'rgba(255,232,140,0.85)');
  grad.addColorStop(0.8, 'rgba(255,225,120,0.35)');
  grad.addColorStop(1, 'rgba(255,225,120,0)');
  g.save();
  g.scale(1, H / W);
  g.fillStyle = grad;
  g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, 6.283); g.fill();
  g.restore();
  g.fillStyle = '#1c2440';
  batPath(g, W / 2, H / 2, W * 0.0068);
  g.fill();
}

function drawEmblem(g, W, H) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#f4c922';
  g.strokeStyle = '#1c1016';
  g.lineWidth = 8;
  g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.46, H * 0.44, 0, 0, 6.283); g.fill(); g.stroke();
  g.fillStyle = '#1c1016';
  batPath(g, W / 2, H / 2 + 2, W * 0.0085);
  g.fill();
}

function drawBeam(g, W, H) {
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(255,240,180,0)');
  grad.addColorStop(0.5, 'rgba(255,240,180,1)');
  grad.addColorStop(1, 'rgba(255,240,180,0)');
  g.clearRect(0, 0, W, H);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
}

// flat bat silhouettes facing the camera; the flap squashes the wings, no tumbling
class BatPool extends ToonPool {
  update(dt, dz) {
    let alive = 0, top = 0;
    const m = _m, q = _q, e = _e, v = _v, s = _s;
    for (let i = 0; i < this.used; i++) {
      if (this.life[i] <= 0) continue;
      const k = i * 3;
      alive++;
      top = i + 1;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; }
      const t = 1 - this.life[i] / this.max[i];
      this.p[k] += this.vel[k] * dt; this.p[k + 1] += this.vel[k + 1] * dt; this.p[k + 2] += this.vel[k + 2] * dt + (this.scroll[i] ? dz : 0);
      this.rot[k] += dt * 26; // flap clock
      const flap = Math.abs(Math.sin(this.rot[k] + this.rot[k + 1]));
      const sc = this.s0[i] * (t < 0.1 ? t / 0.1 : t > 0.8 ? (1 - t) / 0.2 : 1);
      q.setFromEuler(e.set(0, 0, Math.sin(this.rot[k] * 0.3 + this.rot[k + 1]) * 0.35));
      this.mesh.setMatrixAt(i, m.compose(v.set(this.p[k], this.p[k + 1], this.p[k + 2]), q, s.set(sc * (0.75 + 0.25 * flap), sc * (0.3 + 0.7 * flap), sc)));
    }
    this.used = top;
    this.mesh.count = top;
    this.mesh.visible = alive > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class BatmanSkill {
  constructor({ scene, player, obstacles, cameraRig, chaser } = {}) {
    this.scene = scene;
    this.player = player;
    this.obstacles = obstacles;
    this.cameraRig = cameraRig;
    this.chaser = chaser;

    this.active = false;
    this.mode = 'batman';
    this.label = 'GECE PELERİNİ';
    this.batSvgIcon = BAT_SVG_ICON;

    this.FLY_ALTITUDE = FLY_ALTITUDE;
    this.TAKEOFF_TIME = TAKEOFF_TIME;
    this.LANDING_TIME = LANDING_TIME;
    this.currentFlyOffset = 0;
    this.surfaceY = 0; // what obstacles.js put under the player before the glide lifted him
    this.elapsed = 0;
    this.timeAlive = 0;

    this.maxTime = BATMAN_GLIDE_TIME;
    this.timeRemaining = this.maxTime;
    this.progress = 1.0;
    this._origCapes = [];
    this._unfurl = -1;   // seconds since the cape started to open (-1: not opening)
    this._fold = -1;     // seconds since it started to fold away
    this._batT = 0;
    this._signalT = -1;

    // cape (on the player, at the shoulders)
    this.capeGroup = new THREE.Group();
    this.capeGroup.name = 'batmanGliderCape';
    this.capeGroup.position.set(0, 0.83, 0.28); // just under the head, behind his back (torso back z = 0.17)
    this.capeGroup.visible = false;
    this._buildCape();
    player.root.add(this.capeGroup);

    // wingtip wind ribbons: two tapered strips in world space (1 draw call), whipping in the wind
    this.trail = new TrailRibbons(scene, 2, TRAIL_N, new THREE.MeshBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0.085);
    this.trail.whip = 0.09;
    this.ribbons = this.trail.mesh;
    this._heads = [new THREE.Vector3(), new THREE.Vector3()];
    this._open = -1;     // unfurl clock (take-off)
    this._wind = 0;      // wind streak / mist spawn clocks
    this._mist = 0;
    this._landPending = false;

    // bat swarm (1 draw call)
    const shape = new THREE.Shape(BAT_PTS.map(([x, y]) => new THREE.Vector2((x - 50) / 96, (28 - y) / 96)));
    this.bats = new BatPool(scene, new THREE.ShapeGeometry(shape), 40, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 0);
    this.bats.mesh.renderOrder = 7;

    // Bat-Signal on the clouds + its searchlight
    this.signal = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 160, drawSignal), fog: false, depthWrite: false, transparent: true, opacity: 0 }));
    this.signal.position.set(6, 34, -120);
    this.signal.scale.set(30, 18.75, 1);
    this.signal.visible = false;
    this.signal.frustumCulled = false;
    scene.add(this.signal);
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({
      map: canvasTex(64, 8, drawBeam), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    }));
    this.beam.position.set(-34, 0, -70);
    this.beam.visible = false;
    this.beam.frustumCulled = false;
    scene.add(this.beam);
  }

  _buildCape() {
    // a stiff bat-glider sheet: h runs up the sheet (0 = shoulder line), the sheet is tilted back so
    // everything below the shoulders trails away from his back (z = -h * sin >= 0 for h <= 0)
    const cols = CAPE_SEGMENTS_X, rows = CAPE_SEGMENTS_Y;
    const total = (cols + 1) * (rows + 1);
    const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
    this.capeGeo = geo;
    const base = new Float32Array(total * 3);
    const closed = new Float32Array(total * 3), au_ = new Float32Array(total), v_ = new Float32Array(total);
    this.capeClosed = closed; this.capeAu = au_; this.capeV = v_;
    const pos = geo.attributes.position;
    const tipH = 0.36;
    for (let i = 0; i < total; i++) {
      const iy = Math.floor(i / (cols + 1)), ix = i % (cols + 1);
      const u = (ix / cols) * 2 - 1, v = iy / rows, au = Math.abs(u);
      // leading edge: flat under the head (|x| < 0.47), then one convex arc up to the lifted tip
      const t = Math.max(0, (au - 0.33) / 0.67), top = tipH * (1 - (1 - t) * (1 - t));
      // hem: lowest at the centre, rising to a point at each tip, scooped between points (au = k/3)
      const env = -CAPE_LENGTH + (tipH - 0.05 + CAPE_LENGTH) * Math.pow(au, 1.6);
      const hem = env + 0.26 * (1 - 0.5 * au) * Math.abs(Math.sin(au * Math.PI * 3));
      const h = top + (hem - top) * v;
      const bx = u * CAPE_WINGSPAN * 0.5;
      const by = h * CAPE_COS;
      // static billow of the wing panels (away from him) and a little dihedral at the tips
      const bz = -h * CAPE_SIN + 0.08 * Math.sin(v * Math.PI) * smoothstep((au - 0.15) / 0.55) - 0.1 * au * au;
      base[i * 3] = bx; base[i * 3 + 1] = by; base[i * 3 + 2] = bz;
      // closed: a cape hanging down his back (well behind it), what the unfurl starts from
      closed[i * 3] = u * 0.34 * (1 + 0.25 * v);
      closed[i * 3 + 1] = -0.06 - v * 0.95;
      closed[i * 3 + 2] = 0.05 + 0.14 * v;
      au_[i] = au; v_[i] = v;
      pos.setXYZ(i, bx, by, bz);
    }
    pos.setUsage(THREE.DynamicDrawUsage);
    geo.computeVertexNormals();
    this.capeBasePositions = base;
    this.capeMesh = new THREE.Mesh(geo, toonMaterial(NAVY, {
      side: THREE.DoubleSide, rim: { color: 0x9fb4e6, threshold: 0.55, strength: 0.75 }, gloss: { color: 0x6f7fb0, threshold: 0.93, strength: 0.5 },
    }));
    this.capeGroup.add(this.capeMesh);
    this.emblemMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.38), new THREE.MeshBasicMaterial({ map: canvasTex(256, 160, drawEmblem), transparent: true, depthWrite: false }));
    // on the sheet's still centre, lifted 4 cm off it so the flutter never clips it
    this.emblemMesh.position.set(0, -0.5 * CAPE_COS, 0.5 * CAPE_SIN + 0.04);
    this.emblemMesh.rotation.x = -CAPE_TILT;
    this.capeGroup.add(this.emblemMesh);
  }

  getHeroConfig() {
    return { name: 'batman', duration: this.maxTime, label: this.label, icon: this.batSvgIcon, className: 'batman' };
  }

  activate(duration) {
    if (this.active || game.halted || (this.player && this.player.controlsLocked)) return false;
    const dur = (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) ? duration : BATMAN_GLIDE_TIME;
    this.maxTime = dur;
    this.timeRemaining = dur;
    this.elapsed = 0;
    this.progress = 1.0;
    this.active = true;
    this.timeAlive = 0;
    this.currentFlyOffset = 0;
    this.trail.reset();
    this._unfurl = 0;
    this._fold = -1;
    this._signalT = 0;
    this._landPending = false;
    const fx = this._fx();
    if (fx) fx.land = 9;

    this.capeGroup.visible = true;
    this.capeGroup.scale.set(1, 1, 1);
    this._hideDefaultCape();
    this._updateCape(0, 0);
    this.player.clearOverride();
    this.obstacles.grace(0.4);
    if (this.chaser && this.chaser.isNear && typeof this.chaser._dropBack === 'function') this.chaser._dropBack();

    // the cape snaps open with a flurry of bats
    const p = this.player;
    for (let i = 0; i < (REDUCED_MOTION ? 6 : 14); i++) this._spawnBat(p, i % 2 ? 1 : -1, 1.4);
    puffBurst({ x: p.x, y: p.floorY + 0.05, z: 0 }, { n: 7, ring: true, radius: 0.5, speed: 3.4, size: 0.55, rise: 0.5, colors: DUST, scroll: false });
    // the Bat-Signal goes up in the sky band at the top of the portrait view, wherever the camera is
    const cam = this.cameraRig.camera;
    if (cam) {
      cam.updateMatrixWorld();
      _d.set(0.1, 0.86, 0.5).unproject(cam).sub(cam.position).normalize();
      this.signal.position.copy(cam.position).addScaledVector(_d, 110);
    }
    if (!REDUCED_MOTION) {
      kick(0.3);
      this.cameraRig.shake(0.1, 0.25);
    }

    emit('batmanGlideStart', { duration: this.maxTime });
    emit('specialOn', { mode: 'batman', duration: this.maxTime });
    return true;
  }

  _spawnBat(p, side, speed = 1) {
    const x = p.x + side * (0.9 + Math.random() * 0.6);
    this.bats.spawn(x, p.y + 0.6 + Math.random() * 0.6, 0.1,
      side * (1 + Math.random() * 3) * speed, (1.5 + Math.random() * 2.5) * speed, -(5 + Math.random() * 7) * speed,
      0.9 + Math.random() * 0.5, 0.45 + Math.random() * 0.3, 1, BAT, { scroll: false });
  }

  beforePlayer(dt) {
    if (!this.active && this.currentFlyOffset <= 0.001) return;
    if (this.active && !game.halted) {
      this.elapsed += dt;
      const remaining = Math.max(0, this.maxTime - this.elapsed);
      let takeoffRatio = 1.0;
      if (this.elapsed < this.TAKEOFF_TIME) takeoffRatio = smoothstep(this.elapsed / this.TAKEOFF_TIME);
      let landingRatio = 1.0;
      if (remaining < this.LANDING_TIME) landingRatio = smoothstep(remaining / this.LANDING_TIME);
      const liftRatio = Math.max(0, Math.min(1, Math.min(takeoffRatio, landingRatio)));
      const bob = Math.sin(this.timeAlive * 3.0) * 0.1;
      this.currentFlyOffset = (this.FLY_ALTITUDE + bob) * liftRatio;
    } else {
      this.currentFlyOffset = Math.max(0, this.currentFlyOffset - dt * 3.5);
    }
    if (this.currentFlyOffset > 0.001) {
      this.surfaceY = this.player.floorY;
      // altitude is measured from the street, so a wagon roof does not lift him higher
      this.player.floorY = Math.max(this.surfaceY, this.currentFlyOffset);
      // glide pose instead of the run cycle while high up; short timer: it lapses on landing
      const ov = this.player.override;
      if (this.currentFlyOffset > 0.4 && (!ov || ov === 'glide')) this.player.setOverride('glide', 0.1);
      if (this.player.grounded || this.player.y < this.player.floorY) {
        this.player.y = this.player.floorY;
        this.player.vy = 0;
        this.player.grounded = true;
      }
    }
    if ((this.active || this.currentFlyOffset > 0.5) && this.player.override === 'stumble') this.player.clearOverride();
  }

  update(dt) {
    this.timeAlive += dt;
    const time = this.timeAlive;
    const running = game.state.mode === 'running' && !game.halted;
    const dz = running ? game.state.speed * dt : 0;
    this.bats.update(dt, dz);
    this._updateSignal(dt);
    if (this._landPending && this.currentFlyOffset <= 0.001) this._land();
    if (this.capeGroup.visible && !game.halted) this._updateCape(dt, time);
    if (!this.active || game.halted) { if (!this.active) this.ribbons.visible = false; return; }

    const remaining = Math.max(0, this.maxTime - this.elapsed);
    this.timeRemaining = remaining;
    this.progress = Math.max(0, Math.min(1, remaining / this.maxTime));
    if (this.elapsed >= this.maxTime) {
      this.deactivate(true);
      return;
    }

    let pitchBlend = 1.0;
    if (this.elapsed < this.TAKEOFF_TIME) pitchBlend = smoothstep(this.elapsed / this.TAKEOFF_TIME);
    else if (remaining < this.LANDING_TIME) pitchBlend = smoothstep(remaining / this.LANDING_TIME);
    this.player.root.rotation.x = THREE.MathUtils.lerp(this.player.root.rotation.x, GLIDE_PITCH_ANGLE * pitchBlend, Math.min(1, dt * 11));

    this._updateRibbons(dt, dz);
    this._updateWind(dt);
    this._batT -= dt;
    if (this._batT <= 0) {
      this._batT = REDUCED_MOTION ? 0.4 : 0.16;
      this._spawnBat(this.player, Math.random() < 0.5 ? -1 : 1);
    }
  }

  _fx() { return this.player && this.player.model && this.player.model.fx; }

  // wind streaks rush past him toward the lens and dusky mist tears by: the sense of speed up high
  _updateWind(dt) {
    const p = this.player, lift = Math.min(1, this.currentFlyOffset / 2);
    if (lift <= 0) return;
    this._wind -= dt;
    while (this._wind <= 0) {
      this._wind += REDUCED_MOTION ? 0.09 : 0.035;
      const side = Math.random() < 0.5 ? -1 : 1;
      spark(p.x + side * (0.7 + Math.random() * 2.2), p.y + (Math.random() - 0.3) * 2.4, -9 - Math.random() * 5,
        0, 0, 30 + Math.random() * 10, 0.3, 0.022 + Math.random() * 0.02, Math.random() < 0.3 ? 0x9fb4e6 : 0xe4ebff, false);
    }
    this._mist -= dt;
    if (this._mist <= 0) {
      this._mist = REDUCED_MOTION ? 0.4 : 0.16;
      const side = Math.random() < 0.5 ? -1 : 1;
      puffBurst({ x: p.x + side * (1.3 + Math.random() * 2), y: p.y - 0.6 + Math.random() * 1.8, z: -7 - Math.random() * 4 },
        { n: 1, size: 0.7 + Math.random() * 0.6, speed: 0.3, rise: 0.1, life: 0.75, drag: 1, vz: 9, colors: MIST });
    }
  }

  // touchdown after the glide: heavy crouched landing, dust and an ink ring
  _land() {
    this._landPending = false;
    const p = this.player;
    const fx = this._fx();
    if (fx) fx.land = 0;
    const at = { x: p.x, y: p.floorY + 0.05, z: 0 };
    puffBurst(at, { n: REDUCED_MOTION ? 5 : 9, ring: true, radius: 0.55, speed: 3.8, size: 0.6, rise: 0.45, colors: DUST, scroll: false });
    groundRing(at, { r0: 0.3, r1: 2.4, width: 0.3, life: 0.36, color: 0x3a4266, edge: 0x9fb4e6 });
    chunkBurst(at, { n: 5, force: 4.5, size: 0.14, colors: [0x5c6070, 0x2a2d3a] });
    for (let i = 0; i < 4; i++) this._spawnBat(p, i % 2 ? 1 : -1, 0.8);
    if (!REDUCED_MOTION) {
      kick(0.22);
      this.cameraRig.shake(0.12, 0.2);
    }
  }

  // the Bat-Signal: fades in on the clouds, holds, fades out; the searchlight sweeps up to it
  _updateSignal(dt) {
    if (this._signalT < 0) return;
    this._signalT += dt;
    const t = this._signalT;
    const a = t < 0.35 ? t / 0.35 : t < 2.1 ? 1 : Math.max(0, 1 - (t - 2.1) / 0.5);
    this.signal.visible = this.beam.visible = a > 0;
    this.signal.material.opacity = a;
    const flick = 0.9 + Math.sin(t * 37) * 0.05;
    this.signal.scale.set(30 * flick * (0.85 + 0.15 * Math.min(1, t / 0.35)), 18.75 * flick, 1);
    this.beam.material.opacity = a * 0.35;
    // beam from the street (left) to the signal: length / angle toward it
    const dx = this.signal.position.x - this.beam.position.x, dy = this.signal.position.y - this.beam.position.y, dzz = this.signal.position.z - this.beam.position.z;
    const len = Math.hypot(dx, dy, dzz);
    this.beam.scale.set(9 + 9 * Math.min(1, t / 0.35), len * Math.min(1, t / 0.25), 1);
    this.beam.lookAt(this.signal.position);
    this.beam.rotateX(Math.PI / 2);
    if (a <= 0 && t > 1) this._signalT = -1;
  }

  // the cape, every frame it shows: opening wave (spine -> tips), steady ripple + wing pump,
  // folding wave (tips -> spine) back into a hanging cape, then the model's cape returns
  _updateCape(dt, time) {
    let mode = 0; // 0 steady, 1 opening, 2 folding
    if (this._unfurl >= 0) { this._unfurl += dt; mode = 1; if (this._unfurl > 0.34) { this._unfurl = -1; mode = 0; } }
    if (this._fold >= 0) {
      this._fold += dt; mode = 2;
      if (this._fold > 0.26) {
        this._fold = -1;
        this.capeGroup.visible = false;
        this._restoreDefaultCape();
        return;
      }
    }
    const U = this._unfurl, F = this._fold;
    const pos = this.capeGeo.attributes.position;
    const arr = pos.array, base = this.capeBasePositions, closed = this.capeClosed, AU = this.capeAu, V = this.capeV;
    // ripple energy: a big shiver right after the snap, dying to the steady flutter
    const since = this.active ? this.elapsed : 1;
    const energy = 1 + 1.8 * Math.exp(-Math.max(0, since - 0.2) * 5);
    const breathe = 0.5 + 0.5 * Math.sin(time * 1.8), flap = Math.sin(time * 7.0);
    // wing pump every ~3 s: the wings sweep back a little, then spread (silent, predatory)
    const pump = this.active ? Math.pow(Math.max(0, Math.sin(time * 2.1 - 1.2)), 6) : 0;
    const fx = this._fx();
    if (fx) fx.tuck = pump;
    for (let i = 0; i < pos.count; i++) {
      const i3 = i * 3;
      const au = AU[i], v = V[i], bx = base[i3];
      const e = Math.max(v, au), w = e * e * e;
      let o = 1;
      if (mode === 1) o = snapOpen((U - au * 0.12) / 0.16);
      else if (mode === 2) o = 1 - smoothstep((F - (1 - au) * 0.08) / 0.17);
      const billow = 0.07 * breathe * Math.sin(v * Math.PI) * smoothstep((au - 0.15) / 0.55);
      const flutter = energy * w * (0.05 * Math.sin(bx * 4.2 - time * 13.0 + v * 4.0) + 0.022 * Math.sin(bx * 9.5 + time * 21.0 - v * 6.0));
      const ox = bx * (1 - 0.13 * pump);
      const oy = base[i3 + 1] + au * au * au * 0.045 * flap + w * 0.015 * energy * Math.sin(time * 17.0 + bx * 6.0);
      const oz = base[i3 + 2] + billow + flutter + 0.12 * pump * au * au;
      arr[i3] = closed[i3] + (ox - closed[i3]) * o;
      arr[i3 + 1] = closed[i3 + 1] + (oy - closed[i3 + 1]) * o;
      arr[i3 + 2] = closed[i3 + 2] + (oz - closed[i3 + 2]) * o;
    }
    pos.needsUpdate = true;
    this.capeGeo.computeVertexNormals();
    // the emblem rides the sheet's centre; it pops on once the wings are out
    const eo = mode === 1 ? snapOpen((U - 0.1) / 0.14) : mode === 2 ? 1 - smoothstep(F / 0.1) : 1;
    this.emblemMesh.scale.setScalar(Math.max(0.001, eo));
  }

  // wingtip ribbons: the heads ride the two top corner vertices of the sheet (they follow the unfurl)
  _updateRibbons(dt, dz) {
    this.capeGroup.updateWorldMatrix(true, false);
    const arr = this.capeGeo.attributes.position.array;
    for (let r = 0; r < 2; r++) {
      const k = (r ? CAPE_SEGMENTS_X : 0) * 3;
      this.capeGroup.localToWorld(this._heads[r].set(arr[k], arr[k + 1], arr[k + 2]));
    }
    this.trail.step(dt, dz, this._heads, this.cameraRig.camera.position);
  }

  absorbHit(hit) {
    if (!this.active) return false;
    const p = this.player;
    const hitPos = (hit && hit.position) ? hit.position.clone() : new THREE.Vector3(p.x, 1.0, 0);
    hitPos.z = Math.min(hitPos.z, -0.5);
    if (hit?.obstacle) this.obstacles.remove(hit.obstacle);
    const list = this.obstacles.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (Math.abs(o.x - p.x) <= 2.2 && o.z > -7.0 && (o.z - o.length) < 2.5) this.obstacles.remove(o);
    }
    hitStop(0.08);
    impactFrame({ at: new THREE.Vector3(p.x, p.y + 0.9, 0), bg: YELLOW, dot: 0xd9a800, line: 0x1c2440 });
    sticker('kapow', new THREE.Vector3(p.x > 0.5 ? -1.2 : 1.2, 2.3, -1.4), { follow: p.root, life: 0.85 });
    chunkBurst(hitPos, { n: 10, force: 9, size: 0.24, colors: [0x2a2d3a, 0xc9c3d6, YELLOW] });
    sparkBurst(hitPos, { n: 12, speed: 8, colors: [YELLOW, 0xffffff] });
    for (let i = 0; i < (REDUCED_MOTION ? 6 : 14); i++) this._spawnBat(p, i % 2 ? 1 : -1, 1.8);
    if (!REDUCED_MOTION) {
      kick(0.4);
      this.cameraRig.shake(0.24, 0.35);
    }
    sfx('crash', { position: hitPos.clone() });
    emit('batmanCloakSweep', { position: hitPos.clone() });
    this.obstacles.grace(1.5);
    this.deactivate(false);
    return true;
  }

  deactivate(expired = false) {
    if (!this.active) return;
    this.active = false;
    this.progress = 0;
    this.timeRemaining = 0;
    this._fold = 0; // folds away, then the model's own cape comes back
    this._unfurl = -1;
    this._landPending = true; // heavy landing once he is down (now on expiry, after the drop on a hit)
    const fx = this._fx();
    if (fx) fx.tuck = 0;
    this.trail.reset();
    this.player.root.rotation.x = 0;
    this.obstacles.grace(1.5);
    emit('batmanGlideEnd', { expired });
    emit('specialOff', { mode: 'batman', expired });
  }

  // the model's cape answers to a 4 x 8 plane signature (a stand-in mesh, see models/batman.js)
  _hideDefaultCape() {
    this._origCapes = [];
    this.player.root.traverse((obj) => {
      if (!obj.isMesh || obj.parent === this.capeGroup) return;
      const prm = obj.geometry && obj.geometry.parameters;
      if (prm && prm.widthSegments === 4 && prm.heightSegments === 8) {
        obj.visible = false;
        this._origCapes.push(obj);
      }
    });
  }

  _restoreDefaultCape() {
    for (const c of this._origCapes) c.visible = true;
    this._origCapes = [];
  }

  reset() {
    this.deactivate(false);
    this._fold = this._unfurl = this._signalT = -1;
    this._landPending = false;
    const fx = this._fx();
    if (fx) { fx.land = 9; fx.tuck = 0; }
    this.capeGroup.visible = false;
    this.capeGroup.scale.set(1, 1, 1);
    this._restoreDefaultCape();
    this.currentFlyOffset = 0;
    this.trail.reset();
    this.signal.visible = this.beam.visible = false;
    this.bats.clear();
  }

  dispose() {
    this.reset();
  }
}

export function createBatmanSkill(params = {}) {
  return new BatmanSkill(params);
}

export default createBatmanSkill;
