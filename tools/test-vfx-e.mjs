// tools/test-vfx-e.mjs — stage 18 agent E: the spider powers' shared ink pass (web.js SpiderInk) and
// the visual-only state each power keeps for it (web coil + released swing rope, wall towline and
// prints, spring pogo coil, sense tingle, magnet curl + tails, decoy guy-lines, tracer thread).
// Pure node with real three; gameplay numbers are covered by test-skills / check-patterns.
import * as THREE from 'three';
import { mockCanvas } from './mock-canvas.mjs';

globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.document = { createElement: () => mockCanvas(), getElementById: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.matchMedia = () => ({ matches: false });

const { game } = await import('../src/game.js');
const { CONFIG } = await import('../src/config.js');
const { SpiderInk, inkColor } = await import('../src/powerups/web.js');
const { MagnetPowerup } = await import('../src/powerups/magnet.js');
const { SpringPowerup } = await import('../src/powerups/spring.js');
const { SensePowerup } = await import('../src/powerups/sense.js');

let n = 0;
function ok(c, msg) { if (!c) { console.error('FAIL:', msg); process.exit(1); } n++; }
const fin = (a) => Array.from(a).every(Number.isFinite);

ok(inkColor(0xffffff) === 0xffffff && inkColor(0) === 0, 'inkColor keeps black and white');
ok(((inkColor(0x808080) >> 16) & 255) < 0x80, 'inkColor converts sRGB to linear bytes');

const obstacles = { coins: [], _coinPool: [], active: [], extraCoins: null, generator: { addExtra() {} }, registerPickup() {}, grace() {} };
const player = { x: 0, y: 0, vy: 0, floorY: 0, grounded: true, sliding: false, lane: 1, controlsLocked: false };
game.player = player;
game.state.mode = 'running';
game.state.speed = 14;
game.state.time = 1;
game.halted = false;

// ---- the ink pass: one mesh, strokes only from systems that draw, bounded, finite
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 500);
camera.position.set(0, 9, 9);
const ink = new SpiderInk(scene);
ok(scene.children.filter((o) => o.isMesh).length === 1, 'one ink mesh for every spider power');
const magnet = new MagnetPowerup({ player, obstacles });
const spring = new SpringPowerup({ obstacles });
const sense = new SensePowerup({ player, obstacles });
game.systems = [magnet, spring, sense];
game.ready = false;
scene.onBeforeRender(null, scene, camera, null);
ok(ink.mesh.visible === false && ink.mesh.geometry.drawRange.count === 18, 'nothing drawn before ready; warm-up stroke kept');
game.ready = true;
scene.onBeforeRender(null, scene, camera, null);
ok(ink.count === 0 && !ink.mesh.visible, 'idle powers draw nothing');

// ---- magnet: curls out to its own side and still lands exactly on the chest
const c = { x: 1.6, y: 0.8, z: -10, sx: 1.6, sy: 0.8, sz: -10, t: 0, curl: 1 };
const q = {};
magnet._at(c, 0, player, q);
ok(Math.abs(q.x - 1.6) < 1e-9 && Math.abs(q.z + 10) < 1e-9, 'coin starts where it was');
magnet._at(c, 1, player, q);
ok(Math.abs(q.x - player.x) < 1e-9 && Math.abs(q.y - (player.y + CONFIG.magnet.chest)) < 1e-9 && Math.abs(q.z) < 1e-9, 'coin ends on the chest');
magnet._at(c, 0.3, player, q);
const straight = 1.6 + (0 - 1.6) * (0.09 * (3 - 0.6));
ok(q.x > straight + 0.2, 'coin swings out to its own side mid-flight');
magnet.flying.push(c); c.t = 0.5;
scene.onBeforeRender(null, scene, camera, null);
ok(ink.count > 0 && ink.count <= 7, 'one tapering tail per flying coin');
ok(fin(ink.positions.array.subarray(0, ink.count * 24)), 'tail vertices finite');
magnet.flying.length = 0;

// ---- spring: take-off plants a pogo coil, it boings back and is gone; landing squashes
spring.start();
spring.update(1 / 60);
player.grounded = false; player.vy = 9; player.y = 0.3;
spring.update(1 / 60);
ok(spring.coil.t < 0.05, 'take-off plants the coil');
scene.onBeforeRender(null, scene, camera, null);
const coilSegs = ink.count;
ok(coilSegs >= 60, 'the coil is drawn as a full helix (' + coilSegs + ')');
const z0 = spring.coil.z;
for (let i = 0; i < 6; i++) { player.y += 0.15; spring.update(1 / 60); }
ok(spring.coil.z === z0, 'planted under him while it launches him');
for (let i = 0; i < 50; i++) spring.update(1 / 60);
ok(spring.coil.z > z0, 'then left behind with the street');
player.grounded = true; player.vy = 0; player.y = 0;
spring.update(1 / 60);
ok(spring.pad.t < 0.05, 'landing squashes a pad');
for (let i = 0; i < 60; i++) spring.update(1 / 60);
scene.onBeforeRender(null, scene, camera, null);
ok(ink.count === 0, 'both gone after their beats');
spring.reset();

// ---- sense: six tingle lines while on, hotter as a hit nears, none when off
sense.start();
scene.onBeforeRender(null, scene, camera, null);
ok(ink.count === 36, 'three wavy lines either side of the head');
const calmLen = Math.abs(ink.positions.array[(ink.count - 1) * 24 + 12] - player.x);
sense.danger = 1;
scene.onBeforeRender(null, scene, camera, null);
const hotLen = Math.abs(ink.positions.array[(ink.count - 1) * 24 + 12] - player.x);
ok(hotLen > calmLen, 'the tingle reaches further as the danger grows');
game.state.senseTime = 0;
scene.onBeforeRender(null, scene, camera, null);
ok(ink.count === 0, 'no tingle once the sense is over');

// ---- capacity: a flood of strokes never writes past the buffer
game.systems = [{ drawInk(k) { for (let s = 0; s < 400; s++) { k.move(0, 0, -s, 0.05, 0xffffff); k.to(1, 1, -s, 0.05); k.to(2, 0, -s, 0.05); k.to(3, 1, -s, 0.05); } } }];
scene.onBeforeRender(null, scene, camera, null);
ok(ink.count * 8 <= ink.positions.count, 'ink stops at its capacity');
ok(ink.mesh.geometry.drawRange.count === ink.count * 18, 'draw range follows the strokes');

console.log(`OK ${n} checks: spider ink pass, magnet curl/tails, spring pogo coil, sense tingle`);
