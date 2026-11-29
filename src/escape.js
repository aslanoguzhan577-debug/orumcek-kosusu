// escape.js — the no-trap rule (13). Pure logic, shared by the generator's guard (patterns.js)
// and the proof in tools/check-patterns.mjs (which builds its own lane cells, independently).
//
// The track is a strip of CELL-metre cells per lane (13 ms at 39 m/s): FREE, JUMP, SLIDE,
// RAMP (+ roof) or BLOCK, indexed by where the PLAYER is (so an oncoming train blocks the cells
// where it is beside him).
// Two movement models:
//   - what a player CAN do (generous): run on through anything but a BLOCK, change lane from
//     any state in laneSwitchTime if neither lane has a BLOCK meanwhile (works mid-air / mid-slide);
//   - what we PROMISE is enough (strict): a jump / slide needs r seconds of free lane before it
//     (a ramp needs no input); a lane change (also mid-jump / mid-slide / off a roof) needs its
//     own lane clear and the new lane free for laneSwitchTime, then the new lane free or a ramp
//     foot for min(r, reactionTime) more.
// ok = a strict way to the end exists. A lane is a dead end where only a sideways move is still
// ok. For every state reachable (generous, from ok states only) at the last moment to leave:
//   T1  the lane ahead is free up to the wall that ends it: no jump / slide / ramp in front of a
//       dead end (he would take it the natural way and be lost, the owner's trap);
//   T2  where the lane ahead is a dead end (ok only sideways), the sideways escape must have
//       been open for r seconds (in total) during the last patterns.escapeLook seconds: time to
//       see it and swipe, not a gap that opens for a blink. Cells where he cannot have been in
//       that lane count as open: he swiped in later, seeing the end of the lane.
// Cells past the end count as free (the generator's future, the checker's finish line).

import { CONFIG } from './config.js';

export const FREE = 0, JUMP = 1, SLIDE = 2, RAMP = 3, BLOCK = 4;
export const CELL = 0.5;
const KIND = ['free', 'jump', 'slide', 'ramp'];
const BIG = 1 << 29;

// Lane cells an obstacle descriptor fills (patterns.js forms): [lane, from, to, kind] per lane
// into `out`, in player distance. Trains: from a reaction before they meet him until their tail
// has passed him; a gap also covers the previous frame's tail at the slowest frame rate.
export function descCells(desc, speedAt, out) {
  const O = CONFIG.obstacles, hd = CONFIG.playerDepth / 2, t = desc.type;
  out.length = 0;
  if (t === 'coin' || t === 'pickup' || t === 'event') return out;
  if (t === 'train') {
    const v = speedAt(desc.d);
    out.push(desc.lane, desc.d - desc.speed * CONFIG.patterns.reactionTime - hd, desc.d + (desc.len * v) / (v + desc.speed) + hd, BLOCK);
    return out;
  }
  const kind = t === 'low' || t === 'car' || t === 'gap' ? JUMP : t === 'high' || t === 'gate' ? SLIDE
    : t === 'wagons' && desc.ramp ? RAMP : BLOCK;
  const to = desc.d + desc.len + hd + (t === 'gap' ? speedAt(desc.d + desc.len) * CONFIG.dtCap : 0);
  if (t === 'gap' || t === 'gate') for (let l = 0; l < CONFIG.laneCount; l++) out.push(l, desc.d - hd, to, kind);
  else if (t === 'girder') out.push(1, desc.d - hd, to, kind, 2 - desc.open, desc.d - hd, to, kind);
  else out.push(desc.lane, desc.d - hd, to, kind);
  return out;
}

export function createTrapScan(maxCells) {
  const L = CONFIG.laneCount, size = maxCells + 1;
  const lanes = [], ok = [], esc = [], sum = [], reach = [], free = [], soft = [], open = [], same = [], behind = [];
  for (let l = 0; l < L; l++) {
    lanes.push(new Uint8Array(size)); ok.push(new Uint8Array(size)); esc.push(new Uint8Array(size));
    reach.push(new Uint8Array(size)); free.push(new Int32Array(size)); open.push(new Int32Array(size));
    behind.push(new Int32Array(size)); sum.push(new Int32Array(size)); same.push(new Int32Array(size)); soft.push(new Int32Array(size));
  }
  const gapC = new Int32Array(size), changeC = new Int32Array(size), fastC = new Int32Array(size), lookC = new Int32Array(size);
  const trap = { lane: 0, d: 0, why: '' };

  // n cells, cell i = [d0 + i * step, d0 + (i + 1) * step). start: lane reached at cell 0, or -1
  // = every lane that is ok there. Returns null or the first trap { lane, d, why }.
  function scan(n, d0, step, speedAt, rAt, start = -1) {
    n = Math.min(n, maxCells);
    // speed and reaction per 2 m of track (counted from d = 0, so every window agrees)
    const first = Math.round(d0 / step), per = Math.max(1, Math.round(2 / step));
    for (let i = 0; i < n; i++) {
      const a = first + i;
      if (i > 0 && a % per !== 0) {
        gapC[i] = gapC[i - 1]; changeC[i] = changeC[i - 1]; fastC[i] = fastC[i - 1]; lookC[i] = lookC[i - 1];
        continue;
      }
      const d = (a - (a % per)) * step, v = speedAt(d), r = rAt(d);
      gapC[i] = Math.ceil((v * r) / step);
      changeC[i] = Math.ceil((v * (CONFIG.laneSwitchTime + Math.min(r, CONFIG.patterns.reactionTime))) / step);
      fastC[i] = Math.ceil((v * CONFIG.laneSwitchTime) / step);
      lookC[i] = Math.ceil((v * CONFIG.patterns.escapeLook) / step);
    }
    for (let l = 0; l < L; l++) {
      const k = lanes[l], f = free[l], o = open[l], s = same[l], b = behind[l];
      k[n] = FREE; f[n] = o[n] = soft[l][n] = BIG; s[n] = 1; ok[l][n] = 1;
      for (let i = n - 1; i >= 0; i--) {
        f[i] = k[i] === FREE ? f[i + 1] + 1 : 0;
        soft[l][i] = k[i] === FREE || k[i] === RAMP ? soft[l][i + 1] + 1 : 0;
        o[i] = k[i] !== BLOCK ? o[i + 1] + 1 : 0;
        s[i] = k[i + 1] === k[i] ? s[i + 1] + 1 : 1; // same kind in a row
      }
      // own lane clear for a lane change: free, or the obstacle he is in and then free
      for (let i = 0; i < n; i++) s[i] = k[i] === FREE ? f[i] : k[i] === BLOCK ? 0 : s[i] + f[i + s[i]];
      for (let i = 0; i < n; i++) b[i] = k[i] === FREE ? (i > 0 ? b[i - 1] : BIG) + 1 : 0;
    }
    // fw[l][i]: the strict forward step from i is allowed (kept in `sum` until the forward pass)
    for (let l = 0; l < L; l++) {
      const k = lanes[l], b = behind[l], fw = sum[l];
      for (let i = 0; i < n; i++) {
        const here = k[i], next = k[i + 1];
        fw[i] = next === FREE || next === RAMP || (next !== BLOCK && (here === next || (here === FREE && b[i] >= gapC[i]))) ? 1 : 0;
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      const fc = fastC[i], c = changeC[i], land = Math.min(i + c, n);
      for (let l = 0; l < L; l++) {
        const e = esc[l], o = ok[l];
        e[i] = 0;
        if (lanes[l][i] === BLOCK) { o[i] = 0; continue; }
        if (same[l][i] > fc) {
          if (l > 0 && free[l - 1][i] > fc && soft[l - 1][i] > c && ok[l - 1][land]) e[i] = 1;
          else if (l < L - 1 && free[l + 1][i] > fc && soft[l + 1][i] > c && ok[l + 1][land]) e[i] = 1;
        }
        o[i] = e[i] || (sum[l][i] && o[i + 1]) ? 1 : 0;
      }
    }
    for (let l = 0; l < L; l++) { reach[l].fill(0, 0, n + 1); behind[l][0] = 0; }
    for (let l = 0; l < L; l++) if ((start < 0 || start === l) && ok[l][0]) reach[l][0] = 1;
    for (let i = 0; i < n; i++) {
      const fc = fastC[i], land = Math.min(i + fc, n), look = lookC[i];
      for (let l = 0; l < L; l++) {
        // blind (in `behind`, no longer needed): cells where he can be in this lane with no way out sideways
        const r = reach[l], o = ok[l], bl = behind[l];
        const fwdOk = sum[l][i] && o[i + 1];
        bl[i + 1] = bl[i] + (r[i] && o[i] && !esc[l][i] ? 1 : 0); // bl[i + 1] = blind cells before i + 1
        if (!r[i] || !o[i]) continue; // a doomed state was already the mistake
        const here = lanes[l][i], next = lanes[l][i + 1];
        if (!fwdOk) {
          const j = i + 1 + free[l][i + 1]; // the first obstacle he runs into staying in this lane
          if (j < n && lanes[l][j] !== BLOCK && !o[j]) return found(l, d0 + j * step, `T1 a ${KIND[lanes[l][j]]} in front of a dead end`);
          const seen = i < look ? BIG : look - (bl[i + 1] - bl[i + 1 - look]); // window start unknown: open
          if (seen < gapC[i]) return found(l, d0 + i * step, `T2 must leave, escape open ${(seen * step / speedAt(d0 + i * step)).toFixed(2)} s < ${rAt(d0 + i * step).toFixed(2)} s`);
        }
        if (next !== BLOCK) r[i + 1] = 1;
        if (open[l][i] > fc) {
          if (l > 0 && open[l - 1][i] > fc) reach[l - 1][land] = 1;
          if (l < L - 1 && open[l + 1][i] > fc) reach[l + 1][land] = 1;
        }
      }
    }
    return null;
  }

  function found(lane, d, why) {
    trap.lane = lane; trap.d = d; trap.why = why;
    return trap;
  }

  // Fill the cells from descCells output (cells from d0, step), keeping the worst kind.
  function mark(cells, d0, step) {
    for (let j = 0; j < cells.length; j += 4) {
      const k = lanes[cells[j]], last = Math.min(maxCells - 1, Math.floor((Math.ceil(cells[j + 2] / step) * step - d0) / step));
      for (let i = Math.max(0, Math.floor((cells[j + 1] - d0) / step)); i <= last; i++) if (k[i] < cells[j + 3]) k[i] = cells[j + 3];
    }
  }

  return { lanes, ok, scan, mark };
}
