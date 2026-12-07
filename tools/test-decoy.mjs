// tools/test-decoy.mjs — stage 19 Ağ Kuklası: the towed cocoon forgives the first hit that would end
// the run with a scripted bait (sit dazed, front shot, Venom bites the cocoon, run resumes).
// Run: node tools/test-decoy.mjs   (headless: real game / Obstacles / Chaser / Player, stubbed three)
import { register } from 'node:module';
register('./stub-hooks.mjs', import.meta.url);

let reduced = false;
globalThis.matchMedia = () => ({ get matches() { return reduced; } });
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const { CONFIG } = await import('../src/config.js');
const { game } = await import('../src/game.js');
const { events } = await import('../src/events.js');
const { Player } = await import('../src/player.js');
const { Obstacles } = await import('../src/obstacles.js');
const { Chaser } = await import('../src/chaser.js');
const { DecoyPowerup } = await import('../src/powerups/decoy.js');

let n = 0, failed = 0;
const ok = (c, msg) => { n++; if (!c) { failed++; console.error('FAIL:', msg); } };
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg} (${a} vs ${b})`);
const DT = 1 / 60, B = CONFIG.decoy.bait, HS = B.hitStop; // the impact freeze frame comes first

const scene = { add() {} };
const world = { distance: 0, segments: [], onRecycle() {}, reset() { this.distance = 0; }, update(dt, v) { this.distance += v * dt; } };
const player = new Player({ root: {}, setState() {}, update() {} });
game.init({ world, player });
const ob = game.addSystem(new Obstacles(scene, world, player));
game.obstacles = ob;
const venomStates = [];
const venom = { root: { children: [], add() {}, remove() {}, position: { set() {} }, rotation: {}, scale: { setScalar() {} } }, setState(s) { venomStates.push(s); }, update() {}, shake: 0 };
const chaser = game.addSystem(new Chaser(scene, player, ob, venom));
game.chaser = chaser;
// main.js installs the hero special / Iron Spider absorbs before the decoy is built
let heroAbsorbs = false, heroCalls = 0;
ob.hooks.onFrontHit = () => { heroCalls++; return heroAbsorbs; };
chaser.hooks.absorbCatch = () => heroAbsorbs;
const decoy = game.addSystem(new DecoyPowerup({ player, obstacles: ob, chaser, scene }));
game.decoy = decoy;
const rig = { shotBlend: 0, on: false, instant: null, shots: 0, setShot(p, l, i) { this.on = true; this.instant = i; this.shots++; this.pos = { ...p }; }, clearShot() { this.on = false; }, snap() {} };
game.cameraRig = rig;

const log = [];
for (const name of ['decoyOn', 'decoyCut', 'decoyUse', 'decoyBite', 'decoyFake', 'decoyPoof', 'decoyOff', 'crash', 'runClosing', 'venomFar']) {
  events.addEventListener(name, (e) => log.push({ name, t: game.state.time, d: e.detail }));
}
const names = () => log.map((e) => e.name).join(',');

function newRun() {
  game.state.mode = 'menu';
  game.start();
  game.state.intro = false;
  chaser.mode = 'away'; chaser.gap = CONFIG.chaser.farGap;
  ob.active.length = 0; ob.pendingTrains.length = 0; ob.patches.length = 0;
  log.length = 0; venomStates.length = 0; rig.shots = 0; rig.on = false;
  heroAbsorbs = false;
  decoy.start();
  log.length = 0;
}
const step = (s) => { for (let t = 0; t < s - 1e-9; t += DT) game.update(DT); };
const spawn = (type, ahead, len) => ob._spawn({ type, lane: player.lane, d: world.distance + ahead, len, open: 2 });
// frames until the run hits the obstacle (the bait starts)
function runInto(max = 3) {
  for (let t = 0; t < max; t += DT) { game.update(DT); if (decoy.bait || game.state.runClosing) return true; }
  return false;
}

// ---------- 1. a front crash is forgiven ----------
newRun();
ok(decoy.active && decoy.spare === 1, 'collecting starts the tow with one bait');
step(1);
ok(decoy.cocoon.root.visible, 'the cocoon is towed behind him');
ok(decoy.cocoon.root.position.z > 1 && decoy.cocoon.root.position.z < 3, `it trails ~2 m behind (${decoy.cocoon.root.position.z.toFixed(2)})`);
spawn('gate', 8, CONFIG.obstacles.gate.depth);
const gate = ob.active[ob.active.length - 1];
ob.coins.push({ x: player.x, y: 0.6, z: -12 });            // a coin that will sit in the front shot
const coins0 = game.state.coins;
ok(runInto(), 'he runs into the closed gate');
ok(game.state.coins === coins0 + 1 && !ob.coins.some((q) => q.z > -7.5 && q.z < 0.5), 'coins in front of the camera are paid out, not left in the shot');
ok(decoy.bait, 'the hit starts the bait');
ok(game.state.deathCause === null && !game.state.runClosing, 'no death is sealed');
ok(!log.some((e) => e.name === 'crash'), 'no crash event (the bait replaces it)');
ok(game.halted, 'the world stops for the bait');
ok(!ob.active.includes(gate) || gate.z > 1e5, 'the gate he hit is cleared (a row: its mates leave next frame)');
ok(player.controlsLocked && player.override === 'dazed', 'he sits dazed, controls locked');
ok(decoy.spare === 0 && game.state.decoyTime === 0 && !decoy.active, 'the decoy is spent at the hit');
const use = log.find((e) => e.name === 'decoyUse');
ok(use && Array.isArray(use.d.positions) && use.d.positions.length >= 1, 'decoyUse carries the cleared positions for the silk puffs');
near(use.d.dazed, B.out, 1e-9, 'decoyUse says how long the stars circle');
ok(heroCalls > 0, 'the hero special / Iron Spider absorb was asked first');

// ---------- 2. the sequence: beats, Venom, camera ----------
const startT = game.state.time;
let frames = 0, shotAt = -1, clearAt = -1, lockedAll = true, halted = true;
const dist0 = world.distance;
while (decoy.bait && frames < 600) {
  const was = rig.on;
  game.update(DT); frames++;
  if (!was && rig.on && shotAt < 0) shotAt = frames * DT;
  if (was && !rig.on) clearAt = frames * DT;
  if (decoy.bait) { lockedAll = lockedAll && player.controlsLocked; halted = halted && game.halted; }
}
near(frames * DT, B.resume + HS, 2.5 * DT, 'the bait lasts CONFIG.decoy.bait.resume s');
ok(frames * DT >= 2.5 && frames * DT <= 3.5, 'snappy: between 2.5 and 3.5 s');
near(shotAt, B.shotIn + HS, 2 * DT, 'the front shot starts at shotIn');
near(clearAt, B.out + HS, 2 * DT, 'and is released at out');
ok(rig.instant === true && rig.shotBlend === 0 && !rig.on, 'comic cuts in and out (no swing through the scenery)');
ok(log.filter((e) => e.name === 'decoyCut' && e.d.calm === false).length === 2, 'two decoyCut panels (in and out) with full motion');
ok(rig.pos.z < -2, `the front camera is ahead of him, looking back (z ${rig.pos.z})`);
ok(lockedAll && halted, 'controls stay locked and the world stays stopped the whole time');
ok(world.distance === dist0, 'no distance is run during the bait');
ok(game.state.time === startT, 'and the run clock stands still');
const order = ['decoyBite', 'decoyFake', 'decoyPoof', 'decoyOff'];
ok(order.every((nm, i) => { const a = log.findIndex((e) => e.name === nm); return a >= 0 && (i === 0 || a > log.findIndex((e) => e.name === order[i - 1])); }), `beats in order: ${names()}`);
const iC = venomStates.indexOf('catch'), iB = venomStates.indexOf('chomp'), iH = venomStates.indexOf('huh');
ok(iC >= 0 && iB > iC && iH > iB, `Venom pounces, chomps, shrugs (${venomStates.join(',')})`);
ok(chaser.mode === 'away' && chaser.gap === CONFIG.chaser.farGap, 'Venom is pushed back to the far gap');
ok(!decoy.cocoon.root.visible, 'the chewed cocoon is gone');

// ---------- 3. after: fair start ----------
ok(!game.halted && !player.controlsLocked, 'the run goes on, controls back');
ok(ob.graced, 'a grace period protects the restart');
const reach = (game.state.speed + 0) * CONFIG.decoy.clearTime;
ok(ob.active.every((o) => o.z > 1e5 || o.z < -reach || o.z - o.length > CONFIG.playerDepth / 2), 'nothing is left within clearTime of him');
ok(game.speedOverride !== null && game.speedOverride < game.naturalSpeed, 'the speed starts low ...');
const v0 = game.state.speed;
step(CONFIG.decoy.rampTime + 0.1);
ok(game.speedOverride === null && game.state.speed > v0, '... and ramps back up to the natural speed');
ok(player.override !== 'dazed' && player.override !== 'dazedUp', 'he is running again');

// ---------- 4. a second crash kills ----------
spawn('gate', 8, CONFIG.obstacles.gate.depth);
ok(runInto(), 'he runs into a second gate');
ok(game.state.deathCause === 'gate' && game.state.runClosing, 'the spent decoy does not save him twice');
ok(!decoy.bait, 'no second bait');

// ---------- 5. a rail gap is forgiven and patched ----------
newRun();
step(0.5);
spawn('gap', 8, 4);
ok(runInto(), 'he runs into the gap');
ok(decoy.bait && game.state.deathCause === null, 'falling into the gap is forgiven');
ok(ob.patches.length === 1, 'the gap is patched');
step(B.resume + 0.1);
ok(!decoy.bait && !game.halted, 'and the run goes on');

// ---------- 6. Venom's catching hit (event slam with no hunt spare) is forgiven ----------
newRun();
step(0.3);
ob.eventHit(player.x, 'venom');
ok(chaser.mode === 'near' && decoy.spare === 1, 'a plain stumble just calls Venom closer; the bait waits');
ob._sideHitTimer = 0;
ob.eventHit(player.x, 'venom');
ok(decoy.bait && game.state.deathCause === null, 'the stumble that would get him caught starts the bait');
step(B.resume + 0.1);
ok(chaser.mode === 'away' && !game.halted, 'Venom chewed the cocoon instead and fell back');

// ---------- 7. hero special absorbs first ----------
newRun();
heroAbsorbs = true;
spawn('gate', 8, CONFIG.obstacles.gate.depth);
for (let t = 0; t < 2; t += DT) game.update(DT);
ok(decoy.spare === 1 && !decoy.bait, 'an absorbing hero special keeps the cocoon');

// ---------- 8. pause freezes the bait, restart clears it ----------
newRun();
spawn('gate', 8, CONFIG.obstacles.gate.depth);
runInto();
step(0.5);
const bt = decoy.bt;
game.pause();
for (let i = 0; i < 30; i++) game.update(DT);
ok(decoy.bt === bt, 'pause freezes the bait clock');
game.resume();
game.restart();
ok(!decoy.bait && !game.halted && !player.controlsLocked && game.speedOverride === null, 'restart mid-bait leaves nothing behind');
ok(log.some((e) => e.name === 'decoyOff' && e.d.reset), 'decoyOff {reset} on the restart');

// ---------- 9. reduced motion: shorter, the camera cuts ----------
reduced = true;
newRun();
spawn('gate', 8, CONFIG.obstacles.gate.depth);
runInto();
frames = 0;
let cutIn = false;
while (decoy.bait && frames < 600) { game.update(DT); frames++; if (rig.on && rig.instant === true) cutIn = true; }
near(frames * DT, B.resume * B.calm, 2.5 * DT, 'reduced motion: the bait is shorter');
ok(cutIn && rig.shotBlend === 0 && !rig.on, 'reduced motion: hard cuts in and out, no camera swoop');
ok(log.filter((e) => e.name === 'decoyCut').every((e) => e.d.calm === true), 'reduced motion: plain cuts (fx draws no panel)');
reduced = false;

// ---------- 10. countdown runs out: the cocoon is left behind ----------
newRun();
step(1);
game.state.decoyTime = DT / 2;
game.update(DT);
ok(!decoy.active && decoy.spare === 0 && log.some((e) => e.name === 'decoyOff' && !e.d.reset), 'time up: decoyOff and no bait left');
spawn('gate', 8, CONFIG.obstacles.gate.depth);
runInto();
ok(game.state.deathCause === 'gate', 'after the time is up a crash is a crash');

console.log(failed ? `test-decoy: ${failed} FAILED of ${n}` : `OK test-decoy: ${n} checks (forgiven crash/gap/catch, beats ${B.resume}s, shot, clear + grace, ramp, second crash kills, pause/restart, reduced motion)`);
if (failed) process.exitCode = 1;
