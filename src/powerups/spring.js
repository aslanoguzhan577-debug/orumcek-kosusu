// powerups/spring.js — Örümcek Yayı: web-spring shoes (PLAN.md 10). Pickup: kind 'spring',
// placed by a pattern-generator extra in the middle of the route lane's free stretch, as often
// as the magnet. Collecting sets game.state.springTime to the duration shop.js gives the level and
// emits 'springOn'; it counts down only while the run moves, at 0 -> 'springOff'. Restart / menu
// clear it ('springOff' {reset}).
//
// The higher jump is not done here: game.js exports jumpScale(), which reads this timer, and
// player.js uses it as the default height of jump() (sense.js' dodges through the same scale).
// Everything that shows it — glowing soles, the web ring on take-off — is fx.js' job, driven by
// these events like the magnet's and the sense's effects.

import { CONFIG } from '../config.js';
import { emit } from '../events.js';
import { game } from '../game.js';
import { createSpringPickup } from '../pickup-art.js';
import { getEffectiveSkillDuration } from '../shop.js';
import { inkColor } from './web.js';

const S = CONFIG.spring;
const COIL = inkColor(0xffffff), COIL_GOLD = inkColor(0xffd23a);
const HOLD = 0.2, RECOIL = 0.45, PAD = 0.2;   // s the coil stays on his soles / springs back / the landing squash

export class SpringPowerup {
  constructor({ obstacles }) {
    this.obstacles = obstacles;
    this.active = false;
    this._lastPickupD = -Infinity;
    // visual only: the web spring of the last take-off and the squash of the last landing
    this.coil = { t: 9, x: 0, y: 0, z: 0, top: 0, topZ: 0, topX: 0 };
    this.pad = { t: 9, x: 0, y: 0, z: 0 };
    this._wasGrounded = true;

    obstacles.registerPickup('spring', {
      create: () => {
        const item = createSpringPickup();
        item.root.scale.setScalar(S.pickupScale);
        return item;
      },
      onCollect: () => this.start(),
    });
    obstacles.generator.addExtra((ctx) => this._place(ctx));
    this.reset();
  }

  reset() {
    game.state.springTime = 0;
    this.coil.t = this.pad.t = 9;
    if (this.active) {
      this.active = false;
      emit('springOff', { reset: true });
    }
  }

  start() {
    game.state.springTime = getEffectiveSkillDuration('spring');
    if (this.active) return;
    this.active = true;
    emit('springOn');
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
    ctx.push({ type: 'pickup', kind: 'spring', lane: ctx.route, d, y: S.pickupY });
    this._lastPickupD = ctx.A;
  }

  update(dt) {
    if (game.halted || !this.active) { this.coil.t = this.pad.t = 9; return; }
    this._springFx(dt);
    const st = game.state;
    st.springTime = Math.max(0, st.springTime - dt);
    if (st.springTime > 0) return;
    this.active = false;
    emit('springOff');
  }

  // Take-off: a web spring grows from the deck to his soles, lets go at HOLD and boings back down,
  // riding away with the street. Landing: a squashed coil under his feet.
  _springFx(dt) {
    const p = game.player, v = game.state.speed, c = this.coil, d = this.pad;
    if (!p) return;
    if (this._wasGrounded && !p.grounded && p.vy > 0) Object.assign(c, { t: 0, x: p.x, y: p.floorY || 0, z: 0.05 });
    if (!this._wasGrounded && p.grounded) Object.assign(d, { t: 0, x: p.x, y: p.y, z: 0.05 });
    this._wasGrounded = p.grounded;
    c.t += dt; d.t += dt;
    d.z += v * dt;
    // planted under him while it launches him (reads as a pogo, not a trailing rope), then left behind
    if (c.t < HOLD) { c.top = Math.max(0.2, p.y - c.y); c.topX = p.x; c.topZ = c.z; }
    else { c.z += v * dt; c.topZ += v * dt; }
  }

  drawInk(ink) {
    const c = this.coil, d = this.pad;
    if (c.t < HOLD + RECOIL) {
      const r = c.t < HOLD ? 1 : Math.max(0, 1 - (c.t - HOLD) / RECOIL);
      const k = (c.t - HOLD) / RECOIL;
      // damped boing: the free top drops to the deck, overshoots and settles
      const h = c.t < HOLD ? c.top : c.top * Math.exp(-5 * k) * Math.abs(Math.cos(k * (ink.calm ? 4 : 11)));
      helix(ink, c.x, c.y, c.z, c.topX, c.y + Math.max(0.06, h), c.topZ, 0.26, 6, 0.045 * (0.4 + 0.6 * r));
    }
    if (d.t < PAD) {
      const q = Math.sin(Math.PI * d.t / PAD);
      helix(ink, d.x, d.y, d.z, d.x, d.y + 0.05 + 0.2 * (1 - q), d.z, 0.24 + 0.12 * q, 3, 0.03);
    }
  }
}

// A coil from (x0,y0,z0) to (x1,y1,z1): the front of each turn drawn heavier than the back, so it
// reads as a spring in depth; one gold thread wound through it.
function helix(ink, x0, y0, z0, x1, y1, z1, r, turns, w) {
  const n = turns * 10;
  ink.move(x0 + r, y0, z0, w, COIL);
  for (let i = 1; i <= n; i++) {
    const f = i / n, a = f * turns * Math.PI * 2;
    ink.to(x0 + (x1 - x0) * f + Math.cos(a) * r, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f + Math.sin(a) * r, w * (0.75 + 0.45 * Math.sin(a)));
  }
  ink.move(x0, y0, z0, w * 0.5, COIL_GOLD);
  ink.to(x1, y1, z1, w * 0.5);
}
