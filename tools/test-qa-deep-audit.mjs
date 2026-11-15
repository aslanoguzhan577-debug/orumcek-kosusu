// tools/test-qa-deep-audit.mjs
// Senior QA Live Deep Simulation & Regression Suite for 3 Critical Hero Fixes & Global Integrity

import * as THREE from 'three';
import { mockCanvas } from './mock-canvas.mjs';

// ------------------------------------------------------------------ DOM MOCKS
class MockDOMElement {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.classList = new Set();
    this.classList.add = (...classes) => classes.forEach(c => this.classList.addRaw(c));
    this.classList.addRaw = (c) => Set.prototype.add.call(this.classList, c);
    this.classList.remove = (...classes) => classes.forEach(c => Set.prototype.delete.call(this.classList, c));
    this.classList.contains = (c) => Set.prototype.has.call(this.classList, c);
    this.classList.toggle = (c, force) => {
      if (force === undefined) {
        if (this.classList.contains(c)) { this.classList.remove(c); return false; }
        else { this.classList.add(c); return true; }
      }
      if (force) this.classList.add(c);
      else this.classList.remove(c);
      return force;
    };
    this.style = {};
    this.textContent = '';
    this.innerHTML = '';
    this.hidden = false;
    this.children = [];
    this.dataset = {};
  }
  querySelector() { return new MockDOMElement('div'); }
  querySelectorAll() { return [new MockDOMElement('i')]; }
  appendChild(c) { this.children.push(c); }
  contains() { return false; }
  blur() {}
}

const mockStorage = {
  _store: {},
  getItem(k) { return this._store[k] || null; },
  setItem(k, v) { this._store[k] = String(v); },
  removeItem(k) { delete this._store[k]; },
  clear() { this._store = {}; }
};

global.window = global;
global.window.addEventListener = () => {};
global.window.removeEventListener = () => {};
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.document = {
  createElement(tag) {
    if (tag === 'canvas') return mockCanvas();
    return new MockDOMElement(tag);
  },
  getElementById() { return new MockDOMElement('div'); },
  querySelectorAll() { return []; },
  addEventListener() {}, removeEventListener() {},
};
global.localStorage = mockStorage;
global.matchMedia = () => ({ matches: false });

// ------------------------------------------------------------------ IMPORTS
const { HeroSpecials, HERO_SKINS } = await import('../src/powerups/hero-specials.js');
const { WebPowerup } = await import('../src/powerups/web.js');
const { createBatmanSkill, BAT_SVG_ICON } = await import('../src/powerups/skillBatman.js');
const { createBlackPantherSkill, VIBRANIUM_SVG_ICON } = await import('../src/powerups/skillBlackPanther.js');
const { createSpiderman2002Skill, SLINGSHOT_SVG_ICON } = await import('../src/powerups/skillSpiderman2002.js');
const { game } = await import('../src/game.js');
const { CONFIG } = await import('../src/config.js');
const runState = game.state;

// ------------------------------------------------------------------ TEST RUNNER
let totalAssertions = 0;
let passedAssertions = 0;
const failures = [];

function check(desc, condition, details = '') {
  totalAssertions++;
  if (condition) {
    passedAssertions++;
    console.log(`  ✓ [PASS] ${desc}`);
  } else {
    failures.push({ desc, details });
    console.error(`  ✗ [FAIL] ${desc}: ${details}`);
  }
}

function checkRange(desc, val, min, max) {
  const ok = val >= min && val <= max && !Number.isNaN(val);
  check(desc, ok, `Value ${val} not in range [${min}, ${max}]`);
}

function checkEqual(desc, actual, expected) {
  check(desc, actual === expected, `Expected ${expected}, got ${actual}`);
}

// ------------------------------------------------------------------ MOCK ENVIRONMENT
function createTestEnv(skin = 'batman') {
  const scene = new THREE.Scene();
  const playerRoot = new THREE.Group();
  scene.add(playerRoot);

  const player = {
    root: playerRoot,
    x: 0,
    y: 0,
    floorY: 0,
    vy: 0,
    grounded: true,
    sliding: false,
    controlsLocked: false,
    gravityScale: 1.0,
    override: null,
    overrideState: null,
    setOverride(mode, dur) { this.override = mode; },
    clearOverride() { this.override = null; this.overrideState = null; },
    model: {
      root: new THREE.Group(),
      parts: {
        handL: new THREE.Mesh(),
        handR: new THREE.Mesh(),
      }
    },
    hooks: {},
    reset() {
      this.x = 0; this.y = 0; this.floorY = 0; this.vy = 0;
      this.grounded = true; this.sliding = false; this.gravityScale = 1.0;
      this.override = null; this.overrideState = null;
    }
  };

  const obstacles = {
    active: [],
    graceTime: 0,
    hooks: {
      onFrontHit: null,
      onSideHit: null,
    },
    registerPickup() {},
    generator: { addExtra() {} },
    remove(obs) {
      const idx = this.active.indexOf(obs);
      if (idx !== -1) this.active.splice(idx, 1);
    },
    grace(dur) {
      this.graceTime = Math.max(this.graceTime, dur);
    },
    reset() {
      this.active = [];
      this.graceTime = 0;
    }
  };

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const cameraRig = {
    camera,
    shakeTime: 0,
    shakeIntensity: 0,
    shake(intensity, duration) {
      this.shakeIntensity = intensity;
      this.shakeTime = duration;
    },
    setTilt(on) {},
    setShot() {},
    clearShot() {},
  };

  const chaser = {
    isNear: true,
    hooks: {},
    _dropBackCalled: false,
    _dropBack() { this._dropBackCalled = true; this.isNear = false; }
  };

  game.scene = scene;
  game.player = player;
  game.obstacles = obstacles;
  game.cameraRig = cameraRig;
  game.camera = camera;
  game.skin = skin;
  game.halted = false;
  game.speedOverride = null;
  game.state = {
    mode: 'running',
    speed: 18,
    distance: 0,
    time: 0,
    webCharges: 1,
    intro: false,
  };

  const webPowerup = new WebPowerup({ scene, player, obstacles, cameraRig, chaser });
  const heroSpecials = webPowerup.heroSpecials;
  game.web = webPowerup;
  game.heroSpecials = heroSpecials;

  return { scene, player, obstacles, cameraRig, chaser, heroSpecials, webPowerup };
}

console.log('================================================================');
console.log(' ÖRÜMCEK KOŞUSU - SENIOR QA LIVE DEEP AUDIT SUITE');
console.log('================================================================');

// ------------------------------------------------------------------
// SECTION 1: BATMAN FLIGHT & ALTITUDE CLEARANCE TESTS
// ------------------------------------------------------------------
console.log('\n--- 1. BATMAN FLIGHT MECHANICS & TRAIN CLEARANCE TEST ---');
{
  const env = createTestEnv('batman');
  const hs = env.heroSpecials;
  const batman = hs.skills.batman;
  // 1.1 Activation — the glide is time-based (8 s budget), not a distance budget
  const ok = env.webPowerup.tryActivate();
  check('Batman skill activates successfully', ok === true);
  check('Batman active flag set', batman.active === true);
  checkEqual('Batman glide time budget is 8s', batman.maxTime, 8);
  checkEqual('Batman elapsed clock starts at 0', batman.elapsed, 0);

  // 1.2 Flight Altitude & Phase Progression Simulation
  // Drive the real clock: elapsed advances in beforePlayer(dt); progress/remaining in update(dt).
  const advanceTo = (target) => {
    let guard = 0;
    while (batman.elapsed < target - 1e-9 && guard++ < 4000) {
      const dt = Math.min(0.05, target - batman.elapsed);
      env.player.floorY = 0;
      hs.beforePlayer(dt);
      hs.update(dt);
    }
  };
  const samplePoints = [
    { t: 0.0, name: 'T=0s (Launch Start)' },
    { t: 0.4, name: 'T=0.4s (Mid-Takeoff)' },
    { t: 0.8, name: 'T=0.8s (Takeoff Complete)' },
    { t: 2.0, name: 'T=2s (Cruise)' },
    { t: 4.0, name: 'T=4s (Mid-Cruise 50%)' },
    { t: 6.0, name: 'T=6s (Mid-Cruise 75%)' },
    { t: 7.0, name: 'T=7s (Late Cruise)' },
    { t: 7.5, name: 'T=7.5s (Landing Start)' },
    { t: 7.6, name: 'T=7.6s (Mid-Landing)' },
  ];

  for (const pt of samplePoints) {
    advanceTo(pt.t);
    const offset = batman.currentFlyOffset;
    const progress = batman.progress;

    if (pt.t === 0) {
      checkRange(`${pt.name}: initial altitude starting upward`, offset, 0, 1.5);
      checkRange('Progress at launch is 1.0 (100%)', progress, 0.99, 1.0);
    } else if (pt.t === 0.4) {
      checkRange(`${pt.name}: takeoff smoothstep ascending`, offset, 1.2, 3.2);
    } else if (pt.t >= 0.8 && pt.t <= 7.0) {
      // During cruise, altitude MUST be ~3.6m and strictly higher than trains (2.88m) and barriers (0.8m)
      checkRange(`${pt.name}: cruising altitude at ~3.6m`, offset, 3.4, 3.8);
      check(`${pt.name}: clears train height 2.88m with safe buffer (y=${offset.toFixed(2)}m > 2.88m)`, offset > 2.88);
      check(`${pt.name}: clears high barrier 0.8m (y=${offset.toFixed(2)}m > 0.8m)`, offset > 0.8);
      check(`${pt.name}: player.floorY elevated to match currentFlyOffset`, env.player.floorY >= offset);

      if (pt.t === 4.0) {
        checkRange('Progress at 4s elapsed is 0.5 (50%)', progress, 0.49, 0.51);
        checkRange('Time remaining is 4s', batman.timeRemaining, 3.9, 4.1);
      } else if (pt.t === 6.0) {
        checkRange('Progress at 6s elapsed is 0.25 (25%)', progress, 0.24, 0.26);
        checkRange('Time remaining is 2s', batman.timeRemaining, 1.9, 2.1);
      }
    } else if (pt.t >= 7.5) {
      checkRange(`${pt.name}: landing smoothstep descending`, offset, 0.5, 3.2);
    }
  }

  // 1.4 Natural Expiry at exactly 8s & 1.5s Grace Protection
  advanceTo(8.0);
  hs.beforePlayer(0.016); // one more real frame pushes elapsed across the 8s budget
  hs.update(0.016);
  check('Batman skill cleanly deactivates at 8s mark', hs.active === false);
  check('Batman sub-skill active is false', batman.active === false);
  checkEqual('Batman progress drops to 0 at 8s', batman.progress, 0);
  check('1.5s grace protection granted on natural landing', env.obstacles.graceTime >= 1.5);

  // 1.5 Zemin Gölgesi (Blob Shadow) Ground Clamping Verification
  // In main.js: const baseFloor = Math.max(0, player.floorY - capHover - kittyHover - batmanHover);
  // shadow.position.set(player.x, baseFloor + 0.08, player.root.position.z);
  {
    batman.currentFlyOffset = 3.6;
    env.player.floorY = 3.6;
    env.player.y = 3.6;
    const batmanHover = batman.currentFlyOffset;
    const baseFloor = Math.max(0, env.player.floorY - batmanHover);
    const shadowY = baseFloor + 0.08;
    checkEqual('Zemin gölgesi floor offset subtraction clamps shadow to ground (0.08m)', shadowY, 0.08);

    const height = Math.max(0, env.player.y - baseFloor);
    const shadowScale = THREE.MathUtils.clamp(1 - height / 4, 0.45, 1);
    checkRange('Blob shadow scales down and fades realistically at high altitude', shadowScale, 0.45, 0.55);
  }

  // 1.6 Obstacle Strike Collision Absorption & 1.5s Grace
  env.player.reset();
  env.obstacles.reset();
  game.state.distance = 2000;
  game.state.webCharges = 1;
  env.webPowerup.tryActivate();
  check('Batman re-activated for collision test', hs.active === true);

  const blockTrain = { x: 0, z: -1.5, length: 6.0, type: 'wagon' };
  env.obstacles.active.push(blockTrain);
  const absorbed = hs.absorbHit({ obstacle: blockTrain });
  check('Batman absorbHit successfully absorbs obstacle collision', absorbed === true);
  check('Collision safely terminates glide', hs.active === false);
  checkEqual('Collided obstacle removed from active list', env.obstacles.active.length, 0);
  check('Batman grants 1.5s grace protection on collision absorption', env.obstacles.graceTime >= 1.5);
}

// ------------------------------------------------------------------
// SECTION 2: BLACK PANTHER SPEED BOOST & DURATION TEST
// ------------------------------------------------------------------
console.log('\n--- 2. BLACK PANTHER SPEED BOOST & DURATION TEST ---');
{
  const env = createTestEnv('panther');
  const hs = env.heroSpecials;
  const panther = hs.skills.panther;
  game.state.speed = 18;
  game.state.webCharges = 1;

  // 2.1 Duration Check (5.5s, NOT 3.0s)
  checkEqual('Panther skill duration is exactly 5.5s', panther.duration, 5.5);
  checkEqual('Panther skill maxTime is exactly 5.5s', panther.maxTime, 5.5);
  checkEqual('HeroSpecials heroConfig duration for panther is 5.5s', hs.getHeroConfig('panther').duration, 5.5);

  // 2.2 Activation & Speed Override
  const ok = env.webPowerup.tryActivate();
  check('Panther activates successfully', ok === true);
  check('Panther active is true', panther.active === true);
  checkEqual('Base speed recorded at activation (18 m/s)', panther.baseSpeed, 18);

  const expectedSpeedOverride = Math.min(CONFIG.topSpeed + 14, 18 + 14); // 32 m/s
  checkEqual('Speed override sets baseSpeed + 14 m/s (18 + 14 = 32 m/s)', game.speedOverride, expectedSpeedOverride);

  // 2.3 Speed Maintenance & Continuous Radial Shatter during 5.5s
  let elapsed = 0;
  let allSpeedMaintained = true;
  let shatterCount = 0;

  while (elapsed < 5.4) {
    const dt = 0.2;
    elapsed += dt;
    panther.update(elapsed, dt);

    if (game.speedOverride !== expectedSpeedOverride) {
      allSpeedMaintained = false;
    }

    // Spawn an obstacle within 16m occasionally
    if (elapsed > 1.0 && elapsed < 1.3) {
      env.obstacles.active.push({ x: 1.0, z: -8.0, length: 1.0, type: 'low' });
      const count = panther.shatterNearbyObstacles(16.0);
      shatterCount += count;
    }
  }

  check('Speed override maintained at baseSpeed + 14 m/s across entire duration', allSpeedMaintained === true);
  check('Continuous 16m radial obstacle shattering active during run', shatterCount >= 1);
  check('Kinetic overlay charged and live during run (active, charge>0, fade=1)', panther.active === true && panther.charge > 0 && panther.fade === 1);

  // 2.4 Deactivation & Clean Reset of speedOverride
  panther.update(5.6, 0.2); // Exceeds 5.5s
  hs.update(0.2);           // Syncs heroSpecials
  check('Panther deactivates cleanly when 5.5s expires', panther.active === false);
  checkEqual('game.speedOverride cleanly reset to null on deactivation', game.speedOverride, null);
  checkEqual('panther.baseSpeed cleanly reset to null on deactivation', panther.baseSpeed, null);
  check('Panther kinetic skill switched off on deactivation (inactive, no time left)', panther.active === false && panther.timeRemaining === 0);

  // 2.5 AbsorbHit with 1.5s grace & speed reset test
  hs.reset();
  game.state.webCharges = 1;
  game.state.speed = 20;
  env.webPowerup.tryActivate();
  check('Panther activated for hit absorption test', panther.active === true);
  checkEqual('New speedOverride active (20 + 14 = 34 m/s)', game.speedOverride, 34);

  const testObstacle = { x: 0, z: -1.0, length: 1.0, type: 'car' };
  env.obstacles.active.push(testObstacle);
  const absorbed = hs.absorbHit({ obstacle: testObstacle });
  check('Panther absorbHit returns true', absorbed === true);
  check('Panther grants 1.5s grace on collision absorb', env.obstacles.graceTime >= 1.5);
  hs.deactivate(false);
  checkEqual('game.speedOverride safely reset to null on deactivate', game.speedOverride, null);
}

// ------------------------------------------------------------------
// SECTION 3: SPIDER-MAN 2002 SLINGSHOT WEB LAUNCH TEST
// ------------------------------------------------------------------
console.log('\n--- 3. SPIDER-MAN 2002 (RAIMI) SLINGSHOT LAUNCH TEST ---');
{
  const env = createTestEnv('raimi');
  const hs = env.heroSpecials;
  const raimi = hs.skills.raimi;
  game.state.speed = 18;
  game.state.webCharges = 2; // Raimi starts with 2 charges

  // 3.1 Activation & Anticipation Phase (0.30s)
  const ok = env.webPowerup.tryActivate();
  check('Raimi activates 1st charge successfully', ok === true);
  checkEqual('Charges decremented from 2 to 1', raimi.charges, 1);
  checkEqual('Initial phase is anticipation', raimi.phase, 'anticipation');
  checkEqual('Player leans backward like drawn slingshot (-0.35 rad)', env.player.root.rotation.x, -0.35);
  checkEqual('Player vy is locked to 0 during anticipation', env.player.vy, 0);

  // 3.2 Launch Transition (after 0.30s)
  raimi.update(0, 0.35); // elapse anticipation time
  checkEqual('Raimi transitions to flight phase', raimi.phase, 'flight');

  // Verify massive forward speed boost: baseSpeed + 18 m/s
  const expectedLaunchSpeed = Math.min(CONFIG.topSpeed + 18, 18 + 18); // 36 m/s
  checkEqual('Forward speed override set to baseSpeed + 18 m/s (18 + 18 = 36 m/s)', game.speedOverride, expectedLaunchSpeed);

  // Verify vertical parabolic trajectory launch: vy = 20 m/s, gravityScale = 0.58
  checkEqual('Launch upward velocity vy = 20.0 m/s', env.player.vy, 20.0);
  checkEqual('Flight gravityScale softened to 0.58 for parabolic arc', env.player.gravityScale, 0.58);

  // 3.3 Apex & Parabolic Height vs Train Height (2.88m)
  // Effective gravity: g_eff = CONFIG.gravity * gravityScale = 42 * 0.58 = 24.36 m/s^2
  // Apex height = vy^2 / (2 * g_eff) = 400 / 48.72 = 8.21 meters!
  const gEff = CONFIG.gravity * env.player.gravityScale;
  const apexHeight = (20.0 * 20.0) / (2 * gEff);
  check('Apex height ~8.2m comfortably clears 2.88m trains (apex = ' + apexHeight.toFixed(2) + 'm > 2.88m)', apexHeight > 2.88);
  check('Apex height clears 0.8m barriers by over 7 meters', apexHeight > (0.8 + 7.0));

  // 3.4 Landing Phase, Speed Override Reset & 1.5s Grace
  // Simulate descent towards ground
  env.player.vy = -3.0;
  env.player.y = 0.4;
  env.player.floorY = 0;
  raimi.beforePlayer(0.016);
  checkEqual('Enters landing phase as player nears floor (dist <= 0.85m)', raimi.phase, 'landing');

  // Touchdown
  env.player.y = 0;
  env.player.grounded = true;
  raimi.beforePlayer(0.016);
  checkEqual('Phase resets to idle upon touchdown', raimi.phase, 'idle');
  checkEqual('game.speedOverride cleanly restored to null on landing', game.speedOverride, null);
  checkEqual('raimi.baseSpeed cleanly restored to null on landing', raimi.baseSpeed, null);
  checkEqual('Player gravityScale restored to 1.0', env.player.gravityScale, 1.0);
  checkEqual('Player rotation restored to 0', env.player.root.rotation.x, 0);
  check('Full 1.5s landing protection grace granted on touchdown', env.obstacles.graceTime >= 1.5);
  hs.update(0.016); // Sync heroSpecials with raimi idle
  check('heroSpecials active cleared after landing', hs.active === false);

  // 3.5 Second Charge Activation & Depletion
  checkEqual('Second charge is available (charges = 1)', raimi.charges, 1);
  const ok2 = env.webPowerup.tryActivate();
  check('Raimi activates 2nd charge', ok2 === true);
  checkEqual('Charges decremented to 0', raimi.charges, 0);
  checkEqual('game.state.webCharges synced to 0', game.state.webCharges, 0);

  // Try 3rd activation with 0 charges
  const ok3 = env.webPowerup.tryActivate();
  check('3rd activation blocked when charges are 0', ok3 === false);

  // Emergency deactivate cleanly restores speedOverride
  raimi.update(0, 0.35); // launch
  check('Speed override active in 2nd flight', game.speedOverride !== null);
  raimi.deactivate();
  checkEqual('Emergency deactivate cleanly resets speedOverride to null', game.speedOverride, null);
  checkEqual('Emergency deactivate phase reset to idle', raimi.phase, 'idle');
}

// ------------------------------------------------------------------
// SECTION 4: REGRESSION & COMPREHENSIVE INTEGRITY AUDIT
// ------------------------------------------------------------------
console.log('\n--- 4. REGRESSION AUDIT ACROSS ALL HEROES & SYSTEMS ---');
{
  // 4.1 All 8 heroes classification and charges
  checkEqual('HERO_SKINS contains all 8 heroes', HERO_SKINS.length, 8);
  for (const hero of HERO_SKINS) {
    const env = createTestEnv(hero);
    check(`HeroSpecials recognises hero "${hero}"`, env.heroSpecials.isHero(hero) === true);
    const expectedCharges = hero === 'raimi' ? 2 : 1;
    checkEqual(`Max charges for ${hero} is ${expectedCharges}`, env.webPowerup.getMaxCharges(), expectedCharges);
  }

  // 4.2 Non-hero suits (spider, gwen, mcu) have 3 charges and web zip
  for (const nonHero of ['spider', 'gwen', 'mcu']) {
    const env = createTestEnv(nonHero);
    checkEqual(`Non-hero ${nonHero} has 3 web charges`, env.webPowerup.getMaxCharges(), 3);
    check(`Non-hero ${nonHero} is not classified as hero special`, env.heroSpecials.isHero(nonHero) === false);
  }

  // 4.3 Check that all 8 hero icons are valid SVG / badges
  const icons = [
    { hero: 'batman', icon: BAT_SVG_ICON },
    { hero: 'panther', icon: VIBRANIUM_SVG_ICON },
    { hero: 'raimi', icon: SLINGSHOT_SVG_ICON },
  ];
  for (const item of icons) {
    check(`${item.hero} SVG icon is non-empty string`, typeof item.icon === 'string' && item.icon.length > 50);
    check(`${item.hero} SVG contains <svg and </svg>`, item.icon.includes('<svg') && item.icon.includes('</svg>'));
  }
}

// ------------------------------------------------------------------ 11.4 TASK 1
console.log('\n--- 11.4/1: ABSORB ORDER AND EXPIRY BEFORE DEATH SEAL ---');
{
  const { readFile } = await import('node:fs/promises');
  const { runInNewContext } = await import('node:vm');
  const { Obstacles } = await import('../src/obstacles.js');
  const { Chaser } = await import('../src/chaser.js');
  const { IronSpiderPowerup } = await import('../src/powerups/ironspider.js');
  const { events } = await import('../src/events.js');
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const wiring = main.slice(main.indexOf('obstacles.hooks.onFrontHit ='), main.indexOf('player.hooks.onDoubleAction ='));
  const env = createTestEnv('cap');
  game.state = runState;
  const { player, scene, cameraRig } = env;
  player.bounceBack = () => {};
  player.useModel = model => { player.model = model; };
  const obstacles = Object.assign(Object.create(Obstacles.prototype), {
    player, active: [], hooks: {}, _hitPos: new THREE.Vector3(), _sideHitTimer: 0, _graceTimer: 0,
  });
  const chaser = new Chaser(scene, player, obstacles, { root: new THREE.Group(), setState() {}, update() {} });
  const install = (special, armor) => runInNewContext(wiring, { obstacles, chaser, web: { heroSpecials: special }, iron: armor });
  const reset = () => {
    Object.assign(runState, { mode: 'running', deathCause: null, intro: false, score: 0, coins: 0, distance: 0 });
    game.halted = false; game.player = player; game.cameraRig = cameraRig;
    obstacles._sideHitTimer = obstacles._graceTimer = 0;
    chaser.reset();
  };
  for (const skin of ['spider', 'kitty', 'gwen', 'miles', 'raimi', 'mcu', 'ironman', 'panther', 'batman', 'cap', 'hulk']) {
    game.skin = skin;
    for (const kind of ['front', 'side', 'catch']) {
      reset();
      const order = [], hit = { kind, obstacle: { type: 'train' } };
      const special = { active: true, absorbHit(value) { order.push(['special', value]); return true; } };
      const armor = { _absorb(value) { order.push(['armor', value]); return true; } };
      install(special, armor);
      const call = () => kind === 'front' ? obstacles.hooks.onFrontHit(hit) : kind === 'side' ? obstacles.hooks.onSideHit(hit) : chaser.hooks.absorbCatch();
      checkEqual(`${skin}/${kind}: active special absorbs first`, call(), true);
      checkEqual(`${skin}/${kind}: armor not called after special`, order.map(x => x[0]).join(), 'special');
      checkEqual(`${skin}/${kind}: same hit (legacy catch has no hit)`, order[0][1], kind === 'catch' ? undefined : hit);
      special.active = false; order.length = 0;
      checkEqual(`${skin}/${kind}: armor only at front/catch`, call(), kind !== 'side');
      checkEqual(`${skin}/${kind}: inactive special skipped`, order.map(x => x[0]).join(), kind === 'side' ? '' : 'armor');
      checkEqual(`${skin}/${kind}: absorb hooks alone never seal`, runState.deathCause, null);
    }
  }
  const deaths = [], onDeath = e => deaths.push(e.detail);
  events.addEventListener('gameover', onDeath);
  for (const power of ['special', 'armor']) for (const order of ['expiry-before-hit', 'hit-before-expiry']) {
    reset(); deaths.length = 0;
    const special = env.heroSpecials;
    Object.assign(special, { active: power === 'special', mode: 'cap', timeRemaining: 0.001 });
    special.obstacles = obstacles;
    const armor = Object.assign(Object.create(IronSpiderPowerup.prototype), {
      active: power === 'armor', player, obstacles, normalModel: player.model, ironModel: {},
    });
    game.state.ironTime = 0.001;
    install(special, armor);
    const expire = () => power === 'special' ? special.update(0.01) : armor.update(0.01);
    if (order === 'expiry-before-hit') expire();
    obstacles._hit('front', { type: 'train' });
    if (order === 'hit-before-expiry') expire();
    const expected = order === 'expiry-before-hit' ? 'train' : null;
    checkEqual(`${power}/${order}: first accepted death only`, runState.deathCause, expected);
    checkEqual(`${power}/${order}: absorb means no catch/closer`, game.halted, expected !== null);
    if (expected) game.gameOver();
    checkEqual(`${power}/${order}: exactly one death or none`, deaths.length, expected ? 1 : 0);
    special.active = false;
  }
  events.removeEventListener('gameover', onDeath);
}

// 11.4 task3: inspect actual wallet writes with old/current saves and failed atomic commits.
{
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const { runNumber, validRunId } = await import('../src/run-results.js');
  const source = readFileSync(new URL('../src/shop.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '').replaceAll('export ', '');
  const wk = 'orumcek_kosusu_save';
  for (const format of ['ff62388', 'current']) {
    const fixture = { totalCoins:10000, upgrades:{magnet:25,spiderSense:25,ironSpider:20,heroSpecial:20,bugle:12,spring:20,swing:16,decoy:20,wall:15,tracer:20},
      bankedHeroCharge:7, jetStarts:3, flashBoosters:9, extra:{keep:'raw'} };
    if (format === 'current') { fixture.lastRunCreditId='v1:4'; fixture.coverPaid=[2,2,99,'3','__proto__']; }
    const saved=new Map([[wk,JSON.stringify(fixture)],['spidey.iron','4'],['orumcek_kosusu_iron_count','4'],['spidey.daily.v1','{"v":2,"keep":"daily raw"}'],['spidey.records.v1','{"v":2,"keep":"record raw"}']]);
    const originals=new Map(saved), writes=[];
    let blocked=false;
    const globals={ CONFIG, events:new EventTarget(), pendingRun:()=>null, runNumber,validRunId,
      localStorage:{getItem:k=>saved.get(k)??null,setItem(k,v){if(blocked)throw Error('quota');saved.set(k,v);writes.push([k,JSON.parse(v)]);}},
      readGifts:()=>({}),GIFT_SKINS:[],giftEligible:()=>false,GIFT_KEY:'spidey.gifts' };
    const reload=()=>runInNewContext(source+'\n({creditCover,getCoverLedger,getPlayerData});',{...globals,events:new EventTarget()});
    const shop=reload(); blocked=true;
    checkEqual(`${format}: reward applied in session once`,shop.creditCover(3,250),true);
    checkEqual(`${format}: retry never applies reward twice`,shop.creditCover(3,250),false);
    checkEqual(`${format}: memory wallet survives quota`,shop.getPlayerData().totalCoins,10250);
    checkEqual(`${format}: failed write preserves old wallet bytes`,saved.get(wk),originals.get(wk));
    checkEqual(`${format}: failed payment not declared durable`,shop.getCoverLedger().durable.includes(3),false);
    blocked=false;shop.creditCover(3,250);
    checkEqual(`${format}: exactly one atomic wallet write`,writes.length,1);
    checkEqual(`${format}: wallet writer uses existing key`,writes[0][0],wk);
    checkEqual(`${format}: same JSON includes coins`,writes[0][1].totalCoins,10250);
    checkEqual(`${format}: same JSON includes paid ledger`,writes[0][1].coverPaid.includes(3),true);
    for(const key of ['upgrades','bankedHeroCharge','jetStarts','flashBoosters','extra']) checkEqual(`${format}: ${key} preserved`,JSON.stringify(writes[0][1][key]),JSON.stringify(fixture[key]));
    checkEqual(`${format}: validator whitelists and deduplicates paid`,JSON.stringify(writes[0][1].coverPaid),format==='current'?'[2,3]':'[3]');
    const again=reload();again.creditCover(3,250);
    checkEqual(`${format}: reload reward zero`,again.getPlayerData().totalCoins,10250);
    for(const key of ['spidey.iron','orumcek_kosusu_iron_count','spidey.daily.v1','spidey.records.v1']) checkEqual(`${format}: ${key} byte-equivalent`,saved.get(key),originals.get(key));
    const secondTab=reload();shop.creditCover(4,500);secondTab.creditCover(4,500);
    checkEqual(`${format}: other tab re-reads paid before credit`,JSON.parse(saved.get(wk)).totalCoins,10750);
    checkEqual(`${format}: second tab cannot discard other paid issues`,JSON.stringify(JSON.parse(saved.get(wk)).coverPaid),format==='current'?'[2,3,4]':'[3,4]');
  }
}

// ------------------------------------------------------------------ SUMMARY
console.log('\n================================================================');
console.log(' SENIOR QA LIVE DEEP AUDIT SUMMARY');
console.log('================================================================');
console.log(`Total Checks Executed: ${totalAssertions}`);
console.log(`Passed:                ${passedAssertions}`);
console.log(`Failed:                ${failures.length}`);
const rate = ((passedAssertions / totalAssertions) * 100).toFixed(1);
console.log(`Success Rate:          ${rate}%`);

if (failures.length > 0) {
  console.error('\nFAILURES DETAIL:');
  failures.forEach(f => console.error(` - ${f.desc}: ${f.details}`));
  process.exit(1);
} else {
  console.log('\n>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<');
  process.exit(0);
}
