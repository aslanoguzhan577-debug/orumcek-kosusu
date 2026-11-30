// tasarim/proto/15-binalar-check.mjs — node check of the stage 15 painters (src/city-tex.js) and the
// phone prototype (no browser, no server). It does not claim layout, GPU or iPhone results: those
// come from the browser runs in ilerleme-15-binalar.md and ilerleme-15-kod.md.
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { mockCanvas } from '../../tools/mock-canvas.mjs';
import * as X from '../../src/city-tex.js';

const base = new URL('./', import.meta.url);
const read = (f) => readFile(new URL(f, base), 'utf8');
const [html, kit, tex] = await Promise.all([read('15-binalar.html'), read('15-binalar-kit.js'), read('../../src/city-tex.js')]);

// 1 atlas layout: 32 distinct cells, every role inside the 8 x 4 atlas
const cells = X.cellList().map((c) => c[0]);
assert.equal(cells.length, X.COLS * X.ROWS, 'every cell painted once');
assert.equal(new Set(cells).size, cells.length, 'no cell painted twice');
for (const t of X.TYPES) {
  const R = X.ROLES[t];
  for (const i of [R.shaft[0] + R.shaft[1] - 1, R.shop[0] + R.shop[1] - 1, R.door, R.crown]) assert(i >= 0 && i < 32, `${t} role in atlas`);
  assert(R.dens > 0 && R.dens <= 1, `${t} night density`);
  for (const k of ['A', 'B', 'C']) {
    const P = X.PALETTES[k][t];
    for (const h of [...P.walls, P.trim, P.accent]) assert.match(h, /^#[0-9a-f]{6}$/, `${k}/${t} colour ${h}`);
    assert(P.walls.length >= 3, `${k}/${t} at least three wall colours`);
  }
}

// 2 painters run for all 27 variants; record every arc: no small circles (= no dot patterns) anywhere
function recording(w, h) {
  const c = mockCanvas(w, h), ctx = c.getContext('2d'), arcs = [];
  return { ctx: new Proxy(ctx, { get: (t, k) => (k === 'arc' ? (x, y, r) => arcs.push(r) : k === 'ellipse' ? (x, y, rx, ry) => arcs.push(Math.min(rx, ry)) : t[k]), set: (t, k, v) => { t[k] = v; return true; } }), arcs };
}
let lightsTotal = 0;
for (const pal of ['A', 'B', 'C']) for (const crown of ['A', 'B', 'C']) for (const light of ['A', 'B', 'C']) {
  const col = recording(X.ATLAS_W, X.ATLAS_H), msk = recording(X.ATLAS_W, X.ATLAS_H);
  const lights = X.paintAtlas(col.ctx, msk.ctx, { pal, crown, light });
  assert.equal(Object.keys(lights).length, 32);
  for (const i in lights) for (const q of lights[i]) {
    assert(q.x >= 0 && q.y >= 0 && q.x + q.w <= X.CELL + 0.5 && q.y + q.h <= X.CELL + 0.5, `light inside cell ${i}`);
    assert(Number.isFinite(q.x + q.y + q.w + q.h));
  }
  lightsTotal += Object.values(lights).flat().length;
  const gc = recording(X.ATLAS_W / 2, X.ATLAS_H / 2), gm = recording(X.ATLAS_W / 2, X.ATLAS_H / 2);
  X.paintGlow(gc.ctx, gm.ctx, lights);
  const small = [...col.arcs, ...gc.arcs.map((r) => r * 2)].filter((r) => r < 6);
  assert.equal(small.length, 0, `no dot-sized circles (${pal}${crown}${light})`);
}
for (const t of X.TYPES) assert(X.cellList().some(([, tt, role]) => tt === t && role === 'shop'), `${t} has a ground floor`);
const day = new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255]), mask = new Uint8ClampedArray([85, 85, 85, 255, 170, 170, 170, 255]);
assert.deepEqual([...X.packMask(day, mask)], [1, 2, 3, 85, 4, 5, 6, 170], 'alpha = class mask');

// 3 street rhythm: neighbours never share a type, except two towers, which then differ in wall colour
const r = (() => { let a = 77; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
let towers = 0;
for (let n = 0; n < 20000; n++) {
  const prev = { type: '', pal: -1 }, olds = ['brown', 'walk', 'mid', 'tower'];
  for (let k = 0; k < 6; k++) {
    const old = olds[Math.floor(r() * 4)], t = X.chooseType(old, prev, r, 5 + Math.floor(r() * 8));
    const pal = X.choosePalette(t, prev, r, X.PALETTES.A[t].walls.length);
    if (t === prev.type) { assert.equal(t, 'G', 'only towers may repeat'); assert.notEqual(pal, prev.pal, 'repeated towers differ in colour'); towers++; }
    if (old === 'tower') assert.equal(t, 'G');
    prev.type = t; prev.pal = pal;
  }
}

// 4 prototype safety: storage writes stay in memory, the only request reads index.html
assert.match(html, /viewport-fit=cover/); assert.match(html, /<html lang="tr">/);
assert.match(html, /min-height: 56px/); assert.match(html, /env\(safe-area-inset-bottom\)/);
assert.match(html, /@media \(orientation: landscape\)/);
for (const m of html.matchAll(/font(?:-size)?:[^;]*?(\d+)px/g)) assert(+m[1] >= 12, 'text >= 12 px: ' + m[0]);
assert.doesNotMatch(html + kit + tex, /localStorage\.setItem|sessionStorage\.setItem|localStorage\.removeItem|indexedDB|<img\b/);
assert.match(html, /P\.setItem=function\(k,v\)\{mem\.set/, 'guard keeps setItem in memory');
assert.match(html, /P\.removeItem=function/); assert.match(html, /P\.clear=function\(\)\{\}/);
assert(html.indexOf('GUARD}') > 0 && /\$\{m\}<base href="\$\{base\}">\$\{GUARD\}/.test(html), 'guard is the first script of the framed game');
assert.equal([...(html + kit + tex).matchAll(/\bfetch\s*\(/g)].length, 1, 'one fetch');
assert.match(html, /fetch\(base \+ 'index\.html'/);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); assert.equal(ids.length, new Set(ids).size, 'unique ids');
for (const b of html.matchAll(/<button[^>]*>([^<]*)</g)) assert(b[1].trim().length > 0, 'button has a label');
// 5 shader: no per-pixel sparkle (integer seed, flat varyings), seam-free mips, +0 draw calls (one material)
assert.match(tex, /flat varying vec4 vBld/); assert.match(tex, /floor\( vBld\.z \+ 0\.5 \)/);
assert.match(tex, /textureGrad\( map,/); assert.match(tex, /textureGrad\( emissiveMap,/);
assert.equal([...kit.matchAll(/new THREE\.Mesh\(/g)].length, 0, 'the kit adds no mesh (no draw call)');
// 6 the facades are game code now: the prototype keeps no copy, it imports the game's painters and builder
await assert.rejects(access(new URL('15-binalar-tex.js', base)), 'the prototype painter copy is gone');
assert.match(kit, /from '\.\.\/\.\.\/src\/city\.js'/); assert.match(kit, /from '\.\.\/\.\.\/src\/city-tex\.js'/);
assert.match(html, /src\/city-tex\.js/);
assert.doesNotMatch(kit, /function paintAtlas|class Facade|function layoutSide|FRAG_|onBeforeCompile/, 'no second version of the game code');
console.log(`OK 15-binalar: 32 cells x 27 variants painted (${lightsTotal} lights), no dot-sized circles, rhythm 20000 streets (${towers} tower pairs), storage guard, 1 fetch, prototype imports src/. Browser/iPhone NOT measured here.`);
