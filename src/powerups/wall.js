// powerups/wall.js — Duvar Koşusu (PLAN.md 10): seconds (CONFIG.wall.duration at level 0, longer
// with the market upgrade) of running sideways on the facade next to the track.
//
// Pickup: kind 'wall', placed by a pattern-generator extra in the middle of the route lane's free
// stretch. Collecting sets game.state.wallTime to the duration shop.js gives the level and emits
// 'wallOn'; it counts down only while the run moves, at 0 -> 'wallOff' (restart / menu send
// 'wallOff' {reset}).
//
// The trick is all built from what the game already has for the swing / Kitty / Batman flights:
//   * the altitude goes into player.floorY (obstacles.js keeps writing the surface under him into
//     surfaceY, the wall height is added on top of it), so he is "grounded" 3.2 m above the deck —
//     above every train roof — and obstacles.grace(0.2) every frame means nothing touches him;
//   * player.verticalLocked: the same guard as powerups/swing.js — up / down are ignored while the
//     wall owns the height, and a second flight refuses to start while this one runs;
//   * the body is rolled 90 degrees in update() (AFTER player.update, which damps root.rotation.z
//     back to its lane lean every frame), so his soles press the wall and his run gait churnes up
//     and down the facade ('wall' pose in models/spiderman.js);
//   * beside the track a comic brick facade scrolls past (pickup-art.js createWallPanel: the wall
//     never moves, its texture does) and CONFIG.wall.camBack pulls the camera back so he stays in a
//     tall portrait frame.
//
// He takes the OUTER lane on that side: a press toward the inside ends the wall run early (the same
// landing window the countdown uses takes him back down), anything else keeps it. The landing drops
// him into that outer lane with the usual 1.5 s of grace. While he is up there a row of coins is
// laid along the wall at his height, so the wall is also the way to take the coins no lane reaches.
// game.state.wallMetres (reset every run) is what missions.js measures "Duvarda N m koş" from.

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { emit } from '../events.js';
import { game } from '../game.js';
import { laneX } from '../world.js';
import { createWallPickup, createWallPanel } from '../pickup-art.js';
import { getEffectiveSkillDuration } from '../shop.js';
import { inkColor } from './web.js';

const S = CONFIG.wall;
// Sticky footprints: every stride leaves a white web splat on the bricks that rides away with them.
const PRINTS = 14, STRIDE = 1.05, FACE = 3.62;     // ring size, metres per foot plant, |x| just off the brick face
const PRINT_SILK = inkColor(0xffffff), PRINT_TAN = inkColor(0xffd9a8);
const TOW = [-15, -3];                             // the towline: fired this far up the face, re-fired when it gets this close
const _hand = new THREE.Vector3();
const smoothstep = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

export class WallPowerup {
  constructor({ player, obstacles, chaser, scene, cameraRig }) {
    this.player = player;
    this.obstacles = obstacles;
    this.chaser = chaser;
    this.cameraRig = cameraRig;
    this.active = false;
    this.time = 0;              // seconds since the leap (drives the take-off / landing)
    this.side = 1;              // +1 the right facade, -1 the left one
    this.outerLane = CONFIG.laneCount - 1;
    this.lift = 0;              // 0..1 how far up (and out) he is right now
    this.height = 0;            // his feet above the deck
    this.surfaceY = 0;          // what obstacles.js put under him before the wall lifted him
    this._fromX = 0;            // the x he leapt from
    this._lastPickupD = -Infinity;
    this._coinAcc = 0;
    this._prints = new Float32Array(PRINTS * 3);  // y, z, age per footprint
    this._printN = 0;
    this._printAcc = 0;
    this._tow = { z: TOW[0], age: 9 };            // visual only: the web he reels himself along the facade with

    obstacles.registerPickup('wall', {
      create: () => {
        const item = createWallPickup();
        item.root.scale.setScalar(S.pickupScale);
        return item;
      },
      onCollect: () => this.start(),
    });
    obstacles.generator.addExtra((ctx) => this._place(ctx));

    const left = createWallPanel(-1), right = createWallPanel(1);
    this.panels = { [-1]: left, 1: right };
    scene.add(left.root, right.root);
    this.reset();
  }

  reset() {
    if (this.active) this._stop(true);
    game.state.wallTime = 0;
    game.state.wallMetres = 0;
    this.time = 0;
    this.lift = 0;
    this.height = 0;
    this.surfaceY = 0;
    this._coinAcc = 0;
    this._printN = 0;
    for (const p of Object.values(this.panels)) p.root.visible = false;
  }

  // Another flight already owns the height (or he is caught / zipped): the pickup still counts as a
  // power-up (obstacles.js emits it before calling this), only the wall run is skipped.
  start() {
    const p = this.player, hs = game.heroSpecials, rep = game.repulsor;
    if (p.controlsLocked || p.verticalLocked || game.halted
      || (hs && hs.active) || (rep && rep.active) || (game.web && game.web.zipping)) return;
    const dur = getEffectiveSkillDuration('wall');
    this.active = true;
    this.time = 0;
    this.lift = 0;
    this._coinAcc = 0;
    this._printN = 0;
    this._tow.age = 9;
    this._tow.z = 0;                               // fires as soon as he is up
    this.side = p.x >= 0 ? 1 : -1;
    this.outerLane = this.side > 0 ? CONFIG.laneCount - 1 : 0;
    this._fromX = p.x;
    game.state.wallTime = dur;
    p.verticalLocked = true;
    // he commits to the outer lane of that side; from now on only an inner press ends the run
    p.lane = this.outerLane;
    p._prevLane = this.outerLane;
    p._laneFromX = p.x;
    p._laneT = 1;
    this.panels[this.side].root.visible = true;
    this.cameraRig.setDolly(S.camBack, 0);
    if (this.chaser && this.chaser.isNear && typeof this.chaser._dropBack === 'function') this.chaser._dropBack();
    emit('wallOn', { duration: dur, side: this.side });
  }

  _stop(reset) {
    const onWall = this.height > 0;
    this.active = false;
    game.state.wallTime = 0;
    this.lift = 0;
    this.height = 0;
    const p = this.player;
    p.verticalLocked = false;
    // A catch froze him on the wall face: back down into the outer lane he ran in. A run reset does
    // not need it (player.reset already put him in the middle lane) and must not be overwritten.
    if (reset && onWall && game.halted) {
      const x = laneX(this.outerLane);
      p.x = x;
      p._prevX = x;
      p._laneFromX = x;
      p._laneT = 1;
      p.lane = this.outerLane;
      p._prevLane = this.outerLane;
      p.floorY = this.surfaceY;
      p.y = this.surfaceY;
      p.vy = 0;
      p.grounded = true;
    }
    for (const panel of Object.values(this.panels)) panel.root.visible = false;
    this.cameraRig.setDolly(0, 0);
    if (!reset) this.obstacles.grace(1.5); // the landing
    emit('wallOff', reset ? { reset: true } : {});
  }

  // Pattern extra: one roll per block always, then the middle of the route lane's free stretch
  // (not in a block that already has a pickup).
  _place(ctx) {
    const roll = ctx.rng();
    if (ctx.A < this._lastPickupD) this._lastPickupD = -Infinity; // generator was reset
    if (!ctx.routeFree || ctx.pickups > 0) return;
    const [d0, d1] = ctx.routeFree;
    const d = (d0 + d1) / 2;
    if (d1 - d0 < 4 || ctx.A - this._lastPickupD < S.pickupMinGap || roll >= S.pickupChance || !ctx.farFromPickup(d)) return;
    ctx.push({ type: 'pickup', kind: 'wall', lane: ctx.route, d, y: S.pickupY });
    this._lastPickupD = ctx.A;
  }

  // After obstacles.js set player.floorY, before the player moves.
  beforePlayer(dt) {
    if (!this.active || game.halted) return;
    const p = this.player, st = game.state;
    this.time += dt;
    // a press toward the inside ends the wall run: cut to the landing window, the lift below
    // takes him back down into the outer lane he left
    if (p.lane !== this.outerLane && st.wallTime > S.landingTime) st.wallTime = S.landingTime;

    this.lift = this.time < S.liftTime ? smoothstep(this.time / S.liftTime)
      : st.wallTime < S.landingTime ? smoothstep(st.wallTime / S.landingTime) : 1;
    this.height = this.lift * S.height;

    // one parameter drives both: up the wall and out to it (back down and in at the end)
    const wallX = this.side * S.x;
    const from = this.time < S.liftTime ? this._fromX : laneX(this.outerLane);
    p.x = from + (wallX - from) * this.lift;
    p.lane = this.outerLane;
    p._prevLane = this.outerLane;
    p._laneFromX = p.x;
    p._laneT = 1;
    p._prevX = p.x;

    this.surfaceY = p.floorY || 0;
    // measured from the street, so a wagon roof cannot lift him higher; at the end the lift falls
    // away and he lands on whatever surface is under him
    p.floorY = Math.max(this.surfaceY, this.height);
    if (p.grounded || p.y < p.floorY) { p.y = p.floorY; p.vy = 0; p.grounded = true; }
    const ov = p.override;
    if (this.lift > 0.5 && (!ov || ov === 'wall')) p.setOverride('wall', 0.1);

    this.obstacles.grace(0.2);      // nothing on the deck can reach him up here
    st.wallMetres += st.speed * dt * this.lift;
    this.panels[this.side].scroll(st.speed * dt);
    this._coins(dt, st.speed);
    this._stepPrints(dt, st.speed);
  }

  // Visual only: plant a print each stride while he is on the face, scroll the old ones away.
  _stepPrints(dt, v) {
    const pr = this._prints;
    for (let i = 0; i < Math.min(this._printN, PRINTS); i++) { pr[i * 3 + 1] += v * dt; pr[i * 3 + 2] += dt; }
    const tow = this._tow;
    tow.age += dt;
    tow.z += v * dt;
    if (this.lift > 0.6 && tow.z > TOW[1]) { tow.z = TOW[0]; tow.age = 0; }
    if (this.lift < 0.95) { this._printAcc = STRIDE * 0.6; return; }
    this._printAcc += v * dt;
    if (this._printAcc < STRIDE) return;
    this._printAcc -= STRIDE;
    const k = (this._printN++ % PRINTS) * 3;
    pr[k] = this.player.y + (this._printN % 2 ? 0.11 : -0.11);  // left / right sole, a hip apart on the face
    pr[k + 1] = 0.05;
    pr[k + 2] = 0;
  }

  // A six-legged splat per print, popping in over 0.08 s, its legs thinning as it rushes back.
  drawInk(ink) {
    if (!this.active) return;
    const pr = this._prints, x = this.side * FACE;
    const tow = this._tow;
    if (tow.age < 9 && this.lift > 0.3 && game.web) {
      // the towline: snaps out of his hand up the facade, taut, with a splat where it sticks
      game.web._handPosition(_hand);
      const reach = ink.calm ? 1 : Math.min(1, tow.age / 0.08), ay = this.player.y + 0.5;
      const ex = _hand.x + (x - _hand.x) * reach, ey = _hand.y + (ay - _hand.y) * reach, ez = _hand.z + (tow.z - _hand.z) * reach;
      ink.move(_hand.x, _hand.y, _hand.z, 0.07, PRINT_SILK);
      for (let i = 1; i <= 8; i++) {
        const f = i / 8, sag = Math.sin(Math.PI * f) * 0.25 * Math.max(0, 1 - tow.age / 0.2);
        ink.to(_hand.x + (ex - _hand.x) * f, _hand.y + (ey - _hand.y) * f - sag, _hand.z + (ez - _hand.z) * f, 0.07 - 0.01 * f);
      }
      if (reach >= 1) {
        const r = 0.55 * Math.min(1, 0.6 + tow.age * 4);
        for (let leg = 0; leg < 3; leg++) {
          const a = leg * Math.PI / 3 + 0.3, c = Math.cos(a) * r, s = Math.sin(a) * r;
          ink.move(x, ey - s, ez - c, 0.03, PRINT_SILK);
          ink.to(x, ey, ez, 0.07);
          ink.to(x, ey + s, ez + c, 0.03);
        }
      }
    }
    for (let i = 0; i < Math.min(this._printN, PRINTS); i++) {
      const y = pr[i * 3], z = pr[i * 3 + 1], age = pr[i * 3 + 2];
      if (z > 9) continue;
      const pop = ink.calm ? 1 : Math.min(1, age / 0.08) * (1 + 0.35 * Math.max(0, 1 - age / 0.2));
      const r = 0.2 * pop, w = 0.028 * Math.max(0.35, 1 - z / 12);
      const spin = i * 1.7;
      for (let leg = 0; leg < 3; leg++) {
        const a = spin + leg * Math.PI / 3, c = Math.cos(a) * r, s = Math.sin(a) * r;
        ink.move(x, y - s, z - c, w * 0.4, leg ? PRINT_SILK : PRINT_TAN);
        ink.to(x, y, z, w);
        ink.to(x, y + s, z + c, w * 0.4);
      }
    }
  }

  // After player.update, which damps root.rotation.z back to the lane lean: here the roll is the
  // whole point, so it is written on top of it every frame (and left alone after the wall ends).
  update(dt) {
    if (!this.active) return;
    if (game.halted) { this._stop(true); return; } // the catch froze the world
    const st = game.state;
    st.wallTime = Math.max(0, st.wallTime - dt);
    this.player.root.rotation.z = this.side * Math.PI * 0.5 * this.lift;
    if (st.wallTime <= 0) this._stop(false);
  }

  // A coin every CONFIG.coins.spacing metres, on the wall at his height. None during the leap or in
  // the last CONFIG.wall.coinStop seconds, so the row never starts or ends in a landing.
  _coins(dt, v) {
    const st = game.state;
    if (this.time < S.liftTime || st.wallTime <= S.coinStop) return;
    this._coinAcc += v * dt;
    while (this._coinAcc >= CONFIG.coins.spacing) {
      this._coinAcc -= CONFIG.coins.spacing;
      const c = this.obstacles._coinPool.pop() || {};
      c.x = this.side * S.x;
      c.y = this.height + CONFIG.coins.height;
      c.z = -S.coinAhead;
      this.obstacles.coins.push(c);
    }
  }
}
