// tools/test-vfx-b.mjs — stage 18 agent B: Batman night glide, Kitty flying heart, Raimi slingshot
// visuals. Pure node with real three; vfxCore is not initialised (its shared spawners are no-ops),
// so this checks the skills' own pieces: cape unfurl/fold, ribbons, feathers, bubble, landing
// hooks, the slingshot line bend and the model pose hooks. Gameplay numbers are covered elsewhere.
import * as THREE from 'three';
import { mockCanvas } from './mock-canvas.mjs';

globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.document = { createElement: () => mockCanvas(), getElementById: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.matchMedia = () => ({ matches: false });

const { game } = await import('../src/game.js');
const { BatmanSkill, TrailRibbons, snapOpen } = await import('../src/powerups/skillBatman.js');
const { HelloKittySkill } = await import('../src/powerups/skillHelloKitty.js');
const { createSpiderman2002Skill } = await import('../src/powerups/skillSpiderman2002.js');
const { createBatman } = await import('../src/models/batman.js');
const { createHelloKitty } = await import('../src/models/hellokitty.js');
const { createRaimi } = await import('../src/models/raimi.js');

let n = 0;
function ok(c, msg) { if (!c) { console.error('FAIL:', msg); process.exit(1); } n++; }
const fin = (a) => Array.from(a).every(Number.isFinite);

game.state.mode = 'running';
game.state.speed = 14;
game.halted = false;

function env(model) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 500);
  camera.position.set(0, 3, 6);
  const root = new THREE.Group();
  root.add(model.root);
  scene.add(root);
  const player = { root, model, x: 0, y: 0, floorY: 0, vy: 0, grounded: true, override: null, gravityScale: 1, lastX: 0,
    clearOverride() { this.override = null; }, setOverride(s) { this.override = s; }, controlsLocked: false };
  const obstacles = { active: [], grace(t) { this.g = t; }, remove() {} };
  const cameraRig = { camera, shake() {}, setDolly() {}, setTilt() {} };
  return { scene, camera, player, obstacles, cameraRig };
}
function stepModel(p, dt) {
  p.model.setState(p.override || 'run');
  p.model.update(dt, 14);
  p.root.position.set(p.x, p.y, 0);
  p.root.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- helpers
ok(snapOpen(0) === 0 && snapOpen(1) === 1 && snapOpen(-1) === 0 && snapOpen(2) === 1, 'snapOpen ends');
let peak = 0;
for (let x = 0; x <= 1; x += 0.01) peak = Math.max(peak, snapOpen(x));
ok(peak > 1.05 && peak < 1.15, 'snapOpen overshoots ~10 % ' + peak);
{
  const scene = new THREE.Scene();
  const r = new TrailRibbons(scene, 2, 8, new THREE.MeshBasicMaterial(), 0.1);
  const cam = new THREE.Vector3(0, 3, 6);
  r.whip = 0.2;
  for (let i = 0; i < 10; i++) r.step(1 / 60, 0.2, [new THREE.Vector3(-1, 2, -1), new THREE.Vector3(1, 2, -1)], cam);
  const a = r.mesh.geometry.attributes.position.array;
  ok(fin(a) && r.mesh.visible, 'ribbons finite and visible');
  const tail = 7 * 2 * 3; // last pair of ribbon 0
  ok(Math.hypot(a[tail] - a[tail + 3], a[tail + 1] - a[tail + 4], a[tail + 2] - a[tail + 5]) < 1e-6, 'ribbon tapers to a point');
  r.step(1 / 60, 0, [new THREE.Vector3(0, 2, 3), new THREE.Vector3(0, 2, 3)], cam);
  ok(Math.abs(a[0] - a[3]) + Math.abs(a[1] - a[4]) < 1e-6, 'no width next to the lens');
  r.reset();
  ok(!r.mesh.visible && r.len === 0, 'ribbons reset hides');
}

// ---------------------------------------------------------------- Batman
{
  const model = createBatman();
  const E = env(model);
  const s = new BatmanSkill({ scene: E.scene, player: E.player, obstacles: E.obstacles, cameraRig: E.cameraRig });
  const span = () => { let m = 0; const a = s.capeGeo.attributes.position.array; for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.abs(a[i])); return m; };
  ok(s.activate(8), 'batman activates');
  ok(span() < 0.5, 'cape starts closed (hanging) ' + span());
  const dt = 1 / 60;
  let maxSpan = 0, tuckMax = 0, lands = 0, ribbon = false, t = 0;
  const land = s._land.bind(s);
  s._land = () => { lands++; land(); };
  while (t < 9.5) {
    s.beforePlayer(dt); stepModel(E.player, dt); s.update(dt);
    E.player.y = E.player.floorY;
    t += dt;
    if (t < 0.5) maxSpan = Math.max(maxSpan, span());
    tuckMax = Math.max(tuckMax, model.fx.tuck);
    ribbon = ribbon || s.ribbons.visible;
    ok(fin(s.capeGeo.attributes.position.array), 'cape finite');
    if (Math.abs(t - 0.5) < dt / 2) ok(span() > 1.3, 'cape open by 0.5 s ' + span());
  }
  ok(maxSpan > 1.45, 'unfurl overshoots past the open wingspan ' + maxSpan);
  ok(tuckMax > 0.9 && tuckMax <= 1, 'wing pump reaches the model ' + tuckMax);
  ok(ribbon, 'wingtip ribbons showed');
  ok(!s.active && lands === 1, 'one heavy landing after the glide ' + lands);
  ok(model.fx.land > 1, 'landing clock ran ' + model.fx.land);
  ok(!s.capeGroup.visible && s._origCapes.length === 0, 'glider folded and the model cape is back');
  // the crouch bends the knees right after touchdown
  model.fx.land = 0.15; E.player.override = null; stepModel(E.player, 0.05); stepModel(E.player, 0.05);
  s.reset();
  ok(model.fx.land === 9 && model.fx.tuck === 0, 'reset clears the model hooks');
  // a hit ends the glide in the air: the landing waits until he is down
  ok(s.activate(8), 're-activates');
  for (let i = 0; i < 90; i++) { s.beforePlayer(dt); stepModel(E.player, dt); s.update(dt); }
  lands = 0;
  s.absorbHit({ position: new THREE.Vector3(0, 3, -2) });
  ok(lands === 0 && s._landPending, 'no landing while still in the air');
  for (let i = 0; i < 120; i++) { s.beforePlayer(dt); stepModel(E.player, dt); s.update(dt); }
  ok(lands === 1, 'landing on touchdown after a hit');
  s.reset();
}

// ---------------------------------------------------------------- Hello Kitty
{
  const model = createHelloKitty();
  const E = env(model);
  const s = new HelloKittySkill({ scene: E.scene, player: E.player, obstacles: E.obstacles, cameraRig: E.cameraRig });
  ok(s.activate(8), 'kitty activates');
  const dt = 1 / 60;
  let t = 0, feathers = 0, trail = false, bubbleSeen = false, twirlMin = 0;
  while (t < 9.5) {
    s.beforePlayer(dt); stepModel(E.player, dt); s.update(dt);
    t += dt;
    feathers = Math.max(feathers, s.flakes.used);
    trail = trail || s.trail.mesh.visible;
    if (Math.abs(t - 3) < dt / 2) s.absorbHit({ position: new THREE.Vector3(0, 3, -2) });
    if (s.bubble.visible) { bubbleSeen = true; ok(fin([s.bubble.scale.x, s.bubble.scale.y]), 'bubble finite'); }
    twirlMin = Math.min(twirlMin, model.root.rotation.y);
  }
  ok(feathers > 0, 'wings shed feathers');
  ok(trail, 'ribbons trailed');
  ok(bubbleSeen && !s.bubble.visible, 'bubble showed on the hit and popped');
  ok(!s.active && model.fx.twirl > 1, 'landing twirl ran');
  ok(twirlMin < -5 && Math.abs(model.root.rotation.y) < 1e-9, 'one full twirl, ends facing forward ' + twirlMin);
  s.reset();
  ok(!s.trail.mesh.visible && !s.bubble.visible && s.flakes.used === 0, 'kitty reset clears');
}

// ---------------------------------------------------------------- Raimi
{
  const model = createRaimi();
  const E = env(model);
  game.state.webCharges = 2;
  const s = createSpiderman2002Skill({ scene: E.scene, player: E.player, obstacles: E.obstacles, cameraRig: E.cameraRig });
  s.charges = 2;
  ok(s.activate(), 'raimi activates');
  ok(model.fx.mode === 1, 'draw pose on');
  const dt = 1 / 60;
  const root = E.scene.getObjectByName('skillSpiderman2002Root');
  const core = root.children[0].children[0];
  const base = new THREE.CylinderGeometry(1, 1, 1, 6, 8, true).translate(0, 0.5, 0).attributes.position.array;
  let bent = 0, pinch = 1, strands = false, modes = new Set(), t = 0;
  // hand positions are read from the real model's fists
  ok(!!model.fx.handL, 'left fist marker exists');
  E.player.gravityScale = 1;
  while (s.active && t < 5) {
    s.beforePlayer(dt);
    // tiny player physics for the arc
    if (!E.player.grounded || E.player.vy > 0) {
      E.player.vy -= 30 * (E.player.gravityScale ?? 1) * dt;
      E.player.y += E.player.vy * dt;
      if (E.player.y <= 0) { E.player.y = 0; E.player.grounded = true; E.player.vy = 0; } else E.player.grounded = false;
    }
    stepModel(E.player, dt);
    s.update(t, dt);
    t += dt;
    modes.add(model.fx.mode);
    if (s.phase === 'anticipation') {
      const a = core.geometry.attributes.position.array;
      let cx = 0, k = 0;
      for (let i = 0; i < a.length; i += 3) {
        if (Math.abs(base[i + 1] - 0.5) > 1e-6) continue; // the middle ring
        cx += a[i]; k++;
        if (Math.abs(base[i + 2]) > 0.5) pinch = Math.min(pinch, Math.abs(a[i + 2] / base[i + 2]));
      }
      bent = Math.max(bent, Math.abs(cx / k)); // ring centre pushed sideways = the wave
    }
    strands = strands || root.parent.children.some((c) => c.isMesh && c.visible && c.geometry.index && c.geometry.attributes.position.count === 56);
  }
  ok(!s.active, 'raimi arc finished ' + t);
  ok(bent > 0.5, 'lines hum as a standing wave (local units) ' + bent);
  ok(pinch < 0.65, 'lines thin in the middle under tension ' + pinch);
  ok(modes.has(1) && modes.has(2) && model.fx.mode === 0, 'draw -> flight -> off ' + [...modes]);
  ok(strands, 'web strands whip in flight');
  ok(fin(core.geometry.attributes.position.array), 'line vertices finite');
  // pose hooks: draw pose pushes both fists forward, launch pose throws the right fist up
  model.fx.mode = 1; model.fx.tension = 1; model.setState('web');
  for (let i = 0; i < 20; i++) model.update(1 / 60, 14);
  const hl = new THREE.Vector3(), hr = new THREE.Vector3();
  model.root.updateMatrixWorld(true);
  model.fx.handL.getWorldPosition(hl); model.hand.getWorldPosition(hr);
  ok(Math.abs(hl.x + hr.x) < 0.05 && Math.abs(hl.y - hr.y) < 0.05, 'draw pose holds both fists symmetric');
  model.fx.mode = 2; model.fx.brace = 0; model.setState('jump');
  for (let i = 0; i < 20; i++) model.update(1 / 60, 14);
  model.root.updateMatrixWorld(true);
  model.hand.getWorldPosition(hr); model.fx.handL.getWorldPosition(hl);
  ok(hr.y > hl.y + 0.3, 'launch pose: right fist up, left arm back');
  model.fx.mode = 0;
  s.reset();
}

console.log(`OK test-vfx-b: ${n} checks (Batman unfurl/pump/fold/landing, Kitty ribbons/feathers/bubble/twirl, Raimi tension/flight/poses)`);
