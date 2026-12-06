// skillHelloKitty.js — Hello Kitty "Flying Heart" (Uçan Kalp) special skill.
//
// Gameplay (unchanged): 8 s; she rises on a heart to 3.6 m (0.85 s take-off, 0.95 s landing),
// gliding over trains and barriers; a hit is absorbed (the obstacle and its lane neighbours are
// removed, 0.8 s grace); a soft landing gives 1.5 s grace.
// Look ("comic + vinyl", vfxCore.js; built at load, pooled, no lights):
//   * a chubby glossy vinyl heart with a white inlay, Kitty's red bow and two puffy cartoon wings
//     (merged feather lobes, ink-outlined) that flap; it springs in with a squash-stretch wobble
//     and a sparkle burst (stars, sparks, YAY!, hearts, a cloud ring) and banks into lane changes;
//   * two pastel ribbons (pink -> white, lilac -> white) trail from its sides and wave, glitter
//     twinkles off them; tumbling mini hearts and pink cloud puffs stream behind; every wing
//     beat sheds a soft feather that flips and drifts away;
//   * a hit: freeze frame, pink comic panel, a bubble wraps her, wobbles and pops into hearts,
//     BOING!, the heart squashes;
//   * the landing: the heart pops away, she twirls into her run (models/hellokitty.js) in a
//     confetti puff of hearts and paper.
// prefers-reduced-motion: no camera kicks or shakes, no twirl, fewer particles.

import * as THREE from 'three';
import { emit } from '../events.js';
import { game } from '../game.js';
import { toonMaterial, addOutline, mergeGeos } from '../models/toon.js';
import {
  INK, ToonPool, canvasTex, chunkBurst, puffBurst, sparkBurst, spark, burst, sticker, impactFrame, hitStop, kick, sfx,
} from '../vfxCore.js';
import { TrailRibbons, REDUCED_MOTION } from './skillBatman.js';

export const HEART_SVG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <path d="M 50,84 C 50,84 15,62 15,36 C 15,22 25,12 38,12 C 45,12 50,17 50,21 C 50,17 55,12 62,12 C 75,12 85,22 85,36 C 85,62 50,84 50,84 Z"
        fill="#ff8fb8" stroke="#1c1016" stroke-width="5" stroke-linejoin="round"/>
  <path d="M 26,34 C 26,26 31,20 39,19" stroke="#ffffff" stroke-width="5" stroke-linecap="round" fill="none"/>
  <g transform="translate(58,14) rotate(15)">
    <ellipse cx="-9" cy="0" rx="9" ry="6" fill="#e0263f" stroke="#1c1016" stroke-width="3"/>
    <ellipse cx="9" cy="0" rx="9" ry="6" fill="#e0263f" stroke="#1c1016" stroke-width="3"/>
    <circle cx="0" cy="0" r="4.5" fill="#e0263f" stroke="#1c1016" stroke-width="3"/>
  </g>
</svg>`;

const PINK = 0xff8fb8, DEEP = 0xe0457b, RED = 0xe0263f, CREAM = 0xfff2f6;
const CLOUDS = [0xffe3ee, 0xffffff, 0xffd0e2];
const CONFETTI = [0xff8fb8, 0xffd23a, 0x8fd3ff, 0xb9f2a1, 0xc9b6ff, 0xffffff, RED];
const FEATHERS = [0xffffff, 0xfff2f6, 0xffe3ee];
const _w = new THREE.Vector3();

// soap bubble: pink-tinted film, a darker rim, two white highlights
function drawBubble(g, W) {
  const c = W / 2, r = W * 0.46;
  g.clearRect(0, 0, W, W);
  const film = g.createRadialGradient(c, c, r * 0.55, c, c, r);
  film.addColorStop(0, 'rgba(255,214,232,0.10)');
  film.addColorStop(0.8, 'rgba(255,170,210,0.28)');
  film.addColorStop(1, 'rgba(224,69,123,0.6)');
  g.fillStyle = film;
  g.beginPath(); g.arc(c, c, r, 0, 6.283); g.fill();
  g.lineWidth = W * 0.03;
  g.strokeStyle = 'rgba(224,69,123,0.85)';
  g.beginPath(); g.arc(c, c, r, 0, 6.283); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineCap = 'round';
  g.lineWidth = W * 0.045;
  g.beginPath(); g.arc(c, c, r * 0.78, 3.6, 4.4); g.stroke();
  g.lineWidth = W * 0.03;
  g.beginPath(); g.arc(c, c, r * 0.78, 4.6, 4.75); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.beginPath(); g.arc(c + r * 0.5, c + r * 0.45, W * 0.025, 0, 6.283); g.fill();
}

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// 0 -> 1 with a springy overshoot
function snapIn(x) {
  const a = Math.min(1, Math.max(0, x)) - 1;
  return 1 + 2.7 * a * a * a + 1.7 * a * a;
}

/** Chubby symmetric heart contour (bezier). */
export function createHeartShape(scale = 1.0) {
  const shape = new THREE.Shape();
  const tipY = -0.65 * scale, waistY = 0.22 * scale, lobeY = 0.65 * scale, notchY = 0.32 * scale, halfW = 0.82 * scale;
  shape.moveTo(0, tipY);
  shape.bezierCurveTo(-halfW * 0.42, -0.38 * scale, -halfW, -0.06 * scale, -halfW, waistY);
  shape.bezierCurveTo(-halfW, lobeY, -halfW * 0.32, lobeY * 1.12, -0.04 * scale, notchY * 1.22);
  shape.bezierCurveTo(-0.02 * scale, notchY * 1.05, 0, notchY, 0, notchY);
  shape.bezierCurveTo(0, notchY, 0.02 * scale, notchY * 1.05, 0.04 * scale, notchY * 1.22);
  shape.bezierCurveTo(halfW * 0.32, lobeY * 1.12, halfW, lobeY, halfW, waistY);
  shape.bezierCurveTo(halfW, -0.06 * scale, halfW * 0.42, -0.38 * scale, 0, tipY);
  return shape;
}

function heartGeo(scale, depth, bevel, curveSegments = 14, bevelSegments = 4) {
  const g = new THREE.ExtrudeGeometry(createHeartShape(scale), {
    depth, bevelEnabled: true, bevelSegments, bevelThickness: bevel, bevelSize: bevel, steps: 1, curveSegments,
  });
  g.center();
  return g;
}

// ellipsoid lobe with its transform baked in (keeps smooth normals for the outline)
function lobe(sx, sy, sz, rz, x, y, z) {
  return new THREE.SphereGeometry(1, 16, 10).scale(sx, sy, sz).rotateZ(rz).translate(x, y, z);
}

// ------------------------------------------------------------------ the heart vehicle
function createHeartPlatform() {
  const root = new THREE.Group();
  root.name = 'helloKittyHeartPlatform';
  const body = new THREE.Group(); // squash & bank pivot
  root.add(body);

  const gloss = { color: 0xffffff, threshold: 0.9, strength: 0.9 };
  const geo = heartGeo(1.0, 0.24, 0.08).rotateX(-Math.PI / 2);
  const heart = new THREE.Mesh(geo, toonMaterial(PINK, { gloss, rim: { color: 0xffe3ee, threshold: 0.66, strength: 0.5 } }));
  const ink = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
  ink.scale.set(1.06, 1.3, 1.06); // ink hull (the extrusion's split normals would crack a pushed outline)
  heart.add(ink);
  body.add(heart);

  const inlay = new THREE.Mesh(heartGeo(0.7, 0.03, 0.025).rotateX(-Math.PI / 2), toonMaterial(CREAM, { gloss }));
  inlay.position.y = 0.17;
  body.add(inlay);

  // Kitty's bow on the front-left lobe
  const bowGeo = mergeGeos([lobe(0.17, 0.1, 0.08, 0.35, -0.15, 0, 0), lobe(0.17, 0.1, 0.08, -0.35, 0.15, 0, 0), lobe(0.07, 0.07, 0.07, 0, 0, 0, 0.02)]);
  const bow = new THREE.Mesh(bowGeo, toonMaterial(RED, { gloss }));
  addOutline(bow, 0.022, INK);
  bow.position.set(-0.42, 0.26, -0.36);
  bow.rotation.set(-0.5, 0.2, -0.15);
  body.add(bow);

  // puffy cartoon wings: three fanned feather lobes each, one mesh per wing
  const wingGeo = mergeGeos([
    lobe(0.42, 0.075, 0.17, 0.32, 0.36, 0.13, 0),
    lobe(0.34, 0.07, 0.15, 0.08, 0.32, 0.0, 0.05),
    lobe(0.25, 0.065, 0.13, -0.2, 0.25, -0.1, 0.08),
  ]);
  const wingMat = toonMaterial(0xffffff, { gloss, rim: { color: 0xffd0e2, threshold: 0.6, strength: 0.6 } });
  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.7, 0.12, 0.05);
    const w = new THREE.Mesh(wingGeo, wingMat);
    addOutline(w, 0.02, INK);
    w.scale.x = side; // mirrored for the left wing
    pivot.add(w);
    body.add(pivot);
    return { pivot, side };
  });

  return {
    root,
    body,
    wings,
    update(time) {
      const flap = Math.sin(time * 9);
      for (const w of wings) {
        w.pivot.rotation.z = w.side * (0.15 + flap * 0.38);
        w.pivot.rotation.y = -w.side * (0.15 + Math.cos(time * 9) * 0.1);
      }
      heart.rotation.x = Math.sin(time * 4.0) * 0.04;
    },
  };
}

// ------------------------------------------------------------------ skill
export class HelloKittySkill {
  constructor({ scene, player, obstacles, cameraRig, chaser } = {}) {
    this.scene = scene;
    this.player = player;
    this.obstacles = obstacles;
    this.cameraRig = cameraRig;
    this.chaser = chaser;

    this.FLY_ALTITUDE = 3.6;
    this.TAKEOFF_TIME = 0.85;
    this.LANDING_TIME = 0.95;
    this.DEFAULT_DURATION = 8.0;

    this.active = false;
    this.duration = this.DEFAULT_DURATION;
    this.timeRemaining = 0;
    this.maxTime = this.DEFAULT_DURATION;
    this.elapsed = 0;
    this.timeAlive = 0;
    this.currentFlyOffset = 0;
    this.surfaceY = 0; // what obstacles.js put under the player before the heart lifted her
    this._lastHitTime = -Infinity;
    this._trail = 0;
    this._puff = 0;
    this._pop = -1;     // pop-in clock
    this._out = -1;     // pop-away clock (after the skill)
    this._sq = 1;       // squash spring
    this._sqV = 0;

    this.heartPlatform = createHeartPlatform();
    this.heartPlatform.root.visible = false;
    this.heartPlatform.root.position.set(0, -0.16, 0);
    player.root.add(this.heartPlatform.root);

    // tumbling outlined mini hearts (2 draw calls); a scaled-up twin is the ink hull
    const mini = heartGeo(0.16, 0.05, 0.02, 5, 2); // ~1/5 of the full-detail triangles: 40 x 2 of them, a few cm on screen
    this.hearts = new ToonPool(scene, mini, 40, toonMaterial(0xffffff, { gloss: { color: 0xffffff, threshold: 0.9, strength: 0.8 } }), 0.002, mini.clone().scale(1.22, 1.22, 1.5));

    // soft feathers and landing confetti share one flat, slightly cupped flake (1 draw call)
    const flake = new THREE.SphereGeometry(1, 8, 4).scale(0.11, 0.012, 0.042);
    this.flakes = new ToonPool(scene, flake, 48, toonMaterial(0xffffff, { side: THREE.DoubleSide, emissive: 0x3a2a30 }), 0);

    // two pastel ribbons from the heart's sides (1 draw call)
    this.trail = new TrailRibbons(scene, 2, 16, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }),
      0.085, [[PINK, 0xffffff], [0xc9b6ff, 0xfff2f6]]);
    this.trail.whip = 0.16;
    this.trail.whipFreq = 8;
    this._heads = [new THREE.Vector3(), new THREE.Vector3()];
    this._flapPrev = 0;
    this._glit = 0;
    this._landPending = false;

    // the bubble that absorbs a hit (sprite on the player, 1 draw call while it shows)
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, drawBubble), transparent: true, depthWrite: false }));
    this.bubble.position.set(0, 0.85, 0);
    this.bubble.visible = false;
    this.bubble.renderOrder = 12;
    this._bubT = -1;
    player.root.add(this.bubble);
  }

  _fx() { return this.player && this.player.model && this.player.model.fx; }

  get heartSvgIcon() {
    return HEART_SVG_ICON;
  }

  _heartBurst(x, y, z, n, speed, scroll = true) {
    const cols = [PINK, DEEP, 0xffffff, RED];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.6 + Math.random() * 0.6);
      this.hearts.spawn(x, y, z, Math.cos(a) * v, 1.5 + Math.random() * speed * 0.6, Math.sin(a) * v * 0.6,
        0.7 + Math.random() * 0.4, 1, 1, cols[i % 4], { grav: 6, drag: 1.2, spin: 9, scroll });
    }
  }

  activate(duration) {
    if (this.active || game.halted || (this.player && this.player.controlsLocked)) return false;
    const dur = (typeof duration === 'number' && duration > 0) ? duration : this.DEFAULT_DURATION;
    this.active = true;
    this.duration = dur;
    this.maxTime = dur;
    this.timeRemaining = dur;
    this.elapsed = 0;
    this.timeAlive = 0;
    this.currentFlyOffset = 0;
    this._lastHitTime = -Infinity;
    this._pop = 0;
    this._out = -1;
    this._sq = 0.5; // springs in: squash, stretch, settle
    this._sqV = 0;
    this._landPending = false;
    this.trail.reset();

    this.heartPlatform.root.visible = true;
    this.player.clearOverride();
    if (this.chaser && this.chaser.isNear && typeof this.chaser._dropBack === 'function') this.chaser._dropBack();

    const p = this.player;
    puffBurst({ x: p.x, y: p.floorY + 0.05, z: 0 }, { n: 8, ring: true, radius: 0.6, speed: 3.2, size: 0.6, rise: 0.6, colors: CLOUDS, scroll: false });
    this._heartBurst(p.x, p.y + 0.4, 0, REDUCED_MOTION ? 6 : 10, 3.5, false);
    burst('heart', new THREE.Vector3(0, 1.0, -0.5), { color: PINK, size: 0.8, grow: 2.6, life: 0.4, follow: p.root });
    burst('star', new THREE.Vector3(0, 0.5, -0.3), { color: 0xfff3a0, size: 0.5, grow: 2.4, life: 0.32, spin: 3, follow: p.root });
    sparkBurst({ x: p.x, y: p.y + 0.4, z: 0 }, { n: REDUCED_MOTION ? 6 : 14, speed: 6, up: 0.2, flat: 0.5, colors: [0xffffff, PINK, 0xfff3a0], life: 0.3, scroll: false });
    sticker('yay', new THREE.Vector3(p.x > 0.5 ? -1.2 : 1.2, 2.3, -1.4), { follow: p.root, life: 0.8 });
    if (!REDUCED_MOTION) {
      kick(0.2);
      this.cameraRig.shake(0.06, 0.2);
    }

    emit('kittyFlyStart', { duration: this.duration });
    emit('specialOn', { mode: 'kitty', duration: this.duration, label: 'FLYING HEART' });
    return true;
  }

  beforePlayer(dt) {
    if (!this.active && this.currentFlyOffset <= 0) return;
    if (this.active) {
      let liftRatio = 1.0;
      if (this.elapsed < this.TAKEOFF_TIME) liftRatio = smoothstep(this.elapsed / this.TAKEOFF_TIME);
      else if (this.timeRemaining < this.LANDING_TIME) liftRatio = smoothstep(this.timeRemaining / this.LANDING_TIME);
      const bob = Math.sin(this.timeAlive * 3.5) * 0.08;
      this.currentFlyOffset = (this.FLY_ALTITUDE + bob) * liftRatio;
    } else {
      this.currentFlyOffset = Math.max(0, this.currentFlyOffset - dt * 6.0);
    }
    this.surfaceY = this.player.floorY || 0;
    // altitude is measured from the street, so a wagon roof does not lift her higher
    this.player.floorY = Math.max(this.surfaceY, this.currentFlyOffset);
    // lounging on the heart instead of the run cycle; short timer: it lapses on landing
    const ov = this.player.override;
    if (this.currentFlyOffset > 0.4 && (!ov || ov === 'lounge')) this.player.setOverride('lounge', 0.1);
    if (this.player.grounded || this.player.y < this.player.floorY) {
      this.player.y = this.player.floorY;
      this.player.vy = 0;
      this.player.grounded = true;
    }
  }

  update(arg1, arg2) {
    const dt = typeof arg2 === 'number' ? arg2 : (typeof arg1 === 'number' ? arg1 : 0.016);
    this.timeAlive += dt;
    const running = game.state.mode === 'running' && !game.halted;
    const dz = running ? game.state.speed * dt : 0;
    this.hearts.update(dt, dz);
    this.flakes.update(dt, dz);
    this._animatePlatform(dt);
    this._updateBubble(dt);
    if (this._landPending && this.currentFlyOffset <= 0) this._land();
    if (!this.active || game.halted) { if (!this.active) this.trail.reset(); return; }

    this.elapsed += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    this.heartPlatform.update(this.timeAlive);
    this._updateTrail(dt, dz);

    // trail: mini hearts, pink clouds, a few sparkles
    const p = this.player;
    this._trail -= dt;
    if (this._trail <= 0) {
      this._trail = 0.07;
      const cols = [PINK, DEEP, 0xffffff, RED];
      const x = p.x + (Math.random() - 0.5) * 1.2;
      this.hearts.spawn(x, p.y - 0.1, 0.4, (x - p.x) * 1.5, 0.6 + Math.random(), 2 + Math.random() * 2,
        0.75, 0.8 + Math.random() * 0.5, 1, cols[(Math.random() * 4) | 0], { grav: 2, drag: 0.8, spin: 7 });
      if (Math.random() < 0.5) sparkBurst({ x, y: p.y - 0.05, z: 0.3 }, { n: 1, speed: 2, colors: [0xffffff, PINK], life: 0.25, width: 0.05, scroll: false });
    }
    // a feather comes loose on each downbeat of the wings
    const flap = Math.sin(this.timeAlive * 9);
    if (this._flapPrev > 0 && flap <= 0 && Math.random() < (REDUCED_MOTION ? 0.3 : 0.75)) {
      for (const w of this.heartPlatform.wings) {
        w.pivot.localToWorld(_w.set(w.side * 0.55, 0.05, 0.1));
        this.flakes.spawn(_w.x, _w.y, _w.z, w.side * (0.6 + Math.random()), 0.4 + Math.random() * 0.6, 1 + Math.random(),
          1.4 + Math.random() * 0.5, 1.7, 1.9, FEATHERS[(Math.random() * 3) | 0], { grav: 0.9, drag: 2.2, spin: 5 });
      }
    }
    this._flapPrev = flap;
    this._puff -= dt;
    if (this._puff <= 0 && this.currentFlyOffset > 0.5) {
      this._puff = 0.11;
      puffBurst({ x: p.x + (Math.random() - 0.5) * 1.1, y: p.y - 0.35, z: 0.35 }, { n: 1, size: 0.5, speed: 0.6, rise: -0.3, life: 0.6, colors: CLOUDS, vz: 2 });
    }
    if (this.timeRemaining <= 0) this.deactivate(true);
  }

  // ribbons from both sides of the heart, glitter twinkling off them
  _updateTrail(dt, dz) {
    const b = this.heartPlatform.body, cam = this.cameraRig && this.cameraRig.camera;
    if (!cam) return;
    b.updateWorldMatrix(true, false);
    b.localToWorld(this._heads[0].set(-0.72, 0.04, 0.12));
    b.localToWorld(this._heads[1].set(0.72, 0.04, 0.12));
    this.trail.step(dt, dz, this._heads, cam.position);
    this._glit -= dt;
    if (this._glit <= 0) {
      this._glit = REDUCED_MOTION ? 0.12 : 0.045;
      const h = this._heads[Math.random() < 0.5 ? 0 : 1];
      spark(h.x + (Math.random() - 0.5) * 0.3, h.y + (Math.random() - 0.5) * 0.3, h.z + 0.2, (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.5, 0.5,
        0.35, 0.05, Math.random() < 0.5 ? 0xffffff : 0xfff3a0, true);
    }
  }

  // the bubble: pops up around her with an overshoot, wobbles like jelly, then bursts
  _updateBubble(dt) {
    if (this._bubT < 0) return;
    this._bubT += dt;
    const t = this._bubT, B = this.bubble;
    if (t > 0.42) {
      B.visible = false;
      this._bubT = -1;
      const p = this.player;
      burst('ring', new THREE.Vector3(p.x, p.y + 0.85, 0), { color: 0xffb3cf, size: 2.2, grow: 1.5, life: 0.22 });
      this._heartBurst(p.x, p.y + 0.85, 0, REDUCED_MOTION ? 4 : 8, 4.5, false);
      sparkBurst({ x: p.x, y: p.y + 0.85, z: 0 }, { n: 10, speed: 5, colors: [0xffffff, 0xffd0e2], life: 0.25, scroll: false });
      return;
    }
    const grow = t < 0.09 ? snapIn(t / 0.09) : 1;
    const wob = Math.exp(-t * 7) * 0.14 * Math.sin(t * 46);
    B.scale.set(2.5 * grow * (1 + wob), 2.5 * grow * (1 - wob), 1);
    B.material.opacity = t > 0.36 ? 1 - (t - 0.36) / 0.06 : 1;
  }

  // touchdown: confetti puff and a twirl into the run
  _land() {
    this._landPending = false;
    const p = this.player;
    for (let i = 0; i < (REDUCED_MOTION ? 8 : 20); i++) {
      const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 2.5;
      this.flakes.spawn(p.x + Math.cos(a) * 0.3, p.floorY + 0.4, Math.sin(a) * 0.3, Math.cos(a) * v, 3.5 + Math.random() * 2.5, Math.sin(a) * v * 0.6,
        1.1 + Math.random() * 0.5, 0.8, 0.95, CONFETTI[i % CONFETTI.length], { grav: 5, drag: 2, spin: 14, scroll: false });
    }
    burst('star', new THREE.Vector3(p.x, p.floorY + 0.8, -0.3), { color: 0xfff3a0, size: 0.4, grow: 2.2, life: 0.3, spin: 3 });
    const fx = this._fx();
    if (fx && !REDUCED_MOTION) fx.twirl = 0;
  }

  // pop in / pop away, squash spring, bank into lane changes
  _animatePlatform(dt) {
    const P = this.heartPlatform;
    if (!P.root.visible) return;
    let k = 1;
    if (this._pop >= 0) {
      this._pop += dt;
      k = this._pop < 0.1 ? 0.3 + (this._pop / 0.1) * 0.85 : this._pop < 0.22 ? 1.15 - ((this._pop - 0.1) / 0.12) * 0.15 : 1;
      if (this._pop > 0.22) this._pop = -1;
    }
    if (this._out >= 0) {
      this._out += dt;
      k = Math.max(0, 1 - this._out / 0.22) * (1 + Math.sin(this._out * 30) * 0.05);
      if (this._out >= 0.22) {
        this._out = -1;
        P.root.visible = false;
        return;
      }
    }
    this._sqV += ((1 - this._sq) * 300 - this._sqV * 14) * dt;
    this._sq += this._sqV * dt;
    const sy = Math.max(0.5, this._sq);
    P.body.scale.set(k / Math.sqrt(sy), k * sy, k / Math.sqrt(sy));
    const p = this.player;
    const lane = dt > 0 ? (p.x - (p.lastX ?? p.x)) / dt : 0;
    P.body.rotation.z += (-lane * 0.03 - P.body.rotation.z) * Math.min(1, dt * 10);
  }

  absorbHit(hit) {
    if (!this.active) return false;
    const now = performance.now();
    if (now - this._lastHitTime < 100) return true;
    this._lastHitTime = now;

    if (hit && hit.obstacle) this.obstacles.remove(hit.obstacle);
    const list = this.obstacles.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (Math.abs(o.x - this.player.x) <= 2.2 && o.z > -7.0 && (o.z - o.length) < 2.5) this.obstacles.remove(o);
    }
    const p = this.player;
    const hitPos = (hit && hit.position) ? hit.position.clone() : new THREE.Vector3(p.x, 1.2, 0);
    hitPos.z = Math.min(hitPos.z, -0.5);

    hitStop(0.06);
    impactFrame({ at: new THREE.Vector3(p.x, p.y + 0.9, 0), bg: 0xffe3ee, dot: 0xffb3cf, line: DEEP });
    burst('heart', hitPos, { color: PINK, size: 0.6, grow: 3.2, life: 0.4, spin: 1.5 });
    this._heartBurst(hitPos.x, hitPos.y, hitPos.z, 14, 6);
    chunkBurst(hitPos, { n: 8, force: 8, size: 0.22, colors: [0xffd0e2, 0xffffff, 0xc9c3d6] });
    sticker('boing', new THREE.Vector3(p.x > 0.5 ? -1.2 : 1.2, 2.3, -1.4), { follow: p.root, life: 0.8 });
    this._sq = 0.6;
    this._sqV = 0;
    this._bubT = 0;
    this.bubble.visible = true;
    this.bubble.material.opacity = 1;
    this.bubble.scale.set(0.01, 0.01, 1);
    if (!REDUCED_MOTION) {
      kick(0.35);
      this.cameraRig.shake(0.2, 0.3);
    }
    sfx('crash', { position: hitPos.clone() });
    emit('kittyHeartBurst', { position: hitPos.clone() });
    this.obstacles.grace(0.8);
    return true;
  }

  deactivate(expired = false) {
    if (!this.active) return;
    this.active = false;
    this.timeRemaining = 0;
    const p = this.player;
    this._out = 0;
    this._pop = -1;
    puffBurst({ x: p.x, y: p.y - 0.2, z: 0 }, { n: 7, ring: true, radius: 0.5, speed: 3, size: 0.55, rise: 0.4, colors: CLOUDS, scroll: false });
    this._heartBurst(p.x, p.y, 0, 8, 3.5, false);
    sparkBurst({ x: p.x, y: p.y, z: 0 }, { n: 8, speed: 4, colors: [0xffffff, PINK], life: 0.25, scroll: false });
    this._landPending = true;
    this.trail.reset();
    this.obstacles.grace(1.5);
    emit('kittyFlyEnd');
    emit('specialOff');
  }

  reset() {
    if (this.active) this.deactivate(false);
    this.currentFlyOffset = 0;
    this.elapsed = 0;
    this.timeRemaining = 0;
    this.timeAlive = 0;
    this._lastHitTime = -Infinity;
    this._pop = this._out = -1;
    this._sq = 1;
    this._sqV = 0;
    this.heartPlatform.root.visible = false;
    this.hearts.clear();
    this.flakes.clear();
    this.trail.reset();
    this._landPending = false;
    this._bubT = -1;
    this.bubble.visible = false;
    const fx = this._fx();
    if (fx) fx.twirl = 9;
  }

  dispose() {
    this.reset();
  }
}

export function createHelloKittySkill(options = {}) {
  return new HelloKittySkill(options);
}

export default createHelloKittySkill;
