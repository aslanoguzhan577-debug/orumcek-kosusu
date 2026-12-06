// tools/check-patterns.mjs — asserts that the pattern generator always leaves a way through.
// Run:  node tools/check-patterns.mjs [seeds=150] [metres = a 20-minute run on the speed curve]
//       [marginSeeds=40]
//
// Independent of the generator's own route bookkeeping, it rebuilds each lane as a strip of
// cells (free / jump / slide / ramp+roof / blocked) and searches for a path from the start to
// the end with a simple movement model and a reaction time r:
//   - moving forward in a lane: allowed through free, jump, slide and ramp cells, but a jump /
//     slide / ramp must be preceded by r seconds of free lane (time to react / land);
//   - changing lane at d: both lanes free on [d, d + v * (laneSwitchTime + min(r, reactionTime))];
//   - oncoming trains block their lane from (meet - extra reaction for their speed) until
//     their tail has passed the player.
// r = checkGapTime (0.6 s) up to the endless phase, then it may shrink toward minReaction (0.4 s)
// as the endless share k grows. Per minute it also reports the reaction margin: the largest r
// for which every seed's minute (restarted from the lanes reachable at its start) is passable,
// and asserts it never drops below minReaction.
// It also asserts that nothing static sits where an oncoming train will sweep through, that
// static obstacles in a lane never overlap, that coins are never inside an obstacle or a train's
// sweep, that the pooled instance meshes are never overfilled, and reports how often coins are
// in at least two lanes.

import { CONFIG } from '../src/config.js';
import { CAR_SECTIONS, carModelFor, carShape } from '../src/car-profile.js';
import { PatternGenerator, speedAt, difficultyAt, endlessK, descLanes, girderOffset, descLength, trainSpawnD, rampAt } from '../src/patterns.js';
import { districtAt, ROW_HOME } from '../src/city-logic.js';
import { dailySeed, planDailyRows } from '../src/daily-course.js';
import { floorW } from '../src/event-logic.js';
import { createTrapScan, descCells, CELL } from '../src/escape.js';

const carProfiles = new Map(Object.keys(CAR_SECTIONS).map(model => [model, carShape(model).parts]));
const P = CONFIG.patterns;
const lerp = (a, b, t) => a + (b - a) * t;

// Distance after `seconds` of running, simulated exactly like game.js (dt = 1/60).
function runDistance(seconds) {
  let v = CONFIG.startSpeed;
  let d = 0;
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    const a = v < CONFIG.cruiseSpeed ? CONFIG.acceleration : v < CONFIG.maxSpeed ? CONFIG.acceleration2 : CONFIG.acceleration3;
    v = Math.min(CONFIG.topSpeed, v + a * dt);
    d += v * dt;
  }
  return { d, v };
}

function fail(seed, msg) {
  console.error(`FAIL seed=${seed}: ${msg}`);
  process.exitCode = 1;
}

const MINUTES = 20;
const minuteD = [];
for (let m = 0; m <= MINUTES; m++) minuteD.push(runDistance(m * 60).d);

// --- the speed model the generator uses must match the game's speed over time ---
{
  for (const sec of [30, 100, 200, 400, 600, 900, 1200]) {
    const r = runDistance(sec);
    const err = Math.abs(speedAt(r.d) - r.v);
    if (err > 0.1) fail('-', `speedAt(${r.d.toFixed(0)} m) = ${speedAt(r.d).toFixed(2)}, game speed ${r.v.toFixed(2)} at ${sec} s`);
  }
  // pattern blocks must stay longer than a lane change window (train margin assumption)
  for (let d = 0; d < 200000; d += 250) {
    const v = speedAt(d), diff = difficultyAt(d); // the block length the generator uses here
    const block = v * lerp(lerp(P.blockTimeEasy, P.blockTimeHard, Math.min(diff, P.difficultyMax)), P.blockTimeEndless, endlessK(diff));
    const shift = v * (CONFIG.laneSwitchTime + P.reactionTime) + 2;
    if (block <= shift) fail('-', `at ${v} m/s a block (${block.toFixed(1)} m) is not longer than a lane change (${shift.toFixed(1)} m)`);
  }
  // difficulty never stops growing
  for (let m = 1; m <= MINUTES; m++) {
    if (difficultyAt(minuteD[m]) <= difficultyAt(minuteD[m - 1]) && minuteD[m] > P.safeStart + 100) {
      fail('-', `difficulty does not grow in minute ${m}`);
    }
  }
}

const SEEDS = Number(process.argv[2] || 150);
const LENGTH = Number(process.argv[3] || Math.ceil(minuteD[MINUTES]));
const MARGIN_SEEDS = Math.min(SEEDS, Number(process.argv[4] || 40));
const DAILY_SEEDS = [0, 1, 0xffffffff, ...['2026-11-15', '2026-11-16', '2026-11-29', '2026-11-30', '2028-02-29'].map(dailySeed)];
const seeds = Array.from({ length: SEEDS }, (_, i) => (i + 1) * 7919 + 13).concat(DAILY_SEEDS);
const STEP = 0.25;
const LANES = CONFIG.laneCount;
const MARGIN_R = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7];
const windows = minuteD.filter((d) => d < LENGTH - 1).concat([LENGTH]); // window w = [windows[w], windows[w+1]]
const W = windows.length - 1;

const FREE = 0, JUMP = 1, SLIDE = 2, RAMP = 3, BLOCK = 4;

// pooled instance limits (obstacle-art.js) and what is alive at once (spawn horizon .. release)
const CAP = { coin: 256, low: 24, high: 24, car: 24, wagon: 64, ramp: 16,
  gapHole: 3, gapEnds: 3, gapPatch: 3, gateFrame: 3, gateShutter: 3,
  girderBeam: 3, girderJib: 3, girderPad: 6, girderGo: 3 };
const WCFG = CONFIG.world;
const HORIZON = WCFG.segmentCount * WCFG.segmentLength - WCFG.backZ + WCFG.segmentLength;
const RELEASE = CONFIG.obstacles.releaseZ;

const rAt = (d) => lerp(P.checkGapTime, P.minReaction, endlessK(difficultyAt(d)));

const marginMin = new Array(W).fill(Infinity);
const perWin = { obst: new Array(W).fill(0), train: new Array(W).fill(0) }; // counts per minute
const winOf = (d) => { let w = 0; while (w < W - 1 && d >= windows[w + 1]) w++; return w; };
const capMax = {};
let cover2 = 0, coverN = 0, cover3 = 0;

function checkSeed(seed, withMargin) {
  const gen = new PatternGenerator(seed);
  if (DAILY_SEEDS.includes(seed)) gen.reset(seed, { kind: 'daily' });
  // Exercise the same routeFree contract used by every real pickup extra.
  gen.addExtra((ctx) => {
    if (ctx.routeFree) ctx.push({ type: 'pickup', lane: ctx.route, d: (ctx.routeFree[0] + ctx.routeFree[1]) / 2, y: 1 });
  });
  const descs = gen.generateUntil(LENGTH + 200);
  const cells = Math.ceil((LENGTH + 400) / STEP);
  const lanes = [];
  const floorTop = [];   // per lane: solid height from the track up (coins must be above)
  const highCell = [];   // per lane: a high bar (coins must be under it or above it)
  const sweep = [];      // per lane: an oncoming train's sweep (no coins)
  for (let l = 0; l < LANES; l++) {
    lanes.push(new Uint8Array(cells));
    floorTop.push(new Float32Array(cells));
    highCell.push(new Uint8Array(cells));
    sweep.push(new Uint8Array(cells));
  }
  const cell = (d) => Math.max(0, Math.min(cells - 1, Math.floor(d / STEP)));

  const marks = []; // the same spans again for C15, which works on CELL-sized cells
  const mark = (lane, d0, d1, kind) => {
    const i1 = cell(Math.ceil(d1 / STEP) * STEP);
    for (let i = cell(d0); i <= i1; i++) lanes[lane][i] = Math.max(lanes[lane][i], kind);
    marks.push(lane, d0, d1, kind);
  };

  const statics = [];
  const trains = [];
  const coins = [];
  const rows = [], zones = [], pickups = [];
  const counts = {};
  for (const o of descs) {
    counts[o.type] = (counts[o.type] || 0) + 1;
    if (!['coin', 'pickup', 'event'].includes(o.type) && o.d < LENGTH) perWin[o.type === 'train' ? 'train' : 'obst'][winOf(o.d)]++;
    if (o.type === 'pickup') { pickups.push(o); continue; }
    if (o.type === 'event') { zones.push(o); continue; }
    if (o.type === 'coin') coins.push(o);
    else if (o.type === 'train') trains.push(o);
    else {
      if (['gap', 'gate', 'girder'].includes(o.type)) rows.push(o);
      for (const lane of descLanes(o)) statics.push({ ...o, lane });
    }
  }

  // Static obstacles never overlap in a lane.
  statics.sort((a, b) => a.lane - b.lane || a.d - b.d);
  for (let i = 1; i < statics.length; i++) {
    const a = statics[i - 1], b = statics[i];
    if (a.lane === b.lane && b.d < a.d + a.len) {
      fail(seed, `static overlap lane ${a.lane} at ${a.d.toFixed(1)} (${a.type}) / ${b.d.toFixed(1)} (${b.type})`);
    }
  }

  // Nothing static inside an oncoming train's sweep; trains in a lane do not overlap.
  for (const t of trains) {
    for (const s of statics) {
      if (s.lane === t.lane && s.d < t.spawnD + t.len && s.d + s.len > t.d) {
        fail(seed, `static ${s.type} at ${s.d.toFixed(1)} inside train sweep lane ${t.lane} [${t.d.toFixed(1)}, ${(t.spawnD + t.len).toFixed(1)}]`);
      }
    }
    for (const u of trains) {
      if (u !== t && u.lane === t.lane && u.d > t.d && u.d < t.spawnD + t.len) {
        fail(seed, `two trains overlap in lane ${t.lane} near ${t.d.toFixed(1)}`);
      }
    }
  }

  const O = CONFIG.obstacles;
  const hd = CONFIG.playerDepth / 2;
  for (const s of statics) {
    let kind = BLOCK;
    if (s.type === 'low' || s.type === 'car' || s.type === 'gap') kind = JUMP;
    else if (s.type === 'high' || s.type === 'gate') kind = SLIDE;
    else if (s.type === 'wagons' && s.ramp) kind = RAMP;
    // At 20 FPS collision still tests the previous frame's tail position.
    const sweptTail = s.type === 'gap' ? speedAt(s.d + s.len) * CONFIG.dtCap : 0;
    mark(s.lane, s.d - hd, s.d + s.len + hd + sweptTail, kind);
    const car = s.type === 'car' && carProfiles.get(carModelFor(s.color));
    // Solid height within each cell, including the raised taxi sign or pickup bed.
    for (let i = cell(s.d); i <= cell(s.d + s.len); i++) {
      const f = Math.min(s.len, (i + 1) * STEP - s.d); // far end of the cell (highest on a ramp)
      let top = 0;
      if (s.type === 'low') top = O.low.height;
      else if (car) {
        for (const p of car) {
          if (p.x0 <= 0 && p.x1 >= 0 && p.f0 <= f && p.f1 >= i * STEP - s.d) top = Math.max(top, p.y1);
        }
      }
      else if (s.type === 'high' || s.type === 'gate') highCell[s.lane][i] = s.type === 'gate' ? 2 : 1;
      else if (s.type === 'gap') top = 0;
      else if (s.type === 'girder') top = O.girder.top;
      else top = s.ramp && f < O.rampLength ? O.wagon.height * f / O.rampLength : O.wagon.height;
      floorTop[s.lane][i] = Math.max(floorTop[s.lane][i], top);
    }
  }

  // C3: analytic window plus the actual semi-implicit Euler jump at the slowest supported FPS.
  for (const row of rows.filter((o) => o.type === 'gap')) {
    const v = speedAt(row.d - 60), minY = O.gap.pitTop - 0.1;
    const air = 2 * Math.sqrt(2 * (CONFIG.jumpHeight - minY) / CONFIG.gravity);
    if (air - (row.len + CONFIG.playerDepth) / v < 0.15) fail(seed, `C3 gap window at ${row.d}`);
    const dt = CONFIG.dtCap;
    let y = 0, vy = Math.sqrt(2 * CONFIG.gravity * CONFIG.jumpHeight), clear = 0;
    while (vy > 0 || y > 0) {
      vy -= CONFIG.gravity * dt; y += vy * dt;
      if (y >= minY) clear += dt;
    }
    if (clear - dt - (row.len + CONFIG.playerDepth) / v <= 0) fail(seed, `C3 no swept Euler jump window at ${row.d}`);
  }

  // C7: the art can swing over any lane while distant; its parked pose must agree at contact.
  for (const open of [0, 2]) {
    const G = O.girder, sign = open === 0 ? -1 : 1;
    for (let tau = -0.2; tau <= G.lockTime + 1e-9; tau += 0.01) {
      const edge = sign * girderOffset(tau, open) + G.length / 2;
      if (CONFIG.laneWidth - CONFIG.playerWidth / 2 - edge < 0.5) fail(seed, 'C7 girder open-lane clearance');
    }
    if (girderOffset(0, open) !== -sign * G.amp || Math.abs(sign * girderOffset(G.lockTime + G.period / 2, open) - G.amp) > 1e-9) fail(seed, 'C7 girder swing/lock');
    // The beam may overlap the player longitudinally only inside the locked interval.
    if (hd / speedAt(P.rows.girderAt - O.spawnDistance) > G.lockTime) fail(seed, 'C7 girder contacts before locking');
  }
  for (const t of trains) {
    const v = speedAt(t.d);
    const extra = t.speed * P.reactionTime;
    const tailPass = t.d + (t.len * v) / (v + t.speed);
    mark(t.lane, t.d - extra - hd, tailPass + hd, BLOCK);
    for (let i = cell(t.d); i <= cell(t.spawnD + t.len); i++) sweep[t.lane][i] = 1;
  }

  // Coins: never inside an obstacle (box radius ~0.3 m) or a train's sweep.
  for (const c of coins) {
    for (const l of new Set([Math.floor(c.lane), Math.ceil(c.lane)])) {
      for (let i = cell(c.d - 0.3); i <= cell(c.d + 0.3); i++) {
        const bar = highCell[l][i] === 2 ? O.gate : O.high;
        const bad = sweep[l][i] ? 'train sweep'
          : c.y - 0.3 < floorTop[l][i] - 0.02 ? 'obstacle'
          : highCell[l][i] && c.y + 0.3 > bar.bottom && c.y - 0.3 < bar.top ? 'high bar' : null;
        if (bad) {
          fail(seed, `coin lane ${c.lane} d=${c.d.toFixed(1)} y=${c.y.toFixed(2)} inside a ${bad}`);
          i = Infinity;
        }
      }
    }
  }

  // Coins in >= 2 lanes: 20 m windows after the safe start.
  {
    const nW = Math.floor(LENGTH / 20);
    const mask = new Uint8Array(nW);
    for (const c of coins) {
      const w = Math.floor(c.d / 20);
      if (w < nW) mask[w] |= (1 << Math.floor(c.lane)) | (1 << Math.ceil(c.lane));
    }
    for (let w = Math.ceil((P.safeStart + 40) / 20); w < nW; w++) {
      const n = (mask[w] & 1) + ((mask[w] >> 1) & 1) + ((mask[w] >> 2) & 1);
      coverN++;
      if (n >= 2) cover2++;
      if (n >= 3) cover3++;
    }
  }

  // Pool limits: how many of each instanced kind are alive at once (1 m resolution).
  {
    const m = Math.ceil(LENGTH + 400);
    const alive = {};
    for (const k in CAP) alive[k] = new Int32Array(m + 2);
    const add = (k, p0, p1, n = 1) => {
      const a = Math.max(0, Math.floor(p0)), b = Math.min(m, Math.ceil(p1));
      if (b < a) return;
      alive[k][a] += n;
      alive[k][b + 1] -= n;
    };
    for (const c of coins) add('coin', c.d - HORIZON, c.d + RELEASE);
    for (const s of statics) {
      if (['gap', 'gate', 'girder'].includes(s.type)) continue;
      const span = [s.d - HORIZON, s.d + s.len + RELEASE];
      if (s.type === 'wagons') {
        add('wagon', ...span, s.cars);
        if (s.ramp) add('ramp', ...span);
      } else add(s.type, ...span);
    }
    for (const row of rows) {
      const span = [row.d - HORIZON, row.d + row.len + RELEASE];
      if (row.type === 'gap') {
        // Removal can replace a hole at any time: reserve all three kinds through patch release.
        for (const kind of ['gapHole', 'gapEnds', 'gapPatch']) add(kind, ...span);
      } else if (row.type === 'gate') {
        for (const kind of ['gateFrame', 'gateShutter']) add(kind, ...span);
      } else {
        for (const kind of ['girderBeam', 'girderJib', 'girderGo']) add(kind, ...span);
        add('girderPad', ...span, 2);
      }
    }
    for (const t of trains) {
      const v = speedAt(t.d);
      add('wagon', t.d - (O.spawnDistance * v) / (v + t.speed), t.d + ((t.len + RELEASE) * v) / (v + t.speed), t.cars);
    }
    for (const k in CAP) {
      let run = 0, best = 0;
      for (let i = 0; i <= m; i++) {
        run += alive[k][i];
        if (i < LENGTH) best = Math.max(best, run);
      }
      capMax[k] = Math.max(capMax[k] || 0, best);
      if (best > CAP[k]) fail(seed, `${best} ${k} instances alive at once (pool holds ${CAP[k]})`);
    }
  }

  // Free runs: freeAhead[l][i] = free cells starting at i, freeBehind = ending at i.
  const freeAhead = [], freeBehind = [];
  for (let l = 0; l < LANES; l++) {
    const a = new Int32Array(cells + 1), b = new Int32Array(cells);
    for (let i = cells - 1; i >= 0; i--) a[i] = lanes[l][i] === FREE ? a[i + 1] + 1 : 0;
    for (let i = 0; i < cells; i++) b[i] = lanes[l][i] === FREE ? (i > 0 ? b[i - 1] : 0) + 1 : 0;
    freeAhead.push(a);
    freeBehind.push(b);
  }
  const freeRun = (lane, i0, i1) => i0 < 0 || freeAhead[lane][i0] > i1 - i0;

  // C4–C6: cells intersecting the obstacle itself are excluded from its empty approach/tail.
  const empty = (lane, a, b, rule) => {
    if (a <= b && !freeRun(lane, Math.max(0, Math.ceil(a / STEP)), Math.min(cells - 1, Math.floor(b / STEP)))) fail(seed, `${rule} lane ${lane} [${a.toFixed(1)}, ${b.toFixed(1)}]`);
  };
  for (const row of rows) {
    if (!ROW_HOME[row.type].includes(districtAt(row.d)) || !ROW_HOME[row.type].includes(districtAt(row.d + row.len))) fail(seed, `district row at ${row.d}`);
    const v = speedAt(row.d), front = cell(row.d - hd) * STEP - STEP;
    const tail = (Math.ceil((row.d + row.len + hd + (row.type === 'gap' ? speedAt(row.d + row.len) * CONFIG.dtCap : 0)) / STEP) + 1) * STEP;
    if (row.type === 'girder') {
      for (let l = 0; l < LANES; l++) empty(l, row.d - 2 * v * (CONFIG.laneSwitchTime + P.reactionTime), l === row.open ? row.d + row.len + hd : front, 'C6');
    } else for (let l = 0; l < LANES; l++) {
      empty(l, row.d - v * P.checkGapTime, front, 'C4');
      empty(l, tail, row.d + row.len + v * 0.4, 'C5');
    }
  }
  for (let n = 0; n < zones.length; n++) {
    const z = zones[n], E = CONFIG.events, v = speedAt(z.d), endD = z.d + z.len;
    const planned = Array.from({ length: 8 }, () => ({ deadly: [false, false, false] }));
    planDailyRows(seed, z, planned);
    if (z.serial !== n + 1) fail(seed, 'daily zone serial is not stable');
    for (const row of planned) for (let lane = 0; lane < 3; lane++) {
      let delta = 3;
      for (let safe = 0; safe < 3; safe++) if (!row.deadly[safe]) delta = Math.min(delta, Math.abs(lane - safe));
      if (row.warn + 1e-9 < floorW(delta, z.d) || row.warn - delta * (CONFIG.laneSwitchTime + E.switchSlack) - E.inputSlack < P.minReaction - 1e-9) fail(seed, 'daily row warning violates reaction floor');
    }
    for (let l = 0; l < LANES; l++) empty(l, z.d - v * P.checkGapTime, endD, 'C8');
    if ([...coins, ...pickups, ...statics].some((o) => o.d >= z.d - v * P.checkGapTime && o.d <= endD)) fail(seed, `C8 occupied zone at ${z.d}`);
    const T = E[z.kind].duration;
    if (z.len < v * T + 0.5 * CONFIG.acceleration * T * T + speedAt(endD) * E.endMargin) fail(seed, `C9 short zone at ${z.d}`);
    const prev = zones[n - 1];
    if ((!prev && z.d < E.firstAt) || (prev && z.d - prev.d - prev.len < E.gapMin * E.gapEndless) || z.kind !== (districtAt(z.d) === 'neon' ? 'goblin' : 'venom')) fail(seed, `C10 zone schedule at ${z.d}`);
    const districts = CONFIG.city.districts, tunnel = districts.findIndex(([id]) => id === 'tunnel');
    for (let base = Math.floor(z.d / CONFIG.city.loop) * CONFIG.city.loop; base <= endD; base += CONFIG.city.loop) {
      if (z.d < base + districts[tunnel + 1][1] && endD > base + districts[tunnel][1]) fail(seed, `tunnel zone at ${z.d}`);
    }
    if (pickups.some((o) => o.d >= z.d - v * 7 && o.d <= endD)) fail(seed, `C11 pickup before zone at ${z.d}`);
    if (rows.some((o) => o.d >= z.d && o.d <= endD + E.rowClear - 1)) fail(seed, `C12 row near zone at ${z.d}`);
  }

  const end = Math.floor(LENGTH / STEP);
  const winCell = windows.map((d) => Math.floor(d / STEP));

  // Reachability with reaction time rFn(d). base = the global reach (restart points for windows)
  // or null. Returns { reach, failAt, winOk }.
  const search = (rFn, base) => {
    const reach = [];
    for (let l = 0; l < LANES; l++) reach.push(new Uint8Array(cells));
    reach[Math.floor(LANES / 2)][0] = 1;
    const winOk = new Array(W).fill(true);
    let w = 0;
    let failAt = -1;
    for (let i = 0; i < end; i++) {
      if (base && i === winCell[w + 1]) {
        w++;
        for (let l = 0; l < LANES; l++) reach[l][i] |= base[l][i];
      }
      const d = i * STEP;
      const v = speedAt(d);
      const r = rFn(d);
      const gapCells = Math.ceil((v * r) / STEP);
      const changeCells = Math.ceil((v * (CONFIG.laneSwitchTime + Math.min(r, P.reactionTime))) / STEP);
      for (let l = 0; l < LANES; l++) {
        if (!reach[l][i]) continue;
        const next = lanes[l][i + 1];
        const here = lanes[l][i];
        if (next === FREE) reach[l][i + 1] = 1;
        else if (next !== BLOCK) {
          // entering an obstacle needs a free run-up; staying inside one is fine
          if (here === next || (here === FREE && freeBehind[l][i] >= gapCells)) reach[l][i + 1] = 1;
        }
        if (here === FREE) {
          for (const nl of [l - 1, l + 1]) {
            if (nl < 0 || nl >= LANES) continue;
            if (freeRun(l, i, i + changeCells) && freeRun(nl, i, i + changeCells)) reach[nl][i + changeCells] = 1;
          }
        }
      }
      let any = false;
      for (let l = 0; l < LANES; l++) if (reach[l][i + 1]) any = true;
      if (!any) {
        if (!base) { failAt = d + STEP; break; }
        winOk[w] = false;
      }
    }
    return { reach, failAt, winOk };
  };

  // C15 (13): a route from the start is not enough. Every state the player can reach must keep a
  // way on (src/escape.js T1/T2), proven on these independently built cells.
  const noTrap = () => {
    // all generated obstacles (to LENGTH + 200) count; a trap is reported up to LENGTH
    const n = Math.floor((LENGTH + 200) / CELL), scan = createTrapScan(n);
    scan.mark(marks, 0, CELL);
    const t = scan.scan(n, 0, CELL, speedAt, rAt, Math.floor(LANES / 2));
    return t && t.d < LENGTH && `C15 trap lane ${t.lane} at d=${t.d.toFixed(1)} (speed ${speedAt(t.d).toFixed(1)}): ${t.why}`;
  };

  const global = search(rAt, null);
  if (global.failAt >= 0) {
    fail(seed, `no route at d=${global.failAt.toFixed(1)} m (speed ${speedAt(global.failAt).toFixed(1)}, r ${rAt(global.failAt).toFixed(2)} s)`);
    return counts;
  }
  const trap = noTrap();
  if (trap) fail(seed, trap);
  if (withMargin) {
    // passing is monotone in r: a window's margin is the largest r that still passes
    const best = new Array(W).fill(0);
    for (const r of MARGIN_R) {
      const { winOk } = search(() => r, global.reach);
      for (let w = 0; w < W; w++) if (winOk[w]) best[w] = r;
    }
    for (let w = 0; w < W; w++) marginMin[w] = Math.min(marginMin[w], best[w]);
  }
  return counts;
}

const totals = {};
const t0 = Date.now();
for (let s = 0; s < seeds.length; s++) {
  const counts = checkSeed(seeds[s], s < MARGIN_SEEDS || s >= SEEDS);
  for (const k in counts) totals[k] = (totals[k] || 0) + counts[k];
}

// --- 13: the owner's trap, by name. Old generator, seed 918617 at 443.9 m (16 m/s): he slid under
// the bar in the right lane, a parked train stood behind it in his lane and an oncoming train
// ran beside him in the middle lane. The old check passed it: a route existed (the left lane).
{
  const at = 443.9, O = CONFIG.obstacles;
  const one = (o) => ({ ...o, len: descLength(o) });
  const train = one({ type: 'train', lane: 1, d: at + 1.3, cars: 3, ramp: false, speed: 7.2 });
  train.spawnD = trainSpawnD(train.d, train.speed);
  const owner = [one({ type: 'low', lane: 0, d: at - 0.3 }), train, one({ type: 'high', lane: 2, d: at }),
    one({ type: 'wagons', lane: 2, d: at + 9.2, cars: 2, ramp: false })];
  const trapIn = (descs, start) => {
    const n = Math.ceil(700 / CELL), scan = createTrapScan(n), cells = [];
    for (const o of descs) { descCells(o, speedAt, cells); scan.mark(cells, 0, CELL); }
    const t = scan.scan(n, 0, CELL, speedAt, rAt, start);
    return { t: t && { ...t }, scan };
  };
  const { t, scan } = trapIn(owner, 2);
  if (!scan.ok[0][Math.floor(400 / CELL)]) fail('owner', 'the left lane should still be a way through (what the old check saw)');
  if (!t || t.lane !== 2 || !t.why.startsWith('T1') || Math.abs(t.d - at) > 1) fail('owner', `his slide is not reported as the trap: ${JSON.stringify(t)}`);
  if (trapIn(owner.filter((o) => o !== train), 2).t) fail('owner', 'without the middle train he can leave after the bar: no trap');
  if (trapIn(owner.filter((o) => o.type !== 'high'), 2).t) fail('owner', 'without the bar the wall gives a fair sideways escape: no trap');
  // T2: a long parked train beside him in the middle, his lane ends soon after it: the way out
  // opens for a blink only (0.35 s) -> trap; with the wall 23 m later it stays open long enough.
  const side = one({ type: 'wagons', lane: 1, d: 100, cars: 20, ramp: false });
  const blink = trapIn([side, one({ type: 'wagons', lane: 2, d: 297, cars: 1, ramp: false })], 2).t;
  if (!blink || blink.lane !== 2 || !blink.why.startsWith('T2')) fail('owner', `T2 blink escape not reported: ${JSON.stringify(blink)}`);
  if (trapIn([side, one({ type: 'wagons', lane: 2, d: 320, cars: 1, ramp: false })], 2).t) fail('owner', 'T2: an escape open for over 1.5 s is fair');
  // The generator refuses whichever piece closes the trap, in any order of placement.
  for (const last of owner) {
    const gen = new PatternGenerator(1);
    gen._obs = owner.filter((o) => o !== last);
    const others = trapIn(gen._obs, -1).t;
    if (!others && gen._admit(last)) fail('owner', `the generator admits the ${last.type} that closes the trap`);
  }
}

// --- 13: the distance ramp (separate from speed): 0 up to 500 m, full from 3 km on ---
{
  const want = [[0, 0], [500, 0], [1500, 0.4], [3000, 1], [6000, 1]];
  for (const [d, c] of want) if (Math.abs(rampAt(d) - c) > 1e-9) fail('ramp', `rampAt(${d}) = ${rampAt(d)}, want ${c}`);
  const R = P.ramp, saved = [R.from, R.full];
  const stats = (seed, len) => {
    const g = new PatternGenerator(seed), out = [], s = { trains: 0, moves: 0, obst: 0 };
    while (g.cursor < len) {
      const r = g.route, a = g.cursor;
      g._block(out);
      if (a >= 3000 && g.route !== r) s.moves++;
    }
    for (const o of out) if (o.d >= 3000 && o.d < len && !['coin', 'pickup', 'event'].includes(o.type)) { s.obst++; if (o.type === 'train') s.trains++; }
    return { s, out };
  };
  const on = { trains: 0, moves: 0, obst: 0 }, off = { trains: 0, moves: 0, obst: 0 };
  for (let seed = 1; seed <= 20; seed++) {
    const a = stats(seed, 6000);
    R.from = 1e9; R.full = 2e9;
    const b = stats(seed, 6000);
    R.from = saved[0]; R.full = saved[1];
    const early = (o) => JSON.stringify(o.out.filter((x) => x.d < 480));
    if (early(a) !== early(b)) fail('ramp', `seed ${seed}: the track before 500 m changes with the ramp`);
    for (const k in on) { on[k] += a.s[k]; off[k] += b.s[k]; }
  }
  console.log(`ramp at 3-6 km, 20 seeds, on / off: trains ${on.trains} / ${off.trains}, route lane changes ${on.moves} / ${off.moves}, obstacles ${on.obst} / ${off.obst}`);
  if (!(on.trains > off.trains * 1.1 && on.moves > off.moves * 1.4 && on.obst > off.obst)) fail('ramp', 'the ramp does not make 3-6 km harder');
}

// --- report: the curve by minute ---
console.log('min   km    speed  diff   k     margin(s)  obstacles/km  trains/km');
for (let w = 0; w < W; w++) {
  const d = windows[w + 1];
  const top = MARGIN_R[MARGIN_R.length - 1];
  const m = marginMin[w] >= top ? `>=${top}` : marginMin[w].toFixed(2);
  console.log(`${String(w + 1).padStart(3)}  ${(d / 1000).toFixed(1).padStart(5)}  ${speedAt(d).toFixed(1).padStart(5)}  ` +
    `${difficultyAt(d).toFixed(2)}  ${endlessK(difficultyAt(d)).toFixed(2)}  ${m.padStart(6)}     ` +
    `${(perWin.obst[w] / seeds.length / ((d - windows[w]) / 1000)).toFixed(1).padStart(5)}         ${(perWin.train[w] / seeds.length / ((d - windows[w]) / 1000)).toFixed(1).padStart(4)}`);
  if (marginMin[w] < P.minReaction - 1e-9) fail('-', `minute ${w + 1}: reaction margin ${marginMin[w].toFixed(2)} s < ${P.minReaction} s`);
}
const perKm = {};
for (const k in totals) perKm[k] = (totals[k] / seeds.length / (LENGTH / 1000)).toFixed(1);
console.log(`checked ${SEEDS} deterministic + ${DAILY_SEEDS.length} explicit daily seeds x ${LENGTH} m (${((Date.now() - t0) / 1000).toFixed(1)} s); per km:`, perKm);
console.log(`row obstacles/km: ${((totals.gap + totals.gate + totals.girder) / seeds.length / (LENGTH / 1000)).toFixed(1)}; event zones/km: ${perKm.event}`);
console.log(`coins in >= 2 lanes in ${(100 * cover2 / coverN).toFixed(0)}% of 20 m stretches (3 lanes: ${(100 * cover3 / coverN).toFixed(0)}%)`);
console.log('most alive at once:', capMax, 'pool:', CAP);
for (const t of ['low', 'high', 'car', 'wagons', 'train', 'coin', 'gap', 'gate', 'girder', 'event']) {
  if (!totals[t]) fail('-', `type ${t} never generated`);
}
if (!process.exitCode) console.log('OK: every seed has a passable route and no trap from any reachable state (owner case refused); reaction margin >= ' + P.minReaction + ' s everywhere.');
