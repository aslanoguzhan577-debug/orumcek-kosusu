// ghost.js (14) — pure daily-course ghost: recorder, link codec, playback sampler, storage.
// The daily obstacles are seeded by distance, but the player's own moves depend on frame
// timing and power-ups, so input replay would drift: we keep a position trace instead
// (time -> distance, x, y, pose) and play it back on the same clock (state.time).
//
// Link payload (base64url, after "#g="):
//   u8 version=1 · varint dayIndex (days since 2020-01-01) · u8 nameLen + UTF-8 name
//   u8 interval (10 ms units) · varint last sample index
//   track d (0.1 m, varint deltas), track x, track y (0.05 m, zigzag deltas):
//     varint K · K × (varint gap*4 + easing, delta)      easing: linear/smoothstep/quad out/quad in
//   track pose: varint K · K × varint(gap*4 + pose)
//   u16 Fletcher-16 of everything before
// Everything decoded is untrusted (a friend's link): checked, clamped, never evaluated.

export const GHOST_VERSION = 1;
export const POSE = { run: 0, air: 1, slide: 2 };
const D_Q = 0.1, XY_Q = 0.05;          // metres per unit
const MAX_GAP = 1023;                  // samples between keys (gap*4+easing stays 2 bytes)
const X_LIM = 8, Y_MIN = -2, Y_MAX = 60;
const MAX_TIME = 3600, MAX_DIST = 200000, MAX_SPEED = 1000; // s, m, m/s (jet boost is ~800)
const MAX_KEYS = 20000, MAX_LINK = 8000, MAX_NAME_BYTES = 48;
export const LINK_TARGET = 1600;       // characters of payload we try to stay under
const DAY0 = Date.UTC(2020, 0, 1) / 864e5;

// ---------- recorder (preallocated; the run loop never allocates) ----------
export function createRecorder(capacity = 24000, interval = 0.05) {
  const r = {
    d: new Float32Array(capacity), x: new Float32Array(capacity),
    y: new Float32Array(capacity), s: new Uint8Array(capacity), n: 0, interval, base: interval, next: 0,
    pt: 0, pd: 0, px: 0, py: 0,
    reset() { r.n = 0; r.interval = r.base; r.next = 0; },
    // call every running frame with state.time; sample i holds the values at time i*interval,
    // interpolated between frames so the frame rate never shifts the ghost along the track
    sample(time, dist, x, y, pose) {
      if (r.n === 0) { push(dist, x, y, pose); r.next = r.interval; }
      while (time >= r.next) {
        const u = time > r.pt ? (r.next - r.pt) / (time - r.pt) : 1;
        push(r.pd + (dist - r.pd) * u, r.px + (x - r.px) * u, r.py + (y - r.py) * u, pose);
        r.next += r.interval;
      }
      r.pt = time; r.pd = dist; r.px = x; r.py = y;
    },
    // run end: one more sample on the grid carrying the exact final distance
    close(dist) { if (r.n > 0 && dist >= r.d[r.n - 1]) { push(dist, r.px, r.py, r.s[r.n - 1]); r.next += r.interval; } },
  };
  function push(d, x, y, s) {
    if (r.n === capacity) { // full: keep every other sample at twice the interval (long runs)
      let j = 0;
      for (let i = 0; i < r.n; i += 2, j++) { r.d[j] = r.d[i]; r.x[j] = r.x[i]; r.y[j] = r.y[i]; r.s[j] = r.s[i]; }
      r.n = j; r.interval *= 2; // capacity is even: the sample being pushed lands on the new grid
    }
    const i = r.n++;
    r.d[i] = d; r.x[i] = x; r.y[i] = y; r.s[i] = s;
  }
  return r;
}

// Greedy keyframes for one channel: a segment grows while one of the four easings between its
// end values stays within tol of every sample. Lane changes are smoothstep (player.js) and
// jump halves are quadratic (constant gravity), so those cost two or three keys, not ten.
export const EASE = [(u) => u, (u) => u * u * (3 - 2 * u), (u) => 1 - (1 - u) * (1 - u), (u) => u * u];
function fitMode(a, i, j, tol, modes) {
  for (let m = 0; m < modes; m++) {
    let ok = true;
    for (let k = i + 1; k < j && ok; k++) ok = Math.abs(a[i] + (a[j] - a[i]) * EASE[m]((k - i) / (j - i)) - a[k]) <= tol;
    if (ok) return m;
  }
  return -1;
}
export function keyframes(a, n, tol, modes = 4, maxGap = MAX_GAP) {
  const keys = [0], kinds = [0];
  let i = 0;
  while (i < n - 1) {
    let j = i + 1, mode = 0, m;
    while (j + 1 < n && j + 1 - i <= maxGap && (m = fitMode(a, i, j + 1, tol, modes)) >= 0) { j++; mode = m; }
    keys.push(j); kinds.push(mode); i = j;
  }
  return { keys, kinds };
}

// ---------- bytes ----------
function writer() {
  const out = [];
  return {
    out,
    u8(v) { out.push(v & 255); },
    varint(v) { v = Math.max(0, Math.floor(v)); while (v >= 128) { out.push((v & 127) | 128); v = Math.floor(v / 128); } out.push(v); },
    zig(v) { this.varint(v < 0 ? -2 * v - 1 : 2 * v); },
  };
}
function fletcher(bytes, n) {
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) { a = (a + bytes[i]) % 255; b = (b + a) % 255; }
  return (b << 8) | a;
}
const b64 = (bytes) => { let s = ''; for (const v of bytes) s += String.fromCharCode(v); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
function unb64(text) {
  if (typeof text !== 'string' || text.length > MAX_LINK || !/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  } catch { return null; }
}

export const cleanGhostName = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 12);
export function dayIndex(day) { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5 - DAY0; }
function dayOf(index) {
  const t = new Date((index + DAY0) * 864e5);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}
const validDayText = (day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && dayOf(dayIndex(day)) === day;

// One channel: varint K, then K × (varint gap*4+mode, value delta). Quantized absolute values
// are differenced, so rounding never drifts.
function writeTrack(w, a, n, q, tol, modes, maxGap, monotonic) {
  const { keys, kinds } = keyframes(a, n, tol, modes, maxGap);
  w.varint(keys.length);
  let pk = 0, pv = 0;
  keys.forEach((k, i) => {
    let v = Math.round(a[k] / q);
    if (monotonic) { v = Math.max(pv, v); w.varint((k - pk) * 4 + kinds[i]); w.varint(v - pv); }
    else { w.varint((k - pk) * 4 + kinds[i]); w.zig(v - pv); }
    pk = k; pv = v;
  });
}
function writePose(w, s, n) {
  const keys = [0];
  for (let k = 1; k < n; k++) if (s[k] !== s[k - 1] || k - keys[keys.length - 1] >= MAX_GAP) keys.push(k);
  w.varint(keys.length);
  let pk = 0;
  for (const k of keys) { w.varint((k - pk) * 4 + s[k]); pk = k; }
}

function encodeWith(r, day, name, tol) {
  const w = writer();
  w.u8(GHOST_VERSION); w.varint(dayIndex(day));
  const nameBytes = new TextEncoder().encode(cleanGhostName(name)).slice(0, MAX_NAME_BYTES);
  w.u8(nameBytes.length); for (const v of nameBytes) w.u8(v);
  w.u8(Math.round(r.interval * 100)); w.varint(r.n - 1);
  writeTrack(w, r.d, r.n, D_Q, tol.d, 1, MAX_GAP, true);
  writeTrack(w, r.x, r.n, XY_Q, tol.x, 4, MAX_GAP, false);
  writeTrack(w, r.y, r.n, XY_Q, tol.y, 4, MAX_GAP, false);
  writePose(w, r.s, r.n);
  const sum = fletcher(w.out, w.out.length);
  w.u8(sum >> 8); w.u8(sum);
  return b64(w.out);
}

// The run's trace as link text, coarser until it fits LINK_TARGET (never truncated: a cut
// trace would look like an earlier death). Returns '' for a trace too short to race.
export function encodeGhost(r, { day, name }) {
  if (r.n < 2 || !validDayText(day)) return '';
  let tol = { d: 0.5, x: 0.08, y: 0.1 }, code = '';
  for (let step = 0; step < 4; step++, tol = { d: tol.d * 2, x: tol.x * 2, y: tol.y * 2 }) {
    code = encodeWith(r, day, name, tol);
    if (code.length <= LINK_TARGET) break;
  }
  return code;
}

// -> { ok: true, ghost } | { ok: false, reason: 'bad' } | { ok: false, reason: 'stale', day, name, dist }
export function decodeGhost(text, today) {
  const bytes = unb64(text);
  const bad = { ok: false, reason: 'bad' };
  if (!bytes || bytes.length < 8) return bad;
  const n = bytes.length - 2;
  if (fletcher(bytes, n) !== ((bytes[n] << 8) | bytes[n + 1])) return bad;
  let p = 0;
  const u8 = () => (p < n ? bytes[p++] : NaN);
  const varint = () => {
    let v = 0, mul = 1;
    for (let i = 0; i < 5; i++) { const b = u8(); if (!(b >= 0)) return NaN; v += (b & 127) * mul; if (b < 128) return v; mul *= 128; }
    return NaN;
  };
  const zig = () => { const v = varint(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  if (u8() !== GHOST_VERSION) return bad;
  const di = varint();
  if (!(di >= 0 && di < 40000)) return bad;
  const day = dayOf(di), nameLen = u8();
  if (!(nameLen <= MAX_NAME_BYTES) || p + nameLen > n) return bad;
  let name;
  try { name = cleanGhostName(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(p, p + nameLen))); } catch { return bad; }
  p += nameLen;
  const iv = u8(), last = varint();
  if (![5, 10, 20, 40, 80, 160].includes(iv) || !(last >= 1) || last * iv / 100 > MAX_TIME) return bad;
  const interval = iv / 100;
  // every track must start at sample 0 and end exactly on the last sample
  const track = (q, lo, hi, monotonic, maxSpeed) => {
    const K = varint();
    if (!(K >= 2 && K <= MAX_KEYS)) return null;
    const t = new Float32Array(K), v = new Float32Array(K), m = new Uint8Array(K);
    let at = 0, qv = 0;
    for (let k = 0; k < K; k++) {
      const head = varint(), dv = monotonic ? varint() : zig();
      if (!Number.isFinite(head) || !Number.isFinite(dv)) return null;
      const gap = Math.floor(head / 4);
      if (k === 0 ? gap !== 0 : gap < 1 || gap > MAX_GAP) return null;
      if (k && maxSpeed && dv * q > maxSpeed * gap * interval) return null;
      at += gap; qv += dv;
      t[k] = at * interval; v[k] = Math.min(hi, Math.max(lo, qv * q)); m[k] = head % 4;
    }
    return at === last ? { t, v, m } : null;
  };
  const d = track(D_Q, 0, MAX_DIST, true, MAX_SPEED), x = d && track(XY_Q, -X_LIM, X_LIM), y = x && track(XY_Q, Y_MIN, Y_MAX);
  if (!y) return bad;
  const K = varint();
  if (!(K >= 1 && K <= MAX_KEYS)) return bad;
  const st = new Float32Array(K), s = new Uint8Array(K);
  let at = 0;
  for (let k = 0; k < K; k++) {
    const head = varint(), gap = Math.floor(head / 4);
    if (!Number.isFinite(head) || (k === 0 ? gap !== 0 : gap < 1 || gap > MAX_GAP)) return bad;
    at += gap; st[k] = at * interval; s[k] = head % 4 === 3 ? POSE.air : head % 4;
  }
  if (p !== n || at > last) return bad;
  const ghost = { day, name, d, x, y, pose: { t: st, v: s }, dist: d.v[d.v.length - 1], time: last * interval };
  if (today && day !== today) return { ok: false, reason: 'stale', day, name, dist: ghost.dist };
  return { ok: true, ghost };
}

// Playback on forward cursors (time only moves forward within one run).
export function createSampler(ghost) {
  const cur = { d: 0, x: 0, y: 0, s: 0 };
  const value = (tr, key, time) => {
    const { t, v, m } = tr, last = t.length - 1;
    let c = cur[key];
    if (time < t[c]) c = 0;
    while (c < last && t[c + 1] <= time) c++;
    cur[key] = c;
    if (c >= last) return v[last];
    return v[c] + (v[c + 1] - v[c]) * EASE[m[c + 1]]((time - t[c]) / Math.max(t[c + 1] - t[c], 1e-6));
  };
  return {
    ghost,
    reset() { cur.d = cur.x = cur.y = cur.s = 0; },
    // writes out.{d,x,y,s,ended}; returns out
    at(time, out) {
      out.d = value(ghost.d, 'd', time); out.x = value(ghost.x, 'x', time); out.y = value(ghost.y, 'y', time);
      const { t, v } = ghost.pose, last = t.length - 1;
      let c = cur.s;
      if (time < t[c]) c = 0;
      while (c < last && t[c + 1] <= time) c++;
      cur.s = c; out.s = v[c]; out.ended = time >= ghost.time;
      return out;
    },
  };
}

// ---------- link ----------
export function ghostLink(code, base) { return code ? `${base}#g=${code}` : ''; }
export function linkCode(hash) {
  const m = /^#g=([A-Za-z0-9_-]{1,8000})$/.exec(String(hash || ''));
  return m ? m[1] : null;
}

// ---------- storage: today's own best and the latest friend's challenge ----------
// { v: 1, own: { day, code, d } | null, friend: { day, code, d, name } | null }
const KEY = 'spidey.ghost.v1';
const slot = (raw, today) => {
  if (!raw || typeof raw !== 'object' || typeof raw.code !== 'string') return null;
  const r = decodeGhost(raw.code, today);
  return r.ok ? { day: r.ghost.day, code: raw.code, d: r.ghost.dist, name: r.ghost.name } : null;
};
export function validateGhosts(raw, today) {
  const ok = raw && typeof raw === 'object' && raw.v === 1;
  return { v: 1, own: ok ? slot(raw.own, today) : null, friend: ok ? slot(raw.friend, today) : null };
}
export function loadGhosts(today) {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* absent, private mode or garbled */ }
  return validateGhosts(raw, today);
}
function store(value) { try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; } }
// Own best: only a longer run of the same day replaces it.
export function saveOwnGhost(code, today) {
  const r = decodeGhost(code, today);
  if (!r.ok) return false;
  const all = loadGhosts(today);
  if (all.own && all.own.d >= r.ghost.dist) return false;
  all.own = { day: today, code, d: r.ghost.dist, name: r.ghost.name };
  return store(all);
}
export function saveFriendGhost(code, today) {
  const r = decodeGhost(code, today);
  if (!r.ok) return false;
  const all = loadGhosts(today);
  all.friend = { day: today, code, d: r.ghost.dist, name: r.ghost.name };
  return store(all);
}
