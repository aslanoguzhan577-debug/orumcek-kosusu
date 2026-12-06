// tasarim/proto/16-engeller-kit.js — stage 16 obstacle prototype on top of the real game, not game code.
// Runs INSIDE the framed game page (16-engeller.html; every storage write of that frame stays in memory).
//   STİL / İŞARET: rebuild the 16-engeller-art.js geometries and put them into the game's existing
//   obstacle InstancedMeshes (mesh.geometry + its outline). No mesh, material or texture is added:
//   draw calls +0, texture memory +0. Colliders live in obstacles.js and are not touched.
//   VİTRİN: freeze the run and show ONE obstacle type in the middle lane, close up.
//   GÜN / AKŞAM / GECE: the game's own day cycle at 600 / 3000 / 4400 m.
import { game } from '../../src/game.js';
import { events } from '../../src/events.js';
import { laneX } from '../../src/world.js';
import { buildAll } from './16-engeller-art.js';

export const PHASES = { GÜN: 600, AKŞAM: 3000, GECE: 4400 };
export const SHOW = ['low', 'high', 'car', 'ramp', 'gap', 'gate', 'girder'];
export const SHOW_NAMES = { low: 'Alçak bariyer (ZIPLA)', high: 'Tabela (KAY)', car: 'Araba (ŞERİT)', ramp: 'Rampa (TIRMAN)',
  gap: 'Ray boşluğu (ZIPLA)', gate: 'Sinyal kapısı (KAY)', girder: 'Kiriş (ŞERİT)' };
export const K = { opts: { style: 'A', sign: 'B' }, watch: true, frozen: false, show: null, installed: false, ms: 0, orig: null };

const kinds = () => game.obstacles.art.kinds;
function put(built) {
  const ks = kinds();
  for (const k in built) {
    const kind = ks[k], b = built[k];
    if (kind.mesh.geometry !== K.orig[k].g) kind.mesh.geometry.dispose();
    kind.mesh.geometry = b.geometry;
    if (kind.outline && b.outline) {
      if (kind.outline.geometry !== K.orig[k].o) kind.outline.geometry.dispose();
      kind.outline.geometry = b.outline;
    }
  }
}
export function apply() {
  const t0 = performance.now();
  put(buildAll(K.opts));
  return (K.ms = performance.now() - t0);
}
export function restoreOriginal() {      // "OYUN" look: the game's own geometry, for side-by-side
  const ks = kinds();
  for (const k in K.orig) {
    const kind = ks[k], original = K.orig[k];
    if (kind.mesh.geometry !== original.g) kind.mesh.geometry.dispose();
    kind.mesh.geometry = original.g;
    if (kind.outline) {
      if (kind.outline.geometry !== original.o) kind.outline.geometry.dispose();
      kind.outline.geometry = original.o;
    }
  }
}

// one obstacle, middle lane, ~10 m ahead; rows (gap/gate/girder) a little further so the whole row fits
function drawShow() {
  const art = game.obstacles.art, z = ['gap', 'gate', 'girder'].includes(K.show) ? -16 : -9;
  art.begin();
  if (K.show === 'gap') art.addRow('gap', z, 5, 0, 1);
  else if (K.show === 'gate') art.addRow('gate', z, 0, 0, 2.0);
  else if (K.show === 'girder') art.addRow('girder', z, 0, 1, 0.6);
  else art.add(K.show, laneX(1), 0, z, 0);
  art.end(performance.now() / 1000);
}

export function install() {
  if (K.installed) return K;
  const ks = kinds();
  K.orig = {};
  for (const k of ['low', 'high', 'taxi', 'coupe', 'pickupTruck', 'ramp', 'gapEnds', 'gateFrame', 'gateShutter', 'girderBeam']) K.orig[k] = { g: ks[k].mesh.geometry, o: ks[k].outline?.geometry };
  const update = game.update.bind(game);
  game.update = (dt) => { if (!K.frozen) update(dt); else if (K.show) drawShow(); };
  for (const e of ['start', 'menu', 'gameover']) events.addEventListener(e, () => setTimeout(() => game.city?.dayCycle.update(PHASES[K.phase]), 0));
  const dc = game.city.dayCycle, dcUpdate = dc.update.bind(dc);
  dc.update = (d) => dcUpdate(PHASES[K.phase] ?? d);
  K.phase = 'GÜN';
  K.installed = true;
  apply();
  return K;
}
export function setPhase(name) { K.phase = name; game.city.dayCycle.update(PHASES[name]); }
// style 'OYUN' = the game's own look (side-by-side); a sign pick while on it is kept for later
export function setOpt(key, val) {
  K.opts[key] = val;
  if (K.opts.style === 'OYUN') return restoreOriginal(), 0;
  return apply();
}
export function setFrozen(on) { K.frozen = on; if (!on) K.show = null; }
export function setShow(kind) { K.show = kind; K.frozen = !!kind; if (kind) drawShow(); }

// watch mode: keep a run going with no collisions (all storage writes of the framed game stay in memory)
export function watchTick() {
  if (!K.watch) return;
  const m = game.state.mode;
  if (m === 'menu') game.start(); else if (m === 'over') game.restart();
  if (game.state.mode === 'running') { game.obstacles.grace(1e9); if (game.state.intro) game.intro.skip(); }
}
export function stats() {
  const i = game.renderer.info;
  return { calls: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures, buildMs: Math.round(K.ms) };
}
