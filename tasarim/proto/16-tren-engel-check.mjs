// tasarim/proto/16-tren-engel-check.mjs — node check of the stage 16 train recipe and phone prototype
// (no browser, no server). Layout / GPU / iPhone results are NOT claimed here.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import * as T from './16-tren-engel-art.js';

const base = new URL('./', import.meta.url);
const read = (f) => readFile(new URL(f, base), 'utf8');
const [html, kit, art] = await Promise.all([read('16-tren-engel.html'), read('16-tren-engel-kit.js'), read('16-tren-engel-art.js')]);

// 1 the car builds for every style: same attributes as the game's wagon (position, normal, uv, color), an outline, zones 0..5
const tris = {};
for (const s of ['A', 'B', 'C']) {
  const { geometry: g, outline: o } = T.buildCar(s);
  for (const a of ['position', 'normal', 'uv', 'color']) assert(g.getAttribute(a), `${s} has ${a}`);
  assert(o && o.getAttribute('position'), `${s} has an outline`);
  const uv = g.getAttribute('uv'), zones = new Set();
  for (let i = 0; i < uv.count; i++) zones.add(uv.getX(i));
  assert.deepEqual([...zones].sort(), [0, 1, 2, 3, 4, 5], `${s} uses all six zones`);
  g.computeBoundingBox();
  const b = g.boundingBox; // the art stays inside the collision box (couplers reach 0.2 m into the 0.5 m gap), so the silhouette matches the hitbox
  assert(b.min.x > -1.09 && b.max.x < 1.09 && b.max.y < 3.1 && b.min.y >= 0 && b.max.z <= 0.25 && b.min.z >= -9.25, `${s} within the wagon box`);
  tris[s] = (g.getAttribute('position').count + o.getAttribute('position').count) / 3;
  assert(tris[s] < 3000, `${s} triangles per car incl. outline < 3000 (${tris[s]})`);
}
// 2 liveries: neighbours in one train differ where the style has more than one body; indexes in range
for (const s of ['A', 'C']) for (let seed = 1; seed < 500; seed++) for (let i = 0; i < 5; i++) {
  const a = T.livery(s, seed, i, i % 2 === 0), b = T.livery(s, seed, i + 1, i % 2 === 0);
  assert(a[0] >= 0 && a[0] < T.BODY.length && a[1] >= 0 && a[1] < T.LINE.length);
  assert.notEqual(a[0], b[0], `${s} neighbours differ (seed ${seed})`);
}
// 3 the train art carries no dot patterns (no circles at all) and no image files
assert.doesNotMatch(art, /Circle|Cylinder|Sphere|arc\(|<img|\.png|\.jpg/);
// 4 prototype safety: storage writes stay in memory, the only request reads index.html, phone UI rules
assert.match(html, /viewport-fit=cover/); assert.match(html, /min-height: 56px/); assert.match(html, /env\(safe-area-inset-bottom\)/);
assert.match(html, /@media \(orientation: landscape\)/);
for (const m of html.matchAll(/font(?:-size)?:[^;]*?(\d+)px/g)) assert(+m[1] >= 12, 'text >= 12 px: ' + m[0]);
assert.doesNotMatch(html + kit + art, /localStorage\.setItem|sessionStorage\.setItem|localStorage\.removeItem|indexedDB/);
assert.match(html, /P\.setItem=function\(k,v\)\{mem\.set/); assert.match(html, /P\.clear=function\(\)\{\}/);
assert.equal([...(html + kit + art).matchAll(/\bfetch\s*\(/g)].length, 1, 'one fetch');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); assert.equal(ids.length, new Set(ids).size, 'unique ids');
// 5 +0 draw calls: the kit adds no mesh, it swaps the one wagon mesh's geometry / material
assert.equal([...(kit + art).matchAll(/new THREE\.(Instanced)?Mesh\(/g)].length, 0, 'no new mesh');
assert.doesNotMatch(kit, /\.parts\b|halfWidth|CONFIG\.obstacles\.\w+\s*=/, 'collision data untouched');
// 6 game files untouched by this stage (git diff of src/, tools/, index.html is empty)
const diff = execSync('git status --porcelain -- src tools index.html', { cwd: new URL('../../', base) }).toString().trim();
assert.equal(diff, '', 'game files unchanged: ' + diff);
console.log(`OK 16-tren-engel: cars A/B/C build (${tris.A}/${tris.B}/${tris.C} tris incl. outline), zones 0-5, liveries differ, no circles, storage guard, 1 fetch, +0 meshes, game files unchanged. Browser/iPhone NOT measured here.`);
