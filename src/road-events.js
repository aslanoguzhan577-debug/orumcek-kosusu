import { CONFIG } from './config.js';
import { Vector3 } from 'three';
import { game } from './game.js';
import { events, emit } from './events.js';
import { createRng } from './patterns.js';
import { nextRow, nearestSafe, warnAt, restAt, floorW, rewardFor } from './event-logic.js';
import { laneX } from './world.js';
import { planDailyRows } from './daily-course.js';

const E = CONFIG.events, V = E.venom, G = E.goblin;

export class RoadEvents {
  constructor({ player, obstacles, chaser, cameraRig, art = {} }) {
    this.player = player;
    this.obstacles = obstacles;
    this.chaser = chaser;
    this.cameraRig = cameraRig;
    this.art = art;
    this.whips = Array.from({ length: 4 }, () => ({ lane: 1, at: -Infinity, impact: -Infinity }));
    this.rows = Array.from({ length: 8 }, () => ({ D: 0, deadly: [false, false, false], warn: 0, hit: false, done: true }));
    this.dailyRows = Array.from({ length: 8 }, () => ({ deadly: [false, false, false], delta: 0, warn: 0, left: 0, phase: 'warn', hit: false }));
    this.bombs = Array.from({ length: 8 }, () => ({ lane: 0, D: 0, fly: 0, from: new Vector3(), live: false }));
    this.safePrev = [true, true, true];
    this.hand = new Vector3();
    this.exitFrom = new Vector3();
    this.reset();
    const onEventZone = obstacles.hooks.onEventZone;
    obstacles.hooks.onEventZone = (zone) => { onEventZone(zone); this.zone = zone; };
    events.addEventListener('gameover', () => {
      if (this.active) this._end(true);
      this.reset();
    });
  }

  reset() {
    this._releaseDolly();
    if (this.chaser.hunting) this.chaser.endHunt(false);
    this._hide();
    this.active = null;
    this.zone = null;
    this.strike = null;
    this.daily = false;
    this.dailyIndex = 0;
    this.t = this.cooldown = this.hits = this.dodged = 0;
    this.outroAt = null;
    for (const whip of this.whips) whip.at = whip.impact = -Infinity;
    for (const row of this.rows) row.done = true;
    for (const bomb of this.bombs) bomb.live = false;
    game.state.eventKind = null;
    game.state.eventTime = 0;
    game.state.eventBonusTime = 0;
    game.mult.event = 0;
    this.rng = createRng((this.obstacles.seed ^ 0x9e3779b9) >>> 0);
  }

  _calm() {
    return game.speedOverride == null && !game.swing?.active && !game.wall?.active
      && !game.web?.zipping && !game.heroSpecials?.active && game.state.tracerTime <= 0
      && !this.player.controlsLocked;
  }

  start(kind) {
    if ((kind !== 'venom' && kind !== 'goblin') || this.active || game.state.mode !== 'running' || game.state.intro
      || game.halted || game.world.distance < E.firstAt || !this._calm() || this.chaser.mode !== 'away') return false;
    this._begin({ kind, d: game.world.distance, len: 1e9 });
    return true;
  }

  _begin(zone) {
    this.daily = game.state.course?.kind === 'daily';
    this.dailyIndex = 0;
    if (this.daily) {
      this.rng = planDailyRows(this.obstacles.seed, zone, this.dailyRows);
    }
    this.active = zone;
    this.t = this.cooldown = this.hits = this.dodged = 0;
    this.strike = null;
    this.outroAt = null;
    game.state.eventKind = zone.kind;
    game.state.eventTime = E[zone.kind].duration;
    if (zone.kind === 'venom') {
      for (const whip of this.whips) whip.at = whip.impact = -Infinity;
      this.chaser.hunt();
      this.chaser.pose = 'roar';
      this.cameraRig?.setDolly(V.dolly, 0, V.cameraRaise, 0.35);
      this.dollyOwned = !!this.cameraRig;
      this.art.warnings?.flicker();
    } else {
      this.safePrev.fill(true); this.lastD = -Infinity; this.nextToss = G.intro;
      this.aimX = 0;
      this.art.goblin?.setState('fly');
      this._moveGoblin(0);
    }
    emit('eventStart', { kind: zone.kind, duration: E[zone.kind].duration });
  }

  update(dt) {
    if (game.state.mode !== 'running' || game.state.intro) return;
    if (game.halted) {
      if (this.active) this._end(true);
      return;
    }
    const st = game.state;
    if (st.eventBonusTime > 0) {
      st.eventBonusTime = Math.max(0, st.eventBonusTime - dt);
      if (st.eventBonusTime === 0) { game.mult.event = 0; emit('eventBonusOff'); }
    }
    if (this.zone && game.world.distance >= this.zone.d) {
      const zone = this.zone;
      this.zone = null;
      if (!this.active && this.chaser.mode === 'away' && this._calm()
        && game.world.distance < zone.d + zone.len - st.speed * E.endMargin) this._begin(zone);
    }
    if (!this.active) return;
    if (!this._calm()) { this._end(true); return; }
    this.t += dt;
    st.eventTime = Math.max(0, E[this.active.kind].duration - this.t);
    const z = this.active;
    if (game.world.distance > z.d + z.len - st.speed * E.endMargin) {
      this._finish();
      return;
    }
    if (z.kind === 'venom') this._venom(dt);
    else this._goblin(dt);
  }

  _venom(dt) {
    const d = game.world.distance;
    this.art.warnings?.update(dt);
    if (this.t >= 0.25 && this.t - dt < 0.25) for (let lane = 0; lane < 3; lane++) this.art.warnings?.hide(lane);
    if (this.t >= 0.9 && this.outroAt == null) this.chaser.pose = 'reach';
    if (this.cooldown > 0) this.cooldown -= dt;
    if (!this.strike && this.t >= V.intro && this.cooldown <= 0 && this.t < V.duration - V.outro
      && (!this.daily || this.dailyIndex < this.dailyRows.length)) {
      const lane = this.daily ? 0 : this.player.lane;
      const row = this.daily ? this.dailyRows[this.dailyIndex] : nextRow(this.rng, [lane === 0, lane === 1, lane === 2], lane, d);
      if (this.daily) row.warn = Math.max(row.warn, warnAt(d), floorW(row.delta, d));
      // A double may require a longer warning than the base tempo; fit that actual warning.
      if (V.duration - V.outro - this.t >= row.warn + V.slamTime) {
        if (this.daily) {
          this.dailyIndex++;
          row.left = row.warn; row.phase = 'warn'; row.hit = false;
          this.strike = row;
        } else this.strike = { ...row, left: row.warn, phase: 'warn', hit: false };
        for (let lane = 0; lane < 3; lane++) if (row.deadly[lane]) {
          const first = lane === 0 ? 0 : lane === 2 ? 2 : this.whips[0].impact < this.whips[2].impact ? 0 : 2;
          const i = this.whips[first].impact <= this.whips[first + 1].impact ? first : first + 1;
          this.whips[i].lane = lane; this.whips[i].at = this.t; this.whips[i].impact = this.t + row.warn - dt;
        }
        emit('strikeWarn', { lanes: this._lanes(row.deadly), warn: row.warn });
      }
    }
    const s = this.strike;
    if (s) {
      if (s.phase === 'warn') {
        s.left -= dt;
        for (let lane = 0; lane < 3; lane++) if (s.deadly[lane]) this.art.warnings?.show(lane, Math.min(1, 1 - s.left / s.warn), this.t);
        this._sense(s.deadly, s.left);
        if (s.left <= 0) {
          s.phase = 'slam';
          s.left = V.slamTime;
          for (let lane = 0; lane < 3; lane++) if (s.deadly[lane]) this.art.warnings?.flash(lane);
          emit('strikeSlam', { lanes: this._lanes(s.deadly) });
        }
      } else {
        if (!s.hit) {
          for (let lane = 0; lane < 3; lane++) {
            if (!s.deadly[lane]) continue;
            if (Math.abs(this.player.x - laneX(lane)) < E.laneHalf && this.player.y < E.hitHeight && !this.obstacles.graced) {
              if (this.obstacles.eventHit(laneX(lane), 'venom')) {
                s.hit = true;
                this.hits++;
                emit('strikeHit', { position: this._position(0.8) });
              }
              break;
            }
          }
        }
        if (game.halted) { this._end(true); return; }
        s.left -= dt;
        if (s.left <= 0) {
          if (!s.hit) {
            this.dodged++;
            emit('eventDodge', { kind: this.active.kind, position: this._position() });
          }
          this.strike = null;
          this.cooldown = restAt(d);
        }
      }
    }
    if (!this.strike && this.t >= V.duration - V.outro && this.outroAt == null) this.outroAt = this.t;
    if (this.outroAt != null) this.chaser.pose = this.hits ? 'roar' : this.t - this.outroAt < 0.6 ? 'catch' : 'run';
    this._drawVenom();
    if (this.t >= V.duration && !this.strike) this._finish();
  }

  _drawVenom() {
    for (let i = 0; i < (this.art.tendrils?.length || 0); i++) {
      const w = this.whips[i], age = this.t - w.at, since = this.t - w.impact;
      let from = 'idle', to = 'idle', u = 1;
      if (since >= V.holdTime && since < V.holdTime + V.retractTime) {
        from = 'slam'; u = (since - V.holdTime) / V.retractTime;
      } else if (since >= -V.slamTime && since < V.holdTime) {
        from = 'rear'; to = 'slam'; u = (since + V.slamTime) / V.slamTime;
      } else if (age >= 0 && since < -V.slamTime) { to = 'rear'; u = age / 0.25; }
      const grow = Math.max(0, Math.min(1, (this.t - 0.9 - i * 0.08) / 0.25, (V.duration - this.t) / 0.3));
      this.art.tendrils[i].pose(from, to, w.lane, u, this.t, this.chaser.x, this.chaser.y + 1.5, this.chaser.gap - 0.2, grow);
    }
  }

  _releaseDolly() {
    if (!game.state.runClosing && this.cameraRig?.owner !== 'close' && this.dollyOwned && !game.wall?.active && !(game.heroSpecials?.active && game.heroSpecials.mode === 'raimi')
      && (this.cameraRig._dollyTo == null || this.cameraRig._dollyTo === V.dolly)) this.cameraRig.setDolly(0, 0, 0, 0.5);
    this.dollyOwned = false;
  }

  _goblin(dt) {
    const d = game.world.distance, speed = game.state.speed;
    this._moveGoblin(dt);
    this.art.goblin?.update(dt);
    for (const bomb of this.bombs) if (bomb.live) {
      const z = d - bomb.D;
      if (z >= -G.blastAhead) {
        bomb.live = false;
        emit('bombBlast', { position: { x: laneX(bomb.lane), y: 0.3, z }, lane: bomb.lane });
      } else if (bomb.fly < G.fly) {
        bomb.fly = Math.min(G.fly, bomb.fly + dt);
        if (bomb.fly === G.fly) emit('bombLand', { position: { x: laneX(bomb.lane), y: 0.3, z } });
      }
    }
    let nearest = null, pending = 0;
    for (const row of this.rows) if (!row.done) {
      const z = d - row.D;
      if (z > G.blastBehind) {
        row.done = true;
        if (!row.hit) { this.dodged++; emit('eventDodge', { kind: 'goblin', position: this._position() }); }
        continue;
      }
      pending++;
      if (!nearest || row.D < nearest.D) nearest = row;
      if (!row.hit && z >= -G.blastAhead && this.player.y < E.hitHeight && !this.obstacles.graced) {
        for (let lane = 0; lane < 3; lane++) if (row.deadly[lane] && Math.abs(this.player.x - laneX(lane)) < E.laneHalf) {
          if (this.obstacles.eventHit(laneX(lane), 'goblin')) { row.hit = true; this.hits++; this.art.goblin?.setState('laugh'); }
          break;
        }
      }
      if (game.halted) { this._end(true); return; }
    }
    if (nearest) this._sense(nearest.deadly, (nearest.D - d) / speed);
    if (this.t >= this.nextToss && this.nextToss <= G.duration - G.outro - G.lead
      && (!this.daily || this.dailyIndex < this.dailyRows.length)) {
      const aim = this.daily ? 0 : this.safePrev[this.player.lane] ? this.player.lane : nearestSafe(this.safePrev.map((safe) => !safe), this.player.lane);
      const next = this.daily ? this.dailyRows[this.dailyIndex] : nextRow(this.rng, this.safePrev, aim, d);
      if (this.daily) next.warn = Math.max(next.warn, warnAt(d), floorW(next.delta, d));
      const D = Math.max(d + speed * G.lead, this.lastD + speed * next.warn);
      let rowSlot = null, freeBombs = 0, needed = 0;
      for (const row of this.rows) if (row.done) { rowSlot = row; break; }
      for (const bomb of this.bombs) if (!bomb.live) freeBombs++;
      for (let lane = 0; lane < 3; lane++) if (next.deadly[lane]) needed++;
      // Resolve the whole blast window before the early boundary, including this frame's travel.
      if (D + G.blastBehind + speed * dt > this.active.d + this.active.len - speed * E.endMargin) this.nextToss = Infinity;
      else if (rowSlot && freeBombs >= needed) {
        if (this.daily) this.dailyIndex++;
        rowSlot.D = D; rowSlot.warn = next.warn; rowSlot.hit = rowSlot.done = false;
        let sumX = 0;
        for (let lane = 0; lane < 3; lane++) { rowSlot.deadly[lane] = next.deadly[lane]; if (next.deadly[lane]) sumX += laneX(lane); }
        this.aimX = sumX / needed;
        this.hand.set(this.aimX, G.stationY, G.stationZ);
        this.art.goblin?.hand.getWorldPosition(this.hand);
        for (let lane = 0; lane < 3; lane++) if (next.deadly[lane]) {
          const bomb = this.bombs.find((b) => !b.live);
          bomb.lane = lane; bomb.D = D; bomb.fly = 0; bomb.from.copy(this.hand); bomb.live = true;
        }
        this.art.goblin?.setState('throw');
        emit('goblinToss', { lanes: this._lanes(next.deadly), position: { x: this.hand.x, y: this.hand.y, z: this.hand.z } });
        for (let lane = 0; lane < 3; lane++) this.safePrev[lane] = !next.deadly[lane];
        this.lastD = D; this.nextToss += warnAt(d);
        pending++;
      }
    }
    if (!pending && this.t >= G.duration - G.outro && this.outroAt == null) {
      this.outroAt = this.t; this.art.goblin?.setState(this.hits ? 'laugh' : 'hit');
      if (this.art.goblin) this.exitFrom.copy(this.art.goblin.root.position);
    }
    this._drawGoblin();
    if (!pending && this.t >= G.duration) this._finish();
  }

  _moveGoblin(dt) {
    const root = this.art.goblin?.root;
    if (!root) return;
    root.visible = true;
    const p = root.position, t = this.t;
    if (this.outroAt != null) {
      const u = Math.min(1, (t - this.outroAt) / (this.hits ? 1.4 : 1.2)), a = u * u;
      p.set(this.exitFrom.x + ((this.hits ? -7 : 8) - this.exitFrom.x) * a,
        this.exitFrom.y + ((this.hits ? 14 : 12) - this.exitFrom.y) * a,
        this.exitFrom.z + ((this.hits ? -45 : -40) - this.exitFrom.z) * a);
      if (this.hits) root.rotation.y = Math.PI;
      else root.rotation.z += 14 * dt;
    } else if (t < G.intro) {
      const f = Math.min(1, t / 1.6), u = f * f * (3 - 2 * f), a = 1 - u;
      p.set(a ** 3 * 5 + 3 * a * a * u * 2 + 3 * a * u * u * -2.5,
        a ** 3 * 9 + 3 * a * a * u * 2.6 + 3 * a * u * u * 5.5 + u ** 3 * 3.5,
        a ** 3 * 8 + 3 * a * a * u * -2 + 3 * a * u * u * -16 + u ** 3 * -13);
      const fTurn = Math.max(0, Math.min(1, (t - 1.2) / 0.4)), turn = fTurn * fTurn * (3 - 2 * fTurn);
      root.rotation.set(0, Math.PI * turn, 2 * Math.PI * turn);
    } else {
      const x = p.x;
      p.x += (this.aimX - p.x) * (1 - Math.exp(-5 * dt));
      p.y = 3.5 + 0.35 * Math.sin(2.1 * t); p.z = -13 + 1.2 * Math.sin(0.9 * t);
      root.rotation.set(0, Math.PI, Math.max(-0.5, Math.min(0.5, (dt ? (p.x - x) / dt : 0) * 0.12)));
    }
    if (this.art.shadow) {
      this.art.shadow.visible = true;
      this.art.shadow.position.set(p.x, 0.08, p.z);
    }
  }

  _drawGoblin() {
    let i = 0;
    for (const bomb of this.bombs) if (bomb.live) {
      const x = laneX(bomb.lane), z = game.world.distance - bomb.D;
      const u = Math.min(1, bomb.fly / G.fly);
      const close = Math.max(0, Math.min(1, 1 + z / (game.state.speed * G.lead)));
      if (u < 1) this.art.bombs?.set(i, bomb.from.x + (x - bomb.from.x) * u,
        bomb.from.y + (0.3 - bomb.from.y) * u + 2.2 * 4 * u * (1 - u),
        bomb.from.z + (z - bomb.from.z) * u, bomb.fly * 9, 1);
      else this.art.bombs?.set(i, x, 0.3, z, 0, 1 + 0.08 * Math.sin(this.t * (10 + 20 * close)));
      this.art.markers?.set(i, x, z, this.t);
      this.art.columns?.set(i, x, z, this.t);
      i++;
    }
    this.art.bombs?.count(i); this.art.markers?.count(i); this.art.columns?.count(i);
  }

  _sense(deadly, left) {
    const p = this.player;
    if (game.state.senseTime <= 0 || left > E.senseActTime || !deadly[p.lane]) return;
    const dir = Math.sign(nearestSafe(deadly, p.lane) - p.lane);
    if (dir && p.changeLane(dir)) {
      game.sense.dodges++;
      emit('senseDodge', { action: dir < 0 ? 'left' : 'right', position: this._position() });
    }
  }

  _lanes(deadly) { return [0, 1, 2].filter((lane) => deadly[lane]); }
  _position(y = 0) { return { x: this.player.x, y: this.player.y + y, z: 0 }; }

  _finish() {
    const kind = this.active.kind, r = rewardFor(kind, this.dodged, this.hits);
    game.state.coins += r.coins;
    game.mult.event = r.mult;
    game.state.eventBonusTime = E.bonusTime;
    emit('eventReward', { kind, ...r, position: this._position(1.6) });
    this._end(false);
  }

  _end(aborted) {
    const kind = this.active.kind;
    this._hide();
    this._releaseDolly();
    if (kind === 'venom') this.chaser.endHunt(this.hits > 0);
    for (const row of this.rows) row.done = true;
    for (const bomb of this.bombs) bomb.live = false;
    this.active = null;
    this.strike = null;
    game.state.eventKind = null;
    game.state.eventTime = 0;
    emit('eventEnd', { kind, clean: !aborted && this.hits === 0, hits: this.hits, dodged: this.dodged, aborted });
  }

  _hide() {
    for (let lane = 0; lane < 3; lane++) this.art.warnings?.hide(lane);
    for (const tendril of this.art.tendrils || []) tendril.mesh.visible = false;
    for (const kind of ['bombs', 'markers', 'columns']) this.art[kind]?.count(0);
    if (this.art.goblin) this.art.goblin.root.visible = false;
    if (this.art.shadow) this.art.shadow.visible = false;
  }
}
