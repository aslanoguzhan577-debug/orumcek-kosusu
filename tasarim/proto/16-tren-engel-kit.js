// tasarim/proto/16-tren-engel-kit.js — stage 16 phone prototype on top of the real game, not game code.
// Runs INSIDE the framed game page (16-tren-engel.html; every storage write stays in memory).
// It swaps the geometry + material of the game's ONE 'wagon' InstancedMesh (so draw calls stay
// the same) and feeds a per-car aCar attribute: livery, route colour, moving or parked.
// Collision parts, sizes, lanes and timings are untouched: only art.add('wagon') is wrapped.
import * as THREE from 'three';
import { game } from '../../src/game.js';
import { buildCar, trainMaterial, livery, STYLES } from './16-tren-engel-art.js';

export const PHASES = { GÜN: 600, AKŞAM: 3000, GECE: 4400 };
const NIGHT = { GÜN: 0, AKŞAM: 0.5, GECE: 1 };
export const K = { style: 'A', phase: 'GÜN', after: true, frozen: false, watch: true, installed: false, old: null };
const U = { uNight: { value: 0 } };
let seedN = 1, mat = null;

function apply() {
  const k = game.obstacles.art.kinds.wagon, cap = k.capacity;
  if (!K.after) { k.mesh.geometry = K.old.geometry; k.outline.geometry = K.old.outline; k.mesh.material = K.old.material; return; }
  const shape = buildCar(K.style);
  shape.geometry.setAttribute('aCar', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
  if (k.mesh.geometry !== K.old.geometry) { k.mesh.geometry.dispose(); k.outline.geometry.dispose(); }
  k.mesh.geometry = shape.geometry; k.outline.geometry = shape.outline; k.mesh.material = mat;
  if (K.frozen) game.obstacles._draw(); // a still scene would keep the fresh aCar at zero (every car steel / blue)
}

export function install() {
  if (K.installed) return K;
  const O = game.obstacles, art = O.art, k = art.kinds.wagon;
  K.old = { geometry: k.mesh.geometry, outline: k.outline.geometry, material: k.mesh.material };
  mat = trainMaterial(art.obstacleMaterial, U);
  // each new train gets its own seed and a per-car visual tag (the shared shape arrays stay as they are)
  const addOb = O._addObstacle.bind(O);
  O._addObstacle = (desc, z, speed) => {
    const o = addOb(desc, z, speed);
    if (o.visuals.some((v) => v.art === 'wagon')) {
      const seed = seedN++;
      o.visuals = o.visuals.map((v, i) => (v.art === 'wagon' ? { art: 'wagon', f: v.f, car: i, seed, moving: speed > 0 } : v));
    }
    return o;
  };
  // obstacles.js calls art.add(vis.art, x, 0, z, color); visuals are walked in order, so remember the last one
  const add = art.add.bind(art), m = new THREE.Matrix4();
  let cur = null;
  art.add = (kind, x, y, z, color) => {
    if (kind !== 'wagon' || !K.after) return add(kind, x, y, z, color);
    const v = cur && cur.shift();
    const a = k.mesh.geometry.getAttribute('aCar');
    if (a && k.n < k.capacity) {
      const [b, l, mv] = v ? livery(K.style, v.seed, v.car, v.moving) : [0, 0, 0];
      a.setXYZW(k.n, b, l, mv, 0); a.needsUpdate = true;
    }
    k.add(m.makeTranslation(x, y, z));
  };
  // before each art pass, queue the wagon visuals of the active obstacles in the order obstacles.js walks them
  const begin = art.begin.bind(art);
  art.begin = () => { begin(); cur = []; for (const o of O.active) for (const v of o.visuals) if (v.art === 'wagon') cur.push(v); };
  const update = game.update.bind(game);
  game.update = (dt) => { if (!K.frozen) update(dt); };
  const dc = game.city.dayCycle, dcUpdate = dc.update.bind(dc);
  dc.update = (d) => dcUpdate(PHASES[K.phase] ?? d);
  K.installed = true;
  apply();
  return K;
}
export function setStyle(s) { K.style = s; apply(); }
export function setAfter(on) { K.after = on; apply(); }
export function setFrozen(on) { K.frozen = on; }
export function setPhase(name) { K.phase = name; U.uNight.value = NIGHT[name]; game.city.dayCycle.update(0); }
// VİTRİN: freeze, hold the camera rig, and look at the next train from the front three-quarter side
let showI = 0; // only trains within 60 m: the camera is not bent by curve.js, far trains would sit off to the side
export function showcase(on) {
  const rig = game.cameraRig, cam = game.camera;
  if (!rig.__u) rig.__u = rig.update;
  if (!on) { rig.update = rig.__u; K.frozen = false; return null; }
  K.frozen = true; rig.update = () => {};
  const trains = game.obstacles.active.filter((o) => o.z < 0 && o.z > -60 && o.visuals.some((v) => v.art === 'wagon')).sort((a, b) => b.z - a.z);
  if (!trains.length) return null;
  const o = trains[showI++ % trains.length], z0 = o.z - o.visuals.find((v) => v.art === 'wagon').f, side = o.x > 0 ? -1 : 1;
  cam.position.set(o.x + side * 3.4, 2.3, z0 + 3.2); cam.lookAt(o.x, 1.5, z0 - 3.5); cam.updateMatrixWorld();
  return { moving: o.speed > 0, z: Math.round(z0) };
}
export const styleName = (s) => `${s} · ${STYLES[s].name}`;
// watch mode: a run with no collisions (storage writes of the framed game stay in memory)
export function watchTick() {
  if (!K.watch) return;
  const m = game.state.mode;
  if (m === 'menu') game.start(); else if (m === 'over') game.restart();
  if (game.state.mode === 'running') { game.obstacles.grace(1e9); if (game.state.intro) game.intro.skip(); }
}
export function stats() {
  const i = game.renderer.info;
  return { calls: i.render.calls, triangles: i.render.triangles };
}
