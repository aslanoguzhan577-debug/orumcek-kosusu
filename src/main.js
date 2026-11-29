// main.js — entry point: renderer, scene, lights, camera, the frame loop, and the
// wiring of world + player + input + city into game. The #ui overlay belongs to ui.js.

import * as THREE from 'three';
import { curve } from './curve.js'; // first: patches every material's shader (curved world)
import { CONFIG } from './config.js';
import { events } from './events.js';
import { game } from './game.js';
import { World, createBlobShadow } from './world.js';
import { Player } from './player.js';
import { Obstacles } from './obstacles.js';
import { Chaser } from './chaser.js';
import { RoadEvents } from './road-events.js';
import { createLaneWarnings, createTendrils, createBombs, createBombMarkers, createBombColumns } from './event-art.js';
import { WebPowerup } from './powerups/web.js';
import { IronSpiderPowerup } from './powerups/ironspider.js';
import { SensePowerup } from './powerups/sense.js';
import { MagnetPowerup } from './powerups/magnet.js';
import { BuglePowerup } from './powerups/bugle.js';
import { SpringPowerup } from './powerups/spring.js';
import { SwingPowerup } from './powerups/swing.js';
import { DecoyPowerup } from './powerups/decoy.js';
import { WallPowerup } from './powerups/wall.js';
import { TracerPowerup } from './powerups/tracer.js';
import { FlashBooster } from './powerups/flash.js';
import { RepulsorBoost } from './powerups/repulsor.js';
import { HERO_SPECIAL_TEXTURES } from './powerups/hero-specials.js';
import { Intro } from './intro.js';
import { NearMiss } from './near-miss.js';
import { GhostRace } from './ghost-race.js';
import { createInput } from './input.js';
import { CameraRig, MenuView } from './camera.js';
import { DeathCloser } from './death-closer.js';
import { DeathArt } from './death-art.js';
import { addLights } from './lights.js';
import { createSpiderman } from './models/spiderman.js';
import { createIronSpider } from './models/ironspider.js';
import { createHelloKitty } from './models/hellokitty.js';
import { createGwen } from './models/gwen.js';
import { createMiles } from './models/miles.js';
import { createRaimi } from './models/raimi.js';
import { createMcuSpidey } from './models/mcu.js';
import { createIronMan } from './models/ironman.js';
import { createPanther } from './models/panther.js';
import { createBatman } from './models/batman.js';
import { createCap } from './models/cap.js';
import { createHulk } from './models/hulk.js';
import { createVenom } from './models/venom.js';
import { createGoblin } from './models/goblin.js';
import { initCity } from './city.js';
import { initFx } from './fx.js';
import { createAdaptiveRatio } from './quality.js';
import { warmUp } from './warmup.js';
import { createXray } from './xray.js';
import './audio.js';
import './shop.js';
import './missions.js';
import { syncMenuView } from './ui.js';

// ---------- renderer / scene ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const quality = createAdaptiveRatio(() => resize());
renderer.setPixelRatio(quality.ratio);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.render.skyColor);
scene.fog = new THREE.Fog(CONFIG.render.skyColor, CONFIG.render.fogNear, CONFIG.render.fogFar);
addLights(scene);

const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, CONFIG.render.fogFar + 20);
const cameraRig = new CameraRig(camera);

// ---------- world + player ----------
const world = new World(scene);
// The ONE place the player's skins are created: both built once (behind the loading screen),
// the chosen one is the player's model, the other hangs hidden under player.root.
const SKIN_KEY = 'spidey.skin';
const skins = { spider: createSpiderman(), kitty: createHelloKitty(), gwen: createGwen(), miles: createMiles(), raimi: createRaimi(), mcu: createMcuSpidey(), ironman: createIronMan(), panther: createPanther(), batman: createBatman(), cap: createCap(), hulk: createHulk() };
let skin = 'spider';
try { if (skins[localStorage.getItem(SKIN_KEY)]) skin = localStorage.getItem(SKIN_KEY); } catch (e) { /* default */ }
const player = new Player(skins[skin]);
for (const k in skins) if (skins[k] !== player.model) { player.root.add(skins[k].root); skins[k].root.visible = false; }
scene.add(player.root);

const shadow = createBlobShadow(0.55);
scene.add(shadow);

game.init({ world, player });
const obstacles = new Obstacles(scene, world, player);
game.addSystem(obstacles);
game.obstacles = obstacles;
// The ONE place Venom's model is created (G6: swap for createVenom()).
const chaser = new Chaser(scene, player, obstacles, createVenom());
game.addSystem(chaser);
game.chaser = chaser;
const web = new WebPowerup({ scene, player, obstacles, cameraRig, chaser });
game.addSystem(web);
game.web = web;
game.heroSpecials = web.heroSpecials;
// Iron Spider model: built once here, toggled by the power-up.
const iron = new IronSpiderPowerup({ player, obstacles, chaser, ironModel: createIronSpider() });
game.addSystem(iron);
game.iron = iron;

// Hero Specials & Iron Spider unified collision/action hooks
obstacles.hooks.onFrontHit = (hit) => {
  if (web.heroSpecials && web.heroSpecials.active) {
    return web.heroSpecials.absorbHit(hit);
  }
  return iron._absorb(hit);
};
obstacles.hooks.onSideHit = (hit) => {
  if (web.heroSpecials && web.heroSpecials.active) {
    return web.heroSpecials.absorbHit(hit);
  }
  return false;
};
chaser.hooks.absorbCatch = () => {
  if (web.heroSpecials && web.heroSpecials.active) {
    return web.heroSpecials.absorbHit();
  }
  return iron._absorb();
};
player.hooks.onDoubleAction = () => {
  const isHero = web.heroSpecials.isHero(game.skin);
  if (isHero && game.state.webCharges >= 1 && !web.heroSpecials.active) {
    return web.tryActivate();
  }
  return iron.activate();
};
// Menu skin choice: the suit power-up swaps back to whichever skin is chosen.
game.skins = skins;
web.heroSpecials.prepare(skins); // per-skin effect layers, built at load
game.skin = skin;
game.setSkin = (name) => {
  if (!skins[name]) return;
  if (web.heroSpecials && web.heroSpecials.active) web.heroSpecials.deactivate(false);
  game.skin = name;
  iron.normalModel = skins[name];
  if (!iron.active) player.useModel(skins[name]);
  if (menuView && menuView.active) { menuView.select(player.model); menuView.fit(); }
};
const sense = new SensePowerup({ player, obstacles }); // spider-sense auto-dodge
game.addSystem(sense);
game.sense = sense;
const magnet = new MagnetPowerup({ player, obstacles }); // coin magnet
game.addSystem(magnet);
game.magnet = magnet;
const bugle = new BuglePowerup({ obstacles }); // x2 score multiplier
game.addSystem(bugle);
game.bugle = bugle;
const spring = new SpringPowerup({ obstacles }); // super-high jump
game.addSystem(spring);
game.spring = spring;
const swing = new SwingPowerup({ player, obstacles, web, chaser }); // web-swing above the city
game.addSystem(swing);
game.swing = swing;
// built after the chaser: the decoy chains the side-stumble hook the chaser installed
const decoy = new DecoyPowerup({ player, obstacles, chaser, scene }); // one forgiven stumble
game.addSystem(decoy);
game.decoy = decoy;
const wall = new WallPowerup({ player, obstacles, chaser, scene, cameraRig }); // run on the facade
game.addSystem(wall);
game.wall = wall;
const tracer = new TracerPowerup({ player, obstacles, scene }); // drone traces the open lane
game.addSystem(tracer);
game.tracer = tracer;
const warnings = createLaneWarnings(), tendrils = createTendrils(4);
const bombs = createBombs(8), markers = createBombMarkers(8), columns = createBombColumns(8);
const goblin = createGoblin(bombs), goblinShadow = createBlobShadow(0.9);
goblinShadow.material.opacity = 0.5; goblinShadow.visible = false;
scene.add(warnings.root, ...tendrils.map((t) => t.mesh), bombs.mesh, markers.mesh, columns.mesh, goblin.root, goblinShadow);
const roadEvents = new RoadEvents({ player, obstacles, chaser, cameraRig, art: { warnings, tendrils, bombs, markers, columns, goblin, shadow: goblinShadow } });
game.addSystem(roadEvents);
game.roadEvents = roadEvents;
const flash = new FlashBooster(); // market consumable: start-of-run score boost
game.addSystem(flash);
game.flash = flash;
const repulsor = new RepulsorBoost({ player, scene }); // Iron Man fly boost
game.addSystem(repulsor);
game.repulsor = repulsor;
// 14: near-miss style (after obstacles: it reads their hit flags) and the daily ghost race;
// the ghost is a second classic Spider-Man, baked into poses here and then dropped
game.nearMiss = game.addSystem(new NearMiss({ player, obstacles }));
game.ghostRace = game.addSystem(new GhostRace({ scene, player, model: createSpiderman() }));
// x-ray silhouette over both suits (the Iron Spider model is a child of player.root by now)
const xray = createXray(player.root);
game.xray = xray;
game.curve = curve;
game.scene = scene;
game.camera = camera;
game.cameraRig = cameraRig;
game.renderer = renderer;
game.intro = new Intro({ scene, player, chaser, web, cameraRig });
await document.fonts.ready;
game.city = initCity(game);
const fx = initFx(game);
window.game = game; // handy in the console while developing

// ---------- input ----------
const input = createInput(canvas, (action) => game.handleAction(action));
events.addEventListener('start', () => {
  game.setMenuView(null);
  input.reset();
  cameraRig.snap(player);
});
events.addEventListener('resume', () => input.reset());
events.addEventListener('runClosing', () => input.reset());
events.addEventListener('intro', (e) => { if (e.detail.phase === 'end') input.reset(); });

// ---------- resize ----------
let menuView = null;
let vw = 1, vh = 1;
function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  renderer.setPixelRatio(quality.ratio);
  renderer.setSize(vw, vh, false);
  if (game.deathCloser?.active) { game.deathCloser.resize(vw, vh); return; }
  if (menuView && menuView.active) syncMenuView();
  else cameraRig.resize(vw, vh);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();
cameraRig.snap(player);
menuView = new MenuView(camera, player, { ...skins, armor: iron.ironModel });
game.deathCloser = new DeathCloser(game, menuView);
game.deathArt = new DeathArt(scene); // task 8: 47 pooled parts, 2 meshes, built before warmup
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
game.setMenuView = (mode, rect) => {
  if (game.state.mode !== 'menu') mode = null;
  if (!mode || !rect) {
    if (menuView.restore()) {
      renderer.setScissorTest(false); renderer.setViewport(0, 0, vw, vh);
      cameraRig.resize(vw, vh); cameraRig.snap(player);
    }
    return false;
  }
  const left = Math.max(0, rect.left), top = Math.max(0, rect.top);
  const clipped = { left, top, width: Math.min(vw, rect.left + rect.width) - left, height: Math.min(vh, rect.top + rect.height) - top };
  if (!(clipped.width > 0 && clipped.height > 0)) { game.setMenuView(null); return false; }
  const hide = menuView.active ? [] : [chaser.root, chaser.shadow, shadow, repulsor.ironRoot,
    ...Object.values(obstacles.art.kinds).flatMap(k => [k.mesh, k.outline]), ...obstacles.pickups.map(p => p.item.root)];
  return menuView.set(mode, clipped, hide);
};
events.addEventListener('ready', syncMenuView);
syncMenuView();

// ---------- frame loop ----------
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(Math.max((now - last) / 1000, 0), CONFIG.dtCap);
  // adaptive resolution: only real, running frames count (not loading, pause or a hidden tab)
  if (game.ready && game.state.mode !== 'paused' && !game.state.runClosing && !document.hidden) quality.tick(now - last);
  last = now;

  if (menuView.active && game.state.mode === 'menu') player.model.update(dt, game.state.speed);
  else game.update(dt);
  if (game.state.runClosing && game.deathCloser) {
    game.deathCloser.update(now);
    if (game.state.lastPageReady) return;
    if (!game.deathCloser.pendingSnapshot && game.deathCloser.pose.beat === 5) return;
    renderer.setScissorTest(false); renderer.setViewport(0, 0, vw, vh);
    renderer.render(scene, camera);
    game.deathCloser.afterRender(now);
    return;
  }
  game.city.updateIdle(dt);
  // curved world: fades out in the catch cam (it looks back across the track)
  curve.update(world.distance, game.state.speed, 1 - cameraRig.shotBlend);
  chaser.root.rotation.z = -curve.bank * CONFIG.curve.lean;
  if (menuView.active) menuView.update(dt, reducedMotion.matches);
  else if (game.state.mode !== 'paused') cameraRig.update(dt, player);
  xray.enabled = !menuView.active && !game.state.intro && !game.halted && cameraRig.shotBlend < 0.05;

  // Blob shadow stays on the floor and shrinks / fades while in the air.
  const capHover = (web.heroSpecials && web.heroSpecials.active && web.heroSpecials.mode === 'cap') ? 0.32 : 0;
  const kitty = web.heroSpecials?.skills?.kitty;
  const batman = web.heroSpecials?.skills?.batman;
  const flying = (batman && batman.currentFlyOffset > 0.001) ? batman : (kitty && kitty.currentFlyOffset > 0) ? kitty : swing.active ? swing : wall.active ? wall : null;
  // a flyer holds one altitude above the street, so its saved surface is the shadow's floor
  const baseFloor = flying ? flying.surfaceY : Math.max(0, player.floorY - capHover);
  const height = Math.max(0, player.y - baseFloor); // (z: the intro clip moves the root)
  const s = THREE.MathUtils.clamp(1 - height / 4, 0.45, 1);
  shadow.position.set(player.x, baseFloor + 0.08, player.root.position.z);
  shadow.scale.set(s, s, 1);
  shadow.material.opacity = s;

  if (menuView.active) {
    // Clear the full sky before drawing the measured menu preview.
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, vw, vh);
    renderer.setClearColor(scene.background);
    renderer.clear();
    const r = menuView.rect, bottom = vh - r.top - r.height;
    renderer.setViewport(r.left, bottom, r.width, r.height);
    renderer.setScissor(r.left, bottom, r.width, r.height);
    renderer.setScissorTest(true);
  } else {
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, vw, vh);
  }
  renderer.render(scene, camera);
  game.city.afterRender();
});

// Start-up warm-up (behind the loading screen): shaders, textures, pooled objects.
for (const pool of [bombs, markers, columns]) pool.count(8);
warmUp(game, [...game.city.textures, ...fx.textures, ...HERO_SPECIAL_TEXTURES, ...warnings.textures,
  bombs.material.map, markers.mesh.material.map, ...goblin.textures, ...Object.values(skins).flatMap((m) => m.textures || [])])
  .then(() => { for (const pool of [bombs, markers, columns]) pool.count(0); });
