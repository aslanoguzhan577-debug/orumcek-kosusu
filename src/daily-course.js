import { createRng } from './patterns.js';
import { nextRow } from './event-logic.js';

const ALL_LANES = [true, true, true];

// Zone identity, not previously played zones or player position, owns these 24 draws.
export function planDailyRows(seed, zone, rows) {
  const rng = createRng((seed ^ 0x9e3779b9 ^ Math.imul(zone.serial, 0x27d4eb2d)) >>> 0);
  for (const row of rows) nextRow(rng, ALL_LANES, Math.floor(rng() * 3), zone.d, row);
  return rng;
}

// Local calendar labels are the public v1 course identity; zero is a valid seed.
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dailySeed(day) {
  let h = 2166136261;
  const text = `orumcek-daily-v1|${day}`;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h;
}

export function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const [y, m, d] = day.split('-').map(Number), date = new Date(0);
  date.setFullYear(y, m - 1, d); date.setHours(12, 0, 0, 0);
  return localDay(date) === day;
}

export function createCourse(course, date = new Date()) {
  if (course?.kind !== 'daily') return Object.freeze({ v: 1, kind: 'normal', day: null, seed: null });
  const day = localDay(date);
  return Object.freeze({ v: 1, kind: 'daily', day, seed: dailySeed(day) });
}

const KEY = 'spidey.daily.v1';
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const integer = v => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
let memory = { v: 1, days: {}, legacyDays: {} }, loaded = false, future = false, failed = false, readable = true;

function best(raw) {
  if (!object(raw) || typeof raw.runId !== 'string' || !raw.runId || ![raw.s, raw.d, raw.m].every(integer) || raw.m < 1) return null;
  return { runId: raw.runId, s: raw.s, d: raw.d, m: raw.m, t: integer(raw.t) ? raw.t : 0 };
}

export function validateDaily(raw) {
  const out = { v: 1, days: {}, legacyDays: {} };
  if (!object(raw) || raw.v !== 1) return out;
  if (object(raw.legacyDays)) for (const [day, value] of Object.entries(raw.legacyDays)) {
    if (validDay(day)) out.legacyDays[day] = value;
  }
  if (object(raw.days)) for (const [day, value] of Object.entries(raw.days)) {
    if (!validDay(day)) continue;
    if (!object(value) || value.courseVersion !== 1 || !integer(value.seed) || value.seed !== dailySeed(day)) {
      // Preserve every mismatched generation before opening the correct v1 slot.
      out.legacyDays[day] = [...(Array.isArray(out.legacyDays[day]) ? out.legacyDays[day] : out.legacyDays[day] === undefined ? [] : [out.legacyDays[day]]), value];
      out.days[day] = { courseVersion: 1, seed: dailySeed(day), bestScore: null, bestDistance: null, finished: 0 };
      continue;
    }
    out.days[day] = { courseVersion: 1, seed: value.seed, bestScore: best(value.bestScore),
      bestDistance: best(value.bestDistance), finished: integer(value.finished) ? value.finished : 0 };
  }
  return out;
}

export function getDaily() {
  if (!loaded) {
    loaded = true;
    let text;
    try { text = localStorage.getItem(KEY); }
    catch { failed = true; readable = false; }
    try {
      const raw = JSON.parse(text);
      future = object(raw) && typeof raw.v === 'number' && raw.v > 1;
      memory = validateDaily(raw);
    } catch { /* malformed JSON has no valid days to import */ }
  }
  return JSON.parse(JSON.stringify(memory));
}

export const dailyStatus = () => { getDaily(); return future ? 'BU KAYIT DAHA YENİ BİR SÜRÜME AİT.' : failed ? 'KAYIT CİHAZA YAZILAMADI.' : ''; };

const better = (a, b, field, other) => a && (!b || a[field] > b[field] || a[field] === b[field]
  && (a[other] > b[other] || a[other] === b[other] && (a.t < b.t || a.t === b.t && a.runId < b.runId)));

export function recordDaily(entries) {
  getDaily();
  let canWrite = readable && !future;
  if (canWrite) {
    let text;
    try { text = localStorage.getItem(KEY); } catch { failed = true; canWrite = false; }
    if (canWrite) try {
      const raw = JSON.parse(text);
      if (object(raw) && typeof raw.v === 'number' && raw.v > 1) { future = true; canWrite = false; }
      const latest = validateDaily(raw);
      for (const [day, values] of Object.entries(latest.legacyDays)) {
        const current = memory.legacyDays[day];
        const rows = Array.isArray(current) ? current : Object.hasOwn(memory.legacyDays, day) ? [current] : [];
        for (const value of Array.isArray(values) ? values : [values]) if (!rows.some(row => JSON.stringify(row) === JSON.stringify(value))) rows.push(value);
        memory.legacyDays[day] = rows;
      }
      for (const [day, value] of Object.entries(latest.days)) {
        const current = memory.days[day];
        if (!current) memory.days[day] = value;
        else {
          if (better(value.bestScore, current.bestScore, 's', 'd')) current.bestScore = value.bestScore;
          if (better(value.bestDistance, current.bestDistance, 'd', 's')) current.bestDistance = value.bestDistance;
          current.finished = Math.max(current.finished, value.finished);
        }
      }
    } catch { /* malformed storage cannot erase valid in-memory days */ }
  }
  for (const entry of entries) {
    if (entry.kind !== 'daily' || !validDay(entry.day) || !integer(entry.finished)) continue;
    const row = { runId: entry.id, s: entry.s, d: entry.d, m: entry.m, t: entry.t };
    if (!best(row)) continue;
    const day = memory.days[entry.day] ||= { courseVersion: 1, seed: dailySeed(entry.day), bestScore: null, bestDistance: null, finished: 0 };
    if (better(row, day.bestScore, 's', 'd')) day.bestScore = row;
    if (better(row, day.bestDistance, 'd', 's')) day.bestDistance = row;
    // The full global archive supplies this count, making retries/reloads idempotent.
    day.finished = Math.max(day.finished, entry.finished);
  }
  // shortcut: an initially unreadable key stays read-only until reload can check its version.
  if (canWrite) try { localStorage.setItem(KEY, JSON.stringify(memory)); failed = false; }
  catch { failed = true; }
}
