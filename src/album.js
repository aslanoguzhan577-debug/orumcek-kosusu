// Album owns achievement facts; shop alone writes money.
import { CONFIG } from './config.js';
import { emit, events } from './events.js';
import { creditCover, getCoverLedger } from './shop.js';
import { runNumber, validRunId } from './run-results.js';
import { DEATH_CAUSES } from './game.js';

const KEY = 'spidey.album.v1';
export const COVERS = CONFIG.album.covers.map(([issue, id, title, reward, goal, field, condition]) =>
  Object.freeze({ issue, id, title, reward, goal, field, condition }));
const COUNTERS = ['runs', 'earnedCoins', 'armour', 'venomCaught', 'bestRunCoins', 'bestCleanStartM',
  'bestDistanceM', 'maxMultiplier', 'completedSet', 'cleanVenom', 'cleanGoblin', 'dailyFinished', 'maxSeenLap'];
const SETS = {
  districts: ['midtown', 'chinatown', 'bridge', 'tunnel', 'neon', 'dawn'],
  specials: ['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther'],
  sights: ['ferry', 'dragon', 'night', 'snow'],
  unlocked: COVERS.map(c => c.issue),
};
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (v, key) => object(v) && Object.hasOwn(v, key) ? v[key] : undefined;

export function validateAlbum(raw) {
  const s = object(raw) && raw.v === 1 ? raw : {};
  const counters = {};
  for (const key of COUNTERS) counters[key] = runNumber(own(own(s, 'counters'), key));
  const out = { v: 1, counters, runSeq: runNumber(own(s, 'runSeq')), pendingRun: null };
  for (const key of Object.keys(SETS)) out[key] = SETS[key].filter(id => Array.isArray(own(s, key)) && s[key].includes(id));
  // R7: issue -> hero worn when the cover was earned; whitelisted keys and ids only.
  out.heroes = {};
  const heroes = own(s, 'heroes');
  for (const id of SETS.unlocked) { const h = own(heroes, String(id)); if (CONFIG.album.heroes.includes(h)) out.heroes[id] = h; }
  const p = own(s, 'pendingRun');
  if (object(p) && validRunId(p.id) && ['finished', 'abandoned'].includes(p.status)) out.pendingRun = p;
  return out;
}

export function mergeAlbum(a, b) {
  a = validateAlbum(a); b = validateAlbum(b);
  for (const key of COUNTERS) a.counters[key] = Math.max(a.counters[key], b.counters[key]);
  for (const key of Object.keys(SETS)) a[key] = SETS[key].filter(id => a[key].includes(id) || b[key].includes(id));
  a.runSeq = Math.max(a.runSeq, b.runSeq);
  a.heroes = { ...b.heroes, ...a.heroes }; // the first recorded hero of a cover stays
  if (b.pendingRun) {
    const old = a.pendingRun;
    if (!old || old.id === b.pendingRun.id || !old.id.startsWith('v1:') || !b.pendingRun.id.startsWith('v1:')
      || Number(b.pendingRun.id.slice(3)) > Number(old.id.slice(3))) {
      a.pendingRun = { ...b.pendingRun };
      if (old?.id === b.pendingRun.id && old.albumApplied === true) a.pendingRun.albumApplied = true;
    }
  }
  return a;
}

export function coverProgress(state, issue) {
  const c = Number.isInteger(issue) ? COVERS[issue - 1] : null;
  if (!c || c.issue !== issue) return 0;
  const n = c.field === 'districts' || c.field === 'specials' ? state[c.field].length
    : SETS.sights.includes(c.field) ? Number(state.sights.includes(c.field)) : runNumber(state.counters[c.field]);
  return Math.min(c.goal, n);
}

export function coverEligible(state, issue) {
  const c = Number.isInteger(issue) ? COVERS[issue - 1] : null;
  return !!c && c.issue === issue && coverProgress(state, issue) >= c.goal && (c.id !== 'snow' || state.sights.includes('snow'));
}

const TARGET_UNITS = { bestDistanceM: 'm', bestCleanStartM: 'm', bestRunCoins: 'ALTIN', earnedCoins: 'ALTIN', maxSeenLap: 'TUR' };
// R7: during a run the worn hero, at menu time or migration the selected one.
let heroOf = null;
function currentHero() {
  let skin = heroOf?.();
  if (!CONFIG.album.heroes.includes(skin)) try { skin = localStorage.getItem('spidey.skin'); } catch { skin = null; }
  return CONFIG.album.heroes.includes(skin) ? skin : 'spider';
}
export const coverHero = (state, issue) => state.heroes?.[issue] || 'spider';

let memory = validateAlbum(null), loaded = false, future = false, failed = false, migrated = false, readable = true;
function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function refresh() {
  let text, raw = null;
  try { text = localStorage.getItem(KEY); readable = true; }
  catch { readable = false; failed = true; loaded = true; return; }
  try { raw = JSON.parse(text); } catch { /* malformed JSON is an empty v1 */ }
  future = object(raw) && typeof raw.v === 'number' && raw.v > 1;
  memory = mergeAlbum(raw, memory);
  loaded = true;
}
function persist() {
  refresh(); // another tab's higher counters/unlocks survive a smaller local update
  if (future || !readable) return false;
  try {
    const text = JSON.stringify(memory);
    if (localStorage.getItem(KEY) !== text) localStorage.setItem(KEY, text);
    failed = false;
    return true;
  }
  catch { failed = true; return false; }
}

export function getAlbum() {
  if (!loaded) refresh();
  return validateAlbum(memory);
}

export function albumStatus() {
  const ledger = getCoverLedger();
  return {
    migrated, memoryOnly: future || failed || ledger.writeFailed,
    message: future ? 'BU KAYIT DAHA YENİ BİR SÜRÜME AİT.'
      : failed || ledger.writeFailed ? 'KAYIT CİHAZA YAZILAMADI.' : migrated ? 'ESKİ SAYILAR BULUNDU!' : '',
    pendingRewards: memory.unlocked.filter(id => !ledger.durable.includes(id)),
  };
}

export function updateAlbum(facts = {}, runId = null) {
  if (!loaded) refresh();
  memory = mergeAlbum(memory, facts);
  memory.unlocked = SETS.unlocked.filter(id => memory.unlocked.includes(id) || getCoverLedger().paid.includes(id));
  const added = [];
  for (const c of COVERS) if (!memory.unlocked.includes(c.issue) && coverEligible(memory, c.issue)) {
    memory.unlocked.push(c.issue); added.push(c.issue);
    memory.heroes[c.issue] ||= currentHero();
  }
  persist(); // durable intent precedes credit; the wallet ledger recovers a failed album write
  const ledger = getCoverLedger();
  for (const id of memory.unlocked) if (!ledger.durable.includes(id)) creditCover(id, COVERS[id - 1].reward);
  for (const issue of added) emit('coverUnlock', { issue, reward: COVERS[issue - 1].reward, runId });
  return added;
}

export function commitAlbum(result) {
  if (!result || !validRunId(result.id) || !['finished', 'abandoned'].includes(result.status)) return [];
  refresh();
  const p = memory.pendingRun;
  if (p && p.id.startsWith('v1:') && result.id.startsWith('v1:') && Number(result.id.slice(3)) < Number(p.id.slice(3))) return [];
  if (p?.albumApplied === true && (p.id === result.id || (p.id.startsWith('v1:') && result.id.startsWith('v1:')
    && Number(result.id.slice(3)) <= Number(p.id.slice(3))))) { updateAlbum(); return []; }
  const counters = { ...memory.counters };
  counters.earnedCoins = runNumber(counters.earnedCoins + runNumber(result.coins));
  counters.bestDistanceM = Math.max(counters.bestDistanceM, runNumber(result.distance));
  counters.bestRunCoins = Math.max(counters.bestRunCoins, runNumber(result.coins));
  counters.maxMultiplier = Math.max(counters.maxMultiplier, runNumber(result.multiplierPeak));
  if (result.status === 'finished' && typeof result.cause === 'string' && Object.hasOwn(DEATH_CAUSES, result.cause)) {
    counters.runs = runNumber(counters.runs + 1);
    if (result.cause === 'venom' || result.cause === 'venomEvent') counters.venomCaught = runNumber(counters.venomCaught + 1);
    if (result.course?.kind === 'daily') counters.dailyFinished = runNumber(counters.dailyFinished + 1);
  }
  memory.pendingRun = { ...result, albumApplied: true };
  return updateAlbum({ v: 1, counters }, result.id);
}

export function initAlbum(level = 0, base = 1, game) {
  refresh();
  const counters = { completedSet: runNumber(level), maxMultiplier: runNumber(base) };
  const old = read('spidey.scores');
  if (Array.isArray(old)) for (const row of old) {
    if (!object(row) || typeof row.s !== 'number' || !Number.isFinite(row.s) || row.s < 0) continue;
    counters.runs = 1;
    counters.bestDistanceM = Math.max(counters.bestDistanceM || 0, runNumber(row.d), runNumber(row.distance));
  }
  const records = read('spidey.records.v1');
  if (object(records) && records.v === 1) counters.bestDistanceM = Math.max(counters.bestDistanceM || 0, runNumber(records.bestDistanceM));
  const before = memory.unlocked.slice();
  updateAlbum({ v: 1, counters });
  migrated ||= memory.unlocked.some(id => !before.includes(id));
  const p = memory.pendingRun;
  if (p && p.albumApplied !== true) commitAlbum(p);
  if (game) return bindRun(game);
}

function bindRun(game) {
  heroOf = () => game.skin;
  let clean = true, peak = 0, armourActive = false;
  const playing = () => game.state.mode === 'running' && !game.state.intro && !game.halted && !game.state.runClosing;
  const measure = () => {
    const st = game.state;
    if (!st.runId || st.runFinalized) return;
    const c = memory.counters;
    c.bestDistanceM = Math.max(c.bestDistanceM, runNumber(st.distance));
    c.bestRunCoins = Math.max(c.bestRunCoins, runNumber(st.coins));
    peak = Math.max(peak, runNumber(st.multiplier));
    c.maxMultiplier = Math.max(c.maxMultiplier, peak);
    if (clean) c.bestCleanStartM = Math.max(c.bestCleanStartM, runNumber(st.distance));
    // Only a newly eligible cover needs storage/reward work in the frame loop.
    for (const cover of COVERS) if (!memory.unlocked.includes(cover.issue) && coverEligible(memory, cover.issue)) {
      updateAlbum({}, st.runId); break;
    }
  };
  events.addEventListener('stumble', () => { if (playing()) { measure(); clean = false; } });
  for (const name of ['coin', 'eventReward']) events.addEventListener(name, () => { if (playing()) measure(); });
  events.addEventListener('eventEnd', ({ detail: e }) => {
    if (!playing() || e.aborted !== false || e.clean !== true || e.hits !== 0) return;
    const field = e.kind === 'venom' ? 'cleanVenom' : e.kind === 'goblin' ? 'cleanGoblin' : null;
    if (field && !memory.counters[field]) updateAlbum({ v: 1, counters: { [field]: 1 } }, game.state.runId);
  });
  events.addEventListener('specialOn', ({ detail: e }) => {
    if (playing() && !e.quiet && SETS.specials.includes(e.mode) && !memory.specials.includes(e.mode))
      updateAlbum({ v: 1, specials: [e.mode] }, game.state.runId);
  });
  events.addEventListener('ironOn', ({ detail: e }) => {
    if (!playing() || e.quiet || !game.iron?.active || !(game.state.ironTime > 0) || armourActive) return;
    armourActive = true;
    updateAlbum({ v: 1, counters: { armour: runNumber(memory.counters.armour + 1) } }, game.state.runId);
  });
  events.addEventListener('ironOff', () => { armourActive = false; });
  events.addEventListener('missionSet', ({ detail: e }) => {
    if (playing()) updateAlbum({ v: 1, counters: { completedSet: runNumber(e.set - 1) } }, game.state.runId);
  });
  events.addEventListener('citySight', ({ detail: e }) => {
    if (playing() && SETS.sights.includes(e.id) && !memory.sights.includes(e.id)
      && (e.id !== 'snow' || e.lap === CONFIG.album.snowLap))
      updateAlbum({ v: 1, sights: [e.id] }, game.state.runId);
  });
  return {
    commit: commitAlbum, measure,
    begin() { clean = true; peak = runNumber(game.state.multiplier); armourActive = false; },
    get peak() { return peak; },
    get runs() { return memory.counters.runs; },
    // Measurable covers for the last page's target (priority 2: locked cover >= .75).
    covers: () => COVERS.map(c => ({ issue: c.issue, title: c.title, goal: c.goal, progress: coverProgress(memory, c.issue),
      unlocked: memory.unlocked.includes(c.issue), unit: TARGET_UNITS[c.field] || '' })), // finished runs before this run's commit (R2 cry, copy variant)
    visit(id, lap) {
      if (!playing() || !SETS.districts.includes(id)) return;
      if (!memory.districts.includes(id) || lap > memory.counters.maxSeenLap)
        updateAlbum({ v: 1, districts: [id], counters: { maxSeenLap: runNumber(lap) } }, game.state.runId);
    },
  };
}

events.addEventListener('pause', () => { if (loaded) updateAlbum(); });
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden && loaded) updateAlbum();
});
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { if (loaded) updateAlbum(); });
  window.addEventListener('storage', e => { if (e.key === KEY && loaded) updateAlbum(); });
}
