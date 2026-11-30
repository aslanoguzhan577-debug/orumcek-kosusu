// tasarim/proto/15-binalar-kit.js — stage 15 phone prototype on top of the real game, not game code.
// The facades themselves live in src/ (city-tex.js painters + facadeHook2, city.js buildVariant);
// this kit only switches what the owner picks on the phone. It runs INSIDE the game page
// (15-binalar.html frames the game; every storage write of that frame stays in memory):
//   RENK / TAÇ: repaint the two Midtown atlases into the game's own DataTextures and rebuild the
//   12 variants with the game's buildVariant (anchors and footprints do not move);
//   IŞIK: sheen / weathering uniforms + repaint (window depth is painted);
//   GÜN / AKŞAM / GECE: the game's own light at 600 / 3000 / 4400 m; the street stays Midtown.
import { game } from '../../src/game.js';
import { CONFIG } from '../../src/config.js';
import { events } from '../../src/events.js';
import { buildVariant } from '../../src/city.js';
import { LIGHTS, paintFacadePixels } from '../../src/city-tex.js';

export const PHASES = { GÜN: 600, AKŞAM: 3000, GECE: 4400 };
export const K = { street: true, phase: 'GÜN', opts: { ...CONFIG.city.facade }, watch: true, frozen: false, installed: false, ms: 0 };
const MID = { chunk: true, facade: 'midtown', dress: null, portal: null, anchors: { tabela: [], ads: [], bugle: [] } };
const rectOf = (i) => [(i % 4) * 512, Math.floor(i / 4) * 256, 512, 256];
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// after the game's own assign: keep the whole loop a Midtown street and show the current variants
function assign(seg) {
  const c = seg.city, city = game.city;
  if (!c) return;
  if (K.street && (c.plan.facade !== 'midtown' || !c.plan.chunk || c.plan.dress || c.plan.portal)) {
    c.plan = MID; c.group.visible = true;
    c.dressPlain.visible = c.dressGlow.visible = c.shellMesh.visible = false;
    if (c.portal) { c.portal.visible = false; c.portal = null; }
    for (const kind in city.boards) city.boards[kind].release(seg);
    city.bridgeClamps.release(seg);
    for (const a of c.anchors) city.boards.bugle.take(seg, a, rectOf(seg.serial % 8), 2048, 1024);
  }
  c.facade.geometry = city.variants[c.variant].facade;
  c.plain.geometry = city.variants[c.variant].plain;
  c.facade.material = city.facades.midtown;
}
export function redress() {
  if (!game.city) return;
  for (const seg of game.world.segments) assign(seg);
  game.city.bridgeClamps.update();
  for (const k in game.city.boards) game.city.boards[k].update();
}

function repaint() {
  const t0 = performance.now(), A = game.city.atlases;
  const px = paintFacadePixels(K.opts, canvas, CONFIG.city.texScale);
  A.midtown.image.data.set(px.day.data); A.midtownGlow.image.data.set(px.glow.data);
  A.midtown.needsUpdate = A.midtownGlow.needsUpdate = true;
  return (K.ms = performance.now() - t0);
}
function rebuild() {
  const vs = game.city.variants;
  for (let i = 0; i < vs.length; i++) {
    const nv = buildVariant(i, K.opts);
    vs[i].facade.dispose(); vs[i].plain.dispose();
    vs[i].facade = nv.facade; vs[i].plain = nv.plain;
  }
}

export function install() {
  if (K.installed) return K;
  const city = game.city, sky = city.skyline.material.uniforms;
  // the street stays Midtown under the chosen light: wrap the day clock and the Chinatown dress
  const dc = city.dayCycle, dcUpdate = dc.update.bind(dc);
  dc.update = (d) => { dcUpdate(PHASES[K.phase] ?? d); sky.uCity.value = 1; };
  const ch = city.chinatown, chUpdate = ch.update.bind(ch);
  ch.update = (d, t) => chUpdate(K.street ? 100 : d, t);
  game.world.onRecycle(assign);
  const update = game.update.bind(game);
  game.update = (dt) => { if (!K.frozen) update(dt); };          // DUR: the owner inspects a still street
  for (const e of ['start', 'menu', 'gameover']) events.addEventListener(e, () => setTimeout(redress, 0));
  K.installed = true;
  redress(); dc.update(game.world.distance + city.cityShift);
  return K;
}
export function setFrozen(on) { K.frozen = on; }
export function setPhase(name) { K.phase = name; game.city.dayCycle.update(game.world.distance + game.city.cityShift); }
export function setOpt(key, val) {
  K.opts[key] = val;
  if (key === 'light') {
    const U = game.city.facadeUniforms, L = LIGHTS[val];
    U.uSheen.value = L.sheen; U.uWeather.value = L.weather;
  }
  const ms = repaint();
  if (key !== 'light') { rebuild(); redress(); }
  return ms;
}
// watch mode: keep a run going with no collisions (all storage writes of the framed game stay in memory)
export function watchTick() {
  if (!K.watch) return;
  const m = game.state.mode;
  if (m === 'menu') game.start(); else if (m === 'over') game.restart();
  if (game.state.mode === 'running') { game.obstacles.grace(1e9); if (game.state.intro) game.intro.skip(); }
}
export function stats() {
  const i = game.renderer.info;
  return { calls: i.render.calls, triangles: i.render.triangles, programs: i.programs?.length ?? 0, textures: i.memory.textures, paintMs: Math.round(K.ms) };
}
