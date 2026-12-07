// tools/test-skills.mjs — mission setleri, skor çarpanı, yeni güçler ve Ağ Salınışı (PLAN.md 10).
// Run: node tools/test-skills.mjs
// No browser: game.js runs on stubbed world / player, missions.js on a stubbed localStorage.

import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { CAR_CAPACITY, carModelFor } from '../src/car-profile.js';
import { PatternGenerator, createRng, speedAt, descLength, descLanes, girderOffset } from '../src/patterns.js';
import { floorW, warnAt, restAt, doubleChance, nextRow, nearestSafe, rewardFor } from '../src/event-logic.js';
import { districtAt, districtInfo, segCentre, phaseAt, discAt, tunnelAt, cityAt, mixHex, loopMetre, loopOf, dayPhaseAt, dressFor, districtEvent, createAnnouncer, ANCHOR_COUNTS, lanternLift, flockAt, cityHash, loopFlavor, weatherAt, celebrationKind } from '../src/city-logic.js';
import * as cityTex from '../src/city-tex.js';
const REAL_THREE = await import('three');
// Load real rig builders before the lightweight resolver is installed below.
const { mockCanvas: deathImportCanvas } = await import('./mock-canvas.mjs');
const deathImportDocument = globalThis.document;
globalThis.document = { createElement: () => deathImportCanvas() };
const deathModelModules = await Promise.all(['spiderman', 'hellokitty', 'gwen', 'miles', 'raimi', 'mcu', 'ironman', 'panther', 'batman', 'cap', 'hulk', 'ironspider']
  .map(name => import(`../src/models/${name}.js`)));
const { rigOf: deathRigOf } = await import('../src/vfxCore.js');
const { DeathArt: RealDeathArt, DEATH_ART_PARTS } = await import('../src/death-art.js');
globalThis.document = deathImportDocument;
import { SLOT, buildSlots, bugleDeck, heroSlot, recordPassed } from '../src/bugle-logic.js';

const KEY = 'spidey.missions';
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
};

let checks = 0;
let cityResourceBound;
const facade15 = { triangles: 0, bytes: 0 };
let eventArtResourceBound;
const eq = (a, b, msg) => { checks++; assert.equal(a, b, msg); };
const ok = (c, msg) => { checks++; assert.ok(c, msg); };
const json = (v) => JSON.stringify(v);

// Cleanup 3: real merged parts and instance transforms, before the lightweight THREE resolver.
{
  const THREE = await import('three');
  const { readFile } = await import('node:fs/promises');
  const { runInNewContext } = await import('node:vm');
  const { mockCanvas } = await import('./mock-canvas.mjs');
  const { fin, pBox, pCyl, merge } = await import('../src/city-pieces.js');
  const { TRACK, laneX } = await import('../src/world.js');
  const { getToonGradient, addOutline } = await import('../src/models/toon.js');
  const savedDocument = globalThis.document;
  globalThis.document = { createElement: () => mockCanvas() };
  try {
    const parts = new Map();
    const source = await readFile(new URL('../src/city-dragon.js', import.meta.url), 'utf8');
    const { createDragon } = runInNewContext(source.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\n({ createDragon });', {
      THREE, CONFIG, TRACK, districtAt, loopMetre, fin, pBox, pCyl, getToonGradient, addOutline,
      document: globalThis.document, drawDragonScales: cityTex.drawDragonScales,
      merge(list) { const g = merge(list); parts.set(g, list); return g; },
    });
    const scene = new THREE.Scene(), dragon = createDragon({ scene, state: { mode: 'running' } }, []);
    const gap = (a, b) => Math.hypot(...['x', 'y', 'z'].map(k => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])));
    const box = (mesh, i, geometry = mesh.geometry) => {
      geometry.computeBoundingBox();
      const matrix = new THREE.Matrix4(); mesh.getMatrixAt(i, matrix);
      matrix.premultiply(mesh.matrixWorld);
      return geometry.boundingBox.clone().expandByScalar(mesh.material.userData.outlineThickness?.value || 0).applyMatrix4(matrix);
    };
    const corridor = [laneX(0) - CONFIG.laneWidth / 2, laneX(CONFIG.laneCount - 1) + CONFIG.laneWidth / 2];
    let maxGap = 0;
    for (const seed of [12, 13]) for (let sample = 0; sample < 12; sample++) {
      // The 2 rad/s lateral wave repeats after PI seconds; jaw also completes a full cycle here.
      const t = sample * Math.PI / 12;
      dragon.update(1700 + seed % 100, t, seed); scene.updateMatrixWorld(true);
      const head = box(dragon.head, 0), jaw = box(dragon.jaw, 0);
      const connects = (child, parent, name) => {
        const distance = gap(child, parent); maxGap = Math.max(maxGap, distance);
        ok(distance <= .02, `dragon ${name}, side ${seed % 2}, sample ${sample}: gap ${distance.toFixed(4)}m <= 0.02m`);
      };
      connects(jaw, head, 'jaw/head');
      // Merging must not hide detached mane slices/tips or facial parts in an aggregate head AABB.
      for (const mesh of [dragon.head, dragon.jaw, dragon.fan]) {
        const boxes = parts.get(mesh.geometry).map(g => box(mesh, 0, g));
        const attached = new Set([0]);
        for (let pass = 0; pass < boxes.length; pass++) for (let i = 1; i < boxes.length; i++) {
          if ([...attached].some(j => gap(boxes[i], boxes[j]) <= .02)) attached.add(i);
        }
        eq(attached.size, boxes.length, `all merged ${mesh === dragon.head ? 'head/mane' : mesh === dragon.jaw ? 'jaw/beard' : 'tail fan'} parts connect at sample ${sample}`);
      }
      let parent = head;
      for (let i = 0; i < dragon.ring.count; i++) {
        const child = box(dragon.ring, i); connects(child, parent, `ring ${i}/previous`); parent = child;
      }
      connects(box(dragon.fan, 0), parent, 'tail fan/last ring');
      // The city shader bends scenery and lane corridor by the same x(z); compare in track space.
      for (const mesh of [...dragon.meshes, ...dragon.outlines]) for (let i = 0; i < mesh.count; i++) {
        const b = box(mesh, i);
        ok(b.max.x < corridor[0] || b.min.x > corridor[1], `whole dragon stays outside run corridor at sample ${sample}`);
      }
    }
    const triangles = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
    eq(triangles(dragon.geometry.head) + triangles(dragon.geometry.jaw), 1996, 'full K1-K3 dancing head/jaw recipe: 1996 triangles');
    ok(triangles(dragon.geometry.head) + triangles(dragon.geometry.jaw) <= 3000, 'design 3b head ceiling');
    eq(dragon.meshes.reduce((n, m) => n + triangles(m.geometry) * m.count, 0), 2468, 'complete dance recipe including 12 rings, five-cone fan and six poles');
    eq([...dragon.meshes, ...dragon.outlines].reduce((n, m) => n + triangles(m.geometry) * m.count, 0), 4792, 'complete outlined dance triangle count');
    console.log('Dragon real bounds: 12 phases x 2 sides; maximum connected gap', maxGap.toFixed(4), 'm; 2468 / 4792 triangles without/with ink');
  } finally { globalThis.document = savedDocument; }
}

// Cleanup 4: the actual glider opening against the model's original torso and upper-arm meshes.
{
  const THREE = await import('three');
  const { readFile } = await import('node:fs/promises');
  const { runInNewContext } = await import('node:vm');
  const { mockCanvas } = await import('./mock-canvas.mjs');
  const body = await import('../src/models/spiderman.js');
  const kit = await import('../src/models/heroKit.js');
  const { BatmanSkill } = await import('../src/powerups/skillBatman.js');
  const { game: liveGame } = await import('../src/game.js');
  const savedDocument = globalThis.document, savedState = { ...liveGame.state };
  globalThis.document = { createElement: () => mockCanvas() };
  try {
    let parts, torsoCount;
    const source = await readFile(new URL('../src/models/batman.js', import.meta.url), 'utf8');
    const createBatman = runInNewContext(source.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\ncreateBatman;', {
      THREE, ...body, ...kit,
      createSpiderCharacter(look, extras) {
        return body.createSpiderCharacter(look, { ...extras, build(p) {
          parts = p; torsoCount = p.torso.geometry.attributes.position.count; extras.build(p);
        } });
      },
    });
    const model = createBatman(), scene = new THREE.Scene(); scene.add(model.root);
    const player = { root: model.root, x: 0, y: 0, floorY: 0, vy: 0, grounded: true,
      clearOverride() { this.override = null; }, setOverride(s) { this.override = s; } };
    const skill = new BatmanSkill({ scene, player, obstacles: { grace() {} }, cameraRig: { shake() {}, camera: new THREE.PerspectiveCamera() } });
    liveGame.state.mode = 'running'; liveGame.state.speed = 11;
    ok(skill.activate(8), 'real Batman cape opening starts');
    // The default cape is merged into the torso. Measure only its original body vertices.
    const targets = [[parts.torso, torsoCount], ...[parts.shoulderL, parts.shoulderR].map(s => {
      const mesh = s.children.find(c => c.isMesh); return [mesh, mesh.geometry.attributes.position.count];
    })];
    const point = new THREE.Vector3(); let checked = 0;
    for (let sample = 0; sample < 20; sample++) {
      const dt = sample ? .26 / 19 : 0;
      skill.beforePlayer(dt); model.setState(player.override || 'run'); model.update(dt, 11);
      if (sample) skill.update(dt);
      model.root.position.y = player.y; scene.updateMatrixWorld(true);
      const boxes = targets.map(([mesh, count]) => {
        const b = new THREE.Box3(), positions = mesh.geometry.attributes.position;
        for (let i = 0; i < count; i++) b.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld));
        return b.expandByVector(b.getSize(new THREE.Vector3()).multiplyScalar(-.05));
      });
      const positions = skill.capeGeo.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(skill.capeMesh.matrixWorld);
        ok(boxes.every(b => !b.containsPoint(point)), `cape vertex ${i} stays outside 90% torso/shoulder boxes at opening sample ${sample}`);
        checked++;
      }
    }
    skill.reset();
    console.log('Batman cape real bounds: 20 opening samples,', checked, 'vertices outside torso and both shoulder boxes');
  } finally { globalThis.document = savedDocument; Object.assign(liveGame.state, savedState); }
}

// Task 10: the fixed first three nights and deterministic later-loop distribution.
eq(json([1,2,3].map(loopFlavor)), json([{weather:null,festival:false},{weather:'rain',festival:true},{weather:'snow',festival:false}]), 'first three loop flavours');
ok(loopFlavor(4).festival, 'fourth loop is a festival');
let rainyLoops = 0, snowyLoops = 0;
for (let loop = 4; loop <= 403; loop++) {
  const flavor = loopFlavor(loop), h = cityHash(loop);
  eq(flavor.weather, h < 0.5 ? 'rain' : h < 0.75 ? 'snow' : null, 'weather uses the prescribed hash thresholds');
  eq(flavor.festival, loop % 2 === 0, 'only even later loops have festival dress');
  rainyLoops += flavor.weather === 'rain'; snowyLoops += flavor.weather === 'snow';
}
ok(rainyLoops/400 >= 0.4 && rainyLoops/400 <= 0.6 && snowyLoops/400 >= 0.15 && snowyLoops/400 <= 0.35, '400-loop rain and snow shares');
for (let s = 0; s <= 6000; s += 10) {
  eq(weatherAt(1,s).kind, null, 'first night always clear');
  if (s <= 4200 || s >= 4500) eq(weatherAt(2,s).k, 0, 'weather envelope zero outside its window');
}
for (const [s,k] of [[4200,0],[4220,0.5],[4240,1],[4350,1],[4460,1],[4480,0.5],[4500,0]]) eq(weatherAt(2,s).k,k,'exact smooth weather envelope');
eq(weatherAt(2,4300).kind,'rain','second night rain'); eq(weatherAt(3,4300).kind,'snow','third night snow');
eq(celebrationKind('night',0),'fireworks','night celebration'); eq(celebrationKind('golden',0),'tape','day celebration');
eq(celebrationKind('night',1),'wait','tunnel celebration waits'); eq(celebrationKind('night',0.1),'wait','wait until strictly below 0.1');
for (const loop of [1,2,3,4,5,6]) eq(dressFor('chinatown',1,loop).dress,loopFlavor(loop).festival?'ctFest':'ct1','festival selects the existing Chinatown recipe');

// Chinatown 2a: every cell paints real strokes; curves bulge 0.6 grid units outward.
{
  const cells = [], curves = [];
  let from;
  const g = { save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, closePath() {},
    fillRect: (...r) => cells.push(r), moveTo: (x, y) => { from = [x, y]; }, lineTo() {},
    quadraticCurveTo: (...q) => curves.push([...from, ...q]), stroke() {
      eq(g.lineCap, 'round', 'round brush caps'); eq(g.lineJoin, 'round', 'round brush joins'); eq(g.lineWidth, 1.1, 'exact grid brush width');
    } };
  cityTex.drawChineseAtlas(g);
  eq(cityTex.CHINESE_STROKES.length, 8, 'eight occupied character cells in each row');
  ok(cityTex.CHINESE_STROKES.every((cell) => cell.length > 0), 'all eight glyph cells contain brush paths');
  eq(cells.length, 16, 'red/gold and gold/red rows');
  eq(curves.length, 8, 'four curved strokes per colour row');
  for (const [x0,y0,cx,cy,x1,y1] of curves) {
    const mx = (x0+x1)/2, my = (y0+y1)/2;
    ok(Math.abs(Math.hypot(cx-mx,cy-my)-0.6) < 1e-12, 'quadratic control point exact offset');
    ok((cx-mx)*(mx-5)+(cy-my)*(my-5) >= 0, 'curve bulges away from character centre');
  }
}

// ---------- 11.3 task 1: route, linear colour clock, dressing and announcements ----------
for (const [d, id] of [[0, 'midtown'], [1499, 'midtown'], [1500, 'chinatown'], [2539, 'chinatown'],
  [2540, 'bridge'], [3339, 'bridge'], [3340, 'tunnel'], [3699, 'tunnel'], [3700, 'neon'],
  [5199, 'neon'], [5200, 'dawn'], [5999, 'dawn'], [6000, 'midtown'], [9340, 'tunnel'], [-5, 'midtown']]) {
  eq(districtAt(d), id, `district boundary ${d}`);
}
const segmentCounts = {};
let previousDistrict = null;
for (let serial = 0; serial <= 304; serial++) {
  const d = segCentre(serial), [id, k] = districtInfo(d);
  if (d < 0) continue;
  if (id !== previousDistrict) eq(k, 0, `first ${id} segment`);
  segmentCounts[id] = (segmentCounts[id] || 0) + 1;
  previousDistrict = id;
}
eq(json(segmentCounts), json({ midtown: 75, chinatown: 52, bridge: 40, tunnel: 18, neon: 75, dawn: 40 }), 'segment counts');
eq(json(districtInfo(segCentre(80))), json(['chinatown', 0, 1500]), 'first Chinatown segment');
for (const [d, key, value] of [[0, 'fog', 0x9ad4ff], [2000, 'fog', 0xffcf96], [3000, 'tint', 0x8a4a6c],
  [4000, 'fog', 0x1b1a4a], [5500, 'fog', 0xf4c4cc]]) eq(phaseAt(d)[key], value, `phase ${d}`);
ok(Math.abs(phaseAt(1500).hemiI - 1.55) < 1e-9, 'golden blend midpoint');
eq(json(phaseAt(8000)), json(phaseAt(2000)), 'phase repeats each loop');
for (let d = 0; d <= 6000; d += 10) {
  const p = phaseAt(d), t = tunnelAt(d), T = CONFIG.city.tunnelLook;
  const hemiI = p.hemiI + (T.hemiI - p.hemiI) * t, sunI = p.sunI + (T.sunI - p.sunI) * t;
  if (t === 0) ok(hemiI >= 1.4 && sunI >= 1.75, `outside light floor ${d}`);
  else ok(hemiI >= T.hemiI && sunI >= T.sunI, `tunnel light floor ${d}`);
  ok(p.fogNear >= 42 && p.fogFar >= 155, `fog floor ${d}`);
  for (const hex of [mixHex(p.hemiSky, T.hemiSky, t), p.sun]) {
    const rgb = [hex >> 16, (hex >> 8) & 255, hex & 255];
    ok(Math.min(...rgb) >= 0.62 * Math.max(...rgb), `pale light ${d}`);
  }
}
for (const [d, t] of [[3300, 0], [3345, 0.5], [3500, 1], [3685, 0.5], [3720, 0]]) eq(tunnelAt(d), t, `tunnel ${d}`);
for (const [d, t] of [[2000, 1], [2530, 0.5], [3000, 0], [3410, 0.5], [4000, 1]]) eq(cityAt(d), t, `skyline ${d}`);
eq(mixHex(0, 0xffffff, 0.5), 0xbcbcbc, 'linear RGB midpoint');
eq(mixHex(0x3f9eee, 0x080a26, 0), 0x3f9eee, 'colour start');
eq(mixHex(0x3f9eee, 0x080a26, 1), 0x080a26, 'colour end');
eq(loopOf(5999), 1, 'first loop'); eq(loopOf(6000), 2, 'second loop');
eq(dayPhaseAt(4000), 'night', 'Neon night'); eq(dayPhaseAt(3500), 'night', 'tunnel night');
eq(dayPhaseAt(5300), 'dawn', 'dawn phase');
for (const [id, k, expected] of [
  ['bridge', 10, { chunk: false, facade: null, dress: 'cable10', portal: ['tower', 10, 0] }],
  ['bridge', 24, { chunk: false, facade: null, dress: 'cable24', portal: ['vapur', 0, Math.PI] }],
  ['tunnel', 0, { chunk: false, facade: null, dress: 'shell', portal: ['mouth', 10, 0] }],
  ['tunnel', 17, { chunk: false, facade: null, dress: 'shell', portal: ['mouth', -10, Math.PI] }],
  ['tunnel', 9, { chunk: false, facade: null, dress: 'station1', portal: null }],
  ['neon', 0, { chunk: true, facade: 'neon', dress: null, portal: ['gantry', 0, 0] }],
  ['chinatown', 0, { chunk: true, facade: 'chinatown', dress: 'ct0', portal: ['gate', 10, 0] }],
  ['dawn', 0, { chunk: true, facade: 'midtown', dress: null, portal: ['midtownSign', 10, 0] }],
]) eq(json(dressFor(id, k, 1)), json(expected), `${id} dressing ${k}`);
for (let serial = 0; serial <= 700; serial++) {
  const live = new Set();
  for (let n = serial; n < serial + 13; n++) {
    const d = segCentre(n), [id, k] = districtInfo(d), portal = dressFor(id, k, loopOf(d)).portal;
    if (portal) { ok(!live.has(portal[0]), `portal ${portal[0]} reusable at ${serial}`); live.add(portal[0]); }
  }
}
const announcements = [];
let lastDistrict = null;
for (let d = 0; d <= 13000; d++) {
  const event = districtEvent(lastDistrict, d);
  if (event) { announcements.push([d, event.id, event.lap]); lastDistrict = event.id; }
}
eq(json(announcements), json([[0, 'midtown', 1], [1440, 'chinatown', 1], [2480, 'bridge', 1],
  [3280, 'tunnel', 1], [3640, 'neon', 1], [5140, 'dawn', 1], [5940, 'midtown', 2],
  [7440, 'chinatown', 2], [8480, 'bridge', 2], [9280, 'tunnel', 2], [9640, 'neon', 2], [11140, 'dawn', 2], [11940, 'midtown', 3]]), 'exact district events');
ok(announcements.every((e, i) => i === 0 || e[1] !== announcements[i - 1][1]), 'no repeated district');
const phaseStorage = { sunPos: [0, 0, 0] }, discStorage = [0, 0, 0, 0];
eq(phaseAt(1500, phaseStorage), phaseStorage, 'reused phase storage');
eq(discAt(2700, discStorage), discStorage, 'reused disc storage');
eq(json(discStorage), json([0.5, 0.27, 0.11, 0xfff0a0]), 'approved sunset disc');

const cityEvents = [];
const announcer = createAnnouncer((name, detail) => cityEvents.push([name, detail]));
for (const d of [0, 1440, 1441, 2480]) announcer.update(d);
eq(json(cityEvents), json(['midtown', 'chinatown', 'bridge'].map((id) => ['districtEnter', { id, lap: 1 }])), 'city announcer emits three entries');
announcer.reset(); announcer.update(0);
eq(json(cityEvents[3]), json(['districtEnter', { id: 'midtown', lap: 1 }]), 'reset announces Midtown again');
for (const name of ['facadeHook', 'facadeHook2', 'paintAtlas', 'paintGlow', 'paintFacadePixels', 'drawChinatownAtlas', 'drawChinatownGlow',
  'drawNeonAtlas', 'drawNeonGlow', 'drawTunnelAtlas', 'drawSkylineMask', 'drawShore', 'drawWater', 'drawTabela',
  'drawBuglePage', 'drawRecordBoard', 'drawTopFive', 'glyph']) eq(typeof cityTex[name], 'function', `node-safe painter ${name}`);

// ---------- 11.3 task 8: unchanged catalogue and exact news boundaries ----------
{
  const base = { score: 0, best: 20000, mult: 1, d: 0, stumbleD: -1, night: false, loop: 1, dawn: false };
  const slots = buildSlots({ name: 'OĞUZ', best: 0, mult: 3, skin: 'unknown', runs: 0 });
  eq(slots.length, 16, 'first-run Bugle has sixteen slots');
  ok(!json(slots).includes('{N}') && !json(slots).includes('{X}') && slots.every((s) => !s.row?.some((t) => t.includes('{'))), 'first-run copy has no unfilled tokens');
  eq(bugleDeck(base)[0], SLOT.SKIN, 'calm deck leads with selected character');
  eq(bugleDeck({ ...base, score: 15000 })[0], SLOT.CHASE5K, '5000 countdown boundary');
  ok(!bugleDeck({ ...base, best: 9999, score: 5000 }).includes(SLOT.CHASE5K), '5000 headline needs a 10000 record');
  eq(bugleDeck({ ...base, score: 19900 })[0], SLOT.CHASE100, '100 countdown boundary');
  eq(bugleDeck({ ...base, score: 20001 })[0], SLOT.BROKEN, 'broken record leads the deck');
  for (const score of [0, 50, 20001]) ok(!bugleDeck({ ...base, best: 0, score }).some((s) => [SLOT.BROKEN, SLOT.CHASE5K, SLOT.CHASE1K, SLOT.CHASE100].includes(s)), 'first run never chases an absent record');
  eq(CONFIG.city.stumbleNews, 600, 'unchanged catalogue matches configured stumble duration');
  ok(bugleDeck({ ...base, d: CONFIG.city.stumbleNews, stumbleD: 0 }).includes(SLOT.STUMBLE), 'stumble includes last configured metre');
  ok(!bugleDeck({ ...base, d: CONFIG.city.stumbleNews + 1, stumbleD: 0 }).includes(SLOT.STUMBLE), 'stumble expires next metre');
  let prev = 0, hits = 0;
  for (let score = 0; score <= 25000; score += 7) { if (recordPassed(prev, score, 20000)) hits++; ok(!recordPassed(prev, score, 0), 'no first-run recordPass'); prev = score; }
  eq(hits, 1, 'rising score crosses record exactly once');
}

const { game, jumpScale } = await import('../src/game.js');
game.world = { update() {}, reset() {} };
game.player = { update() {}, reset() {}, handleAction() {} };
game.intro = null;

// ---------- skor: mesafe çarpanla birikir, altın çarpılmaz ----------
game.mult.base = 3;
game.start();
eq(game.state.mode, 'running', 'start() starts a run');
for (let i = 0; i < 10; i++) game.update(0.1);
eq(game.state.multiplier, 3, 'multiplier = (base + run + temp) * factor');
eq(game.state.score, Math.floor(game.state.distance * CONFIG.scorePerMeter * 3), 'distance score is multiplied');
ok(game.state.score > Math.floor(game.state.distance * CONFIG.scorePerMeter), 'multiplied beats the old formula');

game.halted = true;                 // halted kare: mesafe yerinde sayılır, skor satırı yine çalışır
const before = game.state.score;
game.state.coins = 10;
game.update(0.1);
eq(game.state.score - before, 10 * CONFIG.coinScore, 'coins add coinScore, never multiplied');
game.halted = false;

game.mult.run = 5; game.mult.temp = 2; game.mult.factor = 2;
game.restart();
eq(game.mult.base, 3, 'base survives a run');
eq(game.mult.run, 0, 'run boost resets');
eq(game.mult.temp, 0, 'temp boost resets');
eq(game.mult.factor, 1, 'factor resets');
eq(game.state.multiplier, 3, 'the first frame already runs at x3');
eq(game.state.score, 0, 'score resets');
eq(game.state.coins, 0, 'coins reset');

// ---------- 11.5 görev 1: olay çarpanı, satır yardımcıları ----------
game.mult.event = 2;
game.update(0.1);
eq(game.state.multiplier, (game.mult.base + game.mult.run + game.mult.temp + 2) * game.mult.factor, 'event multiplier pays the score');
game.restart();
eq(game.mult.event, 0, 'the event multiplier resets at a run start');

eq(json(descLanes({ type: 'gap' })), json([0, 1, 2]), 'a gap spans all lanes');
eq(json(descLanes({ type: 'gate' })), json([0, 1, 2]), 'a gate spans all lanes');
eq(json(descLanes({ type: 'girder', open: 0 })), json([1, 2]), 'the girder covers the centre and the other outer lane');
eq(json(descLanes({ type: 'girder', open: 2 })), json([1, 0]), 'from the other side the covered lanes swap');
eq(json(descLanes({ type: 'low', lane: 2 })), json([2]), 'a normal obstacle keeps its lane');

eq(girderOffset(0, 2), -1.1, 'parked over the covered lanes');
eq(girderOffset(0, 0), 1.1, 'parked over the covered lanes (from the other side)');
ok(Math.abs(girderOffset(2.2, 2) - 1.1) <= 1e-9, 'at the far end of the swing it hangs over the open lane');
eq(girderOffset(1.2, 2), -1.1, 'it is already parked at lockTime');
for (const open of [0, 2]) {
  for (let t = 0; t <= 8 + 1e-9; t += 0.05) ok(Math.abs(girderOffset(t, open)) <= 1.1 + 1e-9, `girder stays within amp (open ${open}, tau ${t.toFixed(2)})`);
}
eq(descLength({ type: 'gap', len: 4.5 }), 4.5, 'a gap is as long as its len');
eq(descLength({ type: 'girder', len: 0.5 }), 0.5, 'a girder is as long as its len');

// ---------- 11.5 görev 5: seeded rows/zones, extras on every block ----------
{
  const generate = () => {
    const gen = new PatternGenerator(7919);
    let blocks = 0, extras = 0, specials = 0, calm = 0;
    const out = [];
    gen.addExtra((ctx) => {
      extras++;
      if (ctx.routeFree) ctx.push({ type: 'pickup', lane: ctx.route, d: (ctx.routeFree[0] + ctx.routeFree[1]) / 2, y: 1 });
    });
    while (gen.cursor < 30000) {
      const due = gen.cursor >= Math.min(gen.nextRowD, gen.nextEventD);
      const start = out.length;
      gen._block(out); blocks++;
      const batch = out.slice(start);
      const special = batch.some((o) => ['gap', 'gate', 'girder', 'event'].includes(o.type));
      if (special) specials++;
      else if (due) calm++;
      if (special || due) ok(!batch.some((o) => o.type === 'pickup'), 'special/calm blocks suppress pickups');
      eq(extras, blocks, 'extra exactly once per block, including safe start');
    }
    ok(specials > 0 && calm > 0, 'special and draining calm blocks exercised');
    for (const type of ['gap', 'gate', 'girder', 'event']) ok(out.some((o) => o.type === type), `${type} generated`);
    return out;
  };
  eq(json(generate()), json(generate()), 'same seed gives identical descriptors over 30 km');
  for (let seed = 1; seed <= 150; seed++) {
    eq(json(new PatternGenerator(seed).generateUntil(30000)), json(new PatternGenerator(seed).generateUntil(30000)), '150 seeds: deterministic descriptors over 30 km');
  }
}

// ---------- 11.3 görev 11: a row is placed only in its home district ----------
{
  const R = CONFIG.patterns.rows;
  for (const free of [1600, 2400]) {
    const v = speedAt(free), shiftWin = v * (CONFIG.laneSwitchTime + CONFIG.patterns.reactionTime) + 2;
    const gen = new PatternGenerator(9), stream = createRng(9);
    const out = [];
    stream();                                    // the one roll every due block consumes
    eq(gen._row(out, free, v, 0, shiftWin, 1), null, `no row type is at home at ${free} m`);
    eq(out.length, 0, 'the masked block places no row descriptor');
    eq(gen.nextRowD, R.firstAt, 'the row stays due instead of being spent');
    eq(gen.rng(), stream(), 'the existing roll is consumed even when no row results');
  }
  const free = 2800, v = speedAt(free), shiftWin = v * (CONFIG.laneSwitchTime + CONFIG.patterns.reactionTime) + 2;
  const gen = new PatternGenerator(9);
  gen.lastRow = 'gap';
  const out = [];
  ok(gen._row(out, free, v, 0, shiftWin, 1) !== null, 'the no-repeat rule is dropped when only one type is at home');
  eq(out.filter((o) => o.type === 'gap').length, 1, 'that retry still places the bridge gap');
}

// ---------- 11.3 görev 11.2: a zone is Goblin only in Neon, a tunnel overlap keeps it due ----------
{
  const kinds = new Set(); let blocked = 0;
  for (const free of [400, 1200, 2000, 2800, 3300, 4400, 5600, 9300]) {
    const v = speedAt(free), gen = new PatternGenerator(9), out = [], due = gen.nextEventD;
    const end = gen._eventZone(out, free, v, 0);
    if (end === null) {
      blocked++;
      eq(out.length, 0, `a zone overlapping the tunnel places nothing at ${free} m`);
      eq(gen.nextEventD, due, `that zone stays due instead of being spent at ${free} m`);
      continue;
    }
    kinds.add(out[0].kind);
    eq(out[0].kind, districtAt(out[0].d) === 'neon' ? 'goblin' : 'venom', `zone kind follows the district it starts in at ${free} m`);
    ok(gen.nextEventD > end, `the next zone is scheduled past the one just placed at ${free} m`);
  }
  eq(json([...kinds].sort()), json(['goblin', 'venom']), 'both kinds occur and Goblin appears only in Neon');
  ok(blocked >= 2, 'the tunnel overlap branch is exercised');
  const districts = CONFIG.city.districts, tunnel = districts.findIndex(([id]) => id === 'tunnel');
  const saved = [districts[tunnel][1], districts[tunnel + 1][1]];
  try {
    districts[tunnel][1] = 3100; districts[tunnel + 1][1] = 3900;
    const duration = CONFIG.events.venom.duration + CONFIG.events.tail;
    for (const base of [0, CONFIG.city.loop]) for (const d of [3100-duration-1, 3100-duration, 3100-duration+1, 3200, 3800, 3900]) {
      const gen = new PatternGenerator(9), out = [], due = gen.nextEventD;
      const end = gen._eventZone(out, base + d - CONFIG.patterns.checkGapTime - 1, 1, 0);
      const overlap = d < 3900 && d + duration > 3100;
      eq(end === null, overlap, 'event exclusion follows retuned district boundaries, including exact endpoints and later loops');
      if (overlap) { eq(out.length, 0, 'retuned tunnel places no event'); eq(gen.nextEventD, due, 'retuned rejection leaves event due'); }
    }
  } finally {
    [districts[tunnel][1], districts[tunnel + 1][1]] = saved;
  }
}

// ---------- 11.5 görev 6: pure event rows and timing ----------
{
  const E = CONFIG.events, P = CONFIG.patterns;
  let lastWarn = Infinity, lastRest = Infinity;
  const rng = createRng(11506);
  for (const d of [1200, 3000, 8000, 14600, 20000, 60000, 300000]) {
    ok(warnAt(d) >= floorW(1, d), 'warning includes one-lane reaction floor');
    ok(warnAt(d) <= lastWarn && restAt(d) <= lastRest && restAt(d) > 0, 'warning/rest decrease without a finite plateau');
    lastWarn = warnAt(d); lastRest = restAt(d);
    ok(doubleChance(d) <= 0.6, 'two-lane chance is capped');
    ok(E.goblin.lead >= Math.max(E.warnEasy, floorW(2, d)) + 0.1, 'Goblin lead covers every row warning');
    for (let mask = 1; mask < 8; mask++) for (let aim = 0; aim < 3; aim++) {
      const prev = [0, 1, 2].map((l) => !!(mask & (1 << l)));
      if (!prev[aim]) continue;
      for (let n = 0; n < 500; n++) {
        let draws = 0;
        const row = nextRow(() => { draws++; return rng(); }, prev, aim, d);
        eq(draws, 2, 'each row consumes exactly two draws');
        ok(row.deadly.some((v) => !v) && row.deadly[aim], 'aim is deadly and at least one lane is safe');
        let delta = 0;
        for (let l = 0; l < 3; l++) if (prev[l]) {
          const distances = [0, 1, 2].filter((c) => !row.deadly[c]).map((c) => Math.abs(c - l));
          delta = Math.max(delta, Math.min(...distances));
        }
        eq(row.delta, delta, 'delta matches brute-force worst escape');
        ok(row.warn >= floorW(delta, d), 'row covers its full escape floor');
        ok(row.warn >= P.minReaction + delta * CONFIG.laneSwitchTime, 'row retains human reaction plus every lane crossing');
      }
    }
  }
  eq(doubleChance(1200), 0, 'first Venom has single-lane strikes');
  ok(E.venom.duration - E.venom.intro - E.venom.outro >= 3 * (warnAt(1200) + E.venom.slamTime + restAt(1200)), 'at least three strikes fit');
  eq(json(rewardFor('venom', 4, 0)), json({ coins: 45, mult: 3, clean: true }), 'flawless Venom reward');
  eq(json(rewardFor('goblin', 5, 1)), json({ coins: 30, mult: 1, clean: false }), 'survived Goblin reward');
  eq(nearestSafe([true, false, false], 0), 1, 'nearest centre escape');
  eq(nearestSafe([true, true, false], 0), 2, 'two-lane escape');
  eq(nearestSafe([false, true, false], 1), 0, 'equal outer lanes tie left');
}

// ---------- missions.js (bozuk kayıtla yüklenir: defaults bekleniyor) ----------
store.set(KEY, '{bozuk');
// Album now loads shop with missions; install the existing market funding fixture before that import.
store.set('orumcek_kosusu_save', json({ totalCoins: 5000000, upgrades: { magnet: 0, spiderSense: 0, ironSpider: 0, heroSpecial: 0 }, bankedHeroCharge: 0, jetStarts: 0, flashBoosters: 0 }));
const ms = await import('../src/missions.js');
const sys = game.systems[game.systems.length - 1];
eq(ms.missions.set, 1, 'broken save = set 1');
eq(ms.missions.level, 0, 'broken save = level 0');
eq(json(ms.missions.items), json(ms.makeSet(1)), 'broken save = fresh missions');
eq(game.mult.base, 1, 'x1 with no finished set');
eq(store.get(KEY), '{bozuk', 'loading alone does not write');

// ---------- set üretimi ----------
eq(json(ms.makeSet(5)), json(ms.makeSet(5)), 'same set number = same missions');
const s5 = ms.makeSet(5);
eq(s5.length, 3, 'three missions per set');
eq(new Set(s5.map((i) => i.id)).size, 3, 'the three are different');
eq(s5[0].progress, 0, 'missions start at 0');
eq(s5[0].done, false, 'missions start open');
const def5 = ms.MISSION_POOL.find((d) => d.id === s5[0].id);
eq(s5[0].goal, ms.goalFor(def5, 5), 'the goal is what the set says for that mission');
eq(ms.goalFor({ base: 10, growth: 25 }, 5), 110, 'goal = base + growth * (set - 1)');
eq(ms.goalFor({ base: 2, growth: 1, max: 5 }, 9), 5, 'a capped goal stops at the cap');
eq(ms.missionText('coins', 50), '50 altın topla', 'Turkish text carries the amount');
eq(ms.missionText('sense', 7), 'Örümcek hissiyle 7 kez kaç', 'text template');
ok(ms.MISSION_POOL.every((d) => d.base >= 1 && d.growth >= 1), 'every pool amount is at least 1');
eq(ms.MISSION_POOL.filter((d, i, a) => a.findIndex((x) => x.id === d.id) === i).length, ms.MISSION_POOL.length, 'pool ids are unique');

// ---------- saf sayma ----------
const pure = [{ id: 'jump', goal: 3, progress: 0, done: false }];
eq(ms.count(pure, 'coins').length, 0, 'a foreign event counts nowhere');
eq(pure[0].progress, 0, 'and does not advance anything');
ms.count(pure, 'jump');
eq(pure[0].progress, 1, 'a counted event advances progress');
const finished = ms.count(pure, 'jump', 2);
eq(finished.length, 1, 'reaching the goal completes the mission');
eq(pure[0].done, true, 'done flag set');
eq(pure[0].progress, 3, 'progress stops at the goal');
eq(ms.count(pure, 'jump').length, 0, 'a finished mission does not count again');
eq(ms.reach(pure, 'jump', 0).length, 0, 'a finished mission is never re-measured');

// ---------- olay kabloları: sayma, ölçme, kaydetme zamanı, set bitimi ----------
const doneIds = [];
const setUps = [];
const { events, emit } = await import('../src/events.js');
events.addEventListener('missionDone', (e) => doneIds.push(e.detail.id));
events.addEventListener('missionSet', (e) => setUps.push(e.detail));

ms.missions.set = 1;
ms.missions.level = 0;
ms.missions.items = [
  { id: 'coinsRun', goal: 3, progress: 0, done: false },
  { id: 'powerup', goal: 3, progress: 0, done: false },
  { id: 'noStumble', goal: 100, progress: 0, done: false },
];
game.state.coins = 0; game.state.distance = 0; game.state.score = 0;

store.set(KEY, 'sentinel');
emit('coin');
eq(ms.missions.items[0].progress, 1, 'a coin counts into the run mission');
eq(store.get(KEY), 'sentinel', 'plain progress is not saved');

emit('pickup', { type: 'sense' });
eq(ms.missions.items[1].progress, 1, 'a pickup counts as a power-up');
emit('pickup', { type: 'magnet' });
eq(ms.missions.items[1].progress, 2, 'the magnet pickup is a power-up too');
eq(doneIds.length, 0, 'nothing announced before a goal is reached');

game.state.distance = 40;
emit('stumble');
game.state.distance = 90;
sys.update();
eq(ms.missions.items[2].progress, 50, 'metres are measured since the last stumble');
game.state.distance = 10;
sys.update();
eq(ms.missions.items[2].progress, 0, 'a stumble drops the stretch back to 0');
game.state.distance = 200;
sys.update();
eq(ms.missions.items[2].done, true, '100 metres without a stumble completes it');
eq(json(doneIds), json(['noStumble']), 'missionDone {id} fired');
ok(store.get(KEY) !== 'sentinel', 'completing saves');

emit('coin'); emit('coin');
eq(ms.missions.items[0].done, true, 'three coins in one run complete the run mission');
emit('pickup', { type: 'web' });
eq(ms.missions.set, 2, 'a finished set moves on');
eq(ms.missions.level, 1, 'and raises the level');
eq(game.mult.base, 2, 'base = 1 + finished sets');
eq(json(ms.missions.items), json(ms.makeSet(2)), 'the new set is generated');
eq(json(setUps), json([{ set: 2, multiplier: 2 }]), 'missionSet {set, multiplier} fired');
eq(json(doneIds), json(['noStumble', 'coinsRun', 'powerup']), 'each mission announced once');
eq(json(JSON.parse(store.get(KEY)).items), json(ms.makeSet(2)), 'the save holds the new set');

// ---------- mıknatıs / Iron Spider / his ayrı sayılır ----------
ms.missions.items = [
  { id: 'magnet', goal: 1, progress: 0, done: false },
  { id: 'iron', goal: 1, progress: 0, done: false },
  { id: 'sense', goal: 1, progress: 0, done: false },
];
emit('pickup', { type: 'web' });
eq(ms.missions.items[0].progress, 0, 'only a magnet pickup counts as a magnet');
emit('pickup', { type: 'magnet' });
eq(ms.missions.items[0].done, true, 'magnet pickup counts');
emit('ironSave');
emit('senseDodge');
eq(ms.missions.set, 3, 'the second finished set moves on again');
eq(game.mult.base, 3, 'x3 after two sets');
eq(json(setUps.map((u) => u.multiplier)), json([2, 3]), 'each set announces its own multiplier');

// ---------- ölçülen puan görevleri ----------
ms.missions.items = [
  { id: 'scoreRun', goal: 1000, progress: 0, done: false },
  { id: 'noCoins', goal: 2000, progress: 0, done: false },
  { id: 'slide', goal: 2, progress: 0, done: false },
];
game.state.score = 600; game.state.coins = 0;
sys.update();
eq(ms.missions.items[0].progress, 600, 'the run score is measured');
eq(ms.missions.items[1].progress, 600, 'so is the coin-free run score');
game.state.coins = 1;
sys.update();
eq(ms.missions.items[1].progress, 0, 'a coin voids the coin-free mission for this run');
eq(ms.missions.items[0].progress, 600, 'the plain run-score mission keeps its progress');
game.state.coins = 0; game.state.score = 1000;
sys.update();
eq(ms.missions.items[0].done, true, 'the run score goal completes it');
eq(ms.missions.items[1].done, false, 'the voided one stays open');
game.state.score = 2000;
sys.update();
eq(ms.missions.items[1].done, true, 'a coin-free run still reaches its goal');
emit('slide'); emit('slide');
eq(ms.missions.set, 4, 'all three done = the next set');

// ---------- "tek koşuda" sıfırlanması ----------
ms.missions.items = [
  { id: 'coinsRun', goal: 5, progress: 4, done: false },
  { id: 'jump', goal: 5, progress: 2, done: false },
  { id: 'scoreRun', goal: 1200, progress: 1500, done: true },
];
sys.reset();
eq(ms.missions.items[0].progress, 0, 'a "tek koşuda" mission starts over every run');
eq(ms.missions.items[1].progress, 2, 'a total mission keeps its progress');
eq(ms.missions.items[2].done, true, 'a finished mission stays finished');

emit('gameover', { score: 10, coins: 2, distance: 30 });
eq(json(JSON.parse(store.get(KEY)).items[1]), json({ id: 'jump', goal: 5, progress: 2, done: false }), 'game over saves');

// ---------- B1: koşu başka nasıl biterse bitsin görev ilerlemesi kaydedilir ----------
ms.missions.items = [
  { id: 'jump', goal: 5, progress: 0, done: false },
  { id: 'coinsRun', goal: 5, progress: 0, done: false },
  { id: 'lane', goal: 5, progress: 0, done: false },
];
game.restart();                        // the run is live
store.set(KEY, 'sentinel');
emit('jump'); emit('jump');
eq(store.get(KEY), 'sentinel', 'plain progress is still not saved on every event');
game.pause();
ok(store.get(KEY) !== 'sentinel', 'a pause writes the save');
eq(JSON.parse(store.get(KEY)).items[0].progress, 2, 'with what the run has done so far');
emit('jump');
game.toMenu();
eq(JSON.parse(store.get(KEY)).items[0].progress, 3, 'quitting to the menu saves it');
game.restart();
store.set(KEY, 'sentinel');
emit('jump');
game.restart();
eq(JSON.parse(store.get(KEY)).items[0].progress, 4, 'the next run start saves the run that ended');

// ---------- çarpan tavanı ----------
const capped = { set: 1, level: 0, items: ms.makeSet(1) };
let up = null;
for (let i = 0; i < 60; i++) {
  for (const it of capped.items) { it.progress = it.goal; it.done = true; }
  up = ms.completeSet(capped) || up;
}
eq(capped.level, 29, 'the level stops at 29 finished sets');
eq(up.multiplier, 30, 'the multiplier never passes x30');

// ---------- eski / uyumsuz kayıt ----------
const pendingBeforeLegacyMission = store.get('spidey.album.v1');
store.set('spidey.album.v1', json({ v: 1, runSeq: 0, pendingRun: null })); // old-format fixture has no modern close intent
store.set(KEY, json({ set: 3, level: 2, items: [{ id: 'coins', goal: 999, progress: 0, done: false }, { id: 'jump', goal: 30, progress: 0, done: false }, { id: 'lane', goal: 25, progress: 0, done: false }] }));
const msOld = await import('../src/missions.js?stale');
eq(msOld.missions.set, 3, 'a stale save (pool changed) keeps its set');
eq(msOld.missions.level, 2, 'a stale save keeps its level = the earned multiplier');
eq(json(msOld.missions.items), json(ms.makeSet(3)), 'a stale save gets that set\'s fresh missions');
if (pendingBeforeLegacyMission) store.set('spidey.album.v1', pendingBeforeLegacyMission);

// D.6: typed listeners count only their mission and preserve earned set/level.
{
  const ids = ['gapJump', 'gateSlide', 'girderPass', 'venomDodge', 'goblinDodge', 'eventClean'];
  for (const id of ids) {
    const def = ms.MISSION_POOL.find((d) => d.id === id);
    ok(def && !def.onerun, `${id} accumulates across runs`);
    for (let set = 1; set <= 80; set++) ok(ms.goalFor(def, set) <= def.max, `${id} goal capped at set ${set}`);
  }
  const saved = { ...ms.missions };
  ms.missions.items = ids.map((id) => ({ id, goal: 100, progress: 0, done: false }));
  emit('rowPass', { type: 'gap', position: { x: 0, y: 1, z: 0 } });
  eq(json(ms.missions.items.map((i) => i.progress)), '[1,0,0,0,0,0]', 'gap rowPass bumps only gapJump');
  emit('rowPass', { type: 'gate' }); emit('rowPass', { type: 'girder' }); emit('rowPass', { type: 'low' });
  emit('eventDodge', { kind: 'venom' }); emit('eventDodge', { kind: 'goblin' }); emit('eventDodge', { kind: 'unknown' });
  eq(json(ms.missions.items.map((i) => i.progress)), '[1,1,1,1,1,0]', 'rows and dodges have typed mission listeners');
  emit('eventEnd', { clean: false }); emit('eventEnd', { clean: true, aborted: true }); emit('eventEnd', { aborted: true });
  eq(ms.missions.items[5].progress, 0, 'unclean or aborted event cannot count as clean');
  emit('eventEnd', { clean: true, aborted: false }); eq(ms.missions.items[5].progress, 1, 'completed clean event counts');
  game.restart(); eq(json(ms.missions.items.map((i) => i.progress)), '[1,1,1,1,1,1]', 'six new missions survive restart');
  Object.assign(ms.missions, saved);
}

// ---------- Bugle Manşeti çarpanı ve Örümcek Yayı sıçrayışı (game.js okur) ----------
game.state.bugleTime = 0;
game.restart();
eq(game.mult.factor, 1, 'no bugle = factor 1');
game.state.bugleTime = CONFIG.bugle.duration;
game.update(0.1);
eq(game.mult.factor, 2, 'bugleTime > 0 = factor 2');
eq(game.state.multiplier, (game.mult.base + game.mult.run + game.mult.temp) * 2, 'the multiplier carries the x2');
game.state.bugleTime = 0;
game.update(0.1);
eq(game.mult.factor, 1, 'when the bugle runs out the x2 is gone');
game.state.bugleTime = 4;
game.restart();
eq(game.state.bugleTime, 0, 'a run start clears the bugle');
eq(game.mult.factor, 1, 'and no stale x2 survives it');

eq(jumpScale(), 1, 'a normal jump is the normal height');
game.state.springTime = CONFIG.spring.duration;
eq(jumpScale(), CONFIG.spring.jumpScale, 'the spring raises the default jump');
game.state.springTime = 0;
eq(jumpScale(), 1, 'and drops it back');

// a normal jump must never clear a girder or an event slam (those are lane-change dodges), nor the slide bar
ok(CONFIG.jumpHeight <= CONFIG.obstacles.girder.top - 0.1, 'normal jump apex stays 0.1 m under the girder top');
ok(CONFIG.jumpHeight < CONFIG.events.hitHeight, 'normal jump apex stays under the event hit height');
ok(CONFIG.jumpHeight + CONFIG.playerHeight > CONFIG.obstacles.high.bottom && CONFIG.jumpHeight < CONFIG.obstacles.high.top, 'a jump still hits the slide bar');
// ---------- Flaş Fotoğraf (market sarf: koşu başı çarpan takviyesi) ----------
// a fat wallet: the market block below buys every six power-up upgrade to its maxLevel
store.set('orumcek_kosusu_save', json({ totalCoins: 5000000, upgrades: { magnet: 0, spiderSense: 0, ironSpider: 0, heroSpecial: 0 }, bankedHeroCharge: 0, jetStarts: 0, flashBoosters: 0 }));
const shop = await import('../src/shop.js');
const { FlashBooster } = await import('../src/powerups/flash.js');
const boosts = [];
events.addEventListener('flashBoost', (e) => boosts.push(e.detail.bonus));

game.restart();
game.state.intro = false;
game.state.time = 0;
const fl = new FlashBooster();
eq(fl.available, false, 'no stock = no boost');
eq(fl.use(), false, 'and nothing is spent');

ok(shop.buyFlashBooster(), 'the market sells one');
eq(fl.count, 1, 'the stock is in the save');
eq(fl.available, true, 'inside the first 7 s of a run it is usable');
game.state.intro = true;
eq(fl.available, false, 'not during the intro clip');
game.state.intro = false;
game.state.time = 8;
eq(fl.available, false, 'and not after the window');
eq(fl.windowLeft, 0, 'the window shows 0');
game.state.time = 3;
eq(fl.windowLeft, 4, 'the window counts down');

eq(fl.use(), true, 'one tap spends it');
eq(boosts.length, 1, 'and announces the boost');
eq(game.mult.run, 5, 'the first tap = x5');
eq(fl.count, 0, 'the stock is empty');
eq(shop.buyFlashBooster(), true, 'buy another');
eq(shop.buyFlashBooster(), true, 'and another');
eq(fl.use(), true, 'the second run use works');
eq(game.mult.run, 6, 'the second tap = x6');
ok(shop.buyFlashBooster(), 'and a third');
eq(fl.use(), true, 'the third use works');
eq(game.mult.run, 7, 'the third tap = x7');
eq(fl.available, false, 'three is the cap for one run');
eq(fl.use(), false, 'and a fourth tap spends nothing');
eq(fl.count, 1, 'so the stock stays where it was');
game.update(0.1);
eq(game.state.multiplier, (game.mult.base + 7) * game.mult.factor, 'the run part pays the score');
fl.reset();
game.mult.run = 0;
eq(fl.use(), true, 'a fresh run can spend the spare');
eq(game.mult.run, 5, 'and it starts at x5 again');

// Real geometry/projection must load before the lightweight resolver used below.
{
  const THREE = await import('three');
  const { mockCanvas } = await import('./mock-canvas.mjs');
  const { readFile } = await import('node:fs/promises');
  const { runInNewContext } = await import('node:vm');
  const { curve } = await import('../src/curve.js');
  const { laneX, createBlobShadow } = await import('../src/world.js');
  const { createVenom } = await import('../src/models/venom.js');
  const { createSpiderman } = await import('../src/models/spiderman.js');
  const { createTendrils, createLaneWarnings } = await import('../src/event-art.js');
  const savedDocument = globalThis.document;
  globalThis.document = { createElement: () => mockCanvas() };
  // Private bus/game isolate the real director and chase rig from the rest of this suite.
  const events = new EventTarget(), game = {
    state: { mode: 'running', intro: false, speed: 26, tracerTime: 0, senseTime: 0 },
    mult: {}, world: { distance: 20000 }, halted: false, speedOverride: null,
  };
  const emit = (name, detail = {}) => events.dispatchEvent(new CustomEvent(name, { detail }));
  const globals = { THREE, Vector3: THREE.Vector3, CONFIG, curve, game, events, emit,
    createBlobShadow, laneX, createRng, nextRow, nearestSafe, warnAt, restAt, rewardFor };
  const load = async (path, name) => runInNewContext((await readFile(new URL(path, import.meta.url), 'utf8'))
    .replace(/^import .*$/gm, '').replaceAll('export ', '') + `\n${name};`, globals);
  const CameraRig = await load('../src/camera.js', 'CameraRig');
  const Chaser = await load('../src/chaser.js', 'Chaser');
  const RoadEvents = await load('../src/road-events.js', 'RoadEvents');
  const venom = createVenom(), hero = createSpiderman(), tendrils = createTendrils(), warnings = createLaneWarnings();
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 500), rig = new CameraRig(camera);
  const player = { x: 0, y: 0, floorY: 0, lane: 1, root: hero.root };
  const obstacles = { seed: 11507, hooks: { onEventZone() {} }, active: [], graced: true };
  Object.assign(game, { camera, cameraRig: rig, player, obstacles });
  const chaser = new Chaser(new THREE.Scene(), player, obstacles, venom);
  const director = new RoadEvents({ player, obstacles, chaser, cameraRig: rig, art: { tendrils, warnings } });
  const p = new THREE.Vector3(), normal = new THREE.Vector3();
  const project = () => { p.x += curve.offsetAt(p.z); return p.project(camera); };
  const bounds = (root) => {
    root.updateWorldMatrix(true, true);
    const boxes = [];
    root.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const box = new THREE.Box3(), a = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal;
      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i);
        // Match the outline vertex shader, as well as the curved-world shader.
        const thickness = mesh.material.userData.outlineThickness?.value || 0;
        if (thickness) p.addScaledVector(normal.fromBufferAttribute(n, i).normalize(), thickness);
        p.applyMatrix4(mesh.matrixWorld); box.expandByPoint(project());
      }
      boxes.push(box);
    });
    return boxes;
  };
  const frame = (dt) => {
    if (game.state.mode === 'paused') return;
    hero.update(dt, 26); chaser.update(dt); director.update(dt);
    chaser.root.rotation.z = -curve.bank * CONFIG.curve.lean;
    rig.update(dt, player); camera.updateMatrixWorld();
  };
  const start = (width, height, lane, jump) => {
    director.reset(); game.state.mode = 'running';
    player.lane = lane; player.x = laneX(lane); player.y = jump;
    hero.root.position.set(player.x, jump, 0);
    rig.resize(width, height); rig.snap(player); chaser.reset();
    ok(director.start('venom'), 'projection fixture starts the real Venom event');
  };
  const measurements = [];
  for (const [width, height] of [[390, 844], [844, 390]]) {
    let clearance = Infinity, playerEdge = Infinity, samples = 0, largestArea = 0, largestAt = 0;
    for (const bend of [-1, 0, 1]) for (const lane of [0, 1, 2]) for (const jump of [0, CONFIG.jumpHeight]) {
      curve.bank = bend;
      const offsets = curve.uniforms.curveX.value;
      for (let i = 0; i < offsets.length; i++) offsets[i] = bend * (i * CONFIG.curve.sampleStep) ** 2 / (2 * CONFIG.curve.radiusMin);
      start(width, height, lane, jump);
      for (let i = 0; i < 595; i++) {
        frame(1 / 60);
        if (director.strike?.phase !== 'warn') continue;
        samples++;
        const tendrilBoxes = tendrils.flatMap(t => bounds(t.mesh));
        const boxes = [...tendrilBoxes, ...bounds(chaser.root)];
        const area = tendrilBoxes.reduce((sum, b) => sum + (b.max.x - b.min.x) * (b.max.y - b.min.y), 0);
        if (area > largestArea) { largestArea = area; largestAt = director.t; }
        for (const marker of warnings.root.children.filter((m, i) => i % 2 === 0)) {
          marker.getWorldPosition(p); project();
          ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1, 'all three warning centres stay in view');
          for (const b of boxes) {
            const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x) * width / 2;
            const dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y) * height / 2;
            const gap = Math.hypot(dx, dy);
            ok(gap > 0, 'warning centre is outside every real tendril/Venom mesh screen box');
            clearance = Math.min(clearance, gap);
          }
        }
        for (const b of bounds(hero.root)) {
          const edge = Math.min((1 - Math.max(Math.abs(b.min.x), Math.abs(b.max.x))) * width / 2,
            (1 - Math.max(Math.abs(b.min.y), Math.abs(b.max.y))) * height / 2);
          ok(edge > 0 && b.min.z > -1 && b.max.z < 1, 'whole real player including outlines stays in view');
          playerEdge = Math.min(playerEdge, edge);
        }
      }
    }
    ok(samples > 0 && largestAt > 0, 'pre-strike maximum and all warning frames were projected');
    measurements.push({ viewport: `${width}x${height}`, clearance, playerEdge, largestAt,
      height: camera.position.y, pitch: THREE.MathUtils.radToDeg(Math.atan2(camera.position.y - rig._look.y, camera.position.z + CONFIG.camera.lookAhead)) });
  }
  curve.bank = 0; curve.uniforms.curveX.value.fill(0);
  start(390, 844, 1, 0);
  frame(.175); eq(rig.raise, CONFIG.events.venom.cameraRaise / 2, '0.35 s smoothstep is halfway at 0.175 s');
  frame(.175); eq(rig.raise, CONFIG.events.venom.cameraRaise, 'raised pose reaches its exact target at 0.35 s');
  game.state.mode = 'paused'; const frozen = json([camera.position, camera.quaternion, rig.raise, director.t]);
  frame(1); eq(json([camera.position, camera.quaternion, rig.raise, director.t]), frozen, 'pause freezes owned camera and event');
  game.state.mode = 'running'; frame(1 / 60);
  for (const reason of ['resolve', 'abort', 'gameover', 'menu']) {
    start(390, 844, 1, 0); frame(.35);
    if (reason === 'gameover') emit('gameover');
    else if (reason === 'menu') { director.reset(); rig.snap(player); }
    else director._end(reason === 'abort');
    rig.update(.25, player);
    if (reason !== 'menu') eq(rig.raise, CONFIG.events.venom.cameraRaise / 2, `${reason}: halfway back at 0.25 s`);
    if (reason === 'abort') {
      game.state.mode = 'paused'; frame(1);
      eq(rig.raise, CONFIG.events.venom.cameraRaise / 2, 'pause also freezes the return blend');
      game.state.mode = 'running';
    }
    rig.update(.25, player);
    eq(rig.raise, 0, `${reason}: exact zero raise after exit`); eq(rig.dolly, 0, `${reason}: exact zero dolly after exit`);
    const restored = json([camera.position, camera.quaternion]);
    rig.snap(player); eq(json([camera.position, camera.quaternion]), restored, `${reason}: exact normal run camera restored`);
  }
  for (const [back, follow, owner] of [[CONFIG.wall.camBack, 0, 'wall'], [2.2, 1, 'raimi']]) {
    start(390, 844, 1, 0); frame(.35);
    if (owner === 'wall') game.wall = { active: true };
    else game.heroSpecials = { active: true, mode: 'raimi' };
    rig.setDolly(back, follow); director.update(1 / 60); rig.update(.5, player);
    eq(rig._dollyTo, back, `${owner}: existing owner keeps its dolly`);
    eq(rig._followTo, follow, `${owner}: existing owner keeps its follow`);
    eq(rig.raise, 0, `${owner}: no Venom raise leaks into takeover`);
    game.wall = game.heroSpecials = null;
  }
  director.reset(); rig.snap(player);
  ok(director.start('goblin'), 'Goblin still starts');
  eq(rig._dollyTo, 0, 'Goblin camera unchanged'); eq(rig._raiseTo, 0, 'Goblin never raises the camera');
  director.reset();
  globalThis.document = savedDocument;
  console.log('Venom camera real-mesh projection:', json(measurements));
}

// ---------- kayış ritmi (player.js): spam uzatmaz, ayağa kalkış hatırlanır ----------
const { register } = await import('node:module');
register('./stub-hooks.mjs', import.meta.url); // node'da three yok: src/player.js öyle yüklenir
const { Player } = await import('../src/player.js');
const DT = 1 / 60;
const pl = new Player({ root: {}, setState() {}, update() {} });
const until = (fn, max = 300) => { let n = 0; while (!fn() && n < max) { pl.update(DT, true); n++; } return n; };

pl.reset();
pl.handleAction('down');
eq(pl.sliding, true, 'down starts a slide');
pl.handleAction('down');
pl.handleAction('down');
eq(pl.slideTimer, CONFIG.slideDuration, 'a press while sliding does not extend the slide');
// two slide bars in a row: the remembered press chains a second slide with no stand-up gap
let frames = 0, gap = 0;
while (pl._slideChain < 2 && frames < 300) { pl.update(DT, true); frames++; }
ok(Math.abs(frames * DT - CONFIG.slideDuration) <= DT, `the slide lasts exactly slideDuration (${frames} frames)`);
eq(pl.sliding, true, 'a press while sliding chains the next slide the moment it ends (two bars in a row)');
eq(pl._slideRecover, 0, 'no stand-up cooldown inside a chain');
pl.handleAction('down');
frames = until(() => !pl.sliding);
ok(pl._slideRecover > 0 && CONFIG.slideChain === 2, `after ${CONFIG.slideChain} slides in a row he must stand up for slideRecover`);

pl.handleAction('down');
eq(pl.sliding, false, 'a press during the recovery does not start a slide yet');
frames = until(() => pl.sliding);
eq(pl.sliding, true, 'the remembered press starts the next slide');
ok(Math.abs(frames * DT - CONFIG.slideRecover) <= DT, `the next slide comes exactly when the recovery ends (${frames} frames)`);

pl.reset();
// the old rhythm (stand slideRest between slides) never meets the recovery: every slide starts a fresh chain
pl.reset();
for (let i = 0; i < 4; i++) {
  pl.handleAction('down');
  ok(pl.sliding, `rhythm slide ${i + 1} starts at once`);
  until(() => !pl.sliding);
  eq(pl._slideRecover, 0, `rhythm slide ${i + 1}: no recovery after a single slide`);
  for (gap = 0; gap * DT < CONFIG.slideRest + DT / 2; gap++) pl.update(DT, true);
}
// mashing down every frame cannot keep him low: he must stand at least slideRecover per chain
pl.reset();
let low = 0, stood = 0;
for (let i = 0; i < 600; i++) { pl.handleAction('down'); pl.update(DT, true); if (pl.sliding) low++; else stood++; }
const spamStand = CONFIG.slideRecover / (CONFIG.slideChain * CONFIG.slideDuration + CONFIG.slideRecover);
ok(stood / 600 >= 0.9 * spamStand, `spamming down still stands up ${(stood / 600 * 100).toFixed(0)}% of the time`);

pl.handleAction('down');
until(() => !pl.sliding);
pl.handleAction('down');
pl.handleAction('up');
ok(!pl.grounded, 'a jump during the recovery works');
eq(pl._slideQueued, false, 'and the jump drops the remembered press');

pl.reset();
pl.handleAction('down');
until(() => !pl.sliding);
pl.handleAction('down');
pl.rescueSlide();
eq(pl.sliding, true, 'the spider-sense rescue slides through the recovery');

pl.reset();
eq(pl._slideRecover, 0, 'reset clears the recovery');

// ---------- Ağ Salınışı (powerups/swing.js): yüksekte salınır, çarpmaz, havada altın dizer ----------
const { SwingPowerup } = await import('../src/powerups/swing.js');
const SW_G = CONFIG.swing;
const graceAsk = [];
const fakeObs = {
  coins: [], _coinPool: [{ tag: 'reused' }], registered: null,
  registerPickup(kind, hooks) { this.registered = { kind, hooks }; },
  generator: { extras: [], addExtra(fn) { this.extras.push(fn); } },
  grace(s) { graceAsk.push(s); },
};
const anchors = [];
let lineHidden = 0;
const fakeWeb = {
  drawLineTo(a) { anchors.push({ x: a.x, y: a.y, z: a.z }); },
  hideLine() { lineHidden++; },
};
let venomDrops = 0;
const fakeChaser = { isNear: true, _dropBack() { venomDrops++; } };
const swingLog = [];
events.addEventListener('swingOn', () => swingLog.push('on'));
events.addEventListener('swingArc', (e) => swingLog.push(e.detail.side));
events.addEventListener('swingOff', (e) => swingLog.push(e.detail.reset ? 'reset' : 'off'));

game.restart();
game.state.intro = false;
const swing = game.addSystem(new SwingPowerup({ player: pl, obstacles: fakeObs, web: fakeWeb, chaser: fakeChaser }));
eq(fakeObs.registered.kind, 'swing', 'the swing registers its pickup');
eq(fakeObs.generator.extras.length, 1, 'and one pattern extra');
ok(fakeObs.registered.hooks.create(), 'its pickup model comes from pickup-art');

// yerleştirme: blok başına tam bir rastgele sayı (rayların determinantlığı için şart)
const pushed = [];
let rolls = 0;
const block = (A, free) => ({
  rng: () => { rolls++; return 0.05; }, A, route: 1, pickups: 0, routeFree: free,
  farFromPickup: () => true, push: (o) => pushed.push(o),
});
fakeObs.generator.extras[0](block(100, [90, 130]));
eq(rolls, 1, 'the swing extra draws exactly one random number per block');
eq(pushed.length, 1, 'a free stretch of the route lane gets a pickup');
eq(pushed[0].kind, 'swing', 'of kind swing');
fakeObs.generator.extras[0](block(120, [110, 150]));
eq(pushed.length, 1, 'the minimum gap keeps the next one away');
eq(rolls, 2, 'and the declined block still drew its one number');

// another flight owns the height: the pickup counts (obstacles.js emits it), the swing does not start
game.heroSpecials = { active: true };
swing.start();
eq(game.state.swingTime, 0, 'no swing while another flight is up');
eq(swing.active, false, 'and nothing is queued for later');
delete game.heroSpecials;

pl.reset();
game.state.speed = CONFIG.startSpeed;
const st = game.state;
swing.start();
eq(st.swingTime, SW_G.duration, 'collecting fills the countdown');
eq(pl.verticalLocked, true, 'and takes the height away from the jump');
eq(swingLog.pop(), 'on', 'swingOn announced');
eq(venomDrops, 1, 'Venom falls back');

let upFrames = 0, minY = Infinity, lockTested = false, coinsAtStop = -1;
const roof = CONFIG.obstacles.wagon.height;
while (swing.active) {
  pl.floorY = st.swingTime < 0.5 ? roof : 0;  // obstacles.js: her karede taze zemin (sonda bir vagon)
  swing.beforePlayer(DT);
  pl.update(DT, true);
  swing.update(DT);
  upFrames++;
  if (swing.time > 1 && swing.time < SW_G.duration - 1) minY = Math.min(minY, pl.y);
  if (coinsAtStop < 0 && st.swingTime <= SW_G.coinStop) coinsAtStop = fakeObs.coins.length;
  if (!lockTested && swing.time > 2) {
    lockTested = true;
    pl.handleAction('up');
    eq(pl.grounded, true, 'up does nothing while he swings');
    pl.handleAction('down');
    eq(pl.sliding, false, 'and neither does down');
    pl.handleAction('left');
    eq(pl.lane, 0, 'lanes still change');
  }
}
ok(Math.abs(upFrames * DT - SW_G.duration) <= DT * 2, `the countdown ends the swing (${upFrames} frames)`);
eq(st.swingTime, 0, 'the countdown stops at 0');
eq(swing.active, false, 'and the swing is over');
eq(pl.verticalLocked, false, 'the jump is his again');
ok(minY > CONFIG.obstacles.wagon.height, `he stays above every train roof (${minY.toFixed(2)} m)`);
ok(graceAsk.every((g) => g > 0), 'every swing frame asks for collision grace');
eq(graceAsk.length, upFrames + 1, 'once per frame, plus the landing');
eq(graceAsk[graceAsk.length - 1], 1.5, 'the landing gets the usual 1.5 s');
eq(anchors.length, upFrames, 'the web line is redrawn every frame');
eq(anchors[0].y, SW_G.height + SW_G.anchorRise, 'to an anchor high on the facade');
ok(anchors[0].z < 0, 'and ahead of him');
const arcs = swingLog.filter((v) => v === 1 || v === -1);
ok(arcs.length >= Math.floor(SW_G.duration / SW_G.arcTime) - 1, 'a new web shot each arc');
ok(arcs.every((s, i) => s === (i % 2 ? -1 : 1)), 'the anchor alternates sides');
eq(new Set(anchors.map((a) => a.x)).size, 2, 'both sides of the street');
ok(fakeObs.coins.length > 5, 'the swing lays a coin ribbon');
ok(fakeObs.coins.some((c) => c.tag === 'reused'), 'with pooled coin objects');
ok(fakeObs.coins.every((c) => c.y > CONFIG.obstacles.wagon.height), 'all of it in the air');
eq(new Set(fakeObs.coins.map((c) => c.x)).size, CONFIG.laneCount, 'the ribbon snakes over all lanes');
eq(fakeObs.coins.length, coinsAtStop, 'and stops before the landing');
eq(swingLog[swingLog.length - 1], 'off', 'swingOff announced');
ok(Math.abs(pl.y - roof) < 0.05, `he lands on the train roof under him (${pl.y.toFixed(2)} m)`);
eq(swing.surfaceY, roof, 'and the shadow floor follows it');
ok(pl.grounded, 'grounded');
ok(lineHidden > 0, 'the web line is hidden');
ok(pl.x < -CONFIG.laneWidth * 0.9, 'the lane change survived the swing');

swingLog.length = 0;
const graceBefore = graceAsk.length;
swing.start();
ok(swing.active, 'a later pickup swings again');
game.restart();
eq(st.swingTime, 0, 'a run start clears the countdown');
eq(swing.active, false, 'and the swing');
eq(pl.verticalLocked, false, 'and the height lock');
eq(swingLog[swingLog.length - 1], 'reset', 'announced as a reset, without a landing');
eq(graceAsk.length, graceBefore, 'the reset asks for no landing grace');

swingLog.length = 0;
swing.start();
game.halted = true;      // yakalanma sahnesi: dünya durur, ağ çizgisi ekranda kalamaz
swing.update(DT);
eq(swing.active, false, 'a catch ends the swing');
eq(st.swingTime, 0, 'and its countdown');
eq(graceAsk.length, graceBefore, 'the quiet end asks for no grace');
eq(swingLog[swingLog.length - 1], 'reset', 'announced without a landing');
game.halted = false;

// ---------- yeni güçler: sahte dünya ----------
const { laneX } = await import('../src/world.js');   // stub'da da aynı formül
const fakeScene = { added: [], add(...o) { this.added.push(...o); } };
const mkObs = () => {
  const asked = [];
  return {
    asked, coins: [], _coinPool: [], hooks: {}, registered: null,
    registerPickup(kind, hooks) { this.registered = { kind, hooks }; },
    generator: { extras: [], addExtra(fn) { this.extras.push(fn); } },
    grace(s) { asked.push(s); },
  };
};
// blok başına tam bir rastgele sayı + itilen toplar
const probe = (extra, log, name) => {
  let rolls = 0;
  const block = (A, lane, free, B = A + 100) => ({
    rng: () => { rolls++; return 0.05; }, A, B, route: lane, pickups: 0, routeFree: free,
    farFromPickup: () => true, push: (o) => log.push(o),
  });
  return { rolls: () => rolls, block };
};

// ---------- Ağ Kuklası (powerups/decoy.js): ilk tökezleme Venom'u yaklaştırmez ----------
const { DecoyPowerup } = await import('../src/powerups/decoy.js');
const DG = CONFIG.decoy;
let toldVenom = 0;
const dcObs = mkObs();
dcObs.hooks.onSideStumble = () => { toldVenom++; return true; };  // the chaser installed its own first
const decoyLog = [];
events.addEventListener('decoyOn', () => decoyLog.push('on'));
events.addEventListener('decoyLure', () => decoyLog.push('lure'));
events.addEventListener('decoyUse', () => decoyLog.push('use'));
events.addEventListener('decoyOff', (e) => decoyLog.push(e.detail.reset ? 'reset' : 'off'));

game.restart();
game.state.intro = false;
game.state.speed = CONFIG.startSpeed;
fakeChaser.isNear = true;
const decoy = game.addSystem(new DecoyPowerup({ player: pl, obstacles: dcObs, chaser: fakeChaser, scene: fakeScene }));
eq(dcObs.registered.kind, 'decoy', 'the decoy registers its pickup');
eq(dcObs.generator.extras.length, 1, 'and one pattern extra');
ok(dcObs.registered.hooks.create(), 'its pickup model comes from pickup-art');
const dp = [], dprobe = probe(dcObs.generator.extras[0], dp);
dcObs.generator.extras[0](dprobe.block(100, 1, [90, 130]));
eq(dprobe.rolls(), 1, 'the decoy extra draws exactly one random number per block');
eq(dp[0].kind, 'decoy', 'a free stretch of the route lane gets a decoy');
eq(dp[0].lane, 1, 'in the route lane');
dcObs.generator.extras[0](dprobe.block(120, 1, [110, 150]));
eq(dp.length, 1, 'the minimum gap keeps the next one away');
eq(dprobe.rolls(), 2, 'and the declined block still drew its one number');

venomDrops = 0;
decoyLog.length = 0;
pl.reset();
decoy.start();
eq(game.state.decoyTime, DG.duration, 'collecting fills the countdown');
eq(decoy.spare, 1, 'exactly one stumble is forgiven');
eq(decoy.cocoon.root.visible, true, 'the cocoon is made and towed behind him');
eq(venomDrops, 1, 'Venom turns to it and falls back');
eq(decoyLog.join(','), 'on,lure', 'decoyOn and decoyLure announced');

// 19: a plain stumble is the chaser's again; the cocoon waits for the hit that would END the run
game.state.decoyTime = 5;
dcObs.hooks.onSideStumble({});
eq(toldVenom, 1, 'a plain stumble reaches the chaser (19: the cocoon saves the run-ending hit instead)');
eq(decoy.spare, 1, 'and the bait is still ready');
eq(game.state.decoyTime, 5, 'the countdown goes on');
dcObs.active = []; dcObs.remove = () => {};
eq(dcObs.hooks.onFrontHit({ kind: 'front', obstacle: null }), true, '19: a front crash is forgiven by the bait');
eq(decoy.spare, 0, 'one bait only');
eq(game.state.decoyTime, 0, 'the power is spent with it');
eq(decoyLog.join(','), 'on,lure,use', 'the forgiven crash announces decoyUse');
let baitFrames = 0;
while ((decoy.bait || decoy._ramp >= 0) && baitFrames < 600) { decoy.update(DT); baitFrames++; }
eq(decoyLog.join(','), 'on,lure,use,off', 'and decoyOff when the run goes on');
eq(game.halted, false, 'the world moves again');
eq(game.speedOverride, null, 'the speed is handed back');
eq(dcObs.hooks.onFrontHit({ kind: 'front', obstacle: null }), false, 'the next crash is a crash again');

pl.reset();
decoy.start();
for (let i = 0; i < 60; i++) decoy.update(DT);
game.state.decoyTime = DT / 2;
decoy.update(DT);
const zStart = decoy.cocoon.root.position.z;
let fell = 0;
for (let i = 0; i < 30; i++) { decoy.update(DT); fell++; }
ok(decoy.cocoon.root.position.z > zStart, 'when the time is up the cocoon is left behind: it scrolls toward the camera');
ok(decoy.cocoon.tilt.rotation.x < -0.5, `and topples over (${decoy.cocoon.tilt.rotation.x.toFixed(2)})`);
while (decoy.cocoon.root.visible && fell < 400) { decoy.update(DT); fell++; }
eq(decoy.cocoon.root.visible, false, 'and goes out of sight');
ok(decoy.cocoon.root.position.z <= DG.behind, 'as soon as it is far enough back');
decoy.reset();

fakeChaser.isNear = false;
decoyLog.length = 0;
decoy.start();
ok(!decoyLog.includes('lure'), 'nothing is counted as a bait when Venom was already far');
decoyLog.length = 0;
const dropsBefore = venomDrops;
decoy.start();
eq(venomDrops, dropsBefore, 'and he is not told to fall back again');
game.restart();
eq(game.state.decoyTime, 0, 'a run start clears the decoy');
eq(decoy.active, false, 'and the power');
eq(decoy.spare, 0, 'the forgiven stumble does not survive the run');
eq(decoyLog[decoyLog.length - 1], 'reset', 'decoyOff {reset} announced');

// ---------- Duvar Koşusu (powerups/wall.js): şeridin dışındaki duvarda koşar, çarpmaz ----------
const { WallPowerup } = await import('../src/powerups/wall.js');
const WG = CONFIG.wall;
const wlObs = mkObs();
wlObs._coinPool = [{ tag: 'reused' }];
const dollies = [];
const wallLog = [];
events.addEventListener('wallOn', (e) => wallLog.push(['on', e.detail.side]));
events.addEventListener('wallOff', (e) => wallLog.push(e.detail.reset ? 'reset' : 'off'));
const rig = { setDolly(back, follow) { dollies.push([back, follow]); } };

game.restart();
game.state.intro = false;
game.state.speed = CONFIG.startSpeed;
const wall = game.addSystem(new WallPowerup({ player: pl, obstacles: wlObs, chaser: fakeChaser, scene: fakeScene, cameraRig: rig }));
eq(wlObs.registered.kind, 'wall', 'the wall registers its pickup');
eq(wlObs.generator.extras.length, 1, 'and one pattern extra');
ok(wlObs.registered.hooks.create(), 'its pickup model comes from pickup-art');
const wp = [], wprobe = probe(wlObs.generator.extras[0], wp);
wlObs.generator.extras[0](wprobe.block(700, 0, [690, 730]));
eq(wprobe.rolls(), 1, 'the wall extra draws exactly one random number per block');
eq(wp[0].kind, 'wall', 'and pushes a wall pickup');

pl.reset();
pl.verticalLocked = true;                        // another flight owns the height
wall.start();
eq(wall.active, false, 'no wall run while another flight is up');
eq(game.state.wallTime, 0, 'and nothing is queued for later');
pl.verticalLocked = false;

pl.x = 1.0;                                      // right half of the track
wall.start();
eq(wall.active, true, 'collecting starts the run');
eq(wall.side, 1, 'he takes the near facade');
eq(pl.lane, CONFIG.laneCount - 1, 'and commits to its outer lane');
eq(pl.verticalLocked, true, 'up / down are the wall\'s now');
eq(game.state.wallTime, WG.duration, 'the countdown is filled');
eq(game.state.wallMetres, 0, 'the metre counter starts at 0');
eq(dollies[dollies.length - 1][0], WG.camBack, 'the camera pulls back so he stays in frame');
eq(wallLog[0][0], 'on', 'wallOn announced');
eq(wallLog[0][1], 1, 'with the side he chose');

let wf = 0, minH = Infinity, maxH = 0, roll = 0;
while (wall.active) {
  pl.floorY = wf === 5 ? CONFIG.obstacles.wagon.height : 0;   // a wagon roof passes under him
  wall.beforePlayer(DT);
  pl.update(DT, true);
  wall.update(DT);
  wf++;
  if (wall.lift > 0.99) { minH = Math.min(minH, pl.y); maxH = Math.max(maxH, pl.y); roll = pl.root.rotation.z; }
}
ok(Math.abs(wf * DT - WG.duration) <= DT * 2, `the countdown ends the wall run (${wf} frames)`);
ok(minH > CONFIG.obstacles.wagon.height, `he runs above every train roof (${minH.toFixed(2)} m)`);
ok(Math.abs(maxH - WG.height) < 0.05, 'a roof under him does not lift him higher');
ok(Math.abs(Math.abs(roll) - Math.PI / 2) < 0.05, 'his body is rolled a quarter turn onto the wall');
ok(wlObs.asked.slice(0, wf).every((g) => g > 0), 'every wall frame asks for collision grace');
eq(wlObs.asked.length, wf + 1, 'once per frame, plus the landing');
eq(wlObs.asked[wlObs.asked.length - 1], 1.5, 'the landing gets the usual 1.5 s');
ok(game.state.wallMetres > (WG.duration - WG.liftTime) * CONFIG.startSpeed * 0.9, 'the metres on the wall are counted');
ok(wlObs.coins.length > 3, 'a coin row runs along the wall');
ok(wlObs.coins.every((c) => c.x === WG.x), 'on the wall itself, not in a lane');
ok(wlObs.coins.every((c) => c.y > CONFIG.obstacles.wagon.height), 'at his height, above the deck');
ok(wlObs.coins.some((c) => c.tag === 'reused'), 'with pooled coin objects');
ok(wall.panels[1].scrolled > 0, 'the facade rushes past under his hands');
eq(wallLog[wallLog.length - 1], 'off', 'wallOff announced');
eq(pl.verticalLocked, false, 'the jump is his again');
eq(pl.lane, CONFIG.laneCount - 1, 'he lands back in that outer lane');
ok(Math.abs(pl.x - laneX(CONFIG.laneCount - 1)) < 0.05, 'standing in it');
ok(pl.grounded, 'grounded on the deck');

wall.start();
pl.handleAction('left');                          // a press toward the inside
wall.beforePlayer(DT);
eq(game.state.wallTime, WG.landingTime, 'it ends the wall run at once');
while (wall.active) { wall.beforePlayer(DT); wall.update(DT); }   // he lands
wall.start();                                     // a fresh run: what does NOT end it
pl.handleAction('right');                         // outward: the lane he already owns
wall.beforePlayer(DT);
ok(game.state.wallTime > WG.landingTime, 'an outward press keeps it going');
pl.handleAction('up');
wall.beforePlayer(DT);
ok(game.state.wallTime > WG.landingTime, 'and so does a jump press');
wallLog.length = 0;
const wAsk = wlObs.asked.length;
game.restart();
eq(game.state.wallTime, 0, 'a run start clears the wall');
eq(wall.active, false, 'and the run');
eq(pl.verticalLocked, false, 'and the height lock');
eq(game.state.wallMetres, 0, 'and the metre counter');
eq(wallLog[wallLog.length - 1], 'reset', 'announced as a reset, without a landing');
eq(wlObs.asked.length, wAsk, 'the reset asks for no landing grace');
wallLog.length = 0;
wall.start();
game.halted = true;                               // the catch froze the world
wall.update(DT);
eq(wall.active, false, 'a catch ends the wall run');
eq(game.state.wallTime, 0, 'and its countdown');
eq(pl.verticalLocked, false, 'and gives the height back');
eq(wlObs.asked.length, wAsk, 'the quiet end asks for no grace');
game.halted = false;

// B5: bir yakalama duvarda yakalarsa yere iner, havada asılı kalmaz
pl.reset();
pl.x = 1.0;
wall.start();
for (let i = 0; i < 30; i++) { pl.floorY = 0; wall.beforePlayer(DT); pl.update(DT, true); wall.update(DT); }
ok(wall.height > 1, 'he is up on the wall face');
ok(pl.y > 1 && pl.x > 3, `floating out there (${pl.x.toFixed(2)}, ${pl.y.toFixed(2)})`);
game.halted = true;
wall.update(DT);
game.halted = false;
eq(wall.active, false, 'the catch ended the run');
eq(pl.verticalLocked, false, 'the height is released');
eq(pl.lane, CONFIG.laneCount - 1, 'back in the outer lane he ran in');
eq(pl._prevLane, CONFIG.laneCount - 1, 'and the lane history agrees');
eq(pl._laneT, 1, 'a finished lane change, so nothing keeps sliding');
ok(Math.abs(pl.x - laneX(CONFIG.laneCount - 1)) < 0.05, `standing in it (${pl.x.toFixed(2)})`);
eq(pl.floorY, wall.surfaceY, 'the floor is the deck again');
ok(Math.abs(pl.y - pl.floorY) < 0.05, `on the floor, not floating (${pl.y.toFixed(2)})`);
eq(pl.vy, 0, 'and not falling');
ok(pl.grounded, 'grounded');

// ---------- Örümcek İzi (powerups/tracer.js): insansız şeridi izler, şerit ödüllendirir ----------
const { TracerPowerup } = await import('../src/powerups/tracer.js');
const TG = CONFIG.tracer;
const trObs = mkObs();
const tracer = game.addSystem(new TracerPowerup({ player: pl, obstacles: trObs, scene: fakeScene }));
eq(trObs.registered.kind, 'tracer', 'the tracer registers its pickup');
eq(trObs.generator.extras.length, 1, 'and one pattern extra');
ok(trObs.registered.hooks.create(), 'its pickup model comes from pickup-art');

const tp = [], tprobe = probe(trObs.generator.extras[0], tp);
for (let i = 0; i < 6; i++) trObs.generator.extras[0](tprobe.block(i * 100, i % 2, null));
eq(tprobe.rolls(), 6, 'the tracer extra draws exactly one random number per block');
eq(tracer._segs.length, 6, 'and records the route of every block');
eq(tracer._laneAt(50), 0, 'the first block routes lane 0');
eq(tracer._laneAt(150), 1, 'the next one already goes the other way');
eq(tracer._laneAt(900), 1, 'past what was recorded: the last known lane');
trObs.generator.extras[0](tprobe.block(600, 0, [610, 660]));
eq(tp.length, 1, 'a free stretch of the route lane gets a tracer');
eq(tp[0].kind + ',' + tp[0].lane, 'tracer,0', 'of this kind, in the route lane');
trObs.generator.extras[0](tprobe.block(700, 1, [690, 740]));
eq(tp.length, 1, 'the minimum gap keeps the next block empty');
eq(tprobe.rolls(), 8, 'and the declined block still drew its one number');
trObs.generator.extras[0](tprobe.block(1300, 2, [1310, 1360]));
eq(tp.length, 2, 'far enough on, the route lane gets another');
eq(tracer._laneAt(1350), 2, 'and the strip knows that block');

const steps = [];
events.addEventListener('tracerStep', (e) => steps.push(e.detail.temp));
events.addEventListener('tracerLost', () => steps.push('lost'));
const trLog = [];
events.addEventListener('tracerOn', () => trLog.push('on'));
events.addEventListener('tracerOff', (e) => trLog.push(e.detail.reset ? 'reset' : 'off'));

game.restart();
game.state.intro = false;
game.state.speed = CONFIG.startSpeed;
game.world.distance = 50;
pl.x = laneX(2);
tracer._segs.length = 0;
tracer._lastA = -Infinity;
tracer._lastPickupD = -Infinity;
trObs.generator.extras[0](tprobe.block(0, 2, null, 200));
trObs.generator.extras[0](tprobe.block(200, 0, null, 400));
tracer.start();
eq(game.state.tracerTime, TG.duration, 'collecting fills the countdown');
eq(trLog[trLog.length - 1], 'on', 'tracerOn announced');
tracer.update(DT);
eq(tracer.drone.root.visible, true, 'the drone flies');
eq(tracer.drone.root.position.y, TG.height, 'the drone hovers at its height');
eq(tracer.drone.root.position.z, -TG.ahead, 'ahead of him');
eq(tracer.drone.root.position.x, laneX(2), 'in the lane the route takes there');
ok(tracer.ribbon.shown > 1, 'and paints the strip on it');
game.state.tracerTime = TG.duration;
for (let i = 0; i < Math.round(TG.stepTime / DT) + 2; i++) { tracer.update(DT); game.world.distance += game.state.speed * DT; }
eq(game.mult.temp, 1, 'five seconds on the strip = temp +1');
eq(steps[steps.length - 1], 1, 'and it is announced');
game.state.multiplier = 0;
game.update(DT);                          // the real score line: (base + run + temp) * factor
eq(game.state.multiplier, game.mult.base + game.mult.run + game.mult.temp, 'temp pays the score multiplier');
game.world.distance = 190;
tracer.ribbon.segs.length = 0;
tracer.update(DT);
ok(tracer.ribbon.segs.some((s) => s.x0 !== s.x1), 'the strip crosses over to the new route lane');
game.world.distance = 50;
pl.x = laneX(2) + (TG.ribbonWidth + CONFIG.playerWidth) / 2 - 0.05;
tracer.update(DT);
eq(game.mult.temp, 1, 'the strip is as wide as it reads');
pl.x = laneX(0);
for (let i = 0; i < 3; i++) tracer.update(DT);
eq(game.mult.temp, 0, 'stepping off the strip zeroes the bonus');
eq(steps[steps.length - 1], 'lost', 'and says so');
const lostN = steps.length;
tracer.update(DT);
eq(steps.length, lostN, 'only once, not every frame');
pl.x = laneX(2);
game.state.tracerTime = TG.duration;
for (let i = 0; i < Math.round(TG.stepTime / DT) - 3; i++) tracer.update(DT);
eq(game.mult.temp, 0, 'the timer starts over: no early +1');
for (let i = 0; i < 5; i++) tracer.update(DT);
eq(game.mult.temp, 1, 'and pays a full stepTime later');
game.mult.temp = TG.maxTemp;
game.state.tracerTime = TG.duration;
const capN = steps.length;
for (let i = 0; i < Math.round(TG.stepTime / DT) + 2; i++) tracer.update(DT);
eq(game.mult.temp, TG.maxTemp, 'the bonus stops at the cap');
eq(steps.length, capN, 'a capped step is not counted as earned');
while (tracer.active) tracer.update(DT);
eq(game.state.tracerTime, 0, 'the countdown ends the trace');
eq(game.mult.temp, 0, 'and takes the bonus with it');
eq(tracer.ribbon.shown, 0, 'the strip is gone');
eq(tracer.drone.root.visible, false, 'and the drone flies off');
eq(trLog[trLog.length - 1], 'off', 'tracerOff announced');
tracer.start();
game.restart();
eq(game.state.tracerTime, 0, 'a run start clears the tracer');
eq(tracer.active, false, 'and the trace');
eq(trLog[trLog.length - 1], 'reset', 'announced as a reset');
tracer.start();
game.halted = true;
tracer.update(DT);
eq(tracer.active, false, 'a catch ends the trace');
eq(game.mult.temp, 0, 'and its bonus');
game.halted = false;

// B3: bir Iron Man jet başlangıcı state.distance'ı ileri atar; şerit dünyayı takip eder
game.world.distance = 50;
game.state.distance = 5000;                    // the jet jumped the run 5 km ahead of the world
tracer.start();
tracer.ribbon.segs.length = 0;
tracer.update(DT);
eq(tracer.onX, laneX(2), 'the strip is read at the world distance, not the run distance');
eq(tracer.drone.root.position.x, laneX(2), 'and the drone flies in the lane the route takes there');
ok(tracer.ribbon.segs.every((s) => s.x0 === laneX(2) && s.x1 === laneX(2)), 'the ribbon is drawn on that lane');
game.state.distance = game.world.distance;     // the two agree again
tracer._stop(true);

// ---------- B4: ağ ve kahraman yeteneği Ağ Salınışı / Duvar Koşusu sırasında ateşlenmez ----------
const { WebPowerup } = await import('../src/powerups/web.js');
const { HeroSpecials } = await import('../src/powerups/hero-specials.js');
// the guard is what is under test, not the art: a bare instance with only the fields it reads
const zip = Object.create(WebPowerup.prototype);
zip.player = pl;
zip.heroSpecials = { isHero: () => false, active: false };
zip.line = { visible: false };
zip.anchor = { set() {}, clone: () => ({}) };
zip._handPosition = () => {};
zip._updateLine = () => {};
zip.zip = null;
zip._lastShotT = -Infinity;
game.restart();
game.state.intro = false;
game.state.webCharges = 3;
pl.reset();
pl.grounded = false;
pl.verticalLocked = true;                      // a power-up owns the height
eq(zip.tryShoot(), false, 'no web zip while a power-up owns the height');
eq(game.state.webCharges, 3, 'and no charge is spent');
eq(zip.zip, null, 'no zip starts');
pl.grounded = true;
zip.tryActivate();
eq(pl.vy, 0, 'a press does not jump him either');
pl.verticalLocked = false;
pl.grounded = false;
zip._lastShotT = -Infinity;
eq(zip.tryShoot(), true, 'positive control: the same shot fires once the flag is off');
eq(game.state.webCharges, 2, 'and now the charge is spent');
zip._endZip();

swing.start();                                 // a real Ağ Salınışı takes the height
eq(pl.verticalLocked, true, 'the swing owns it');
pl.grounded = false;
zip._lastShotT = -Infinity;
eq(zip.tryShoot(), false, 'the zip refuses during a real swing');
game.restart();                                // ends the swing

const arms = [];
zip.heroSpecials = { isHero: () => true, active: false, getHeroConfig: (s) => ({ name: s, duration: 6 }), activate: (skin, dur) => { arms.push([skin, dur]); return true; } };
game.state.webCharges = 1;
game.skin = 'hulk';
pl.verticalLocked = true;
eq(zip.tryActivate(), false, 'no hero special while a power-up owns the height');
eq(arms.length, 0, 'nothing is armed and no charge is spent');
eq(game.state.webCharges, 1, 'the charge is still there');
pl.verticalLocked = false;
zip.tryActivate();
eq(arms.length, 1, 'positive control: the same press arms it once the flight is over');
game.skin = 'spider';

const hsArms = [];
const hs = Object.create(HeroSpecials.prototype);
hs.player = pl;
hs.active = false;
hs.skills = { kitty: { activate: (d) => { hsArms.push(d); return true; } } };
pl.verticalLocked = true;
eq(hs.activate('kitty', 8), false, 'the specials manager refuses too');
eq(hsArms.length, 0, 'and does not arm the skill');
pl.verticalLocked = false;
eq(hs.activate('kitty', 8), true, 'positive control: it runs when the height is free');
eq(hs.active, true, 'and is now active');
hs.active = false;

// ---------- market: altı yer gücü de yükseltilebilir (shop.js) ----------
const UP_KEYS = ['bugle', 'spring', 'swing', 'decoy', 'wall', 'tracer'];
const upDur = (c, lv) => Math.round((c.baseDuration + lv * c.stepDuration) * 100) / 100;
for (const k of UP_KEYS) {
  const c = shop.SKILL_UPGRADE_CONFIG[k];
  eq(c.baseDuration, CONFIG[k].duration, `${k}: the base duration is the CONFIG value, not a copy`);
  eq(shop.getEffectiveSkillDuration(k), CONFIG[k].duration, `${k}: level 0 = the CONFIG length`);
}
for (const k of UP_KEYS) {
  const c = shop.SKILL_UPGRADE_CONFIG[k];
  for (let lv = 1; lv <= c.maxLevel; lv++) {
    eq(shop.getUpgradeCost(k), Math.floor(c.baseCost * c.costMultiplier ** (lv - 1)), `${k}: level ${lv} costs baseCost * costMultiplier^${lv - 1}`);
    ok(shop.buyUpgrade(k), `${k}: level ${lv} is for sale`);
    eq(shop.getEffectiveSkillDuration(k), upDur(c, lv), `${k}: level ${lv} lasts ${upDur(c, lv)} s`);
  }
  eq(shop.buyUpgrade(k), false, `${k}: buying stops at maxLevel ${c.maxLevel}`);
  eq(shop.getPlayerData().upgrades[k], c.maxLevel, `${k}: the level is in the save`);
  eq(shop.getEffectiveSkillDuration(k), upDur(c, c.maxLevel), `${k}: the last length is the designer's ${upDur(c, c.maxLevel)} s`);
}

// the started power-up takes the shop duration, the way the magnet does
const { BuglePowerup } = await import('../src/powerups/bugle.js');
const { SpringPowerup } = await import('../src/powerups/spring.js');
const bug = new BuglePowerup({ obstacles: mkObs() });
bug.start();
eq(game.state.bugleTime, upDur(shop.SKILL_UPGRADE_CONFIG.bugle, 12), 'the bugle doubles the score for its maxed 13 s');
const spr = new SpringPowerup({ obstacles: mkObs() });
spr.start();
eq(game.state.springTime, upDur(shop.SKILL_UPGRADE_CONFIG.spring, 20), 'the spring jumps for its maxed 16 s');
bug.update(DT); spr.update(DT);
game.state.bugleTime = 0; game.state.springTime = 0;
decoy.start();
eq(game.state.decoyTime, upDur(shop.SKILL_UPGRADE_CONFIG.decoy, 20), 'the doll forgives for its maxed 30 s');
decoy.reset();
tracer.start();
eq(game.state.tracerTime, upDur(shop.SKILL_UPGRADE_CONFIG.tracer, 20), 'the drone traces for its maxed 15 s');
tracer._stop(true);

// an upgraded flight still ends with the player back on the floor / in a lane
pl.reset();
game.state.speed = CONFIG.startSpeed;
swing.start();
eq(st.swingTime, upDur(shop.SKILL_UPGRADE_CONFIG.swing, 16), 'a maxed swing takes 12 s');
let sf = 0;
while (swing.active) { pl.floorY = 0; swing.beforePlayer(DT); pl.update(DT, true); swing.update(DT); sf++; }
ok(Math.abs(sf * DT - upDur(shop.SKILL_UPGRADE_CONFIG.swing, 16)) <= DT * 2, `the upgraded swing runs all of it (${sf} frames)`);
eq(pl.verticalLocked, false, 'the height is given back');
ok(pl.grounded && Math.abs(pl.y - pl.floorY) < 0.05, `he lands (${pl.y.toFixed(2)} m)`);

pl.reset();
pl.x = 1.0;
wall.start();
eq(game.state.wallTime, upDur(shop.SKILL_UPGRADE_CONFIG.wall, 15), 'a maxed wall run takes 9 s');
let wf2 = 0;
while (wall.active) { pl.floorY = 0; wall.beforePlayer(DT); pl.update(DT, true); wall.update(DT); wf2++; }
ok(Math.abs(wf2 * DT - upDur(shop.SKILL_UPGRADE_CONFIG.wall, 15)) <= DT * 2, `the upgraded wall run ends on its countdown (${wf2} frames)`);
eq(pl.lane, CONFIG.laneCount - 1, 'he ends in the outer lane');
ok(pl.grounded && Math.abs(pl.y - pl.floorY) < 0.05, `and on the floor (${pl.y.toFixed(2)} m)`);
game.restart();

// ---------- yeni görev kabloları ----------
eq(ms.missionText('decoy', 3), '3 Ağ Kuklası topla', 'decoy mission text');
eq(ms.missionText('wall', 30), 'Duvarda 30 m koş', 'wall mission text');
ok(ms.MISSION_POOL.find((d) => d.id === 'wall').onerun, 'the wall metres are per run');
ms.missions.set = 9;
ms.missions.level = 8;
ms.missions.items = [
  { id: 'decoy', goal: 2, progress: 0, done: false },
  { id: 'wall', goal: 30, progress: 0, done: false },
  { id: 'tracer', goal: 2, progress: 0, done: false },
];
emit('decoyOn');
eq(ms.missions.items[0].progress, 1, 'the decoy pickup itself counts into the decoy mission');
emit('decoyLure');
eq(ms.missions.items[0].progress, 1, 'a bait is not counted as well: the pickup is the goal');
emit('tracerStep', { temp: 1 });
eq(ms.missions.items[2].progress, 1, 'a strip step counts into the tracer mission');
game.state.wallMetres = 35;
sys.update();
eq(ms.missions.items[1].done, true, 'the metres run on a wall are measured');
emit('decoyOn');
emit('tracerStep', { temp: 2 });
eq(ms.missions.set, 10, 'all three done = the next set');
eq(game.mult.base, ms.missions.level + 1, 'and the permanent multiplier again');

// ---------- B2: hiçbir görev bir deriye bağlı değil, her hedef erişilebilir ----------
ok(!ms.MISSION_POOL.some((d) => d.id === 'special'), 'no mission needs a hero special: the default skin has none');
eq(ms.MISSION_POOL.filter((d) => d.max === 5).map((d) => d.id).sort().join(','), 'bugle,decoy,magnet,swing', 'the rare pickups cap their goal at 5');
eq(ms.goalFor(ms.MISSION_POOL.find((d) => d.id === 'tracer'), 60), 6, 'the tracer steps cap at 6');
eq(ms.goalFor(ms.MISSION_POOL.find((d) => d.id === 'wall'), 60), 120, 'the wall metres cap at 120');
for (let set = 1; set <= 60; set++) {
  for (const it of ms.makeSet(set)) {
    const def = ms.MISSION_POOL.find((d) => d.id === it.id);
    ok(it.goal <= (def.max === undefined ? Infinity : def.max), `set ${set}: ${it.id} goal ${it.goal} stays reachable`);
  }
}
const wallRun = (WG.duration - WG.liftTime - WG.landingTime) * speedAt(3000);
ok(wallRun >= 120, `a base wall run where the pickup first appears covers ${wallRun.toFixed(0)} m >= the 120 m cap`);

// Audio task 1
const AL = await import('../src/audio-logic.js');
const kv = (o) => (k) => (k in o ? o[k] : null);
eq(json(AL.loadSettings(kv({}))), json({ music: true, sfx: true }), 'no save: music and effects on');
eq(json(AL.loadSettings(kv({ 'spidey.muted': '1' }))), json({ music: false, sfx: false }), 'old mute save: both off');
eq(json(AL.loadSettings(kv({ 'spidey.muted': '0' }))), json({ music: true, sfx: true }), 'old unmuted save: both on');
eq(json(AL.loadSettings(kv({ 'spidey.muted': '1', 'spidey.music': '1' }))), json({ music: true, sfx: false }), 'a new key beats the old one');
eq(json(AL.loadSettings(kv({ 'spidey.music': 'x' }))), json({ music: true, sfx: true }), 'garbage falls back');
const saved = {}; AL.saveSettings((k, v) => { saved[k] = v; }, { music: false, sfx: true });
eq(json(saved), json({ 'spidey.music': '0', 'spidey.sfx': '1', 'spidey.muted': '0' }), 'save writes both keys + legacy');
AL.saveSettings((k, v) => { saved[k] = v; }, { music: false, sfx: false });
eq(saved['spidey.muted'], '1', 'all off keeps the legacy mute key');
eq(json(AL.loadSettings(kv(saved))), json({ music: false, sfx: false }), 'save -> load round trip');
let menuSeen = 0; events.addEventListener('menu', () => menuSeen++);
game.state.mode = 'over'; game.toMenu();
eq(menuSeen, 1, 'toMenu emits menu'); eq(game.state.mode, 'menu', 'toMenu reaches the menu');

// Audio task 2
const cs = () => ({ streak: 0, lastCoin: -10, lastPlay: -10 });
let s1 = cs(); const seqIdx = []; for (let i = 0; i < 12; i++) seqIdx.push(AL.coinNext(s1, i * 0.1));
eq(seqIdx.join(','), '0,1,2,3,4,5,6,7,4,5,6,7', 'ladder climbs 8 steps then sparkles on the top four');
eq(AL.coinNext(s1, 1.1 + 0.61), 0, 'a 0.61 s break starts again at step 0');
let s2 = cs(); let played = 0; for (let i = 0; i < 30; i++) if (AL.coinNext(s2, i / 30) >= 0) played++;
ok(played <= 12 && played >= 10, `30 magnet coins in 1 s play ${played} sounds (cap 12/s)`);
let s3 = cs(); const mag = []; for (let i = 0; i < 9; i++) { const k = AL.coinNext(s3, i / 30); if (k >= 0) mag.push(k); }
eq(mag.join(','), '0,1,2', 'skipped coins do not advance the ladder');
eq(AL.COIN_MIDI.length, 8, '8 ladder steps');
ok(AL.COIN_MIDI.every((m) => [9, 0, 2, 4, 7].includes(m % 12)), 'ladder is A minor pentatonic');
ok(Math.abs(AL.hz(AL.COIN_MIDI[0]) - 880) < 0.01 && Math.abs(AL.hz(AL.COIN_MIDI[7]) - 2349.32) < 0.01, 'ladder spans 880-2349 Hz');
ok(AL.COIN_COMP.every((c, i) => i === 0 || c < AL.COIN_COMP[i - 1]), 'higher steps play quieter');

// Audio task 3
const vp = new AL.VoicePool(44, [0, 4, 8, 12, 16]);
let n = 0; while (vp.claim(4, 1)) n++;
eq(n, 28, 'lowest priority stops at max - 16');
ok(vp.claim(0, 2), 'top priority still gets a voice');
eq(vp.claim(3, 3), false, 'prio 3 is refused above max - 12');
for (let i = 0; i < 100; i++) vp.release(1);
eq(vp.used, 0, 'release never goes below 0');
for (let i = 0; i < 10000; i++) { if (vp.claim(i % 5, 1 + (i % 3))) vp.release(1 + (i % 3)); }
eq(vp.used, 0, '10000 claim/release cycles leak nothing');
eq(AL.musicPoolMax(4), 36, 'low-end phone pool'); eq(AL.musicPoolMax(8), 44, 'normal pool');
ok(AL.shouldDuck({ level: 0.6, until: 5 }, 4, 0.45), 'a deeper duck wins');
eq(AL.shouldDuck({ level: 0.45, until: 5 }, 4, 0.6), false, 'a shallower duck waits');
ok(AL.shouldDuck({ level: 0.45, until: 5 }, 5, 0.6), 'after the hold any duck applies');

// Audio task 4
eq(AL.musicScene('menu', false), 'menu', 'menu scene');
eq(AL.musicScene('running', true), 'silent', 'intro is silent');
eq(AL.musicScene('running', false), 'run', 'run scene');
eq(AL.musicScene('paused', false), 'hold', 'pause keeps the scene');
eq(AL.musicScene('over', false), 'over', 'over scene');
eq(AL.resyncTime(10, 10.02), 10, 'on time: unchanged');
eq(AL.resyncTime(9, 10), 10.05, 'late: skip ahead, never burst');
const A_MINOR = [9, 11, 0, 2, 4, 5, 7];
for (const p of [AL.M_KICK, AL.M_RIM, AL.M_HAT]) eq(p.length, 16, 'menu drum pattern has 16 steps');
eq(AL.BOX.length, 8, 'music box has 8 bars'); eq(AL.MENU_BARS.length, 8, 'menu has 8 chords');
ok(AL.BOX.flat().every((x) => x[0] >= 0 && x[0] + x[2] <= 16 && A_MINOR.includes(x[1] % 12)), 'music box notes stay in their bar and in A minor');
ok(AL.MENU_BARS.every((c) => AL.CH[c]), 'every menu chord exists');

// Audio task 5
eq(AL.tierFor(11), 0, 'start speed = tier 0'); eq(AL.tierFor(13.5), 1, 'tier 1 at 13.5');
eq(AL.tierFor(17), 2, 'tier 2 at 17'); eq(AL.tierFor(22), 3, 'tier 3 at 22'); eq(AL.tierFor(39), 4, 'top speed = tier 4');
eq(AL.bpmFor(11), 112, '112 BPM at start'); eq(AL.bpmFor(26), 122, '122 at cruise'); eq(AL.bpmFor(39), 128, '128 at top');
eq(AL.bpmFor(800), 128, 'a boost never runs the tempo away');
let lastB = 0; for (let s = 11; s <= 39; s += 0.5) { ok(AL.bpmFor(s) >= lastB, 'tempo never falls'); lastB = AL.bpmFor(s); }
eq(json(AL.layersFor(0)), json({ fill: false, stabs: false, lead: false, kickB: false, hatsB: false, bassB: false, arp: false, sparkle: false, crash8: false }), 'tier 0 layers');
ok(AL.layersFor(2).lead && !AL.layersFor(1).lead, 'the lead opens at tier 2');
ok(AL.layersFor(4).arp && !AL.layersFor(3).arp, 'the arp opens at tier 4');
for (const t of [1, 2, 3, 4]) ok(Object.keys(AL.layersFor(t)).every((k) => !AL.layersFor(t - 1)[k] || AL.layersFor(t)[k]), `tier ${t} keeps every lower layer`);
for (const p of [AL.KICK_A, AL.KICK_B, AL.SNARE, AL.HAT_A, AL.HAT_B, AL.ARP_ORDER]) eq(p.length, 16, 'run pattern has 16 steps');
eq(AL.LEAD.length, 8, 'lead has 8 bars'); eq(AL.RUN_BARS.length, 8, 'run has 8 chords');
ok(AL.LEAD.flat().every((x) => x[0] >= 0 && x[0] + x[2] <= 16 && A_MINOR.includes(x[1] % 12)), 'lead notes stay in their bar and in A minor');
ok([...AL.BASS_A, ...AL.BASS_B].every((x) => x[0] + x[2] <= 16), 'bass notes stay in their bar');

// Audio task 6
ok(AL.stingerReady(-10, 0), 'first pickup stinger plays');
eq(AL.stingerReady(5, 6.5), false, 'a second pickup within 2 s is quiet');
ok(AL.stingerReady(5, 7), 'after 2 s it plays again');

// ---------- 11.5 görev 2: gerçek collider / player döngüsü, çizim headless ----------
const { Obstacles } = await import('../src/obstacles.js');
const rowDT = 1 / 120;
const rowLog = [];
const rowListeners = ['crash', 'stumble', 'rowWarn', 'rowPass', 'gapPatch', 'senseDodge'].map((name) => {
  const fn = (e) => rowLog.push({ name, ...e.detail, atD: game.world.distance });
  events.addEventListener(name, fn);
  return [name, fn];
});
const rowSaved = { player: game.player, world: game.world, heroSpecials: game.heroSpecials, web: game.web };
function rowHarness(speed, lane = 1) {
  const player = new Player({ root: {}, setState() {}, update() {} });
  player.lane = lane;
  player.x = player.lastX = player._laneFromX = laneX(lane);
  const world = { distance: 0, segments: [], onRecycle() {} };
  const ob = new Obstacles({ add() {} }, world, player);
  let crashes = 0, stumbles = 0;
  ob.hooks.onCrash = () => { crashes++; };
  ob.hooks.onSideStumble = () => { stumbles++; };
  game.player = player; game.world = world; game.web = null; game.heroSpecials = null;
  game.state.speed = speed; game.state.springTime = 0; game.halted = false;
  rowLog.length = 0;
  return {
    player, ob, world,
    get crashes() { return crashes; }, get stumbles() { return stumbles; },
    step(dt = rowDT, sense = null) {
      world.distance += speed * dt;
      ob.beforePlayer(dt);
      sense?.beforePlayer(dt);
      player.update(dt, true);
      ob.update(dt);
    },
    run(seconds, sense = null, dt = rowDT) { for (let t = 0; t < seconds; t += dt) this.step(dt, sense); },
    spawn(type, d = 8, open = 2, len = type === 'gap' ? 4 : type === 'gate' ? CONFIG.obstacles.gate.depth : CONFIG.obstacles.girder.depth) {
      ob._spawn({ type, lane: 1, d: world.distance + d, len, open });
    },
  };
}
const rowCount = (name, type) => rowLog.filter((e) => e.name === name && (!type || e.type === type)).length;
for (const speed of [20, 39]) {
  let h = rowHarness(speed);
  h.spawn('gap');
  eq(h.ob.active.length, 3, 'gap: three colliders');
  eq(json(h.ob.active.map((o) => o.lane)), json([0, 1, 2]), 'gap: all lanes');
  eq(h.ob.active.filter((o) => o.owner).length, 1, 'gap: one owner');
  ok(h.ob.active.every((o) => o.group === h.ob.active[0].group), 'gap: shared group');
  h.run(1);
  eq(rowCount('crash'), 1, `ground gap: one crash at ${speed}`);
  eq(h.crashes, 1, 'front hook once');
  eq(h.player.floorY, 0, 'pit never raises the floor');
  eq(rowCount('rowPass'), 0, 'a hit row is not passed');

  h = rowHarness(speed); h.spawn('gap', speed * 0.1); h.player.jump(); h.run(0.8);
  eq(rowCount('crash'), 0, `jump before lip at ${speed}`);
  eq(rowCount('rowPass', 'gap'), 1, 'jump passes the gap once');
  h = rowHarness(speed); h.spawn('gap', -1);
  h.player.y = 1; h.player.vy = -16; h.player.grounded = false;
  h.run(0.3);
  eq(rowCount('crash'), 1, 'falling into the pit is a front hit');
  h.run(0.5); eq(rowCount('rowPass'), 0, 'falling into a row never earns a pass');
  h = rowHarness(speed); h.spawn('gap', -4.1);
  h.player.y = 0.35; h.player.vy = -7; h.player.grounded = false;
  h.step(1 / 60);
  eq(rowCount('crash'), 1, 'swept far edge can still hit on the last overlap frame');
  eq(rowCount('rowPass'), 0, 'beforePlayer must not award a pass before that collision');

  h = rowHarness(speed); h.spawn('gap');
  const mates = [...h.ob.active], removed = mates[1];
  h.ob.remove(removed);
  ok(!h.ob.active.includes(removed), 'remove splices the requested collider immediately');
  ok(h.ob.active.every((o) => o.z === 1e6), 'mates wait for normal release');
  eq(h.ob.patches.length, 1, 'one patch per group');
  eq(rowCount('gapPatch'), 1, 'one patch event');
  h.step();
  ok(mates.every((o) => !h.ob.active.includes(o)), 'all mates released next frame');
  const patchZ = h.ob.patches[0].z;
  h.ob.shift(-2);
  eq(h.ob.patches[0].z, patchZ - 2, 'catch knockback shifts patches');
  h.run(1);
  eq(rowCount('crash'), 0, 'patch is safe to run across');
  h.ob.reset(); eq(h.ob.patches.length, 0, 'reset clears patches');
  h.spawn('low', 30, 2, CONFIG.obstacles.low.depth);
  eq(h.ob.active[0].group, null, 'reused normal collider has no group');
  eq(h.ob.active[0].owner, false, 'reused normal collider is not an owner');

  h = rowHarness(speed); h.spawn('gap'); h.spawn('gate', 20); h.spawn('low', 30, 2, CONFIG.obstacles.low.depth);
  for (let i = h.ob.active.length - 1; i >= 0; i--) h.ob.remove(h.ob.active[i]);
  h.step(); eq(h.ob.active.length, 0, 'reverse-index hero clear removes mixed groups safely');
  eq(rowCount('gapPatch'), 1, 'reverse clear patches once');
  eq(rowCount('rowPass'), 0, 'removed owners emit no pass');

  h = rowHarness(speed); h.spawn('gate'); h.run(1);
  eq(rowCount('crash'), 1, 'standing hits gate');
  h = rowHarness(speed); h.spawn('gate'); h.player.rescueSlide(); h.run(1);
  eq(rowCount('crash'), 0, 'slide clears gate');
  eq(rowCount('rowPass', 'gate'), 1, 'gate passed once');
  for (const lane of [0, 1, 2]) {
    h = rowHarness(speed, lane); h.spawn('girder'); h.run(1);
    eq(rowCount('crash'), lane === 2 ? 0 : 1, `girder lane ${lane}`);
    eq(rowCount('rowPass', 'girder'), lane === 2 ? 1 : 0, 'girder group pass is emitted once');
  }
  h = rowHarness(speed, 2); h.spawn('girder', speed * 0.045); h.player.changeLane(-1); h.run(0.2);
  eq(rowCount('stumble'), 1, 'switching beside the girder stumbles');
  for (const type of ['gap', 'gate', 'girder']) {
    h = rowHarness(speed); h.spawn(type, speed * 2.5);
    h.run(0.09); eq(rowCount('rowWarn'), 0, 'no early row warning');
    while (-h.ob.active[0].z / speed > CONFIG.obstacles.rowWarnTime) h.step();
    eq(rowCount('rowWarn'), 1, 'warning on first frame at tau <= 2.4');
    h.run(0.2); eq(rowCount('rowWarn'), 1, 'warning once per row');
  }
  h = rowHarness(speed); h.spawn('gap');
  game.heroSpecials = { active: true, mode: 'cap' };
  let absorbed = 0;
  h.ob.hooks.onFrontHit = () => { absorbed++; return true; };
  h.run(1);
  eq(absorbed, 0, 'Cap ignores pits explicitly even at ground height');
  eq(rowCount('crash'), 0, 'Cap surf gap has no hit');
  eq(h.ob.patches.length, 0, 'surf does not destroy the gap');
  h = rowHarness(speed);
  h.ob.grace(1); eq(h.ob.graced, true, 'graced getter');
  eq(h.ob.eventHit(0), false, 'grace refuses event hit');
  eq(rowCount('stumble'), 0, 'graced hit is silent');
  h.run(1.1); eq(h.ob.graced, false, 'grace expires');
  eq(h.ob.eventHit(0), true, 'event hit reaches shared side path');
  eq(rowCount('stumble'), 1, 'event stumbles'); eq(h.stumbles, 1, 'side stumble hook');
  h.ob.hooks.onSideHit = (hit) => { h.ob.remove(hit.obstacle); return true; };
  h.run(0.4); h.ob.eventHit(0);
  eq(rowCount('stumble'), 1, 'side absorb suppresses event stumble');
  let zone = null;
  h.ob.hooks.onEventZone = (desc) => { zone = desc; };
  const desc = { type: 'event', kind: 'venom', d: 1200, len: 400 };
  h.ob._spawn(desc);
  eq(zone, desc, 'zone hook receives original descriptor');
  eq(h.ob.active.length, 0, 'zone has no collider');
}
// The surf expires after Player.update, before the collider reads lastY from the hover frame.
for (const speed of [19, 39]) for (const dt of [1 / 120, CONFIG.dtCap]) for (const sliding of [false, true]) {
  const h = rowHarness(speed);
  h.spawn('gap', -1, 2, 6);
  const surf = Object.assign(Object.create(HeroSpecials.prototype), {
    player: h.player, obstacles: h.ob, active: true, mode: 'cap', skills: {}, cap: {},
    shield: { root: { rotation: { set() {} } } },
  });
  game.heroSpecials = surf;
  if (sliding) h.player.rescueSlide();
  h.ob.beforePlayer(dt);
  surf.beforePlayer(dt);
  h.player.update(dt, true);
  surf.deactivate(true);
  h.ob.update(dt);
  h.run(0.6, null, dt);
  eq(rowCount('crash') + rowCount('stumble'), 0, 'Cap exit over a long gap never hits');
  eq(h.ob.patches.length, 0, 'Cap exit leaves the gap intact');
  eq(h.ob.graced, false, 'Cap exit grants no general grace');
  h.spawn('gap', speed * 0.1);
  h.run(0.5, null, dt);
  eq(rowCount('crash'), 1, 'a later gap still hits after Cap exit');
}

for (const type of ['gap', 'gate', 'girder']) {
  const h = rowHarness(39);
  h.spawn(type, 0.4);
  const surf = Object.assign(Object.create(HeroSpecials.prototype), {
    player: h.player, obstacles: h.ob, active: true, mode: 'cap', skills: {}, cap: {},
    shield: { root: { rotation: { set() {} } } },
  });
  game.heroSpecials = surf;
  h.ob.beforePlayer(rowDT);
  surf.beforePlayer(rowDT);
  h.player.update(rowDT, true);
  surf.deactivate(true);
  h.ob.update(rowDT);
  eq(h.crashes, type === 'gap' ? 0 : 1, `Cap exit forgives only the pit: ${type}`);
}

{
  const { IronSpiderPowerup } = await import('../src/powerups/ironspider.js');
  const h = rowHarness(20);
  h.spawn('gap', -1);
  h.spawn('low', 4, 2, CONFIG.obstacles.low.depth);
  let savedPositions;
  const onSave = (e) => { savedPositions = e.detail.positions; };
  events.addEventListener('ironSave', onSave);
  const suit = Object.assign(Object.create(IronSpiderPowerup.prototype), {
    active: true, obstacles: h.ob, player: { useModel() {} }, ironModel: {}, normalModel: {},
  });
  ok(suit._absorb(), 'Iron Spider absorbs beside a gap');
  eq(savedPositions.filter((p) => p.y === 0).length, 1, 'gap save spark is at deck level');
  const low = CONFIG.obstacles.low;
  eq(savedPositions.filter((p) => p.y === low.height / 2).length, 1, 'solid obstacle spark keeps its centre height');
  eq(h.ob.patches.length, 1, 'Iron Spider still patches the gap once');
  events.removeEventListener('ironSave', onSave);
}
// ---------- 11.5 görev 4: his, gerçek hareket ve çarpışma döngüsü ----------
const { SensePowerup } = await import('../src/powerups/sense.js');
for (const dt of [rowDT, 1 / 60, 1 / 30, CONFIG.dtCap]) for (const speed of [19, 26, 39]) for (const type of ['gap', 'gate']) {
  const h = rowHarness(speed);
  h.spawn(type, speed * 1.5, 2, type === 'gap' ? Math.min(6, Math.max(4, Math.round(speed * CONFIG.obstacles.gap.lenTime * 2) / 2)) : CONFIG.obstacles.gate.depth);
  const sense = new SensePowerup({ player: h.player, obstacles: h.ob });
  sense.start(); h.run(2.3, sense, dt);
  eq(json(rowLog.filter((e) => e.name === 'senseDodge').map((e) => e.action)), json([type === 'gap' ? 'jump' : 'slide']), `${type}: sense chooses the row verb at ${speed}`);
  eq(rowCount('crash') + rowCount('stumble'), 0, `${type}: sense clears it at ${speed}, dt ${dt}: ${json(rowLog)}`);
  eq(rowCount('rowPass', type), 1, `${type}: sense passes the row`);
}
for (const dt of [rowDT, 1 / 60, 1 / 30, CONFIG.dtCap]) for (const speed of [20, 39]) for (const open of [0, 2]) for (const lane of [1, 2 - open]) {
  const h = rowHarness(speed, lane);
  h.spawn('girder', speed * 1.5, open);
  const sense = new SensePowerup({ player: h.player, obstacles: h.ob });
  sense.start(); h.run(2.3, sense, dt);
  const action = open === 2 ? 'right' : 'left';
  eq(json(rowLog.filter((e) => e.name === 'senseDodge').map((e) => e.action)), json(Array(Math.abs(open - lane)).fill(action)), `girder: sense crosses from ${lane} to ${open} at ${speed}`);
  eq(h.player.lane, open, 'sense reaches the green lane');
  eq(rowCount('crash') + rowCount('stumble'), 0, 'sense crosses both covered lanes without hit');
  eq(rowCount('rowPass', 'girder'), 1, 'sense passes the girder once');
}
// Existing shapes still use their original verb / lane escape.
for (const [type, expected] of [['low', 'jump'], ['high', 'slide'], ['wagons', 'left']]) {
  const h = rowHarness(20);
  h.ob._spawn({ type, lane: 1, d: 30, len: descLength({ type, cars: 1 }), cars: 1 });
  const sense = new SensePowerup({ player: h.player, obstacles: h.ob });
  sense.start(); h.run(2.3, sense);
  eq(rowLog.find((e) => e.name === 'senseDodge')?.action, expected, `${type}: original sense action`);
  eq(rowCount('crash') + rowCount('stumble'), 0, `${type}: original sense remains safe`);
}
for (const blocked of ['beside', 'tooSoon', 'farLane']) {
  const h = rowHarness(20, 0);
  h.spawn('girder', 8);
  const lane = blocked === 'farLane' ? 2 : 1;
  h.ob._spawn({ type: 'wagons', lane, d: blocked === 'beside' ? 0 : 5, len: CONFIG.obstacles.wagon.length, cars: 1 });
  const sense = new SensePowerup({ player: h.player, obstacles: h.ob });
  eq(sense._freeLane(h.player, 20, h.ob.active), 0, `two-lane escape rejects ${blocked}`);
}

// ---------- 11.5 görev 3: M0–M3 parçaları, kapasite ve runtime matrisleri ----------
const { readFile } = await import('node:fs/promises');
const { runInNewContext } = await import('node:vm');
{
  const { createDayCycle } = await import('../src/daycycle.js');
  class TestColor {
    constructor(r = 0.3, g = 0.6, b = 0.9) { this.r=r; this.g=g; this.b=b; }
    setHex(hex) { this.hex = hex; return this; } setScalar() { return this; } set() { return this; }
    copy(c) { this.r=c.r; this.g=c.g; this.b=c.b; this.hex=c.hex; return this; }
    clone() { return new TestColor().copy(this); }
    multiplyScalar(k) { this.r*=k; this.g*=k; this.b*=k; return this; }
  }
  const c = () => new TestColor(), light = () => ({ color: c(), groundColor: c(), position: c() });
  const obstacle = Object.freeze({ color: Object.freeze(c()), emissive: c(), emissiveIntensity: 1 }), coin = {}, sky = { uniforms: {} };
  for (const key of ['uTop','uMid','uHorizon','uFar','uNear','uWin','uWinOn','uSun','uSunCol','uStars','uDots','uDark','uCity']) sky.uniforms[key] = { value: c() };
  const rim = { m: { color: Object.freeze(c().setHex(0x15171c)) }, base: 0x15171c };
  const options = { scene: { background: c(), fog: { color: c() } }, hemi: light(), sun: light(), sky, tinted: [], coin, obstacle, rims: [rim] };
  const clock = createDayCycle(options);
  const originalColour = json(obstacle.color);
  for (const d of [0, 2570, 3330, 3345, 3500, 3685, 3700, 4300, 5300, 6000]) {
    clock.update(d);
    eq(json(obstacle.color), originalColour, 'body emission never changes the obstacle colour');
    const k = CONFIG.city.obstacleGlow * (phaseAt(d).nightBlend * (1-tunnelAt(d)) + tunnelAt(d));
    for (const channel of ['r','g','b']) ok(Math.abs(obstacle.emissive[channel] - obstacle.color[channel] * k) < 1e-12, 'R7: emission is own colour times linear day/tunnel k');
    eq(obstacle.emissiveIntensity, 1, 'R7: the shared material emission intensity is unchanged');
    eq(rim.m.color.hex, 0x15171c, 'D4: obstacle outline keeps its pre-11.3 ink in every phase and tunnel blend');
  }
  for (const [d,k] of [[0,0],[1300,0],[2440,0],[2700,0.045],[3345,0.114375],[3500,0.18],[4300,0.18],[5150,0.099],[6000,0]]) {
    clock.update(d);
    for (const channel of ['r','g','b']) ok(Math.abs(obstacle.emissive[channel]-obstacle.color[channel]*k)<1e-12, 'R7: exact noon/sunset/tunnel/night/dawn/reset coefficient');
    eq(rim.m.color.hex, 0x15171c, 'R7: noon, sunset, night and tunnel outlines always ink');
  }
  const daySource = await readFile(new URL('../src/daycycle.js', import.meta.url), 'utf8');
  ok(!/NIGHT\.rim|ffb020|rims|outline.*setHex/.test(daySource), 'R7: no rim normalisation or outline tint/write path');
  const transitSource = await readFile(new URL('../src/transit-art.js', import.meta.url), 'utf8');
  ok(/totalEmissiveRadiance = emissive \* diffuseColor\.rgb/.test(transitSource), 'obstacle emission is multiplied by the vertex colour (white emissive greys obstacles at night and in tunnels)');
  ok(!('rim' in CONFIG.city.tunnelLook) && !('rim' in CONFIG.city.phase.NIGHT), 'R7: obsolete outline controls removed');
  const track = { emissive: c().setHex(0x123456), emissiveIntensity: 0.07 }, facade = { color: c(), emissiveMap: {} }, plain = { color: c() };
  const wetClock = createDayCycle({ ...options, tinted: [facade,plain], track });
  for (const [d,hex,k,boost] of [[10300,0x24407a,0.3,1.1],[10220,0x24407a,0.15,1.05],[16300,0x8090c0,0.12,1]]) {
    wetClock.update(d); eq(track.emissive.hex,hex,'wet track colour'); eq(track.emissiveIntensity,k,'wet track exact intensity');
    ok(Math.abs(facade.emissiveIntensity-phaseAt(d).glow*boost)<1e-12,'rain boosts only facade glow by 10 percent');
    eq(plain.emissiveIntensity,phaseAt(d).glow,'plain scenery glow unchanged');
    eq(options.scene.fog.near,phaseAt(d).fogNear,'weather preserves reaction fog'); eq(options.hemi.intensity,phaseAt(d).hemiI,'weather never changes lights');
  }
  for (const d of [0,4300,10500]) { wetClock.update(d); eq(track.emissive.hex,0x123456,'dry/reset restores original track emission'); eq(track.emissiveIntensity,0.07,'dry/reset restores original track intensity'); }
}
const citySource = await readFile(new URL('../src/city.js', import.meta.url), 'utf8');
ok(/dispose\(\) \{\r?\n      dayCycle\.update\(0\);/.test(citySource), 'city disposal restores the dry track and shared day state');
eq(await readFile(new URL('../src/bugle-logic.js', import.meta.url), 'utf8'), await readFile(new URL('../tasarim/proto/11-3-mansetler.js', import.meta.url), 'utf8'), 'Bugle catalogue including import self-check copied unchanged');
{
  const text = [], frames = [];
  const g = { font: '', fillText: (t) => text.push(String(t)), strokeText() {},
    measureText(t) { return { width: String(t).length * parseFloat(this.font) * 0.4 }; } };
  for (const name of ['fillRect','beginPath','arc','fill','ellipse','stroke','moveTo','lineTo','quadraticCurveTo','closePath','save','restore','rect','clip','translate','rotate']) g[name] = () => {};
  g.strokeRect = (...args) => frames.push(args);
  const slots = buildSlots({ name: 'OĞUZ', best: 20000, mult: 5, skin: 'kitty', runs: 1 });
  cityTex.paintBugle(g, slots, 'OĞUZ', 20000, [{ n: 'OĞUZ', s: 20000 }]);
  eq(frames.filter(([x,y,w,h]) => w === 504 && h === 248 && x % 512 === 4 && y % 256 === 4).length, 16, 'all sixteen slots retain their approved frame');
  ok(text.includes('ŞEHRİN EN HIZLILARI') && text.some((t) => t.includes('ARANIYOR: OĞUZ')), 'atlas dispatches real top-five and wanted painters');
  for (const [x,y] of frames) ok(x >= 0 && y >= 0 && x < 2048 && y < 1024, 'painted frames stay inside sixteen-slot atlas');
}
const skyStub = { material: { uniforms: { uTop: { value: {} }, uHorizon: { value: {} } } } };
const sharedFacade = runInNewContext(citySource.slice(citySource.indexOf('  const U ='), citySource.indexOf('  const plainMat =')) + '\n({ U, U15, facades });', {
  THREE: { Color: class {}, Vector4: class { constructor(x, y, z, w) { Object.assign(this, { x, y, z, w }); } } }, CONFIG,
  toonMaterial: (colour, options) => ({ ...options }), facadeHook: cityTex.facadeHook, facadeHook2: cityTex.facadeHook2,
  LIGHTS: cityTex.LIGHTS, roleRows: cityTex.roleRows, skyline: skyStub, atlases: {},
});
for (const [district, material] of Object.entries(sharedFacade.facades)) {
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <uv_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>\n#include <color_fragment>\n#include <emissivemap_fragment>\n#include <opaque_fragment>' };
  material.onBeforeCompile(shader);
  for (const name in sharedFacade.U) eq(shader.uniforms[name], sharedFacade.U[name], `facades share ${name}`);
  ok(!/uDot|uHalftone|uBaseTone|uSunLum|fwidth/.test(shader.fragmentShader), 'B1: no facade dot drawing path');
  ok(shader.fragmentShader.endsWith('#include <opaque_fragment>'), 'B1: existing toon surface shading stays intact');
  if (district !== 'midtown') {
    eq(Object.keys(shader.uniforms).join(), 'uWinOn', 'B1: Chinatown/Neon facade hook only switches night windows');
    ok(!/outgoingLight\s*=/.test(shader.fragmentShader), 'B1: no flat shadow drawing path on Chinatown/Neon');
    continue;
  }
  // 15: Midtown/Dawn: night windows (shared uWinOn), sky sheen in the glass, street weathering, role table
  eq(Object.keys(shader.uniforms).join(), 'uWinOn,uSheen,uWeather,uSkyTop,uSkyHor,uRoleA,uRoleB,uRoleC', '15: Midtown hook uniforms');
  eq(shader.uniforms.uSkyTop, skyStub.material.uniforms.uTop, '15: the glass reads the skyline uTop (day cycle)');
  eq(shader.uniforms.uSkyHor, skyStub.material.uniforms.uHorizon, '15: the glass reads the skyline uHorizon');
  eq(shader.uniforms.uSheen.value, cityTex.LIGHTS[CONFIG.city.facade.light].sheen, '15: sheen from CONFIG.city.facade.light');
  eq(shader.uniforms.uRoleA.value.length, 6, '15: five archetypes + party wall rows');
  ok(!/#include <(map|color|emissivemap)_fragment>/.test(shader.fragmentShader), '15: map, colour and emissive chunks replaced');
  ok(/flat varying vec4 vBld/.test(shader.vertexShader) && /floor\( vBld\.z \+ 0\.5 \)/.test(shader.fragmentShader), '15: integer seed in a flat varying (no per-pixel window sparkle)');
  ok(/textureGrad\( map,/.test(shader.fragmentShader) && /textureGrad\( emissiveMap,/.test(shader.fragmentShader), '15: continuous derivatives (no mip seams at cell edges)');
  ok(/determinant\( mat3\( modelMatrix \) \) < 0\.0/.test(shader.vertexShader), '15: mirrored chunks mirror the cell (shop names read right)');
}
{
  const g = { measureText: () => ({ width: 100 }), createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }), getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  for (const name of ['fillRect','strokeRect','beginPath','closePath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','ellipse','fill','stroke','save','restore','clip','rect','translate','scale','rotate','fillText','strokeText','putImageData']) g[name] = () => {};
  g.arc = (x, y, radius) => ok(radius > 4, 'B1: building atlas arcs are window/sign illustrations, never a field of dots');
  for (const paint of ['drawChinatownAtlas','drawChinatownGlow','drawNeonAtlas','drawNeonGlow','drawTunnelAtlas']) cityTex[paint](g);
  // 15: every RENK / TAÇ / IŞIK choice of the Midtown painters: no circle or ellipse under 6 px (glow at half scale)
  let s15 = 1, circles15 = 0;
  g.arc = (x, y, radius) => { circles15++; ok(radius * s15 >= 6, '15: Midtown arcs are illustrations (>= 6 px), never dots'); };
  g.ellipse = (x, y, rx, ry) => { circles15++; ok(Math.min(rx, ry) * s15 >= 6, '15: Midtown ellipses >= 6 px'); };
  for (const pal of 'ABC') for (const crown of 'ABC') for (const light of 'ABC') {
    s15 = 1; const lights = cityTex.paintAtlas(g, g, { pal, crown, light });
    eq(Object.keys(lights).length, cityTex.COLS * cityTex.ROWS, '15: all 32 cells painted');
    s15 = 2; cityTex.paintGlow(g, g, lights);
  }
  ok(circles15 > 0, '15: the circle probe saw the painters');
  const source = await readFile(new URL('../src/city-tex.js', import.meta.url), 'utf8');
  const buildingPainters = source.slice(source.indexOf('// ===================================================================== FACADE ATLASES'), source.indexOf('// ===================================================================== SKYLINE MASK'));
  ok(!/halftone|dotted|y\s*<\s*7|k\s*<\s*40/.test(buildingPainters), 'B1: building texture painters contain no halftone, LED dot grid or concrete speckle path');
}

// ---------- 11.3 task 4: actual fixed board pool, UVs and two-loop recycle walk ----------
{
  class BoardVector {
    constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { return this.set(v.x,v.y,v.z); }
    subVectors(a,b) { return this.set(a.x-b.x,a.y-b.y,a.z-b.z); }
    normalize() { const n = Math.hypot(this.x,this.y,this.z); return this.set(this.x/n,this.y/n,this.z/n); }
  }
  class BoardRotation {
    constructor() { this.angle = 0; }
    setFromAxisAngle(axis, angle) { this.angle = angle; this.axis = axis; return this; }
    setFromUnitVectors() { this.angle = 0; return this; }
  }
  class BoardMatrix {
    constructor() { this.elements = new Float32Array(16); }
    compose(p, q, s) {
      const e = this.elements, c = Math.cos(q.angle), n = Math.sin(q.angle);
      e.fill(0); e[0] = c * s.x; e[2] = -n * s.x; e[5] = s.y; e[8] = n * s.z; e[10] = c * s.z;
      if (q.axis?.z === 1) { e[0]=c*s.x; e[1]=n*s.x; e[2]=e[8]=0; e[4]=-n*s.y; e[5]=c*s.y; e[10]=s.z; }
      e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1; return this;
    }
    copy(m) { this.elements.set(m.elements); return this; }
    setPosition(x,y,z) { this.elements[12]=x; this.elements[13]=y; this.elements[14]=z; return this; }
    multiplyMatrices(a,b) { return this.copy(a).multiply(b); }
    makeRotationX(a) {
      const e = this.elements; e.fill(0); e[0] = e[15] = 1; e[5] = e[10] = Math.cos(a); e[6] = Math.sin(a); e[9] = -Math.sin(a); return this;
    }
    multiply(m) {
      const a = [...this.elements], b = m.elements;
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) this.elements[c*4+r] = a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
      return this;
    }
  }
  class BoardAttribute {
    constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; }
    setUsage() {}
    setXYZW(i, ...v) { this.array.set(v, i * 4); }
  }
  class BoardPlane { setAttribute(k, a) { this[k] = a; } }
  class BoardMesh {
    constructor(geometry, material, n) {
      this.geometry = geometry; this.material = material;
      this.instanceMatrix = new BoardAttribute(new Float32Array(n * 16), 16);
    }
    setMatrixAt(i, m) { this.instanceMatrix.array.set(m.elements, i * 16); }
  }
  const THREE = { PlaneGeometry: BoardPlane, MeshBasicMaterial: class { constructor(o) { Object.assign(this, o); } },
    InstancedBufferAttribute: BoardAttribute, InstancedMesh: BoardMesh, Matrix4: BoardMatrix, Vector3: BoardVector, Quaternion: BoardRotation };
  const boardSource = await readFile(new URL('../src/city-boards.js', import.meta.url), 'utf8');
  const createBoards = runInNewContext(boardSource.replace(/^import .*$/gm, '').replace('export ', '') + '\ncreateBoards;', { THREE, CONFIG });
  const pools = Object.fromEntries(Object.entries(CONFIG.city.boards).map(([kind, n]) => [kind, createBoards({}, n)]));
  const anchor = { x: 3, y: 7, z: -2, w: 8, h: 2, ry: Math.PI / 2, rect: [512, 128, 512, 128], W: 1024, H: 1024 };
  const segA = { group: { position: { z: -100 } } }, segB = { group: { position: { z: -80 } } };
  const p = pools.tabela;
  p.take(segA, anchor); p.take(segB, { ...anchor, x: -6, rect: [0, 384, 512, 64] }); p.release(segA); p.update();
  eq(p.mesh.count, 1, 'swap-remove keeps the other owner');
  eq(p.mesh.instanceMatrix.array[12], -6, 'swap-remove preserves the local matrix');
  eq(p.mesh.instanceMatrix.array[14], -82, 'board follows segment z');
  eq(json([...p.mesh.geometry.aUv.array.slice(0, 4)]), json([0, 0.5625, 0.5, 0.0625]), 'swap-remove preserves atlas rectangle');
  p.release(segB); p.take(segA, anchor); p.update();
  ok(Math.abs(p.mesh.instanceMatrix.array[2] + 8) < 1e-6, 'board width follows its Y rotation');
  eq(json([...p.mesh.geometry.aUv.array.slice(0, 4)]), json([0.5, 0.75, 0.5, 0.125]), 'pixel rectangle uses bottom-left UVs');
  const beforeUnknown = json([...p.mesh.geometry.aUv.array]); p.release({}); p.update();
  eq(p.mesh.count, 1, 'unknown segment release is a no-op');
  eq(json([...p.mesh.geometry.aUv.array]), beforeUnknown, 'unknown release keeps UVs');
  p.release(segA);
  const paintCalls = [], recordEvents = [], newsStore = new Map(), livePaints = [], newsEvents = new EventTarget();
  const { liveRow } = await import('../src/bugle-live.js');
  const newsGame = { state: { mode: 'menu', score: 0, multiplier: 3 }, mult: { base: 3 }, addSystem: (s) => s };
  const newsWorld = { distance: 0 }, newsAtlas = { image: { getContext: () => ({ drawImage() {} }) } }; // 14: drawImage for the live page
  let decksBuilt = 0;
  const news = runInNewContext(
    citySource.slice(citySource.indexOf('  const bugleRects ='), citySource.indexOf('  const portals =')) +
    citySource.slice(citySource.indexOf('  const system ='), citySource.indexOf("  events.addEventListener('gameover'")) +
    '\n({ ctx, currentDeck, updateNewsContext, takeBugle, resetNews, onStumble, updateIdle, refreshBugle, system });', {
      CONFIG, SLOT, buildSlots, bugleDeck: (c) => { decksBuilt++; return bugleDeck(c); }, heroSlot, recordPassed,
      boards: { bugle: pools.bugle }, game: newsGame, world: newsWorld, cityShift: 3640, atlases: { bugle: newsAtlas },
      localStorage: { getItem: (key) => newsStore.get(key) || null }, paintBugle: (...args) => paintCalls.push(args),
      topRecords: () => { try { return JSON.parse(newsStore.get('spidey.records.v1')).entries; } catch { return []; } },
      getRecords: () => { try { return { bestScore: JSON.parse(newsStore.get('spidey.records.v1')).entries[0]?.s || 0 }; } catch { return { bestScore: 0 }; } },
      dayPhaseAt, loopOf, districtAt, updateScenery() {}, announcer: { update() {} }, reset() {},
      emit: (name, detail) => recordEvents.push({ name, detail }),
      // 14 live Bugle page: a load-time canvas, a sub-rect upload, its own event listeners
      document: { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) }, THREE: REAL_THREE, liveRow,
      drawBuglePage: (...args) => livePaints.push(args), events: newsEvents,
    });
  eq(decksBuilt, 80, 'all decks prebuilt at load');
  eq(paintCalls.length, 1, 'first Bugle paint at city init after main fonts await');
  for (const best of [0, 100, 1999, 2000, 9999, 10000, 20000]) for (const score of [0, best - 5001, best - 5000, best - 1001, best - 1000, best - 101, best - 100, best, best + 1]) {
    for (let flags = 0; flags < 16; flags++) {
      Object.assign(news.ctx, { best, score: Math.max(0, score), mult: flags & 2 ? 5 : 1, d: CONFIG.city.stumbleNews,
        stumbleD: flags & 1 ? 0 : -1, night: !!(flags & 4), loop: 1, dawn: !!(flags & 8) });
      eq(json(news.currentDeck()), json(bugleDeck(news.ctx)), 'cached deck agrees with unchanged chooser at every threshold/flag');
    }
  }
  news.updateNewsContext();
  news.takeBugle(segA, anchor); pools.bugle.update();
  const fixedUv = json([...pools.bugle.mesh.geometry.aUv.array.slice(0, 4)]);
  newsGame.state.mode = 'running'; newsGame.state.score = 999999; newsWorld.distance = 900;
  news.onStumble(); news.updateNewsContext();
  for (let frame = 0; frame < 120; frame++) { pools.bugle.update(); news.system.update(); news.updateIdle(1); }
  eq(json([...pools.bugle.mesh.geometry.aUv.array.slice(0, 4)]), fixedUv, '164m-ahead recycle choice stays fixed until release despite score/stumble/day changes');
  eq(paintCalls.length, 1, 'run never repaints atlas');
  eq(decksBuilt, 80, 'run and recycle never allocate a catalogue deck');
  news.takeBugle(segB, { ...anchor, hero: true }); pools.bugle.update();
  eq(json([...pools.bugle.mesh.geometry.aUv.array.slice(4, 8)]), json([0, 0, 0.25, 0.25]), 'gantry takes NIGHT from real 16-slot atlas');
  pools.bugle.release(segA); pools.bugle.release(segB);
  newsStore.set('spidey.name', '  ipek  '); newsStore.set('spidey.scores', json([{ n: 'ipek', s: 100 }, null, { n: 'bad', s: '999' }]));
  newsStore.set('spidey.records.v1', json({ v: 1, entries: [{ id: 'v1:1', n: 'ipek', s: 100 }] }));
  newsGame.state.mode = 'paused'; newsAtlas.needsUpdate = false;
  news.updateIdle(CONFIG.city.repaintEvery / 2); eq(paintCalls.length, 1, 'paused repaint respects configured interval');
  news.updateIdle(CONFIG.city.repaintEvery / 2); eq(paintCalls.length, 2, 'changed paused signature repaints once');
  eq(newsAtlas.needsUpdate, true, 'paused repaint uploads the changed atlas');
  eq(paintCalls.at(-1)[2], 'İPEK', 'name uses Turkish upper case and UI length/whitespace rules');
  eq(paintCalls.at(-1)[3], 100, 'malformed score entries never change best');
  news.updateIdle(2); eq(paintCalls.length, 2, 'unchanged signature does no canvas work');
  newsGame.state.mode = 'menu'; newsStore.set('spidey.skin', 'black');
  news.updateIdle(CONFIG.city.repaintEvery / 2); eq(paintCalls.length, 2, 'menu repaint respects configured interval');
  news.updateIdle(CONFIG.city.repaintEvery / 2); eq(paintCalls.length, 3, 'changed menu signature repaints once');
  newsGame.state.mode = 'running'; news.resetNews(); recordEvents.length = 0;
  for (const score of [0, 100, 101, 110, 50, 120]) { newsGame.state.score = score; news.system.update(); }
  eq(json(recordEvents), json([{ name: 'recordPass', detail: { score: 101 } }]), 'real city emits one recordPass per run, even if score later falls');
  news.resetNews(); newsGame.state.score = 0; news.updateNewsContext();
  eq(news.ctx.stumbleD, -1, 'restart clears stumble news');
  { // 14: one live page per km (at most every liveEvery s), shown by the next liveBoards boards, then the deck again
    Object.assign(newsGame.state, { distance: 1200, time: 50 }); news.system.update();
    eq(livePaints.length, 1, '14 live: crossing 1 km paints one live page'); eq(livePaints[0][5].headline.includes('1 KM'), true, '14 live: km headline');
    news.system.update(); eq(livePaints.length, 1, '14 live: same km never repaints');
    Object.assign(newsGame.state, { distance: 2100, time: 50 + CONFIG.city.liveEvery / 2 }); news.system.update();
    eq(livePaints.length, 1, '14 live: too soon after the last page is skipped');
    const g4 = json([0.5, 0, 0.25, 0.25]), seen = [];
    for (let i = 0; i < CONFIG.city.liveBoards + 1; i++) { news.takeBugle(segA, anchor); pools.bugle.update(); seen.push(json([...pools.bugle.mesh.geometry.aUv.array.slice(0, 4)])); pools.bugle.release(segA); }
    eq(seen.filter((uv) => uv === g4).length, CONFIG.city.liveBoards, '14 live: the next boards show slot G4, then the deck resumes');
    newsEvents.dispatchEvent(new CustomEvent('nearMiss', { detail: { combo: CONFIG.nearMiss.maxCombo } }));
    eq(livePaints.length, 1, '14 live: KIL PAYI master page also waits for liveEvery');
    newsGame.state.time = 1000; newsEvents.dispatchEvent(new CustomEvent('nearMiss', { detail: { combo: CONFIG.nearMiss.maxCombo } }));
    eq(livePaints.length, 2, '14 live: KIL PAYI master page'); newsGame.state.time = 2000;
    newsEvents.dispatchEvent(new CustomEvent('nearMiss', { detail: { combo: CONFIG.nearMiss.maxCombo } }));
    eq(livePaints.length, 2, '14 live: KIL PAYI master page once per run');
    const before = paintCalls.length; newsGame.state.mode = 'menu'; news.resetNews(); news.refreshBugle();
    eq(paintCalls.length, before + 1, '14 live: the next refresh repaints the ordinary G4');
    newsGame.state.mode = 'running'; Object.assign(newsGame.state, { distance: 0, time: 0 }); news.resetNews();
  }
  newsStore.set('spidey.name', 'ECE');
  const onStart = runInNewContext(citySource.slice(citySource.indexOf('  const onStart ='), citySource.indexOf('  const onGameOver =')) + '\nonStart;', {
    refreshBugle: news.refreshBugle, reset: () => news.resetNews(), cityShift: 3640,
  });
  onStart(); eq(paintCalls.at(-1)[2], 'ECE', 'start catches a name changed inside the polling interval');
  newsGame.state.mode = 'menu'; newsStore.set('spidey.scores', '{broken'); newsStore.set('spidey.records.v1', '{broken'); news.refreshBugle();
  eq(paintCalls.at(-1)[3], 0, 'broken score JSON falls back without rewriting old saves');
  const shader = { vertexShader: '#include <common>\n#include <uv_vertex>' };
  p.mesh.material.onBeforeCompile(shader);
  ok(shader.vertexShader.includes('attribute vec4 aUv;') && shader.vertexShader.includes('vMapUv = aUv.xy + uv * aUv.zw;'), 'board hook overrides repeated facade map UVs');
  const window = Array.from({ length: 13 }, () => ({ group: { position: { z: 0 } } }));
  const peaks = { tabela: 0, ads: 0, bugle: 0 }, firstLoop = new Map();
  for (let serial = 0; serial < 613; serial++) {
    const seg = window[serial % 13];
    for (const pool of Object.values(pools)) pool.release(seg);
    const d = segCentre(serial), [id, k] = districtInfo(d), recipe = dressFor(id, k, loopOf(d));
    for (const name of [recipe.dress, recipe.portal?.[0]]) {
      const counts = ANCHOR_COUNTS[name];
      for (const kind in pools) {
        const n = typeof counts === 'number' ? (kind === 'tabela' ? counts : 0) : (counts?.[kind] || 0);
        for (let i = 0; i < n; i++) pools[kind].take(seg, anchor);
      }
    }
    for (const kind in pools) {
      const pool = pools[kind]; pool.update(); peaks[kind] = Math.max(peaks[kind], pool.mesh.count);
      ok(pool.mesh.count <= CONFIG.city.boards[kind], `board capacity ${kind} at ${serial}`);
    }
    const counts = json(Object.values(pools).map((pool) => pool.mesh.count));
    if (serial >= 17 && serial < 300) firstLoop.set(serial, counts);
    if (serial >= 317 && serial < 600) eq(counts, firstLoop.get(serial - 300), 'same loop position has the same live count');
  }
  eq(json(peaks), json({ tabela: 27, ads: 35, bugle: 18 }), 'full-stage board capacity peaks');
  for (const seg of window) for (const pool of Object.values(pools)) pool.release(seg);
  for (const pool of Object.values(pools)) { pool.update(); eq(pool.mesh.count, 0, 'reset releases every board'); }

  class PieceAttribute {
    constructor(array, itemSize) { this.array = new Float32Array(array); this.itemSize = itemSize; this.count = this.array.length / itemSize; }
    getX(i) { return this.array[i * this.itemSize]; } getY(i) { return this.array[i * this.itemSize + 1]; }
    setXY(i, x, y) { this.array[i * this.itemSize] = x; this.array[i * this.itemSize + 1] = y; }
  }
  class PieceGeometry {
    constructor(triangles = 0) {
      this.triangles = triangles;
      this.attributes = { position: new PieceAttribute([], 3), normal: new PieceAttribute([], 3), uv: new PieceAttribute([], 2) };
    }
    rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; }
    translate() { return this; } scale() { return this; }
    dispose() {}
    computeBoundingSphere() { this.boundsReady = true; }
    computeVertexNormals() {
      const geometry = new REAL_THREE.BufferGeometry();
      const positions = this.attributes.position;
      geometry.setAttribute('position', new REAL_THREE.BufferAttribute(positions.array, positions.itemSize));
      if (this.index) geometry.setIndex(this.index);
      geometry.computeVertexNormals();
      this.setAttribute('normal', new PieceAttribute(geometry.getAttribute('normal').array, 3));
    }
    deleteAttribute(k) { delete this.attributes[k]; } setAttribute(k, a) { this.attributes[k] = a; }
    getAttribute(k) { return this.attributes[k]; }
    setIndex(idx) { this.index = idx; this.triangles = idx.length / 3; }
    toNonIndexed() {
      if (!this.index) return this;
      const g = new PieceGeometry(this.triangles); g.attributes = {};
      for (const [k, a] of Object.entries(this.attributes)) {
        const values = this.index.flatMap((i) => [...a.array.slice(i * a.itemSize, (i + 1) * a.itemSize)]);
        g.setAttribute(k, new PieceAttribute(values, a.itemSize));
      }
      return g;
    }
  }
  class PiecePlane extends PieceGeometry {
    constructor() {
      super(2);
      this.setAttribute('position', new PieceAttribute(new Float32Array(12), 3));
      this.setAttribute('normal', new PieceAttribute(new Float32Array(12), 3));
      this.setAttribute('uv', new PieceAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
      this.setIndex([0, 2, 1, 2, 3, 1]);
    }
  }
  class PiecePath {
    constructor() { this.holes = []; this.points = 0; this.curves = 0; }
    moveTo() { this.points++; } lineTo() { this.points++; }
    quadraticCurveTo() { this.curves++; } closePath() {}
  }
  const pieceSource = await readFile(new URL('../src/city-pieces.js', import.meta.url), 'utf8');
  const pieceContext = { CONFIG, ANCHOR_COUNTS, lanternLift, TRACK: { halfWidth: 3.7 }, rng: cityTex.rng, mergeGeometries: (list) => {
    const g = new PieceGeometry(list.reduce((sum, p) => sum + p.triangles, 0)); g.attributes = {};
    const keys = Object.keys(list[0].attributes).sort();
    for (const p of list) eq(json(Object.keys(p.attributes).sort()), json(keys), 'merged piece attributes match');
    for (const k of keys) g.setAttribute(k, new PieceAttribute(list.flatMap((p) => [...p.attributes[k].array]), list[0].attributes[k].itemSize));
    return g;
  }, THREE: {
    Color: class { constructor() { this.r = this.g = this.b = 0; } setHex() {} copy() { return this; } lerp() { return this; } },
    MathUtils: { clamp: (n, a, b) => Math.max(a, Math.min(b, n)) },
    BufferGeometry: class extends PieceGeometry { constructor() { super(); this.attributes = {}; } },
    BoxGeometry: class extends PieceGeometry { constructor(x, y, z, a = 1, b = 1, c = 1) { super(4 * (a * b + a * c + b * c)); } },
    CylinderGeometry: class extends PieceGeometry { constructor(rt, rb, h, n, rows=1, open=false) { super(n * (2*rows + (open ? 0 : (rt > 0 ? 1 : 0) + (rb > 0 ? 1 : 0)))); } },
    SphereGeometry: class extends PieceGeometry { constructor(r, w, h, phi = 0, phiLength = Math.PI * 2, theta = 0, thetaLength = Math.PI) { super(2*w*h - (theta === 0 ? w : 0) - (theta + thetaLength >= Math.PI ? w : 0)); } }, PlaneGeometry: PiecePlane,
    ExtrudeGeometry: class extends PieceGeometry {
      constructor(shape, { curveSegments = 12 }) {
        const points = [shape, ...shape.holes].reduce((n, p) => n + p.points + p.curves * curveSegments, 0);
        super(4 * points + 4 * shape.holes.length - 4);
      }
    }, Shape: PiecePath, Path: PiecePath, BufferAttribute: PieceAttribute, Float32BufferAttribute: PieceAttribute,
  } };
  const recipe = runInNewContext(pieceSource.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\n({ createCityPieces, SEC, shellGeo, fin, pBox, pCyl, merge });', pieceContext);
  const buildPieces = recipe.createCityPieces;
  const pieces = buildPieces();
  const chunkContext = { CONFIG, TRACK: { deckBottom: -0.98 }, mergeGeometries: pieceContext.mergeGeometries,
    TYPES: cityTex.TYPES, SHAPE: cityTex.SHAPE, PALETTES: cityTex.PALETTES, chooseType: cityTex.chooseType, choosePalette: cityTex.choosePalette, hexToInt: cityTex.hexToInt,
    THREE: { ...pieceContext.THREE, Vector3: REAL_THREE.Vector3, MathUtils: { ...pieceContext.THREE.MathUtils, lerp: (a, b, t) => a + (b - a) * t },
      Color: class {
        constructor() { this.r = this.g = this.b = 0; }
        setHex() { return this; } multiplyScalar() { return this; } getHex() { return 0; }
      } },
  };
  const chunkRecipe = runInNewContext(citySource.slice(citySource.indexOf('const CITY ='), citySource.indexOf('// ---------- public API')) +
    '\n({ buildVariant, mulberry32 });', chunkContext);
  const chunks = Array.from({ length: 12 }, (_, i) => chunkRecipe.buildVariant(i));
  // ---------- 15: Midtown archetypes on the unchanged street ----------
  {
    const keep = (b) => ({ side: b.side, front: b.front, zA: b.zA, zB: b.zB, base: b.base });
    const print = JSON.stringify(chunks.map((v) => [v.anchors, v.mirroredAnchors, v.buildings.map(keep)]));
    eq((await import('node:crypto')).createHash('sha256').update(print).digest('hex'), '4d400480522b0a78c656186748a0c7fc172aa1d8563474259d96fe8f0c43fe9c',
      '15: all 12 variants keep the stage-14 Bugle anchors and building footprints (same rng sequence, stage-14 fingerprint)');
    for (const pal of 'ABC') for (const crown of 'ABC') {
      const other = Array.from({ length: 12 }, (_, i) => chunkRecipe.buildVariant(i, { pal, crown, light: 'A' }));
      eq(JSON.stringify(other.map((v) => [v.anchors, v.buildings.map(keep)])), JSON.stringify(chunks.map((v) => [v.anchors, v.buildings.map(keep)])), `15: anchors/footprints independent of RENK ${pal} TAÇ ${crown}`);
      // neighbour rule on the real streets: never two equal archetypes side by side, two towers differ in colour
      for (const v of other) for (let i = 1; i < v.buildings.length; i++) {
        const a = v.buildings[i - 1], b = v.buildings[i];
        ok(b.pal >= 0 && b.pal < cityTex.PALETTES[pal][b.type].walls.length, '15: palette index inside the wall list');
        if (a.side === b.side) ok(a.type !== b.type || (a.type === 'G' && a.pal !== b.pal), `15: neighbours differ ${pal}${crown} ${a.type}${a.pal}/${b.type}${b.pal}`);
      }
    }
    // the same rule over 5000 random streets of the pure chooser (old types in any order)
    const r = cityTex.rng(1515);
    for (let n = 0; n < 5000; n++) {
      const prev = { type: '', pal: -1 };
      for (let k = 0; k < 6; k++) {
        const old = ['brown', 'walk', 'mid', 'tower'][Math.floor(r() * 4)], t = cityTex.chooseType(old, prev, r, 5 + Math.floor(r() * 8));
        const pal = cityTex.choosePalette(t, prev, r, cityTex.PALETTES.A[t].walls.length);
        ok(t !== prev.type || (t === 'G' && pal !== prev.pal), '15: chooser neighbour rule');
        if (old === 'tower') eq(t, 'G', '15: towers are glass');
        prev.type = t; prev.pal = pal;
      }
    }
    // cell choice: a JS mirror of FRAG_MAP over every facade quad shows the aBld data picks the right role
    const R = cityTex.roleRows(), cells = cityTex.cellList(), roleOf = new Map(cells.map(([i, t, role]) => [i, t + role]));
    const TYPE = [...cityTex.TYPES, 'W'];
    const cellAt = (bld, bx, by, h) => {
      const [a0, a1, a2, a3] = R.A[bld[0]], [b0, b1, b2, b3] = R.B[bld[0]];
      let idx = a0 + Math.min(Math.floor(h * a1), a1 - 1);
      if (a3 > 0.5 && by % a3 < 0.5) idx = a2;
      if (by > bld[1] - 1.5) idx = b3;
      if (by < 0.5) idx = Math.abs(bx - bld[3]) < 0.5 ? b2 : b0 + Math.min(Math.floor(h * b1), b1 - 1);
      return idx;
    };
    let quads15 = 0;
    for (const v of chunks) {
      const uv = v.facade.attributes.uv.array, bldA = v.facade.attributes.aBld.array, nor = v.facade.attributes.normal.array;
      for (let q = 0; q < uv.length / 8; q++, quads15++) {
        const bld = Array.from(bldA.slice(q * 16, q * 16 + 4));
        for (let k = 1; k < 4; k++) eq(json(Array.from(bldA.slice(q * 16 + k * 4, q * 16 + k * 4 + 4))), json(bld), '15: one aBld per quad');
        ok(Number.isInteger(bld[2]) && bld[2] >= 0 && Number.isInteger(bld[1]), '15: integer seed and floor count');
        const us = [0, 2, 4, 6].map((k) => uv[q * 8 + k]), vs = [1, 3, 5, 7].map((k) => uv[q * 8 + k]);
        const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
        ok(u0 > -1e-4 && v0 > -1e-4, '15: uv starts at the first bay / ground floor');
        const t = TYPE[bld[0]], party = bld[0] === cityTex.TYPES.length, front = Math.abs(nor[q * 12]) > 0.5;
        if (front && bld[3] >= 0) ok(Number.isInteger(bld[3]) && bld[3] < Math.round(u1), '15: door bay inside the front');
        if (!front) eq(bld[3], -9, '15: side walls have no door');
        for (let by = Math.floor(v0 + 1e-4); by < v1 - 1e-4; by++) for (let bx = Math.floor(u0 + 1e-4); bx < u1 - 1e-4; bx++) for (const h of [0, 0.999]) {
          const role = roleOf.get(cellAt(bld, bx, by, h));
          if (party) { eq(role, 'Wparty', '15: party wall cell'); continue; }
          const want = by === 0 ? (bx === bld[3] ? ['door', 'shop'] : ['shop']) : bld[1] !== 99 && by === bld[1] - 1 ? ['crown'] : ['shaft', 'band'];
          ok(want.some((w) => role === t + w), `15: ${t} bay ${bx} floor ${by}/${bld[1]} picks ${want} (got ${role})`);
        }
        if (bld[1] !== 99 && front && !party) ok(v1 <= bld[1] + 1e-4, '15: no floor above the crown');
      }
    }
    ok(quads15 > 400, '15: cell choice walked every facade quad');
    // budget: facade + plain triangles per variant, worst crown; texture growth of the two Midtown atlases
    const OLD_MAX = 3430; // stage-14 max facade + plain triangles of one variant
    const triOf = (v) => v.facade.triangles + v.plain.triangles;
    let worst15 = 0;
    for (const crown of 'ABC') for (let i = 0; i < 12; i++) worst15 = Math.max(worst15, triOf(chunkRecipe.buildVariant(i, { pal: 'A', crown, light: 'A' })));
    ok(worst15 <= OLD_MAX + 400, `15: facade + plain triangles per variant <= old max + 400 (${worst15})`);
    facade15.triangles = CONFIG.world.segmentCount * Math.max(0, worst15 - OLD_MAX);
    facade15.bytes = (cityTex.ATLAS_W * cityTex.ATLAS_H * 1.25 - (1024 * 1024 + 512 * 512)) * 4 * 4 / 3;
    eq(Math.round(facade15.bytes), 6990507, '15: 2048 x 1024 + 1024 x 512 atlases add 6 990 507 B (mips included)');
    console.log('15 Midtown facades:', json({ worstVariant: worst15, extraTriangles: facade15.triangles, extraTextureBytes: Math.round(facade15.bytes), quads: quads15 }));
  }
  const chunkSpecs = runInNewContext(citySource.slice(citySource.indexOf('  const seqRng ='), citySource.indexOf('  const assign =')) + '\nseq;', {
    variants: chunks, CONFIG, SEG_L: 20, mulberry32: chunkRecipe.mulberry32,
  });
  let actualBuglePeak = 0;
  let cityCallBound = 0;
  const actualCounts = new Map();
  for (let serial = 0; serial < 913; serial++) {
    const seg = window[serial % 13];
    for (const pool of Object.values(pools)) pool.release(seg);
    const d = segCentre(serial), [id, k] = districtInfo(d), plan = dressFor(id, k, loopOf(d));
    for (const name of [plan.dress, plan.portal?.[0]]) {
      for (const kind in pools) for (const a of pieces[name]?.anchors?.[kind] || []) pools[kind].take(seg, a);
    }
    if (plan.chunk && plan.facade === 'midtown') {
      for (const a of chunks[chunkSpecs[serial % 300].v].anchors) pools.bugle.take(seg, a, [0, 0, 512, 256], 2048, 1024);
    }
    actualBuglePeak = Math.max(actualBuglePeak, pools.bugle.mesh.count);
    for (const kind in pools) ok(pools[kind].mesh.count <= CONFIG.city.boards[kind], `actual dress/chunk pool capacity ${kind}`);
    if (serial >= 12) for (const scroll of [0, 13.99, 14, 19.99]) {
      let calls = 76;
      for (let i = 0; i < 13; i++) {
        const metre = segCentre(serial - 12 + i), [district, index] = districtInfo(metre), recipe = dressFor(district, index, loopOf(metre));
        const dress = pieces[recipe.dress], portal = pieces[recipe.portal?.[0]], z = 86 + scroll - 20 * i;
        if (!recipe.chunk) calls -= 2;
        calls += (dress?.plain ? 1 : 0) + (dress?.glow ? 1 : 0);
        if (dress?.tunnel) calls++;
        if (portal) calls += (portal.plain ? 1 : 0) + (portal.glow ? 1 : 0) + (portal.tunnel ? 1 : 0);
      }
      calls += Object.values(pools).filter((pool) => pool.mesh.count > 0).length;
      if (Array.from({ length: 13 }, (_, i) => districtAt(segCentre(serial - 12 + i))).includes('bridge')) calls++;
      cityCallBound = Math.max(cityCallBound, calls);
      ok(calls <= CONFIG.city.budget.calls, 'baseline-relative draw bound includes overlapping portals and district boundaries');
    }
    const counts = json(Object.values(pools).map((p) => p.mesh.count));
    if (serial >= 17 && serial < 300) actualCounts.set(serial, counts);
    if (serial >= 317 && serial < 600) eq(counts, actualCounts.get(serial - 300), 'actual roof/dress pool count repeats without leaks');
  }
  for (const seg of window) for (const pool of Object.values(pools)) pool.release(seg);
  for (const pool of Object.values(pools)) { pool.update(); eq(pool.mesh.count, 0, 'all actual board pools empty after release'); }
  console.log('Actual Bugle pool peak including roofs:', actualBuglePeak, '/ 24; chunk roof anchors:', chunks.map((c) => c.anchors.length).join(','));
  console.log('City baseline-relative draw-call bound across district/portal overlaps:', cityCallBound, '/', CONFIG.city.budget.calls);
  const bridgeBoxes = [];
  const bridgeRecipe = runInNewContext(pieceSource.slice(pieceSource.indexOf('const STEEL ='), pieceSource.indexOf('// stone tower')).replaceAll('export ', '') + '\n({ cableSeg, cableY });', {
    CONFIG, INK: 0x1c1016, glowList: () => [], kit: (o) => o,
    pBox: (list, ...box) => bridgeBoxes.push(box), pCyl() {},
  });
  for (let k = 0; k < 40; k++) {
    bridgeBoxes.length = 0; const span = bridgeRecipe.cableSeg(k);
    const hangers = bridgeBoxes.filter((b) => b[3] === 0.07 && b[5] === 0.07);
    eq(hangers.length, 16, 'every bridge segment has sixteen attached hangers');
    for (const [x, y, z, , h] of hangers) {
      ok(Math.abs(y - h / 2 - CONFIG.city.bridge.railTop) <= 0.02, 'B2: hanger bottom meets railing top within 0.02 m');
      const cable = bridgeRecipe.cableY(20 * k) + (bridgeRecipe.cableY(20 * k + 20) - bridgeRecipe.cableY(20 * k)) * (10 - z) / 20;
      ok(Math.abs(y + h / 2 - cable) < 1e-9, 'hanger top meets straight main cable');
      eq(span.clamps.filter((a) => a.x === x && a.y === CONFIG.city.bridge.railTop && a.z === z).length, 1, 'B2: exactly one clamp at each hanger along-track position');
      ok(bridgeBoxes.some((b) => b[0] === x && b[3] === 0.12 && b[1] + b[4] / 2 === CONFIG.city.bridge.railTop && Math.abs(z) <= b[5] / 2), 'B2: railing exists beneath the hanger');
    }
    for (const b of bridgeBoxes.filter((b) => b[3] === 0.45)) {
      const dz = Math.cos(b[7]) * b[5] / 2, dy = Math.sin(b[7]) * b[5] / 2;
      ok(Math.abs(dz - 10) < 1e-9 && Math.abs(b[1] - dy - bridgeRecipe.cableY(20 * k)) < 1e-9 && Math.abs(b[1] + dy - bridgeRecipe.cableY(20 * k + 20)) < 1e-9, 'main cable endpoints join adjacent spans');
    }
  }
  for (const metre of [200, 600]) ok(Math.abs(bridgeRecipe.cableY(metre) - (32.5 + 0.6 / 2)) <= 0.05, 'B2: main cable endpoint within 0.05 m of actual tower top');
  eq(CONFIG.city.bridge.clamp, 0.08, 'B2: clamp box is 0.08 m on all axes');
  ok(citySource.includes('new THREE.BoxGeometry(clampSize, clampSize, clampSize), new THREE.MeshBasicMaterial({ color: 0x222222 })'), 'B2: clamps use one exact box geometry and dark material');
  eq((citySource.match(/const bridgeClamps = createBoards/g) || []).length, 1, 'B2: all clamps share one InstancedMesh pool');
  for (const piece of Object.values(pieces)) for (const kind of ['plain', 'glow', 'tunnel']) {
    if (piece[kind]) ok(piece[kind].boundsReady, 'district geometry bounds exist before the run');
  }
  eq(Object.keys(pieces).filter((name) => name.startsWith('cable')).length, 40, 'all bridge cable geometries built at load');
  eq(pieces.midtownSign.anchors.tabela.length, ANCHOR_COUNTS.midtownSign, 'dawn builder yields the prescribed anchors');
  for (const name of ['gantry', 'neon0', 'neon1', 'neon2']) {
    for (const kind of ['ads', 'bugle', 'tabela']) eq(pieces[name].anchors[kind]?.length || 0, ANCHOR_COUNTS[name][kind] || 0, `Neon builder anchor contract ${name}.${kind}`);
    for (const a of pieces[name].anchors.bugle) {
      eq(json(a.rect), json([0, 768, 512, 256]), 'Neon placeholder uses NIGHT slot 12');
      eq(a.W, 2048, 'Bugle anchors use the sixteen-slot atlas width');
    }
  }
  const nearDress = CONFIG.world.segmentCount;
  ok(76 + nearDress * 2 + 3 + 2 <= CONFIG.city.budget.calls, 'conservative Neon baseline + dress + three board pools + portal fits call ceiling');
  for (const name of ['ct0', 'ct1', 'ctFest', 'gate']) {
    eq(pieces[name].anchors.tabela.length, ANCHOR_COUNTS[name], `Chinatown builder anchor contract ${name}`);
  }
  const prototype = await readFile(new URL('../tasarim/proto/11-3-kit.js', import.meta.url), 'utf8');
  const ctRecipe = prototype.slice(prototype.indexOf('const RED ='), prototype.indexOf('// ------------------------------------------------------------------ BRIDGE'));
  for (const part of ['function lantern(', 'function gate()']) {
    const a = ctRecipe.indexOf(part), b = ctRecipe.indexOf('\n}', a) + 2;
    ok(pieceSource.includes(ctRecipe.slice(a, b)), 'existing lanterns and gate retain approved recipes');
  }
  const chinaSource = await readFile(new URL('../src/city-chinatown.js', import.meta.url), 'utf8');
  const sceneAdded = [];
  const chinaGame = { state: { mode: 'running' }, obstacles: { seed: 12 }, scene: { add(...meshes) { sceneAdded.push(...meshes); }, remove() {} }, world: {
    segments: Array.from({ length: 13 }, (_, i) => ({ serial: i, group: { position: { z: -20 * i } }, city: {
      plan: { dress: pieces.ct0 }, buildings: [{ side: 1, front: 7, base: -11, zA: -8, zB: 8 }, { side: -1, front: 6, base: -11, zA: -18, zB: -8 }],
    } })),
    onRecycle: (fn) => { chinaGame.recycle = fn; return () => {}; },
  } };
  const dragonSource = await readFile(new URL('../src/city-dragon.js', import.meta.url), 'utf8');
  const dragonTrack = { halfWidth: 3.7, fenceOuter: 4.05, fenceTop: 0.52 };
  const dragonModule = dragonSource.replace(/^import .*$/gm, '').replaceAll('export ', '');
  const dragonGlobals = {
    CONFIG, ...recipe, createBoards, TRACK: dragonTrack, districtAt, loopMetre,
    getToonGradient: () => ({}), drawDragonScales() {},
    addOutline: (mesh) => ({ parent: mesh, count: 0, visible: true }),
    document: { createElement: () => ({ getContext: () => ({}) }) },
    THREE: { ...pieceContext.THREE,
      Matrix4: BoardMatrix, Vector3: BoardVector, Quaternion: BoardRotation,
      MeshToonMaterial: class { constructor(o) { Object.assign(this, o); } },
      CanvasTexture: class { constructor(image) { this.image = image; } },
      InstancedMesh: BoardMesh,
      SphereGeometry: class extends PieceGeometry { constructor(r,w,h) { super(2*w*(h-1)); Object.assign(this, { kind: 'sphere', r, w, h }); } },
      ConeGeometry: class extends PieceGeometry { constructor(r,h,n) { super(n*2); Object.assign(this, { kind: 'cone', r, h, n }); } },
      CircleGeometry: class extends PieceGeometry { constructor(r,n) { super(n); Object.assign(this, { kind: 'circle', r, n }); } },
      TorusGeometry: class extends PieceGeometry { constructor(r,t,a,b) { super(2*a*b); Object.assign(this, { kind: 'torus', r, t, a, b }); } },
    },
  };
  const dragonApi = runInNewContext(dragonModule + '\n({ dragonGeometry, dragonPose, createDragon });', dragonGlobals);
  const dragonGeometry = dragonApi.dragonGeometry();
  ok(dragonGeometry.head.triangles + dragonGeometry.jaw.triangles <= 3000, 'full dancing head including jaw stays within 3000 triangles');
  eq(dragonGeometry.fan.triangles, 40, 'tail has five flattened four-sided cones');
  eq(dragonGeometry.ring.triangles, 24, 'rings are the specified twelve-sided open cylinders');
  const dance = dragonApi.createDragon({ scene: { add() {} }, state: { mode: 'running' } }, []);
  eq(dance.meshes.length, 5, 'the dance dragon draws as head, jaw, ring, fan and pole');
  eq(dance.outlines.length, 4, 'kesme sırası 4 uygulanmadı: head, jaw, ring and fan keep their ink hull');
  const chinaEvents = new EventTarget();
  const china = runInNewContext(chinaSource.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\n({ createChinatown, signCharacter, chinatownHash });', {
    createBoards, CONFIG, districtAt, segCentre, lanternLift, THREE: { ConeGeometry: BoardPlane, Matrix4: BoardMatrix, Vector3: BoardVector, Quaternion: BoardRotation }, TRACK: { halfWidth: 3.7 }, events: chinaEvents,
    createDragon: () => dance,
  });
  for (let serial = 0; serial < 600; serial++) for (let sign = 0; sign < 4; sign++) for (const count of [1, 2, 3, 8]) {
    let previous = -1;
    for (let cell = 0; cell < count; cell++) {
      const next = china.signCharacter(serial, sign, cell, count);
      ok(next >= 0 && next < 8 && next !== previous, 'seeded adjacent sign characters differ'); previous = next;
      eq(next, china.signCharacter(serial, sign, cell, count), 'sign character deterministic');
    }
  }
  const decoration = china.createChinatown(chinaGame, { image: { height: 896 } }, pieces, 1600, [{ buildings: [1, 1] }]);
  const perFacade = (divisor, limit) => chinaGame.world.segments.reduce(
    (n, s) => n + s.city.buildings.filter((_, j) => china.chinatownHash(s.serial, j + 4) % divisor < limit).length, 0);
  const verticalCount = perFacade(10, 4);
  eq(decoration.pool.mesh.count, 13 * 25 + verticalCount, 'every sign, horizontal banner and seeded vertical banner is pooled');
  eq(decoration.tassels.mesh.count, verticalCount, 'each vertical banner has one tassel');
  eq(decoration.tassels.mesh.material, decoration.glyphMat, 'tassels share the glyph material');
  ok(!Object.keys(decoration).some((k) => /wall/i.test(k)) && !Object.keys(decoration.dragon).some((k) => /wall/i.test(k)), 'ruling A: no wall dragon object or pool exists');
  ok(!/wallGeometry|wallRings|wallFans|wallCapacity|wallAnchor|wallOffsets|appendWalls/.test(dragonSource + chinaSource), 'ruling A: no wall dragon builder, placement or warm-up entry remains');
  ok(!Object.keys(CONFIG.city.dragon).some((k) => /wall/i.test(k)), 'ruling A: no wall dragon CONFIG entries');
  eq(cityTex.VERTICAL_CHARACTERS.length, 4, 'four fixed vertical patterns');
  for (let i = 0; i < 4; i++) {
    const glyphCopies = [];
    cityTex.drawVerticalBanner({ fillRect() {}, drawImage: (...a) => glyphCopies.push(a) }, {}, i);
    eq(glyphCopies.length, 3, 'vertical banner copies three brush characters');
  }
  ok(11 + lanternLift() - CONFIG.city.chinatown.bannerHeight >= CONFIG.swing.height + CONFIG.swing.arcRise + CONFIG.playerHeight + 1, 'banner lowest edge clears maximum player top by one metre');
  decoration.update(1800, 0.13);
  const firstSway = [...decoration.pool.mesh.instanceMatrix.array.slice(24*16,25*16)];
  decoration.update(1800, 0.4);
  ok(json(firstSway) !== json([...decoration.pool.mesh.instanceMatrix.array.slice(24*16,25*16)]), 'banner sway changes only its instance matrix');
  const swayElements = decoration.pool.mesh.instanceMatrix.array, phase = china.chinatownHash(0)/4294967296*Math.PI*2;
  ok(Math.abs(Math.atan2(swayElements[24*16+6],swayElements[24*16+5])-3*Math.PI/180*Math.sin(2*Math.PI*0.7*0.4+phase))<1e-7, 'physical banner angle is exact despite nonuniform scale');
  for (const d of [0, 2540, 3500, 4300, 5500]) { decoration.update(d); ok(!decoration.pool.mesh.visible, 'glyph signs hidden outside Chinatown'); }
  decoration.update(1800); ok(decoration.pool.mesh.visible, 'glyph signs visible in Chinatown');
  const pooled = () => decoration.pool.mesh.count + decoration.tassels.mesh.count;
  for (const name of ['gameover', 'menu']) {
    chinaEvents.dispatchEvent(new Event(name));
    eq(pooled(), 0, `${name} leaves no Chinatown instance`);
    ok(!decoration.pool.mesh.visible && !decoration.tassels.mesh.visible, `${name} hides every Chinatown mesh`);
  }
  chinaEvents.dispatchEvent(new Event('start'));
  eq(pooled(), 13 * 25 + 2 * verticalCount, 'restart re-seeds signs and tassels from nothing');
  const leave = chinaGame.world.segments[0];
  // A Chinatown segment owns its sign cells and horizontal banner plus, per facade, a possible vertical banner
  // with its tassel on the qualifying facade.
  const facadeCells = chinaGame.world.segments[0].city.buildings.map((_, j) => j + 4);
  const seed = (serial) => pieces.ct0.anchors.glyph.length + 1 + facadeCells.reduce(
    (n, cell) => n + (china.chinatownHash(serial, cell) % 10 < 4 ? 2 : 0), 0);
  leave.serial = 200; chinaGame.recycle(leave); // 200 · 20 m lands in the neon loop, outside every Chinatown window
  eq(pooled(), 13 * 25 + 2 * verticalCount - seed(0), 'a segment recycled out of Chinatown drops exactly its own signs, banners and tassel');
  leave.serial = 3; chinaGame.recycle(leave);
  eq(pooled(), 13 * 25 + 2 * verticalCount - seed(0) + seed(3), 'recycling within Chinatown replaces the segment instances instead of stacking them');
  leave.serial = 0; chinaGame.recycle(leave);
  eq(pooled(), 13 * 25 + 2 * verticalCount, 'the same segment recycled back re-seeds its own instances');
  decoration.dispose(); eq(decoration.pool.mesh.count, 0, 'scenery disposal empties glyph pool');
  for(const seg of chinaGame.world.segments) {
    const [,k]=districtInfo(segCentre(seg.serial)+7600);
    seg.city.plan.dress=k%2?pieces.ctFestOdd:pieces.ctFest;
  }
  const festivalDecoration=china.createChinatown(chinaGame,{image:{height:896}},pieces,7600,[{buildings:[1,1]}]);
  const festivalBanners=chinaGame.world.segments.reduce((n,s)=>n+s.city.plan.dress.anchors.banner.length,0);
  eq(festivalDecoration.pool.mesh.count,13*24+festivalBanners+verticalCount,'festival extends the original shared glyph and banner pool');
  for(const name of ['gameover','menu']) { chinaEvents.dispatchEvent(new Event(name)); eq(festivalDecoration.pool.mesh.count,0,'festival ownership clears on '+name); }
  chinaEvents.dispatchEvent(new Event('start')); festivalDecoration.update(7700,0.4);
  eq(festivalDecoration.pool.mesh.count,13*24+festivalBanners+verticalCount,'festival restart restores exact ownership without duplicates');
  const festivalAngles=[], festivalUv=festivalDecoration.pool.mesh.geometry.aUv.array, festivalMatrices=festivalDecoration.pool.mesh.instanceMatrix.array;
  for(let i=0;i<festivalDecoration.pool.mesh.count;i++) if(festivalUv[i*4+2]===1) festivalAngles.push(Math.atan2(festivalMatrices[i*16+6],festivalMatrices[i*16+5]));
  eq(new Set(festivalAngles).size,festivalBanners,'every festival banner has its own deterministic sway phase, including two in one segment');
  festivalDecoration.dispose();
  const patternSource = await readFile(new URL('../src/patterns.js', import.meta.url), 'utf8');
  ok(!/obstacles\s*\.\s*(add|spawn)|_addObstacle|new THREE\.Box3\(/.test(chinaSource + dragonSource + boardSource), 'K10: no dragon, banner or sign ever registers a collider');
  ok(!/dragon|chinatown|tassel|banner/i.test(patternSource), 'K10: the collider pattern table was not touched for Chinatown scenery');
  ok([decoration.pool.mesh, decoration.tassels.mesh].every((mesh) => sceneAdded.includes(mesh)), 'K10: Chinatown scenery hangs on the scene root, outside every segment group');
  ok(!/\bnew\b/.test(chinaSource.slice(chinaSource.indexOf('    update(d, time'))), 'K10: the Chinatown frame updates matrices only, no allocation');
  ok(!/\bnew\b/.test(boardSource.slice(boardSource.indexOf('    update(time'))), 'K10: the shared board pool frame update allocates nothing');
  const point = {};
  for (const side of [-1,1]) for (let t=0;t<32;t+=0.1) for (let i=0;i<12;i++) {
    dragonApi.dragonPose(i,t,side,point);
    ok(Math.abs(point.x)-Math.hypot(0.42,0.7/2) >= CONFIG.laneCount*CONFIG.laneWidth/2, 'oriented dragon ring stays outside every lane at wave extremes');
    ok(Math.abs(point.x)-Math.hypot(0.42,0.7/2) > dragonTrack.fenceOuter, 'entire oriented ring stays behind outer fence');
  }
  const textureList = [], dancer = dragonApi.createDragon(chinaGame, textureList);
  eq(textureList.length, 1, 'scale texture is built once at load');
  for (const seed of [12,13]) {
    const at = 1700 + seed%100;
    for (const [d,visible] of [[at-60.01,false],[at-60,true],[at,true],[at+15,true],[at+15.01,false],[4300,false]]) {
      dancer.update(d, 0.3, seed);
      eq(dancer.head.visible, visible, 'exact dance window and Chinatown mask');
      eq(dancer.ring.count, visible ? 12 : 0, 'twelve rings only in dance window');
      if (visible) {
        eq(dancer.pole.count, 6, 'one pole every two rings');
        ok(Math.abs(dancer.jawAngle-(25+10*Math.sin(2*Math.PI*0.6*0.3))*Math.PI/180)<1e-12, 'exact jaw motion');
      }
    }
  }
  dancer.clear(); ok(dancer.meshes.every((m)=>!m.visible && m.count===0), 'dragon clear hides every pool');
  ok(!/\bnew\b/.test(dragonSource.slice(dragonSource.indexOf('    update(d,'), dragonSource.indexOf('    clear()'))), 'dance update allocates no objects');
  console.log('Dragon head/jaw/fan/pole triangles:', dragonGeometry.head.triangles, dragonGeometry.jaw.triangles, dragonGeometry.fan.triangles, dragonGeometry.pole.triangles);
  // Task 9: run the actual life updater against fixed meshes and the real chunk sequence.
  const lifeSource = await readFile(new URL('../src/city-life.js', import.meta.url), 'utf8');
  class LifeColor {
    constructor(hex = 0xffffff) { this.setHex(hex); }
    setHex(hex) { this.hex = hex; this.r = (hex >> 16) / 255; this.g = ((hex >> 8) & 255) / 255; this.b = (hex & 255) / 255; return this; }
    lerp(c, k) { for (const key of ['r','g','b']) this[key] += (c[key] - this[key]) * k; return this; }
  }
  class LifeMesh extends BoardMesh {
    constructor(geometry, material, n = 1) { super(geometry, material, n); this.capacity = n; this.position = new BoardVector(); this.rotation = {}; this.children = []; this.count = 0; this.visible = false; }
    add(mesh) { this.children.push(mesh); }
    setColorAt(i, c) { if (!this.instanceColor) this.instanceColor = new BoardAttribute(new Float32Array(this.capacity * 3), 3); this.instanceColor.array.set([c.r,c.g,c.b], i*3); }
  }
  const birdParts = runInNewContext(pieceSource.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\n({ birdGeometry, blimp, blimpBanner, puffGeometry });', {
    ...pieceContext, THREE: { ...pieceContext.THREE, IcosahedronGeometry: class extends PieceGeometry { constructor(r, detail) { super(20); eq(r, 1, 'puff unit radius'); eq(detail, 0, 'puff detail zero'); } } },
  });
  eq(birdParts.birdGeometry(true).triangles, 60, 'wings-up bird is exactly five boxes');
  eq(birdParts.birdGeometry(false).triangles, 60, 'wings-down bird is exactly five boxes');
  eq(birdParts.blimp().plain.triangles, 520, 'approved blimp geometry, including partial sphere band');
  eq(birdParts.blimpBanner().getAttribute('uv').count, 16, 'blimp has four indexed quads, sixteen vertices');
  const lifeEvents = [], lifeGame = { halted: false, state: { mode: 'running', speed: 11, multiplier: 1 }, scene: { add() {}, remove() {} }, obstacles: { active: [] }, world: { distance: 0, segments: Array.from({ length: 13 }, (_, i) => ({ serial: i, group: { position: { z: 86 - 20*i } }, city: { group: { scale: { x: 1 } }, plan: { chunk: true }, variant: 0 } })) } };
  const lifeEventsBus = new EventTarget();
  const lifeGlobals = { CONFIG, cityHash, flockAt, loopMetre, loopOf, districtAt, dayPhaseAt, phaseAt, tunnelAt, weatherAt, celebrationKind, laneX, ...birdParts, events: lifeEventsBus,
    toonMaterial: () => ({ color: new LifeColor() }), emit: (name, detail) => lifeEvents.push({ name, position: { ...detail.position }, d: lifeGame.world.distance }),
    THREE: { ...THREE, BoxGeometry: pieceContext.THREE.BoxGeometry, Color: LifeColor, Mesh: LifeMesh, InstancedMesh: LifeMesh,
      MeshBasicMaterial: class { constructor(o) { Object.assign(this, o); this.color = new LifeColor(); } } } };
  const createLife = runInNewContext(lifeSource.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\ncreateCityLife;', lifeGlobals);
  const life = createLife(lifeGame, {}, 0);
  const birdShader = { vertexShader: '#include <color_vertex>' }; life.up.material.onBeforeCompile(birdShader);
  ok(birdShader.vertexShader.includes('if (all(greaterThan(color, vec3(0.999))))'), 'bird instance tint leaves the orange beak vertex colour intact');
  eq(CONFIG.city.life.steam, 39, 'manager: 39 puffs without changing cadence or life');
  eq(CONFIG.city.life.puff.interval, 0.28, 'steam cadence'); eq(CONFIG.city.life.puff.life, 3.4, 'steam lifetime');
  ok(life.meshes.every((m) => !m.visible), 'all life meshes hidden at load');
  for (let d = 0; d < 30000;) {
    const f = flockAt(d), id = districtAt(f), s = loopMetre(f);
    ok(f >= Math.max(300,d) && ['midtown','chinatown','dawn'].includes(id), 'flocks only in their districts after 300 m');
    for (const [,border] of CONFIG.city.districts) ok(Math.abs(s-border) >= 100, 'flock away from district borders');
    ok(CONFIG.city.loop-s >= 100, 'flock away from loop border');
    eq(f, flockAt(d), 'flockAt is deterministic');
    const next = flockAt(f+1); ok(next-f >= 160, 'consecutive flocks at least 160 m apart'); d = f+1;
  }
  let birdPeak = 0, puffPeak = 0, weatherPeak = 0, sparkPeak = 0, gullFrames = 0, perchedFrames = 0;
  for (let frame = 0; frame < 20*60*60; frame++) {
    const speed = speedAt(lifeGame.world.distance); lifeGame.state.speed = speed; lifeGame.world.distance += speed/60;
    const d = lifeGame.world.distance;
    for (let i = 0; i < 13; i++) {
      const seg = lifeGame.world.segments[i];
      seg.group.position.z = 86 - 20*seg.serial + d;
      while (seg.group.position.z - 10 > 96) { seg.serial += 13; seg.group.position.z -= 260; }
      const spec = chunkSpecs[seg.serial % 300]; seg.city.variant = spec.v; seg.city.group.scale.x = spec.flip ? -1 : 1;
      seg.city.plan.chunk = !['bridge','tunnel'].includes(districtAt(segCentre(seg.serial)));
    }
    if (d >= 10250 && !life.celebration.seen) lifeEventsBus.dispatchEvent(new Event('recordPass'));
    life.update(1/60);
    birdPeak = Math.max(birdPeak, life.up.count); puffPeak = Math.max(puffPeak, life.steam.count);
    weatherPeak = Math.max(weatherPeak,life.weather.count); sparkPeak = Math.max(sparkPeak,life.sparks.count);
    ok(life.up.count <= 12 && life.down.count <= 12 && life.steam.count <= 39, '20-minute actual life updater stays within both capacities');
    ok(life.weather.count <= 160 && life.sparks.count <= 120, '20-minute weather and spark requests fit their fixed pools');
    for (let i = 0; i < life.steam.count; i++) {
      const a = life.steam.instanceMatrix.array, x = a[i*16+12], radius = Math.abs(a[i*16]);
      ok(Math.abs(x) - radius >= 4.8-1e-6, 'every live puff stays outside scenic clearance');
    }
    if (life.up.count === 5) { gullFrames++; for (const bird of life.birds.slice(0,5)) ok(Math.abs(bird.x) >= 6, 'gulls never enter track'); }
    if (life.up.count === 9 && life.birds[0].y === 0.06) perchedFrames++;
    const burst = lifeEvents.at(-1);
    if (life.up.count === 9 && life.birds[0].y > 0.06 && burst && d >= burst.d - burst.position.z) {
      ok(life.birds.slice(0, 9).every((bird) => bird.y > 7), 'all pigeons clear seven metres before the runner reaches the flock');
    }
  }
  ok(birdPeak === 9 && puffPeak >= 25 && gullFrames > 0 && perchedFrames > 0, 'soak exercises perched pigeons, gulls and the expanded puff pool');
  ok(lifeEvents.length > 0 && lifeEvents.every((e)=>e.name==='flock'), 'pigeons emit only the silent flock event');
  console.log('Task 9 twenty-minute peaks:', json({ birds: birdPeak, puffs: puffPeak, bursts: lifeEvents.length }));
  ok(weatherPeak === 160 && sparkPeak > 0,'twenty-minute run exercises full weather and simultaneous celebration');
  console.log('Task 10 twenty-minute peaks:',json({weather:weatherPeak,sparks:sparkPeak,rainShare:rainyLoops/400,snowShare:snowyLoops/400}));
  life.reset(); eq(life.up.count + life.down.count + life.steam.count, 0, 'reset empties every task9 pool');
  eq(life.weather.count+life.sparks.count,0,'reset empties weather and sparks'); ok(life.shells.every((s)=>s.age<0) && !life.celebration.kind,'reset drops pending and live celebrations');
  ok(life.meshes.every((m)=>!m.visible) && life.puffs.every((p)=>p.age<0), 'reset hides blimp and clears every puff lifetime');
  lifeGame.world.distance = flockAt(0)-100; life.reset(); lifeGame.obstacles.active.push({ z: -100, length: 1 }); life.update(1/60);
  eq(life.up.count, 0, 'an obstacle within 15 m rejects a flock for good');
  lifeGame.obstacles.active.length = 0; life.update(1/60); eq(life.up.count,0,'rejected flock is never retried');
  life.reset(); lifeGame.obstacles.active.push({ z: -70, length: 40 }); life.update(1/60);
  eq(life.up.count, 0, 'long obstacle span rejects a flock even when its front is more than fifteen metres away');
  lifeGame.obstacles.active.length = 0;
  lifeGame.world.distance = 0; life.reset();
  for (const [n,tens,ones] of [[1,1,11],[5,5,11],[12,1,2],[99,9,9],[200,9,9]]) {
    lifeGame.state.multiplier=n; life.update(0); const uv=life.banner.geometry.getAttribute('uv');
    eq(uv.getX(8),tens/16,'blimp tens or single-digit cell'); eq(uv.getX(12),ones/16,'blimp ones or blank cell');
    uv.needsUpdate=false; life.update(0); eq(uv.needsUpdate,false,'unchanged multiplier never rewrites UVs');
  }
  for (const [d,visible] of [[0,true],[3500,false],[3685,true],[4300,true]]) { life.update(0,d); eq(life.airship.visible,visible,'blimp tunnel mask'); }
  const frozen = json(life.steam.instanceMatrix.array); lifeGame.state.mode='paused'; life.update(5); eq(json(life.steam.instanceMatrix.array),frozen,'pause freezes life');
  const startRecord = (d) => {
    lifeGame.state.mode='running'; lifeGame.state.eventKind=null; lifeGame.world.distance=d; life.reset();
    lifeEventsBus.dispatchEvent(new Event('recordPass'));
  };
  startRecord(4300); life.update(0);
  eq(life.sparks.count,40,'first shell owns exactly forty sparks'); eq(life.celebration.fired,1,'first shell immediate');
  const sparkMatrix=life.sparks.instanceMatrix.array;
  ok(Math.abs(sparkMatrix[12]+45)<1e-6 && Math.abs(sparkMatrix[13]-(48+22*cityHash(0.5)))<1e-5 && sparkMatrix[14]===-140,'first shell exact centre in front of sky');
  for (let i=0;i<40;i++) {
    const rgb=[...life.sparks.instanceColor.array.slice(i*3,i*3+3)];
    eq(json(rgb.map((c)=>Math.round(c*255))),json(i%5===4?[255,255,255]:[255,47,168]),'shell colour with every fifth spark white');
  }
  life.update(0.5);
  const shellTime=life.celebration.time, shellAge=life.shells.find((s)=>s.age>=0).age;
  const u=shellAge/1.3;
  ok(Math.abs(life.sparks.instanceMatrix.array[13]-(48+22*cityHash(0.5)+16*(1-(1-u)**3)-3*u*u))<1e-5,'Fibonacci pole follows the exact cubic expansion and gravity');
  lifeGame.state.eventKind='goblin'; life.update(0.05);
  eq(life.celebration.time,shellTime,'Goblin freezes shell schedule'); eq(life.shells.find((s)=>s.age>=0).age,shellAge,'Goblin freezes existing sparks'); eq(life.sparks.count,0,'Goblin hides fireworks while on screen');
  lifeGame.state.eventKind=null; life.update(1/60); ok(life.sparks.count>0,'fireworks resume after Goblin');
  lifeEventsBus.dispatchEvent(new Event('recordPass')); eq(life.celebration.fired,1,'repeated record event cannot restart celebration');
  let activeShellPeak=0;
  for (let frame=0;frame<8*60;frame++) { life.update(1/60); activeShellPeak=Math.max(activeShellPeak,life.shells.filter((s)=>s.age>=0).length); }
  eq(life.celebration.fired,11,'eleven shells launch within eight seconds'); ok(activeShellPeak<=3,'at most three shells alive');
  for (let frame=0;frame<2*60;frame++) life.update(1/60);
  eq(life.sparks.count,0,'last spark expires'); eq(life.celebration.kind,null,'completed firework scheduler stops');
  startRecord(3500); life.update(0.05); eq(life.celebration.kind,'wait','record inside tunnel queues celebration'); eq(life.sparks.count+life.weather.count,0,'waiting creates no pieces');
  life.update(0.05,3685); eq(life.celebration.fired,0,'half-open tunnel still waits');
  life.update(0.05,3700); eq(life.celebration.kind,'fireworks','tunnel exit starts night celebration');
  startRecord(3500); life.reset(); life.update(0.05,3700); eq(life.sparks.count,0,'reset drops queued tunnel celebration');
  startRecord(1700); life.update(0); eq(life.weather.count,140,'day record uses exactly 140 tape pieces from weather pool'); eq(life.weather.material.opacity,1,'tape opacity one');
  for(let i=0;i<140;i++) {
    const a=life.weather.instanceMatrix.array, offset=i*16, x=a[offset+12], y=a[offset+13], z=a[offset+14];
    ok(Math.abs(x)>=4.8 && Math.abs(x)<=10 && y>=2 && y<=16 && z>=-60 && z<=0,'tape spawn volume');
    ok(Math.abs(x)-(Math.abs(a[offset])+Math.abs(a[offset+4]))/2>=4.6,'entire rotating tape clears the lane box');
    ok(Math.abs(Math.hypot(a[offset],a[offset+1])-0.18)<1e-6 && Math.abs(Math.hypot(a[offset+4],a[offset+5])-0.5)<1e-6 && Math.abs(a[offset+10]-0.02)<1e-6,'exact tape dimensions and Z rotation');
  }
  const tapeOrigin={...life.pieces[0]}; life.update(0.5);
  ok(Math.abs(life.weather.instanceMatrix.array[12]-(tapeOrigin.x+0.6*Math.sin(2.3*0.5+tapeOrigin.phase)))<1e-5,'exact ticker sway');
  ok(Math.abs(life.weather.instanceMatrix.array[13]-(tapeOrigin.y-2.6*0.5))<1e-5,'exact ticker fall');
  for(let i=0;i<6*60;i++) life.update(1/60);
  eq(life.weather.count,0,'ticker ends after six seconds');
  for(const [d,opacity,size] of [[10300,0.55,[0.03,1.1,0.03]],[16300,0.9,[0.09,0.09,0.09]]]) {
    lifeGame.world.distance=d; life.reset(); life.update(0);
    eq(life.weather.count,160,'night weather fills its single pool'); eq(life.weather.material.opacity,opacity,'weather opacity');
    const a=life.weather.instanceMatrix.array;
    ok(Math.abs(Math.hypot(a[0],a[1])-size[0])<1e-6 && Math.abs(Math.hypot(a[4],a[5])-size[1])<1e-6 && Math.abs(a[10]-size[2])<1e-6,'rain or snow exact dimensions');
    if(d===10300) ok(Math.abs(Math.atan2(a[1],a[0])-0.2)<1e-6,'rain tilt 0.2 radians');
    const p={...life.pieces[0]}; life.update(1/60);
    ok(Math.abs(life.pieces[0].y-(p.y-(d===10300?24:2.2)/60))<1e-9,'exact weather fall speed');
    life.pieces[0].y=-1; life.update(0); eq(life.pieces[0].y,16,'weather below ground respawns at top');
    for(const piece of life.pieces) ok(piece.x>=-10 && piece.x<=10 && piece.z>=-45 && piece.z<=5,'hashed weather positions stay in volume');
    life.update(0,d+200); eq(life.weather.count,0,'weather outside envelope has zero instances');
  }
  eq(life.weather.instanceColor.array.length,160*3,'weather instance colours preallocated at load'); eq(life.sparks.instanceColor.array.length,120*3,'spark instance colours preallocated at load');
  for (const [d, expected] of [[10201,false],[16200,false],[16201,false],[16210,true],[16300,true]]) {
    lifeGame.world.distance=d; life.reset(); life.update(0);
    eq(life.snowVisible,expected,`11.4/4: actual snow kind/k/count gate at ${d}`);
    if (d===16201) { life.weather.count=1; life.weather.visible=true; eq(life.snowVisible,true,'11.4/4: 16201 positive k plus actual count is eligible'); }
    life.weather.count=0; eq(life.snowVisible,false,'11.4/4: quality/count0 cannot claim snow');
  }
  const reducedLife = runInNewContext(lifeSource.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\ncreateCityLife;', { ...lifeGlobals, matchMedia:()=>({matches:true}) })(lifeGame,{},0);
  lifeGame.state.mode='running'; lifeGame.world.distance=flockAt(0)-20; reducedLife.reset(); reducedLife.update(1/60);
  eq(reducedLife.up.count,0,'reduced motion suppresses pigeon burst');
  for(const d of [10300,16300]) { lifeGame.world.distance=d; reducedLife.reset(); lifeEventsBus.dispatchEvent(new Event('recordPass')); reducedLife.update(1/60); eq(reducedLife.weather.count+reducedLife.sparks.count,0,'reduced motion suppresses rain, snow and fireworks'); }
  eq(reducedLife.snowVisible,false,'11.4/4: reduced weather cannot claim the snow cover');
  lifeGame.world.distance=3500; reducedLife.reset(); lifeEventsBus.dispatchEvent(new Event('recordPass')); reducedLife.update(1/60,3700); eq(reducedLife.sparks.count,0,'reduced motion also suppresses queued tunnel fireworks');
  reducedLife.dispose(); life.dispose();
  lifeEventsBus.dispatchEvent(new Event('recordPass')); ok(!life.celebration.seen && !reducedLife.celebration.seen,'dispose removes both record listeners');
  const lifeTriangles = 2*CONFIG.city.life.birds*60 + CONFIG.city.life.steam*20 + birdParts.blimp().plain.triangles + 8;
  ok(lifeTriangles <= 3000, 'full task9 pools fit the existing 3000-triangle life reserve');
  console.log('Task 9 computed resources:', json({ calls: 5, triangles: lifeTriangles, textureBytes: 1024*128*4 }));
  ok(!/\bnew\b|\.map\(|\.filter\(|\.slice\(|\.subarray\(/.test(lifeSource.slice(lifeSource.indexOf('    update(dt,'),lifeSource.indexOf('    dispose()')) .replace("throw new Error('City steam capacity exceeded');",'')), 'life update uses preallocated state only');
  const buildingMax = Math.max(...chunks.map((c)=>c.buildings.length));
  const inked = dance.outlines.length;
  const dragonTriangles = 2*(dragonGeometry.head.triangles+dragonGeometry.jaw.triangles+dragonGeometry.fan.triangles+12*dragonGeometry.ring.triangles)+6*dragonGeometry.pole.triangles;
  const extensionCalls = 2 + dance.meshes.length + inked, extensionTriangles = dragonTriangles + 13*(25+buildingMax)*2 + 13*buildingMax*12 + 13*24;
  const extensionTextureBytes = (1024*896+256*256)*4;
  const stageTextureBytes = 39059448 + extensionTextureBytes + 1024*128*4 + facade15.bytes;
  const task10Triangles = (CONFIG.city.life.weather + CONFIG.city.life.sparks)*12;
  const triangleBound = 96964 + facade15.triangles + 5018 + 13*Math.max(...Object.values(pieces).map((p)=>(p.plain?.triangles||0)+(p.glow?.triangles||0)+(p.tunnel?.triangles||0))) + 3000 + 96*2 + extensionTriangles + lifeTriangles + task10Triangles;
  ok(extensionCalls <= 14 && extensionTextureBytes <= 4000000, `Chinatown calls/textures fit its share; triangles reported, cuts depend on whole stage: ${json({ extensionCalls, extensionTriangles })}`);
  ok(cityCallBound+extensionCalls+7 <= CONFIG.city.budget.calls && triangleBound <= CONFIG.city.budget.triangles && stageTextureBytes <= CONFIG.city.budget.textureBytes, 'conservative completed-stage resource accounting fits owner ceiling');
  console.log('Chinatown computed bounds:', json({ buildingMax, extensionCalls, extensionTriangles, extensionTextureBytes, stageCalls: cityCallBound+extensionCalls+7, stageTriangles: triangleBound, stageTextureBytes }));
  cityResourceBound = { calls: cityCallBound + extensionCalls + 7, triangles: triangleBound, textureBytes: stageTextureBytes };
  // Walk actual seeded facade ownership through 403 loops, with full life/weather/spark capacities reserved.
  const pieceTriangles=(p)=>(p?.plain?.triangles||0)+(p?.glow?.triangles||0)+(p?.tunnel?.triangles||0);
  let worstPoint={gun:0,calls:0,triangles:0}, worstCalls={gun:0,calls:0};
  for(let serial=12;serial<403*300+13;serial++) {
    let calls=76, triangles=96964+facade15.triangles+5018+96*2+lifeTriangles+task10Triangles, glyphs=0, ct=false, bridge=false;
    const kinds=new Set();
    for(let n=serial-12;n<=serial;n++) {
      const d=segCentre(n), [id,k]=districtInfo(d), plan=dressFor(id,k,loopOf(d));
      let name=plan.dress;
      if(id==='chinatown' && k===51) name=name==='ctFest'?'ctFestEnd':'ctEnd';
      else if(name==='ctFest' && k%2) name='ctFestOdd';
      const piece=pieces[name], portal=pieces[plan.portal?.[0]], chunk=chunks[chunkSpecs[n%300].v];
      if(!plan.chunk) calls-=2;
      calls+=(piece?.plain?1:0)+(piece?.glow?1:0)+(piece?.tunnel?1:0)+(portal?.plain?1:0)+(portal?.glow?1:0);
      triangles+=pieceTriangles(piece)+pieceTriangles(portal);
      for(const kind of ['tabela','ads','bugle']) if(piece?.anchors?.[kind]?.length || portal?.anchors?.[kind]?.length || (kind==='bugle' && plan.facade==='midtown' && chunk.anchors.length)) kinds.add(kind);
      if(id==='chinatown') {
        ct=true; glyphs+=24+piece.anchors.banner.length;
        for(let j=0;j<chunk.buildings.length;j++) {
          const hash=china.chinatownHash(n,j+4);
          if(hash%10<4) { glyphs++; triangles+=12; }
        }
      }
      if(id==='bridge') bridge=true;
    }
    if(ct) { calls+=extensionCalls; triangles+=dragonTriangles+glyphs*2; }
    calls+=kinds.size+7+(bridge?2:0); // water and the single clamp pool
    if(bridge) triangles+=CONFIG.world.segmentCount*16*12;
    const gun=(serial-12)*20;
    if(triangles>worstPoint.triangles) worstPoint={gun,calls,triangles};
    if(calls>worstCalls.calls) worstCalls={gun,calls};
    ok(calls<=CONFIG.city.budget.calls && triangles<=CONFIG.city.budget.triangles,`403-loop window bound ${json({gun,calls,triangles,glyphs})}`);
  }
  ok(worstCalls.calls <= CONFIG.city.budget.calls && worstPoint.triangles <= CONFIG.city.budget.triangles && stageTextureBytes <= CONFIG.city.budget.textureBytes,
    `scene budget at computed worst ?gun=${worstPoint.gun}: ${json({ ...worstPoint, textureBytes: stageTextureBytes, callPeak: worstCalls })}`);
  console.log('403-loop computed worst point:',json({...worstPoint,textureBytes:stageTextureBytes,callPeak:worstCalls}));
  ok(pieceSource.includes(prototype.slice(prototype.indexOf('const SEC ='), prototype.indexOf('function station(n)'))), 'approved tunnel section, light rhythm and shell copied unchanged');
  ok(pieceSource.includes(prototype.slice(prototype.indexOf('function mouth()'), prototype.indexOf('// ------------------------------------------------------------------ NEON MEYDAN'))), 'approved metro mouth copied unchanged');
  eq(pieces.mouth.anchors.tabela.length, ANCHOR_COUNTS.mouth, 'metro mouth builder anchor contract');
  for (let f = 0; f < recipe.SEC.length - 1; f++) {
    const [x0, y0] = recipe.SEC[f], [x1, y1] = recipe.SEC[f + 1];
    ok((y1 - y0) * -(x0 + x1) - (x1 - x0) * -(y0 + y1) > 0, 'every shell face points inward');
  }
  eq(pieces.shell.tunnel.triangles, 112, 'closed tunnel shell has seven inward faces');
  for (const name of ['station0', 'station1', 'station2']) {
    const g = pieces[name].tunnel;
    eq(g.triangles, 96, `${name}: open shell plus eight back-wall quads`);
    eq(json(Object.keys(g.attributes).sort()), json(['color', 'position', 'uv']), `${name}: compatible shell/wall attributes`);
    ok([...g.attributes.color.array.slice(-48 * 3)].every((n) => n === 1), `${name}: tile vertices stay white`);
    ok(!pieces[name].tunnelFlat && !pieces[name].anchors, `${name}: no extra wall board mesh`);
  }
  const planSource = citySource.slice(citySource.indexOf('  const planAt ='), citySource.indexOf('  const variants =', citySource.indexOf('  const planAt =')));
  const planned = runInNewContext(planSource + '\n({ plans, festivalPlans, beforeStart });', {
    pieces, CONFIG, SEG_L: 20, districtInfo, dressFor, loopOf, loopMetre, segCentre,
  });
  eq(planned.plans.length, 300, 'all district recipes cached before the run');
  eq(planned.festivalPlans.length,300,'all festival recipes cached before the run');
  for(const [plans,festival] of [[planned.plans,false],[planned.festivalPlans,true]]) {
    const rows=[], banners=[];
    for(let i=0;i<plans.length;i++) if(plans[i].facade==='chinatown') {
      const [,k]=districtInfo(i*20+14), centre=i*20+14, piece=plans[i].dress;
      for(const z of festival?[4,0,-6]:k%2?[4,-6]:[6,-4]) rows.push(centre-z);
      for(const a of piece.anchors.banner) banners.push(centre-a.z);
      eq(piece.anchors.glyph.length,24,'festival keeps the original signs, no duplicate family');
      eq(piece.anchors.tabela.length,2,'festival keeps original shop boards');
      ok(11+lanternLift()-CONFIG.city.chinatown.bannerHeight>=CONFIG.swing.height+CONFIG.swing.arcRise+CONFIG.playerHeight+1,'K6 normal and festival banners keep shared lantern clearance');
    }
    const expected=[]; for(let i=1;i+1<rows.length;i+=2) expected.push((rows[i]+rows[i+1])/2);
    eq(json(banners),json(expected),'K6 every banner is midway after every second actual lantern string, including segment boundaries');
    eq(rows.length,festival?156:104,'exactly three festival or two normal strings per segment');
  }
  const exit = planned.plans.find((p) => p.portal?.[0] === 'mouth' && p.portal[2] === Math.PI);
  ok(Math.abs(exit.anchors.tabela[0].z + 12.17) < 1e-9 && exit.anchors.tabela[0].ry === Math.PI, 'exit wall board follows its reused portal rotation');
  eq(planned.plans[167].dress, pieces.shell, 'tunnel shell assigned without a city chunk');
  const makeSegment = (serial) => ({ serial, group: { position: { z: -40 }, add(o) { o.parent = this; } },
    city: { group: { scale: {} }, facade: {}, plain: {}, dressPlain: {}, dressGlow: {}, shellMesh: {}, portal: null } });
  const mouth = { position: {}, rotation: {} }, facades = { midtown: {}, chinatown: {}, neon: {} };
  const boardPools = { tabela: createBoards({}, CONFIG.city.boards.tabela), ads: createBoards({}, CONFIG.city.boards.ads), bugle: pools.bugle };
  const assignContext = {
    variants: chunks, specFor: (serial) => ({ v: chunkSpecs[serial % 300].v, flip: true }),
    plans: planned.plans, festivalPlans: planned.festivalPlans, loopFlavor, loopOf, beforeStart: planned.beforeStart, SEG_L: 20, cityShift: 0,
    bridgeClamps: createBoards({}, 208), clampRect: [0,0,1,1],
    segCentre, loopMetre, facades, boards: boardPools, portals: { mouth }, updateNewsContext: news.updateNewsContext, takeBugle: news.takeBugle,
  };
  const assign = runInNewContext(citySource.slice(citySource.indexOf('  const assign ='), citySource.indexOf('  for (const seg of world.segments) assign(seg);')) + '\nassign;', assignContext);
  const festivalSeg=makeSegment(90);
  for(const [shift,festival] of [[6000,true],[12000,false],[18000,true]]) {
    assignContext.cityShift=shift; assign(festivalSeg);
    const index=Math.floor(loopMetre(segCentre(90)+shift)/20);
    eq(festivalSeg.city.plan,(festival?planned.festivalPlans:planned.plans)[index],'real recycle selects cached plans for each loop');
    for(const pool of Object.values(boardPools)) pool.release(festivalSeg);
  }
  assignContext.cityShift=0;
  const entrySeg = makeSegment(172), exitSeg = makeSegment(189);
  assign(entrySeg); assign(exitSeg); assign(Object.assign(entrySeg, { serial: 185 }));
  ok(exitSeg.city.shellMesh.visible && !exitSeg.city.group.visible, 'tunnel shell replaces the city chunk');
  eq(mouth.parent, exitSeg.group, 'one portal moves from entry to exit');
  ok(mouth.visible && mouth.rotation.y === Math.PI, 'recycling the old owner cannot hide the reused exit wall');
  eq(boardPools.tabela.mesh.count, 1, 'recycling removes only the old portal board');
  assign(Object.assign(entrySeg, { serial: 140 }));
  ok(!entrySeg.city.group.visible && entrySeg.city.dressPlain.visible && !entrySeg.city.shellMesh.visible, 'bridge replaces city with cables and clears the old shell');
  assign(Object.assign(entrySeg, { serial: 90 }));
  ok(entrySeg.city.group.visible && entrySeg.city.facade.material === facades.chinatown && entrySeg.city.dressGlow.visible, 'Chinatown uses its atlas and dress');
  eq(entrySeg.city.group.scale.x, -1, 'only the chunk group mirrors');
  const initialSegments = Array.from({ length: 13 }, (_, serial) => makeSegment(serial));
  for (const [start, district] of [[0, 'midtown'], [1500, 'chinatown'], [3700, 'neon'], [5200, 'midtown']]) {
    const atZero = makeSegment(5), at400 = makeSegment(5);
    assignContext.cityShift = start; assign(atZero);
    assignContext.cityShift = start + 400; assign(at400);
    eq(atZero.city.facade.material, at400.city.facade.material, `B1: segments built at metres 0 and 400 in ${district} share the facade texture set`);
    eq(atZero.city.facade.material, facades[district], 'B1: initial facade is the painted district material');
    for (const pool of Object.values(boardPools)) { pool.release(atZero); pool.release(at400); }
  }
  assignContext.cityShift = 0;
  const laterMidtown = makeSegment(35); assign(laterMidtown);
  for (const seg of initialSegments) {
    assign(seg);
    eq(seg.city.facade.material, laterMidtown.city.facade.material, 'start and recycled Midtown share the painted atlas and shader');
    eq(seg.city.dressPlain.visible, laterMidtown.city.dressPlain.visible, 'start and recycled Midtown share the facade dress');
    eq(seg.city.dressGlow.visible, laterMidtown.city.dressGlow.visible, 'start and recycled Midtown share the glow dress');
  }
  ok(boardPools.bugle.mesh.count > 0, 'real assign places existing Midtown roof anchors in the Bugle pool');
  let resetCount = 0;
  const onGameOver = runInNewContext(citySource.slice(citySource.indexOf('  const onGameOver ='), citySource.indexOf('  const system =', citySource.indexOf('  const onGameOver ='))) + '\nonGameOver;', {
    world: { segments: [entrySeg, exitSeg, laterMidtown, ...initialSegments] }, boards: boardPools, bridgeClamps: assignContext.bridgeClamps, facades, portals: { mouth }, reset: () => resetCount++, life: { reset() {} },
  });
  onGameOver();
  eq(boardPools.tabela.mesh.count, 0, 'game over empties district board pools');
  eq(boardPools.bugle.mesh.count, 0, 'game over empties Midtown roof Bugle ownership too');
  ok(!mouth.visible && !exitSeg.city.shellMesh.visible && exitSeg.city.group.visible, 'game over clears portal and tunnel state');
  eq(resetCount, 1, 'game over resets day and district announcer once');
  eq(assignContext.bridgeClamps.mesh.count, 0, 'B2: game over empties the clamp pool');
  ok(citySource.includes("events.addEventListener('menu', onGameOver)") && citySource.includes("events.removeEventListener('menu', onGameOver)"), 'B2: menu shares cleanup and dispose removes the listener');
  assign(exitSeg);
  ok(mouth.visible && exitSeg.city.shellMesh.visible, 'restart can dress the same segment again');
  const primitiveCounts = Object.fromEntries(Object.entries(pieces).map(([name, p]) => [name,
    (p.plain?.triangles || 0) + (p.glow?.triangles || 0) + (p.tunnel?.triangles || 0)]));
  console.log('City primitive triangle accounting:', json({ bridgeMax: Math.max(...Object.entries(primitiveCounts).filter(([n]) => n.startsWith('cable')).map(([, n]) => n)),
    tower: primitiveCounts.tower, vapur: primitiveCounts.vapur, chinatown: primitiveCounts.ct0, festival: primitiveCounts.ctFest,
    gate: primitiveCounts.gate, shell: primitiveCounts.shell, stationMax: primitiveCounts.station1, mouth: primitiveCounts.mouth,
    neonMax: Math.max(primitiveCounts.neon0, primitiveCounts.neon1, primitiveCounts.neon2), gantry: primitiveCounts.gantry }));
  pieceContext.ANCHOR_COUNTS = { ...ANCHOR_COUNTS, midtownSign: 2 };
  checks++; assert.throws(buildPieces, /City anchor count: midtownSign.tabela/, 'builder count mismatch fails at load');
}
const artSource = await readFile(new URL('../src/obstacle-art.js', import.meta.url), 'utf8');
ok(/mergeGeometries\(this\.hulls\)/.test(artSource) && /this\.hulls/.test(artSource) && /OUTLINE_T/.test(artSource), 'D4: original obstacle outline construction is retained');
ok(artSource.includes('const OUTLINE_COLOR = 0x15171c;') && !/0xffb020|amber|orange.*outline|yellow.*outline/i.test(artSource), 'D4: original ink outline exists without yellow/amber/orange additions');
class RecipeShape {
  constructor() { this.boxes = []; }
  box(...args) { this.boxes.push(args); return this; }
  build() { return this.boxes; }
}
class RecipeMatrix {
  makeScale(x, y, z) { this.scale = [x, y, z]; this.angle = 0; return this.setPosition(0, 0, 0); }
  makeTranslation(x, y, z) { this.scale = [1, 1, 1]; this.angle = 0; return this.setPosition(x, y, z); }
  makeRotationZ(angle) { this.makeTranslation(0, 0, 0); this.angle = angle; return this; }
  setPosition(x, y, z) { this.position = [x, y, z]; return this; }
}
class RecipeKind {
  constructor(scene, shape, material, outline, capacity) { this.shape = shape; this.material = material; this.outlineMaterial = outline; this.capacity = capacity; this.instances = []; }
  begin() { this.instances.length = 0; }
  add(m) { this.instances.push({ position: [...m.position], scale: [...m.scale], angle: m.angle }); }
  end() {}
}
const emptyShape = () => [];
const recipeArt = runInNewContext(
  artSource.slice(artSource.indexOf('const INK ='), artSource.indexOf('// Coin:')) +
  artSource.slice(artSource.indexOf('export function createObstacleArt')).replace('export ', '') + '\ncreateObstacleArt({});',
  {
    CONFIG, laneX, girderOffset, ShapeBuilder: RecipeShape, InstancedKind: RecipeKind,
    THREE: { Matrix4: RecipeMatrix, MeshBasicMaterial: class {} },
    toonMaterial: () => ({}), OUTLINE_COLOR: 0x15171c, CAR_CAPACITY, carModelFor,
    lightTransitLenses: m => m, buildTransitShape: emptyShape, buildCarArt: emptyShape, buildCoin: emptyShape,
  },
);
const recipeExpected = {
  gapHole: [14, 0, 3], gapEnds: [57, 0, 3], gapPatch: [11, 0, 3],
  gateFrame: [18, 0, 3], gateShutter: [42, 0, 3], girderBeam: [44, 0, 3],
  girderJib: [6, 0, 3], girderPad: [10, 0, 6], girderGo: [6, 0, 3],
};
for (const [name, kind] of Object.entries(recipeArt.kinds)) {
  if (name !== 'coin') eq(kind.material, recipeArt.obstacleMaterial, `R7: ${name} uses the existing shared body material`);
  if (!['coin','taxi','coupe','pickupTruck'].includes(name)) eq(kind.outlineMaterial, recipeArt.rims[0].m, `D4: ${name} keeps the shared outline pass`);
}
ok(recipeArt.obstacleMaterial !== recipeArt.coinMaterial, 'R7: obstacle emission never changes the coin material');
for (const [name, [boxes, hulls, capacity]] of Object.entries(recipeExpected)) {
  const kind = recipeArt.kinds[name];
  eq(kind.shape.length, boxes, `${name}: all recipe primitives`);
  eq(kind.capacity, capacity, `${name}: fixed instance budget`);
}
for (const name of ['gapEnds', 'girderGo']) {
  for (const b of recipeArt.kinds[name].shape.filter((box) => box[7]?.ry)) {
    const lane = Math.round(b[3] / CONFIG.laneWidth);
    const towardCenter = -Math.sign(b[3] - lane * CONFIG.laneWidth) * b[0] / 2;
    ok(-Math.sin(b[7].ry) * towardCenter < 0, `${name}: chevron apex points forward (-Z)`);
  }
}
for (const len of [4, 4.5, 5, 5.5, 6]) {
  recipeArt.begin(); recipeArt.addPatch(-80, len);
  eq(recipeArt.kinds.gapHole.instances[0].scale[2], len, 'hole scales with length');
  eq(recipeArt.kinds.gapPatch.instances[0].scale[2], len, 'patch scales with length');
  eq(recipeArt.kinds.gapEnds.instances[0].scale[2], 1, 'signs and rails never stretch');
}
for (const [tau, raised] of [[3, 1.9], [2.4, 1.9], [2, 0.95], [1.6, 0], [-1, 0]]) {
  recipeArt.begin(); recipeArt.addRow('gate', -80, 0.35, undefined, tau);
  ok(Math.abs(recipeArt.kinds.gateShutter.instances[0].position[1] - raised) < 1e-9, 'gate drops by CONFIG smoothstep');
}
for (const open of [0, 2]) for (const tau of [-0.2, 1.2, 2.2]) {
  recipeArt.begin(); recipeArt.addRow('girder', -80, 0.5, open, tau);
  eq(recipeArt.kinds.girderPad.instances.length, 2, 'two fixed warning pads');
  eq(recipeArt.kinds.girderGo.instances[0].position[0], laneX(open), 'green arrows stay in the open lane');
  eq(recipeArt.kinds.girderBeam.instances[0].angle, girderOffset(tau, open) / (CONFIG.obstacles.girder.pivotY - 1.2), 'beam swings around its high pivot');
}

// M4-M6 builders run unchanged against recording geometry/canvas objects; this is not GPU QA.
{
  let constructions = 0;
  class ArtVector {
    constructor(x = 0, y = 0, z = 0) { constructions++; this.set(x, y, z); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { return this.set(s, s, s); }
    lerpVectors(a, b, u) { return this.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u); }
  }
  class ArtGeometry {
    constructor(...args) {
      constructions++; this.args = args; this.ops = []; this.triangles = 2;
      this.attributes = { uv: { count: 18, values: [], setXY(i, u, v) { this.values[i] = [u, v]; } } };
    }
    rotateX(...v) { this.ops.push(['rx', ...v]); return this; }
    rotateZ(...v) { this.ops.push(['rz', ...v]); return this; }
    translate(...v) { this.ops.push(['translate', ...v]); return this; }
    scale(...v) { this.ops.push(['scale', ...v]); return this; }
  }
  class ArtMesh {
    constructor(geometry, material, capacity = 0) {
      constructions++; this.geometry = geometry; this.material = material; this.capacity = capacity;
      this.children = []; this.userData = {}; this.position = new ArtVector(); this.scale = new ArtVector(1, 1, 1); this.matrices = [];
      this.instanceMatrix = { setUsage(u) { this.usage = u; } };
    }
    add(...children) { this.children.push(...children); }
    setMatrixAt(i, m) { this.matrices[i] = { position: [...m.position], scale: [...m.scale], rotation: m.rotation && [...m.rotation] }; }
  }
  class ArtMatrix extends RecipeMatrix {
    compose(p, q, s) { this.position = [p.x, p.y, p.z]; this.scale = [s.x, s.y, s.z]; this.rotation = [q.x, q.y, q.z]; return this; }
  }
  class ArtMaterial {
    constructor(options) { constructions++; Object.assign(this, options); this.color = { value: options.color, set(v) { this.value = v; } }; }
  }
  const textures = [], tubes = [];
  const api = runInNewContext((await readFile(new URL('../src/event-art.js', import.meta.url), 'utf8'))
    .replace(/^import .*$/gm, '').replaceAll('export ', '') + '\n({ createLaneWarnings, createTendrils, createBombs, createBombMarkers, createBombColumns });', {
      laneX, THREE: {
        Vector3: ArtVector, Matrix4: ArtMatrix, Mesh: ArtMesh, InstancedMesh: ArtMesh,
        Group: class extends ArtMesh { constructor() { super(); } }, MeshBasicMaterial: ArtMaterial,
        PlaneGeometry: class extends ArtGeometry { constructor(w, h, a = 1, b = 1) { super(w, h, a, b); this.triangles = 2 * a * b; } },
        SphereGeometry: class extends ArtGeometry { constructor(r, w, h) { super(r, w, h); this.triangles = 2 * w * (h - 1); } },
        ConeGeometry: class extends ArtGeometry { constructor(r, h, n) { super(r, h, n); this.triangles = 2 * n; } },
        CylinderGeometry: class extends ArtGeometry { constructor(...args) { super(...args); this.triangles = 2 * args[3]; } },
        Euler: class extends ArtVector {}, Quaternion: class extends ArtVector { setFromEuler(e) { return this.set(e.x, e.y, e.z); } },
        CatmullRomCurve3: class {
          constructor(ctrl, closed, type) { this.ctrl = ctrl; eq(closed, false, 'open tendril curve'); eq(type, 'centripetal', 'centripetal tendril'); }
          getPoint(f, out) { return out.lerpVectors(this.ctrl[0], this.ctrl[4], f); }
        }, RepeatWrapping: 'repeat', DynamicDrawUsage: 'dynamic', AdditiveBlending: 'add', DoubleSide: 'double',
      },
      TubeShape: class {
        constructor(n, radial) { eq(n, 16, '16 tendril samples'); eq(radial, 8, '8 radial segments'); this.geometry = { triangles: (n - 1) * radial * 2 + radial }; tubes.push(this); }
        set(points, radii, tip) { this.points = points; this.radii = radii; eq(tip, 0.9, 'exact rounded tendril tip'); }
      },
      toonMaterial: (color, opts) => new ArtMaterial({ color, ...opts }),
      addOutline(mesh, thickness, color) { const outline = new ArtMesh(mesh.geometry, { thickness, color }); outline.userData.isOutline = true; mesh.add(outline); },
      mergeGeos: (parts) => ({ parts, triangles: parts.reduce((n, p) => n + p.triangles, 0) }),
      canvasTexture(w, h, draw) {
        const commands = [], g = new Proxy({}, { get(o, name) { return o[name] ?? ((...args) => commands.push([name, ...args, o.fillStyle, o.strokeStyle])); } });
        draw(g); const texture = { w, h, commands, offset: { y: 0 }, repeat: { set(x, y) { this.x = x; this.y = y; } } };
        textures.push(texture); return texture;
      },
    });
  const warnings = api.createLaneWarnings(), tendrils = api.createTendrils(4);
  const bombs = api.createBombs(8), markers = api.createBombMarkers(8), columns = api.createBombColumns(8);
  eq(json(textures.map(({ w, h }) => [w, h])), json([[128, 512], [256, 128], [256, 256]]), 'M4/M6 exact atlas dimensions');
  eq(warnings.root.children.length, 6, 'exact six warning meshes'); eq(new Set(warnings.root.children.map((m) => m.material)).size, 6, 'six independent warning materials');
  eq(tendrils.length, 4, 'four tendrils'); eq(new Set(tendrils.map((t) => t.mesh.material)).size, 1, 'one shared tendril material');
  eq(tendrils[0].mesh.material.gloss.threshold, 0.972, 'exact Venom gloss');
  ok(tendrils.every((t) => !t.mesh.visible), 'load-time tube priming returns hidden');
  ok(bombs.geometry.parts[1].attributes.uv.values.every(([u, v]) => u === 0.98 && v === 0.02), 'every stem UV uses green texel');
  eq(bombs.geometry.triangles, 304, 'full body plus stem triangle count');
  ok(textures[1].commands.some((c) => c[0] === 'fillRect' && c[1] === 244 && c[2] === 120 && c[5] === '#3da12e'), 'green atlas corner painted');
  ok(textures[2].commands.some((c) => c[0] === 'setLineDash' && json(c[1]) === '[28,22]'), 'exact dashed target ring');
  eq(columns.mesh.material.opacity, 0.35, 'exact column opacity'); eq(columns.mesh.material.blending, 'add', 'additive column');
  for (const pool of [bombs, markers, columns]) { eq(pool.mesh.capacity, 8, 'fixed eight-instance art pool'); eq(pool.mesh.count, 0, 'pool starts empty'); eq(pool.mesh.frustumCulled, false, 'curved instances never CPU culled'); }
  const before = constructions;
  warnings.show(0, 0.5, 2); warnings.show(2, 1, 2);
  eq(warnings.root.children.filter((m) => m.visible).length, 4, 'two red lanes cost four calls');
  eq(warnings.root.children[1].scale.z, 0.5, 'fill grows along z'); eq(warnings.root.children[5].scale.z, 1, 'fill ends at player');
  warnings.flash(2); warnings.update(0.059); ok(warnings.root.children[4].visible, 'flash lasts 0.06 s');
  warnings.update(0.002); eq(warnings.root.children[4].visible, false, 'flash expires');
  ok(Math.abs(textures[0].offset.y - 0.061 * 1.5) < 1e-9, 'warning texture flows by dt');
  tendrils[0].pose('rear', 'slam', 2, 1, 3, 0, 1.5, 5, 1);
  eq(tubes[0].points[15].x, laneX(2), 'slam tip stays on red lane'); ok(Math.abs(tubes[0].points[15].y - 0.2) < 1e-12, 'slam tip deck height'); eq(tubes[0].points[15].z, -9, 'full nine metre slam');
  ok(Math.abs(tubes[0].radii[0] - 0.26 * 1.2) < 1e-7 && Math.abs(tubes[0].radii[15] - 0.09 * 1.2) < 1e-7, 'slam radius taper and thickening');
  bombs.set(0, 2.2, 0.3, -20, 0, 1); bombs.count(1); eq(bombs.mesh.children[0].count, 1, 'outline count follows bomb count');
  eq(json(bombs.mesh.matrices[0].rotation), '[0,0,0]', 'deck bomb face keeps authored orientation');
  markers.set(0, 2.2, -20, 2); columns.set(0, 2.2, -20, 2);
  eq(json(markers.mesh.matrices[0].position), '[2.2,0.085,-20]', 'ring sits on the lane');
  eq(columns.mesh.matrices[0].scale[1], 1, 'column breathes only horizontally');
  bombs.count(0); eq(bombs.mesh.children[0].count, 0, 'outline also releases all instances');
  eq(constructions, before, 'art updates construct no vector, geometry, material or mesh');
  const venomTriangles = 4 * tubes[0].geometry.triangles * 2 + 2 * (20 + 18);
  const goblinTriangles = 8 * (bombs.geometry.triangles * 2 + 2 + 20);
  const textureBytes = Math.ceil(textures.reduce((n, t) => n + t.w * t.h * 4 * 4 / 3, 0));
  const bound = { calls: cityResourceBound.calls + 12, triangles: cityResourceBound.triangles + Math.max(venomTriangles, goblinTriangles), textureBytes: cityResourceBound.textureBytes + textureBytes };
  ok(bound.calls <= CONFIG.city.budget.calls && bound.triangles <= CONFIG.city.budget.triangles && bound.textureBytes <= CONFIG.city.budget.textureBytes, 'conservative events + city fit owner budget');
  ok(textureBytes < 1500000, 'all new event maps including mipmaps below 1.5 MB');
  console.log('11.5 tasks 8-10 computed bound:', json({ ...bound, eventCalls: { venom: 12, goblin: 4 }, venomTriangles, goblinTriangles, newTextureBytes: textureBytes }));
  eventArtResourceBound = { venomTriangles, goblinTriangles, textureBytes };
}

// M7 recipe and animation checks; geometry counts are computed, not GPU measurements.
let goblinResourceBound;
{
  let built = 0;
  class Vec {
    constructor(x = 0, y = 0, z = 0) { built++; this.set(x, y, z); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    fromBufferAttribute() { return this.set(0, 1, 0); }
  }
  class Geo {
    constructor(triangles = 0) { built++; this.triangles = triangles; this.attributes = { position: { count: 1, setXYZ() {} } }; }
    setAttribute(k, a) { this.attributes[k] = a; return this; }
    rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; }
    translate() { return this; } scale() { return this; } toNonIndexed() { return this; }
  }
  class Node {
    constructor(geometry, material) { built++; this.geometry = geometry; this.material = material; this.children = []; this.position = new Vec(); this.rotation = new Vec(); this.scale = new Vec(1, 1, 1); this.visible = true; }
    add(c) { this.children.push(c); }
  }
  const tubes = [], textures = [], outlines = [], wings = [];
  const toonSource = await readFile(new URL('../src/models/toon.js', import.meta.url), 'utf8');
  const PoseBlend = runInNewContext(toonSource.slice(toonSource.indexOf('export class PoseBlend')).replace('export ', '') + '\nPoseBlend;');
  const factory = runInNewContext((await readFile(new URL('../src/models/goblin.js', import.meta.url), 'utf8')).replace(/^import .*$/gm, '').replace('export ', '') + '\ncreateGoblin;', {
    THREE: {
      Vector3: Vec, Group: Node, Object3D: Node, Mesh: Node,
      Color: class { constructor(hex) { this.r = (hex >> 16) / 255; this.g = ((hex >> 8) & 255) / 255; this.b = (hex & 255) / 255; } },
      BufferAttribute: class { constructor(array, size) { this.array = array; this.itemSize = size; } },
      SphereGeometry: class extends Geo { constructor(r, w, h, a, b, c, d) { super(w * (2 * h - (d ? 1 : 2))); } },
      CapsuleGeometry: class extends Geo { constructor(r, len, cap, radial) { super(2 * radial * (4 * cap + 1)); } },
      ConeGeometry: class extends Geo { constructor(r, h, n) { super(2 * n); } },
      CylinderGeometry: class extends Geo { constructor(a, b, h, n) { super(4 * n); } },
      Shape: class { constructor() { this.points = []; wings.push(this); } moveTo(x, y) { this.points.push([x, y]); } lineTo(x, y) { this.points.push([x, y]); } closePath() {} },
      ExtrudeGeometry: class extends Geo { constructor(s, o) { super(4 * s.points.length - 4); eq(o.depth, 0.05, 'M7 wing thickness'); eq(o.bevelEnabled, false, 'unbevelled wings'); } },
      MeshBasicMaterial: class { constructor(o) { built++; Object.assign(this, o); } },
    },
    mergeGeometries: (parts) => { const g = new Geo(parts.reduce((n, p) => n + p.triangles, 0)); g.parts = parts; return g; },
    toonMaterial: (color, o) => { built++; return { color, ...o }; },
    addOutline(m, thickness, color) { outlines.push({ thickness, color }); const n = new Node(m.geometry, { outline: true }); m.add(n); },
    smoothNormals: (g) => g, roundCube: (p) => p, boxify: (g) => g,
    smoothLathe: (p, o) => new Geo(2 * o.segments * o.samples),
    facePatch(r, a, b, c, d, offset, o) { eq(r, 1, 'M7 unit face patch'); eq(offset, 0.006, 'M7 face offset'); return new Geo(2 * o.segX * o.segY); },
    TubeShape: class { constructor(n, radial) { eq(n, 8, 'eight hood-tail samples'); eq(radial, 6, 'six tail sides'); this.geometry = new Geo(2 * (n - 1) * radial + radial); tubes.push(this); } set(p, r, tip) { this.points = p; this.radii = r; eq(tip, 0.9, 'M7 tail tip'); } },
    PoseBlend,
    canvasTexture(w, h, draw) {
      const commands = [], g = new Proxy({}, { get(o, k) { return o[k] ?? ((...a) => commands.push([k, ...a])); } }); draw(g);
      const tex = { w, h, commands }; textures.push(tex); return tex;
    },
  });
  const bomb = { geometry: new Geo(304), material: {} }, model = factory(bomb);
  const rig = model.root.children[0], pelvis = rig.children[2], spine = pelvis.children[2];
  const armR = spine.children[2], head = spine.children[3], heldBomb = model.hand.children[0];
  eq(model.root.visible, false, 'Goblin built hidden'); eq(model.textures[0], textures[0], 'face texture exposed to warm-up');
  eq(json([textures[0].w, textures[0].h]), '[512,384]', 'M7 exact face atlas');
  eq(textures[0].commands.filter((c) => c[0] === 'clip').length, 1, 'grin clips nine tooth separators');
  eq(wings.length, 2, 'two complete bat wings'); eq(wings[0].points.length, 8, 'eight wing vertices');
  eq(outlines.length, 9, 'eight outlined body meshes plus held bomb');
  eq(heldBomb.geometry, bomb.geometry, 'held bomb reuses pooled bomb geometry'); eq(heldBomb.material, bomb.material, 'held bomb reuses pooled material');
  eq(rig.children[0].geometry.parts.length, 8, 'body, nose, two wings, two thrusters, two stirrups');
  eq(spine.children[0].geometry.parts.length, 10, 'tunic, six hem scallops, belt, satchel and flap');
  eq(head.children[0].geometry.parts.length, 5, 'skull, two ears, hood and peak');
  const before = built;
  model.setState('throw'); eq(heldBomb.visible, false, 'throw hides held bomb'); model.update(0.15); ok(Math.abs(armR.rotation.x - 0.7) < 1e-12, 'full throw pose');
  model.setState('throw'); model.update(0.2); eq(heldBomb.visible, false, 'repeated throw restarts'); model.update(0.15); eq(heldBomb.visible, true, 'throw returns to fly after 0.35 s');
  model.setState('laugh'); model.update(0.12); eq(head.rotation.x, 0.8, 'laugh head tilt'); model.update(0.68); eq(heldBomb.visible, true, 'laugh returns to fly');
  model.setState('hit'); model.update(1); eq(heldBomb.visible, false, 'hit holds until reset'); eq(armR.rotation.x, 2.8, 'hit flings arm');
  ok(Math.abs(tubes[0].points[7].z - 0.92) < 1e-12, 'full 0.62 m hood tail'); ok(Math.abs(tubes[0].radii[7] - 0.02) < 1e-7, 'tail tapers to exact radius');
  eq(built, before, 'M7 animation constructs no objects or render resources');
  let calls = 1, triangles = 2;
  const visit = (n) => { if (n.geometry) { calls++; triangles += n.geometry.triangles; } for (const c of n.children) visit(c); }; visit(model.root);
  eq(calls, 21, 'full Goblin with held bomb and shadow costs 21 calls');
  goblinResourceBound = { calls, triangles, textureBytes: 512 * 384 * 4 * 4 / 3 };
  console.log('M7 computed resources:', json(goblinResourceBound));
}

// M8 executes the production handlers with recording spawners and the same FX clock.
{
  const source = await readFile(new URL('../src/fx.js', import.meta.url), 'utf8');
  const core = await readFile(new URL('../src/vfxCore.js', import.meta.url), 'utf8');
  const callbacks = {}, calls = [];
  const record = (key) => (...args) => calls.push([key, ...args]);
  const goblin = { root: { position: { x: 0, y: 4, z: -13 }, visible: true } };
  const ctx = { on: (name, fn) => { ok(!callbacks[name], `one M8 ${name} handler`); callbacks[name] = fn; },
    simTime: 0, player: () => ({ x: 2.2, y: 0.4 }), game: { chaser: { x: 1, gap: 2 }, roadEvents: { art: { goblin } } }, laneX,
    ...Object.fromEntries(['showText', 'chunkBurst', 'eventPuff', 'eventSparks', 'groundRing', 'shake', 'sticker', 'hitStop', 'impactFrame', 'flash', 'burst', 'edgeLines'].map((k) => [k, record(k)])),
  };
  const clock = runInNewContext(source.slice(source.indexOf('  // M8:'), source.indexOf("  on('coin'")) + '\n({ advance(dt) { simTime += dt; updateEventFx(); } });', ctx);
  callbacks.rowPass({ type: 'gap' }); eq(json(calls.pop()), '["showText","hop",2.2,2.5,-1,0.22]', 'gap HOP at exact position');
  callbacks.rowPass({ type: 'gate' }); eq(calls.pop()[2].n, 5, 'gate emits five sparks');
  callbacks.rowPass({ type: 'girder' }); clock.advance(0.24); eq(calls.at(-1)[1], 0.8, 'girder lines last 0.25 FX seconds'); clock.advance(0.01); eq(calls.pop()[1], 0, 'girder lines turn off');
  callbacks.gapPatch({ position: { z: -30 } }); eq(calls.at(-2)[1], 'cank', 'patch clang word'); eq(calls.at(-1)[2].n, 16, 'patch exact sparks');
  calls.length = 0; callbacks.strikeSlam({ lanes: [0, 2] });
  eq(calls.filter((c) => c[0] === 'chunkBurst').length, 2, 'slam rubble on both dangerous lanes');
  eq(calls.filter((c) => c[0] === 'groundRing').length, 2, 'slam has both rings'); eq(calls.filter((c) => c[0] === 'sticker').length, 1, 'one SLAK per slam'); eq(calls.filter((c) => c[0] === 'shake').length, 1, 'one shake per slam');
  callbacks.strikeHit({ position: { x: 0, y: 1, z: 0 } }); eq(calls.at(-3)[1], 0.06, 'hit stop exact'); eq(calls.at(-1)[1], 'white', 'hit flashes white');
  callbacks.eventDodge({ position: { x: 0, y: 0, z: 0 } }); eq(calls.at(-1)[2].n, 4, 'four dodge sparks');
  callbacks.bombLand({ position: { x: 0, y: 0.3, z: -20 } }); eq(calls.at(-1)[2].n, 3, 'three landing puffs');
  calls.length = 0;
  for (const lane of [0, 2]) callbacks.bombBlast({ position: { x: laneX(lane), y: 0.3, z: -1.1 }, lane });
  eq(calls.filter((c) => c[0] === 'sticker').length, 1, 'one BOOM per row'); eq(calls.filter((c) => c[0] === 'burst').length, 2, 'every bomb glows');
  calls.length = 0; callbacks.eventStart({ kind: 'goblin' }); clock.advance(1.49); eq(calls.length, 1, 'cackle sticker waits 1.5 FX seconds'); clock.advance(0.01); eq(calls.at(-1)[1], 'haha', 'scheduled cackle sticker');
  callbacks.eventStart({ kind: 'goblin' }); callbacks.eventEnd(); calls.length = 0; clock.advance(2); eq(calls.length, 0, 'abort cancels delayed cackle');
  for (const kind of ['venom', 'goblin']) for (const clean of [false, true]) {
    calls.length = 0; callbacks.eventReward({ kind, clean, position: { x: 0, y: 1.6, z: 0 } });
    eq(calls[0][2].n, clean ? 30 : 16, 'reward exact clean/survived spark count');
    eq(calls.length, clean ? (kind === 'venom' ? 3 : 2) : 1, 'clean punchline only on clean reward');
  }
  const stickers = runInNewContext(core.slice(core.indexOf('const STICKERS ='), core.indexOf('function drawSticker')) + '\nSTICKERS;');
  eq(json([stickers.slak, stickers.boom, stickers.haha]), '[["ŞLAK!","#ffffff","#1c1016"],["BOOM!","#ffd23a","#ff7a1a"],["HA HA HA!","#d7ff5a","#6a2fa0"]]', 'three exact M8 stickers');
  ok(source.includes('s * SHAKE_K') && source.includes('alpha * FLASH_K'), 'M8 shake/flash use existing reduced-motion factors');
  ok(!source.slice(source.indexOf('  // M8:'), source.indexOf("  on('coin'")).includes('setTimeout'), 'M8 delays never use wall-clock timers');
  // Two bombs per row at the fastest possible one-lane floor; keep maximum particle lifetimes.
  const pools = { chunks: [], puffs: [], sparks: [] }, peaks = { chunks: 0, puffs: 0, sparks: 0 };
  let now = 0;
  const add = (kind, n, life) => {
    pools[kind] = pools[kind].filter((end) => end > now);
    for (let i = 0; i < n; i++) pools[kind].push(now + life);
    peaks[kind] = Math.max(peaks[kind], pools[kind].length);
  };
  const cadence = floorW(1, 300000000);
  for (let row = 0; row < 14; row++) {
    now = row * cadence;
    add('chunks', 20, 1.15 + 0.03); add('puffs', 12, 0.55 * 1.2); add('sparks', 4, 0.32 * 1.2);
    add('puffs', 6, 0.55 * 1.2); // both next-row landings overlap the blasts
    add('sparks', 30, 0.32 * 1.2); // even reward and blast together fit
  }
  ok(peaks.chunks <= 72 && peaks.puffs <= 56 && peaks.sparks <= 96, `M8 worst overlap fits existing pools ${json(peaks)}`);
  console.log('M8 conservative pool peaks:', json(peaks));
}

{
  const bound = {
    calls: cityResourceBound.calls + Math.max(12, 4 + goblinResourceBound.calls),
    triangles: cityResourceBound.triangles + Math.max(eventArtResourceBound.venomTriangles, eventArtResourceBound.goblinTriangles + goblinResourceBound.triangles),
    textureBytes: cityResourceBound.textureBytes + eventArtResourceBound.textureBytes + goblinResourceBound.textureBytes + 3 * 256 * 128 * 4 * 4 / 3,
  };
  ok(bound.calls <= CONFIG.city.budget.calls, 'full event art and city within the call budget');
  ok(bound.triangles <= CONFIG.city.budget.triangles, 'full event art and city within the triangle budget');
  ok(bound.textureBytes <= CONFIG.city.budget.textureBytes, 'full event textures and city within the texture budget');
  console.log('11.5 full computed bound (not phone measurements):', json(bound));
}
{
  const source = await readFile(new URL('../src/pickup-art.js', import.meta.url), 'utf8'), drawn = [];
  const draw = runInNewContext(source.slice(source.indexOf('export function drawPowerIcon'), source.indexOf('// ---------- 3D: shared resources')).replace('export ', '') + '\ndrawPowerIcon;', {
    PAGE_INK: '#15171c', burstShape: (...args) => drawn.push(['burst', ...args.slice(1)]),
  });
  const g = new Proxy({}, { get(o, k) { return o[k] ?? ((...args) => drawn.push([k, ...args, o.fillStyle])); } });
  draw({ width: 128, getContext: () => g }, 'event');
  eq(drawn.filter((c) => c[0] === 'burst').length, 2, 'event icon has red and yellow comic bursts');
  eq(json(drawn.filter((c) => c[0] === 'fill').map((c) => c.at(-1))), '["#ff1f3d","#ffc93c"]', 'event icon exact colours');
  eq(drawn.find((c) => c[0] === 'fillText')[1], 'x+', 'event icon x+ label');
}

// ---------- 11.5 görev 7: actual game/player/obstacle/chaser event loop ----------
{
  const { Chaser } = await import('../src/chaser.js');
  const { RoadEvents } = await import('../src/road-events.js');
  const saved = { ...game }, savedState = { ...game.state }, savedMult = { ...game.mult };
  const h = rowHarness(20);
  h.world.update = (dt, speed) => { h.world.distance += dt * speed; };
  h.world.reset = () => { h.world.distance = 0; };
  game.camera = null;
  game.cameraRig = { scale: 1, clearShot() {}, setShot() {}, snap() {}, setDolly(back, follow) { this._dollyTo = back; this._followTo = follow; } };
  const chaser = new Chaser({ add() {} }, h.player, h.ob, { root: {}, setState() {}, update() {} });
  let artFrames = 0, fills = [], flashes = [], poses = [];
  const art = {
    warnings: { hide() {}, flicker() {}, update() { artFrames++; }, show(lane, p) { fills.push([lane, p]); }, flash(lane) { flashes.push(lane); } },
    tendrils: Array.from({ length: 4 }, () => ({ mesh: { visible: false }, pose(...args) { poses.push(args); } })),
  };
  const displayed = { bombs: [], markers: [], columns: [] };
  let instanceFrames = 0;
  for (const kind of ['bombs', 'markers', 'columns']) art[kind] = {
    set(i, ...args) { displayed[kind][i] = args; },
    count(n) { displayed[kind].length = n; if (kind === 'bombs') instanceFrames++; },
  };
  let forwardedZones = 0;
  h.ob.hooks.onEventZone = () => { forwardedZones++; };
  const director = new RoadEvents({ player: h.player, obstacles: h.ob, chaser, cameraRig: game.cameraRig, art });
  game.systems = [h.ob, chaser, director];
  game.chaser = chaser; game.roadEvents = director;
  game.intro = null;
  h.ob.fixedSeed = 11507;
  let log = [], target = null, avoid = () => false, goblinAvoid = false, bombPeak = 0;
  const names = ['eventStart', 'strikeWarn', 'strikeSlam', 'strikeHit', 'goblinToss', 'bombLand', 'bombBlast', 'eventDodge', 'eventReward', 'eventEnd', 'eventBonusOff', 'stumble', 'senseDodge', 'coin'];
  const listeners = names.map((name) => {
    const fn = (e) => {
      log.push({ name, ...e.detail, t: game.state.time, d: h.world.distance, aim: h.player.lane, bonusTime: game.state.eventBonusTime });
      if (name === 'goblinToss') {
        const row = director.rows.filter((r) => !r.done).sort((a, b) => b.D - a.D)[0];
        Object.assign(log.at(-1), { D: row.D, warn: row.warn, speed: game.state.speed, deadly: [...row.deadly] });
      }
      if (name === 'strikeWarn' && avoid()) target = nearestSafe([0, 1, 2].map((l) => e.detail.lanes.includes(l)), h.player.lane);
    };
    events.addEventListener(name, fn); return [name, fn];
  });
  const count = (name) => log.filter((e) => e.name === name).length;
  const reset = (d) => {
    game.swing = { active: false }; game.wall = { active: false }; game.web = { zipping: false };
    game.heroSpecials = { active: false }; game.sense = { dodges: 0 };
    game.restart();
    game.state.intro = false;
    game.state.senseTime = game.state.tracerTime = 0;
    chaser.mode = 'away';
    h.world.distance = game.state.distance = d;
    game.naturalSpeed = game.state.speed = speedAt(d);
    log = []; target = null; avoid = () => false; goblinAvoid = false; bombPeak = 0;
  };
  const step = () => {
    if (goblinAvoid && director.active?.kind === 'goblin') {
      const row = director.rows.filter((r) => !r.done).sort((a, b) => a.D - b.D)[0];
      target = row ? nearestSafe(row.deadly, h.player.lane) : null;
    }
    if (game.state.mode === 'running' && !game.halted && target != null && h.player.lane !== target) h.player.changeLane(Math.sign(target - h.player.lane));
    game.update(1 / 60);
    bombPeak = Math.max(bombPeak, director.bombs.filter((b) => b.live).length);
  };
  const run = (seconds) => { for (let n = 0; n < Math.round(seconds * 60); n++) step(); };
  const until = (done) => {
    for (let n = 0; n < 900 && !done(); n++) step();
    ok(done(), 'event reaches its expected boundary within 15 s');
  };
  const start = () => {
    ok(director.start('venom'), 'manual Venom starts');
    eq(game.state.eventKind, 'venom', 'director owns event kind');
    eq(chaser.mode, 'near', 'hunt brings Venom near'); eq(chaser.spare, 1, 'hunt forgives one hit');
  };
  for (const d of [1500, 20000]) {
    reset(d);
    for (const [owner, key, value] of [[game.swing, 'active', true], [game.wall, 'active', true], [game.web, 'zipping', true], [game.heroSpecials, 'active', true], [game.state, 'tracerTime', 1], [game, 'speedOverride', 100], [h.player, 'controlsLocked', true]]) {
      const old = owner[key]; owner[key] = value;
      eq(director.start('venom'), false, `start refuses ${key}`); owner[key] = old;
    }
    start(); eq(director.start('venom'), false, 'only one event at a time');
    until(() => count('strikeHit') > 0);
    eq(count('stumble'), 1, 'first event hit stumbles'); eq(game.halted, false, 'first hit is forgiven'); eq(chaser.spare, 0, 'first hit consumes spare');
    until(() => !director.active);
    eq(count('stumble'), 2, 'second strike stumbles through the shared hook');
    eq(game.halted, true, 'second strike catches'); eq(chaser.mode, 'catch', 'catch animation retains ownership');
    eq(game.state.deathCause, 'venomEvent', '11.4/1: actual director Venom strike seals venomEvent');
    eq(log.find((e) => e.name === 'eventEnd').aborted, true, 'catch aborts the event immediately');
    eq(count('eventReward'), 0, 'catch has no reward');

    reset(d); avoid = () => true; start(); run(11);
    eq(count('strikeHit') + count('stumble'), 0, 'moving to nearestSafe avoids every strike');
    ok(director.dodged >= 3, 'at least three strikes resolved');
    const reward = log.find((e) => e.name === 'eventReward');
    eq(reward.coins, director.dodged * 5 + 25, 'clean reward pays per dodge plus bonus');
    eq(reward.mult, 3, 'clean reward multiplier'); eq(game.state.coins, reward.coins, 'reward goes into run coins');
    eq(reward.bonusTime, 12, 'clean reward starts a full twelve-second timer');
    eq(count('coin'), 0, 'reward emits no individual coin events');
    eq(game.mult.event, 3, 'reward uses its own multiplier'); eq(chaser.mode, 'away', 'clean hunt drops Venom back');
    const cleanRows = log.filter((e) => e.name === 'strikeWarn').map((e) => ({ lanes: e.lanes, warn: e.warn }));
    const warns = log.filter((e) => e.name === 'strikeWarn');
    for (let i = 0; i < warns.length; i++) {
      const w = warns[i];
      const delta = Math.min(...[0, 1, 2].filter((l) => !w.lanes.includes(l)).map((l) => Math.abs(l - w.aim)));
      ok(w.warn >= floorW(delta, w.d), 'every emitted warning covers its actual lane distance');
      if (i) ok(w.t - warns[i - 1].t >= warns[i - 1].warn + CONFIG.events.venom.slamTime - 1 / 60, 'next warning waits for previous strike resolution');
    }
    run(12); eq(game.mult.event, 0, 'event multiplier expires'); eq(game.state.eventBonusTime, 0, 'bonus timer expires');
    eq(count('eventBonusOff'), 1, 'bonus off once');

    reset(d); avoid = () => director.hits > 0; start();
    until(() => !director.active);
    eq(director.hits, 1, 'one hit then dodging survives');
    const hitReward = log.find((e) => e.name === 'eventReward');
    eq(hitReward.mult, 1, 'survival reward is +1'); eq(hitReward.coins, director.dodged * 5, 'hit loses clean coins');
    eq(chaser.mode, 'near', 'surviving a hit leaves Venom near'); ok(chaser.timer <= CONFIG.chaser.nearTime, 'near timer is finite again');
    eq(game.state.eventBonusTime, 12, 'full bonus duration at event completion');

    reset(d); game.state.senseTime = 99; start(); run(11);
    eq(count('strikeHit'), 0, 'sense dodges without input');
    ok(count('senseDodge') >= count('strikeWarn'), 'sense makes at least one change per strike');
    eq(game.sense.dodges, count('senseDodge'), 'sense dodge counter follows event dodges');
    reset(d); h.ob.grace(99); start(); run(11);
    eq(count('strikeHit'), 0, 'landing/save grace protects event hits');

    reset(d); avoid = () => true; start(); run(2);
    game.pause();
    const frozen = json([director.t, director.strike, chaser.gap, h.world.distance, game.state.eventTime, game.state.eventBonusTime]);
    run(100 / 60);
    eq(json([director.t, director.strike, chaser.gap, h.world.distance, game.state.eventTime, game.state.eventBonusTime]), frozen, '100 paused frames freeze every event clock');
    game.resume(); run(9);
    eq(json(log.filter((e) => e.name === 'strikeWarn').map((e) => ({ lanes: e.lanes, warn: e.warn }))), json(cleanRows), 'pause preserves the seeded volley');

    reset(d); start(); run(2); game.restart();
    eq(game.state.eventKind, null, 'restart clears event'); eq(game.mult.event, 0, 'restart clears multiplier');
    eq(chaser.spare, 0, 'restart clears spare'); eq(chaser.hunting, false, 'restart clears hunting'); eq(chaser.pose, null, 'restart clears forced pose');

    reset(d); start(); run(2); game.heroSpecials.active = true; step();
    eq(log.find((e) => e.name === 'eventEnd').aborted, true, 'mid-event special aborts'); eq(count('eventReward'), 0, 'special abort has no reward');
    reset(d); start(); run(2); game.halt(); step();
    eq(game.state.eventKind, null, 'external halt aborts'); eq(count('eventReward'), 0, 'halt pays nothing');

    reset(d); start(); director.active.len = game.state.speed * 3;
    run(5);
    ok(!log.some((e) => e.name === 'strikeSlam' && e.d > d + speedAt(d) * 3 - speedAt(e.d) * CONFIG.events.endMargin), 'short zone never slams beyond early-end line');
    eq(game.state.eventKind, null, 'short zone ends');

    reset(d); start(); run(2); game.gameOver();
    eq(game.state.eventKind, null, 'game over clears active event'); eq(game.mult.event, 0, 'game over clears multiplier');
    eq(game.state.eventBonusTime, 0, 'game over clears bonus clock'); eq(count('eventReward'), 0, 'game over abort pays nothing');
    reset(d); start(); run(2); game.toMenu();
    eq(game.state.eventKind, null, 'menu clears event'); eq(chaser.hunting, false, 'menu clears hunt');
  }
  reset(1500); avoid = () => true; start();
  eq(game.cameraRig._dollyTo, 1.6, 'Venom sets the exact event dolly');
  run(3);
  ok(fills.some(([, p]) => p === 1), 'lane fill reaches the feet on the slam frame');
  ok(flashes.length > 0, 'slam flashes the warned lane');
  ok(poses.some(([from, to, , u]) => from === 'rear' && to === 'slam' && u >= 1), 'tendril completes the accelerating slam');
  ok(poses.some(([from, to, , u]) => from === 'slam' && to === 'idle' && u > 0), 'slam returns through its full retract blend');
  game.pause(); const frames = artFrames, poseCount = poses.length; run(100 / 60);
  eq(artFrames, frames, 'paused warning texture and flash timers freeze'); eq(poses.length, poseCount, 'paused tube vertices freeze');
  game.resume(); until(() => !director.active); eq(game.cameraRig._dollyTo, 0, 'normal end restores the camera');
  ok(director.start('venom'), 'another manual Venom can start in the same run');
  ok(director.whips.every((w) => w.at === -Infinity && w.impact === -Infinity), 'next event never replays stale whip poses');
  reset(1500); start(); game.wall.active = true; game.cameraRig.setDolly(CONFIG.wall.camBack, 0); step();
  eq(game.cameraRig._dollyTo, CONFIG.wall.camBack, 'abort preserves the wall camera owner');
  reset(1500); start(); game.heroSpecials = { active: true, mode: 'raimi' }; game.cameraRig.setDolly(2.2, 1); step();
  eq(game.cameraRig._dollyTo, 2.2, 'abort preserves Raimi dolly'); eq(game.cameraRig._followTo, 1, 'abort preserves Raimi follow');
  reset(1500); start(); game.restart(); eq(game.cameraRig._dollyTo, 0, 'restart restores an event-owned camera');
  reset(999); eq(director.start('venom'), false, 'no event in first kilometre');
  reset(1500); start();
  until(() => director.strike?.phase === 'slam');
  const lanes = director._lanes, position = director._position;
  director._lanes = director._position = () => { throw new Error('allocation helper called during an unhit slam frame'); };
  h.player.x = laneX(nearestSafe(director.strike.deadly, h.player.lane));
  for (let n = 0; n < 3; n++) director._venom(1 / 60);
  eq(director.strike.hit, false, 'unhit slam frames use no array or position allocation helper');
  director._lanes = lanes; director._position = position;
  for (const d of [3000, 20000, 300000000]) {
    reset(d); ok(director.start('goblin'), 'manual Goblin starts');
    eq(game.state.eventKind, 'goblin', 'Goblin owns its kind'); eq(game.state.eventTime, CONFIG.events.goblin.duration, 'Goblin owns its duration');
    eq(chaser.hunting, false, 'Goblin never starts a Venom hunt'); eq(chaser.spare, 0, 'Goblin grants no hunt spare');
    until(() => count('stumble') === 1);
    eq(chaser.mode, 'near', 'first bomb row brings chaser near'); eq(game.halted, false, 'first bomb row only stumbles');
    eq(game.state.deathCause, null, '11.4/1: first director bomb never seals a death');
    until(() => !director.active);
    eq(count('stumble'), 2, 'second bomb hit catches within nearTime'); eq(game.halted, true, 'Goblin hit uses the existing catch chain');
    eq(game.state.deathCause, 'bomb', '11.4/1: actual director Goblin catch seals bomb');
    eq(count('eventReward'), 0, 'caught Goblin run pays nothing'); eq(log.find((e) => e.name === 'eventEnd').aborted, true, 'Goblin catch aborts');

    reset(d); goblinAvoid = true; ok(director.start('goblin'), 'clean Goblin starts'); until(() => !director.active);
    const rows = log.filter((e) => e.name === 'goblinToss'), reward = log.find((e) => e.name === 'eventReward');
    ok(rows.length >= 3, 'Goblin emits several rows'); eq(count('stumble'), 0, 'nearest live row strategy dodges every row');
    eq(director.dodged, rows.length, 'each row resolves exactly once'); eq(reward.coins, rows.length * 6 + 30, 'Goblin clean reward is per row plus thirty');
    eq(reward.mult, 3, 'Goblin clean multiplier'); eq(game.state.eventBonusTime, 12, 'Goblin full bonus at completion');
    eq(chaser.mode, 'away', 'Goblin clean end leaves chaser away'); eq(game.cameraRig._dollyTo, 0, 'Goblin never sets event dolly');
    ok(director.rows.every((r) => r.done), 'every row resolved before eventEnd'); ok(bombPeak <= 8, 'fixed eight-bomb cap even deep in endless');
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]; ok(r.deadly.some((deadly) => !deadly), 'Goblin row always leaves a safe lane');
      ok(r.D - r.d >= r.speed * CONFIG.events.goblin.lead - 0.5, 'every toss has full lead distance');
      if (i) ok(r.D - rows[i - 1].D >= r.speed * r.warn - 0.5, 'row spacing covers actual warning');
      eq(r.position.y, 3.5, 'missing Goblin tosses at the exact station height'); eq(r.position.z, -13, 'missing Goblin tosses at exact station z');
    }
    eq(count('bombBlast'), rows.reduce((n, r) => n + r.lanes.length, 0), 'every bomb blasts once');
    eq(count('bombLand'), count('bombBlast'), 'every bomb lands before its blast');
    const seededRows = json(rows.map(({ D, deadly, warn }) => ({ D, deadly, warn })));

    reset(d); game.state.senseTime = 99; ok(director.start('goblin'), 'sense Goblin starts'); until(() => !director.active);
    eq(count('stumble'), 0, 'Goblin sense avoids all hits without input'); ok(count('senseDodge') >= count('goblinToss'), 'sense moves for every row');
    reset(d); h.ob.grace(99); ok(director.start('goblin'), 'graced Goblin starts'); until(() => !director.active); eq(count('stumble'), 0, 'grace protects bomb rows');

    reset(d); goblinAvoid = true; ok(director.start('goblin'), 'paused Goblin starts'); run(2);
    game.pause(); const frozenGoblin = json([director.t, director.rows, director.bombs, director.nextToss, h.world.distance]); run(100 / 60);
    eq(json([director.t, director.rows, director.bombs, director.nextToss, h.world.distance]), frozenGoblin, 'pause freezes Goblin rows, flight and schedule');
    game.resume(); until(() => !director.active);
    eq(json(log.filter((e) => e.name === 'goblinToss').map(({ D, deadly, warn }) => ({ D, deadly, warn }))), seededRows, 'pause preserves Goblin deterministic rows');

    reset(d); ok(director.start('goblin'), 'restart Goblin starts'); run(2); game.restart();
    eq(game.state.eventKind, null, 'restart clears Goblin'); eq(game.mult.event, 0, 'restart clears Goblin bonus');
    ok(director.rows.every((r) => r.done) && director.bombs.every((b) => !b.live), 'restart releases all pooled rows/bombs');
    eq(chaser.spare, 0, 'Goblin restart has no spare'); eq(chaser.hunting, false, 'Goblin restart has no hunt');
    for (const action of ['special', 'halt', 'menu', 'gameover']) {
      reset(d); ok(director.start('goblin'), `${action} Goblin starts`); run(2);
      if (action === 'special') { game.heroSpecials.active = true; step(); }
      else if (action === 'halt') { game.halt(); step(); }
      else if (action === 'menu') game.toMenu();
      else game.gameOver();
      eq(game.state.eventKind, null, `${action} clears Goblin`); eq(count('eventReward'), 0, `${action} abort pays nothing`);
      ok(director.bombs.every((b) => !b.live), `${action} releases bombs`);
    }
    reset(d); goblinAvoid = true; ok(director.start('goblin'), 'short Goblin zone starts');
    director.active.len = game.state.speed * 4.4; const zoneEnd = director.active.d + director.active.len;
    until(() => !director.active);
    for (const r of log.filter((e) => e.name === 'goblinToss')) ok(r.D <= zoneEnd - r.speed * CONFIG.events.endMargin, 'no toss can land past early zone boundary');
    eq(count('eventDodge'), count('goblinToss'), 'short zone resolves all tossed rows before ending');
  }
  const goblinDuration = CONFIG.events.goblin.duration;
  try {
    CONFIG.events.goblin.duration = 11;
    reset(3000); h.ob.grace(99); ok(director.start('goblin'), 'independent duration Goblin starts'); run(10.2);
    eq(game.state.eventKind, 'goblin', 'Goblin is not ended by Venom duration'); until(() => !director.active);
  } finally { CONFIG.events.goblin.duration = goblinDuration; }
  reset(3000); h.ob.grace(99); ok(director.start('goblin'), 'M6 trajectory starts');
  until(() => director.bombs.some((b) => b.live));
  const firstBomb = director.bombs.find((b) => b.live);
  eq(displayed.bombs[0][0], firstBomb.from.x, 'new bomb starts at aimX');
  eq(displayed.bombs[0][1], 3.5, 'new bomb starts at station height'); eq(displayed.bombs[0][2], -13, 'new bomb starts at station z');
  eq(displayed.markers[0][0], laneX(firstBomb.lane), 'target ring appears on the actual deadly lane at toss');
  eq(displayed.markers[0][1], h.world.distance - firstBomb.D, 'ring appears at target distance immediately');
  const lanesHelper = director._lanes, positionHelper = director._position;
  director._lanes = director._position = () => { throw new Error('discrete payload helper called during plain bomb flight'); };
  run(3 / 60); director._lanes = lanesHelper; director._position = positionHelper;
  until(() => firstBomb.fly >= CONFIG.events.goblin.fly / 2);
  const u = firstBomb.fly / CONFIG.events.goblin.fly;
  ok(Math.abs(displayed.bombs[0][1] - (3.5 + (0.3 - 3.5) * u + 2.2 * 4 * u * (1 - u))) < 1e-12, 'full 2.2 metre flight arc');
  eq(displayed.bombs[0][3], firstBomb.fly * 9, 'flight spins at nine rad/s');
  game.pause(); const frozenInstances = json(displayed), instanceCount = instanceFrames; run(100 / 60);
  eq(json(displayed), frozenInstances, 'pause freezes every bomb/ring/column transform'); eq(instanceFrames, instanceCount, 'pause makes no instance writes'); game.resume();
  until(() => firstBomb.fly === CONFIG.events.goblin.fly);
  eq(displayed.bombs[0][1], 0.3, 'bomb rests exactly on deck height'); eq(displayed.bombs[0][3], 0, 'deck face stops spinning toward player');
  until(() => !firstBomb.live);
  const live = director.bombs.filter((b) => b.live).length;
  for (const kind of ['bombs', 'markers', 'columns']) eq(displayed[kind].length, live, `${kind} hides blasted instances together`);
  game.restart(); for (const kind of ['bombs', 'markers', 'columns']) eq(displayed[kind].length, 0, `${kind} clears on restart`);
  const suppliedArt = director.art; director.art = {};
  for (const kind of ['venom', 'goblin']) { reset(3000); h.ob.grace(99); ok(director.start(kind), `${kind} starts without art`); until(() => !director.active); }
  director.art = suppliedArt;
  const vector = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } });
  let modelFrames = 0, modelState;
  art.goblin = { root: { position: vector(), rotation: vector(), visible: false }, hand: { getWorldPosition(p) { p.set(1, 4, -12); } }, setState(s) { modelState = s; }, update() { modelFrames++; } };
  art.shadow = { position: vector(), visible: false };
  for (const d of [3000, 20000]) {
    reset(d); h.ob.grace(99); ok(director.start('goblin'), 'M7 flight starts');
    eq(json(art.goblin.root.position), json({ x: 5, y: 9, z: 8 }), 'M7 exact Bezier entry');
    run(0.8); const mid = art.goblin.root.position;
    ok(Math.abs(mid.x - 0.4375) < 1e-9 && Math.abs(mid.y - 4.6) < 1e-9 && Math.abs(mid.z + 7.375) < 1e-9, 'M7 cubic midpoint');
    until(() => director.bombs.some((b) => b.live));
    eq(json(director.bombs.find((b) => b.live).from), '{"x":1,"y":4,"z":-12}', 'bomb launches from model hand world position');
    eq(art.goblin.root.rotation.y, Math.PI, 'station faces player'); eq(art.shadow.position.x, art.goblin.root.position.x, 'shadow follows root x'); eq(art.shadow.position.y, 0.08, 'shadow on deck');
    game.pause(); const frozen = json(art.goblin.root), frames = modelFrames; run(1);
    eq(json(art.goblin.root), frozen, 'pause freezes Goblin root'); eq(modelFrames, frames, 'pause freezes model animation'); game.resume();
    until(() => director.outroAt != null); eq(modelState, 'hit', 'clean exit uses hit pose'); run(0.6);
    ok(art.goblin.root.rotation.z > 1, 'clean exit spins'); until(() => !director.active);
    eq(art.goblin.root.visible, false, 'end hides Goblin'); eq(art.shadow.visible, false, 'end hides shadow');
  }
  reset(3000); h.ob.grace(99); director.start('goblin'); run(2); director.hits = 1;
  until(() => director.outroAt != null); eq(modelState, 'laugh', 'survived exit laughs'); run(0.6);
  ok(art.goblin.root.position.x < director.exitFrom.x && art.goblin.root.position.y > director.exitFrom.y, 'hit exit climbs left');
  game.restart(); eq(art.goblin.root.visible, false, 'restart hides Goblin'); eq(art.shadow.visible, false, 'restart hides shadow');
  delete art.goblin; delete art.shadow;
  // Cross actual generated zones through the real Obstacles spawn hook, without editing home tables.
  const trackSeed = 11513, track = new PatternGenerator(trackSeed).generateUntil(20000);
  const zones = track.filter((d) => d.type === 'event');
  for (const kind of ['venom', 'goblin']) {
    const zone = zones.find((z) => z.kind === kind); ok(zone, `${kind} exists on generated track`);
    for (const swinging of [false, true]) {
      reset(zone.d - 164); h.ob.grace(99);
      h.ob.generator.reset(trackSeed); h.ob.generator.generateUntil(zone.d - 164);
      const forwarded = forwardedZones;
      h.ob._generateUntil(zone.d + 1);
      eq(forwardedZones, forwarded + 1, 'zone hook preserves its previous subscriber');
      eq(director.zone.d, zone.d, 'real generated zone queued at horizon');
      eq(count('eventStart'), 0, 'horizon generation does not start event early');
      game.swing.active = swinging;
      until(() => h.world.distance >= zone.d);
      eq(count('eventStart'), swinging ? 0 : 1, `${kind} crossing ${swinging ? 'skipped during swing' : 'starts once'}`);
      if (!swinging) {
        eq(director.active.d, zone.d, 'event retains real zone boundary');
        eq(director.active.len, zone.len, 'event retains real zone length');
        if (kind === 'venom') avoid = () => true; else goblinAvoid = true;
        until(() => !director.active);
        const ended = log.find((e) => e.name === 'eventEnd');
        eq(json(Object.keys(ended).filter((k) => !['name','t','d','aim','bonusTime'].includes(k)).sort()), '["aborted","clean","dodged","hits","kind"]', 'D.4 eventEnd payload');
        const reward = log.find((e) => e.name === 'eventReward');
        eq(json(Object.keys(reward).filter((k) => !['name','t','d','aim','bonusTime'].includes(k)).sort()), '["clean","coins","kind","mult","position"]', 'D.4 eventReward payload');
      } else {
        game.swing.active = false; run(0.5); eq(count('eventStart'), 0, 'a skipped zone never starts late');
      }
      eq(director.zone, null, 'zone consumed exactly once');
    }
  }
  reset(1500); eq(director.start('unknown'), false, 'unknown event kinds refused');
  // A decoy wrapper installed after the chaser must still intercept the first stumble.
  const chained = h.ob.hooks.onSideStumble;
  let decoySpare = 1;
  h.ob.hooks.onSideStumble = (hit) => { if (decoySpare) { decoySpare--; return; } chained(hit); };
  start(); h.ob.eventHit(0); eq(chaser.spare, 1, 'decoy consumes its spare before Venom is told');
  h.ob._sideHitTimer = 0; h.ob.eventHit(0); eq(chaser.spare, 0, 'next hit reaches Venom through wrapper');
  chaser.hooks.absorbCatch = () => true;
  h.ob._sideHitTimer = 0; h.ob.eventHit(0); eq(game.halted, false, 'Iron Spider catch absorb still saves him');
  director.reset();
  for (const [name, fn] of listeners) events.removeEventListener(name, fn);
  Object.assign(game, saved); Object.assign(game.state, savedState); Object.assign(game.mult, savedMult);
}

for (const [name, fn] of rowListeners) events.removeEventListener(name, fn);
Object.assign(game, rowSaved);

// ---------- 11.4 görev 1: preserve the accepted hit, never a previous event ----------
{
  const { Chaser } = await import('../src/chaser.js');
  const { DEATH_CAUSES, deathCauseForHit } = await import('../src/game.js');
  const { readFile } = await import('node:fs/promises');
  const saved = { ...game }, savedState = { ...game.state };
  const h = rowHarness(20);
  h.world.reset = () => { h.world.distance = 0; };
  game.systems = []; game.intro = null; game.camera = null; game.cameraRig = null;
  const chaser = new Chaser({ add() {} }, h.player, h.ob, { root: {}, setState() {}, update() {} });
  const decoy = new DecoyPowerup({ player: h.player, obstacles: h.ob, chaser, scene: { add() {} } });
  const deaths = [], onDeath = e => deaths.push(e.detail);
  events.addEventListener('gameover', onDeath);
  const reset = () => {
    game.restart(); h.ob.reset(); chaser.reset(); decoy.reset();
    eq(game.state.deathCause, null, '11.4/1: a fresh run clears only its death seal');
    h.ob.hooks.onFrontHit = h.ob.hooks.onSideHit = chaser.hooks.absorbCatch = () => false;
    deaths.length = 0;
  };
  const finish = cause => {
    eq(game.state.deathCause, cause, `11.4/1: accepted cause ${cause}`);
    eq(chaser.mode, 'catch', '11.4/1: existing catch starts');
    chaser.catchPlayer('venom');
    game.gameOver('venom'); game.gameOver('bomb');
    eq(deaths.length, 1, '11.4/1: one gameover, later catches cannot replace the cause');
    eq(deaths[0].cause, cause, '11.4/1: sealed cause survives the legacy finalizer');
    eq(json(Object.keys(deaths[0]).sort()), json(['cause', 'coins', 'distance', 'score']), '11.4/1: all three old event fields retained, only cause added');
  };
  const types = { train: 'train', wagons: 'wagon', car: 'car', low: 'barrier', high: 'overhead', gap: 'gap', gate: 'gate', girder: 'girder' };
  const generatedTypes = [...new Set(new PatternGenerator(11513).generateUntil(30000)
    .map(desc => desc.type).filter(type => !['coin', 'pickup', 'event'].includes(type)))].sort();
  eq(json(generatedTypes), json(Object.keys(types).sort()), '11.4/1: production obstacle types all have an explicit death mapping');
  for (const [type, cause] of Object.entries(types)) {
    reset();
    const o = h.ob._addObstacle({ type, lane: 1, len: 12, cars: 1 }, 0.1, 0);
    o.dz = 1;
    h.ob._collide();
    finish(cause);
    ok(!['venom', 'venomEvent'].includes(deaths[0].cause), `11.4/1: ${type} cannot select the Venom closer`);
    reset();
    const solid = { type };
    h.ob._hit('side', solid);
    eq(game.state.deathCause, null, `11.4/1: first ${type} side stumble has no death`);
    h.ob._sideHitTimer = 0;
    h.ob._hit('side', solid);
    finish('venom');
  }
  // Every front-facing subpart, including the wagon ramp and all three car faces.
  for (const [type, ramp] of [['wagons', true], ['car', false]]) {
    reset();
    const o = h.ob._addObstacle({ type, ramp, lane: 1, len: 16, cars: 1 }, 0, 0);
    const parts = o.parts;
    for (const part of parts) {
      reset(); h.ob.active.push(o);
      o.z = part.f0 + (part.ramp ? 0.6 : 0.1); o.dz = 1;
      h.player.y = h.player.lastY = part.y0;
      h.ob._collide(); finish(types[type]);
    }
  }
  for (const [source, cause] of [['venom', 'venomEvent'], ['goblin', 'bomb'], [undefined, 'unknown'], ['other', 'unknown']]) {
    reset(); chaser.hunt();
    const received = [];
    h.ob.hooks.onSideHit = hit => { received.push(hit); return false; };
    const stumble = h.ob.hooks.onSideStumble;
    h.ob.hooks.onSideStumble = hit => { eq(hit, received.at(-1), '11.4/1: identical hit object through shared side hooks'); return stumble(hit); };
    h.ob.eventHit(0, source);
    eq(game.halted, false, '11.4/1: hunt spare prevents death');
    eq(game.state.deathCause, null, '11.4/1: spare never seals the source');
    h.ob._sideHitTimer = 0; h.ob.eventHit(0, source); finish(cause);
    h.ob.hooks.onSideStumble = stumble;
  }
  reset(); h.ob.eventHit(0, 'goblin');
  eq(game.state.deathCause, null, '11.4/1: first bomb is not a death');
  h.ob._hit('front', { type: 'train' }); finish('train');
  reset();
  let frontHit;
  const crash = h.ob.hooks.onCrash;
  h.ob.hooks.onFrontHit = hit => { frontHit = hit; return false; };
  h.ob.hooks.onCrash = hit => { eq(hit, frontHit, '11.4/1: identical hit object from front absorb to crash'); crash(hit); };
  h.ob._hit('front', { type: 'car' }); finish('car');
  h.ob.hooks.onCrash = crash;
  reset();
  const pit = h.ob._addObstacle({ type: 'gap', lane: 1, len: 4 }, 2, 0);
  pit.dz = 0.1; h.player.lastY = 0.4; h.player.y = 0;
  h.ob._collide(); finish('gap');
  // 19: the doll forgives the catching hit through the absorbCatch chain (reset() above clears hooks)
  reset(); chaser.mode = 'near'; decoy.active = true; decoy.spare = 1;
  chaser.hooks.absorbCatch = () => decoy._bait(null);
  h.ob.eventHit(0, 'goblin');
  eq(decoy.spare, 0, '11.4/1: real doll consumes its bait on the catching hit');
  eq(game.state.deathCause, null, '11.4/1: doll forgiveness never reaches catch');
  reset(); h.ob.hooks.onFrontHit = () => true;
  h.ob._hit('front', { type: 'train' });
  eq(game.halted, false, '11.4/1: absorbed front has no catch');
  eq(game.state.deathCause, null, '11.4/1: absorbed front has no sealed cause');
  reset(); chaser.mode = 'near'; chaser.hooks.absorbCatch = () => true;
  h.ob.eventHit(0, 'venom');
  eq(game.state.deathCause, null, '11.4/1: absorbed catch has no cause');
  eq(chaser.mode, 'away', '11.4/1: absorbed catch drops Venom back');
  reset();
  h.player.y = h.player.lastY = CONFIG.obstacles.wagon.height; h.player.floorY = 0; h.player.vy = 0;
  h.run(1);
  eq(game.state.deathCause, null, '11.4/1: free roof fall has no death');
  eq(h.player.y, 0, '11.4/1: free roof fall actually reaches the ground');
  reset(); chaser.catchPlayer(); finish('unknown');
  reset(); h.ob._hit('front', { type: 'train' });
  for (let n = 0; n < 500 && game.state.mode === 'running'; n++) chaser.update(0.05);
  eq(deaths.length, 1, '11.4/1: existing catch/lunge/caught timer still ends once');
  eq(deaths[0].cause, 'train', '11.4/1: cause reaches the actual delayed Chaser finalizer');
  reset(); chaser.mode = 'near'; chaser.timer = 0.001; chaser.update(0.01);
  eq(chaser.mode, 'away', '11.4/1: near timeout only drops Venom back');
  eq(game.state.deathCause, null, '11.4/1: near timeout is never a death');
  reset(); game.state.score = 123; game.state.coins = 7; game.state.distance = 45.9;
  game.gameOver(); game.gameOver('train');
  eq(json(deaths), json([{ score: 123, coins: 7, distance: 45, cause: 'unknown' }]), '11.4/1: no-argument gameOver safely defaults unknown, once');
  for (const value of [null, {}, 'constructor', '__proto__', 'other']) {
    reset(); game.gameOver(value); eq(deaths[0].cause, 'unknown', '11.4/1: invalid external cause is whitelisted');
  }
  reset();
  const fallback = new Obstacles({ add() {} }, h.world, h.player);
  fallback._hit('front', { type: 'low' });
  eq(deaths[0].cause, 'barrier', '11.4/1: Chaser-free default front hook preserves cause');
  for (const hit of [undefined, {}, { kind: 'front' }, { kind: 'front', obstacle: { type: 'other' } }]) {
    eq(deathCauseForHit(hit), 'unknown', '11.4/1: old and unknown hit fixtures remain safe');
  }
  // The design table is the authority for all 12 words and 36 exact Turkish lines.
  const design = await readFile(new URL('../tasarim/11-4-bir-kosu-daha.md', import.meta.url), 'utf8');
  const rows = design.split('\n').filter(line => /^\| (train|wagon|car|barrier|overhead|gap|gate|girder|venom|venomEvent|bomb|unknown) \|/.test(line) && line.includes(' / '));
  eq(rows.length, 12, '11.4/1: twelve design causes');
  eq(Object.keys(DEATH_CAUSES).length, 12, '11.4/1: twelve whitelisted causes, no extra obstacle types found');
  for (const row of rows) {
    const [, cause, , word, copy] = row.split('|').map(s => s.trim());
    eq(DEATH_CAUSES[cause].word, word, `11.4/1: exact ${cause} end word`);
    eq(json(DEATH_CAUSES[cause].copy), json(copy.split(' / ')), `11.4/1: exact three ${cause} Turkish variants`);
  }
  events.removeEventListener('gameover', onDeath);
  Object.assign(game, saved); Object.assign(game.state, savedState);
}

await import('./test-audio.mjs');
await import('./test-ghost-nearmiss.mjs'); // 14: ghost link codec + near-miss window

// ---------- 11.2 Task 1: advertised hero durations are real (shop math + level validation) ----------
// heroSpecial and ironSpider both step +0.5 s per level, clamped to the shop maxLevel 20.
// Cache-busted imports re-run load() against a controlled save; they sit last so their extra
// start/gameover listeners never fire after this block.
{
  const seed = (up, coins = 0) => store.set('orumcek_kosusu_save', json({ totalCoins: coins, upgrades: up, bankedHeroCharge: 0, jetStarts: 0, flashBoosters: 0 }));
  const loadShop = (tag) => import(`../src/shop.js?t1=${tag}`);
  const dur = (base, lv) => Math.round((base + lv * 0.5) * 100) / 100;

  eq(shop.SKILL_UPGRADE_CONFIG.heroSpecial.maxLevel, 20, 'heroSpecial capped at maxLevel 20');
  eq(shop.SKILL_UPGRADE_CONFIG.ironSpider.maxLevel, 20, 'ironSpider capped at maxLevel 20');

  // lv0 / lv1 / lv20: bonus 0 / 0.5 / 10, heroSpecial 6 / 6.5 / 16, ironSpider 12 / 12.5 / 22
  for (const lv of [0, 1, 20]) {
    seed({ heroSpecial: lv, ironSpider: lv });
    const s = await loadShop(`lv${lv}`);
    eq(s.getPlayerData().upgrades.heroSpecial, lv, `heroSpecial level ${lv} survives load validation`);
    eq(s.getPlayerData().upgrades.ironSpider, lv, `ironSpider level ${lv} survives load validation`);
    eq(s.getUpgradeBonus('heroSpecial'), lv * 0.5, `heroSpecial bonus at lv${lv}`);
    eq(s.getUpgradeBonus('ironSpider'), lv * 0.5, `ironSpider bonus at lv${lv}`);
    eq(s.getEffectiveSkillDuration('heroSpecial'), dur(6, lv), `heroSpecial duration at lv${lv}`);
    eq(s.getEffectiveSkillDuration('ironSpider'), dur(12, lv), `ironSpider duration at lv${lv}`);
  }

  // invalid saved levels never exceed the validated 0..20 band: load() rejects each to 0
  for (const [i, bad] of [-1, 'NaN', 1000, 21].entries()) {
    seed({ heroSpecial: bad, ironSpider: bad });
    const s = await loadShop(`bad${i}`);
    eq(s.getPlayerData().upgrades.heroSpecial, 0, `heroSpecial rejects ${json(bad)} to 0`);
    eq(s.getPlayerData().upgrades.ironSpider, 0, `ironSpider rejects ${json(bad)} to 0`);
    eq(s.getUpgradeBonus('heroSpecial'), 0, `heroSpecial bonus 0 after rejecting ${json(bad)}`);
    eq(s.getUpgradeBonus('ironSpider'), 0, `ironSpider bonus 0 after rejecting ${json(bad)}`);
    eq(s.getEffectiveSkillDuration('heroSpecial'), 6, `heroSpecial stays base 6 after rejecting ${json(bad)}`);
    eq(s.getEffectiveSkillDuration('ironSpider'), 12, `ironSpider stays base 12 after rejecting ${json(bad)}`);
  }

  // buying climbs to the cap and stops: lv20 is the last purchasable level
  seed({ heroSpecial: 0, ironSpider: 0 }, 5000000);
  const s = await loadShop('buy');
  for (let lv = 1; lv <= 20; lv++) {
    ok(s.buyUpgrade('heroSpecial'), `heroSpecial level ${lv} is for sale`);
    eq(s.getEffectiveSkillDuration('heroSpecial'), dur(6, lv), `heroSpecial bought to lv${lv}`);
  }
  eq(s.buyUpgrade('heroSpecial'), false, 'heroSpecial buying stops at maxLevel 20');
  eq(s.getEffectiveSkillDuration('heroSpecial'), 16, 'heroSpecial lv20 lasts 16 s');
  for (let lv = 1; lv <= 20; lv++) {
    ok(s.buyUpgrade('ironSpider'), `ironSpider level ${lv} is for sale`);
    eq(s.getEffectiveSkillDuration('ironSpider'), dur(12, lv), `ironSpider bought to lv${lv}`);
  }
  eq(s.buyUpgrade('ironSpider'), false, 'ironSpider buying stops at maxLevel 20');
  eq(s.getEffectiveSkillDuration('ironSpider'), 22, 'ironSpider lv20 lasts 22 s');
}

// ---------- 11.2 Task 2: pure onboarding scheduler + guarded seen storage ----------
// Module is imported only here; game code is unchanged. Storage and dt are injected, no DOM/bus.
{
  const { createOnboarding, giftEligible, GIFT_SKINS, SEEN_KEY } = await import('../src/ui-onboarding.js');
  const { CATALOGUE } = await import('../src/ui-onboarding-copy.js');
  ok(CATALOGUE['control.double'].text.includes('Kahraman gücün hazırsa onu, değilse çekirdekle zırhı'), 'double tap teaches hero power first, otherwise armour with a core');
  const mem = (raw) => { const m = new Map(raw === undefined ? [] : [[SEEN_KEY, raw]]); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, getItemRaw: (k) => m.get(k) }; };
  const RUN = { visible: true, running: true, intro: false, halted: false };
  const tick = (ob, ms, state = RUN) => ob.update(ms, state);

  // (1) invalid JSON / array / null / primitive / absent ⇒ empty seen
  for (const raw of ['{bad json', '[1,2]', 'null', '"str"', '123', '']) {
    const ob = createOnboarding({ storage: mem(raw) });
    eq(json(ob.seen), '{}', `invalid seen ${json(raw)} ⇒ empty`);
    eq(ob.isSeen('gap'), false, `invalid seen ${json(raw)} has no gap`);
  }
  eq(json(createOnboarding({ storage: mem() }).seen), '{}', 'absent seen key ⇒ empty');

  // (2) {gap:1,otherStage:1}: unknown key preserved on write, only catalogue keys qualify
  const st2 = mem(json({ gap: 1, otherStage: 1 }));
  const ob2 = createOnboarding({ storage: st2 });
  eq(ob2.isSeen('gap'), true, 'whitelisted gap:1 is seen');
  eq(ob2.isSeen('otherStage'), false, 'unknown key never qualifies');
  ob2.enqueue({ id: 'control.lane' }); tick(ob2, 220); tick(ob2, 1000);
  eq(ob2.isSeen('control.lane'), true, 'control.lane seen after hold');
  const saved2 = JSON.parse(st2.getItemRaw(SEEN_KEY));
  eq(saved2.otherStage, 1, 'unknown key preserved on write');
  eq(saved2.gap, 1, 'existing whitelisted key preserved');
  eq(saved2['control.lane'], 1, 'new seen key written');

  // (3) gap:0 / '1' / other non-1 values are not seen
  for (const v of [0, '1', 2, null, false]) {
    eq(createOnboarding({ storage: mem(json({ gap: v })) }).isSeen('gap'), false, `gap:${json(v)} not seen`);
  }

  // (4) setItem throws ⇒ no throw, in-memory seen still dedups
  const ob4 = createOnboarding({ storage: { getItem: () => null, setItem: () => { throw new Error('quota'); } } });
  ob4.enqueue({ id: 'control.jump' }); tick(ob4, 220); tick(ob4, 1000);
  eq(ob4.isSeen('control.jump'), true, 'in-memory seen survives failed write');
  ob4.reset();
  eq(ob4.enqueue({ id: 'control.jump' }), false, 'failed write still dedups in memory');

  // (5) duplicate active / pending ID gives one
  const ob5 = createOnboarding({ storage: mem() });
  eq(ob5.enqueue({ id: 'power.magnet' }), true, 'first enqueue accepted');
  eq(ob5.enqueue({ id: 'power.magnet' }), false, 'duplicate pending rejected');
  eq(ob5.pending.filter((p) => p.id === 'power.magnet').length, 1, 'one pending magnet');
  tick(ob5, 16);
  eq(ob5.active.id, 'power.magnet', 'magnet shown');
  eq(ob5.enqueue({ id: 'power.magnet' }), false, 'duplicate active rejected');

  // (6) A/B same priority is FIFO
  const ob6 = createOnboarding({ storage: mem() });
  ob6.enqueue({ id: 'power.sense' }); ob6.enqueue({ id: 'power.spring' });
  tick(ob6, 16);
  eq(ob6.active.id, 'power.sense', 'FIFO: A first');
  tick(ob6, 3000);
  eq(ob6.active.id, 'power.spring', 'FIFO: B after A slot');

  // (7) 9th pending applies cap8, drops worst/newest; safety never lost to flavour
  const ob7 = createOnboarding({ storage: mem() });
  for (const id of ['gift.hulk', 'gift.cap', 'gift.miles', 'special.hulk', 'special.cap', 'special.miles', 'power.flash', 'power.jet']) eq(ob7.enqueue({ id }), true, `enqueue ${id}`);
  eq(ob7.pending.length, 8, '8 pending');
  ob7.enqueue({ id: 'district.neon' });
  eq(ob7.pending.length, 8, 'cap keeps 8 pending');
  eq(ob7.pending.some((p) => p.id === 'district.neon'), false, 'worst/newest district dropped');
  const ob7b = createOnboarding({ storage: mem() });
  for (const id of ['gap', 'gift.hulk', 'gift.cap', 'gift.miles', 'special.hulk', 'special.cap', 'special.miles', 'power.flash']) ob7b.enqueue({ id });
  ob7b.enqueue({ id: 'district.neon' });
  eq(ob7b.pending.some((p) => p.id === 'gap'), true, 'safety never dropped for flavour');
  eq(ob7b.pending.length, 8, 'cap 8 with safety kept');

  // (8) safety preempts flavour; stale / passed / expired row never replays
  const ob8 = createOnboarding({ storage: mem() });
  ob8.enqueue({ id: 'power.magnet' }); tick(ob8, 16);
  eq(ob8.active.id, 'power.magnet', 'flavour showing');
  ob8.enqueue({ id: 'gap' });
  eq(ob8.active.id, 'gap', 'safety preempts flavour');
  eq(ob8.pending.some((p) => p.id === 'power.magnet'), true, 'flavour requeued while context holds');
  tick(ob8, 220); tick(ob8, 1000);
  eq(ob8.isSeen('gap'), true, 'gap seen after hold');
  ob8.reset();
  eq(ob8.enqueue({ id: 'gap' }), false, 'seen row does not replay');
  const ob8b = createOnboarding({ storage: mem() }); tick(ob8b, 0);
  eq(ob8b.enqueue({ id: 'gate', context: () => false }), false, 'passed row rejected at arrival');
  eq(ob8b.active, null, 'no caption for a passed row');
  const ob8c = createOnboarding({ storage: mem() });
  ob8c.update(0, { visible: false, running: true, intro: false, halted: false });
  ob8c.enqueue({ id: 'girder', expires: -1 });
  const pending8c = ob8c.pending;
  ob8c.update(16, RUN);
  eq(ob8c.active, null, 'expired rowWarn never replays');
  eq(ob8c.pending, pending8c, 'nonempty queue is compacted in place');
  eq(ob8c.pending.length, 0, 'compaction removes expired entries');

  // (9) non-visible / paused / intro / halted dt adds 0 and resets seen hold
  const ob9 = createOnboarding({ storage: mem() });
  ob9.enqueue({ id: 'control.lane' }); tick(ob9, 16); tick(ob9, 220); tick(ob9, 500);
  const elapsed9 = ob9.active.elapsed, clock9 = ob9.clock;
  ok(ob9.active.seenHold > 0, 'hold accumulated before freeze');
  for (const frozen of [
    { visible: false, running: true, intro: false, halted: false },
    { visible: true, running: false, intro: false, halted: false },
    { visible: true, running: true, intro: true, halted: false },
    { visible: true, running: true, intro: false, halted: true },
  ]) {
    ob9.update(1000, frozen);
    eq(ob9.active.elapsed, elapsed9, 'frozen: elapsed adds 0');
    eq(ob9.clock, clock9, 'frozen: clock adds 0');
    eq(ob9.active.seenHold, 0, 'frozen resets seen hold');
  }

  // (10) hold 999ms not seen, 1000ms seen (after 220ms entry); interrupted stays eligible
  const ob10 = createOnboarding({ storage: mem() });
  ob10.enqueue({ id: 'control.slide' }); tick(ob10, 220);
  eq(ob10.active.seenHold, 0, 'entry does not count toward seen');
  tick(ob10, 999);
  eq(ob10.isSeen('control.slide'), false, '999ms hold not seen');
  tick(ob10, 1);
  eq(ob10.isSeen('control.slide'), true, '1000ms hold seen');
  const ob10b = createOnboarding({ storage: mem() });
  ob10b.enqueue({ id: 'control.slide' }); tick(ob10b, 220); tick(ob10b, 500);
  eq(ob10b.isSeen('control.slide'), false, 'interrupted before threshold not seen');
  ob10b.reset();
  eq(ob10b.enqueue({ id: 'control.slide' }), true, 'interrupted id eligible again');

  // (11) one active only; highest priority shown, active not also pending
  const ob11 = createOnboarding({ storage: mem() });
  for (const id of ['gift.hulk', 'special.hulk', 'power.flash', 'mission.first', 'district.neon']) ob11.enqueue({ id });
  tick(ob11, 16);
  ok(ob11.active && typeof ob11.active.id === 'string', 'exactly one active item');
  eq(ob11.active.id, 'gift.hulk', 'highest priority (gift) shown first');
  eq(ob11.pending.some((p) => p.id === ob11.active.id), false, 'active is not also pending');

  // (12) Bugle first2 coalesces to power.bugle copy, marks both IDs only after hold
  const ob12 = createOnboarding({ storage: mem() });
  ob12.enqueue({ id: 'mult.first2' }); tick(ob12, 220);
  eq(ob12.active.text, CATALOGUE['power.bugle'].text, 'coalesced to power.bugle copy');
  tick(ob12, 999);
  eq(ob12.isSeen('mult.first2'), false, 'mult.first2 not seen before hold');
  eq(ob12.isSeen('power.bugle'), false, 'power.bugle not seen before hold');
  tick(ob12, 1);
  eq(ob12.isSeen('mult.first2'), true, 'mult.first2 seen after hold');
  eq(ob12.isSeen('power.bugle'), true, 'power.bugle co-marked after hold');
  const ob12b = createOnboarding({ storage: mem(json({ 'power.bugle': 1 })) });
  ob12b.enqueue({ id: 'mult.first2' }); tick(ob12b, 220);
  eq(ob12b.active.text, CATALOGUE['mult.first2'].text, 'own copy when bugle already seen');

  // (13) missionSet same frame wins over missionDone; first-mission ID not lost
  const ob13 = createOnboarding({ storage: mem() });
  ob13.enqueue({ id: 'mission.first' }); ob13.enqueue({ id: 'mission.set' }); tick(ob13, 16);
  eq(ob13.active.id, 'mission.set', 'set banner wins same frame');
  eq(ob13.pending.some((p) => p.id === 'mission.first'), false, 'first-mission removed');
  eq(ob13.isSeen('mission.first'), false, 'first-mission not marked');
  ob13.reset();
  eq(ob13.enqueue({ id: 'mission.first' }), true, 'first-mission ID not lost');
  const ob13b = createOnboarding({ storage: mem() });
  ob13b.enqueue({ id: 'mission.first' }); tick(ob13b, 16);
  ob13b.enqueue({ id: 'mission.set' });
  eq(ob13b.active.id, 'mission.set', 'set supersedes active first-mission');
  eq(ob13b.isSeen('mission.first'), false, 'superseded first-mission eligible');

  // (14) quiet / special launch produces no control lesson
  const ob14 = createOnboarding({ storage: mem() });
  eq(ob14.enqueue({ id: 'control.jump', quiet: true }), false, 'quiet launch teaches no control');
  eq(ob14.enqueue({ id: 'control.jump', specialActive: true }), false, 'special launch teaches no control');
  eq(ob14.enqueue({ id: 'control.jump' }), true, 'normal jump teaches control');

  // (15) max 4 ordinary new hints per run; safety / refill / gift exempt; budget resets per run
  const ob15 = createOnboarding({ storage: mem() });
  for (const id of ['control.lane', 'control.jump', 'control.slide', 'control.web']) eq(ob15.enqueue({ id }), true, `ordinary ${id} accepted`);
  eq(ob15.enqueue({ id: 'control.double' }), false, '5th ordinary hint capped');
  eq(ob15.enqueue({ id: 'control.pause' }), false, '6th ordinary hint capped');
  eq(ob15.enqueue({ id: 'gap' }), true, 'safety exempt from ordinary cap');
  eq(ob15.enqueue({ id: 'charge.empty' }), true, 'refill exempt from ordinary cap');
  eq(ob15.enqueue({ id: 'gift.hulk' }), true, 'gift not ordinary-capped');
  ob15.reset();
  eq(ob15.enqueue({ id: 'control.double' }), true, 'ordinary budget resets per run');

  // (16) refill 6000ms throttle (measured after the slot ends, independent of active dedup)
  const ob16 = createOnboarding({ storage: mem() }); tick(ob16, 0);
  eq(ob16.enqueue({ id: 'charge.empty' }), true, 'first refill accepted');
  tick(ob16, 3000);
  eq(ob16.active, null, 'refill slot done');
  eq(ob16.enqueue({ id: 'charge.empty' }), false, 'repeat within 6000ms throttled');
  tick(ob16, 3000);
  eq(ob16.enqueue({ id: 'charge.empty' }), true, 'refill allowed after 6000ms');

  // (17) gift / availability / special declared priority 2; ordinary controls 3
  for (const s of GIFT_SKINS) eq(CATALOGUE['gift.' + s].priority, 2, `gift.${s} priority 2`);
  eq(CATALOGUE['power.flash'].priority, 2, 'flash availability priority 2');
  eq(CATALOGUE['power.jet'].priority, 2, 'jet availability priority 2');
  eq(CATALOGUE['special.miles'].priority, 2, 'special activation priority 2');
  eq(CATALOGUE['control.lane'].priority, 3, 'ordinary control priority 3');
  eq(CATALOGUE['control.jump'].priority, 3, 'ordinary control priority 3');
  eq(Object.keys(CATALOGUE).length, 49, 'complete catalogue: 49 ids');

  // gift eligibility predicate consumed by task 3
  eq(json(GIFT_SKINS), json(['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther']), '8 gift skins');
  for (const s of GIFT_SKINS) eq(giftEligible(s, {}), true, `${s} eligible when unclaimed`);
  for (const s of GIFT_SKINS) eq(giftEligible(s, { [s]: 1 }), false, `${s} not eligible when claimed`);
  for (const c of ['spider', 'gwen', 'mcu']) eq(giftEligible(c, {}), false, `costume ${c} never gifted`);
  eq(giftEligible('hulk', { cap: 1 }), true, 'per-skin independent');
}

// ---------- 11.2 Task 3: first-run gifts + bank-preserving transfer ----------
// applyStartGrants is the start-listener body, exported so each case runs on ONE controlled
// instance; the shared bus already carries many shop 'start' listeners from Task 1's loads.
{
  const { readGifts, GIFT_KEY, GIFT_SKINS } = await import('../src/ui-onboarding.js');
  let n3 = 0;
  const seed3 = (bank, giftsRaw) => {
    store.set('orumcek_kosusu_save', json({ totalCoins: 0, upgrades: {}, bankedHeroCharge: bank, jetStarts: 0, flashBoosters: 0 }));
    if (giftsRaw === undefined) store.delete(GIFT_KEY); else store.set(GIFT_KEY, giftsRaw);
  };
  const fresh = async (bank = 0, giftsRaw) => { seed3(bank, giftsRaw); return import(`../src/shop.js?t3=${++n3}`); };
  const st = () => ({ webCharges: 0 });

  // readGifts: guarded shape, preserves unknown keys, null storage and bad JSON ⇒ empty
  eq(json(readGifts(null)), '{}', 'readGifts(null) ⇒ empty');
  for (const raw of ['{bad', '[1,2]', 'null', '"s"', '7', '']) eq(json(readGifts({ getItem: () => raw })), '{}', `readGifts invalid ${json(raw)} ⇒ empty`);
  eq(json(readGifts({ getItem: () => json({ hulk: 1, futureHero: 1 }) })), json({ hulk: 1, futureHero: 1 }), 'readGifts preserves unknown keys');
  eq(json(readGifts({ getItem: () => { throw new Error('blocked'); } })), '{}', 'readGifts swallows a blocked read');

  // (1) all 8 heroes: first start +1, restart 0, per-skin independent on one save
  {
    const s = await fresh(0);
    const state = st();
    for (const skin of GIFT_SKINS) {
      state.webCharges = 0;
      s.applyStartGrants(state, skin);
      eq(state.webCharges, 1, `${skin} first start grants +1`);
      eq(state.heroGift, skin, `${skin} gift result set`);
    }
    for (const skin of GIFT_SKINS) {
      state.webCharges = 0;
      s.applyStartGrants(state, skin);
      eq(state.webCharges, 0, `${skin} restart grants 0 (already claimed)`);
      eq(state.heroGift, null, `${skin} gift result cleared every start`);
    }
  }

  // (2) costumes never gift and never write a claim
  {
    const s = await fresh(0);
    const state = st();
    for (const c of ['spider', 'gwen', 'mcu']) {
      state.webCharges = 0;
      s.applyStartGrants(state, c);
      eq(state.webCharges, 0, `costume ${c} gets no gift`);
      eq(state.heroGift, null, `costume ${c} has no gift result`);
    }
    eq(store.get(GIFT_KEY), undefined, 'costumes never write a claim');
  }

  // (3) Raimi first bank2 ⇒ charges2 / bank1 (gift 1 + transfer 1, cap 2)
  {
    const s = await fresh(2);
    const state = st();
    s.applyStartGrants(state, 'raimi');
    eq(state.webCharges, 2, 'Raimi first start: gift 1 + bank 1 = cap 2');
    eq(s.getPlayerData().bankedHeroCharge, 1, 'Raimi bank decremented by the amount transferred (2→1)');
  }

  // (4) Hulk first bank1 ⇒ charges1 / bank1; next run bank1 ⇒ charges1 / bank0
  {
    const s = await fresh(1);
    const state = st();
    s.applyStartGrants(state, 'hulk');
    eq(state.webCharges, 1, 'Hulk first run: gift fills cap 1');
    eq(s.getPlayerData().bankedHeroCharge, 1, 'Hulk first run: bank preserved (gift already filled cap)');
    state.webCharges = 0;                       // _resetRun before the next start
    s.applyStartGrants(state, 'hulk');
    eq(state.webCharges, 1, 'Hulk next run: bank 1 transfers to cap 1');
    eq(s.getPlayerData().bankedHeroCharge, 0, 'Hulk next run: bank drained by the transfer');
    eq(state.heroGift, null, 'Hulk next run: no gift result');
  }

  // (5) paid stock above the current hero cap is preserved (costume save bank3 → hulk cap1)
  {
    const s = await fresh(3);
    const state = st();
    s.applyStartGrants(state, 'hulk');
    eq(state.webCharges, 1, 'hulk reaches cap 1 from the gift');
    eq(s.getPlayerData().bankedHeroCharge, 3, 'paid bank 3 preserved above hero cap 1');
  }

  // (6) costume bank still transfers fully (no gift): bank3 → spider cap3
  {
    const s = await fresh(3);
    const state = st();
    s.applyStartGrants(state, 'spider');
    eq(state.webCharges, 3, 'costume bank 3 transfers fully to cap 3');
    eq(s.getPlayerData().bankedHeroCharge, 0, 'costume bank drained');
    eq(state.heroGift, null, 'costume has no gift result');
  }

  // (7) corrupt gift storage never crashes and still grants the first gift
  for (const raw of ['{bad', '[1,2]', 'null', '"s"', '7', '']) {
    const s = await fresh(0, raw);
    const state = st();
    s.applyStartGrants(state, 'miles');
    eq(state.webCharges, 1, `corrupt gifts ${json(raw)} ⇒ empty claims, miles still gifted`);
  }

  // (8) blocked storage: no crash, in-page repeat does not duplicate
  {
    const realLS = globalThis.localStorage;
    globalThis.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    try {
      const s = await import(`../src/shop.js?t3=${++n3}`);
      const state = st();
      s.applyStartGrants(state, 'cap');
      eq(state.webCharges, 1, 'blocked storage: gift granted in memory');
      state.webCharges = 0;
      s.applyStartGrants(state, 'cap');
      eq(state.webCharges, 0, 'blocked storage: in-page repeat does not duplicate');
    } finally {
      globalThis.localStorage = realLS;
    }
  }

  // (9) reload saved claims grants 0; an unclaimed hero on the same save still gifts
  {
    const s = await fresh(0, json({ miles: 1, kitty: 1 }));
    const state = st();
    s.applyStartGrants(state, 'miles');
    eq(state.webCharges, 0, 'reloaded claim: miles grants 0');
    s.applyStartGrants(state, 'kitty');
    eq(state.webCharges, 0, 'reloaded claim: kitty grants 0');
    state.webCharges = 0;
    s.applyStartGrants(state, 'batman');
    eq(state.webCharges, 1, 'unclaimed batman still gifts alongside saved claims');
  }

  // (10) intro skip / abandon does not refund the charge or the claim
  {
    const s = await fresh(0);
    const state = st();
    s.applyStartGrants(state, 'ironman');       // grant + claim happen at start, before the intro
    eq(state.webCharges, 1, 'ironman gifted at start');
    const claimed = store.get(GIFT_KEY);
    eq(state.webCharges, 1, 'intro skip does not refund the charge');
    eq(store.get(GIFT_KEY), claimed, 'intro abandon does not refund the claim');
    state.webCharges = 0;
    s.applyStartGrants(state, 'ironman');
    eq(state.webCharges, 0, 'claim persists after the intro lifecycle');
  }

  // (11) pause / resume / menu emit other events: they grant 0 and keep the result; only start clears it
  {
    const s = await fresh(0);
    const state = st();
    s.applyStartGrants(state, 'panther');
    eq(state.webCharges, 1, 'panther gifted at start');
    const realWin = globalThis.window, realDoc = globalThis.document;
    globalThis.window = { game: { state, skin: 'panther' } };
    globalThis.document = { hidden: false };
    try {
      emit('pause'); emit('resume'); emit('menu');
      eq(state.webCharges, 1, 'pause/resume/menu grant 0');
      eq(state.heroGift, 'panther', 'pause/resume/menu keep the gift result');
    } finally {
      if (realWin === undefined) delete globalThis.window; else globalThis.window = realWin;
      if (realDoc === undefined) delete globalThis.document; else globalThis.document = realDoc;
    }
    state.webCharges = 0;
    s.applyStartGrants(state, 'panther');
    eq(state.heroGift, null, 'only a new start clears the gift result');
    eq(state.webCharges, 0, 'panther restart grants 0');
  }
}

// ---------- Owner decision: full-frame rendering, HEAD top HUD and retained action clocks ----------
{
  const L = await import('../src/hud-layout.js');
  // refresh/refill raises max: the fraction never exceeds 1; t<=0 hides
  const g = { max: 1, prev: 0 };
  eq(L.timerFraction(g, 5), 1, 'switch-on = 100%'); eq(L.timerFraction(g, 2.5), 0.5, 'half left');
  eq(L.timerFraction(g, 8), 1, 'refill above max stays 1'); eq(g.max, 8, 'refill raises max');
  ok(L.timerFraction(g, 7) <= 1, 'after refill <= 1'); eq(L.timerFraction(g, 0), 0, 't=0 hides'); eq(L.timerFraction(g, -1), 0, 't<0 hides');
  eq(L.timerFraction(g, 3), 1, 'next activation restarts at 100%');

  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  ok(!/bandHeight|runViewport|runFramed|view\.height/.test(main), 'no band framing or reduced camera height');
  ok(main.includes('cameraRig.resize(vw, vh)'), 'camera resizes to full window');
  ok(main.includes('renderer.setViewport(0, 0, vw, vh)'), 'render covers full window');
  ok(!main.includes('setScissor(0, 0'), 'no bottom road scissor');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['h-score','h-coins','h-mult','h-pause','h-sense','h-magnet','h-bugle','h-spring','h-swing','h-decoy','h-wall','h-tracer','h-ironbar','h-iron-top','h-web-top']) ok(html.includes('id="'+id+'"'), 'HEAD top element '+id);
  ok(!/hud-band|id="h-more"|id="h-powers"/.test(html), 'no band, ring row or overflow token');
  for (const id of ['h-flash','h-repulsor','h-iron','h-web','h-gift','p-powers']) ok(html.includes('id="'+id+'"'), 'retained dock/pause '+id);
}

// ---------- 11.2 Task 5: ability button truth mapping (active > blocked > empty > ready) ----------
{
  const { pillState, pillView, pillTap, ABILITY, GIFT_SKINS } = await import('../src/ui-onboarding.js');
  eq(pillState({ active: true, locked: false, charges: 0 }), 'active', 'active + charges0 ⇒ active');
  eq(pillState({ active: true, locked: true, charges: 0 }), 'active', 'active beats a lock');
  eq(pillState({ active: false, locked: true, charges: 1 }), 'blocked', 'locked + charges1 ⇒ blocked');
  eq(pillState({ active: false, locked: true, charges: 0 }), 'blocked', 'locked + charges0 stays blocked, not empty');
  eq(pillState({ active: false, locked: false, charges: 0 }), 'empty', 'unlocked0 ⇒ empty');
  eq(pillState({ active: false, locked: false, charges: 1 }), 'ready', 'unlocked1 ⇒ ready');
  const SHORT = { hulk: 'HULK EZER', cap: 'KALKAN', miles: 'VENOM GÜCÜ', kitty: 'UÇAN KALP', batman: 'PELERİN', raimi: 'MANCINIK', ironman: 'TEK IŞIN', panther: 'VİBRANYUM' };
  eq(GIFT_SKINS.length, 8, 'eight hero modes');
  for (const skin of GIFT_SKINS) {
    const cap = skin === 'raimi' ? 2 : 1;
    eq(ABILITY[skin][0], SHORT[skin], `${skin} one-line label`);
    const base = { skin, active: false, zipping: false, locked: false, charges: cap, cap, remaining: 0, touch: true };
    const r = pillView(base);
    eq(r.state, 'ready', `${skin} ready`); eq(r.costume, false, `${skin} is not a costume`);
    eq(r.count, `${cap} / ${cap} · DOKUN`, `${skin} ready count cap ${cap}`);
    eq(r.aria, `${ABILITY[skin][1]}, ${cap} şarj. Kullan.`, `${skin} ready aria`);
    eq(pillView({ ...base, touch: false }).count, `${cap} / ${cap} · E`, `${skin} desktop helper E`);
    const a = pillView({ ...base, active: true, charges: 0, remaining: 4.2 });
    eq(a.state, 'active', `${skin} active with 0 stock`); eq(a.count, 'AKTİF · 5 sn', `${skin} active ceil seconds`);
    eq(a.aria, 'Yetenek aktif, 5 saniye kaldı', `${skin} active aria`);
    const b = pillView({ ...base, locked: true, charges: 1 });
    eq(b.state, 'blocked', `${skin} blocked`); eq(b.count, `BİRAZDAN · 1 / ${cap}`, `${skin} blocked keeps count`); eq(b.aria, 'Şimdi kullanılamıyor', `${skin} blocked aria`);
    const e = pillView({ ...base, charges: 0 });
    eq(e.state, 'empty', `${skin} empty`); eq(e.count, `0 / ${cap}`, `${skin} empty count`);
    eq(e.aria, 'Şarj yok. Yoldan kartuş al veya marketten 75 altına doldur.', `${skin} empty aria`);
    eq(pillView({ ...base, zipping: true }).state, 'ready', `${skin}: a hero is never active from a zip flag`);
  }
  for (const skin of ['spider', 'gwen', 'mcu']) {
    const base = { skin, active: false, zipping: false, locked: false, charges: 3, cap: 3, remaining: 0, touch: true };
    const r = pillView(base);
    eq(r.costume, true, `${skin} costume`); eq(r.short, 'AĞ', `${skin} label AĞ`); eq(r.count, '3 / 3 · DOKUN', `${skin} cap 3`);
    const z = pillView({ ...base, zipping: true, remaining: 7 });
    eq(z.state, 'active', `${skin} zip active`); eq(z.count, 'AĞDA', `${skin} zip label AĞDA`);
    ok(!/\d+\s*sn/.test(z.count) && !/saniye/.test(z.aria), `${skin} zip invents no seconds`);
    eq(pillView({ ...base, active: true }).state, 'ready', `${skin}: hero active flag does not apply to a costume`);
    eq(pillView({ ...base, charges: 0 }).state, 'empty', `${skin} empty`);
  }
  for (const cap of [1, 2, 3]) eq(pillView({ skin: cap === 3 ? 'spider' : cap === 2 ? 'raimi' : 'hulk', charges: cap - 1, cap, touch: true }).count.split(' · ')[0], `${cap - 1} / ${cap}`, `cap ${cap} count`);
  // tap routing: only ready spends; empty explains, never spends
  eq(pillTap('ready'), 'use', 'ready tap uses'); eq(pillTap('empty'), 'explain', 'empty tap explains');
  ok(pillTap('empty') !== 'use', 'empty tap cannot call use/spend');
  eq(pillTap('active'), 'none', 'no second use while active'); eq(pillTap('blocked'), 'none', 'blocked spends nothing'); eq(pillTap(null), 'none', 'unpainted button does nothing');
}

// ---------- 11.2 Task 6: scheduler additions used by the shell adapters ----------
{
  const { createOnboarding, TIMING } = await import('../src/ui-onboarding.js');
  eq(json(TIMING), json({ ENTRY: 220, HOLD: 2500, EXIT: 160, GAP: 120 }), 'shell timing 220/2500/160/120');
  const mk = () => {
    const mem = new Map();
    const ob = createOnboarding({ storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) } });
    ob.update(0, { visible: true, running: true, intro: false, halted: false });
    return { ob, mem };
  };
  // combined flash + jet stock caption marks both ids, only after the 1000 ms hold
  {
    const { ob } = mk();
    ok(ob.enqueue({ id: 'power.flash', also: ['power.jet'], text: 'KOŞU BAŞI FIRSATI! / Flaş çarpanı artırır; jet ileri uçurur.', expires: 7000 }), 'combined stock enqueued');
    eq(json(ob.active.seenIds), json(['power.flash', 'power.jet']), 'combined caption carries both ids');
    ob.update(220 + 999, ob.state);
    ok(!ob.isSeen('power.flash') && !ob.isSeen('power.jet'), 'not seen before the hold threshold');
    ob.update(1, ob.state);
    ok(ob.isSeen('power.flash') && ob.isSeen('power.jet'), 'both ids marked after hold');
  }
  // a stock item still pending at its 7 s expiry is dropped, never shown late
  {
    const { ob } = mk();
    ob.enqueue({ id: 'venom' });                       // a long safety item holds the shell
    ob.enqueue({ id: 'power.jet', expires: ob.clock + 7000 });
    for (let i = 0; i < 110; i++) { ob.update(100, ob.state); if (ob.active && ob.active.id === 'venom' && i < 70) ob.active.elapsed = 0; }
    ok(!(ob.active && ob.active.id === 'power.jet') && !ob.pending.some((p) => p.id === 'power.jet'), 'expired stock window never replays');
  }
  // an active caption whose effect ended leaves at once (short Iron Man special), never shown as still active
  {
    const { ob } = mk();
    let on = true;
    ob.enqueue({ id: 'special.ironman', context: () => on });
    ob.update(500, ob.state);
    eq(ob.active && ob.active.id, 'special.ironman', 'special caption showing');
    on = false;
    ob.update(16, ob.state);
    ok(!ob.active || ob.active.id !== 'special.ironman', 'ended special caption is dropped');
  }
  // repeat mission toast and repeat set use the same supersede rule as the first-time pair
  {
    const { ob } = mk();
    ob.update(0, { visible: true, running: true, intro: false, halted: false });
    ob.enqueue({ id: 'venom' });
    ob.enqueue({ id: 'mission.again', text: 'GÖREV TAMAM! / Üç rozete doğru bir adım daha.', priority: 4 });
    ok(ob.pending.some((p) => p.id === 'mission.again'), 'repeat toast queued');
    ob.enqueue({ id: 'mission.again', text: 'GÖREV TAMAM! / Üç rozete doğru bir adım daha.', priority: 4 });
    eq(ob.pending.filter((p) => p.id === 'mission.again').length, 1, 'simultaneous completions collapse into one');
    ob.enqueue({ id: 'mission.setAgain', text: 'SET TAMAM! / Kalıcı çarpanın artık ×4!', priority: 4 });
    ok(!ob.pending.some((p) => p.id === 'mission.again') && ob.pending.some((p) => p.id === 'mission.setAgain'), 'repeat set supersedes the repeat toast');
    eq(ob.pending.find((p) => p.id === 'mission.setAgain').firstTime, false, 'repeats are not first-time lessons');
  }
}

// 11.2 task 7: cover tracks and the original, unique UI anchors.
{
  const css = (await readFile(new URL('../ui.css', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const rule = sel => css.match(new RegExp('^' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}', 'm'))?.[1] || '';
  const px = (sel, prop) => Number(rule(sel).match(new RegExp('(?:^|[;\\s])' + prop + ':\\s*(\\d+)px'))?.[1]);
  const dimensions = (sel, prop) => [...rule(sel).match(new RegExp('(?:^|[;\\s])' + prop + ':\\s*([^;]+)'))[1].matchAll(/(\d+)px/g)].map(m => Number(m[1]));
  const play = '#ui #scr-menu .menu-card .btn.big', tiles = '#ui #scr-menu .menu-tiles .btn';
  ok(px(play, 'height') >= 72 && px(play, 'min-height') >= 72, 'OYNA stays at least 72px tall');
  ok(px(tiles, 'height') >= 56 && px(tiles, 'min-height') >= 56, 'menu tiles stay at least 56px tall');
  const nameTracks = [...rule('#ui #scr-menu .namebox').matchAll(/(\d+)px/g)].map(m => Number(m[1]));
  eq(nameTracks.reduce((a, b) => a + b, 0), Number(rule('#ui #scr-menu .menu-card').match(/grid-template-rows: (\d+)px/)[1]), 'name label, gap and touch target fit the name track');
  ok(rule('#ui #scr-menu .menu-layout').includes('minmax(96px, 1fr)'), 'hero keeps a minimum preview track as the menu grows');
  const landscape = css.slice(css.indexOf('@media (orientation: landscape) and (max-height: 500px)'));
  const columns = landscape.match(/grid-template-columns: minmax\((\d+)px, 1fr\) minmax\((\d+)px, \d+px\) (\d+)px/);
  const fitPadding = dimensions('#ui .fit-screen', 'padding');
  ok(columns && columns.slice(1).reduce((n, v) => n + Number(v), 0) + 2 * Number(landscape.match(/grid-template-rows: minmax\(0, 1fr\); gap: (\d+)px/)[1]) <= 740 - fitPadding[1] - fitPadding[3], 'landscape minimum columns and gaps fit');
  ok(px(tiles, 'height') >= px(tiles, 'font-size') * 1.2 + 8, 'menu help text fits its tile');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  eq(new Set(ids).size, ids.length, 'all original and new IDs unique');
  for (const id of ['m-ms-title', 'm-ms-list', 'm-name', 'b-play', 'b-help']) ok(ids.includes(id), `original ${id} retained`);
  // Task 8: keep usable badges/buttons and readable text, while upgrades can scroll.
  ok(px('#ui .item-icon', 'width') >= 56 && px('#ui .item-icon', 'height') >= 56, 'market icon badges stay at least 56px');
  ok(px('#ui .market-layout .price', 'height') >= 48 && px('#ui .market-layout .price', 'min-height') >= 48, 'market price targets stay at least 48px');
  const row = rule('#ui .market-row');
  const columnsPx = [...row.match(/grid-template-columns: ([^;]+)/)[1].matchAll(/(\d+)px/g)].map(m => Number(m[1]));
  const panelBorder = dimensions('#ui .market-panel', 'border')[0] * 2, panelPadding = px('#ui .market-panel', 'padding') * 2;
  const rowPadding = dimensions('#ui .market-row', 'padding'), rowBorder = dimensions('#ui .market-row', 'border')[0] * 2;
  const textWidth = 360 - fitPadding[1] - fitPadding[3] - panelBorder - panelPadding - rowBorder - rowPadding[1] - rowPadding[3] - columnsPx.reduce((a, b) => a + b, 0) - 2 * px('#ui .market-row', 'gap');
  ok(textWidth >= 100, '360px market leaves readable item text');
  const panelHeight = 740 - fitPadding[0] - fitPadding[2] - dimensions('#ui .market-layout', 'grid-template-rows').reduce((a, b) => a + b, 0) - 4 * px('#ui .market-layout', 'gap');
  const sarf = 4 * px('#ui .market-row', 'min-height') + 3 * px('#ui .market-rows', 'gap') + panelBorder + panelPadding;
  const upgrades = 10 * px('#ui #mk-panel-upgrade .market-row', 'min-height') + 9 * px('#ui .market-rows', 'gap') + panelBorder + panelPadding;
  ok(sarf <= panelHeight, 'four consumables fit the CSS-sized panel');
  ok(upgrades > panelHeight && /overflow-y: auto/.test(rule('#ui .market-panel')), 'ten upgrades deliberately scroll');
}

// 11.2 task 10: the complete roster fits without turning tokens into cards.
{
  const inner = 336 - 6 - 24, cell = (inner - 3 * 7) / 4;
  eq(inner, 306, '360 token inner width'); eq(cell, 71.25, '360 cell'); ok(cell >= 44, '44px touch');
  eq(4 * cell + 3 * 7, 306, 'four columns fit'); eq(3 * 68 + 2 * 7, 218, 'three rows fit');
  eq(6 + 24 + 24 + 16 + 218 + 44, 332, 'sheet height');
  eq((424 - 6 - 24 - 21) / 4, 93.25, '490 cell');
  eq(360 - 6 - 16, 338, 'landscape inner');
  eq(336 - 6 - 16 - 24 - 16 - 44, 230, 'landscape grid');
  ok((230 - 12) / 3 >= 60, 'landscape rows >=60');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const tokens = [...html.matchAll(/<button[^>]*data-skin="([^"]+)"[^>]*>/g)];
  eq(tokens.length, 11, 'eleven tokens'); eq(new Set(tokens.map(t => t[1])).size, 11, 'unique skins');
  eq(tokens.filter(t => t[0].includes('data-costume="true"')).map(t => t[1]).join(','), 'spider,gwen,mcu', 'only three costumes');
  ok(tokens.every(t => !/disabled|data-lock/.test(t[0])), 'no character lock');
}

// 11.2 task 11: page and gesture predicates used by the actual comic handlers.
{
  const { helpPageIndex, helpSwipeStep } = await import('../src/ui-onboarding.js');
  for (const [input, expected] of [[-2, 0], [0, 0], [1, 1], [3, 3], [5, 3]]) eq(helpPageIndex(input), expected, 'comic clamp');
  eq(helpSwipeStep(-39, 0), 0, '39px ignored'); eq(helpSwipeStep(-40, 0), 0, '40px ignored');
  eq(helpSwipeStep(-41, 0), 1, '41px next'); eq(helpSwipeStep(41, 0), -1, '41px back');
  eq(helpSwipeStep(-41, 40), 0, 'vertical ignored'); eq(helpSwipeStep(56, 40), 0, 'strict axis ratio');
  eq(helpPageIndex(2 + helpSwipeStep(-500, 0)), 3, 'one long gesture one step');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const help = html.slice(html.indexOf('id="scr-help"'), html.indexOf('id="scr-pause"'));
  eq((help.match(/class="comic-page paper"/g) || []).length, 4, 'four pages only');
  eq((help.match(/data-page="/g) || []).length, 4, 'four dot buttons');
  for (const power of ['magnet', 'bugle', 'sense', 'spring', 'swing', 'wall', 'decoy', 'tracer', 'web', 'ironSpider']) ok(help.includes(`data-help-power="${power}"`), `comic draws existing ${power}`);
  ok(!/<img|href="#i-(magnet|sense|mask|tracer|bolt)"/.test(help), 'no images or approval-only symbols');
  ok(help.includes('Özel gücü olan her kahramana 1 şarj.') && help.includes('Klasik kostümlerde düğme ağ atar.'), 'honest gift and costume copy');
}

// 11.2 task 12: active as well as pending warnings obey the deadline and live district context.
{
  const { createOnboarding } = await import('../src/ui-onboarding.js');
  const mem = new Map([['spidey.seen', JSON.stringify({gap:1,otherStage:1})]]);
  const storage = {getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
  const run = {visible:true,running:true,intro:false,halted:false};
  const ob = createOnboarding({storage}); ob.update(0,run);
  eq(ob.enqueue({id:'gap'}),false,'legacy gap suppresses caption');
  for (const id of ['gate','girder']) {
    ob.reset(); ob.seen = {}; ob.update(0,run); ob.enqueue({id,open:2});
    eq(ob.active.open,2,'girder open retained');
    ob.update(2399,run); eq(ob.active.id,id,'warning live at2399');
    ob.update(1,run); eq(ob.active,null,'warning expired at2400 even when active');
  }
  ob.reset(); ob.seen={}; let district='midtown';
  ob.enqueue({id:'district.midtown',context:()=>district==='midtown'});
  ob.update(16,run); eq(ob.active.id,'district.midtown','enabled district');
  district='bridge'; ob.update(16,run); eq(ob.active,null,'stale active district dropped');
  ok(!ob.isSeen('district.midtown'),'stale encounter not marked');
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  eq((html.match(/id="h-caption"/g)||[]).length,1,'one caption shell');
  eq((html.match(/id="h-event-warning"/g)||[]).length,0,'no permanent event title');
  ok(!html.includes('id="ev-caption"'),'no second event caption');
  const director=await readFile(new URL('../src/road-events.js',import.meta.url),'utf8');
  ok(director.includes("kind !== 'venom'"),'11.5 gate unchanged, synthetic UI is not integrated events');
}

// Guidance flags live within the existing onboarding save, independently of legacy catalogue flags.
{
  const {createOnboarding, GUIDANCE_IDS} = await import('../src/ui-onboarding.js');
  const run = {visible:true,running:true,intro:false,halted:false};
  for (const invalid of [null, [], '1', 1, true, {'control.lane':'1'}, {'control.lane':true}]) {
    let saved = JSON.stringify({otherStage:1, 'control.lane':1, guidance:invalid});
    const storage = {getItem:()=>saved, setItem:(k,v)=>saved=v};
    const ob = createOnboarding({storage,guidanceOnly:true}); ob.update(0,run);
    ok(!ob.isSeen('control.lane'),'invalid or missing guidance flag is unseen');
    for (const id of GUIDANCE_IDS) {
      ob.reset(); ob.update(0,run);
      ok(ob.enqueue({id,firstTime:true,text:'lesson'}),id+' first guidance'); ob.update(16,run);
      ok(ob.isSeen(id),id+' marked when displayed');
      ob.reset(); ok(!ob.enqueue({id,firstTime:true}),id+' never repeats in next run');
    }
    const reloaded = createOnboarding({storage,guidanceOnly:true});
    for (const id of GUIDANCE_IDS) ok(reloaded.isSeen(id),id+' survives reload');
    eq(JSON.parse(saved).otherStage,1,'unknown onboarding keys preserved');
    for (const id of ['power.magnet','special.hulk','charge.empty','gift.hulk','mission.first','mission.set','mult.first2','district.bridge','venom','event.reward','gap','control.pause']) eq(reloaded.enqueue({id}),false,id+' cannot use guidance shell');
  }
  const blocked = createOnboarding({storage:{getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}},guidanceOnly:true});
  blocked.update(0,run); blocked.enqueue({id:'control.lane'}); blocked.update(16,run); blocked.reset();
  eq(blocked.enqueue({id:'control.lane'}),false,'blocked storage keeps in-page guidance dedup');

  const exhausted = createOnboarding({storage:{getItem:()=>json({guidance:Object.fromEntries(GUIDANCE_IDS.map(id=>[id,1]))})},guidanceOnly:true});
  for (const id of GUIDANCE_IDS) eq(exhausted.enqueue({id}),false,id+' already exhausted');
  const pending = exhausted.pending, filter = Array.prototype.filter;
  let filterCalls = 0;
  Array.prototype.filter = function (...args) { filterCalls++; return filter.apply(this,args); };
  try {
    for (let frame = 0; frame < 600; frame++) exhausted.update(1000/60,run);
    eq(exhausted.pending,pending,'600 exhausted-guidance frames keep the same queue array');
    eq(filterCalls,0,'600 exhausted-guidance frames never call filter');
    eq(exhausted.active,null,'exhausted guidance stays idle');
  } finally { Array.prototype.filter = filter; }
}

// ff62388 saves retain their open set even after the mission pool expands.
{
  const source = (await readFile(new URL('../src/missions.js', import.meta.url), 'utf8'))
    .replace(/^import .*$/gm, '').replace(/export /g, '');
  const oldSave = { set: 1, level: 0, items: [
    { id: 'decoy', goal: 1, progress: 1, done: true },
    { id: 'sense', goal: 4, progress: 3, done: false },
    { id: 'swing', goal: 2, progress: 1, done: false },
  ] };
  let saved = json(oldSave);
  const storage = { getItem: () => saved, setItem: (key, value) => { eq(key, KEY, 'mission persist uses the existing save key'); saved = value; } };
  const reload = () => runInNewContext(source + '\n({ missions, events });', {
    localStorage: storage, createRng, pendingRun: () => null, initAlbum() {}, commitAlbum() {}, events: new EventTarget(), emit() {}, game: { mult: {}, addSystem() {} },
  });
  ok(json(oldSave.items) !== json(ms.makeSet(1)), 'old fixture differs from the expanded selection');
  const loaded = reload();
  eq(json(loaded.missions), json(oldSave), 'old completed and partial missions survive load unchanged');
  loaded.events.dispatchEvent(new Event('pause'));
  eq(saved, json(oldSave), 'persist keeps the old open set unchanged');
  eq(json(reload().missions), json(oldSave), 'reload keeps the old open set unchanged');

  const valid = { set: 3, level: 2, items: ms.makeSet(3) };
  for (const corrupt of [
    s => { s.items.pop(); },
    s => { s.items[1] = { ...s.items[0] }; },
    s => { s.items[0].id = 'unknown'; },
    s => { s.items[0].goal++; },
    s => { s.items[0].goal = String(s.items[0].goal); },
  ]) {
    const bad = JSON.parse(json(valid)); corrupt(bad); saved = json(bad);
    eq(json(reload().missions), json(valid), 'invalid mission records still regenerate at the earned set/level');
  }
  for (const progress of [-1, 'NaN', 'Infinity']) {
    const bad = JSON.parse(json(valid)); bad.items[0].progress = progress; saved = json(bad);
    eq(json(reload().missions), json({ set: 1, level: 0, items: ms.makeSet(1) }), 'invalid mission progress is still rejected');
  }
}

// ---------- 11.4 task 2: real modules, isolated storage/reload and one close ----------
{
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const sources = Object.fromEntries(['daily-course', 'run-results', 'shop', 'game', 'missions'].map(name =>
    [name, readFileSync(new URL(`../src/${name}.js`, import.meta.url), 'utf8')]));
  const load = (name, names, globals) => runInNewContext(sources[name].replace(/^import .*$/gm, '').replaceAll('export ', '')
    + `\n({${names}});`, { ...globals });
  function harness(saved = new Map(), blocked = new Set()) {
    const bus = new EventTarget(), log = [];
    const send = (name, detail = {}) => { log.push({ name, detail }); bus.dispatchEvent(new CustomEvent(name, { detail })); };
    const storage = {
      getItem(key) { if (blocked.has('read')) throw Error('blocked'); return saved.get(key) ?? null; },
      setItem(key, value) { if (blocked.has(key) || blocked.has('write')) throw Error('quota'); saved.set(key, value); },
    };
    const globals = { CONFIG, emit: send, events: bus, localStorage: storage, crypto: globalThis.crypto };
    Object.assign(globals, load('daily-course', 'createCourse,validDay,dailySeed,recordDaily,dailyStatus', globals));
    const results = load('run-results', 'beginRun,finalizeRun,pendingRun,chooseTarget,runNumber,validRunId,getRecords', globals);
    const wallet = load('shop', 'creditRun,getPlayerData,getEffectiveSkillDuration,applyStartGrants', {
      ...globals, ...results, readGifts: () => ({}), GIFT_KEY: 'spidey.gifts',
      GIFT_SKINS: ['hulk','cap','miles','kitty','batman','raimi','ironman','panther'], giftEligible: () => false,
    });
    const { game: live } = load('game', 'game', { ...globals, ...results });
    live.world = { update() {}, reset() {} };
    live.player = { update() {}, reset() {}, handleAction() { throw Error('closing input leaked'); } };
    const mission = load('missions', 'missions,makeSet,missionText', { ...globals, ...results, game: live, createRng, initAlbum() {}, commitAlbum() {} });
    return { saved, blocked, results, wallet, live, mission, log, send, bus };
  }
  const h = harness(), g = h.live;
  g.start();
  eq(g.state.runId, 'v1:1', '11.4/2: start persists monotone v1 sequence');
  eq(JSON.parse(h.saved.get('spidey.album.v1')).runSeq, 1, '11.4/2: ID durable before gameplay');
  const before = h.wallet.getPlayerData().totalCoins;
  g.pause(); g.resume(); g.pause(); g.resume();
  eq(h.wallet.getPlayerData().totalCoins, before, '11.4/2: pause/resume never credits');
  g.state.coins = 300;
  g.state.coins += 20; h.send('eventReward', { coins: 20 }); // director already adds reward to state.coins
  h.mission.missions.items = [{ id: 'scoreRun', goal: 3201, progress: 0, done: false },
    { id: 'jump', goal: 30, progress: 0, done: false }, { id: 'slide', goal: 15, progress: 0, done: false }];
  g.runMissions.begin();
  g.addSystem({ update() { g.sealDeathCause('venom'); } });
  let unwanted = 0;
  g.addSystem({ update() { unwanted++; } });
  g.update(0.1);
  const result = g.result, id = g.state.runId;
  eq(result.coins, 320, '11.4/2: coin300 plus event20 is 320');
  eq(result.score, Math.floor(g.state.distance * CONFIG.scorePerMeter) + 320 * CONFIG.coinScore, '11.4/2: includes final running-frame distance score');
  eq(result.missions.find(m => m.id === 'scoreRun').done, true, '11.4/2: missions measured after final score');
  eq(h.wallet.getPlayerData().totalCoins, before + 320, '11.4/2: T0-end pays without waiting for presentation');
  ok(g.state.runClosing && g.state.runFinalized && !g.state.lastPageReady, '11.4/2: closing/finalized/ready are distinct');
  eq(unwanted, 0, '11.4/2: later gameplay systems freeze at accepted hit');
  g.handleAction('left');
  g.chaser = { update() {} }; g.update(1);
  eq(g.result, result, '11.4/2: frozen result reused');
  eq(g.state.score, result.score, '11.4/2: closing never recalculates score');
  g.readyLastPage(); g.readyLastPage(); g.gameOver();
  h.send('gameover', { runId: id, coins: 320 });
  eq(h.wallet.getPlayerData().totalCoins, before + 320, '11.4/2: close skip gameover total320, never640');
  eq(h.log.filter(e => e.name === 'runFinalized').length, 1, '11.4/2: one runFinalized');
  eq(h.log.filter(e => e.name === 'runClosing').length, 1, '11.4/2: one runClosing');
  eq(h.log.filter(e => e.name === 'lastPageReady').length, 1, '11.4/2: one lastPageReady');
  const reloaded = harness(h.saved);
  eq(reloaded.wallet.getPlayerData().totalCoins, before + 320, '11.4/2: reload pending is idempotent');
  eq(reloaded.log.filter(e => e.name === 'runFinalized').length, 0, '11.4/2: recovery never finalizes or presents archive');
  eq(JSON.parse(h.saved.get('orumcek_kosusu_save')).lastRunCreditId, id, '11.4/2: wallet credit and ID in same JSON');
  reloaded.live.start(); eq(reloaded.live.state.runId, 'v1:2', '11.4/2: reload next identity increases');
  eq(reloaded.wallet.creditRun('v1:1', 320), false, '11.4/2: recovered older ID rejected');

  const immediate = harness(); immediate.live.start(); immediate.live.state.coins = 10;
  immediate.live.addSystem({ beforePlayer() { immediate.live.gameOver('train'); } });
  immediate.live.update(.1);
  eq(immediate.live.result.score, Math.floor(immediate.live.state.distance) + 10 * CONFIG.coinScore, '11.4/2: direct gameOver inside collision defers to end-frame score');
  ok(immediate.live.state.lastPageReady && immediate.live.state.runFinalized, '11.4/2: direct fallback becomes ready only after finalization');
  const reentrant = harness(); reentrant.live.start(); reentrant.live.sealDeathCause('train');
  // A presentation subscriber may request skip synchronously at the finalize notification.
  reentrant.bus.addEventListener('runFinalized', () => reentrant.live.readyLastPage());
  reentrant.live.chaser = { update() {} };
  reentrant.live.readyLastPage(); reentrant.live.readyLastPage();
  eq(reentrant.log.filter(e => e.name === 'runFinalized').length, 1, '11.4/2: presentation requests cannot re-finalize');
  eq(reentrant.log.filter(e => e.name === 'lastPageReady').length, 1, '11.4/2: synchronous skip inside finalize still readies once');

  const abandoned = harness();
  abandoned.mission.missions.items = [{ id:'jump',goal:30,progress:0,done:false }, { id:'slide',goal:15,progress:0,done:false }, { id:'lane',goal:25,progress:0,done:false }];
  abandoned.live.start();
  abandoned.live.state.coins = 7; abandoned.send('jump'); abandoned.live.pause(); abandoned.live.toMenu();
  const abandon = JSON.parse(abandoned.saved.get('spidey.album.v1')).pendingRun;
  eq(abandon.status, 'abandoned', '11.4/2: menu abandonment is not a finished/daily-finished run');
  eq(abandoned.log.filter(e => e.name === 'gameover').length, 0, '11.4/2: abandon counts zero finished runs');
  eq(abandoned.wallet.getPlayerData().totalCoins, 257, '11.4/2: abandon banks existing coins');
  eq(abandon.missions.find(m => m.id === 'jump')?.end, abandoned.mission.missions.items.find(m => m.id === 'jump')?.progress, '11.4/2: abandon banks mission progress');
  eq(abandon.missions.find(m => m.id === 'jump').end, 1, '11.4/2: actual counted progress retained on abandon');
  eq(JSON.parse(abandoned.saved.get('spidey.album.v1')).runSeq, 1, '11.4/2: menu is not a new run');

  for (const failure of ['spidey.album.v1', 'orumcek_kosusu_save']) {
    const x = harness(); x.live.start(); x.blocked.add(failure); x.live.state.coins = 320; x.live.gameOver('train');
    eq(x.wallet.getPlayerData().totalCoins, 570, '11.4/2: failed durable write keeps session earnings');
    x.blocked.clear();
    x.wallet.creditRun(x.live.state.runId, 320); // retry flushes the same memory ledger
    const retry = harness(x.saved);
    eq(retry.wallet.getPlayerData().totalCoins, 570, `11.4/2: ${failure} failure retry never doubles`);
  }
  const intent = new Map([['spidey.album.v1', json({ v: 1, runSeq: 8, pendingRun: { id: 'v1:8', status: 'finished', coins: 320 } })]]);
  eq(harness(intent).wallet.getPlayerData().totalCoins, 570, '11.4/2: durable pending before wallet write recovered');
  eq(harness(intent).wallet.getPlayerData().totalCoins, 570, '11.4/2: repeated recovery once');
  const missionFail = harness();
  missionFail.mission.missions.items = [{ id:'jump',goal:30,progress:0,done:false }, { id:'slide',goal:15,progress:0,done:false }, { id:'lane',goal:25,progress:0,done:false }];
  missionFail.live.start();
  missionFail.send('jump'); missionFail.blocked.add('spidey.missions'); missionFail.live.gameOver();
  const missionReload = harness(missionFail.saved);
  eq(missionReload.mission.missions.items.find(it => it.id === 'jump').progress, 1, '11.4/2: pending reconciles mission-store write failure');
  eq(harness(missionFail.saved).mission.missions.items.find(it => it.id === 'jump').progress, 1, '11.4/2: mission recovery idempotent');
  for (const coin of [null, NaN, Infinity, -10, '320', {}, undefined]) {
    const x = harness(); eq(x.wallet.creditRun('v1:1', coin), true, '11.4/2: malformed amount seals a zero credit');
    eq(x.wallet.getPlayerData().totalCoins, 250, '11.4/2: null NaN negative non-number coins zero');
  }
  for (const id of [null, '', 'v1:0', 'v1:NaN', 'v1:9007199254740992', {}, '__proto__']) {
    const x = harness(); x.wallet.creditRun(id, 320);
    x.send('runFinalized', { runId: 'v1:1', result: { id, status: 'finished', coins: 320 } });
    eq(x.wallet.getPlayerData().totalCoins, 250, '11.4/2: invalid signature or mismatched run identity pays zero');
  }
  const malformed = harness(); malformed.send('runFinalized'); malformed.send('runFinalized', null);
  eq(malformed.wallet.getPlayerData().totalCoins, 250, '11.4/2: missing/null finalize signature safe and pays zero');
  const off = harness(new Map(), new Set(['read', 'write'])); off.live.start();
  const offId = off.live.state.runId; off.live.restart();
  ok(offId.startsWith('session:') && offId !== off.live.state.runId, '11.4/2: storage off uses unique session IDs');
  const futureRaw = json({ v: 2, runSeq: 80, pendingRun: { id: 'v1:80', coins: 320 } });
  const future = harness(new Map([['spidey.album.v1', futureRaw]])); future.live.start(); future.live.gameOver();
  eq(future.saved.get('spidey.album.v1'), futureRaw, '11.4/2: unknown future version raw preserved');

  const roll = harness();
  roll.mission.missions.items = [{ id: 'jump', goal: 1, progress: 0, done: false },
    { id: 'slide', goal: 1, progress: 0, done: false }, { id: 'lane', goal: 1, progress: 0, done: false }];
  roll.live.start(); for (const name of ['jump', 'slide', 'lane']) roll.send(name);
  for (const it of roll.mission.missions.items) { it.progress = it.goal - 1; roll.send({ coinsRun:'coin', powerup:'pickup' }[it.id] || it.id); }
  roll.live.gameOver('train');
  eq(roll.live.result.missions.filter(m => m.set === 1 && m.done).length, 3, '11.4/2: rollover retains all old completed badges');
  ok(roll.live.result.missions.some(m => m.set === 2), '11.4/2: next-set snapshot also retained');
  const badges = Array.from({ length: 7 }, (_, i) => ({ set: i < 3 ? 1 : 2, id: `m${i}`, goal: 10, start: 1, end: 2, done: false }));
  const many = harness(), manyId = many.results.beginRun();
  const pages = many.results.finalizeRun({ id: manyId, status: 'finished', missions: badges });
  eq(pages.visibleMissions.length, 3, '11.4/2: at most3 visible missions');
  eq(pages.extraMissions.length, 4, '11.4/2: every additional badge remains in list');
  ok(Object.isFrozen(pages) && Object.isFrozen(pages.missions[0]), '11.4/2: immutable sealed snapshot');

  const { chooseTarget } = h.results;
  const missions = [{ set: 2, id: 'jump', goal: 10, end: 8 }, { set: 1, id: 'slide', goal: 10, end: 8 }, { set: 1, id: 'jump', goal: 10, end: 8 }];
  const covers = [{ issue: 4, title: 'BEŞ KİLOMETRE', unit: 'm', goal: 5000, progress: 3750 }, { issue: 3, title: 'ÜÇ', goal: 4, progress: 3 }];
  const target = input => chooseTarget({ missionText: h.mission.missionText, ...input });
  eq(target({ missions, covers, bestScore: 100 }).kind, 'mission', '11.4/2 checklist: mission80 precedes cover75 and record');
  eq(target({ missions }).set, 1, '11.4/2 checklist: mission tie earlier set');
  eq(target({ missions }).id, 'jump', '11.4/2 checklist: mission tie stable id');
  eq(target({ missions: missions.slice().reverse() }).id, 'jump', '11.4/2 checklist: input order irrelevant');
  eq(target({ missions: [...missions, { set:5,id:'lane',goal:10,end:9 }] }).id, 'lane', '11.4/2 checklist: greatest mission fraction precedes tie keys');
  eq(target({ missions: [{ set: 3, id: 'jump', goal: 30, end: 27 }] }).text, 'SIRADAKİ: 3 KEZ ZIPLA, BİR ROZET DAHA!', '11.4/2: exact prototype mission copy');
  eq(target({ covers }).issue, 3, '11.4/2 checklist: cover75 tie lower issue');
  eq(target({ covers: [...covers, { issue:20,goal:10,progress:9 }] }).issue, 20, '11.4/2 checklist: greatest cover fraction precedes issue tie');
  eq(target({ covers: [{ issue: 3, title: 'BEŞ KİLOMETRE', unit: 'm', goal: 5000, progress: 3720 }] }).kind, 'first', '11.4/2 checklist: under75 excluded');
  eq(target({ missions: [{ set:1,id:'jump',goal:100,end:79 }], covers: [{ issue:1,goal:100,progress:74 }], bestScore: 1000, score: 240 }).text,
    'SIRADAKİ: REKORA 761 PUAN!', '11.4/2 checklist: no eligible goal falls back to record');
  eq(target({ bestScore: 1000, score: 12840 }).text, 'SIRADAKİ: 12.841 PUANLIK YENİ SAYI!', '11.4/2 checklist: new record targets best+1');
  eq(target({ bestScore: 1000, score: 1000 }).remaining, 1, '11.4/2 checklist: tied record needs one point');
  eq(target({}).text, 'SIRADAKİ: İLK KİLOMETRE · 1.000 m!', '11.4/2 checklist: empty history first kilometre');
  eq(target({ missions: [{ set:1,id:'jump',goal:10,end:10,done:true }], covers:[{ issue:1,goal:4,progress:4,unlocked:true }] }).kind, 'first', '11.4/2 checklist: completed goals not offered');
  const savedTarget = json(result.target); g.state.score = 999999;
  eq(json(result.target), savedTarget, '11.4/2 checklist: finalize target never changes');

  for (const skin of ['hulk','cap','miles','kitty','batman','raimi','ironman','panther']) {
    for (const level of [0, 20]) {
      const fixture = { totalCoins: 10000, upgrades: { magnet:0,spiderSense:0,ironSpider:level,heroSpecial:level,bugle:0,spring:0,swing:0,decoy:0,wall:0,tracer:0 }, bankedHeroCharge: 5, jetStarts: 3, flashBoosters: 9, coverPaid: [2], unrelated: { keep: 1 } };
      const x = harness(new Map([['orumcek_kosusu_save', json(fixture)], ['spidey.iron','4'], ['orumcek_kosusu_iron_count','4']]));
      eq(x.wallet.getEffectiveSkillDuration('heroSpecial'), 6 + level * .5, `11.4/2: ${skin} old hero duration unchanged`);
      eq(x.wallet.getEffectiveSkillDuration('ironSpider'), CONFIG.iron.duration + level * .5, `11.4/2: ${skin} old armor duration unchanged`);
      x.live.start(); x.live.state.coins = 7; x.live.gameOver();
      const saved = JSON.parse(x.saved.get('orumcek_kosusu_save'));
      for (const key of ['upgrades','bankedHeroCharge','jetStarts','flashBoosters','coverPaid','unrelated']) eq(json(saved[key]), json(fixture[key]), `11.4/2: ${skin} ${key} retained`);
      const st = { webCharges: 0 }; x.wallet.applyStartGrants(st, skin);
      eq(st.webCharges, skin === 'raimi' ? 2 : 1, `11.4/2: ${skin} cap unchanged`);
      eq(x.wallet.getPlayerData().bankedHeroCharge, 5 - st.webCharges, '11.4/2: bank leftovers never lost');
      eq(x.saved.get('spidey.iron'), '4', '11.4/2: primary armor stock unchanged');
      eq(x.saved.get('orumcek_kosusu_iron_count'), '4', '11.4/2: ff62388 armor mirror unchanged');
    }
  }
  console.log('11.4 task2: finalize/reload/abandon/mission rollover/target/8-hero save assertions passed');
}

// ---------- 11.4 task 3: album trust boundary, all goals, migration and atomic rewards ----------
{
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const sources = Object.fromEntries(['album', 'shop', 'daily-course', 'run-results', 'game', 'missions'].map(name =>
    [name, readFileSync(new URL(`../src/${name}.js`, import.meta.url), 'utf8')]));
  const load = (name, names, globals) => runInNewContext(sources[name].replace(/^import .*$/gm, '').replaceAll('export ', '') + `\n({${names}});`, { ...globals });
  const ak = 'spidey.album.v1', wk = 'orumcek_kosusu_save';
  function harness(saved = new Map(), blocked = new Set()) {
    const bus = new EventTarget(), browser = new EventTarget(), doc = new EventTarget(), log = [], writes = [];
    const send = (name, detail = {}) => { log.push({ name, detail }); bus.dispatchEvent(new CustomEvent(name, { detail })); };
    const globals = { CONFIG, events: bus, emit: send, crypto: globalThis.crypto, window: browser, document: doc,
      localStorage: { getItem(k) { if (blocked.has('read')) throw Error('blocked'); return saved.get(k) ?? null; },
        setItem(k, v) { if (blocked.has(k) || blocked.has('write')) throw Error('quota'); saved.set(k, v); writes.push(k); } } };
    Object.assign(globals, load('daily-course', 'createCourse,validDay,dailySeed,recordDaily,dailyStatus', globals));
    const results = load('run-results', 'beginRun,finalizeRun,pendingRun,runNumber,validRunId,getRecords', globals);
    const wallet = load('shop', 'creditRun,creditCover,getCoverLedger,getPlayerData,buyUpgrade', { ...globals, ...results,
      readGifts: () => ({}), GIFT_KEY: 'spidey.gifts', GIFT_SKINS: [], giftEligible: () => false });
    const { game: live, DEATH_CAUSES } = load('game', 'game,DEATH_CAUSES', { ...globals, ...results });
    const album = load('album', 'COVERS,validateAlbum,mergeAlbum,coverProgress,coverEligible,getAlbum,albumStatus,updateAlbum,commitAlbum,initAlbum', { ...globals, ...results, ...wallet, DEATH_CAUSES });
    live.world = { update() {}, reset() {} }; live.player = { update() {}, reset() {} };
    const mission = load('missions', 'missions,makeSet', { ...globals, ...results, ...album, game: live, createRng });
    return { album, wallet, live, mission, saved, blocked, log, writes, send, browser, doc };
  }
  const h = harness(), a = h.album, covers = a.COVERS;
  for (const issue of [null,undefined,'1',Symbol('issue'),{},NaN,Infinity,1.1,0,21]) {
    eq(a.coverProgress(a.validateAlbum(null),issue),0,'11.4/4: direct catalogue lookup preserves invalid-issue safety');
    eq(a.coverEligible(a.validateAlbum(null),issue),false,'11.4/4: invalid issue never eligible');
  }
  eq(covers.length, 20, '11.4/3: twenty issues');
  eq(new Set(covers.map(c => c.issue)).size, 20, '11.4/3: unique issues');
  eq(new Set(covers.map(c => c.id)).size, 20, '11.4/3: unique achievement IDs');
  eq(new Set(covers.map(c => c.title)).size, 20, '11.4/3: unique titles');
  eq(covers.reduce((sum, c) => sum + c.reward, 0), 4300, '11.4/3: 13x100+4x250+2x500+1000=4300');
  for (const [reward, count] of [[100,13],[250,4],[500,2],[1000,1]]) eq(covers.filter(c => c.reward === reward).length, count, '11.4/3: reward distribution');
  eq(covers[0].reward + covers[1].reward, 200, '11.4/3: first kilometre200');
  // Match the approved prototype's title/reward/condition for every issue, without importing its demo state.
  const proto = readFileSync(new URL('../tasarim/proto/11-4-proto.js', import.meta.url), 'utf8');
  const fixture = runInNewContext(proto.slice(proto.indexOf('  const covers = ['), proto.indexOf('  const earned =')) + '\ncovers;');
  for (const c of covers) eq(json([c.title,c.reward,c.condition]), json([fixture[c.issue-1][0],fixture[c.issue-1][1],fixture[c.issue-1][5]]), `11.4/3: #${c.issue} exact approved catalogue`);
  for (const c of covers) for (const delta of [-1, 0, 1]) {
    const s = a.validateAlbum(null), n = c.goal + delta;
    if (c.field === 'districts') s.districts = ['midtown','chinatown','bridge','tunnel','neon','dawn'].slice(0,n);
    else if (c.field === 'specials') s.specials = ['hulk','cap','miles','kitty','batman','raimi','ironman','panther'].slice(0,n);
    else if (['night','ferry','dragon'].includes(c.field)) s.sights = n ? [c.field] : [];
    else s.counters[c.field] = n;
    if (c.id === 'snow') s.sights = ['snow'];
    const before = json(s);
    eq(a.coverEligible(s,c.issue), delta >= 0, `11.4/3: #${c.issue} goal${delta < 0 ? '-1' : delta ? '+1' : ''}`);
    eq(a.coverProgress(s,c.issue), Math.min(n,c.goal), `11.4/3: #${c.issue} clamped progress boundary`);
    eq(json(s), before, '11.4/3: predicates are pure');
  }
  const noSnow = a.validateAlbum({ v:1,counters:{maxSeenLap:3,bestDistanceM:20000} });
  eq(a.coverEligible(noSnow,6), false, '11.4/3: lap3 numeric threshold without visible snow never unlocks');
  eq(a.coverEligible(noSnow,5), false, '11.4/3: distance never proves visible night');
  eq(a.coverEligible(noSnow,999), false, '11.4/3: unknown issue is ineligible');

  const full = a.validateAlbum({ v:1,counters:Object.fromEntries(['runs','earnedCoins','armour','venomCaught','bestRunCoins','bestCleanStartM','bestDistanceM','maxMultiplier','completedSet','cleanVenom','cleanGoblin','dailyFinished','maxSeenLap'].map(k=>[k,100000])),
    districts:['midtown','chinatown','bridge','tunnel','neon','dawn'], specials:['hulk','cap','miles','kitty','batman','raimi','ironman','panther'], sights:['ferry','dragon','night','snow'] });
  const before = h.wallet.getPlayerData().totalCoins;
  h.writes.length = 0;
  eq(a.updateAlbum(full).length,20,'11.4/3: all twenty unlock together');
  eq(h.writes[0], ak, '11.4/3: album intent precedes every wallet payment');
  eq(h.wallet.getPlayerData().totalCoins,before+4300,'11.4/3: one full reward sum');
  eq(a.updateAlbum(full).length,0,'11.4/3: duplicate unlock returns none');
  eq(h.log.filter(e=>e.name==='coverUnlock').length,20,'11.4/3: exactly one notification per issue');
  eq(h.wallet.getPlayerData().totalCoins,before+4300,'11.4/3: duplicate pays zero');
  eq(harness(h.saved).wallet.getPlayerData().totalCoins,before+4300,'11.4/3: reload pays zero');
  eq(json(a.mergeAlbum(full,{v:1,counters:{runs:0},districts:[],specials:[],sights:[]})),json(full),'11.4/3: lower counters and empty sets cannot reduce facts');
  for (const raw of [null,[], 'bad', 12, true]) eq(json(a.validateAlbum(raw)),json(a.validateAlbum(null)),'11.4/3: non-object defaults');
  const corrupt = a.validateAlbum(JSON.parse('{"v":1,"counters":{"runs":"99","armour":-1,"earnedCoins":1e99,"bestDistanceM":3.9,"constructor":88,"__proto__":{"polluted":true}},"unlocked":[2,2,20,21,"1","__proto__"],"districts":["bridge","constructor","bridge"],"specials":["mcu","hulk","__proto__"],"sights":["night","constructor"],"__proto__":{"polluted":true}}'));
  eq(json(corrupt.unlocked),'[2,20]','11.4/3: valid unlocks survive corrupt counters');
  eq(corrupt.counters.runs,0,'11.4/3: numeric strings rejected');
  eq(corrupt.counters.armour,0,'11.4/3: negative becomes zero');
  eq(corrupt.counters.earnedCoins,Number.MAX_SAFE_INTEGER,'11.4/3: finite unsafe count clamps');
  eq(corrupt.counters.bestDistanceM,3,'11.4/3: metres floor');
  for (const value of [NaN,Infinity,-Infinity,null,'3',{},undefined]) eq(a.validateAlbum({v:1,counters:{runs:value}}).counters.runs,0,'11.4/3: invalid counts local default');
  eq(json(corrupt.districts),'["bridge"]','11.4/3: district whitelist union');
  eq(json(corrupt.specials),'["hulk"]','11.4/3: hero whitelist excludes costumes');
  eq(json(corrupt.sights),'["night"]','11.4/3: sight whitelist');
  ok(!Object.hasOwn(corrupt,'__proto__')&&!Object.hasOwn(corrupt.counters,'constructor')&&!({}).polluted,'11.4/3: prototype injection absent');
  for (const raw of ['[]','null','"string"','{badJSON']) {
    const x=harness(new Map([[ak,raw]])); eq(x.album.getAlbum().unlocked.length,0,'11.4/3: malformed root starts empty');
  }
  const futureRaw=' { "v":2, "counters":{"runs":999}, "future":"keep exact bytes" } ';
  const future=harness(new Map([[ak,futureRaw]])); future.live.start(); future.live.gameOver('train'); future.album.updateAlbum(full);
  eq(future.saved.get(ak),futureRaw,'11.4/3: future v2 byte-for-byte untouched by init/start/finalize/reward');
  eq(future.album.albumStatus().message,'BU KAYIT DAHA YENİ BİR SÜRÜME AİT.','11.4/3: future version warning');

  for (const failure of [ak,wk]) {
    const x=harness(); x.blocked.add(failure);
    x.album.updateAlbum({v:1,counters:{bestDistanceM:1000}});
    x.album.updateAlbum({v:1,counters:{bestDistanceM:1000}});
    eq(x.wallet.getPlayerData().totalCoins,350,`11.4/3: ${failure} session credits once`);
    eq(x.album.albumStatus().message,'KAYIT CİHAZA YAZILAMADI.','11.4/3: exact write failure message');
    eq(x.album.albumStatus().pendingRewards.includes(2),failure===wk,'11.4/3: payment is saved only after wallet write succeeds');
    x.blocked.clear(); x.album.updateAlbum();
    const retry=harness(x.saved);
    eq(retry.wallet.getPlayerData().totalCoins,350,`11.4/3: ${failure} retry/reload correct sum`);
    ok(retry.album.getAlbum().unlocked.includes(2),'11.4/3: unlock durable after retry');
  }
  const lostAlbum=harness(); lostAlbum.blocked.add(ak); lostAlbum.album.updateAlbum({v:1,counters:{bestDistanceM:1000}});
  const paidRecovery=harness(lostAlbum.saved);
  ok(paidRecovery.album.getAlbum().unlocked.includes(2),'11.4/3: ledger paid restores missing album intent');
  eq(paidRecovery.wallet.getPlayerData().totalCoins,350,'11.4/3: lost album recovery never pays again');
  const lostWallet=harness(); lostWallet.blocked.add(wk); lostWallet.album.updateAlbum({v:1,counters:{bestDistanceM:1000}});
  eq(harness(lostWallet.saved).wallet.getPlayerData().totalCoins,350,'11.4/3: durable intent retries missing wallet payment on load');

  const migration = rows => harness(new Map([['spidey.scores',json(rows)],[wk,json({totalCoins:10000,upgrades:{heroSpecial:20,ironSpider:20},bankedHeroCharge:5,jetStarts:3,flashBoosters:9})]]));
  const scoreOnly=migration([{s:100000}]);
  eq(scoreOnly.album.getAlbum().counters.bestDistanceM,0,'11.4/3: old score100000 proves distance0');
  eq(scoreOnly.album.getAlbum().counters.earnedCoins,0,'11.4/3: bank10000 proves earnedCoins0');
  eq(json(scoreOnly.album.getAlbum().unlocked),'[1]','11.4/3: valid old score proves runs1/#1 only');
  eq(scoreOnly.album.albumStatus().message,'ESKİ SAYILAR BULUNDU!','11.4/3: exact migration slogan');
  eq(scoreOnly.wallet.getPlayerData().totalCoins,10100,'11.4/3: first migration pays once');
  eq(harness(scoreOnly.saved).wallet.getPlayerData().totalCoins,10100,'11.4/3: second migration pays zero');
  eq(scoreOnly.saved.get('spidey.scores'),json([{s:100000}]),'11.4/3: raw old score key unchanged');
  const distance=migration([{s:100000,d:6000}]);
  eq(json(distance.album.getAlbum().unlocked),'[1,2,3]','11.4/3: genuine legacy d6000 opens2/3, keeps4 locked');
  const noEvidence=migration([{s:'100000',d:6000},null,{totalCoins:99999}]);
  eq(noEvidence.album.getAlbum().unlocked.length,0,'11.4/3: invalid old score rows prove no run or distance');
  for (const level of [4,5,9]) {
    const x=harness(new Map([['spidey.missions',json({set:level+1,level,items:[]})]]));
    eq(x.album.getAlbum().unlocked.includes(14),level>=5,`11.4/3: validated level${level}, set${level+1} completed set predicate`);
    eq(x.album.getAlbum().unlocked.includes(8),level>=9,'11.4/3: validated base>=10 migration');
  }
  const badMission=harness(new Map([['spidey.missions',json({set:5,level:5,items:[]})]]));
  eq(badMission.album.getAlbum().unlocked.includes(14),false,'11.4/3: impossible mission level cannot migrate');
  const f=scoreOnly.wallet.getPlayerData();
  eq(f.upgrades.heroSpecial,20,'11.4/3: purchased20lv retained'); eq(f.upgrades.ironSpider,20,'11.4/3: armor20lv retained');
  eq(json([f.bankedHeroCharge,f.jetStarts,f.flashBoosters]),'[5,3,9]','11.4/3: banked stock retained');
  for (const [id,reward] of [[0,100],[21,100],['1',100],['__proto__',100],[1,999999],[1,'100']]) eq(scoreOnly.wallet.creditCover(id,reward),false,'11.4/3: invalid issue/reward cannot mint money');

  const run=harness(); run.live.start(); run.live.state.coins=320; run.live.gameOver('train');
  eq(run.album.getAlbum().counters.runs,1,'11.4/3: real finished finalize counts1');
  eq(run.album.getAlbum().counters.earnedCoins,320,'11.4/3: only actual run coins counted, cover bonus excluded');
  eq(run.wallet.getPlayerData().totalCoins,670,'11.4/3: coin320 and cover100 separate');
  run.album.commitAlbum(run.live.result); run.live.gameOver();
  eq(run.album.getAlbum().counters.runs,1,'11.4/3: duplicate finalize counts0');
  const restored=harness(run.saved);
  eq(restored.album.getAlbum().counters.earnedCoins,320,'11.4/3: pending recovery never re-adds earned coins');
  restored.live.start(); restored.live.state.coins=7; restored.live.toMenu();
  eq(restored.album.getAlbum().counters.runs,1,'11.4/3: abandoned run never increments runs');
  eq(restored.album.getAlbum().counters.earnedCoins,327,'11.4/3: abandoned gains remain banked');
  const daily=harness(); daily.album.commitAlbum({id:'v1:1',status:'abandoned',course:{kind:'daily'},coins:0});
  eq(daily.album.getAlbum().counters.dailyFinished,0,'11.4/3: daily abandon0');
  daily.album.commitAlbum({id:'v1:2',status:'finished',cause:'train',course:{kind:'daily'},coins:0});
  ok(daily.album.getAlbum().unlocked.includes(19),'11.4/3: sealed daily death allows zero-distance #19');
  for (const cause of [null,undefined,'constructor','not-a-death',1]) {
    const x=harness(); x.album.commitAlbum({id:'v1:1',status:'finished',cause,course:{kind:'daily'},coins:0});
    eq(x.album.getAlbum().counters.runs,0,'11.4/3: missing/invalid sealed death never proves a finished run');
    eq(x.album.getAlbum().unlocked.includes(19),false,'11.4/3: missing/invalid death never proves daily finish');
  }
  const off=harness(new Map(),new Set(['read','write'])); off.live.start(); off.live.state.coins=1; off.live.gameOver('train');
  eq(off.album.getAlbum().counters.runs,1,'11.4/3: blocked storage keeps session achievement');
  eq(off.album.albumStatus().message,'KAYIT CİHAZA YAZILAMADI.','11.4/3: blocked storage warning');
  const unreadRaw=json({totalCoins:10000,upgrades:{heroSpecial:20},bankedHeroCharge:5});
  const unread=harness(new Map([[ak,futureRaw],[wk,unreadRaw]]),new Set(['read']));
  unread.live.start();unread.live.state.coins=3;unread.live.gameOver('train');
  eq(unread.saved.get(ak),futureRaw,'11.4/3: unreadable future album cannot be overwritten even if writes are permitted');
  eq(unread.saved.get(wk),unreadRaw,'11.4/3: unreadable original wallet cannot be overwritten by defaults');
  unread.blocked.clear();unread.album.updateAlbum();
  eq(unread.saved.get(wk),unreadRaw,'11.4/3: startup-unreadable wallet stays protected until reload');
  const readableAgain=harness(unread.saved);
  eq(readableAgain.wallet.getPlayerData().upgrades.heroSpecial,20,'11.4/3: reload recovers purchased levels after read denial');
  const cross=harness(); cross.saved.set(ak,json({v:1,counters:{runs:7},specials:['hulk'],unlocked:[4]}));
  cross.album.updateAlbum({v:1,counters:{runs:2},specials:['cap']});
  eq(cross.album.getAlbum().counters.runs,7,'11.4/3: re-read before write retains higher external counter');
  eq(json(cross.album.getAlbum().specials),'["hulk","cap"]','11.4/3: external sets union');
  ok(cross.album.getAlbum().unlocked.includes(4),'11.4/3: external unlock cannot be lost');
  const event=new Event('storage'); event.key=ak; cross.browser.dispatchEvent(event);
  eq(cross.album.getAlbum().counters.runs,7,'11.4/3: storage event merges without lowering facts');
  console.log('11.4 task3: all20 boundaries / migration / write-failure recovery / atomic rewards passed');

  // 11.4 task4: real game/end-frame adapters on the same isolated production modules.
  const endFrame=harness();endFrame.live.start();
  for (const [distance,issue] of [[1000,2],[2000,11],[5000,3],[10000,4]]) {
    endFrame.live.state.distance=distance;endFrame.live.update(0);
    ok(endFrame.album.getAlbum().unlocked.includes(issue),`11.4/4: real end-frame measure unlocks${issue} at${distance} without death`);
  }
  endFrame.live.toMenu();
  eq(endFrame.album.getAlbum().counters.runs,0,'11.4/4: abandoning live achievements does not invent a finished run');
  const liveRun = harness(), g = liveRun.live, facts = () => liveRun.album.getAlbum();
  g.start();
  liveRun.send('districtEnter',{id:'bridge',lap:1});
  ok(!facts().districts.includes('bridge'),'11.4/4: early announcer alone is never an actual visit');
  g.album.visit('midtown',1);
  eq(json(facts().districts),'["midtown"]','11.4/4: starting Midtown counts');
  g.state.distance=100; liveRun.send('stumble');
  g.state.distance=3000; g.album.measure();
  eq(facts().counters.bestCleanStartM,100,'11.4/4: first stumble freezes clean start at100, later3km cannot replace it');
  ok(!facts().unlocked.includes(11),'11.4/4: later clean2km is not the first clean2km');
  g.state.coins=480; liveRun.send('coin');
  g.state.coins+=20; liveRun.send('eventReward',{coins:20});
  eq(facts().counters.bestRunCoins,500,'11.4/4: coin and eventReward use actual run coins');
  ok(facts().unlocked.includes(12),'11.4/4: event reward reaches500 in the running frame');
  eq(facts().counters.earnedCoins,0,'11.4/4: earned total banks only at finalize, excluding cover/shop money');
  g.state.multiplier=12; g.album.measure(); g.state.multiplier=1; g.album.measure();
  eq(facts().counters.maxMultiplier,12,'11.4/4: temporary multiplier peak survives expiry');
  for (const kind of ['venom','goblin']) {
    for (const e of [{clean:true,hits:0,aborted:true},{clean:false,hits:0,aborted:false},{clean:true,hits:1,aborted:false}]) {
      liveRun.send('eventEnd',{kind,...e});
      eq(facts().counters[kind==='venom'?'cleanVenom':'cleanGoblin'],0,'11.4/4: abort/dirty/hit1 do not count a clean event');
    }
    liveRun.send('eventEnd',{kind,clean:true,hits:0,aborted:false});
    ok(facts().unlocked.includes(kind==='venom'?9:10),'11.4/4: actual clean event unlocks before event model reset');
  }
  for (const mode of ['spider','gwen','mcu','ironspider','__proto__']) liveRun.send('specialOn',{mode});
  eq(facts().specials.length,0,'11.4/4: costumes and unknown modes are not hero activations');
  liveRun.send('specialOn',{mode:'hulk',quiet:true}); eq(facts().specials.length,0,'11.4/4: quiet special ignored');
  for (const mode of ['hulk','cap','miles','kitty','batman','raimi','ironman','panther']) {
    liveRun.send('specialOn',{mode}); liveRun.send('specialOn',{mode});
  }
  eq(facts().specials.length,8,'11.4/4: eight unique successful specials, duplicate events add0');
  ok(facts().unlocked.includes(15),'11.4/4: eighth special unlocks cover15');
  g.iron={active:true}; g.state.ironTime=5;
  liveRun.send('ironOn',{quiet:true}); eq(facts().counters.armour,0,'11.4/4: Iron Man quiet SFX counts0 even with a suit');
  liveRun.send('ironOff'); g.iron.active=false; liveRun.send('ironOn');
  eq(facts().counters.armour,0,'11.4/4: sound event without actual Iron Spider counts0');
  g.iron.active=true; g.state.ironTime=0; liveRun.send('ironOn');
  eq(facts().counters.armour,0,'11.4/4: expired armor counts0');
  g.state.ironTime=5;
  for (let i=0;i<10;i++) { liveRun.send('ironOff'); liveRun.send('ironOn'); liveRun.send('ironOn'); }
  eq(facts().counters.armour,10,'11.4/4: ten distinct real activations, duplicate on counts0');
  ok(facts().unlocked.includes(16),'11.4/4: actual armour10 unlocks16');
  liveRun.send('missionSet',{set:5,multiplier:5});
  ok(!facts().unlocked.includes(14),'11.4/4: entering set5 has only completed4');
  liveRun.send('missionSet',{set:6,multiplier:6});
  ok(facts().unlocked.includes(14),'11.4/4: completing set5 unlocks14');
  g.sealDeathCause('train'); g.readyLastPage();
  eq(g.result.multiplierPeak,12,'11.4/4: immutable result stores actual peak, not final multiplier');
  eq(facts().counters.venomCaught,0,'11.4/4: legacy caught/train never adds a gulp');
  eq(facts().counters.earnedCoins,500,'11.4/4: bank actual coin plus event reward once');
  g.restart(); g.state.distance=2000; g.album.measure();
  ok(facts().unlocked.includes(11),'11.4/4: a new run with no stumble unlocks at2000');
  g.state.multiplier=1; g.sealDeathCause('venom'); g.readyLastPage(); g.readyLastPage();
  eq(facts().counters.venomCaught,1,'11.4/4: accepted Venom close counts once even with immediate presentation skip');
  g.restart(); g.sealDeathCause('venomEvent'); g.readyLastPage();
  eq(facts().counters.venomCaught,2,'11.4/4: actual Venom event also counts');
  for (const cause of ['train','wagon','car','barrier','overhead','gap','gate','girder','bomb','unknown']) {
    g.restart(); g.sealDeathCause(cause); g.readyLastPage(); liveRun.send('caught');
  }
  eq(facts().counters.venomCaught,2,'11.4/4: all other ten causes and their legacy caught add0');
  for(let i=0;i<8;i++) { g.restart(); g.sealDeathCause(i%2?'venom':'venomEvent'); g.readyLastPage(); }
  ok(facts().unlocked.includes(20),'11.4/4: ten real gulp closes unlock20');
  g.restart(); g.pause(); g.resume();
  eq(facts().counters.venomCaught,10,'11.4/4: restart/pause/resume do not add gulp');
  g.state.distance=500; g.album.measure(); liveRun.send('pause');
  const reloaded=harness(liveRun.saved);
  eq(reloaded.album.getAlbum().counters.venomCaught,10,'11.4/4: reload preserves ten and cannot recount the pending close');

  // Actual render adapter, real Three matrices/frustum, real dragon and all three viewports.
  const THREE=REAL_THREE, citySource=readFileSync(new URL('../src/city.js',import.meta.url),'utf8');
  const sightSource=citySource.slice(citySource.indexOf('export function createCitySight('),citySource.indexOf('export function initCity('));
  const dragonSource=readFileSync(new URL('../src/city-dragon.js',import.meta.url),'utf8');
  const {mockCanvas}=await import('./mock-canvas.mjs');
  const realToon=await import('../src/models/toon.js');
  const realPieces=await import('../src/city-pieces.js');
  const doc={hidden:false,createElement:()=>mockCanvas()};
  const savedDocument=globalThis.document;globalThis.document=doc;
  const {createDragon}=runInNewContext(dragonSource.replace(/^import .*$/gm,'').replaceAll('export ', '')+'\n({createDragon});',{
    THREE,CONFIG,TRACK:{halfWidth:3.7,fenceOuter:4.05,fenceTop:0.52},districtAt,loopMetre,document:doc,drawDragonScales:cityTex.drawDragonScales,
    ...realToon,...realPieces,
  });
  let allocations=0;
  const tracked={...THREE};
  for(const name of ['Box3','Matrix4','Vector3','Frustum']) tracked[name]=class extends THREE[name] { constructor(...args) {super(...args);allocations++;} };
  const {createCitySight}=runInNewContext(sightSource.replaceAll('export ', '')+'\n({createCitySight});',{
    THREE:tracked,CONFIG,districtAt,dayPhaseAt,loopMetre,loopOf,document:doc,
    emit:(name,detail)=>current.send(name,detail),
  });
  let current;
  for(const [width,height] of [[360,740],[390,844],[844,390]]) {
    current=harness(); const scene=new THREE.Scene(), run=current.live;
    run.start(); run.scene=scene; run.curve={offsetAt:()=>0};
    run.renderer={domElement:{clientWidth:width,clientHeight:height}};
    run.camera=new THREE.PerspectiveCamera(60,width/height,0.1,300);
    run.camera.position.set(0,3,12); run.camera.lookAt(0,3,-60); run.camera.updateMatrixWorld(true);
    const ferry=new THREE.Group(), parent=new THREE.Group(); parent.add(ferry);scene.add(parent);
    ferry.add(new THREE.Mesh(new THREE.BoxGeometry(4,2,8),new THREE.MeshBasicMaterial()));
    ferry.position.set(10000,3,-20); ferry.visible=true;
    const dragon=createDragon(run,[]);
    const weather=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),1);
    weather.count=0;weather.visible=false;scene.add(weather);
    const life={weather,snowVisible:false};
    const renderSight=createCitySight(run,{vapur:ferry},{dragon},life,0);
    const initialAllocations=allocations, children=scene.children.length;
    const render=()=>{scene.updateMatrixWorld(true);renderSight();};
    const sightings=id=>current.log.filter(e=>e.name==='citySight'&&e.detail.id===id).length;
    const state=()=>current.album.getAlbum();
    run.world.distance=0;render();
    ok(state().districts.includes('midtown'),`11.4/4 ${width}: starting district on normal frame`);
    run.world.distance=2480;current.send('districtEnter',{id:'bridge',lap:1});render();
    ok(!state().districts.includes('bridge'),`11.4/4 ${width}: bridge announcement at2480 is not2540`);
    run.world.distance=2540;render();ok(state().districts.includes('bridge'),`11.4/4 ${width}: actual2540 counts`);
    eq(sightings('ferry'),0,'11.4/4: pooled offscreen ferry gives0');
    ferry.position.x=0;parent.visible=false;render();eq(sightings('ferry'),0,'11.4/4: hidden ferry parent gives0');
    parent.visible=true;render();eq(sightings('ferry'),1,'11.4/4: actual portal and frustum gives1');
    for(let i=0;i<60;i++)render();eq(sightings('ferry'),1,'11.4/4: repeated60frames only1 sight per id/lap');
    run.world.distance=3340;render();eq(sightings('night'),0,'11.4/4: tunnel3340 cannot claim outdoor night');
    run.world.distance=3699;render();eq(sightings('night'),0,'11.4/4: night3699false');
    run.world.distance=3700;run.state.intro=true;render();eq(sightings('night'),0,'11.4/4: intro cannot claim sight');
    run.state.intro=false;run.halted=true;render();eq(sightings('night'),0,'11.4/4: halted cannot claim sight');
    run.halted=false;doc.hidden=true;render();eq(sightings('night'),0,'11.4/4: hidden cannot claim sight');
    doc.hidden=false;run.state.mode='paused';render();eq(sightings('night'),0,'11.4/4: paused cannot claim sight');
    run.state.mode='running';render();eq(sightings('night'),1,'11.4/4: night3700true');
    ok(state().unlocked.includes(5),'11.4/4: first outdoor night unlocks5');
    run.world.distance=1682;dragon.update(1682,0,42);render();
    eq(dragon.head.count,1,'11.4/4: seed42 headD1742, delta60 is visible');
    eq(sightings('dragon'),1,'11.4/4: actual seed42 head and frustum count once');
    for(let i=0;i<60;i++)render();eq(sightings('dragon'),1,'11.4/4: head rendered60times still one sight');
    run.world.distance=7682;dragon.update(7682,0,42);run.camera.rotation.y=Math.PI;run.camera.updateMatrixWorld(true);render();
    eq(sightings('dragon'),1,'11.4/4: next lap pooled visible head outside camera gives0');
    run.camera.lookAt(0,3,-60);run.camera.updateMatrixWorld(true);render();
    eq(sightings('dragon'),2,'11.4/4: every lap dragon works without festival requirement');
    for(const d of [1681.99,1757.01]) {dragon.update(d,0,42);eq(dragon.head.count,0,'11.4/4: outside delta[-15,60] has no head');}
    weather.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,3,-12));
    weather.visible=true;weather.count=1;life.snowVisible=true;
    run.world.distance=10201;render();eq(sightings('snow'),0,'11.4/4: second night cannot claim third-night snow');
    run.world.distance=16200;life.snowVisible=false;render();eq(sightings('snow'),0,'11.4/4: third lap at k0 gives0');
    const forecast=weatherAt(3,loopMetre(16201));ok(forecast.k>0&&forecast.kind==='snow','11.4/4: 16201 snow forecast is positive');
    run.world.distance=16201;life.snowVisible=true;weather.count=0;render();eq(sightings('snow'),0,'11.4/4: count0 gives0 despite forecast');
    weather.count=1;weather.setMatrixAt(0,new THREE.Matrix4().makeTranslation(10000,3,-12));render();eq(sightings('snow'),0,'11.4/4: offscreen real flake gives0');
    weather.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,3,-12));render();eq(sightings('snow'),1,'11.4/4: 16201 k>0 count>0 actual visible flake gives1');
    ok(state().unlocked.includes(6),'11.4/4: first rendered third-night flake unlocks6');
    for(let i=0;i<60;i++)render();eq(sightings('snow'),1,'11.4/4: repeated snow frames are deduplicated');
    run.world.distance=5300;render();
    eq(state().districts.length,6,'11.4/4: all actual districts union across laps');
    ok(state().unlocked.includes(7)&&state().unlocked.includes(17)&&state().unlocked.includes(18),'11.4/4: actual scenes unlock7/17/18');
    eq(allocations,initialAllocations,'11.4/4: no Box3/Frustum/Matrix4/Vector3 allocations after load');
    eq(scene.children.length,children,'11.4/4: visibility tracking adds no mesh/pool/draw call');
    const previousNight=sightings('night');run.restart();run.world.distance=3700;render();
    eq(sightings('night'),previousNight+1,'11.4/4: fresh run gets its own once/lap sight');
  }
  const mainSource=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  ok(/renderer\.render\(scene, camera\);\s*game\.city\.afterRender\(\);/.test(mainSource),'11.4/4: adapter follows the normal render, never warmup traversal');
  ok(!/new |\.map\(|\.filter\(|\.clone\(/.test(sightSource.slice(sightSource.indexOf('  return () =>'))),'11.4/4: silent render path uses cached buffers');
  globalThis.document=savedDocument;
  console.log('11.4 task4: run adapters and real-render visibility assertions passed');
}

// ---------- 11.4 task 5: local daily context, independent records and lossless migration ----------
{
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const sources = Object.fromEntries(['daily-course', 'run-results', 'game'].map(n => [n, readFileSync(new URL(`../src/${n}.js`, import.meta.url), 'utf8')]));
  const rk = 'spidey.records.v1', dk = 'spidey.daily.v1';
  let clock = new Date(2026, 10, 15, 23, 59).getTime();
  class ClockDate extends Date { constructor(...args) { super(...(args.length ? args : [clock])); } static now() { return clock; } }
  const reference = day => {
    let h = 2166136261n;
    for (const ch of `orumcek-daily-v1|${day}`) h = ((h ^ BigInt(ch.charCodeAt(0))) * 16777619n) & 0xffffffffn;
    return Number(h);
  };
  function harness(saved = new Map(), blocked = new Set()) {
    const log = [], writes = [];
    const globals = { CONFIG, Date: ClockDate, crypto: globalThis.crypto, emit: (name, detail) => log.push({ name, detail }),
      localStorage: { getItem(k) { if (blocked.has('read')) throw Error('denied'); return saved.get(k) ?? null; },
        setItem(k, v) { if (blocked.has('write') || blocked.has(k)) throw Error('quota'); saved.set(k, v); writes.push(k); } } };
    const load = (n, exports) => runInNewContext(sources[n].replace(/^import .*$/gm, '').replaceAll('export ', '') + `\n({${exports}});`, { ...globals });
    const daily = load('daily-course', 'localDay,dailySeed,validDay,createCourse,validateDaily,getDaily,dailyStatus,recordDaily');
    Object.assign(globals, daily);
    const results = load('run-results', 'getRecords,topRecords,recordRun,recordsStatus,validateRecords,recordOrder,multiplierLabel,beginRun,finalizeRun,pendingRun,runNumber,validRunId');
    Object.assign(globals, results);
    const { game: run } = load('game', 'game');
    run.world = { reset() {}, update() {} }; run.player = { reset() {}, update() {} };
    return { ...daily, ...results, run, saved, writes, blocked, log };
  }
  const h = harness();
  for (const day of ['2026-11-15','2026-11-16','2028-02-29']) {
    eq(h.dailySeed(day), reference(day), `11.4/5 FNV independent BigInt ${day}`);
    eq(h.dailySeed(day) >>> 0, h.dailySeed(day), '11.4/5 FNV uint32');
    ok(h.validDay(day), '11.4/5 real calendar day');
  }
  eq(h.dailySeed('2026-11-15'),3068195661,'11.4/5 published v1 vector exact');
  for (const bad of ['2026-02-29','2028-02-30','2026-13-01','__proto__',null,5]) eq(h.validDay(bad),false,'11.4/5 invalid calendar date');
  const captured = [];
  h.run.addSystem({ reset() { captured.push(h.run.state.course); } });
  h.run.start({course:{kind:'daily',day:'2000-01-01',seed:5}});
  const course = h.run.state.course;
  eq(course.day,'2026-11-15','11.4/5 click reads local day, ignores stale panel date');
  eq(captured[0],course,'11.4/5 course placed before first reset');
  ok(Object.isFrozen(course),'11.4/5 immutable active context');
  clock = new Date(2026,10,16,0,1).getTime();
  h.run.pause(); h.run.resume();
  eq(h.run.state.course,course,'11.4/5 midnight pause/resume same context identity');
  eq(h.createCourse({kind:'daily'}).day,'2026-11-16','11.4/5 next click local00:01');
  ok(h.createCourse({kind:'daily'}).seed !== course.seed,'11.4/5 midnight different seed');
  h.run.state.multiplier=1; h.run.album={peak:1,commit(){}};
  for (const peak of [1,10,2]) h.run.album.peak=Math.max(h.run.album.peak,peak);
  h.run.state.score=100;h.run.state.distance=5000;h.run.gameOver('train');
  eq(h.run.result.course.day,'2026-11-15','11.4/5 midnight death stored to original day');
  ok(Object.isFrozen(h.run.result.course),'11.4/5 sealed context immutable');
  eq(h.getRecords().entries[0].m,10,'11.4/5 multiplier1,10,2 records peak10');
  eq(h.multiplierLabel(h.getRecords().entries[0]),'TEPE ×10','11.4/5 exact peak badge');
  eq(h.run.result.score,100,'11.4/5 score math unchanged by peak badge');
  h.run.restart({course:{kind:'daily'}});
  eq(h.run.state.course.day,'2026-11-16','11.4/5 restart reads new day');
  h.run.state.score=10000;h.run.state.distance=3000;h.run.gameOver('train');
  eq(h.getRecords().bestScore,10000,'11.4/5 global score argmax');
  eq(h.getRecords().bestDistanceM,5000,'11.4/5 global distance independent of score');
  h.run.restart();
  eq(h.run.state.course.kind,'normal','11.4/5 normal restart clears daily');
  const edge=harness();clock=new Date(2026,10,15,23,59,59,999).getTime();
  edge.run.start();edge.run.album={commit(){clock=new Date(2026,10,16,0,0,0,1).getTime();}};
  edge.run.restart({course:{kind:'daily'}});
  eq(edge.run.state.course.day,'2026-11-15','11.4/5 restart samples click before old finalization crosses midnight');
  eq(CONFIG.seed,null,'11.4/5 CONFIG.seed unchanged');
  h.run.state.score=0;h.run.state.distance=0;h.run.gameOver('train');
  eq(h.getRecords().entries.length,3,'11.4/5 score0 true finish archived');
  h.run.restart();h.run.toMenu();
  eq(h.getRecords().entries.length,3,'11.4/5 abandonment never archived');
  eq(h.log.filter(e=>e.name==='newDistanceRecord').length,1,'11.4/5 distinct distance event once, no score hook duplication');
  const legacy = [{n:'a',s:500,t:1},{n:'same',s:200,t:2},{n:'same',s:200,t:2},{n:'b',s:100,t:3},{n:'c',s:50,t:4}];
  const raw=json(legacy), saved=new Map([['spidey.scores',raw]]), m=harness(saved);
  eq(m.getRecords().entries.length,5,'11.4/5 old five imported');
  eq(m.getRecords().entries.filter(e=>e.n==='same').length,2,'11.4/5 identical old twins retained');
  eq(m.getRecords().entries[1].id,'legacy:1:2:200','11.4/5 original index legacy identity');
  eq(m.getRecords().entries[2].id,'legacy:2:2:200','11.4/5 twin separate identity');
  eq(m.multiplierLabel(m.getRecords().entries[0]),'×1 · ESKİ','11.4/5 exact legacy badge');
  eq(m.getRecords().bestDistanceM,0,'11.4/5 unknown old distance0');
  ok(m.getRecords().entries.every(e=>e.d===null),'11.4/5 score does not invent distance');
  const finish = (x,id,s,d,t=10,day=null) => x.recordRun({id,status:'finished',score:s,distance:d,t,multiplierPeak:2,
    course:day?{v:1,kind:'daily',day,seed:x.dailySeed(day)}:null});
  finish(m,'v1:1',600,100);
  eq(m.getRecords().entries.length,6,'11.4/5 old5 plus new1 archive6');
  eq(m.topRecords().length,5,'11.4/5 only view top5');
  eq(saved.get('spidey.scores'),raw,'11.4/5 old raw byte identical');
  eq(harness(saved).getRecords().entries.length,6,'11.4/5 reload no extra import');
  eq(harness(new Map([[rk,json({v:1,importedLegacy:true,entries:[{id:'v1:90',s:1,d:1,t:1}]})]])).beginRun(),'v1:91','11.4/5 archive IDs prevent reuse if older sequence keys are absent');
  finish(m,'v1:1',600,100);
  eq(m.getRecords().entries.length,6,'11.4/5 repeated finalize same id no extra');
  const order=m.validateRecords({v:1,entries:[{id:'v1:3',s:100,t:2},{id:'v1:2',s:100,t:1},{id:'v1:1',s:100,t:1}]}).entries.sort(m.recordOrder);
  eq(json(order.map(e=>e.id)),json(['v1:1','v1:2','v1:3']),'11.4/5 score ties early timestamp then id');
  const d=harness();
  finish(d,'v1:1',100,5000,2,'2026-11-15');finish(d,'v1:2',10000,3000,3,'2026-11-15');
  let day=d.getDaily().days['2026-11-15'];
  eq(day.bestScore.runId,'v1:2','11.4/5 daily score argmax separate');eq(day.bestDistance.runId,'v1:1','11.4/5 daily distance argmax separate');
  finish(d,'v1:3',10000,4000,4,'2026-11-15');finish(d,'v1:4',200,5000,5,'2026-11-15');
  day=d.getDaily().days['2026-11-15'];
  eq(day.bestScore.runId,'v1:3','11.4/5 daily score tie longer distance');eq(day.bestDistance.runId,'v1:4','11.4/5 daily distance tie higher score');
  finish(d,'v1:5',10000,4000,1,'2026-11-15');finish(d,'v1:6',200,5000,1,'2026-11-15');
  day=d.getDaily().days['2026-11-15'];
  eq(day.bestScore.runId,'v1:5','11.4/5 daily score then earliest timestamp');eq(day.bestDistance.runId,'v1:6','11.4/5 daily distance then earliest timestamp');
  finish(d,'v1:6',200,5000,1,'2026-11-15');eq(d.getDaily().days['2026-11-15'].finished,6,'11.4/5 daily count idempotent');
  const wrong={courseVersion:1,seed:42,bestScore:{runId:'v1:88',s:88,d:9,m:1},finished:8};
  const badDaily=harness(new Map([[dk,json({v:1,days:{'2026-11-15':wrong}})]]));
  eq(badDaily.getDaily().days['2026-11-15'].finished,0,'11.4/5 mismatch immediately creates correct empty v1 slot');
  finish(badDaily,'v1:1',1,2,3,'2026-11-15');
  eq(json(badDaily.getDaily().legacyDays['2026-11-15']),json([wrong]),'11.4/5 wrong seed archived losslessly');
  eq(badDaily.getDaily().days['2026-11-15'].seed,reference('2026-11-15'),'11.4/5 correct day slot after mismatch');
  const goodDay={courseVersion:1,seed:reference('2026-11-15'),bestScore:{runId:'v1:1',s:50,d:5,m:2},bestDistance:{runId:'v1:2',s:40,d:10,m:1},finished:2};
  for(const corrupt of ['50',null,NaN,-1,Infinity]) {
    const value=JSON.parse(json(goodDay));value.bestScore.s=corrupt;
    const checked=h.validateDaily({v:1,days:{'2026-11-15':value}}).days['2026-11-15'];
    eq(checked.bestScore,null,'11.4/5 invalid daily numeric field rejected without coercion');
    eq(checked.bestDistance.d,10,'11.4/5 other valid daily argmax retained');
    eq(checked.finished,2,'11.4/5 valid daily count retained');
  }
  for(const value of [null,[],1,'bad',{v:1,entries:[null,{id:'v1:1',s:'100'},{id:'v1:2',s:NaN}]}]) {
    eq(m.validateRecords(value).entries.length,0,'11.4/5 malformed record strict numeric validation');
  }
  const q=harness(new Map([['spidey.scores',raw]]),new Set([rk,dk]));
  finish(q,'v1:1',1000,1000,1,'2026-11-15');
  eq(q.getRecords().entries.length,6,'11.4/5 quota retains all RAM history');
  eq(q.getRecords().importedLegacy,false,'11.4/5 importedLegacy only after successful durable save');
  eq(q.saved.get('spidey.scores'),raw,'11.4/5 quota never truncates old key');
  eq(q.recordsStatus(),'KAYIT CİHAZA YAZILAMADI.','11.4/5 quota warning exact');
  q.blocked.clear();finish(q,'v1:1',1000,1000,1,'2026-11-15');
  eq(harness(q.saved).getRecords().entries.length,6,'11.4/5 retry persists full archive, no duplicate migration');
  eq(harness(q.saved).getDaily().days['2026-11-15'].finished,1,'11.4/5 retry persists daily once');
  const days=harness();
  for(let i=1;i<=35;i++) finish(days,`v1:${i}`,i,i,i,days.localDay(new Date(2026,0,i)));
  eq(Object.keys(harness(days.saved).getDaily().days).length,35,'11.4/5 all35 days survive reload, no7/30day truncation');
  const deniedRaw=json({v:2,secret:'unreadable future'}),denied=harness(new Map([[rk,deniedRaw],[dk,deniedRaw]]),new Set(['read']));
  finish(denied,'v1:1',1,1,1,'2026-11-15');
  eq(denied.getRecords().entries.length,1,'11.4/5 read denial retains new run in RAM');
  eq(denied.saved.get(rk),deniedRaw,'11.4/5 unreadable records never overwritten');
  eq(denied.saved.get(dk),deniedRaw,'11.4/5 unreadable daily never overwritten');
  const concurrent=harness(new Map([['spidey.scores',raw]]));concurrent.getRecords();
  concurrent.saved.set(rk,json({v:1,importedLegacy:true,entries:[{id:'v1:90',s:90,d:90,t:1}]}));
  finish(concurrent,'v1:1',1,1);
  eq(concurrent.getRecords().entries.length,7,'11.4/5 re-read before write retains another writer history plus all legacy');
  const dailyWriter=harness();dailyWriter.getDaily();
  dailyWriter.saved.set(dk,json({v:1,days:{'2026-11-15':goodDay},legacyDays:{'2026-11-14':null}}));
  finish(dailyWriter,'v1:1',1,1,1,'2026-11-16');
  eq(Object.keys(dailyWriter.getDaily().days).length,2,'11.4/5 re-read preserves another writer day');
  eq(dailyWriter.getDaily().days['2026-11-15'].bestScore.s,50,'11.4/5 re-read preserves prior daily best');
  eq(json(dailyWriter.getDaily().legacyDays['2026-11-14']),json([null]),'11.4/5 archived mismatched null survives merge');
  const lateFuture=json({v:2,keep:'new version from another tab'});dailyWriter.saved.set(dk,lateFuture);
  finish(dailyWriter,'v1:2',2,2,2,'2026-11-16');
  eq(dailyWriter.saved.get(dk),lateFuture,'11.4/5 future daily introduced after load never overwritten');
  for(const key of [rk,dk]) {
    const futureRaw=json({v:2,keep:'future',entries:[{s:999}]});const x=harness(new Map([[key,futureRaw]]));
    finish(x,'v1:1',1,1,1,'2026-11-15');eq(x.saved.get(key),futureRaw,'11.4/5 future key byte unchanged');
    eq(x.recordsStatus(),'BU KAYIT DAHA YENİ BİR SÜRÜME AİT.','11.4/5 future version visible warning');
  }
  // Exercise the production reset itself, with the first generator block already built.
  const previousCourse=game.state.course;
  const ob=rowHarness(CONFIG.startSpeed).ob;
  ob.world.segments.push({group:{position:{z:-100}},length:20});
  const generate=ob.generator.generateUntil.bind(ob.generator);
  let firstBlock, firstUntil;
  ob.generator.generateUntil=d=>{firstUntil=d;const rows=generate(d);firstBlock=json(rows);return rows;};
  try {
    for(const seed of [0,3068195661]) {
      game.state.course=Object.freeze({v:1,kind:'daily',day:'2026-11-15',seed});ob.fixedSeed=99;ob.reset();
      eq(ob.seed,seed,'11.4/5 daily seed including zero reaches first reset');
      const expected=new PatternGenerator(seed);
      eq(firstBlock,json(expected.generateUntil(firstUntil)),'11.4/5 first generated block uses daily stream');
      ok(ob.generator.cursor>0,'11.4/5 first block already generated by reset');
    }
    game.state.course=h.createCourse();ob.fixedSeed=123;ob.reset();eq(ob.seed,123,'11.4/5 normal fixedSeed behavior retained');
    ob.fixedSeed=null;ob.reset();ok(Number.isInteger(ob.seed)&&ob.seed>=0&&ob.seed<=0xffffffff,'11.4/5 normal randomSeed behavior retained');
  } finally {game.state.course=previousCourse;}
  for(const file of ['ui','city','game']) ok(!sources[file]?.includes("getItem('spidey.scores')") && !readFileSync(new URL(`../src/${file}.js`,import.meta.url),'utf8').includes("getItem('spidey.scores')"),'11.4/5 old reader removed '+file);
  const uiSource=readFileSync(new URL('../src/ui.js',import.meta.url),'utf8');
  const recordCopy=runInNewContext(uiSource.slice(uiSource.indexOf('const recordDay ='),uiSource.indexOf("if ($('b-record-select'))"))+'\nrecordText;',
    {fmt:n=>n.toLocaleString('tr-TR'),multiplierLabel:m.multiplierLabel});
  eq(recordCopy({n:'Aslan',s:8500,d:null,m:1,legacy:true}),'Aslan · 8.500 PUAN · MESAFE BU SÜRÜMDEN İTİBAREN · ×1 · ESKİ\nEski kayıtta çarpan tutulmuyordu.','11.4/5 exact visible legacy explanation and unknown distance');
  eq(recordCopy({n:'Aslan',s:12840,d:3720,m:10,day:'2026-11-15'}),'Aslan · 12.840 PUAN · 3.720 m · TEPE ×10\n15.11.2026 · GÜNLÜK','11.4/5 exact archive peak/date/daily copy');
  console.log('11.4 task5: FNV/local-midnight/first-seed/archive/migration/argmax/quota assertions passed');
}

// ---------- 11.4 task6: daily raw road, curve and zone fairness ----------
{
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const { dailySeed } = await import('../src/daily-course.js');
  const { RoadEvents } = await import('../src/road-events.js');
  const { IronSpiderPowerup } = await import('../src/powerups/ironspider.js');
  const { MagnetPowerup } = await import('../src/powerups/magnet.js');
  const saved = { ...game }, savedState = { ...game.state }, savedMult = { ...game.mult };
  const savedDocument = globalThis.document;
  globalThis.document = { hidden: true }; // Real bus listeners must stay silent in this headless fixture.
  const seeds = [0, 1, 0xffffffff, ...['2026-11-15','2026-11-16','2028-02-29'].map(dailySeed)];
  const skins = ['spider','kitty','gwen','miles','raimi','mcu','ironman','panther','batman','cap','hulk'];
  const extras = [
    ['web', WebPowerup, '_placeCartridge'], ['ironspider', IronSpiderPowerup, '_placeCore'],
    ['sense', SensePowerup, '_place'], ['magnet', MagnetPowerup, '_place'],
    ['bugle', BuglePowerup, '_place'], ['spring', SpringPowerup, '_place'],
    ['swing', SwingPowerup, '_place'], ['decoy', DecoyPowerup, '_place'],
    ['wall', WallPowerup, '_place'], ['tracer', TracerPowerup, '_place'],
  ];
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  eq(json([...main.matchAll(/new (\w+Powerup)\(/g)].map(m => m[1])), json(extras.map(e => e[1].name)), '11.4/6 every production extra in main registration order');
  const generate = (seed, skin, full, batch, reuse) => {
    game.skin = skin; game.state.webCharges = full ? 3 : 0; game.state.ironCount = full ? CONFIG.iron.maxCount : 0;
    game.state.speed = full ? 70 : CONFIG.startSpeed; game.speedOverride = full ? 70 : null;
    const gen = reuse || new PatternGenerator(seed);
    if (!reuse) for (const [file, Type, method] of extras) {
      const source = readFileSync(new URL(`../src/powerups/${file}.js`, import.meta.url), 'utf8');
      ok(source.includes(`addExtra((ctx) => this.${method}(ctx))`), `11.4/6 actual callback ${file}`);
      const power = Object.assign(Object.create(Type.prototype), { _lastPickupD: -Infinity, _lastA: -Infinity, _segs: [] });
      // A daily callback must not even read the selected hero's capacity.
      if (file === 'web') {
        power.heroSpecials = { isHero: skin => !['spider','gwen','mcu'].includes(skin) };
        power.getMaxCharges = () => { ok(!gen.daily,'11.4/6 daily capacity never read'); return Type.prototype.getMaxCharges.call(power); };
      }
      gen.addExtra(ctx => power[method](ctx));
    }
    gen.reset(seed, { kind: 'daily' });
    const out = [];
    for (let d = batch; d < 30000; d += batch) gen.generateUntil(d, out);
    gen.generateUntil(30000, out);
    return { gen, out, signature: json(out) };
  };
  let actualRows = null;
  const rowListener = e => { if (actualRows) actualRows.push([0,1,2].map(lane => e.detail.lanes.includes(lane))); };
  events.addEventListener('strikeWarn', rowListener); events.addEventListener('goblinToss', rowListener);
  try {
    const signatures = [];
    for (const seed of seeds) {
      const baseline = generate(seed, 'spider', false, 20); signatures.push(baseline.signature);
      ok(baseline.out.some(d => d.type === 'event') && baseline.out.some(d => d.type === 'girder'), '11.4/6 production sample includes road zones and rows');
      for (const skin of skins) for (const full of [false,true]) for (const batch of [20,260]) {
        eq(generate(seed, skin, full, batch).signature, baseline.signature, `11.4/6 raw obstacle/zone/coin/all-extra equality seed${seed}/${skin}/${full}/${batch}`);
      }
      // Reuse every callback's actual placement history after a previous normal run.
      baseline.gen.reset(999); baseline.gen.generateUntil(10000);
      eq(generate(seed, 'hulk', true, 260, baseline.gen).signature, baseline.signature, '11.4/6 previous normal run does not leak extra history');
      const zones = baseline.out.filter(d => d.type === 'event');
      eq(json(zones.map(z => z.serial)), json(zones.map((_,i) => i+1)), '11.4/6 stable zone serials');
    }
    ok(signatures[3] !== signatures[4], '11.4/6 different local days produce different raw roads');

    // Both inventory-dependent normal chances remain intact, with an unconditional draw.
    for (const [Type, method, key, cfg] of [[WebPowerup,'_placeCartridge','webCharges',CONFIG.web], [IronSpiderPowerup,'_placeCore','ironCount',CONFIG.iron]]) {
      const power = Object.assign(Object.create(Type.prototype), { getMaxCharges: () => 3 });
      const placed = (daily, full) => {
        game.state[key] = full ? 99 : 0; power._lastPickupD = -Infinity;
        let draws = 0, count = 0;
        power[method]({ daily, A:1000, routeFree:[1000,1040], route:1, farFromPickup:()=>true, rng:()=>{draws++;return (cfg.pickupChanceFull+cfg.pickupChance)/2;}, push:()=>count++ });
        eq(draws,1,'11.4/6 placement draw always consumed'); return count;
      };
      eq(placed(false,false),1,'11.4/6 normal empty chance retained'); eq(placed(false,true),0,'11.4/6 normal full chance retained');
      eq(placed(true,false),1,'11.4/6 daily uses configured empty chance'); eq(placed(true,true),1,'11.4/6 daily full uses same chance');
    }
    // The real spawn/remove/collect paths mutate pooled instances, never the raw descriptors.
    const h = rowHarness(20), raw = generate(1,'spider',false,20).out, before = json(raw);
    for (const d of raw.filter(d => d.type === 'coin' || d.type === 'car').slice(0,80)) h.ob._spawn(d);
    ok(h.ob.active.length > 0 && h.ob.coins.length > 0,'11.4/6 real spawn has breakable meshes and coins');
    for (const o of [...h.ob.active]) h.ob.remove(o);
    for (const c of h.ob.coins) { c.x = h.player.x; c.z = 0; c.y = .6; }
    h.ob._collectCoins();
    eq(h.ob.active.length,0,'11.4/6 actual mesh removal ran'); eq(h.ob.coins.length,0,'11.4/6 actual collection ran');
    eq(json(raw),before,'11.4/6 broken mesh/collected coin cannot rewrite raw road');

    // Original two-draw algorithm is an independent reference for the shared optional buffer.
    const reference = (rng, safePrev, aim, d) => {
      const roll=rng(),pick=rng(),cands=[];
      if(roll<doubleChance(d)) for(let c=0;c<3;c++) if(c!==aim)cands.push([c!==0,c!==1,c!==2]);
      if(!cands.length)cands.push([aim===0,aim===1,aim===2]);
      const deadly=cands[Math.min(cands.length-1,Math.floor(pick*cands.length))];
      let delta=0;for(let p=0;p<3;p++)if(safePrev[p]){let near=3;for(let c=0;c<3;c++)if(!deadly[c])near=Math.min(near,Math.abs(p-c));delta=Math.max(delta,near);}
      return {deadly,delta,warn:Math.max(warnAt(d),floorW(delta,d))};
    };
    for (const seed of seeds) for (const d of [1200,3000,10000,30000]) for (let aim=0;aim<3;aim++) for(const safePrev of [[true,true,true],[true,false,false],[false,true,true]]) {
      eq(json(nextRow(createRng(seed),safePrev,aim,d)),json(reference(createRng(seed),safePrev,aim,d)),'11.4/6 normal nextRow exactly matches original');
    }
    const chaser = { mode:'away', hunt(){this.hunting=true;}, endHunt(){this.hunting=false;} };
    const director = new RoadEvents({ player:h.player, obstacles:h.ob, chaser });
    game.world=h.world;game.halted=false;game.speedOverride=null;game.swing=game.wall=game.web=game.heroSpecials=null;
    game.state.mode='running';game.state.intro=false;game.state.tracerTime=0;
    h.player.controlsLocked=false;h.player.y=5;
    const pool=director.dailyRows, buffers=pool.map(r=>r.deadly);
    for(const seed of seeds) for(const kind of ['venom','goblin']) {
      h.ob.seed=seed;game.state.course=Object.freeze({kind:'daily',seed});
      const zones=[{kind,d:5000,len:1200,serial:1},{kind,d:10000,len:1200,serial:2}];
      const plans=[];
      for(const zone of zones) {
        h.world.distance=zone.d;director._begin(zone);
        const rng=createRng((seed^0x9e3779b9^Math.imul(zone.serial,0x27d4eb2d))>>>0);
        const expected=Array.from({length:8},()=>reference(rng,[true,true,true],Math.floor(rng()*3),zone.d));
        eq(json(pool.map(({deadly,delta,warn})=>({deadly,delta,warn}))),json(expected),'11.4/6 eight prebuilt rows: aim draw then two nextRow draws');
        eq(director.rng(),rng(),'11.4/6 exactly24 draws per zone, including unplayed rows');
        for(const row of pool)for(let lane=0;lane<3;lane++) {
          let delta=3;for(let safe=0;safe<3;safe++)if(!row.deadly[safe])delta=Math.min(delta,Math.abs(lane-safe));
          ok(row.warn>=floorW(delta,zone.d)-1e-12,'11.4/6 all three starting lanes preserve floorW');
          ok(row.warn-delta*(CONFIG.laneSwitchTime+CONFIG.events.switchSlack)-CONFIG.events.inputSlack>=.4,'11.4/6 every row retains reaction>=0.4s');
        }
        plans.push(json(pool.map(r=>r.deadly)));director._end(true);
      }
      // Enter the first zone under a personal power, then reach zone2 normally.
      director.reset();h.world.distance=zones[0].d;game.heroSpecials={active:true};h.ob.hooks.onEventZone(zones[0]);director.update(0);
      eq(director.active,null,'11.4/6 personal power still skips zone1');game.heroSpecials=null;
      h.world.distance=zones[1].d;h.ob.hooks.onEventZone(zones[1]);director.update(0);
      eq(json(pool.map(r=>r.deadly)),plans[1],'11.4/6 skipping zone1 cannot drift zone2');director._end(true);
      for(const dt of [1/30,1/60]) for(const speed of [speedAt(zones[1].d),70]) for(let lane=0;lane<3;lane++) {
        director.reset();h.player.lane=lane;h.player.x=laneX(lane);game.state.speed=speed;h.world.distance=zones[1].d;director._begin(zones[1]);
        eq(json(pool.map(r=>r.deadly)),plans[1],'11.4/6 player lane/FPS/jet do not enter the daily plan');
        let played=0; actualRows=[];
        for(let t=0;t<CONFIG.events[kind].duration+2 && director.active;t+=dt) {
          h.world.distance+=speed*dt;director.update(dt);played=Math.max(played,director.dailyIndex);
          if(director.strike)ok(director.strike.warn>=floorW(director.strike.delta,h.world.distance)-1e-3,'11.4/6 real Venom warning safety');
        }
        ok(played>0&&played<=8,'11.4/6 production playback consumes a bounded plan');
        eq(json(actualRows),json(JSON.parse(plans[1]).slice(0,played)),'11.4/6 each actual strike/bomb row matches the same planned deadly prefix for all3 lanes/FPS/jet');actualRows=null;
        if(director.active)director._end(true);
        eq(director.dailyRows,pool,'11.4/6 plan pool never replaced');pool.forEach((r,i)=>eq(r.deadly,buffers[i],'11.4/6 deadly buffers reused'));
      }
    }
    // Daily never reads player.lane while planning or choosing a row; normal still aims at it.
    game.state.course=null;h.ob.seed=1;h.world.distance=1200;game.state.speed=20;
    const aimed=[];
    for(let lane=0;lane<3;lane++){director.reset();h.player.lane=lane;director._begin({kind:'venom',d:1200,len:1000});director.t=CONFIG.events.venom.intro;director._venom(0);aimed.push([...director.strike.deadly]);director._end(true);}
    eq(json(aimed),'[[true,false,false],[false,true,false],[false,false,true]]','11.4/6 normal Venom still aims at the player');

    const curveSource=readFileSync(new URL('../src/curve.js',import.meta.url),'utf8');
    let randomCalls=0;
    const curve=runInNewContext(curveSource.replace(/^import .*$/gm,'').replaceAll('export ','')+'\ncurve;',{
      CONFIG,createRng,speedAt,THREE:{Material:class {},ShaderChunk:{project_vertex:'mvPosition = modelViewMatrix * mvPosition;'},MathUtils:REAL_THREE.MathUtils},
      Math:Object.assign(Object.create(Math),{random:()=>{randomCalls++;return .37;}}),Float32Array,
    });
    const sample=(seed,dt,jet)=>{
      curve.reset({kind:'daily',seed});const points=[];let at=0;
      for(let target=0;target<=30000;target+=100){
        while(at<target){at=Math.min(target,at+(jet?70:speedAt(at))*dt);curve.update(at,jet?70:speedAt(at));}
        curve.update(target,jet?70:speedAt(target));points.push([curve.bank,...curve.uniforms.curveX.value]);
      }return json(points);
    };
    for(const seed of seeds){
      const randomBefore=randomCalls;
      const expected=sample(seed,1/60,false);
      eq(sample(seed,1/30,false),expected,'11.4/6 curve each100m over30km independent of FPS');
      eq(sample(seed,1/30,true),expected,'11.4/6 curve each100m over30km independent of jet/lookahead planning');
      eq(randomCalls,randomBefore,'11.4/6 daily curve never consumes global Math.random');
      curve.reset();curve.update(0,11);curve.update(900,32);
      eq(sample(seed,1/60,false),expected,'11.4/6 normal curve history cleared before same daily seed');
      curve.reset({kind:'daily',seed});curve.update(0,70);
      const rng=createRng((seed^0x85ebca6b)>>>0);
      eq(curve._pieces[0].s1,(CONFIG.curve.straightMin+rng()*(CONFIG.curve.straightMax-CONFIG.curve.straightMin))*speedAt(0),'11.4/6 exact curve salt and plan-start speedAt(s0)');
    }
    ok(randomCalls>0,'11.4/6 normal curve retains Math.random');
    eq(sample(seeds[3],1/60,false)===sample(seeds[4],1/60,false),false,'11.4/6 local days have distinct curves');
    let resetBeforeWorld=false;
    game.curve={reset(course){eq(course,game.state.course,'11.4/6 explicit curve reset receives sealed context');resetBeforeWorld=true;}};
    game.systems=[];game.intro=null;game.world={reset(){ok(resetBeforeWorld,'11.4/6 curve reset before world/system generation');}};game.player={reset(){}};
    game._resetRun(false);
    console.log('11.4 task6: 11 heroes x empty/full x 20/260m x 6 seeds; 30km curve FPS/jet; 24-draw pooled zone fairness passed');
  } finally {
    events.removeEventListener('strikeWarn',rowListener);events.removeEventListener('goblinToss',rowListener);
    Object.assign(game,saved);Object.assign(game.state,savedState);Object.assign(game.mult,savedMult);globalThis.document=savedDocument;
  }
}

// ---------- 11.4 task 7: real clock/camera/rigs, normal-pass capture, every exit ----------
{
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const { mockCanvas } = await import('./mock-canvas.mjs');
  const source = name => readFileSync(new URL(`../src/${name}.js`, import.meta.url), 'utf8');
  let now = 0, slow = false, copyError = false, reduced = false, copies = 0, canvases = 0;
  class Element extends EventTarget {
    constructor(tag) { super(); this.tagName = tag; this.style = {}; this.children = []; this.attrs = {}; this.namespaceURI = 'http://www.w3.org/2000/svg'; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    appendChild(n) { this.children.push(n); return n; }
  }
  const doc = new EventTarget(); doc.hidden = false; doc.body = new Element('body');
  doc.createElementNS = (ns, tag) => new Element(tag);
  doc.createElement = tag => {
    if (tag !== 'canvas') return new Element(tag);
    canvases++; const canvas = mockCanvas(), ctx = canvas.getContext('2d');
    ctx.drawImage = () => { copies++; if (slow) now += 9; if (copyError) throw Error('lost context'); };
    return canvas;
  };
  const savedDocument = globalThis.document; globalThis.document = doc;
  const names = ['createSpiderman','createHelloKitty','createGwen','createMiles','createRaimi','createMcuSpidey','createIronMan','createPanther','createBatman','createCap','createHulk','createIronSpider'];
  const models = deathModelModules.map((m, i) => m[names[i]]());
  globalThis.document = savedDocument;
  const win = new EventTarget(); win.innerWidth = 390; win.innerHeight = 844; win.matchMedia = () => ({ matches: reduced });
  const log = [], bus = new EventTarget(), credits = new Set(); let seq = 0;
  const emit = (name, detail = {}) => { log.push({ name, detail, at: now }); bus.dispatchEvent(new CustomEvent(name, { detail })); };
  bus.addEventListener('runFinalized', e => credits.add(e.detail.runId));
  const globals = { CONFIG, THREE: REAL_THREE, emit, events: bus, performance: { now: () => now }, document: doc, window: win, rigOf: deathRigOf };
  const load = (name, exports, extra = {}) => runInNewContext(source(name).replace(/^import .*$/gm, '').replaceAll('export ', '') + `\n({${exports}});`, { ...globals, ...extra });
  const { game: g, DEATH_CAUSES: causes, deathCauseForHit: closeCauseForHit } = load('game', 'game,DEATH_CAUSES,deathCauseForHit', {
    beginRun: () => `task7:${++seq}`, createCourse: () => ({}), getRecords: () => ({ bestScore: 0, bestDistanceM: 0 }),
    finalizeRun: input => Object.freeze({ ...input, distance: input.distance, status: input.status }),
  });
  const { MenuView, CameraRig } = load('camera', 'MenuView,CameraRig', { game: g, curve: { bank: 0, offsetAt: () => 0 } });
  const { DeathCloser, sampleDeathClose, closeBezier } = load('death-closer', 'DeathCloser,sampleDeathClose,closeBezier', { DEATH_CAUSES: causes });
  const { Chaser: RealChaser } = load('chaser', 'Chaser', { game:g, deathCauseForHit:closeCauseForHit });
  const root = new REAL_THREE.Group(); for (const m of models) root.add(m.root);
  const player = { root, model: models[0], x: 0, y: 0, floorY: 0, override: null, overrideTimer: 0, controlsLocked: false,
    reset() { this.controlsLocked = false; }, update() {}, handleAction() { throw Error('closed gameplay input'); } };
  const camera = new REAL_THREE.PerspectiveCamera(60, 390 / 844, .1, 200), rig = new CameraRig(camera);
  g.camera = camera; g.cameraRig = rig; g.player = player; g.world = { reset() {}, update() {} }; g.tapToStart = false;
  const chaser = { root: new REAL_THREE.Group(), shadow: new REAL_THREE.Group(), _pickShotSide: () => 1, update() { throw Error('old Chaser clock'); } };
  chaser.root.position.set(0, 0, 5); g.chaser = chaser;
  const view = new MenuView(camera, player, Object.fromEntries(models.map((m, i) => [i, m])));
  const canvas = new Element('canvas'); canvas.width = 780; canvas.height = 1688;
  g.renderer = { domElement: canvas, getContext: () => ({ isContextLost: () => false }) };
  const closer = g.deathCloser = new DeathCloser(g, view, doc, win);
  // Adapter double proves sequence ownership/release, NOT task8's unimplemented real mesh pool.
  const art = g.deathArt = { available: 47, active: 0, visibleMeshes: 0, acquisitions: 0,
    acquire() { this.acquisitions++; this.active = 47; this.available = 0; this.visibleMeshes = 2; },
    update(p) { this.lastPose = p; }, release() { this.available = 47; this.active = this.visibleMeshes = 0; } };
  let cleanups = 0;
  g.heroSpecials = { reset() { cleanups++; root.scale.setScalar(.3); camera.fov = 30; } };
  const p = {}, C = CONFIG.deathClose;
  const recipe = {
    freezeMs:120,skipAfterMs:250,skipFadeMs:80,snapshotWidth:768,snapshotHeight:432,slowWidth:512,slowHeight:288,copyBudgetMs:8,
    fitMin:4.8,fitMargin:.60,fitSide:1.8,fitUp:1.3,fitBack:4.8,firstCameraFraction:.40,fov:60,mouthFov:56,mouthDolly:.35,jawNear:.15,jawFrustum:1.10,mouthBack:.60,
    lungeGap:.25,lungePitch:-18,meltY:.14,meltXZ:1.35,wobbleWidth:.035,wobbleWaves:6,wobbleRate:.025,wobbleRings:16,gooStart:.25,gooEnd:1.10,gooThickness:.08,
    wrapEnd:620,hideHero:760,shakeStart:580,shakeEnd:760,shakePeriod:60,armDegrees:25,yawDegrees:6,shakeWidth:.035,
    tendrils:6,spiralTurns:1.5,spiralRadius:.55,spiralTaper:.10,spiralFloor:.02,spiralHeight:.70,tubeBase:.10,tubeTip:.035,cocoonStart:.72,cocoonExtra:.30,cocoonMargin:.18,
    jawSnapMs:1080,reducedJawSnapMs:500,salivaFadeMs:1120,teeth:24,toothWidth:.035,toothHeight:.10,salivaStart:.08,salivaEnd:.55,salivaWidthStart:3,salivaWidthEnd:1,salivaAlpha:.65,
    tongueHeight:.22,eyeY:.08,eyeWidth:.23,eyeHeight:.12,eyeVertices:26,eyeAngle:35,jawOpen:.65,jawClosed:.10,irisRadius:.75,
    popMs:60,popTurnMs:40,popStart:.78,popPeak:1.04,wordShakeMs:90,wordPeriod:30,wordShakeX:3,wordShakeY:2,holdMs:120,fadeMs:120,
    reducedWordFadeInMs:60,reducedWordHoldMs:80,reducedWordFadeOutMs:100,font:72,smallFont:68,wordWidth:280,wordHeight:100,starWidth:320,starHeight:180,
    smallWordWidth:260,smallWordHeight:96,smallStarWidth:296,smallStarHeight:166,smallViewport:360,starPoints:20,outline:4,
    ink:'#0d0d14',black:'#050509',body:'#14141b',cream:'#fdf7e6',yellow:'#ffd23a',gloss:'#ffffff',rim:'#c4d0ff',teethColor:'#f4f4f6',gum:'#b8283c',mouth:'#5c0a16',mouthDark:'#1d0207',tongue:'#c83b68',
    gagPeakMs:520,inkStartMs:780,headStarRadius:10,headStarSpacing:24,bubbleWidth:96,bubbleHeight:56,smokeStart:16,smokeEnd:36,gapScale:.55,
  };
  for(const [key,value] of Object.entries(recipe))eq(C[key],value,`11.4/7 design recipe ${key}`);
  assert.deepEqual(C.salivaX,[.20,.40,.60,.80]);assert.deepEqual(C.eyeX,[.16,.61]);assert.deepEqual(C.hornRadii,[12,20,28]);assert.deepEqual(C.smokeColors,['#fdf7e6','#aeb3bf','#6a7180']);checks+=4;
  const at = (t, low = false) => sampleDeathClose(p, t, low, true, 1.3765, 1.6802);
  assert.deepEqual(Array.from(C.beats), [0,180,400,780,1200,1500]); assert.deepEqual(Array.from(C.reducedBeats), [0,100,220,380,560,800]); checks += 2;
  eq(at(0).timeScale, 1, '11.4/7 B1 starts at timeScale1'); eq(at(60).timeScale, .5, '11.4/7 0-120 linear'); eq(at(120).timeScale, 0, '11.4/7 freezes120');
  for (const [t, beat] of [[179,1],[180,2],[399,2],[400,3],[779,3],[780,4],[1199,4],[1200,5],[1499,5]]) eq(at(t).beat, beat, `11.4/7 beat boundary${t}`);
  eq(at(400).venomY,.14,'11.4/7 meltY'); eq(at(400).venomXZ,1.35,'11.4/7 meltXZ');
  eq(at(180).gooRadius,.25*1.3765,'11.4/7 goo start width'); eq(at(400).gooRadius,1.10*1.3765,'11.4/7 goo end width');
  eq(at(200).wobble,.035*1.3765,'11.4/7 wobble .035W'); eq(at(200).wobblePhase,5,'11.4/7 wobble .025T');
  eq(at(620).wrap,1,'11.4/7 wrap reaches chest620'); eq(at(780).cocoonHeight,1.6802+.30,'11.4/7 cocoon end');
  eq(at(759).heroOpacity,1,'11.4/7 visible759'); eq(at(760).heroOpacity,0,'11.4/7 hide760');
  for (const start of [580,640,700]) { ok(Math.abs(at(start).shake)<1e-12,'11.4/7 shake phase starts0'); ok(Math.abs(at(start+60).shake)<1e-12,'11.4/7 shake phase ends0'); ok(Math.abs(at(start+15).arm-25*Math.PI/180)<1e-12,'11.4/7 shoulder25 degrees'); }
  eq(at(780).jawGap,.65,'11.4/7 jaw open'); eq(at(1080).jawGap,.10,'11.4/7 jaw .10 at1080'); eq(at(1200).jawGap,0,'11.4/7 jaw sealed1200');
  eq(at(1080).iris,.75,'11.4/7 iris diagonal .75'); eq(at(1200).black,1,'11.4/7 full black1200'); eq(at(1120).salivaOpacity,0,'11.4/7 saliva fade1120');
  // R4 (design R section) replaces the old "out until 1080" tongue: out by 840, licks, back by 1080.
  eq(at(780).tongue,0,'11.4/R4 tongue starts in the jaw'); eq(at(840).tongue,.22,'11.4/R4 tongue.22H by840'); eq(at(1000).tongue,.22,'11.4/R4 tongue out while licking');
  ok(Math.abs(at(1040).tongue-.11)<1e-12,'11.4/R4 tongue half back at1040'); eq(at(1080).tongue,0,'11.4/R4 retract1080');
  eq(at(840).tongueX,.30,'11.4/R4 lick from .30W'); ok(Math.abs(at(920).tongueX-.5)<1e-12,'11.4/R4 lick mid'); eq(at(1000).tongueX,.70,'11.4/R4 lick to .70W');
  ok(Math.abs(at(920).tongueRise-.04)<1e-12,'11.4/R4 lick rise .04H'); ok(Math.abs(at(920).tongueCurl-35*Math.PI/180)<1e-12,'11.4/R4 curl35');
  eq(at(1000).eyeHeight,.12,'11.4/R4 eyes open1000'); eq(at(1080).eyeHeight,.07,'11.4/R4 squint .07 at1080'); eq(at(1080,true).eyeHeight,.12,'11.4/R4 reduced no squint');
  assert.deepEqual(C.toothPattern,[1,.62,.86,.5,.92,.7,1,.58,.88,.66,.95,.54],'11.4/R4 tooth pattern');checks++;eq(C.toothLean,.30,'11.4/R4 tip lean');
  // R3 living cocoon
  for(const s of [580,640,700]){eq(at(s).pulseXZ,1,'11.4/R3 pulse starts1');ok(Math.abs(at(s+30).pulseXZ-1.08)<1e-12,'11.4/R3 xz1.08');ok(Math.abs(at(s+30).pulseY-.96)<1e-12,'11.4/R3 y.96');}
  eq(at(579).pulseXZ,1,'11.4/R3 before struggle');eq(at(760).pulseXZ,1,'11.4/R3 after struggle');eq(at(610,true).pulseXZ,1,'11.4/R3 reduced none');
  // R2 cry bubble window and pop
  for(const [t,v] of [[639,0],[640,1],[779,1],[780,0]])eq(at(t).cry,v,'11.4/R2 cry window '+t);
  eq(at(640).cryScale,.6,'11.4/R2 pop .6');eq(at(680).cryScale,1.08,'11.4/R2 pop1.08');eq(at(700).cryScale,1,'11.4/R2 pop1');
  for(const [t,v] of [[219,0],[220,1],[379,1],[380,0]])eq(at(t,true).cry,v,'11.4/R2 reduced still window '+t);eq(at(300,true).cryScale,1,'11.4/R2 reduced no pop');
  eq(sampleDeathClose({},700,false,false,1,1).cry,0,'11.4/R2 never for other causes');
  assert.deepEqual(C.cries,['İMDAT!','YİNE Mİ?!','HOP HOP!'],'11.4/R2 cries');checks++;
  // R5 per-glyph stagger
  eq(at(1212).glyphScales[1],.78,'11.4/R5 glyph1 starts1212');eq(at(1252).glyphScales[1],1.04,'11.4/R5 glyph1 peak');eq(at(1272).glyphScales[1],1,'11.4/R5 glyph1 settles');
  eq(at(1288).glyphScales[4],1.04,'11.4/R5 glyph4 peak 1248+40');eq(at(1308).glyphScales[4],1,'11.4/R5 glyph4 settles');
  ok(at(1220,true).glyphScales.every(v=>v===1),'11.4/R5 reduced no stagger');
  eq(at(1200).wordScale,.78,'11.4/7 pop .78'); eq(at(1240).wordScale,1.04,'11.4/7 pop1.04'); eq(at(1260).wordScale,1,'11.4/7 pop ends60');
  eq(at(1380).wordOpacity,1,'11.4/7 hold120'); eq(at(1440).wordOpacity,.5,'11.4/7 fade120linear');
  eq(at(1290).wordShake,0,'11.4/7 word shake ends90'); eq(at(620,true).wordOpacity,1,'11.4/7 reduced fade60'); eq(at(700,true).wordOpacity,1,'11.4/7 reduced hold80'); eq(at(750,true).wordOpacity,.5,'11.4/7 reduced fade100');
  ok(Math.abs(closeBezier(.5,.4,0,.2,1)-.77556)<.00002,'11.4/7 actual bezier inversion');
  let savedPose, beforeCredit, beforeCopies;
  const begin = (cause='venom', low=false, index=0, width=390, height=844, trigger=null) => {
    reduced=low; doc.hidden=false; win.innerWidth=width;win.innerHeight=height; now+=2000;
    player.model=models[index]; for (const m of models) m.root.visible=m===player.model;
    root.position.set(.3,0,0);root.quaternion.identity();root.scale.setScalar(1);
    rig.owner='run';g.start();rig.resize(width,height);rig.snap(player);rig.setDolly(.7,.2,.1,.5);rig.setTilt(true);rig.kick(.11);
    savedPose={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,aspect:camera.aspect,root:root.position.clone(),scale:root.scale.clone(),
      scalars:closer.rigKeys.map(k=>rig[k]),vectors:closer.rigVectors.map(e=>rig[e.k].clone())};
    beforeCredit=credits.size;beforeCopies=copies;
    if(trigger)trigger();else ok(g.sealDeathCause(cause),'11.4/7 actual death seal');
    eq(g.state.deathCause,cause,'11.4/7 first accepted cause reaches closer');
    ok(camera.position.equals(savedPose.position)&&camera.quaternion.equals(savedPose.quaternion)&&camera.fov===savedPose.fov,'11.4/7 C0 unchanged BEFORE normal render');
    eq(copies,beforeCopies,'11.4/7 no copy before render');
    g.update(.016);eq(credits.size,beforeCredit+1,'11.4/7 credit before presentation');
  };
  const capture=()=>{closer.afterRender(now);eq(copies,beforeCopies+1,'11.4/7 exactly one normal-pass copy');closer.afterRender(now);eq(copies,beforeCopies+1,'11.4/7 second afterRender no copy');};
  const restored=()=>{
    eq(closer.active,false,'11.4/7 active0');eq(closer.pendingSnapshot,false,'11.4/7 pending frame0');eq(closer.closerRAF,0,'11.4/7 closerRAF0');eq(rig.owner,'run','11.4/7 camera owner run');
    ok(camera.position.equals(savedPose.position)&&camera.quaternion.equals(savedPose.quaternion),'11.4/7 restore position/quaternion before next start');
    eq(camera.fov,savedPose.fov,'11.4/7 restore FOV');eq(camera.aspect,savedPose.aspect,'11.4/7 restore aspect');
    assert.deepEqual(closer.rigKeys.map(k=>rig[k]),savedPose.scalars,'11.4/7 restore ALL shot/dolly/raise/tilt/kick scalars');checks++;
    closer.rigVectors.forEach((e,i)=>ok(rig[e.k].equals(savedPose.vectors[i]),'11.4/7 restore shot/look vectors'));
    ok(root.position.equals(savedPose.root)&&root.scale.equals(savedPose.scale),'11.4/7 restore root');
    eq(art.available,47,'11.4/7 adapter all47 returned');eq(art.active,0,'11.4/7 adapter active0');eq(art.visibleMeshes,0,'11.4/7 adapter visible0');
    eq(closer.overlay.layer.hidden,true,'11.4/7 DOM hidden');eq(credits.size,beforeCredit+1,'11.4/7 still one credit');
  };
  const tick=t=>{now=closer.startAt+t;closer.update(now);};
  begin();capture();const score=g.result.score;tick(1499);eq(g.state.lastPageReady,false,'11.4/7 1499notready');tick(1500);eq(g.state.lastPageReady,true,'11.4/7 1500ready');restored();eq(g.result.score,score,'11.4/7 sealed score');
  eq(log.filter(e=>e.name==='gameover'&&e.detail.cause==='venom').length,1,'11.4/7 one gameover');g.gameOver('bomb');eq(g.state.deathCause,'venom','11.4/7 second gameover0');
  begin('venomEvent',true);capture();const reducedPose=camera.position.clone(), reducedQ=camera.quaternion.clone();
  for(let t=0;t<=799;t+=17){tick(t);ok(camera.position.equals(reducedPose)&&camera.quaternion.equals(reducedQ)&&camera.fov===savedPose.fov,'11.4/7 reduced camera0');eq(closer.pose.shake,0,'11.4/7 reduced shake0');eq(closer.pose.arm,0,'11.4/7 reduced arm0');eq(closer.pose.wobble,0,'11.4/7 reduced wobble0');}
  tick(799);eq(g.state.lastPageReady,false,'11.4/7 reduced799notready');tick(800);eq(g.state.lastPageReady,true,'11.4/7 reduced800ready');restored();
  for(const skipTime of [0,249,250,779,1080,1380]){
    begin();capture();tick(skipTime);const accepted=closer.skip(now);eq(accepted,skipTime>=250,`11.4/7 tap${skipTime}`);
    if(accepted){const n=log.filter(e=>e.name==='gulp'&&e.detail.runId===g.state.runId).length;now+=79;closer.update(now);eq(g.state.lastPageReady,false,'11.4/7 skip79notready');now++;closer.update(now);eq(g.state.lastPageReady,true,'11.4/7 skip80ready');eq(log.filter(e=>e.name==='gulp'&&e.detail.runId===g.state.runId).length,n,'11.4/7 cancelled remaining audio hooks');}else{eq(closer.skipAt,null,'11.4/7 early tap not queued');tick(1500);}
    restored();
  }
  const pointer=(type,id)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId:id,pointerType:'touch',button:0});win.dispatchEvent(e);};
  begin();capture();tick(300);pointer('pointerup',1);eq(closer.skipAt,null,'11.4/7 old pointerup ignored');pointer('pointerdown',2);pointer('pointercancel',2);eq(closer.skipAt,null,'11.4/7 cancelled pointer ignored');pointer('pointerdown',3);pointer('pointerup',4);eq(closer.skipAt,null,'11.4/7 other finger ignored');pointer('pointerdown',3);pointer('pointerup',3);ok(closer.skipAt!==null,'11.4/7 fresh down accepted');now+=80;closer.update(now);restored();
  for(const code of ['Enter','Space']){begin();capture();tick(250);const e=new Event('keydown',{cancelable:true});Object.assign(e,{code,repeat:false});win.dispatchEvent(e);ok(e.defaultPrevented,'11.4/7 keyboard consumed');now+=80;closer.update(now);restored();}
  for(const exit of ['pause0','hidden120','pagehide','menu','restart','contextloss','directReady']){
    begin();if(exit!=='pause0')capture();if(exit==='hidden120')tick(120);
    if(exit==='pause0')g.pause();else if(exit==='hidden120'){doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));}else if(exit==='pagehide')win.dispatchEvent(new Event('pagehide'));else if(exit==='contextloss')canvas.dispatchEvent(new Event('webglcontextlost'));else if(exit==='directReady')g.readyLastPage();else closer.finish(false);
    restored();
    if(exit==='menu'||exit==='restart'){
      let beforeReset=false;g.world.reset=()=>{beforeReset=true;eq(rig.owner,'run','11.4/7 restored before world/start/intro');ok(camera.position.equals(savedPose.position),'11.4/7 C0 before reset');};
      if(exit==='menu')g.toMenu();else g.restart();ok(beforeReset,'11.4/7 actual reset executes');g.world.reset=()=>{};
    }
  }
  // Every actual rig, cause and viewport: settled camera bounds, C0 and cleanup.
  for(const cause of Object.keys(causes))for(const [w,h] of [[390,844],[360,740],[844,390]])for(let index=0;index<11;index++){
    begin(cause,false,index,w,h);const acquisitions=art.acquisitions;capture();
    const lead=cause==='venom'||cause==='venomEvent'?0:300; // G1: every other cause leads with its 300 ms cause beat
    if(lead){tick(150);eq(camera.fov,savedPose.fov,'11.4/G cause beat keeps the run FOV');eq(closer.overlay.gag.filter(n=>Number(n.attrs.opacity)>0).length,C.gags[cause][8],'11.4/G cause beat shows the cause impact lines');
      eq(closer.overlay.glyphs.map(n=>n.textContent).join(''),causes[cause].word,'11.4/G cause word at the hit point');ok(closer.overlay.word.style.left.endsWith('px'),'11.4/G cause word placed at the projected hit point');}
    tick(lead+400);
    eq(art.acquisitions-acquisitions,1,'11.4/G every cause acquires the gulp pool');
    {
      camera.updateMatrixWorld(true);const bounds=closer.box;
      for(let i=0;i<8;i++){const corner=new REAL_THREE.Vector3(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,i&4?bounds.max.z:bounds.min.z).project(camera);ok(Math.abs(corner.x)<=.84&&Math.abs(corner.y)<=.84,`11.4/7 projected bounds ${cause}/${index}/${w} ${corner.x},${corner.y}`);}
      const center=closer.L.clone().project(camera);ok(Math.abs(center.x)<1e-12&&Math.abs(center.y)<1e-12,'11.4/7 L centered');
      tick(lead+700);eq(closer.overlay.cry.style.opacity,'1','11.4/R2 cry visible700');ok(closer.cryLeft>=12&&closer.cryTop>=12&&closer.cryLeft+closer.cryW<=w-12&&closer.cryTop+closer.cryH<=h-12,`11.4/R2 cry inside screen ${index}/${w}x${h}`);
      eq(closer.cryW,w<=360?96:104,'11.4/R2 cry width');eq(closer.cryH,w<=360?48:52,'11.4/R2 cry height');tick(lead+780);eq(closer.overlay.cry.style.opacity,'0','11.4/R2 hidden at jaws780');eq(closer.overlay.glyphs.map(n=>n.textContent).join(''),'GULP!','11.4/G the pooled word becomes GULP! after the cause beat');
    }
    tick(lead+1499);eq(g.state.lastPageReady,false,'11.4/G not ready before lead+1500');tick(lead+1500);eq(g.state.lastPageReady,true,'11.4/G ready at lead+1500 (1800 for non-Venom)');restored();
  }
  // G2 for a non-Venom cause: skip 249/250 + 80 ms, pause at 0, cause sound then the five hooks shifted by 300 (reduced 150).
  begin('train');capture();tick(249);eq(closer.skip(now),false,'11.4/G train tap249 ignored');tick(250);eq(closer.skip(now),true,'11.4/G train tap250 accepted');now+=80;closer.update(now);eq(g.state.lastPageReady,true,'11.4/G train skip -> last page after 80 ms');restored();
  begin('barrier');g.pause();eq(g.state.lastPageReady,true,'11.4/G barrier pause at 0 -> last page');restored();
  for(const low of [false,true]){
    begin('car',low);capture();const hooks=['venomLunge','venomGoo','venomWrap','jawSnap','gulp'],times=(low?[0,100,220,500,560]:[0,180,400,1080,1200]).map(t=>t+(low?150:300));
    tick(0);for(const t of times)tick(t);
    assert.deepEqual(log.filter(e=>e.detail.runId===g.state.runId&&['horn',...hooks].includes(e.name)).map(e=>e.name),['horn',...hooks],'11.4/G car: horn at 0, then the five gulp hooks');checks++;
    assert.deepEqual(log.filter(e=>e.detail.runId===g.state.runId&&hooks.includes(e.name)).map(e=>e.at-closer.startAt),times,'11.4/G gulp hooks shifted by the cause beat');checks++;
    tick(low?950:1800);restored();
  }
  for(const [runs,cry] of [[0,'İMDAT!'],[4,'YİNE Mİ?!'],[5,'HOP HOP!']]){g.album={runs,peak:0,commit(){}};begin();eq(closer.overlay.cryText.textContent,cry,'11.4/R2 cry = finishedRunsBefore%3');capture();tick(1500);restored();}g.album=null;
  begin();capture();const canvasCount=canvases;for(let i=0;i<17;i++)closer.resize(i%2?844:360,i%2?390:740);eq(canvases,canvasCount,'11.4/7 17resize canvas1');eq(copies,beforeCopies+1,'11.4/7 resize never recaptures');tick(1500);restored();
  slow=true;begin();capture();ok(closer.slowCopy,'11.4/7 >8ms selects512 next capture');tick(1500);slow=false;
  begin();capture();eq(closer.snapshot.width,512,'11.4/7 slow fallback512');eq(closer.snapshot.height,288,'11.4/7 slow fallback288');tick(1500);
  copyError=true;begin('train');capture();eq(closer.snapshotFallback,true,'11.4/7 copy error draws cause fallback');tick(1800);copyError=false;
  const allocated=canvases;
  for(let i=0;i<100;i++){begin(i%2?'bomb':'venom');capture();tick(1800);restored();}
  eq(canvases,allocated,'11.4/7 100replay creates no canvas');ok(cleanups>0,'11.4/7 post-copy power cleanup');
  for(const low of [false,true]){
    begin('venom',low);capture();
    const times=low?[0,100,220,500,560]:[0,180,400,1080,1200],hooks=['venomLunge','venomGoo','venomWrap','jawSnap','gulp'];
    for(const t of times)tick(t);
    assert.deepEqual(log.filter(e=>e.detail.runId===g.state.runId&&hooks.includes(e.name)).map(e=>e.name),hooks,'11.4/7 all five sound hooks in order, no caught/gulpClose alias');checks++;
    assert.deepEqual(log.filter(e=>e.detail.runId===g.state.runId&&hooks.includes(e.name)).map(e=>e.at-closer.startAt),times,'11.4/7 exact sound times');checks++;
    eq(log.filter(e=>e.detail.runId===g.state.runId&&e.name==='caught').length,0,'11.4/7 old caught sound0');
    tick(low?800:1500);restored();
  }
  for(const cause of Object.keys(C.gags))for(const exit of ['natural','skip','hidden']){
    begin(cause,true);const acquisitions=art.acquisitions;capture();
    const rootPose=root.position.clone(),rootScale=root.scale.clone(),rootQ=root.quaternion.clone();
    tick(100);eq(closer.overlay.word.style.opacity,'1','11.4/G reduced cause word still 0-150');eq(closer.overlay.word.style.transform.includes('scale(0.62)'),true,'11.4/G reduced: no pop');
    tick(300);ok(root.position.equals(rootPose)&&root.scale.equals(rootScale)&&root.quaternion.equals(rootQ),'11.4/7 every D reduced root0');
    if(exit==='natural'){tick(949);eq(g.state.lastPageReady,false,'11.4/G reduced 949 not ready');tick(950);}
    else if(exit==='skip'){ok(closer.skip(now),'11.4/7 every D reduced skip');now+=80;closer.update(now);}
    else{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));}
    eq(g.state.lastPageReady,true,'11.4/7 every D reduced/skip/background same ending');eq(art.acquisitions,acquisitions+1,'11.4/G reduced also acquires the gulp pool');restored();
  }
  begin();capture();tick(595);
  const expectedArm=closer.armL.clone().multiply(new REAL_THREE.Quaternion().setFromAxisAngle(new REAL_THREE.Vector3(0,0,1),25*Math.PI/180));
  ok(closer.heroRig.shoulderL.quaternion.angleTo(expectedArm)<1e-7,'11.4/7 actual shoulder local z flail25');
  tick(780);ok(closer.heroRig.shoulderL.quaternion.angleTo(closer.armL)<1e-7,'11.4/7 shoulder pose restored780');
  // Old event/Off callbacks may still arrive synchronously after sealing.
  const road=source('road-events'),release=road.slice(road.indexOf('  _releaseDolly() {'),road.indexOf('\n  _goblin(dt)'));
  const oldEvent=runInNewContext(`new class { ${release} }`,{game:g,V:CONFIG.events.venom});oldEvent.cameraRig=rig;oldEvent.dollyOwned=true;
  const dollyBefore=rig._dollyTo;oldEvent._releaseDolly();eq(rig._dollyTo,dollyBefore,'11.4/7 stale event dolly release0');eq(oldEvent.dollyOwned,false,'11.4/7 stale dolly ownership consumed');
  const specialSource=source('powerups/hero-specials'),offSource=specialSource.slice(specialSource.indexOf('  deactivate(expired = false) {'),specialSource.indexOf('\n  reset() {',specialSource.indexOf('  deactivate(expired = false) {')));
  const oldSpecial=runInNewContext(`new class { ${offSource} }`,{game:g});oldSpecial.active=true;oldSpecial.deactivate(true);eq(oldSpecial.active,true,'11.4/7 late specialOff cannot mutate closed rig');
  const ironSource=source('powerups/ironspider'),suitOff=ironSource.slice(ironSource.indexOf('  _suitOff(withEvent) {'),ironSource.indexOf('\n  // Front crash or Venom catch'));
  const oldIron=runInNewContext(`new class { ${suitOff} }`,{game:g});oldIron.active=true;oldIron._suitOff(true);eq(oldIron.active,true,'11.4/7 late ironOff cannot mutate closed rig');
  tick(1500);restored();
  begin();capture();tick(180);
  ok(camera.position.distanceTo(savedPose.position.clone().lerp(closer.C1,.4))<1e-12,'11.4/7 B1 camera reaches40percent at180');
  eq(camera.fov,savedPose.fov+(60-savedPose.fov)*.4,'11.4/7 B1 FOV40percent');
  tick(400);const c1=camera.position.clone();eq(camera.fov,60,'11.4/7 B3 FOV60');
  tick(1080);ok(Math.abs(camera.position.distanceTo(c1)-.35)<1e-12,'11.4/7 mouth dolly.35m');eq(camera.fov,56,'11.4/7 mouth FOV56');
  eq(closer.pose.jawDistance,.25,'11.4/7 jaws near+.15');ok(Math.abs(closer.pose.jawHeight-2*.25*Math.tan(56*Math.PI/360)*1.10)<1e-12,'11.4/7 jaw frustum1.10');eq(closer.pose.mouthBack,.60,'11.4/7 inner plane.60');
  tick(1500);restored();
  for(const [w,h,font,ww,wh,sw,sh] of [[390,844,72,280,100,320,180],[360,740,68,260,96,296,166],[844,390,72,280,100,320,180]]){
    begin('venom',false,0,w,h);capture();tick(1200);
    eq(closer.overlay.word.style.fontSize,`${font}px`,'11.4/7 viewport font');eq(closer.overlay.word.style.width,`${ww}px`,'11.4/7 viewport word width');eq(closer.overlay.word.style.height,`${wh}px`,'11.4/7 viewport word height');
    eq(closer.overlay.punch.style.width,`${sw}px`,'11.4/7 viewport star width');eq(closer.overlay.punch.style.height,`${sh}px`,'11.4/7 viewport star height');
    const points=closer.overlay.punch.children[0].attrs.points.trim().split(' ');eq(points.length,40,'11.4/7 twenty outer star tips');eq(closer.overlay.glyphs.map(n=>n.textContent).join(''),'GULP!','11.4/7 Venom word, R5 one glyph per span');eq(closer.overlay.glyphs.length,6,'11.4/R5 six pooled glyphs');tick(1500);restored();
  }
  chaser.mode='away';
  begin('train',false,0,390,844,()=>RealChaser.prototype.catchPlayer.call(chaser,'train'));capture();eq(chaser.mode,'away','11.4/7 installed closer bypasses legacy catch/lunge/caught');tick(1800);restored();
  chaser.hooks={absorbCatch:()=>false};chaser.spare=0;chaser.catchPlayer=cause=>RealChaser.prototype.catchPlayer.call(chaser,cause);
  for(const [cause,hit] of [['venom',{kind:'side',obstacle:{type:'low'}}],['venomEvent',{kind:'side',obstacle:{type:'event',source:'venom'}}],['bomb',{kind:'side',obstacle:{type:'event',source:'goblin'}}]]){
    chaser.mode='away';
    begin(cause,false,0,390,844,()=>{RealChaser.prototype.onStumble.call(chaser,hit);eq(g.state.runClosing,false,'11.4/7 first actual side hit closer0');RealChaser.prototype.onStumble.call(chaser,hit);});
    capture();tick(1800);restored();
  }
  for(const cause of ['gap','unknown']){begin(cause,false,0,390,844,()=>g.gameOver(cause==='unknown'?undefined:cause));eq(g.state.lastPageReady,false,'11.4/7 direct/fallback gameOver waits for closer');capture();tick(1800);restored();}
  const expectedGags={train:[.8,.25,0,0,0,.18,-.12,0,2,null],wagon:[.8,.25,0,0,0,.18,-.12,0,2,null],car:[.6,.15,0,0,.08,.12,0,-.10,3,'horn'],barrier:[0,.20,0,0,.18,0,-.20,0,1,null],overhead:[0,0,.25,0,-.12,0,.10,0,3,'tap'],gap:[0,3.2,4.8,0,-1.4,0,0,0,1,'fall'],gate:[0,0,.25,0,-.12,0,.10,0,3,'ding'],girder:[.4,0,0,-.20,0,0,0,.15,2,'tap'],bomb:[0,0,.35,0,0,0,0,.20,4,null],unknown:[0,0,0,0,0,0,0,0,1,'tap']};
  assert.deepEqual(C.gags,expectedGags,'11.4/7 independent ten-cause D recipe');checks++;
  for(const [cause,a] of Object.entries(expectedGags)){
    begin(cause);capture();tick(0);ok(camera.position.distanceTo(savedPose.position)<1e-12,'11.4/G cause beat starts at C0');
    tick(150);const kick=camera.position.distanceTo(savedPose.position);ok(Math.abs(kick-.30)<1e-9,'11.4/G camera kick .30 m toward the hit at 150');
    if(cause!=='gap'){ok(Math.abs(root.position.x-savedPose.root.x-a[3])<1e-12&&Math.abs(root.position.y-savedPose.root.y-a[4])<1e-12&&Math.abs(root.position.z-savedPose.root.z-a[5])<1e-12,'11.4/G cause recoil peak = D2 row at 150');
      ok(Math.abs(root.rotation.x-a[6])<1e-12,'11.4/G recoil pitch');ok(Math.abs(root.rotation.y-a[7])<1e-12,'11.4/G recoil yaw');}
    else ok(Math.abs(root.position.y-savedPose.root.y-C.gapDrop*.5)<1e-12,'11.4/G gap: halfway into the pit at 150');
    tick(300);ok(camera.position.distanceTo(savedPose.position)<1e-9,'11.4/G camera back at C0 when the gulp starts');
    if(cause==='gap'){ok(Math.abs(root.position.y-savedPose.root.y-C.gapDrop)<1e-12,'11.4/G gap: in the pit at 300');tick(480);ok(Math.abs(root.position.y-savedPose.root.y)<1e-12,'11.4/G gap: pulled to the pit edge by 480');}
    ok(closer.overlay.edges.every(n=>n.attrs.opacity==='0'),'11.4/G no ink-edge closer any more');
    tick(1800);restored();
  }
  // Real shared FOV callback is cancelled, not deferred until the next intro.
  let callbacks=0;const vfx=source('vfxCore');
  const fov=runInNewContext(vfx.slice(vfx.indexOf('let activeFovTween = null;'),vfx.indexOf('export function triggerCameraShake')).replaceAll('export ', '')+'\n({triggerCameraFov,updateCameraFov});',{THREE:REAL_THREE,game:g,events:bus});
  g.state.runClosing=false;fov.triggerCameraFov(camera,20,.1,()=>callbacks++);emit('runClosing');g.state.runClosing=true;fov.updateCameraFov(1);g.state.runClosing=false;fov.updateCameraFov(1);eq(callbacks,0,'11.4/7 stale FOV callback never reaches new intro');
  const specials=source('powerups/hero-specials');ok(/update\(dt\) \{\s*if \(game.state.runClosing\) return;\s*updateVfx/.test(specials),'11.4/7 guard BEFORE scale/FOV');
  const main=source('main');eq((main.match(/setAnimationLoop\(/g)||[]).length,1,'11.4/7 single main loop');ok(!source('death-closer').includes('requestAnimationFrame('),'11.4/7 no closer rAF');
  ok(source('ui').includes('(game.deathCloser ? 0 : OVER_DELAY_MS)'),'11.4/7 legacy750 delay0 in production');
  console.log('11.4 task7: 12 causes x 3 viewports x 11 REAL rigs; exact clock/skip/normal-copy/restore/100 replay passed');

  // ---------- 11.4 task 8: the REAL 47-part pool replaces the adapter double ----------
  const DeathArt = RealDeathArt;
  const scene8 = new REAL_THREE.Scene(), realArt = g.deathArt = new DeathArt(scene8);
  assert.deepEqual(DEATH_ART_PARTS,{goo:1,tendrils:6,cocoon:1,jaws:2,teeth:24,gums:2,gloss:4,eyes:2,tongue:1,saliva:4},'11.4/8 part table');checks++;
  eq(realArt.parts,47,'11.4/8 47 parts');eq(scene8.children.length,2,'11.4/8 two merged meshes');eq(realArt.black.triangles,2008,'11.4/G black2008 (jaws moved to the unlit mesh)');eq(realArt.colour.triangles,276,'11.4/G colour276');eq(realArt.triangles,2284,'11.4/8 total2284');
  ok(realArt.bytes<=300000,'11.4/8 geometry reserve <= .300 MB: '+realArt.bytes);eq(realArt.colourMaterial.map,null,'11.4/8 texture0');
  ok(realArt.colourMaterial.transparent && realArt.colourMaterial.forceSinglePass, 'mouth lining blends in one double-sided draw');
  eq(realArt.colour.ranges[30].count,C.eyeVertices,'the close uses the model eye silhouette');
  ok(realArt.blackMaterial.isMaterual!==undefined||realArt.blackMaterial.isMaterial,'11.4/8 toon material');eq(realArt.colourMaterial.vertexColors,true,'11.4/8 one vertex-colour material');
  // Worst point: today's bound + 2 calls / 2284 triangles / 0 texture bytes.
  ok(148+scene8.children.length<=150&&198036+realArt.triangles<=250000&&45962574+0<=60000000,'11.4/8 worst 150 calls / 200320 tris / 45962574 B');eq(198036+realArt.triangles,200320,'11.4/8 worst triangles');ok(148+scene8.children.length<=150&&198036+facade15.triangles+realArt.triangles<=250000&&45962574+facade15.bytes<=60000000,`15: worst point with the Midtown facades ${json({calls:150,triangles:198036+facade15.triangles+realArt.triangles,textureBytes:Math.round(45962574+facade15.bytes)})}`);ok(scene8.children.length<=12&&realArt.triangles<=15000&&realArt.colourMaterial.map===null,'11.4/8 added <= 12 calls / 15000 triangles / 0 of 1 MB texture');
  const grinSource=readFileSync(new URL('../src/death-closer.js',import.meta.url),'utf8');
  ok(/display:flex;align-items:center;justify-content:center;font-family/.test(grinSource)&&!/display:grid;place-items:center;font-family/.test(grinSource),'11.4 close word glyphs sit in one row (as grid items they stacked one letter per line)');
  ok(grinSource.includes("classList?.add('death-closing')")&&grinSource.includes("classList?.remove('death-closing')")&&readFileSync(new URL('../ui.css',import.meta.url),'utf8').includes('.death-closing #hud { visibility: hidden; }'),'11.4 run HUD hidden under the close');
  const updateSource=readFileSync(new URL('../src/death-art.js',import.meta.url),'utf8');const upd=updateSource.slice(updateSource.indexOf('  update(p, camera) {'));
  ok(!/\bnew\b|\.clone\(|\[\]|\{\s*\}/.test(upd.replace(/\/\/.*$/gm,'')),'11.4/8 update allocates nothing (no new/clone/array/object literals)');
  const arrays=[realArt.black.geometry.attributes.position.array,realArt.colour.geometry.attributes.position.array,realArt.black.geometry.index.array];
  const hulk=10,kitty=1,boxes=[];
  // 11 rigs x 3 viewports: cocoon at 759 ms contains every real vertex (swept arms, root yaw/x) of the posed model.
  const tmp=new REAL_THREE.Vector3(),depth0=new Map();
  for(const m of models)m.root.traverse(n=>{if(n.isMesh)for(const mat of [].concat(n.material))depth0.set(mat,mat.depthTest);});
  for(const [w,h] of [[390,844],[360,740],[844,390]])for(let index=0;index<(w===390?12:11);index++){ // 12 = Iron Spider armour model
    begin('venom',false,index,w,h);capture();eq(realArt.active,47,'11.4/8 acquire all47');eq(realArt.visibleMeshes,2,'11.4/8 two meshes visible');
    tick(759);const p8=closer.pose,rr=p8.cocoonRadius*p8.pulseXZ,half=(p8.cocoonHeight+C.cocoonSink)/2*p8.pulseY,base8=p8.floor-C.cocoonSink;
    player.model.root.updateMatrixWorld(true);let worst=0,dbgR=0,dbgY=0;
    player.model.root.traverse(n=>{if(!n.isMesh||!n.visible||!n.geometry.attributes.position)return;const a=n.geometry.attributes.position;for(let i=0;i<a.count;i++){tmp.fromBufferAttribute(a,i).applyMatrix4(n.matrixWorld);
      const r=Math.hypot(tmp.x-p8.heroX,tmp.z-p8.heroZ)/rr,y=(tmp.y-base8-half)/half;worst=Math.max(worst,r**C.cocoonPower+y**C.cocoonPower);dbgR=Math.max(dbgR,r);dbgY=Math.max(dbgY,Math.abs(y));}});
    ok(worst<=1,`11.4/8 every vertex of rig ${index} inside the cocoon at759 (${worst.toFixed(3)} r${dbgR.toFixed(3)} y${dbgY.toFixed(3)} rr${rr.toFixed(3)} half${half.toFixed(3)})`);if(w===390)boxes[index]=[closer.W,closer.H];
    ok([...depth0].every(([mat,v])=>mat.depthTest===v),'11.4/8 hero materials keep depth testing (outline hulls never cover the suit)');
    // Train 1100–1150 ms corresponds to gulp 800–850 ms. No vertical or horizontal backing edge may be visible.
    for (const ms of [800, 825, 850, 890]) {
      tick(ms);
      const mesh = realArt.colour, pos = mesh.geometry.attributes.position;
      for (const k of [26, 27]) {
        const first = mesh.ranges[k].start;
        tmp.fromBufferAttribute(pos, first).project(camera);
        ok(tmp.x < -1 && tmp.y >= (k === 26 ? 1 : -1e-5), 'mouth backing covers upper-left at ' + ms);
        tmp.fromBufferAttribute(pos, first + 2).project(camera);
        ok(tmp.x > 1 && tmp.y <= (k === 27 ? -1 : 1e-5), 'mouth backing covers lower-right at ' + ms);
      }
      const alpha = mesh.geometry.attributes.color.getW(mesh.ranges[26].start);
      ok(ms < 850 ? alpha > 0 && alpha < 1 : alpha > .98, 'street fades across the whole mouth at ' + ms);
    }
    tick(900);camera.updateMatrixWorld(true);
    // R4: projected tooth tips follow the pattern and lean to the centre.
    const pos=realArt.colour.geometry.attributes.position,tip=k=>tmp.fromBufferAttribute(pos,realArt.colour.ranges[k].start+2).project(camera),base=k=>tmp.fromBufferAttribute(pos,realArt.colour.ranges[k].start).project(camera);
    for (const eye of realArt.colour.ranges.slice(30, 32)) {
      const bounds = new REAL_THREE.Box2();
      for (let j = 0; j < eye.count; j++) bounds.expandByPoint(tmp.fromBufferAttribute(pos, eye.start + j).project(camera));
      const pixelRatio = (bounds.max.y - bounds.min.y) * h / ((bounds.max.x - bounds.min.x) * w);
      ok(Math.abs(pixelRatio - .574) < .002, 'open eye retains its model silhouette in screen pixels at ' + w + 'x' + h);
      ok(bounds.min.y > base(5).y && bounds.max.y < 1, 'whole eye fits above the upper teeth');
    }
    for(let j=0;j<12;j++){const edgeY=base(j).y,t=tip(j);ok(Math.abs((edgeY-t.y)/2-.10*C.toothPattern[j])<1e-6,'11.4/R4 upper tooth height '+j);const cx=(j+.5)/12*2-1;ok(Math.sign(t.x-cx)===Math.sign(-cx)||Math.abs(cx)<1e-9,'11.4/R4 tip leans to centre '+j);}
    for(let j=0;j<12;j++){const lowEdge=base(12+j).y;ok(Math.abs((tip(12+j).y-lowEdge)/2-.10*C.toothPattern[11-j])<1e-6,'11.4/R4 lower tooth reversed '+j);}
    ok(base(5).y<base(0).y-1e-4&&base(17).y<base(12).y-1e-4,'11.4/grin both tooth rows sag in the middle');ok(closer.overlay.lips.length===4&&closer.overlay.lips.every(n=>n.attrs.opacity==='1'&&n.attrs.d.includes('Q')),'11.4/grin four curved DOM lip paths on with the jaws');eq(closer.pose.gapNow,closer.pose.jawGap,'11.4/grin jaws fully slid in by900');
    ok(closer.overlay.saliva.every((n,i)=>n.attrs.opacity==='0.65'&&n.attrs.stroke==='#c4d0ff'&&n.attrs.d.startsWith('M'+C.salivaX[i]*w+' ')),'11.4/8 four DOM saliva ribbons .65 at .2/.4/.6/.8');
    const tongueTip=tmp.fromBufferAttribute(pos,realArt.colour.ranges[32].start+12).project(camera);ok(tongueTip.x<0,'11.4/R4 tongue tip still on the left half at900 (sweeps .30->.70)');
    tick(1120);ok(closer.overlay.saliva.every(n=>n.attrs.opacity==='0'),'11.4/8 saliva fades1120');
    tick(1500);restored();eq(realArt.available,47,'11.4/8 all47 returned');eq(realArt.visibleMeshes,0,'11.4/8 visibleMeshes0');ok(scene8.children.every(m=>!m.visible),'11.4/8 meshes hidden after close');
  }
  ok(Math.abs(boxes[hulk][0]-1.3765)<1e-3,'11.4/8 Hulk width1.3765 (widest) '+boxes[hulk][0]);ok(Math.abs(boxes[kitty][1]-1.7531)<1e-3,'11.4/8 Kitty height1.7531 (tallest, NOT smallest) '+boxes[kitty][1]);ok(Math.abs(boxes[0][0]-1.1092)<1e-3,'11.4/8 spider small width1.1092');
  for(const cause of ['train','bomb','gap']){begin(cause);capture();tick(1000);eq(realArt.active,47,'11.4/G other causes gulp too');eq(realArt.visibleMeshes,2,'11.4/G other causes draw the gulp');tick(1800);restored();eq(realArt.available,47,'11.4/G pool returned after an 1800 ms close');}
  for(let i=0;i<100;i++){begin(i%2?'venomEvent':'venom',i%3===0);capture();tick(i%5===0?300:1500);if(closer.active)closer.finish();restored();}
  ok(arrays[0]===realArt.black.geometry.attributes.position.array&&arrays[1]===realArt.colour.geometry.attributes.position.array&&arrays[2]===realArt.black.geometry.index.array,'11.4/8 100 replays reuse the same buffers');
  eq(scene8.children.length,2,'11.4/8 100 replays add no mesh');eq(realArt.available,47,'11.4/8 pool intact after 100');
  begin('venom',true);capture();tick(300);ok(realArt.black.geometry.attributes.position.array.some(v=>v!==0),'11.4/8 reduced still shows wrap/goo');tick(800);restored();
  console.log('11.4 task8: real 47-part / 2-mesh / 2284-triangle pool, 11 rigs x 3 viewports cocoon containment, R4 grin, 100 replays passed');
}

console.log(`OK ${checks} checks`);

