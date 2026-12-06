// tasarim/proto/16-engeller-check.mjs — node check of the stage 16 obstacle builders and the phone
// prototype (no browser, no server). It does not claim layout, GPU or iPhone results.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { game } from '../../src/game.js';
import * as kitRuntime from './16-engeller-kit.js';
import { CONFIG } from '../../src/config.js';
import { buildAll, STYLES, SIGNS } from './16-engeller-art.js';

const base = new URL('./', import.meta.url);
const read = (f) => readFile(new URL(f, base), 'utf8');
const [html, kit, art] = await Promise.all([read('16-engeller.html'), read('16-engeller-kit.js'), read('16-engeller-art.js')]);
const O = CONFIG.obstacles;

// 1 every style x sign builds; vertex colours on every vertex; outline where the game kind has one
const OUTLINED = ['low', 'high', 'ramp', 'gapEnds', 'gateFrame', 'gateShutter', 'girderBeam'];
let worstTris = 0, combos = 0;
const verts = (g) => g.getAttribute('position');
for (const style in STYLES) for (const sign in SIGNS) {
  const b = buildAll({ style, sign });
  combos++;
  let tris = 0;
  for (const k in b) {
    const g = b[k].geometry, p = verts(g);
    assert(p.count > 0 && p.count % 3 === 0, `${k} non-indexed triangles`);
    assert.equal(g.getAttribute('color').count, p.count, `${k} colour per vertex`);
    assert(g.getAttribute('normal'), `${k} normals`);
    for (let i = 0; i < p.array.length; i++) assert(Number.isFinite(p.array[i]), `${k} finite`);
    if (OUTLINED.includes(k)) assert(b[k].outline && verts(b[k].outline).count > 0, `${k} outline`);
    else assert.equal(b[k].outline, null, `${k} has no outline mesh in the game`);
    tris += p.count / 3 + (b[k].outline ? verts(b[k].outline).count / 3 : 0);
  }
  worstTris = Math.max(worstTris, tris);

  // 2 readability: the slide gap under the sign board stays empty (only the ground feet below 0.12 m, nothing between
  //   player-height band and the board's bottom inside the board width); the jump plank top stays put
  const scan = (g, fn) => { const a = verts(g).array; for (let i = 0; i < a.length; i += 3) fn(a[i], a[i + 1], a[i + 2]); };
  scan(b.high.geometry, (x, y) => { if (Math.abs(x) < O.high.width / 2 - 0.05) assert(!(y > 0.12 && y < O.high.bottom - 0.001), `high: slide gap clear (${style}${sign} y=${y})`); });
  let lowTop = 0; scan(b.low.geometry, (x, y) => { lowTop = Math.max(lowTop, y); });
  assert(lowTop <= O.low.height + 0.15, `low: nothing tall above the plank (${lowTop})`);
  scan(b.gateShutter.geometry, (x, y) => assert(y > 0.9, `gate shutter bottom edge kept (${y})`));
}

// 3 prototype safety: storage writes stay in memory, the only request reads index.html, +0 meshes
assert.match(html, /viewport-fit=cover/); assert.match(html, /<html lang="tr">/);
assert.match(html, /min-height: 56px/); assert.match(html, /env\(safe-area-inset-bottom\)/);
assert.match(html, /@media \(orientation: landscape\)/);
for (const m of html.matchAll(/font(?:-size)?:[^;]*?(\d+)px/g)) assert(+m[1] >= 12, 'text >= 12 px: ' + m[0]);
assert.doesNotMatch(html + kit + art, /localStorage\.setItem|sessionStorage\.setItem|localStorage\.removeItem|indexedDB|<img\b/);
assert.match(html, /P\.setItem=function\(k,v\)\{mem\.set/, 'guard keeps setItem in memory');
assert.match(html, /P\.removeItem=function/); assert.match(html, /P\.clear=function\(\)\{\}/);
assert(/\$\{m\}<base href="\$\{base\}">\$\{GUARD\}/.test(html), 'guard is the first script of the framed game');
assert.equal([...(html + kit + art).matchAll(/\bfetch\s*\(/g)].length, 1, 'one fetch');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); assert.equal(ids.length, new Set(ids).size, 'unique ids');
for (const b of html.matchAll(/<button[^>]*>([^<]*)</g)) assert(b[1].trim().length > 0, 'button has a label');
assert.doesNotMatch(kit + art, /new THREE\.(Mesh|InstancedMesh|Texture|DataTexture|CanvasTexture)\(|Material\(/, 'no mesh, material or texture added');
for (const k of ['low', 'high', 'car', 'ramp', 'gap', 'gate', 'girder']) assert.match(html, new RegExp(`data-show="${k}"`), `showcase button ${k}`);

// 4 the legacy prototype swaps complete cars into the three production vehicle meshes.
const CAR_KINDS = ['taxi', 'coupe', 'pickupTruck'];
const SWAPPED = [...OUTLINED, ...CAR_KINDS];
const originals = new Map(), kinds = {}, draws = [];
let originalDisposals = 0;
for (const key of SWAPPED) {
  const g = new THREE.BoxGeometry().toNonIndexed();
  g.addEventListener('dispose', () => originalDisposals++);
  const o = OUTLINED.includes(key) ? new THREE.BoxGeometry().toNonIndexed() : null;
  if (o) o.addEventListener('dispose', () => originalDisposals++);
  originals.set(key, {g, o});
  kinds[key] = {mesh: {geometry: g}, outline: o ? {geometry: o} : null};
}
game.obstacles = {art: {
  kinds, begin() {}, end() {}, add: (...args) => draws.push(args), addRow() {}
}};
game.city = {dayCycle: {update() {}}};
game.update = () => {};
kitRuntime.install();
const carTriangles = {};
for (const style of ['A', 'B', 'C']) {
  kitRuntime.setOpt('style', style);
  for (const key of CAR_KINDS) {
    const geo = kinds[key].mesh.geometry;
    assert.notEqual(geo, originals.get(key).g, key + ' legacy replacement');
    assert.equal(kinds[key].outline, null, key + ' no additional outline mesh');
    geo.computeBoundingBox();
    assert(geo.boundingBox.max.y >= O.car.height, key + ' includes complete cabin');
    assert(geo.boundingBox.min.z <= -O.car.length, key + ' includes complete body');
    carTriangles[key] = geo.attributes.position.count / 3;
  }
  let disposed = 0;
  for (const key of SWAPPED) {
    kinds[key].mesh.geometry.addEventListener('dispose', () => disposed++);
    if (kinds[key].outline) kinds[key].outline.geometry.addEventListener('dispose', () => disposed++);
  }
  kitRuntime.setOpt('style', 'OYUN');
  for (const key of SWAPPED) {
    assert.equal(kinds[key].mesh.geometry, originals.get(key).g, key + ' restores exact game geometry');
    if (kinds[key].outline) assert.equal(kinds[key].outline.geometry, originals.get(key).o);
  }
  assert.equal(disposed, SWAPPED.length + OUTLINED.length, 'replacements disposed on OYUN');
}
assert.equal(originalDisposals, 0, 'original game geometry never disposed');
kitRuntime.setShow('car');
assert.equal(draws.at(-1)[0], 'car', 'legacy showroom uses production car dispatcher');
assert.doesNotMatch(kit + art, /carBody|carDetail/, 'retired vehicle kinds removed');
console.log(`OK 16-engeller: ${combos} style x sign builds, worst ${worstTris} triangles per set, complete legacy cars ${JSON.stringify(carTriangles)}, three-kind swap + exact OYUN restore, slide gap clear, storage guard, +0 meshes/materials/textures. Browser/iPhone NOT measured here.`);
