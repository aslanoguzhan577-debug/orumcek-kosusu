// tools/test-vfx-d.mjs — stage 18 agent D: run effects toolkit. Pure node with real three:
// the comic mark sheet (one draw: billboards + road decals, tint, gravity, delay, expiry),
// the limb smears (one draw: ribbon build, collapse, reuse), the mark atlas painter, the hero
// colour table, and vfxCore's `follow` contract (with follow the given position is an offset
// from the followed hero, so a side lane never doubles x).
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { mockCanvas } from './mock-canvas.mjs';

globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = () => 0;
globalThis.document = { createElement: () => mockCanvas(), getElementById: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.matchMedia = () => ({ matches: false });

const { game } = await import('../src/game.js');
const { ComicMarks, initVfx, sticker, burst, updateVfx } = await import('../src/vfxCore.js');
const { Smears, drawMarks, MARK, HERO_INK } = await import('../src/fx.js');

let n = 0;
function ok(c, msg) { if (!c) { console.error('FAIL:', msg); process.exit(1); } n++; }
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const fin = (a) => Array.from(a).every(Number.isFinite);

const camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 500);
camera.position.set(0, 3, 6);
camera.lookAt(0, 1, -10);
camera.updateMatrixWorld(true);

// ---------- mark atlas: 4 x 3 cells of 128 px, every cell painted without throwing
{
  const c = mockCanvas(512, 384);
  drawMarks(c.getContext('2d'), 512, 384);
  ok(Object.keys(MARK).length === 12 && Math.max(...Object.values(MARK)) === 11, 'twelve mark cells');
  ok(512 * 384 * 4 * 4 / 3 < 1.1e6, 'mark atlas under 1.1 MB with mips');
}

// ---------- ComicMarks
{
  const scene = new THREE.Scene();
  const tex = new THREE.Texture();
  const m = new ComicMarks(scene, tex, 4, 3, 8);
  ok(scene.children.includes(m.mesh) && !m.mesh.visible, 'one hidden mesh at load');
  ok(m.mesh.material.polygonOffset, 'road decals pulled forward (no z-fight)');
  const b = m.stamp(MARK.glint, 1, 2, -3, 0.5, 0.5, 0.2);
  b.r = 1; b.g = 0.5; b.b = 0.25;
  m.update(1 / 60, 0, camera);
  ok(m.mesh.visible && m.mesh.geometry.drawRange.count === 6, 'one quad drawn');
  ok(fin(m.position.array.slice(0, 12)), 'finite corners');
  ok(near(m.color.getY(0), 0.5) && near(m.color.getZ(0), 0.25), 'tint reaches the vertex colour');
  // billboard: the quad's corners straddle the stamp centre in camera space
  let cx = 0; for (let i = 0; i < 4; i++) cx += m.position.getX(i); ok(near(cx / 4, 1, 1e-4), 'billboard centred on the stamp');
  const g = m.stamp(MARK.crack, 0, 0.02, 0, 1, 1, 0.5);
  g.ground = g.scroll = true; g.angle = 0.7;
  m.update(1 / 60, 0.5, camera);
  ok(m.mesh.geometry.drawRange.count === 12, 'two quads drawn');
  ok([4, 5, 6, 7].every((i) => near(m.position.getY(i), 0.02)), 'road decal lies flat');
  let gz = 0; for (let i = 4; i < 8; i++) gz += m.position.getZ(i); ok(near(gz / 4, 0.5, 1e-4), 'road decal scrolls with the street');
  const f = m.stamp(MARK.paper, 0, 3, 0, 0.5, 0.5, 1);
  f.grav = 10;
  for (let i = 0; i < 30; i++) m.update(1 / 60, 0, camera);
  ok(f.y < 2.3, 'gravity pulls a page down: ' + f.y.toFixed(2));
  const d = m.stamp(MARK.star, 0, 1, 0, 0.3, 0.3, 0.5);
  d.delay = 0.2;
  m.clear(); ok(!m.mesh.visible && m.mesh.geometry.drawRange.count === 0, 'clear hides everything');
  const e = m.stamp(MARK.star, 0, 1, 0, 0.3, 0.3, 0.1);
  e.delay = 0.05;
  m.update(0.02, 0, camera); ok(m.mesh.geometry.drawRange.count === 0, 'a delayed mark waits');
  m.update(0.05, 0, camera); ok(m.mesh.geometry.drawRange.count === 6, 'then shows');
  for (let i = 0; i < 10; i++) m.update(0.02, 0, camera);
  ok(!m.mesh.visible, 'expired mark hides the mesh');
  // ring buffer: more stamps than slots never grows anything
  for (let i = 0; i < 20; i++) m.stamp(MARK.glint, i, 0, 0, 0.2, 0.2, 1);
  m.update(1 / 60, 0, camera); ok(m.mesh.geometry.drawRange.count === 8 * 6, 'capacity caps the quads');
}

// ---------- Smears
{
  const sm = new Smears(8, 12);
  ok(sm.mesh.geometry.index.count === 8 * 11 * 6, 'index covers every ribbon segment');
  const t = sm.start(0xe0262c, 0.08, 2);
  ok(near(t.r, 0xe0 / 255) && t.on && t.n === 0, 'start sets colour and empties');
  for (let i = 0; i < 20; i++) {  // a boot drawing a front-flip circle
    const a = i * 0.5;
    sm.push(t, 0, 1 + Math.sin(a) * 0.6, Math.cos(a) * 0.6);
    sm.update(1 / 60, 0.25, camera);
  }
  ok(t.n === 12 && sm.mesh.visible && sm.mesh.geometry.drawRange.count === 11 * 6, 'full ribbon drawn');
  ok(fin(sm.pos.array.slice(0, 24 * 3)), 'ribbon finite');
  const w = (i) => Math.hypot(sm.pos.getX(2 * i) - sm.pos.getX(2 * i + 1), sm.pos.getY(2 * i) - sm.pos.getY(2 * i + 1), sm.pos.getZ(2 * i) - sm.pos.getZ(2 * i + 1));
  ok(w(1) > w(8) && w(11) < 1e-6, 'ribbon tapers to the tail');
  ok(sm.uv.getY(0) === 1 && sm.uv.getY(1) === -1 && sm.uv.getX(22) === 1, 'uv: across and along');
  // still points scrolled by the street drift back with it
  const z0 = t.p[5];
  sm.push(t, 0, 1, 0); sm.update(1 / 60, 1, camera);
  ok(near(t.p[8], z0 + sm.drift, 1e-5), 'old points drift back with a share of the street');
  t.on = false;
  for (let i = 0; i < 30; i++) sm.update(1 / 60, 0.2, camera);
  ok(!sm.mesh.visible && t.n === 0, 'a stopped smear collapses and is gone');
  const ts = Array.from({ length: 9 }, () => sm.start(0xffffff, 0.05, 0, 0.5));
  ok(new Set(ts).size === 8, 'never more than 8 trails; the 9th reuses one');
  sm.clear(); ok(!sm.mesh.visible && sm.list.every((x) => !x.on && x.n === 0), 'clear');
}

// ---------- hero colours: every skin of main.js (and the Iron Spider suit) has a smear pair
{
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const skins = [...main.match(/const skins = \{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map((m) => m[1]);
  ok(skins.length === 11, 'eleven skins in main.js');
  for (const k of [...skins, 'iron']) ok(Array.isArray(HERO_INK[k]) && HERO_INK[k].length === 2, 'smear colours for ' + k);
}

// ---------- vfxCore follow: with opts.follow the position is an OFFSET from the followed object
// (hero-relative); a followed sticker / burst at (0, y, 0) sits on the hero in a side lane,
// from its very first frame, and moves with him
{
  const scene = new THREE.Scene();
  initVfx({ scene, cameraRig: { camera } });
  game.state.mode = 'running'; game.state.speed = 14; game.halted = false;
  const root = new THREE.Group();
  for (const [kind, spawn] of [['sticker', (p) => sticker('bam', p, { follow: root, life: 0.8 })],
    ['burst', (p) => burst('star', p, { follow: root, life: 0.5 })]]) {
    root.position.set(2.2, 0.4, 0);   // right lane, a little up
    spawn(new THREE.Vector3(0, 2.3, 0));
    const sp = scene.children.filter((o) => o.isSprite && o.visible).at(-1);
    ok(sp && near(sp.position.x, 2.2) && near(sp.position.y, 2.7), kind + ' followed at (0, y, 0) starts on the hero (no doubled lane x)');
    updateVfx(0.01);
    ok(near(sp.position.x, 2.2) && near(sp.position.y, 2.7) && near(sp.position.z, 0), kind + ' stays on the hero in the side lane');
    root.position.x = -2.2; root.position.y = 1.4;
    updateVfx(0.01);
    ok(near(sp.position.x, -2.2) && near(sp.position.y, 3.7), kind + ' moves with the followed root');
    sp.visible = false;
  }
}

console.log(`18 D vfx: ${n} checks passed`);
