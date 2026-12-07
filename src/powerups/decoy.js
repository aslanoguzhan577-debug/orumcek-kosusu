// powerups/decoy.js — Ağ Kuklası (PLAN.md 10, reworked in stage 19): for CONFIG.decoy.duration s
// (longer with the market upgrade) he tows a web cocoon with his mask on it, and the first hit that
// would END the run is forgiven by a short scripted bait instead.
//
// Pickup: kind 'decoy', placed by a pattern-generator extra in the middle of the route lane's free
// stretch (the last extras only see the blocks the earlier ones passed on). Collecting sets
// game.state.decoyTime to the duration shop.js gives the level and emits 'decoyOn'; it counts down
// only while the run moves, at 0 -> 'decoyOff' (restart / menu send 'decoyOff' {reset}).
//
// Towing: the cocoon pops out of a silk ball and whirls once over his head (the silk wraps it), then
// trails ~2 m behind him on a SpiderInk line, lying low and swinging after him on lane changes. If
// Venom was close he turns to it and falls back ('decoyLure').
//
// Which hits are forgiven (one, then the power is spent): every front crash (train, wagon, car,
// barrier, overhead, gate, girder), falling into a rail gap (the gap is patched), and the stumble
// that would let Venom catch him (2nd stumble while he is near, an event slam without a hunt spare).
// Hooks: obstacles.hooks.onFrontHit and chaser.hooks.absorbCatch are CHAINED (main.js installs the
// hero special / Iron Spider absorbs first, so those still go first). A plain first stumble is the
// chaser's own business again: Venom comes closer (and his reach is what the cocoon then saves).
//
// The bait (CONFIG.decoy.bait, ~2.75 s, x0.75 with reduced motion), world halted (game.halted):
//   0     he sits down dazed, stars and two little spiders circle his head; the road in front of
//         him is cleared ('decoyUse' {position, positions, dazed}), the cocoon slides to his side
//   0.4   comic cut ('decoyCut': a 3-frame ink panel) to a front shot looking back at him (cameraRig.setShot,
//         instant); Venom runs in and pounces
//   1.0   'decoyBite': HAM!, silk shreds, he shakes the cocoon like a dog (venom 'chomp')
//   1.85  'decoyFake': the cocoon goes limp, Venom shrugs with a big "?" (venom 'huh')
//   2.4   cut back to the chase camera, Venom and the cocoon vanish in silk ('decoyOff' at the end); he pops up
//   2.75  the run resumes: controls back, CONFIG.decoy.grace, speed ramps up from rampFrom
// The second run-ending hit is a normal death (the decoy is spent).

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { emit } from '../events.js';
import { game } from '../game.js';
import { createDecoyPickup, createDecoyCocoon } from '../pickup-art.js';
import { getEffectiveSkillDuration } from '../shop.js';
import { inkColor } from './web.js';

const D = CONFIG.decoy;
const TOW = D.tow;
const FALL = 0.7;               // s a released cocoon takes to topple over and go out of sight
const SILK = inkColor(0xf7fbff), SPIDER = inkColor(0xb3121d), MARK = inkColor(0xffffff);
const SHREDS = 24;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const _hand = new THREE.Vector3();
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

export class DecoyPowerup {
  constructor({ player, obstacles, chaser, scene }) {
    this.player = player;
    this.obstacles = obstacles;
    this.chaser = chaser;
    this._venom = chaser && chaser.clipPose ? chaser : null; // the real chaser (tests pass a stub)
    this.active = false;        // towing (the countdown runs)
    this.spare = 0;             // 1 = the next run-ending hit is forgiven
    this.bait = false;          // the bait sequence is playing
    this._lastPickupD = -Infinity;
    this.shreds = Array.from({ length: SHREDS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, a: 0 }));
    this._shotPos = { x: 0, y: 0, z: 0 };
    this._shotLook = { x: 0, y: 0, z: 0 };

    this.cocoon = createDecoyCocoon();
    this.cocoon.root.visible = false;
    scene.add(this.cocoon.root);

    obstacles.registerPickup('decoy', {
      create: () => {
        const item = createDecoyPickup();
        item.root.scale.setScalar(D.pickupScale);
        return item;
      },
      onCollect: () => this.start(),
    });
    obstacles.generator.addExtra((ctx) => this._place(ctx));

    // chained after main.js's hero special / Iron Spider absorbs: they go first
    const front = obstacles.hooks.onFrontHit;
    obstacles.hooks.onFrontHit = (hit) => (front ? front(hit) : false) || this._bait(hit);
    if (chaser && chaser.hooks) {
      const absorb = chaser.hooks.absorbCatch;
      chaser.hooks.absorbCatch = () => (absorb ? absorb() : false) || this._bait(null);
    }
    this.reset();
  }

  // he sits / gets up: fx.js lowers the dizzy stars to his head
  get dazed() {
    const o = this.player.override;
    return o === 'dazed' || o === 'dazedUp';
  }

  reset() {
    if (this.active) this._stop(true);
    if (this.bait) emit('decoyOff', { reset: true });
    game.state.decoyTime = 0;
    this.spare = 0;
    this.bait = false;
    this._ramp = -1;
    this._mode = 'off';         // off | spin | tow | held | left
    this.cocoon.root.visible = false;
    for (const s of this.shreds) s.life = 0;
  }

  start() {
    const p = this.player;
    const dur = getEffectiveSkillDuration('decoy');
    if (!this.active) {
      this._mode = 'spin';
      this._t = 0;
      this._x = p.x; this._y = p.y + 1; this._z = 0; this._vx = 0;
      this.cocoon.root.visible = true;
    }
    this.active = true;
    this.spare = 1;
    game.state.decoyTime = dur;
    const lured = !!(this.chaser && this.chaser.isNear);
    if (lured) this.chaser._dropBack();
    const pos = { x: p.x, y: p.y, z: 0 };
    emit('decoyOn', { duration: dur, position: pos });
    if (lured) emit('decoyLure', { position: { x: p.x, y: p.y, z: TOW.back } });
  }

  // Countdown over (or a catch froze the world): the line snaps, the cocoon is left behind.
  _stop(reset) {
    this.active = false;
    this.spare = 0;
    game.state.decoyTime = 0;
    if (this._mode === 'spin' || this._mode === 'tow') { this._mode = 'left'; this._fall = FALL; }
    emit('decoyOff', reset ? { reset: true } : {});
  }

  // A hit that would end the run: forgive it with the bait. Returns true when it is absorbed.
  _bait(hit) {
    const st = game.state;
    if (!this.active || this.spare <= 0 || this.bait || game.halted || st.mode !== 'running' || st.intro) return false;
    const p = this.player;
    this.active = false;
    this.spare = 0;
    st.decoyTime = 0;
    this.bait = true;
    this.bt = 0;
    this._k = calm?.matches ? D.bait.calm : 1;
    this._calm = !!calm?.matches;
    this._v0 = st.speed;
    game.halt();

    // the road: everything reaching him within clearTime (the hit one first), and anything behind
    // him that could stand in the front shot (a passed gap stays: it hides nothing)
    const hd = CONFIG.playerDepth / 2;
    const positions = [];
    const list = this.obstacles.active || [];
    if (hit && hit.obstacle && list.includes(hit.obstacle)) this._clear(hit.obstacle, positions);
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (o.z > 1e5) continue;
      const behind = o.z - o.length > hd;
      if (o.z < -((st.speed + o.speed) * D.clearTime + hd) || o.z - o.length > 14 || (behind && o.type === 'gap')) continue;
      this._clear(o, behind ? null : positions);
    }
    // coins between him and the front camera would fill the shot: he gets them now (no event: no sound)
    const coins = this.obstacles.coins || [], cx = p.x + (p.x > 0.5 ? -1 : 1) * 0.7;
    for (let i = coins.length - 1; i >= 0; i--) {
      const q = coins[i];
      if (q.z < -7.5 || q.z > 0.5 || Math.abs(q.x - cx) > 2) continue;
      st.coins++;
      this.obstacles._coinPool.push(q);
      coins.splice(i, 1);
    }
    this.obstacles._draw?.(); // obstacles.update() does not draw while the world is halted

    this._locked = p.controlsLocked;
    p.controlsLocked = true;
    p.setOverride('dazed', Infinity);

    // the cocoon comes to rest beside him, on the side the camera films from (inward from an outer lane)
    this._side = p.x > 0.5 ? -1 : 1;
    this._rest = { x: p.x + this._side * 1.15, z: 1.9 };
    this._from = { x: this._x, y: this._y, z: this._z };
    this._mode = 'held';
    const c = this._venom;
    this._vIn = !!(c && c.root && c.root.visible);
    this._g0 = this._vIn ? Math.min(Math.max(c.gap, this._rest.z + 1.2), 13) : 13;
    this._vx0 = c ? c.x : p.x;
    this._shredAcc = 0;
    if (!this._calm) game.hitStop(D.bait.hitStop);
    emit('decoyUse', { position: { x: p.x, y: p.y + 0.8, z: 0 }, positions, dazed: D.bait.out * this._k });
    return true;
  }

  _clear(o, positions) {
    if (positions) {
      const part = o.parts[o.parts.length > 1 && o.parts[0].ramp ? 1 : 0];
      positions.push({ x: o.x, y: part.pit ? 0 : (part.y0 + part.y1) / 2, z: Math.min(o.z, -CONFIG.playerDepth / 2) });
    }
    this.obstacles.remove(o);
  }

  // Pattern extra: one roll per block always, then the middle of the route lane's free stretch
  // (not in a block that already has a pickup).
  _place(ctx) {
    const roll = ctx.rng();
    if (ctx.A < this._lastPickupD) this._lastPickupD = -Infinity; // generator was reset
    if (!ctx.routeFree || ctx.pickups > 0) return;
    const [d0, d1] = ctx.routeFree;
    const d = (d0 + d1) / 2;
    if (d1 - d0 < 4 || ctx.A - this._lastPickupD < D.pickupMinGap || roll >= D.pickupChance || !ctx.farFromPickup(d)) return;
    ctx.push({ type: 'pickup', kind: 'decoy', lane: ctx.route, d, y: D.pickupY });
    this._lastPickupD = ctx.A;
  }

  update(dt) {
    const st = game.state;
    if (this.bait) this._baitStep(dt);
    else if (this.active) {
      if (game.halted) this._stop(true);              // the catch froze the world
      else {
        st.decoyTime = Math.max(0, st.decoyTime - dt);
        if (st.decoyTime <= 0) this._stop(false);
      }
    }
    if (this._ramp >= 0) this._rampStep(dt);
    this._moveCocoon(dt);
    for (const s of this.shreds) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vy -= 9 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < 0.03) { s.y = 0.03; s.vx *= 0.5; s.vz *= 0.5; s.vy = 0; }
      if (!game.halted && st.mode === 'running') s.z += st.speed * dt;
    }
  }

  // ---------- the bait clock ----------
  _baitStep(dt) {
    const p = this.player, B = D.bait, k = this._k;
    const t0 = this.bt;
    const t = (this.bt += dt);
    const at = (x) => t0 < x * k && t >= x * k;       // this frame crosses beat x
    const rig = game.cameraRig;
    if (at(B.shotIn) && rig) {
      this._aim(p);
      // a comic cut, never a swing: halfway the blend would look straight down or through his head
      rig.setShot(this._shotPos, this._shotLook, true);
      emit('decoyCut', { calm: this._calm });
    }
    if (this._venom) this._poseVenom(t / k, dt);
    if (at(B.bite)) {
      emit('decoyBite', { position: { x: this._x, y: this._y, z: this._z }, side: this._side });
      this._spray(12, 3.2);
    }
    if (at(B.fake)) emit('decoyFake', { position: { x: this._x, y: this._y + 1.3, z: this._z } });
    if (at(B.out)) {
      if (rig) { rig.clearShot(); rig.shotBlend = 0; emit('decoyCut', { calm: this._calm }); }
      p.setOverride('dazedUp', (B.resume - B.out) * k);
      this._mode = 'off';
      this.cocoon.root.visible = false;
      const v = this._venom, vx = v ? v.x : this._x, vz = v ? v.gap : this._z;
      if (v) { // pushed far back (hidden) under the silk cloud; the chase takes over again
        v.mode = 'away'; v.gap = CONFIG.chaser.farGap; v._dropBack();
        v.root.scale.setScalar(CONFIG.chaser.nearScale); v._place();
      }
      emit('decoyPoof', { position: { x: vx, y: (p.floorY || 0) + 0.9, z: vz } });
    }
    if (t >= B.resume * k) this._resume();
  }

  _resume() {
    const p = this.player;
    this.bait = false;
    game.halted = false;
    p.controlsLocked = this._locked;
    if (p.override === 'dazed' || p.override === 'dazedUp') p.clearOverride();
    this.obstacles.grace(D.grace);
    if (game.speedOverride == null) {
      this._ramp = 0;
      this._rampV = game.speedOverride = Math.max(1, this._v0 * D.rampFrom);
    }
    emit('decoyOff', {});
  }

  _rampStep(dt) {
    if (game.speedOverride !== this._rampV) { this._ramp = -1; return; } // someone else owns the speed now
    this._ramp += dt;
    const u = smooth(this._ramp / D.rampTime);
    const target = game.naturalSpeed;
    if (u >= 1) { game.speedOverride = null; this._ramp = -1; return; }
    this._rampV = game.speedOverride = Math.max(1, this._v0 * D.rampFrom + (target - this._v0 * D.rampFrom) * u);
  }

  // the front shot: ahead of him and to the side, looking back past him at the cocoon
  _aim(p) {
    const S = D.shot, asp = game.camera ? game.camera.aspect : 1;
    const tall = Math.min(1, Math.max(0, (1 - asp) / (1 - CONFIG.camera.portraitAspect)));
    const f = p.floorY || 0, s = this._side;
    this._shotPos.x = p.x + s * S.side; this._shotPos.y = f + S.height; this._shotPos.z = -(S.near + (S.far - S.near) * tall);
    this._shotLook.x = p.x + s * 0.6; this._shotLook.y = f + 0.85; this._shotLook.z = 1.1;
  }

  // Venom: runs in from behind (or from where he was), pounces, chomps, shrugs. u = unscaled s.
  _poseVenom(u, dt) {
    const B = D.bait, c = this._venom, p = this.player, f = p.floorY || 0;
    if (u >= B.out) return;
    c.mode = 'bait';
    c.root.scale.setScalar(1);
    if (u < B.venomIn) {
      if (!this._vIn) { c.root.visible = false; if (c.shadow) c.shadow.visible = false; return; }
      c.clipPose(c.x, f, c.gap, 'run', dt);
      return;
    }
    const rz = this._rest.z, rx = this._rest.x;
    if (u < B.bite) {
      const w = (u - B.venomIn) / (B.bite - B.venomIn), e = w * w;
      const z = this._g0 + (rz + 0.55 - this._g0) * e;
      const x = this._vx0 + (rx - this._vx0) * smooth(w);
      const leap = w > 0.6 ? Math.sin(Math.PI * (w - 0.6) / 0.4) * 0.55 : 0;
      c.clipPose(x, f + leap, z, w < 0.6 ? 'run' : 'catch', dt);
      return;
    }
    if (u < B.fake) { c.clipPose(rx, f, rz + 0.55, 'chomp', dt); return; }
    // found out: one step back, shrugging
    const w = Math.min(1, (u - B.fake) / 0.25);
    c.clipPose(rx, f, rz + 0.55 + 0.5 * smooth(w), 'huh', dt);
  }

  // ---------- the cocoon ----------
  _moveCocoon(dt) {
    const r = this.cocoon.root;
    if (!r.visible) return;
    const p = this.player, f = p.floorY || 0;
    this.cocoon.update(dt);
    this._t += dt;
    const tilt = this.cocoon.tilt;
    if (this._mode === 'left') {                      // left behind: scrolls back with the road, topples
      if (!game.halted && game.state.mode === 'running') this._z += game.state.speed * dt;
      this._fall -= dt;
      tilt.rotation.x -= dt * 2.4;
      if (this._z > D.behind || this._fall <= -1.5) { r.visible = false; return; }
      r.position.set(this._x, this._y, this._z);
      return;
    }
    if (this._mode === 'held') { this._holdCocoon(dt); return; }
    // towing target: low behind him, swaying, lifted a little by his jumps, bumping on the sleepers
    const tx = p.x + Math.sin(this._t * 1.6) * TOW.sway;
    const ty = f + 0.34 + (p.y - f) * TOW.lift + Math.abs(Math.sin(this._t * 11)) * 0.04;
    const tz = TOW.back + Math.sin(this._t * 2.3) * 0.12;
    const kf = 1 - Math.exp(-TOW.follow * dt);
    let x, y, z, sc = TOW.scale;
    if (this._mode === 'spin') {
      // pops out of a silk ball and whirls once over his head on the line, then drops in behind
      const u = Math.min(1, this._t / TOW.spin), a = 0.4 + u * Math.PI * 2.5;
      const m = smooth((u - 0.55) / 0.45);
      x = p.x + Math.cos(a) * 1.1 * (1 - m) + tx * m - p.x * m;
      y = p.y + 2.2 * (1 - m) + ty * m;
      z = Math.sin(a) * 0.8 * (1 - m) + tz * m;
      sc *= 0.3 + 0.7 * (1 - (1 - u) ** 3);
      tilt.rotation.set(-1.25 * m, 0, a * (1 - m));
      if (u >= 1) this._mode = 'tow';
      this._vx = 0;
    } else {
      const nx = this._x + (tx - this._x) * kf;
      this._vx = (nx - this._x) / Math.max(dt, 1e-4);
      x = nx;
      y = this._y + (ty - this._y) * kf * 2;
      z = this._z + (tz - this._z) * kf;
      tilt.rotation.set(-1.25 + Math.sin(this._t * 11) * 0.05, 0, Math.max(-0.5, Math.min(0.5, -this._vx * 0.12)));
    }
    this._x = x; this._y = y; this._z = z;
    r.position.set(x, y, z);
    r.scale.setScalar(sc);
    // nose toward his hand: yaw so the cocoon trails the line
    this._handPos(p);
    r.rotation.y = Math.atan2(-(_hand.x - x), -(_hand.z - z));
  }

  // during the bait: slides to rest beside him, then rides in Venom's jaws, then drops limp
  _holdCocoon(dt) {
    const r = this.cocoon.root, tilt = this.cocoon.tilt, B = D.bait, u = this.bt / this._k;
    const p = this.player, f = p.floorY || 0, c = this._venom;
    r.rotation.y = 0;
    if (u < B.bite || !c) {
      const w = smooth(u / 0.35);
      this._x = this._from.x + (this._rest.x - this._from.x) * w;
      this._y = this._from.y + (f + 0.3 - this._from.y) * w + Math.sin(Math.PI * w) * 0.35;
      this._z = this._from.z + (this._rest.z - this._from.z) * w;
      tilt.rotation.set(-1.25 - 0.3 * w, 0, 0);
      r.scale.setScalar(TOW.scale);
    } else if (u < B.fake) {
      const sh = c.model?.shake || 0;               // the dog shake of Venom's 'chomp' pose
      const h = c.height || 1.8;
      this._x = c.x + sh * 0.32;
      this._y = c.root.position.y + h * 0.5 + Math.abs(sh) * 0.06;
      this._z = c.gap - 0.62;
      tilt.rotation.set(0, sh * 0.5, Math.PI / 2 + sh * 0.6);
      this._shredAcc -= dt;
      if (this._shredAcc <= 0) { this._shredAcc = this._calm ? 0.2 : 0.09; this._spray(2, 2.2); }
    } else {
      const w = Math.min(1, (u - B.fake) / 0.3);    // limp: falls to the deck and goes flat
      this._y += (f + 0.12 - this._y) * w;
      tilt.rotation.set(-Math.PI / 2, 0, 0.3);
      r.scale.set(TOW.scale * 1.15, TOW.scale * (1 - 0.45 * w), TOW.scale * 1.15);
    }
    r.position.set(this._x, this._y, this._z);
  }

  _handPos(p) {
    const h = p.model && p.model.hand;
    if (h && h.getWorldPosition) { h.getWorldPosition(_hand); return; }
    _hand.x = p.x + 0.25; _hand.y = p.y + 0.9; _hand.z = 0.1;
  }

  _spray(n, speed) {
    for (const s of this.shreds) {
      if (n <= 0) break;
      if (s.life > 0) continue;
      n--;
      const a = Math.random() * Math.PI * 2;
      s.x = this._x; s.y = this._y; s.z = this._z;
      s.vx = Math.cos(a) * speed; s.vy = 1.5 + Math.random() * speed; s.vz = Math.sin(a) * speed * 0.6;
      s.life = 0.5 + Math.random() * 0.4;
      s.a = Math.random() * 6.28;
    }
  }

  // ---------- SpiderInk: the tow line, silk wrapping, shreds, dizzy spiders, Venom's "?" ----------
  drawInk(ink) {
    const r = this.cocoon.root, p = this.player;
    if (r.visible && (this._mode === 'spin' || this._mode === 'tow')) {
      this._handPos(p);
      // the line ends at the cocoon's nose: 0.4 m of it toward his hand
      const sc = r.scale.x, dx = _hand.x - this._x, dy = _hand.y - this._y, dz = _hand.z - this._z;
      const n = (0.4 * sc) / Math.max(0.01, Math.hypot(dx, dy, dz));
      const nx = this._x + dx * n, ny = this._y + dy * n, nz = this._z + dz * n;
      const sag = this._mode === 'spin' ? 0.05 : 0.18 + 0.04 * Math.sin(this._t * 7);
      ink.move(_hand.x, _hand.y, _hand.z, 0.02, SILK);
      for (let i = 1; i <= 8; i++) {
        const f = i / 8;
        ink.to(_hand.x + (nx - _hand.x) * f, _hand.y + (ny - _hand.y) * f - Math.sin(Math.PI * f) * sag,
          _hand.z + (nz - _hand.z) * f, 0.02 - 0.006 * f);
      }
      if (this._mode === 'spin') {                    // being wrapped: two silk helices run up the cocoon
        const k = Math.min(1, this._t / TOW.spin), rad = 0.34 * sc;
        for (let h = 0; h < 2; h++) {
          ink.move(this._x + rad, this._y - 0.45 * sc, this._z, 0.018, SILK);
          for (let i = 1; i <= 12 * k; i++) {
            const a = i * 0.9 + h * Math.PI + this._t * 14;
            ink.to(this._x + Math.cos(a) * rad, this._y - 0.45 * sc + i * 0.075 * sc, this._z + Math.sin(a) * rad, 0.018);
          }
        }
      }
    }
    for (const s of this.shreds) {                    // torn silk: little curls
      if (s.life <= 0) continue;
      const w = 0.024 * Math.min(1, s.life * 3), ca = Math.cos(s.a), sa = Math.sin(s.a);
      ink.move(s.x, s.y, s.z, w, SILK);
      ink.to(s.x + ca * 0.09, s.y + sa * 0.09, s.z, w);
      ink.to(s.x + ca * 0.12 - sa * 0.06, s.y + sa * 0.12 + ca * 0.06, s.z, w * 0.6);
    }
    if (this.bait && this.player.override === 'dazed') { // two little spiders circle his head with the stars
      const hy = p.y + CONFIG.playerHeight * 0.78 - 0.3 + 0.42, tt = this.bt * (this._calm ? 3 : 5.5);
      for (let i = 0; i < 2; i++) {
        const a = tt + i * Math.PI + 1.05;
        this._spider(ink, p.x + Math.cos(a) * 0.55, hy + Math.sin(a) * 0.12, Math.sin(a) * 0.32, tt * 2 + i);
      }
    }
    if (this.bait && this._venom && this.bt >= D.bait.fake * this._k && this.bt < D.bait.out * this._k) {
      const c = this._venom;                         // Venom's big white "?"
      const pop = Math.min(1, (this.bt / this._k - D.bait.fake) / 0.2);
      const s = 0.5 * pop, x = c.x, y = c.root.position.y + (c.height || 1.8) + 0.25 + s * 0.6, z = c.gap - 0.2;
      ink.move(x - s * 0.7, y + s * 0.55, z, 0.06 * pop, MARK);
      for (let i = 1; i <= 9; i++) {
        const a = Math.PI * (1.05 - i * 0.16);     // round the top of the hook
        ink.to(x + Math.cos(a) * s * 0.7, y + s * 0.55 + Math.sin(a) * s * 0.55, z, 0.06 * pop);
      }
      ink.to(x, y - s * 0.15, z, 0.06 * pop);
      ink.to(x, y - s * 0.45, z, 0.055 * pop);
      ink.move(x, y - s * 0.78, z, 0.075 * pop, MARK);
      ink.to(x, y - s * 0.86, z, 0.075 * pop);
    }
  }

  // a tiny comic spider: round red body, four leg strokes
  _spider(ink, x, y, z, wig) {
    ink.move(x - 0.045, y, z, 0.05, SPIDER);
    ink.to(x + 0.045, y, z, 0.045);
    for (let i = 0; i < 4; i++) {
      const ly = y + (i - 1.5) * 0.035, k = Math.sin(wig * 9 + i) * 0.02;
      ink.move(x - 0.11, ly - 0.03 + k, z, 0.009, SPIDER);
      ink.to(x, ly + 0.02, z, 0.009);
      ink.to(x + 0.11, ly - 0.03 - k, z, 0.009);
    }
  }
}
