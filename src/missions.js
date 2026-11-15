// missions.js (PLAN.md 10) — three missions make one set; finishing a set raises the score
// multiplier base by 1, permanently (x30 at most). Progress is counted from the event bus only,
// never from the game's own logic; the save (spidey.missions) is written when a mission completes
// and when a run ends (game over, pause, the next run, a hidden or closed page), not every frame. A broken or stale save starts over at set 1.
//
// Set N is picked from the seed N, so every player sees the same missions in the same order.
// "Tek koşuda" (onerun) missions start over at every run start unless already finished.
//
// makeSet / count / reach / completeSet are pure (plain objects in and out) so that
// tools/test-skills.mjs can drive them in node without a browser.

import { game } from './game.js';
import { emit, events } from './events.js';
import { createRng } from './patterns.js';
import { pendingRun } from './run-results.js';
import { initAlbum, commitAlbum } from './album.js';

const KEY = 'spidey.missions';
const PER_SET = 3;
const MAX_BASE = 30;

// goal = base + growth * (set - 1), never above `max` (a goal that one run could not reach would
// block the whole set: all three have to finish).
export const MISSION_POOL = [
  { id: 'coins',     text: '{n} altın topla',                    base: 50,   growth: 25 },
  { id: 'coinsRun',  text: 'Tek koşuda {n} altın topla',         base: 25,   growth: 10, onerun: true },
  { id: 'jump',      text: '{n} kez zıpla',                      base: 30,   growth: 15 },
  { id: 'jumpRun',   text: 'Tek koşuda {n} kez zıpla',           base: 12,   growth: 6,  onerun: true },
  { id: 'slide',     text: '{n} kez kay',                        base: 15,   growth: 8 },
  { id: 'lane',      text: '{n} kez şerit değiştir',             base: 25,   growth: 12 },
  { id: 'web',       text: '{n} kez ağ at',                      base: 10,   growth: 5 },
  { id: 'swing',     text: '{n} kez ağla salın',                 base: 2,    growth: 1,  max: 5 },
  { id: 'powerup',   text: '{n} güç topla',                      base: 4,    growth: 2 },
  { id: 'magnet',    text: '{n} mıknatıs topla',                 base: 2,    growth: 1,  max: 5 },
  { id: 'bugle',     text: '{n} Bugle Manşeti topla',            base: 2,    growth: 1,  max: 5 },
  { id: 'decoy',     text: '{n} Ağ Kuklası topla',               base: 1,    growth: 1,  max: 5 },
  { id: 'wall',      text: 'Duvarda {n} m koş',                  base: 20,   growth: 10, onerun: true, max: 120 },
  { id: 'tracer',    text: 'Örümcek İzi ile {n} kez çarpan kazan', base: 1,   growth: 1,  max: 6 },
  { id: 'sense',     text: 'Örümcek hissiyle {n} kez kaç',        base: 4,    growth: 3 },
  { id: 'iron',      text: 'Iron Spider ile {n} kez kurtul',      base: 3,    growth: 2 },
  { id: 'scoreRun',  text: 'Tek koşuda {n} puan yap',            base: 1200, growth: 600, onerun: true },
  { id: 'noStumble', text: 'Tökezlemeden {n} m koş',             base: 300,  growth: 150, onerun: true },
  { id: 'noCoins',   text: 'Altın toplamadan {n} puan yap',      base: 700,  growth: 350, onerun: true },
  { id: 'gapJump',    text: '{n} ray yarığından atla',            base: 3, growth: 2, max: 20 },
  { id: 'gateSlide',  text: '{n} sinyal kapısının altından kay',   base: 2, growth: 2, max: 16 },
  { id: 'girderPass', text: '{n} vinç kirişinden sıyrıl',          base: 1, growth: 1, max: 8 },
  { id: 'venomDodge', text: "Venom'un {n} hamlesinden kaç",       base: 4, growth: 3, max: 30 },
  { id: 'goblinDodge', text: "Yeşil Cin'in {n} bombasından kaç",  base: 3, growth: 2, max: 20 },
  { id: 'eventClean', text: '{n} baskını hasarsız atlat',          base: 1, growth: 1, max: 4 },
];

const BY_ID = new Map(MISSION_POOL.map((d) => [d.id, d]));

export function missionText(id, goal) {
  const def = BY_ID.get(id);
  return def ? def.text.replace('{n}', String(goal)) : '';
}

export function goalFor(def, set) {
  const growing = def.base + def.growth * (set - 1);
  return def.max === undefined ? growing : Math.min(def.max, growing);
}

export function makeSet(set) {
  const rng = createRng(set * 7919);
  const pool = MISSION_POOL.slice();
  for (let i = pool.length - 1; i > 0; i--) { // Fisher-Yates
    const j = Math.floor(rng() * (i + 1));
    const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
  }
  return pool.slice(0, PER_SET).map((def) => ({ id: def.id, goal: goalFor(def, set), progress: 0, done: false }));
}

function finish(it) {
  it.progress = it.goal;
  it.done = true;
  return it;
}

// One counted event (a coin, a jump ...). Returns the items that just completed.
export function count(items, id, by = 1) {
  const done = [];
  for (const it of items) {
    if (it.id !== id || it.done) continue;
    it.progress = Math.min(it.goal, Math.max(0, it.progress + by));
    if (it.progress >= it.goal) done.push(finish(it));
  }
  return done;
}

// A measured value (the run's score, metres since the last stumble ...). It may fall back to 0:
// that is how a "tek koşuda" value mission is lost mid-run. Returns the items that just completed.
export function reach(items, id, value) {
  const done = [];
  for (const it of items) {
    if (it.id !== id || it.done) continue;
    it.progress = Math.min(it.goal, Math.max(0, Math.floor(value)));
    if (it.progress >= it.goal) done.push(finish(it));
  }
  return done;
}

// All three done -> next set, level +1 (base = 1 + level, never above MAX_BASE).
// Returns { set, multiplier } or null while the set is still open.
export function completeSet(save) {
  if (!save.items.length || !save.items.every((it) => it.done)) return null;
  save.level = Math.min(save.level + 1, MAX_BASE - 1);
  save.set += 1;
  save.items = makeSet(save.set);
  return { set: save.set, multiplier: 1 + save.level };
}

function defaults() {
  return { set: 1, level: 0, items: makeSet(1) };
}

// null = broken save (bad numbers). Invalid mission records keep set + level, new missions.
function load(source) {
  try {
    const s = source === undefined ? JSON.parse(localStorage.getItem(KEY)) : source;
    if (!Number.isInteger(s.set) || s.set < 1) return null;
    if (!Number.isInteger(s.level) || s.level < 0 || s.level > s.set - 1) return null;
    const stale = () => ({ set: s.set, level: Math.min(s.level, MAX_BASE - 1), items: makeSet(s.set) });
    if (!Array.isArray(s.items) || s.items.length !== PER_SET) return stale();
    const items = [];
    for (let i = 0; i < PER_SET; i++) {
      const got = s.items[i];
      const def = got && BY_ID.get(got.id);
      if (!def || items.some((it) => it.id === got.id) || got.goal !== goalFor(def, s.set)) return stale();
      const progress = Number(got.progress);
      if (!Number.isFinite(progress) || progress < 0) return null;
      items.push({
        id: got.id,
        goal: got.goal,
        progress: Math.floor(Math.min(got.goal, progress)),
        done: Boolean(got.done) || progress >= got.goal,
      });
    }
    return { set: s.set, level: Math.min(s.level, MAX_BASE - 1), items };
  } catch (e) { return null; }
}

export const missions = load() || defaults();
const recovered = load(pendingRun()?.missionState || null);
if (recovered) {
  if (recovered.set > missions.set) {
    missions.set = recovered.set;
    missions.items = recovered.items;
  } else if (recovered.set === missions.set) {
    for (const it of missions.items) {
      const old = recovered.items.find(old => old.id === it.id && old.goal === it.goal);
      if (old) { it.progress = Math.max(it.progress, old.progress); it.done ||= old.done; }
    }
  }
  missions.level = Math.max(missions.level, recovered.level);
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(missions)); } catch (e) { /* private mode etc. */ }
}

function applyBase() {
  game.mult.base = Math.min(MAX_BASE, 1 + missions.level);
}

let runItems = [];
function capture() {
  for (const it of missions.items) {
    let row;
    for (const saved of runItems) if (saved.set === missions.set && saved.id === it.id) { row = saved; break; }
    if (!row) {
      row = { set: missions.set, id: it.id, goal: it.goal, start: it.progress, end: it.progress, done: it.done };
      runItems.push(row);
    }
    row.end = it.progress;
    row.done = row.done || it.done;
  }
}

function measure() {
  const st = game.state;
  const items = missions.items;
  for (const it of items) {
    const read = MEASURED[it.id];
    if (!read || it.done) continue;
    const v = read(st);
    if (Math.floor(v) === it.progress) continue;
    const done = reach(items, it.id, v);
    if (done.length) onDone(done);
  }
  capture();
}

game.runMissions = {
  begin() { runItems = []; capture(); },
  measure,
  snapshot() { capture(); return runItems.map(row => ({ ...row })); },
  state() { return { ...missions, items: missions.items.map(it => ({ ...it })) }; },
  text: missionText,
  persist,
};

function onDone(done) {
  capture(); // the completed set must survive completeSet replacing its items
  for (const it of done) emit('missionDone', { id: it.id, text: missionText(it.id, it.goal) });
  const up = completeSet(missions);
  capture();
  applyBase();
  persist();
  if (up) emit('missionSet', up);
}

function bump(ids, by) {
  capture();
  const items = missions.items; // the whole event counts into the set that is open now
  const done = [];
  for (const id of ids) done.push(...count(items, id, by));
  if (done.length) onDone(done);
}

// Which missions each event feeds.
const COUNTED = {
  coin: ['coins', 'coinsRun'],
  jump: ['jump', 'jumpRun'],
  slide: ['slide'],
  lane: ['lane'],
  web: ['web'],
  swingOn: ['swing'],
  decoyOn: ['decoy'],                 // the pickup itself: a real bait needs Venom near, so it could stay unreachably rare
  tracerStep: ['tracer'],
  senseDodge: ['sense'],
  ironSave: ['iron'],
};
for (const name in COUNTED) events.addEventListener(name, () => bump(COUNTED[name], 1));

// Every pickup is a power-up; the magnet and the bugle ones are also their own mission.
events.addEventListener('pickup', (e) => {
  const ids = ['powerup'];
  const type = e.detail && e.detail.type;
  if (type === 'magnet' || type === 'bugle') ids.push(type);
  bump(ids, 1);
});

events.addEventListener('rowPass', (e) => {
  const id = { gap: 'gapJump', gate: 'gateSlide', girder: 'girderPass' }[e.detail?.type];
  if (id) bump([id], 1);
});
events.addEventListener('eventDodge', (e) => {
  const id = { venom: 'venomDodge', goblin: 'goblinDodge' }[e.detail?.kind];
  if (id) bump([id], 1);
});
events.addEventListener('eventEnd', (e) => {
  if (e.detail?.clean && !e.detail.aborted) bump(['eventClean'], 1);
});

// The run-value missions are measured every frame (no events carry them); a stumble restarts
// the "tökezlemeden" stretch, a coin voids the "altın toplamadan" run.
let stumbleAt = 0;
const MEASURED = {
  scoreRun: (st) => st.score,
  noStumble: (st) => st.distance - stumbleAt,
  noCoins: (st) => (st.coins > 0 ? 0 : st.score),
  wall: (st) => st.wallMetres,          // metres spent on a wall this run (powerups/wall.js)
};

events.addEventListener('stumble', () => { stumbleAt = game.state.distance; });
events.addEventListener('gameover', persist);
events.addEventListener('pause', persist);
// Every way a run ends writes the save: gameover, pause, the next run / menu (reset() below) and a
// page that is hidden or closed. The game also flushes after its final score calculation.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', persist);

applyBase();
game.album = initAlbum(missions.level, game.mult.base, game) || { commit: commitAlbum };

game.addSystem({
  reset() {
    persist();          // the run that just ended: keep what it earned before the counters reset
    stumbleAt = 0;
    for (const it of missions.items) if (!it.done && BY_ID.get(it.id).onerun) it.progress = 0;
  },
  update() {
    if (!game._updating) measure(); // in a real frame, measure after the score formula
  },
});
