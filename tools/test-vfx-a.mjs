// tools/test-vfx-a.mjs — stage 18 agent A: Hulk / Cap / Miles effect timelines (pure node).
// Checks the visual state machines the stage added, and that their gameplay hooks stay put:
// Hulk crack + slabs + pose weights, Cap ribbon + ricochet inside the 0.38 s exit, Miles bolt,
// arcs, afterimages, camouflage layer and palm pose.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mockCanvas } from './mock-canvas.mjs';

const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, addEventListener() {} });
global.window = global;
global.addEventListener = global.removeEventListener = () => {};
global.document = { createElement: (t) => (t === 'canvas' ? mockCanvas() : el()), getElementById: el, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} };
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
global.matchMedia = () => ({ matches: false });

const { HeroSpecials } = await import('../src/powerups/hero-specials.js');
const { game } = await import('../src/game.js');

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log(`  [PASS] ${name}`); };

function env() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);
  const model = { root: new THREE.Group(), update() {}, fx: { wind: 0, slam: 0, throwK: 0, zap: 0 } };
  root.add(model.root);
  const player = {
    root, model, x: 0, y: 0, floorY: 0, vy: 0, grounded: true, sliding: false, override: null,
    clearOverride() { this.override = null; }, setOverride(m) { this.override = m; },
    jump() { this.grounded = false; this.vy = 8; },
  };
  const obstacles = { active: [], graceTime: 0, remove(o) { const i = this.active.indexOf(o); if (i >= 0) this.active.splice(i, 1); }, grace(t) { this.graceTime = Math.max(this.graceTime, t); } };
  const camera = new THREE.PerspectiveCamera(60, 0.46, 0.1, 500);
  camera.position.set(0, 8, 8);
  const cameraRig = { camera, shake() {}, kick() {} };
  game.state.mode = 'running';
  game.state.speed = 15;
  game.state.runClosing = false;
  game.halted = false;
  game.speedOverride = null;
  game.player = player;
  const hs = new HeroSpecials({ scene, player, obstacles, cameraRig, chaser: { isNear: false } });
  return { hs, player, model, obstacles, scene };
}
const run = (hs, s, dt = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += dt) hs.update(dt); };

test('Hulk: crack geometry runs 14 m up the deck, 3 draw calls, 14 slabs', () => {
  const { hs } = env();
  const crack = hs.crack.root;
  const mesh = crack.children.find((o) => o.isMesh && !o.isInstancedMesh);
  const p = mesh.geometry.attributes.position;
  let minZ = 0;
  for (let i = 0; i < p.count; i++) minZ = Math.min(minZ, p.getZ(i));
  assert.ok(minZ <= -13.5, `fissure reaches ahead (${minZ.toFixed(2)})`);
  const kinds = new Set(mesh.geometry.attributes.aKind.array);
  assert.deepEqual([...kinds].sort(), [0, 1, 2], 'ink, gamma core and glow pool');
  const slabs = crack.children.find((o) => o.isInstancedMesh);
  assert.equal(slabs.count, 14, '14 slabs');
  assert.equal(hs.crack.slabs.length, 14);
  let draws = 0;
  crack.traverse((o) => { if (o.isMesh) draws++; });
  assert.equal(draws, 3, 'crack + slabs + slab ink hull');
});

test('Hulk: hop raises the fists, the slam drives them down, the crack cools away', () => {
  const { hs, player, model } = env();
  assert.equal(hs.activate('hulk'), true);
  assert.equal(hs.hulk.phase, 'crouch');
  hs.beforePlayer(0.12);
  assert.equal(hs.hulk.phase, 'air', 'crouch 0.11 s then the hop (gameplay timing unchanged)');
  run(hs, 0.3);
  assert.ok(model.fx.wind > 0.9, `fists overhead in the air (${model.fx.wind})`);
  player.grounded = true;
  hs.update(1 / 60);
  assert.equal(hs.hulk.phase, 'run', 'slam on landing');
  assert.ok(model.fx.slam > 0.9 && model.fx.wind < 0.05, 'slam pose replaces the wind-up');
  assert.equal(hs.crack.root.visible, true);
  const S = hs.crack.slabs;
  // domino: the far fissure slab is still buried while the crater slabs are already up
  run(hs, 0.05);
  const far = S.reduce((a, s) => (s.z < a.z ? s : a));
  assert.ok(far.delay > 0.25, `the far slab waits for the running crack (${far.delay.toFixed(2)} s)`);
  run(hs, 0.6);
  assert.ok(model.fx.slam === 0, 'slam pose released within 0.42 s');
  assert.ok(S.filter((s) => s.delay < 0.2).every((s) => s.crashed), 'near slabs crashed back down');
  run(hs, 2.0);
  assert.equal(hs.crack.root.visible, false, 'crack gone after 2.4 s');
  hs.reset();
  assert.equal(model.fx.wind + model.fx.slam, 0, 'reset clears the pose');
});

test('Hulk: footstep stamps scroll with the world and expire', () => {
  const { hs } = env();
  hs.stamps.spawn(0.2, 0, 0, 0.6);
  assert.equal(hs.stamps.mesh.visible, true);
  hs.update(0.1);
  run(hs, 1.0);
  assert.equal(hs.stamps.mesh.visible, false, 'stamp pool hides when empty');
});

test('Cap: ribbon streams while surfing, block ricochets the shield inside the 0.38 s exit', () => {
  const { hs, player, model } = env();
  const arm = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  arm.name = 'capArmShield';
  player.root.add(arm);
  assert.equal(hs.activate('cap'), true);
  run(hs, 0.3);
  assert.equal(hs.ribbon.mesh.visible, true, 'ribbon visible');
  const R = hs.ribbon;
  assert.ok(R.z[20] - R.z[0] > 2, `history scrolls back with the world (${(R.z[20] - R.z[0]).toFixed(2)} m)`);
  assert.equal(hs.absorbHit({ position: new THREE.Vector3(0, 0.9, -1.2) }), true);
  assert.equal(hs.cap.ricochet, true);
  assert.equal(model.fx.throwK, 0, 'pose weight is written on the next update');
  hs.update(0.1);
  assert.ok(model.fx.throwK > 0.5, 'throwing arm out');
  assert.ok(hs.shield.root.position.z < -0.5, `shield flies out into the hit (${hs.shield.root.position.z.toFixed(2)})`);
  hs.update(0.27);
  assert.ok(hs.cap.exit >= 0, 'exit window still open at 0.37 s (obstacles.js pit check unchanged)');
  hs.update(0.02);
  assert.equal(hs.cap.exit, -1, 'exit closed at 0.38 s');
  assert.equal(arm.visible, true, 'shield back on his back');
  assert.ok(hs._q.every((q) => q.t < 0), 'gong rings all fired');
  run(hs, 0.5);
  assert.equal(hs.ribbon.mesh.visible, false, 'ribbon faded out');
  assert.equal(model.fx.throwK, 0, 'throw pose released');
});

test('Cap: expiry keeps the plain flip (no ricochet)', () => {
  const { hs } = env();
  hs.activate('cap');
  run(hs, 8.05);
  assert.equal(hs.active, false);
  assert.equal(hs.cap.ricochet, false);
});

test('Miles: arcs, ZZAP! fork, palm pose, camouflage layer', () => {
  const { hs, player, model, scene } = env();
  // a small fake skin: one opaque mesh with normals (camo / ghost layers copy it)
  const skin = { root: new THREE.Group(), update() {}, fx: model.fx };
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  skin.root.add(body);
  scene.add(skin.root);
  hs.prepare({ miles: skin });
  const j = () => { const o = new THREE.Object3D(); scene.add(o); return o; };
  hs.milesFx.rig = { shoulderR: j(), elbowR: j(), hand: j(), shoulderL: j(), elbowL: j(), hipR: j(), kneeR: j(), hipL: j(), kneeL: j() };
  player.model = skin;
  assert.equal(hs.activate('miles'), true);
  assert.equal(hs.arcs.core.visible && hs.arcs.hot.visible, true, 'arcs on (ink, gold, white-hot)');
  assert.equal(hs.arcs.n, 10);
  // camouflage for the last 0.6 s: originals hidden (most steps), the shimmer layer shows
  hs.timeRemaining = 0.55;
  for (let i = 0; i < 4; i++) { skin.update(1 / 12); hs.update(1 / 12); }
  assert.ok(hs.milesFx.camoLayer.meshes.length === 1, 'camo layer built at load');
  hs.timeRemaining = 3;
  hs._milesCamo(false);
  assert.equal(hs.absorbHit({ position: new THREE.Vector3(0, 0.8, -0.3) }), true);
  assert.equal(hs.active, false);
  assert.ok(hs.boltT > 0 && hs.bolt.core.visible, 'fork visible');
  assert.ok(hs.boltTo.z <= -3, 'fork strikes down the lane');
  assert.equal(hs.arcs.core.visible, false, 'arcs off with the skill');
  run(hs, 0.2);
  assert.ok(model.fx.zap > 0, 'palm thrust');
  run(hs, 0.3);
  assert.equal(hs.bolt.core.visible, false, 'fork gone after 0.34 s');
  assert.equal(model.fx.zap, 0, 'palm pose released');
  assert.equal(body.visible, true, 'Miles visible again');
});

test('reset clears every pooled effect', () => {
  const { hs } = env();
  hs.activate('cap');
  run(hs, 0.2);
  hs.stamps.spawn(0, 0, 0, 1);
  hs._later(0.5, 2);
  hs.reset();
  assert.equal(hs.ribbon.mesh.visible, false);
  assert.equal(hs.stamps.mesh.visible, false);
  assert.ok(hs._q.every((q) => q.t < 0));
  assert.equal(hs.bolt.core.visible, false);
});

console.log(`test-vfx-a: ${passed} passed`);
