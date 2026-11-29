// tools/test-ghost-nearmiss.mjs — stage 14: ghost link codec (round trip, frame-rate independence,
// hostile/garbled/stale links, storage defaults) and the near-miss window/combo.
// Run alone (node tools/test-ghost-nearmiss.mjs) or through tools/test-skills.mjs.
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createRecorder, encodeGhost, decodeGhost, createSampler, linkCode, ghostLink, validateGhosts, saveOwnGhost, saveFriendGhost, loadGhosts, cleanGhostName, LINK_TARGET, POSE } from '../src/ghost.js';
import { game } from '../src/game.js';
import { events, emit } from '../src/events.js';
import { NearMiss } from '../src/near-miss.js';

let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const DAY = '2026-11-29';

// ---------- a synthetic daily run: lanes (smoothstep), jumps (gravity), slides, run speed ----------
function play(seconds, fps, seed = 7) {
  const r = createRecorder();
  let rnd = seed; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  let t = 0, d = 0, v = CONFIG.startSpeed, lane = 1, from = 0, lt = 1, x = 0, y = 0, vy = 0, slide = 0, nextAct = 0.5;
  const truth = [];
  const dt = 1 / fps;
  while (t < seconds) {
    t += dt; v = Math.min(CONFIG.cruiseSpeed, v + CONFIG.acceleration * dt); d += v * dt;
    if (t >= nextAct) { // the same moves at the same times whatever the frame rate
      nextAct += 0.6 + rand() * 0.6;
      const k = rand();
      if (k < 0.5) { const nl = Math.max(0, Math.min(2, lane + (rand() < 0.5 ? -1 : 1))); if (nl !== lane) { from = x; lane = nl; lt = 0; } }
      else if (k < 0.8 && y === 0) vy = Math.sqrt(2 * CONFIG.gravity * CONFIG.jumpHeight);
      else if (y === 0) slide = CONFIG.slideDuration;
    }
    if (lt < 1) { lt = Math.min(1, lt + dt / CONFIG.laneSwitchTime); const e = lt * lt * (3 - 2 * lt); x = from + ((lane - 1) * CONFIG.laneWidth - from) * e; }
    if (vy !== 0 || y > 0) { vy -= CONFIG.gravity * dt; y += vy * dt; if (y <= 0) { y = 0; vy = 0; } }
    if (slide > 0) slide -= dt;
    r.sample(t, d, x, y, slide > 0 ? POSE.slide : y > 0 ? POSE.air : POSE.run);
    truth.push([t, d, x, y]);
  }
  return { r, truth, d };
}

// round trip within tolerance, link length, timings
{
  const { r, truth, d } = play(150, 60);
  r.close(d);
  let t0 = performance.now();
  const code = encodeGhost(r, { day: DAY, name: 'Ayşe' });
  const encMs = performance.now() - t0;
  t0 = performance.now();
  const res = decodeGhost(code, DAY);
  const decMs = performance.now() - t0;
  ok(res.ok, 'own link decodes');
  eq(res.ghost.name, 'Ayşe', 'name survives UTF-8');
  eq(res.ghost.day, DAY, 'day survives');
  ok(Math.abs(res.ghost.dist - d) < 0.2, `final distance ${res.ghost.dist} vs ${d}`);
  ok(code.length <= LINK_TARGET + 200, `link length ${code.length}`);
  const s = createSampler(res.ghost), out = {};
  let err = 0, errD = 0;
  for (const [t, td, tx, ty] of truth) {
    if (t > res.ghost.time) break;
    s.at(t, out);
    err = Math.max(err, Math.abs(out.x - tx), Math.abs(out.y - ty)); errD = Math.max(errD, Math.abs(out.d - td));
  }
  ok(err < 0.9 && errD < 1.5, `playback error x/y ${err.toFixed(3)} m, d ${errD.toFixed(3)} m`);
  console.log('14 ghost: 150 s run ->', code.length, 'chars, encode', encMs.toFixed(1), 'ms, decode', decMs.toFixed(1), 'ms, max x/y error', err.toFixed(2), 'm, d error', errD.toFixed(2), 'm');
}

// calm 60 s run stays at the finest tolerance; a frame-rate change does not move the ghost
{
  const a = play(60, 60, 3), b = play(60, 30, 3);
  const ga = decodeGhost(encodeGhost(a.r, { day: DAY, name: 'A' }), DAY).ghost, gb = decodeGhost(encodeGhost(b.r, { day: DAY, name: 'B' }), DAY).ghost;
  const sa = createSampler(ga), sb = createSampler(gb), oa = {}, ob = {};
  let worst = 0;
  for (let t = 0; t < 59; t += 0.25) { sa.at(t, oa); sb.at(t, ob); worst = Math.max(worst, Math.abs(oa.d - ob.d)); }
  ok(worst < 1.2, `30 vs 60 fps ghost distance differs by ${worst.toFixed(2)} m (frame interpolation)`);
}

// a run longer than the buffer halves its rate and still decodes to the full time
{
  const r = createRecorder(200);
  for (let i = 1; i <= 60 * 40; i++) r.sample(i / 60, i / 60 * 11, 0, 0, POSE.run);
  r.close(440);
  ok(r.interval > 0.05 && r.n <= 200, `decimated to ${r.interval}s, ${r.n} samples`);
  const g = decodeGhost(encodeGhost(r, { day: DAY, name: 'Uzun' }), DAY);
  ok(g.ok && Math.abs(g.ghost.time - 40) < r.interval * 2 && Math.abs(g.ghost.dist - 440) < 0.2, 'long run keeps its whole time and distance');
}

// ---------- untrusted links ----------
{
  const { r } = play(30, 60, 11);
  const code = encodeGhost(r, { day: DAY, name: 'Mert' });
  const stale = decodeGhost(code, '2026-11-30');
  ok(!stale.ok && stale.reason === 'stale' && stale.day === DAY && stale.name === 'Mert', 'another day = stale, with its day and name');
  for (const bad of ['', 'AAAA', '!!!!', code.slice(0, -4), code.slice(0, code.length >> 1), code + 'A', 'x'.repeat(9000), 'ab cd', null, undefined, 42, {}]) {
    const res = decodeGhost(bad, DAY);
    ok(!res.ok && res.reason === 'bad', `garbled link rejected: ${String(bad).slice(0, 12)}`);
  }
  // every single-character corruption is caught (checksum or structure), never throws
  let caught = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i] === 'A' ? 'B' : 'A';
    const res = decodeGhost(code.slice(0, i) + c + code.slice(i + 1), DAY);
    if (!res.ok) caught++;
  }
  ok(caught >= code.length - 2, `single-character corruptions caught ${caught}/${code.length}`);
  // random junk never throws and never decodes
  let seed = 99;
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  for (let k = 0; k < 2000; k++) {
    let s = '';
    const n = 8 + (k % 300);
    for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; s += abc[seed % 64]; }
    ok(!decodeGhost(s, DAY).ok, 'random base64 junk rejected');
  }
  // hostile but well-formed (valid checksum): wild x/y are clamped, impossible speed rejected
  const bytes = (arr) => {
    let a = 0, b = 0; for (const v of arr) { a = (a + v) % 255; b = (b + a) % 255; }
    const all = [...arr, b, a]; let s = ''; for (const v of all) s += String.fromCharCode(v);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const di = (Date.UTC(2026, 10, 29) - Date.UTC(2020, 0, 1)) / 864e5; // 2524 -> varint 2 bytes
  const head = [1, (di & 127) | 128, di >> 7, 0, 5, 4]; // v1, day, empty name, 0.05 s, last sample 4
  const track = (pairs) => [pairs.length, ...pairs.flat()];
  const wild = bytes([...head, ...track([[0, 0], [16, 40]]), ...track([[0, 0], [16, 254, 15]]), ...track([[0, 0], [16, 254, 15]]), 1, 0]);
  const w = decodeGhost(wild, DAY);
  ok(w.ok, 'well-formed hostile link parses');
  ok(Math.abs(w.ghost.x.v[1]) <= 8 && w.ghost.y.v[1] <= 60, 'decoded x/y clamped to the street');
  eq(w.ghost.name, '', 'empty name stays empty (shown as ARKADAŞ)');
  const fast = bytes([...head, ...track([[0, 0], [16, 255, 127]]), ...track([[0, 0], [16, 0]]), ...track([[0, 0], [16, 0]]), 1, 0]);
  ok(!decodeGhost(fast, DAY).ok, 'faster than 1000 m/s rejected');
  const ragged = bytes([...head, ...track([[0, 0], [12, 40]]), ...track([[0, 0], [16, 0]]), ...track([[0, 0], [16, 0]]), 1, 0]);
  ok(!decodeGhost(ragged, DAY).ok, 'tracks that end on different samples rejected');
  eq(cleanGhostName('<img src=x onerror=alert(1)>\u0000Ali'), 'img src=x on', 'name: no markup characters, no control characters, 12 chars');
  // link plumbing
  eq(linkCode('#g=' + code), code, 'hash -> code');
  for (const h of ['', '#', '#g=', '#x=abc', '#g=ab cd', '#g=ab#cd', null]) eq(linkCode(h), null, `no code in ${h}`);
  eq(ghostLink(code, 'https://x.example/oyun/'), `https://x.example/oyun/#g=${code}`, 'link = page + #g=code');
  eq(ghostLink('', 'https://x.example/'), '', 'no code, no link');
}

// ---------- storage: defaults for old saves, own best only grows, friend replaced ----------
{
  const store = new Map(), prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true,
    value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } });
  try {
    for (const raw of [null, undefined, 7, 'x', [], { v: 2 }, { v: 1, own: { code: 'AAAA' }, friend: 5 }]) {
      const g = validateGhosts(raw, DAY);
      ok(g.v === 1 && g.own === null && g.friend === null, 'old/garbled ghost save loads empty');
    }
    store.set('spidey.ghost.v1', '{not json'); ok(loadGhosts(DAY).own === null, 'unreadable ghost key loads empty');
    const short = encodeGhost(play(20, 60, 1).r, { day: DAY, name: 'Ben' }), long = encodeGhost(play(40, 60, 1).r, { day: DAY, name: 'Ben' });
    ok(saveOwnGhost(short, DAY) && loadGhosts(DAY).own.code === short, 'first own ghost saved');
    ok(saveOwnGhost(long, DAY) && loadGhosts(DAY).own.code === long, 'longer run replaces it');
    ok(!saveOwnGhost(short, DAY) && loadGhosts(DAY).own.code === long, 'shorter run never replaces it');
    ok(saveFriendGhost(short, DAY) && loadGhosts(DAY).friend.name === 'Ben', 'friend ghost saved');
    ok(loadGhosts('2026-11-30').own === null && loadGhosts('2026-11-30').friend === null, 'yesterday\'s ghosts are not raced today');
    ok(!saveFriendGhost('garbage', DAY) && loadGhosts(DAY).friend.code === short, 'a bad link never overwrites');
  } finally {
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev); else delete globalThis.localStorage;
  }
}

// ---------- near miss: window, outcome, combo, style multiplier ----------
{
  const N = CONFIG.nearMiss, hz = CONFIG.playerDepth / 2;
  const player = { lane: 1, x: 0 };
  const obstacles = { active: [] };
  const fired = [];
  // other modules (audio.js) also hear lane/jump/nearMiss: a hidden page keeps them quiet
  const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: { hidden: true } });
  const onNear = (e) => fired.push(e.detail);
  events.addEventListener('nearMiss', onNear);
  const saved = { time: game.state.time, sense: game.state.senseTime, halted: game.halted, style: game.mult.style };
  game.halted = false; game.state.senseTime = 0; game.state.time = 100;
  const nm = new NearMiss({ player, obstacles });
  const dt = 1 / 60;
  // one obstacle approaching at 30 m/s from 30 m ahead; returns fired count after it passes
  const pass = ({ type = 'train', lane = 1, act = null, at = 0.1, hit = false, sense = 0 }) => {
    const before = fired.length;
    const o = { type, lane, x: (lane - 1) * CONFIG.laneWidth, z: -30, dz: 0, length: 4, hit: false, nm: 0 };
    obstacles.active = [o];
    game.state.senseTime = sense;
    const contact = (30 - hz) / 30; // seconds until the near face reaches the player
    let acted = false;
    for (let t = 0; t < contact + 1; t += dt) {
      game.state.time += dt;
      if (act && !acted && t >= contact - at) { acted = true; act(); }
      o.dz = 30 * dt; o.z += o.dz;
      if (hit && o.z > 0) o.hit = true;
      nm.update(dt);
    }
    game.state.senseTime = 0;
    return fired.length - before;
  };
  const left = () => { player.lane = 0; player.x = -CONFIG.laneWidth; emit('lane', { dir: -1, lane: 0 }); };
  const reset = () => { player.lane = 1; player.x = 0; };
  reset(); eq(pass({ act: left, at: N.window * 0.6 }), 1, 'lane change at the last moment = near miss');
  reset(); eq(pass({ act: left, at: N.window + 0.15 }), 0, 'an early lane change is just a dodge');
  reset(); eq(pass({ act: left, at: 0.1, hit: true }), 0, 'a hit (stumble) is never a near miss');
  reset(); eq(pass({ act: left, at: 0.1, sense: 3 }), 0, 'spider-sense dodges do not count');
  reset(); eq(pass({ lane: 2, act: left, at: 0.1 }), 0, 'an obstacle in a lane the player never stood in does not count');
  reset(); eq(pass({ type: 'low', act: () => emit('jump'), at: 0.12 }), 1, 'late jump over a barrier counts');
  reset(); eq(pass({ type: 'high', act: () => emit('slide'), at: 0.12 }), 1, 'late slide under a sign counts');
  reset(); eq(pass({ type: 'low', act: () => emit('slide'), at: 0.12 }), 0, 'sliding into a barrier is not a jump');
  reset(); eq(pass({ type: 'car' }), 0, 'standing still in front of a car never pays');
  // combo grows inside styleTime, multiplier follows, then everything expires
  nm.reset(); fired.length = 0;
  for (let i = 1; i <= N.maxCombo + 2; i++) { reset(); pass({ act: left, at: 0.1 }); }
  eq(fired[fired.length - 1].combo, N.maxCombo, 'combo caps');
  ok(Math.abs(game.mult.style - N.stylePerCombo * N.maxCombo) < 1e-9, 'style multiplier follows the combo');
  for (let t = 0; t < N.styleTime + 0.1; t += dt) nm.update(dt);
  ok(nm.combo === 0 && game.mult.style === 0, 'style expires');
  reset(); pass({ act: left, at: 0.1 });
  eq(fired[fired.length - 1].combo, 1, 'a later near miss starts a new combo');
  nm.reset(); eq(game.mult.style, 0, 'run reset clears the style');
  events.removeEventListener('nearMiss', onNear);
  Object.assign(game.state, { time: saved.time, senseTime: saved.sense }); game.halted = saved.halted; game.mult.style = saved.style;
  if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc); else delete globalThis.document;
}

console.log(`14 ghost + near miss: ${checks} checks passed`);
