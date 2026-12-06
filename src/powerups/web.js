// powerups/web.js — G9: Web Cartridge and Hero Specials (Hulk, Cap, Miles)
//
// 1. Classic Spider-Man & other suits:
//    - Web zip: player.hooks.onAirUp (airborne up). Max 3 charges.
//    - Web cartridge pickup on the track refills charges to 3.
//
// 2. Hulk, Captain America, Miles Morales:
//    - Character Special Skills REPLACE the web shot!
//    - Max charges = 1 (cannot stack; once used, player can collect another).
//    - Activated via airborne up, HUD special button tap/click, or action keys (Q, E, F).
//    - Hulk Smash: 6.0s (smashes obstacles, gamma aura, ground fissures).
//    - Captain America Shield Surf: 8.0s (0.32m hover, must jump hurdles/trains, sparks).
//    - Miles Morales Venom Blast: 7.0s (+10 m/s boost, bio-electricity, nova explosion).

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { emit } from '../events.js';
import { game } from '../game.js';
import { laneX } from '../world.js';
import { createWebPickup } from '../pickup-art.js';
import { getUpgradeBonus } from '../shop.js';
import { HeroSpecials } from './hero-specials.js';

const W = CONFIG.web;
const _from = new THREE.Vector3();
const _hand = new THREE.Vector3();
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const OLD_ROPE = 0.32; // s the swing's released rope whips and falls before it is gone

// sRGB hex -> the packed linear bytes the ink's vertex colours need (once, at load).
export function inkColor(hex) {
  const c = new THREE.Color(hex);
  return (Math.round(c.r * 255) << 16) | (Math.round(c.g * 255) << 8) | Math.round(c.b * 255);
}
const SILK = inkColor(0xf6fcff), SILK_BLUE = inkColor(0x8fd8ff);

// Continuous camera-facing brush strokes. All spider powers share this one opaque ink pass.
// Positions and the narrow dark selvedge are baked into the same strip, including on bends.
export class SpiderInk {
  constructor(scene) {
    const capacity = 900; // segments: ~5.4k triangles at most, one draw call for every spider power
    const geo = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(capacity * 24), 3).setUsage(THREE.DynamicDrawUsage);
    this.colors = new THREE.BufferAttribute(new Uint8Array(capacity * 24), 3, true).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.positions);
    geo.setAttribute('color', this.colors);
    const indices = [];
    for (let i = 0; i < capacity; i++) {
      for (let j = 0; j < 3; j++) {
        const k = i * 8 + j;
        indices.push(k, k + 1, k + 4, k + 4, k + 1, k + 5);
      }
    }
    geo.setIndex(indices);
    geo.setDrawRange(0, 18); // one degenerate stroke uploads both buffers during warm-up
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.name = 'spider-ink';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    const previous = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, stage, camera, target) => {
      previous.call(scene, renderer, stage, camera, target);
      if (!game.ready) return;
      this.count = 0;
      this.camera = camera.position;
      this.calm = !!calm?.matches;
      this.time = game.state.time || 0;
      for (const power of game.systems) {
        // a bad stroke from one power must never stop the render loop: skip that power's ink this frame
        try { power.drawInk?.(this); } catch (err) { if (!this._warned) { this._warned = true; console.error('SpiderInk', err); } }
      }
      this.mesh.visible = this.count > 0;
      if (this.count) {
        geo.setDrawRange(0, this.count * 18);
        for (const a of [this.positions, this.colors]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, this.count * 24);  // upload only the strokes drawn this frame
          a.needsUpdate = true;
        }
      }
    };
  }

  move(x, y, z, width, color) {
    this.x = x; this.y = y; this.z = z; this.width = width;
    this.color = color; // packed linear RGB bytes
    this.first = true;
  }

  to(x, y, z, width) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const cx = this.camera.x - x, cy = this.camera.y - y, cz = this.camera.z - z;
    let nx = dy * cz - dz * cy, ny = dz * cx - dx * cz, nz = dx * cy - dy * cx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-7 || this.count * 8 >= this.positions.count) return;
    nx /= len; ny /= len; nz /= len;
    const start = this.count * 24;
    if (this.first) this._edge(start, this.x, this.y, this.z, this.width, nx, ny, nz);
    else this.positions.array.copyWithin(start, start - 12, start);
    this._edge(start + 12, x, y, z, width, nx, ny, nz);
    const c = this.color, rgb = this.colors.array;
    for (let i = 0; i < 8; i++) {
      const k = start + i * 3;
      const paint = i % 4 === 0 || i % 4 === 3 ? 0x070a18 : c;
      rgb[k] = paint >> 16; rgb[k + 1] = (paint >> 8) & 255; rgb[k + 2] = paint & 255;
    }
    this.x = x; this.y = y; this.z = z; this.width = width;
    this.first = false;
    this.count++;
  }

  _edge(start, x, y, z, width, nx, ny, nz) {
    const p = this.positions.array;
    for (let i = 0; i < 4; i++) {
      const k = start + i * 3, r = width * EDGE[i];
      p[k] = x + nx * r; p[k + 1] = y + ny * r; p[k + 2] = z + nz * r;
    }
  }
}

const EDGE = [-1, -0.64, 0.64, 1];

export class WebPowerup {
  constructor({ scene, player, obstacles, cameraRig, chaser }) {
    this.player = player;
    this.obstacles = obstacles;
    this.cameraRig = cameraRig;
    this.heroSpecials = new HeroSpecials({ scene, player, obstacles, cameraRig, chaser });
    this.zip = null;          // { time, dropped } while zipping
    this.anchor = new THREE.Vector3();
    this._lastPickupD = -Infinity;
    this._lastShotT = -Infinity; // game.state.time of the last web shot

    // --- cartridge / hero special pickups ---
    obstacles.registerPickup('web', {
      create: () => {
        const item = createWebPickup();
        item.root.scale.setScalar(W.pickupScale);
        return item;
      },
      onCollect: () => {
        const max = this.getMaxCharges();
        if (game.state.webCharges < max) {
          game.state.webCharges = max;
        }
        if ((game.skin === 'raimi' || game.state?.skin === 'raimi') && this.heroSpecials?.skills?.raimi) {
          this.heroSpecials.skills.raimi.charges = game.state.webCharges;
        }
      },
    });
    obstacles.generator.addExtra((ctx) => this._placeCartridge(ctx));

    // --- activation triggers ---
    // Airborne up triggers special skill or web zip
    player.hooks.onAirUp = () => this.tryActivate();

    this.ink = new SpiderInk(scene);
    this.line = { visible: false };
    this.arcAge = 1;
    this.old = { a: new THREE.Vector3(), end: new THREE.Vector3(), t: OLD_ROPE }; // the swing's released rope

    this.reset();
  }

  getMaxCharges() {
    const skin = game.skin || game.state?.skin || 'spider';
    if (skin === 'raimi') return 2;
    if (this.heroSpecials.isHero(skin)) return 1;
    return W.maxCharges;
  }

  reset() {
    if (this.heroSpecials) this.heroSpecials.reset();
    this._endZip();
    this._lastShotT = -Infinity;
  }

  get zipping() {
    return this.zip !== null;
  }

  // Unified activation method called by HUD button, action keys (Q/E/F), double tap, or airborne swipe
  tryActivate() {
    const skin = game.skin || game.state?.skin || 'spider';
    if (this.heroSpecials.isHero(skin)) {
      if (this.heroSpecials.active) return false;
      if (game.state.webCharges <= 0) return false;
      // verticalLocked: Ağ Salınışı / Duvar Koşusu owns the height while they run
      if (game.halted || this.player.controlsLocked || this.player.verticalLocked) return false;

      const cfg = this.heroSpecials.getHeroConfig(skin);
      const dur = cfg ? cfg.duration + getUpgradeBonus('heroSpecial') : undefined;

      if (skin === 'raimi') {
        if (this.heroSpecials.skills?.raimi) {
          this.heroSpecials.skills.raimi.charges = game.state.webCharges;
        }
        const ok = this.heroSpecials.activate(skin, dur);
        if (ok && this.heroSpecials.skills?.raimi) {
          game.state.webCharges = this.heroSpecials.skills.raimi.charges;
        }
        return ok;
      }

      // spend only once the skill accepted: activate() can still reject on a lock or halt
      if (!this.heroSpecials.activate(skin, dur)) return false;
      game.state.webCharges--;
      return true;
    }
    if (this.player.grounded && game.state.webCharges > 0 && !game.halted
      && !this.player.controlsLocked && !this.player.verticalLocked) {
      this.player.jump();
    }
    return this.tryShoot();
  }

  // Pattern extra: one roll per block always (keeps the shared track identical for
  // everyone), then place a cartridge in the middle of the route lane's free stretch.
  _placeCartridge(ctx) {
    const roll = ctx.rng();
    if (ctx.A < this._lastPickupD) this._lastPickupD = -Infinity; // generator was reset
    if (!ctx.routeFree) return;
    const [d0, d1] = ctx.routeFree;
    const d = (d0 + d1) / 2;
    if (d1 - d0 < 4 || ctx.A - this._lastPickupD < W.pickupMinGap || !ctx.farFromPickup(d)) return;
    const full = !ctx.daily && game.state.webCharges >= this.getMaxCharges();
    if (roll >= (full ? W.pickupChanceFull : W.pickupChance)) return;
    ctx.push({ type: 'pickup', kind: 'web', lane: ctx.route, d, y: W.pickupY });
    this._lastPickupD = ctx.A;
  }

  tryShoot() {
    const p = this.player;
    const st = game.state;
    if (p.grounded || p.sliding || this.zip || st.webCharges <= 0 || game.halted
      || p.controlsLocked || p.verticalLocked) return false;
    if (st.time - this._lastShotT < W.cooldown) return false;
    st.webCharges--;
    this._lastShotT = st.time;

    this.zip = { time: 0, dropped: false };
    p.setOverride('web', Infinity);
    // Start with a hang; beforePlayer() re-plans toward a roof if one is coming.
    const rise = Math.max(1.5, p.floorY + W.hangHeight - p.y);
    p.vy = Math.sqrt(2 * CONFIG.gravity * rise);
    p.gravityScale = 1;

    const side = p.x < -0.1 ? -1 : 1;
    this.anchor.set(side * W.anchorSide, p.y + W.anchorHeight, -W.anchorAhead);
    this._handPosition(_from);
    this.line.visible = true;
    if (this.cameraRig) this.cameraRig.setTilt(true);
    emit('web', { from: _from.clone(), to: this.anchor.clone() });
    return true;
  }

  // Intro clip (intro.js): draw / hide the web line to any anchor.
  drawLineTo(anchor, arcAge = 1) {
    // swing: a new arc fires a new rope; the old one is let go at the hand and whips away
    const dt = Math.max(0, arcAge < this.arcAge ? arcAge : arcAge - this.arcAge);
    if (this.line.visible && arcAge < this.arcAge - 1e-6) {
      this._handPosition(_hand);
      this.old.a.copy(this.anchor);
      this.old.end.copy(_hand);
      this.old.t = 0;
    }
    if (this.old.t < OLD_ROPE) {
      const v = game.state.speed || 0;
      this.old.t += dt;
      this.old.a.z += v * dt;                       // the facade scrolls with the world
      this.old.end.z += v * dt;
      this.old.end.y -= 16 * this.old.t * dt;        // the free end drops
    }
    this.anchor.copy(anchor);
    this.arcAge = arcAge;
    this.line.visible = true;
  }

  hideLine() {
    this.line.visible = false;
    this.old.t = OLD_ROPE;
  }

  _endZip() {
    const p = this.player;
    if (this.zip && p.override === 'web') p.clearOverride();
    this.zip = null;
    p.gravityScale = 1;
    this.line.visible = false;
    if (this.cameraRig) this.cameraRig.setTilt(false);
  }

  // Nearest roof (train / wagon car, not the ramp) in the player's lane whose front reaches
  // the player within roofLookTime. Returns { t, top } or null.
  _findRoof() {
    const p = this.player;
    const v = game.state.speed;
    const hd = CONFIG.playerDepth / 2;
    const x = laneX(p.lane);
    let best = null;
    for (const o of this.obstacles.active) {
      if (o.type !== 'wagons' && o.type !== 'train') continue;
      if (Math.abs(o.x - x) > 0.5) continue;
      const rel = Math.max(1, v + o.speed);
      for (const part of o.parts) {
        if (part.ramp) continue;
        const nearZ = o.z - part.f0;   // world z of the car's front
        const farZ = o.z - part.f1;    // ... and of its back
        if (farZ > -hd) continue;      // already gone past
        const t = Math.max(0, (-hd - nearZ) / rel);
        if (t > W.roofLookTime) break; // later cars of this obstacle are even later
        if (!best || t < best.t) best = { t, top: part.y1 };
        break;
      }
    }
    return best;
  }

  // Steer the flight (runs after obstacles moved, before the player moves).
  beforePlayer(dt) {
    if (this.heroSpecials) {
      this.heroSpecials.beforePlayer(dt);
    }
    const z = this.zip;
    if (!z) return;
    const p = this.player;
    z.time += dt;
    if (p.grounded || z.dropped) return;
    if (p.vy <= -CONFIG.fastDropSpeed + 0.5) { // the player pressed "down"
      z.dropped = true;
      p.gravityScale = 1;
      return;
    }
    const g = CONFIG.gravity;
    const minG = g * W.minGravityScale;
    const roof = this._findRoof();
    if (roof && roof.t > 0.03) {
      const goal = roof.top + W.roofClear;
      const t = roof.t;
      const yAt = p.y + p.vy * t - 0.5 * g * p.gravityScale * t * t;
      if (yAt < goal - 0.03) {
        // We would be below the roof when it arrives: re-plan to be at `goal` at time t.
        const dy = goal - p.y;
        const apexVy = dy > 0 ? (2 * dy) / t : 0; // rise with the apex exactly at arrival
        if (dy > 0 && p.vy <= apexVy) {
          let vy = apexVy;
          let gEff = (2 * dy) / (t * t);
          if (vy > W.maxRiseSpeed) { // very close: as fast as allowed
            vy = W.maxRiseSpeed;
            gEff = Math.min(gEff, (vy * vy) / (2 * dy));
          }
          p.vy = vy;
          p.gravityScale = THREE.MathUtils.clamp(gEff / g, W.minGravityScale, 1);
        } else {
          // keep the current speed, soften gravity so that y(t) = goal
          const gEff = (2 * (p.y - goal + p.vy * t)) / (t * t);
          if (gEff >= minG) {
            p.gravityScale = Math.min(1, gEff / g);
          } else {
            p.gravityScale = W.minGravityScale;
            p.vy = Math.min(W.maxRiseSpeed, (goal - p.y) / t + 0.5 * minG * t);
          }
        }
      }
    } else {
      // nothing to land on: normal rise to the hang height, floaty fall
      p.gravityScale = p.vy > 0 ? 1 : W.hangGravityScale;
    }
    // never higher than the hang height (+ a little)
    if (p.vy > 0 && p.y > p.floorY + W.hangHeight + 1.5) p.vy = 0;
  }

  update(dt) {
    if (this.heroSpecials) {
      this.heroSpecials.update(dt);
    }
    const z = this.zip;
    if (!z) return;
    if (game.halted || this.player.grounded) {
      this._endZip();
      return;
    }
    if (z.time > W.lineMaxTime) this.line.visible = false;
    if (this.line.visible) {
      this.anchor.z += game.state.speed * dt; // the building scrolls with the world
    }
  }

  // The model's own right-hand marker if it has one, else a fixed offset from the feet.
  _handPosition(out) {
    const hand = this.player.model.hand;
    if (hand) return hand.getWorldPosition(out);
    const root = this.player.root;
    root.updateMatrixWorld();
    return root.localToWorld(out.set(W.handOffset[0], W.handOffset[1], W.handOffset[2]));
  }

  drawInk(ink) {
    const o = this.old;
    if (o.t < OLD_ROPE && !ink.calm) {
      // the let-go rope: anchored above, its free end whipping in an S as it falls and thins
      const k = o.t / OLD_ROPE, w = W.lineRadius * 1.6 * (1 - k);
      const dx = o.end.x - o.a.x, dy = o.end.y - o.a.y, dz = o.end.z - o.a.z;
      ink.move(o.end.x, o.end.y, o.end.z, w * 0.5, SILK);
      for (let i = 1; i <= 16; i++) {
        const f = 1 - i / 16;                       // from the free end up to the anchor
        const whip = Math.sin(f * 9 - o.t * 26) * f * f * 0.9 * (1 - k);
        ink.to(o.a.x + dx * f + whip, o.a.y + dy * f - Math.sin(Math.PI * f) * 1.2 * k, o.a.z + dz * f, w);
      }
    }
    if (!this.line.visible) return;
    this._handPosition(_from);
    const age = this.zip ? this.zip.time : this.arcAge;
    const travel = ink.calm ? 1 : Math.min(1, 0.025 + age / 0.095);
    const snap = ink.calm ? 0 : Math.max(0, 1 - age / 0.34);
    const loose = !this.zip && age < CONFIG.swing.arcTime ? (age / CONFIG.swing.arcTime) ** 4 : 0;
    const release = this.zip ? Math.min(1, Math.max(0, (W.lineMaxTime - age) / 0.14)) : 1;
    const dx = this.anchor.x - _from.x, dy = this.anchor.y - _from.y, dz = this.anchor.z - _from.z;
    const side = dx < 0 ? -1 : 1;
    for (let strand = 0; strand < 2; strand++) {
      const width = W.lineRadius * (strand ? 0.75 : 2.15) * release;
      ink.move(_from.x, _from.y, _from.z, width, strand ? SILK_BLUE : SILK);
      for (let i = 1; i <= 38; i++) {
        // Spend samples near the wrist: the anchor itself is usually above the portrait frame.
        const f = (i / 38) ** 1.65, u = travel * f;
        const envelope = Math.sin(Math.PI * f) * Math.exp(-4 * f);
        const angle = 32 * f - age * 9 + strand * Math.PI;
        const coil = envelope * (0.32 + snap * 2.6) * (ink.calm ? 0.3 : 1);
        const x = _from.x + dx * u + side * (Math.sin(angle) * coil + loose * envelope * 2);
        const y = _from.y + dy * u - loose * envelope * 0.8;
        const z = _from.z + dz * u + Math.cos(angle) * coil;
        ink.to(x, y, z, width * (1 - 0.52 * f));
      }
    }
  }
}
