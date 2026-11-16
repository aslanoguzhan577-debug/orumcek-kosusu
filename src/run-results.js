// One durable close intent; presentation and reload never finalize a run again.
import { CONFIG } from './config.js';
import { validDay, dailySeed, recordDaily, dailyStatus } from './daily-course.js';

const KEY = 'spidey.album.v1';
const session = globalThis.crypto?.randomUUID?.() || `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
let memory = { v: 1, runSeq: 0, pendingRun: null }, serial = 0;
let activeId = null, committed = null;
let readable = true;

export const runNumber = value => typeof value === 'number' && Number.isFinite(value)
  ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value))) : 0;
export const validRunId = id => typeof id === 'string' && (/^v1:[1-9]\d*$/.test(id)
  ? Number.isSafeInteger(Number(id.slice(3))) : /^session:[\w-]+:[1-9]\d*$/.test(id));

function read() {
  let raw;
  try { raw = localStorage.getItem(KEY); readable = true; }
  catch { readable = false; return memory; }
  try {
    const value = JSON.parse(raw);
    if (value && !Array.isArray(value) && typeof value === 'object') return value;
    return { v: 1, runSeq: 0, pendingRun: null };
  } catch { /* blocked storage keeps the session copy */ }
  return memory;
}

function write(value) {
  memory = value;
  if (!readable) return false; // an unreadable key may contain a future version
  try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; }
}

export function pendingRun() {
  const value = read();
  const p = value.v === 1 && value.pendingRun;
  if (!p || !validRunId(p.id) || !['finished', 'abandoned'].includes(p.status)) return null;
  return { ...p, coins: runNumber(p.coins) };
}

export function beginRun() {
  const value = read();
  let credited = 0;
  try {
    const id = JSON.parse(localStorage.getItem('orumcek_kosusu_save'))?.lastRunCreditId;
    if (validRunId(id) && id.startsWith('v1:')) credited = Number(id.slice(3));
  } catch { /* no wallet yet */ }
  const archived = getRecords().entries.reduce((n, row) => row.id.startsWith('v1:') ? Math.max(n, Number(row.id.slice(3))) : n, 0);
  const seq = Math.max(runNumber(value.runSeq), runNumber(memory.runSeq), credited, archived) + 1;
  const durable = value.v === 1 && Number.isSafeInteger(seq)
    && write({ ...value, runSeq: seq });
  activeId = durable ? `v1:${seq}` : `session:${session}:${++serial}`;
  committed = null;
  return activeId;
}

const fmt = value => value.toLocaleString('tr-TR');

export function chooseTarget({ missions = [], covers = [], bestScore = 0, score = 0, missionText } = {}) {
  const m = missions.filter(m => !m.done && m.goal > 0 && m.end / m.goal >= CONFIG.results.missionTargetFraction && m.end < m.goal)
    .sort((a, b) => b.end / b.goal - a.end / a.goal || a.set - b.set || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
  if (m) {
    const remaining = m.goal - m.end;
    return { kind: 'mission', set: m.set, id: m.id, remaining,
      text: `SIRADAKİ: ${missionText ? missionText(m.id, remaining).toLocaleUpperCase('tr-TR') : `${fmt(remaining)} ${m.action || m.id}`}, BİR ROZET DAHA!` };
  }
  const c = covers.filter(c => !c.unlocked && c.goal > 0 && c.progress / c.goal >= CONFIG.results.coverTargetFraction && c.progress < c.goal)
    .sort((a, b) => b.progress / b.goal - a.progress / a.goal || a.issue - b.issue)[0];
  if (c) {
    const remaining = c.goal - c.progress;
    return { kind: 'cover', issue: c.issue, remaining,
      text: `SIRADAKİ: ${c.title} · ${fmt(remaining)}${c.unit ? ` ${c.unit}` : ''} KALDI.` };
  }
  if (bestScore > 0) {
    const remaining = Math.max(1, bestScore - score + 1);
    return { kind: 'score', remaining, goal: Math.max(bestScore, score) + 1,
      text: score > bestScore ? `SIRADAKİ: ${fmt(score + 1)} PUANLIK YENİ SAYI!` : `SIRADAKİ: REKORA ${fmt(remaining)} PUAN!` };
  }
  return { kind: 'first', goal: CONFIG.results.firstDistance,
    text: `SIRADAKİ: İLK KİLOMETRE · ${fmt(CONFIG.results.firstDistance)} m!` };
}

export function finalizeRun(input) {
  if (!input || input.id !== activeId) return null;
  if (committed) return committed;
  const missions = (input.missions || []).map(m => Object.freeze({ ...m }));
  const badges = missions.filter(m => m.end > m.start);
  const { missionText, covers, ...fields } = input; // covers only feed the target, never the stored result
  const missionState = input.missionState && Object.freeze({ ...input.missionState,
    items: Object.freeze(input.missionState.items.map(it => Object.freeze({ ...it }))) });
  const course = Object.freeze({ ...(input.course || { v: 1, kind: 'normal', day: null, seed: null }) });
  committed = Object.freeze({ ...fields, course, name: input.name || savedName(), t: Date.now(), score: runNumber(input.score), coins: runNumber(input.coins),
    distance: runNumber(input.distance), missions: Object.freeze(missions), missionState,
    visibleMissions: Object.freeze(badges.slice(0, CONFIG.results.visibleMissions)),
    extraMissions: Object.freeze(badges.slice(CONFIG.results.visibleMissions)),
    target: Object.freeze(chooseTarget({ ...input, missions })) });
  const value = read();
  if (value.v === 1) write({ ...value, pendingRun: committed });
  recordRun(committed);
  return committed;
}

const RECORDS_KEY = 'spidey.records.v1';
let records = { v: 1, bestDistanceM: 0, entries: [], importedLegacy: false };
let recordsLoaded = false, recordsFuture = false, recordsFailed = false, recordsReadable = true, legacyReady = false;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const number = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const name = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 12) : '';
function savedName() {
  try { return name(localStorage.getItem('spidey.name')) || 'Adsız'; } catch { return 'Adsız'; }
}
export const recordOrder = (a, b) => b.s - a.s || a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const multiplierLabel = entry => entry.legacy ? '×1 · ESKİ' : `TEPE ×${entry.m}`;

export function validateRecords(raw) {
  const out = { v: 1, bestDistanceM: 0, entries: [], importedLegacy: false };
  if (!object(raw) || raw.v !== 1) return out;
  const ids = new Set();
  if (Array.isArray(raw.entries)) for (const row of raw.entries) {
    if (!object(row) || typeof row.id !== 'string' || !(validRunId(row.id) || /^legacy:\d+:\d+:\d+$/.test(row.id)) || ids.has(row.id) || !number(row.s)) continue;
    const legacy = row.legacy === true, day = validDay(row.day) ? row.day : null;
    const entry = { ...row, id: row.id, n: name(row.n), s: runNumber(row.s), t: runNumber(row.t),
      d: number(row.d) ? runNumber(row.d) : null, m: legacy ? 1 : Math.max(1, runNumber(row.m)),
      day, kind: row.kind === 'daily' && day ? 'daily' : 'normal', legacy };
    ids.add(entry.id); out.entries.push(entry);
    out.bestDistanceM = Math.max(out.bestDistanceM, entry.d || 0);
  }
  out.bestDistanceM = Math.max(out.bestDistanceM, runNumber(raw.bestDistanceM));
  out.importedLegacy = raw.importedLegacy === true;
  return out;
}

function persistRecords() {
  // shortcut: an initially unreadable key stays read-only until reload can check its version.
  if (recordsFuture || !recordsReadable) return;
  let latest;
  try { latest = localStorage.getItem(RECORDS_KEY); }
  catch { recordsFailed = true; return; }
  try {
    const raw = JSON.parse(latest);
    if (object(raw) && typeof raw.v === 'number' && raw.v > 1) { recordsFuture = true; return; }
    const other = validateRecords(raw), ids = new Set(records.entries.map(e => e.id));
    for (const entry of other.entries) if (!ids.has(entry.id)) { records.entries.push(entry); ids.add(entry.id); }
    records.bestDistanceM = Math.max(records.bestDistanceM, other.bestDistanceM);
    records.importedLegacy ||= other.importedLegacy;
  } catch { /* malformed current archive cannot erase this session's valid history */ }
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify({ ...records, importedLegacy: records.importedLegacy || legacyReady }));
    records.importedLegacy ||= legacyReady; recordsFailed = false;
  }
  catch { recordsFailed = true; }
}

function loadRecords() {
  if (recordsLoaded) return;
  recordsLoaded = true;
  let raw;
  try { raw = localStorage.getItem(RECORDS_KEY); }
  catch { recordsFailed = true; recordsReadable = false; }
  try {
    const value = JSON.parse(raw);
    recordsFuture = object(value) && typeof value.v === 'number' && value.v > 1;
    records = validateRecords(value);
  } catch { /* malformed fields start empty, raw legacy remains untouched */ }
  if (!records.importedLegacy && !recordsFuture) {
    let rows;
    try { rows = JSON.parse(localStorage.getItem('spidey.scores')); }
    catch { recordsFailed = true; return; }
    if (Array.isArray(rows)) rows.forEach((row, index) => {
      if (!object(row) || !number(row.s)) return;
      const s = runNumber(row.s), t = runNumber(row.t), id = `legacy:${index}:${t}:${s}`;
      if (!records.entries.some(e => e.id === id)) records.entries.push({ ...row, id, n: name(row.n), s, t,
        d: number(row.d) ? runNumber(row.d) : number(row.distance) ? runNumber(row.distance) : null,
        m: 1, day: null, kind: 'normal', legacy: true });
    });
    for (const row of records.entries) records.bestDistanceM = Math.max(records.bestDistanceM, row.d || 0);
    legacyReady = true;
    persistRecords(); // the flag reaches storage only in the successful archive write
  }
}

export function getRecords() {
  loadRecords();
  return JSON.parse(JSON.stringify({ ...records, bestScore: records.entries.reduce((n, e) => Math.max(n, e.s), 0) }));
}
export const topRecords = () => getRecords().entries.sort(recordOrder).slice(0, CONFIG.results.recordRows);
export const recordsStatus = () => recordsFuture ? 'BU KAYIT DAHA YENİ BİR SÜRÜME AİT.' : recordsFailed ? 'KAYIT CİHAZA YAZILAMADI.' : dailyStatus();

export function recordRun(result) {
  loadRecords();
  if (!result || result.status !== 'finished' || !validRunId(result.id) || !number(result.score) || !number(result.distance)) return null;
  const existing = records.entries.find(e => e.id === result.id);
  const previousScore = records.entries.reduce((n, e) => Math.max(n, e.s), 0), previousDistance = records.bestDistanceM;
  const course = result.course;
  const daily = course?.kind === 'daily' && course.v === 1 && validDay(course.day) && course.seed === dailySeed(course.day);
  const entry = existing || { id: result.id, n: name(result.name) || savedName(), s: runNumber(result.score),
    t: runNumber(result.t), d: runNumber(result.distance), m: Math.max(1, runNumber(result.multiplierPeak)),
    day: daily ? course.day : null, kind: daily ? 'daily' : 'normal', legacy: false };
  if (!existing) records.entries.push(entry);
  records.bestDistanceM = Math.max(records.bestDistanceM, entry.d);
  // Rebuild both daily argmaxes from the uncut archive, including after a failed write.
  if (entry.kind === 'daily') {
    const rows = records.entries.filter(e => e.kind === 'daily' && e.day === entry.day);
    recordDaily(rows.map(row => ({ ...row, finished: rows.length })));
  }
  persistRecords();
  return { entry: { ...entry }, added: !existing, record: !existing && entry.s > previousScore,
    distanceRecord: !existing && entry.d > previousDistance };
}

// A crash between the close intent and either archive write is repaired without events.
const recovery = pendingRun();
if (recovery) recordRun(recovery);
