// tools/test-vfx-c.mjs — stage 18 agent C: Iron Man Unibeam, Black Panther kinetic release and the
// repulsor boost. Pure node (three + a mock canvas). Checks the new visual logic and that it never
// changes gameplay or builds objects during a run:
//   * no object is added to / removed from the scene after load (all pools built in constructors);
//   * Unibeam: lock / fire / reach unchanged, lane-only destruction, one reticle mesh, the suit's
//     rim + emissive glow returns exactly to its own values, molten strip drifts away then hides;
//   * Panther: everything in 16 m is removed on activation (before the visual release), each
//     crystal cluster lives exactly until the shock wall reaches it, pose crouch -> release -> 0;
//   * repulsor: speed trails only in flight, nozzle glows hidden when it is over.
import * as THREE from 'three';
import { mockCanvas } from './mock-canvas.mjs';

global.window = global;
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.document = { createElement: (t) => (t === 'canvas' ? mockCanvas() : { style: {}, classList: { add() {}, remove() {} } }), getElementById: () => null, addEventListener() {} };
const store = {};
global.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
global.matchMedia = () => ({ matches: false });
global.performance = global.performance || { now: () => Date.now() };

const { game } = await import('../src/game.js');
const { initVfx, updateVfx } = await import('../src/vfxCore.js');
const { createIronManSkill } = await import('../src/powerups/skillIronMan.js');
const { createBlackPantherSkill } = await import('../src/powerups/skillBlackPanther.js');
const { createIronMan } = await import('../src/models/ironman.js');
const { createPanther } = await import('../src/models/panther.js');
const { RepulsorBoost } = await import('../src/powerups/repulsor.js');

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('FAIL', m); } };
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m} (${a} vs ${b})`);
const count = (scene) => { let n = 0; scene.traverse(() => n++); return n; };

function env(skin) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 0.46, 0.1, 400);
  camera.position.set(0, 3, 6);
  const cameraRig = { camera, shake() {}, kick() {} };
  initVfx({ scene, cameraRig });
  const model = skin === 'ironman' ? createIronMan() : createPanther();
  const root = new THREE.Group();
  root.add(model.root);
  scene.add(root);
  const player = { x: 0, y: 0, floorY: 0, sliding: false, root, model, controlsLocked: false };
  let graceT = 0;
  const obstacles = {
    active: [], grace(t) { graceT = Math.max(graceT, t); }, get graceTime() { return graceT; },
    remove(o) { const i = this.active.indexOf(o); if (i >= 0) this.active.splice(i, 1); },
  };
  const ob = (x, z, len = 0.4) => { const o = { x, z, length: len, parts: [{ y0: 0, y1: 1.1 }] }; obstacles.active.push(o); return o; };
  game.state = { mode: 'running', speed: 18, distance: 0, time: 1 };
  game.halted = false;
  return { scene, camera, cameraRig, model, player, obstacles, ob };
}

// ---------------------------------------------------------------- Iron Man Unibeam
{
  const E = env('ironman');
  const s = createIronManSkill(E);
  const before = count(E.scene);
  const pose = E.model.root.userData.fx;
  ok(pose && s.pose === pose, 'unibeam skill finds its suit pose');
  ok(s.suit.length >= 4, 'suit materials with rim uniforms collected');
  const rim0 = s.suit.map((x) => [x.u.fxRimStrength.value, x.u.fxRimColor.value.getHex(), x.mt.emissiveIntensity]);
  const inLane = [E.ob(0, -20), E.ob(0, -150, 15), E.ob(0, -199)];
  const side = E.ob(2.2, -20);
  ok(s.activate(2.2) === true, 'activates');
  ok(s.reticleMesh.isInstancedMesh && s.reticleMesh.count === 6, 'six reticles in one instanced mesh');
  ok(E.obstacles.graceTime >= 0.5, 'lock-on grace unchanged (LOCK + 0.2)');
  for (let i = 0; i < 17; i++) s.update(0, 1 / 60); // 0.283 s
  ok(!s.fired && E.obstacles.active.length === 4, 'nothing destroyed during the lock-on');
  ok(s.reticleMesh.visible, 'reticles shown while locking');
  ok(pose.beam > 0.9, 'unibeam pose at full weight before the shot');
  ok(s.suit[0].u.fxRimStrength.value > rim0[0][0] + 0.3, 'armour rim lights up during the charge');
  s.update(0, 1 / 60); s.update(0, 1 / 60);
  ok(s.fired && s.root.visible && s.flare.visible, 'fires at 0.3 s');
  ok(inLane.every((o) => !E.obstacles.active.includes(o)), 'everything in his lane up to 200 m destroyed');
  ok(E.obstacles.active.includes(side), 'other lanes untouched');
  ok(s.scorch.visible && pose.recoil > 0.5, 'molten deck laid, body recoil');
  ok(!s.reticleMesh.visible, 'reticles hidden once fired');
  for (let i = 0; i < 12; i++) s.update(0, 1 / 60);
  ok(s.heatMesh.visible, 'superheat blooms alive after the tip reaches the targets');
  for (let i = 0; i < 200 && s.active; i++) s.update(0, 1 / 60);
  near(s.t, 2.2, 0.02, 'unibeam lasts 2.2 s');
  ok(E.obstacles.graceTime >= 1.5, 'end grace 1.5 s');
  ok(s.post > 0 && s.scorch.visible, 'steam + molten strip continue after the beam');
  const z0 = s.scorch.position.z;
  for (let i = 0; i < 30; i++) s.update(0, 1 / 60);
  ok(s.scorch.position.z > z0 + 5, 'molten strip drifts away with the world');
  for (let i = 0; i < 150; i++) s.update(0, 1 / 60);
  ok(!s.scorch.visible && !s.heatMesh.visible, 'strip and blooms gone after the cool-down');
  near(pose.beam + pose.recoil, 0, 1e-6, 'pose weights back to 0');
  s.reset();
  ok(s.suit.every((x, i) => x.u.fxRimStrength.value === rim0[i][0] && x.u.fxRimColor.value.getHex() === rim0[i][1] && x.mt.emissiveIntensity === rim0[i][2]), 'reset restores the suit exactly');
  ok(count(E.scene) === before, 'no object created during the Unibeam');
}

// ---------------------------------------------------------------- Black Panther
{
  const E = env('panther');
  const s = createBlackPantherSkill(E);
  s.prepare(E.model);
  E.player.model = E.model;
  const before = count(E.scene);
  const pose = E.model.root.userData.fx;
  ok(pose && s.pose === pose, 'panther skill finds its pose');
  const near8 = E.ob(0, -8), far12 = E.ob(2.2, -12), out = E.ob(0, -40);
  game.state.speed = 18;
  ok(s.activate(5.5) === true, 'activates');
  ok(!E.obstacles.active.includes(near8) && !E.obstacles.active.includes(far12), 'everything within 16 m removed at once');
  ok(E.obstacles.active.includes(out), 'beyond 16 m kept');
  ok(s.charge > 0 && s.fade === 1, 'kinetic charge building, overlay present');
  // crystal clusters live exactly until the shock wall reaches them
  const C = s.crystals;
  const lifeOf = (z) => { let m = 0; for (let i = 0; i < C.used; i++) if (C.life[i] > 0 && Math.abs(C.p[i * 3 + 2] - z) < 0.5) m = Math.max(m, C.max[i]); return m; };
  for (const [o, d] of [[near8, 8], [far12, Math.hypot(2.2, 12)]]) {
    const life = lifeOf(o.z);
    const tWall = life - 0.02 - 0.16;                  // minus the pop margin and the coil
    const R = 0.6 + 16 * Math.sqrt(Math.min(1, tWall / 0.3));
    near(R, d + 0.6, 0.05, `shock wall reaches the cluster at ${d.toFixed(1)} m as it shatters`);
  }
  s.update(0, 0.05);
  ok(pose.crouch === 1 && pose.release === 0 && !s.released, 'coiled crouch before the release');
  ok(s.streaks.visible, 'energy pours in during the coil');
  s.update(0, 0.06); s.update(0, 0.06); s.update(0, 1 / 60); // the release frame, then the next shows it
  ok(s.released && pose.crouch === 0 && pose.release === 1, 'release: arms flung wide');
  ok(s.wall.visible && s.runes.visible, 'shock wall + glyph ring out');
  for (let i = 0; i < 30; i++) s.update(0, 1 / 60);
  ok(s.shell.visible && !s.wall.visible, 'barrier shell shows once the wall has passed');
  const o2 = E.ob(0, -2);
  s.update(0, 0.07);
  ok(!E.obstacles.active.includes(o2), 'barrier still shatters what comes in');
  near(s.shellMat.uniforms.uHitT.value, 0, 0.08, 'barrier ripples from the hit');
  let t = s.timeAlive; while (s.active && t < 7) { s.update(0, 1 / 60); t += 1 / 60; }
  near(t, 5.5, 0.04, 'panther lasts 5.5 s');
  ok(game.speedOverride == null, 'speed restored');
  for (let i = 0; i < 60; i++) s.update(0, 1 / 60);
  ok(!s.shell.visible && !s.runes.visible && pose.release === 0, 'everything fades out after the skill');
  s.reset();
  ok(count(E.scene) === before, 'no object created during the kinetic release');
}

// ---------------------------------------------------------------- repulsor
{
  const E = env('ironman');
  game.cameraRig = { camera: E.camera, setTilt() {}, shake() {} };
  game.obstacles = E.obstacles;
  E.player.setOverride = () => {};
  E.player.clearOverride = () => {};
  E.player.root.position.set(0, 0, 0);
  const r = new RepulsorBoost({ player: E.player, scene: E.scene });
  const before = count(E.scene);
  r._launch();
  let flew = false, trailInFlight = true, glowSeen = false;
  for (let i = 0; i < 600 && r.active; i++) {
    r.beforePlayer(1 / 60);
    updateVfx(1 / 60);
    if (r.phase === 'fly' && r.flightTime > 0.6) { flew = true; trailInFlight = trailInFlight && r.trail.visible; }
    if (r.phase === 'arrive' && r.trail.visible) trailInFlight = false;
    glowSeen = glowSeen || r.glows.visible;
  }
  ok(flew && trailInFlight, 'speed trails on in flight only');
  ok(glowSeen && !r.glows.visible, 'nozzle glows shown, hidden when it is over');
  r.reset();
  ok(!r.trail.visible && count(E.scene) === before, 'repulsor: nothing created during the flight');
}

console.log(fails ? `FAILED ${fails}/${checks}` : `OK ${checks} checks (vfx C: unibeam, kinetic release, repulsor)`);
process.exit(fails ? 1 : 0);
