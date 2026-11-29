// near-miss.js (14) — "KIL PAYI!": a dodge begun at the last moment earns a short style combo.
// A game system after obstacles (it reads their positions and hit flags; it never moves or
// blocks anything, so the course cannot get harder).
//   contact: the obstacle's near face reaches the player's front (obstacle z crosses -depth/2)
//   last moment: at contact the dodge began within CONFIG.nearMiss.window seconds:
//     lane  - the obstacle stands in the lane the player just left
//     jump  - low barrier / rail gap in the player's lane, jumped within the window
//     slide - overhead sign / signal gate in the player's lane, slid within the window
//   paid only when the obstacle has fully passed without a hit (stumbles and crashes set o.hit).
// Spider-sense dodges are the power-up's, not the player's: they never count.
// Emits nearMiss { type, combo, side, x } (fx.js word, audio.js sting).

import { CONFIG } from './config.js';
import { events, emit } from './events.js';
import { game } from './game.js';

const N = CONFIG.nearMiss;
const JUMP = { low: 1, gap: 1 }, SLIDE = { high: 1, gate: 1 };

export class NearMiss {
  constructor({ player, obstacles }) {
    this.player = player;
    this.obstacles = obstacles;
    this.reset();
    events.addEventListener('lane', (e) => { this.laneT = game.state.time; this.leftLane = e.detail.lane - e.detail.dir; });
    events.addEventListener('jump', () => { this.jumpT = game.state.time; });
    events.addEventListener('slide', () => { this.slideT = game.state.time; });
  }

  reset() {
    this.combo = 0; this.styleT = 0; this.count = 0; this.best = 0;
    this.laneT = this.jumpT = this.slideT = -1e9; this.leftLane = -1;
    game.mult.style = 0;
  }

  // Did the dodge that is saving the player from o begin at the last moment?
  qualifies(o) {
    const t = game.state.time, p = this.player;
    if (game.state.senseTime > 0) return false;
    if (o.lane !== p.lane) return o.lane === this.leftLane && t - this.laneT <= N.window;
    if (JUMP[o.type]) return t - this.jumpT <= N.window;
    if (SLIDE[o.type]) return t - this.slideT <= N.window;
    return false;
  }

  update(dt) {
    if (game.halted) return;
    if (this.styleT > 0 && (this.styleT -= dt) <= 0) { this.combo = 0; game.mult.style = 0; }
    const hz = CONFIG.playerDepth / 2;
    for (const o of this.obstacles.active) {
      if (o.type === 'event' || o.z > 1e5) continue;
      const before = o.z - o.dz;
      if (before < -hz && o.z >= -hz) o.nm = this.qualifies(o) ? 1 : 0; // contact frame
      else if (o.nm === 1 && before - o.length <= hz && o.z - o.length > hz) { // fully passed
        o.nm = 0;
        if (!o.hit) this._fire(o);
      }
    }
  }

  _fire(o) {
    this.combo = this.styleT > 0 ? Math.min(N.maxCombo, this.combo + 1) : 1;
    this.styleT = N.styleTime;
    this.count++;
    this.best = Math.max(this.best, this.combo);
    game.mult.style = N.stylePerCombo * this.combo;
    emit('nearMiss', { type: o.type, combo: this.combo, side: Math.sign(o.x - this.player.x), x: o.x });
  }
}
