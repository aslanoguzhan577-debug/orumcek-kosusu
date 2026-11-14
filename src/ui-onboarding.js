// 11.2 task 2 — pure onboarding scheduler (tasarim/11-2-anlati-kutusu.md).
// No DOM, no event bus, no game import. Driven by update(dt, state); enqueue accepts catalogue items.
// Fixed rules only: priorities/timings live in the catalogue and the constants below.

import { CATALOGUE } from './ui-onboarding-copy.js';

export const SEEN_KEY = 'spidey.seen';
export const GIFT_KEY = 'spidey.gifts';
export const GIFT_SKINS = ['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther'];

const ENTRY = 220, HOLD = 2500, EXIT = 160, GAP = 120;
export const TIMING = { ENTRY, HOLD, EXIT, GAP }; // the task 6 shell animates on the same clock
export const helpPageIndex = index => Math.max(0, Math.min(3, index));
export const helpSwipeStep = (dx, dy) => Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4 ? (dx < 0 ? 1 : -1) : 0;
const SEEN_MS = 1000, ROW_MS = 2400, REFILL_MS = 6000, MAX_PENDING = 8, MAX_ORDINARY = 4;
const isSafety = (item) => item.priority === 0;
const byPriority = (a, b) => a.priority - b.priority || a.seq - b.seq;

// Gift eligibility for task 3: only the eight special heroes, once per claimed skin.
export function giftEligible(skin, claimed) {
  return GIFT_SKINS.includes(skin) && !(claimed && claimed[skin] === 1);
}

// Task 5 ability button: one-line pill label + full name for aria (tasarim/11-2-kahraman.md).
export const ABILITY = {
  hulk: ['HULK EZER', 'Hulk ezer'], cap: ['KALKAN', 'Kalkan sörfü'], miles: ['VENOM GÜCÜ', 'Venom patlaması'],
  kitty: ['UÇAN KALP', 'Uçan kalp'], batman: ['PELERİN', 'Gece pelerini'], raimi: ['MANCINIK', 'Mancınık ağ'],
  ironman: ['TEK IŞIN', 'Tek ışın'], panther: ['VİBRANYUM', 'Vibranyum şoku'],
};

// Fixed priority: active (even with 0 stock) > blocked (locked, even with stock) > empty > ready.
export function pillState({ active, locked, charges }) {
  if (active) return 'active';
  if (locked) return 'blocked';
  return charges > 0 ? 'ready' : 'empty';
}

// p = { skin, active, zipping, locked, charges, cap, remaining, touch }; costumes are active only while zipping.
export function pillView(p) {
  const costume = !GIFT_SKINS.includes(p.skin);
  const state = pillState({ active: costume ? p.zipping : p.active, locked: p.locked, charges: p.charges });
  const [short, name] = costume ? ['AĞ', 'Ağ'] : ABILITY[p.skin];
  const stock = `${p.charges} / ${p.cap}`;
  const sec = Math.ceil(Math.max(0, p.remaining || 0));
  let count, aria;
  if (state === 'active') {
    count = costume ? 'AĞDA' : `AKTİF · ${sec} sn`; // a zip has no fixed clock: no invented seconds
    aria = costume ? 'Yetenek aktif, ağda' : `Yetenek aktif, ${sec} saniye kaldı`;
  } else if (state === 'blocked') {
    count = `BİRAZDAN · ${stock}`; aria = 'Şimdi kullanılamıyor';
  } else if (state === 'empty') {
    count = stock; aria = 'Şarj yok. Yoldan kartuş al veya marketten 75 altına doldur.';
  } else {
    count = `${stock} · ${p.touch ? 'DOKUN' : 'E'}`; aria = `${name}, ${p.charges} şarj. Kullan.`;
  }
  return { state, costume, short, count, aria };
}

// Tap routing: only ready spends (through tryActivate); empty explains, never spends or disables.
export const pillTap = (state) => (state === 'ready' ? 'use' : state === 'empty' ? 'explain' : 'none');

function readSeen(storage) {
  let raw = null;
  try { raw = storage.getItem(SEEN_KEY); } catch (e) { return {}; }
  let parsed;
  try { parsed = JSON.parse(raw); } catch (e) { return {}; }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const out = {};
  // Preserve every own string key (unknown 11.3/11.5 keys survive a write); lookup is whitelisted.
  for (const k of Object.keys(parsed)) out[k] = parsed[k];
  return out;
}

// Task 3 gift claims: same guarded shape as seen; null storage (node) and bad JSON ⇒ empty.
export function readGifts(storage) {
  let raw = null;
  try { raw = storage && storage.getItem(GIFT_KEY); } catch (e) { return {}; }
  let parsed;
  try { parsed = JSON.parse(raw); } catch (e) { return {}; }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const out = {};
  for (const k of Object.keys(parsed)) out[k] = parsed[k];
  return out;
}

export const GUIDANCE_IDS = ['control.lane', 'control.jump', 'control.slide', 'control.web', 'control.double', 'control.ability', 'power.flash', 'power.jet'];

export function createOnboarding({ storage, guidanceOnly = false }) {
  const ob = {
    seen: readSeen(storage),
    clock: 0,
    pending: [],
    active: null,
    seq: 0,
    ordinary: 0,
    lastRefill: -Infinity,
    state: { visible: false, running: false, intro: false, halted: false },
  };

  if (guidanceOnly) {
    const saved = ob.seen.guidance;
    ob.seen.guidance = {};
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const id of GUIDANCE_IDS) if (saved[id] === 1) ob.seen.guidance[id] = 1;
    }
  }
  const eligible = () => ob.state.visible && ob.state.running && !ob.state.intro && !ob.state.halted;
  ob.isSeen = (id) => guidanceOnly ? ob.seen.guidance?.[id] === 1 : !!CATALOGUE[id] && ob.seen[id] === 1;

  function writeSeen() {
    try { storage.setItem(SEEN_KEY, JSON.stringify(ob.seen)); } catch (e) { /* keep in-memory seen */ }
  }
  function markSeen(item) {
    item.marked = true;
    for (const id of item.seenIds) {
      if (guidanceOnly) (ob.seen.guidance ||= {})[id] = 1;
      else ob.seen[id] = 1;
    }
    writeSeen();
  }
  function valid(item) {
    if (item.expires != null && ob.clock >= item.expires) return false;
    if (item.context && !item.context(ob.state)) return false;
    return true;
  }
  function selectNext() {
    if (!ob.pending.length) { ob.active = null; return; }
    let kept = 0;
    for (let i = 0; i < ob.pending.length; i++) {
      const item = ob.pending[i];
      if (valid(item)) ob.pending[kept++] = item;
    }
    ob.pending.length = kept;
    if (!ob.pending.length) { ob.active = null; return; }
    ob.pending.sort(byPriority);
    const it = ob.pending.shift();
    it.elapsed = 0; it.seenHold = 0; it.marked = false;
    ob.active = it;
  }
  function requeueActive() {
    const a = ob.active;
    ob.active = null;
    if (a && a.priority !== 0 && valid(a)) { a.elapsed = 0; a.seenHold = 0; a.marked = false; ob.pending.push(a); }
  }

  ob.enqueue = (item) => {
    const id = item.id;
    if (guidanceOnly && !GUIDANCE_IDS.includes(id)) return false;
    const cat = CATALOGUE[id];
    if ((guidanceOnly || (cat && cat.firstTime)) && ob.isSeen(id)) return false;
    if (ob.active && ob.active.id === id) return false;
    if (ob.pending.some((p) => p.id === id)) return false;
    // A special launch (e.g. Raimi jump) or quiet VFX is not a control discovery.
    if (id.startsWith('control.') && (item.quiet || item.specialActive)) return false;
    // A row that already passed never replays its warning.
    if (cat && cat.rowWarn && item.context && !item.context(ob.state)) return false;

    const priority = cat ? cat.priority : (item.priority != null ? item.priority : 3);
    const firstTime = cat ? cat.firstTime : !!item.firstTime;
    let text = item.text != null ? item.text : (cat ? cat.text : '');
    const icon = item.icon != null ? item.icon : (cat ? cat.icon : '');
    // `also`: a combined caption (flash + jet stock) marks every id it explains, only after hold
    let seenIds = item.also ? [id, ...item.also] : [id];

    if (id === 'charge.empty') {
      if (ob.clock - ob.lastRefill < REFILL_MS) return false;
      ob.lastRefill = ob.clock;
      ob.pending = ob.pending.filter((p) => p.id !== 'charge.empty');
    }
    if (!guidanceOnly && firstTime && priority === 3) {
      if (ob.ordinary >= MAX_ORDINARY) return false;
      ob.ordinary++;
    }
    // Bugle first ×2 teaches the power once and marks both ids only after hold.
    if (id === 'mult.first2' && !ob.isSeen('power.bugle')) {
      text = CATALOGUE['power.bugle'].text;
      seenIds = ['mult.first2', 'power.bugle'];
    }
    // A set banner in the same frame supersedes the single-mission toast; mission.first stays eligible.
    // (a later set repeat 'mission.setAgain' supersedes the repeat toast 'mission.again' the same way)
    if (id === 'mission.set' || id === 'mission.setAgain') {
      const sup = (p) => p.id === 'mission.first' || p.id === 'mission.again';
      ob.pending = ob.pending.filter((p) => !sup(p));
      if (ob.active && sup(ob.active)) ob.active = null;
    }
    // Newest live hazard wins; earlier safety warnings are not replayed.
    if (priority === 0) ob.pending = ob.pending.filter((p) => p.priority !== 0);

    const it = {
      id, text, icon, priority, firstTime, seenIds,
      context: item.context, open: item.open, seq: ob.seq++,
      expires: item.expires != null ? item.expires : (cat && cat.rowWarn ? ob.clock + ROW_MS : null),
      skipEntry: priority === 0, elapsed: 0, seenHold: 0, marked: false,
    };
    ob.pending.push(it);
    if (ob.pending.length > MAX_PENDING) {
      // Discard the newest among the worst priority; never drop a safety item for flavour.
      let drop = 0;
      for (let i = 1; i < ob.pending.length; i++) {
        const p = ob.pending[i], d = ob.pending[drop];
        if (p.priority > d.priority || (p.priority === d.priority && p.seq > d.seq)) drop = i;
      }
      ob.pending.splice(drop, 1);
    }
    if (eligible()) {
      if (it.priority === 0) { requeueActive(); selectNext(); }
      else if (!ob.active) selectNext();
    }
    return true;
  };

  ob.update = (dt, state) => {
    ob.state = state;
    if (!eligible()) { if (ob.active) ob.active.seenHold = 0; return; }
    ob.clock += dt;
    // an effect that ended (special over, power timer out) is never explained as still active
    if (ob.active && !valid(ob.active)) ob.active = null;
    if (ob.pending.some(isSafety) && (!ob.active || ob.active.priority !== 0)) { requeueActive(); selectNext(); }
    if (!ob.active) selectNext();
    if (!ob.active) return;
    const a = ob.active;
    if (guidanceOnly && !a.marked) markSeen(a); // A displayed lesson never repeats after an interrupted run.
    const prev = a.elapsed;
    a.elapsed += dt;
    const entryDur = a.skipEntry ? 0 : ENTRY;
    const holdEnd = entryDur + HOLD;
    // Only the portion of this tick inside the hold window counts toward the seen threshold.
    const overlap = Math.max(0, Math.min(a.elapsed, holdEnd) - Math.max(prev, entryDur));
    a.seenHold += overlap;
    if (a.firstTime && !a.marked && a.seenHold >= SEEN_MS) markSeen(a);
    if (a.elapsed >= entryDur + HOLD + EXIT + GAP) { ob.active = null; selectNext(); if (guidanceOnly && ob.active) markSeen(ob.active); }
  };

  ob.reset = () => {
    ob.pending = [];
    ob.active = null;
    ob.clock = 0;
    ob.ordinary = 0;
    ob.lastRefill = -Infinity;
  };

  return ob;
}
