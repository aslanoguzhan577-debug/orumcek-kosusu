// tools/test-hero-specials-qa.mjs
// Senior QA Simulation & Verification Test Suite for 8 Hero Special Abilities

import * as THREE from 'three';
import { mockCanvas } from './mock-canvas.mjs';

// ------------------------------------------------------------------ BROWSER & DOM ENVIRONMENT MOCK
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
  querySelector(sel) {
    return new MockDOMElement('div');
  }
  querySelectorAll(sel) {
    return [new MockDOMElement('i'), new MockDOMElement('i')];
  }
  appendChild(child) {
    this.children.push(child);
  }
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
  getElementById(id) {
    return new MockDOMElement('div');
  },
  querySelectorAll() {
    return [];
  },
  addEventListener() {},
  removeEventListener() {},
};
global.localStorage = mockStorage;
global.matchMedia = () => ({ matches: false });

// Seed a fat wallet before any src import: shop.js captures load() once at module init,
// so the upgrade-buying matrix below must find coins already in storage. upgrades:{} keeps
// every level at 0, so Sections 1-4 run exactly as before.
mockStorage.setItem('orumcek_kosusu_save', JSON.stringify({ totalCoins: 5000000, upgrades: {}, bankedHeroCharge: 0, jetStarts: 0, flashBoosters: 0 }));

// Catch and assert zero unexpected console.errors
const capturedErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => {
  capturedErrors.push(args.join(' '));
  originalConsoleError(...args);
};

// ------------------------------------------------------------------ IMPORTS UNDER TEST
const { HeroSpecials, HERO_SKINS } = await import('../src/powerups/hero-specials.js');
const { WebPowerup } = await import('../src/powerups/web.js');
const { IronSpiderPowerup } = await import('../src/powerups/ironspider.js');
const { createHelloKittySkill, HEART_SVG_ICON } = await import('../src/powerups/skillHelloKitty.js');
const { createBatmanSkill, BAT_SVG_ICON } = await import('../src/powerups/skillBatman.js');
const { createSpiderman2002Skill, SLINGSHOT_SVG_ICON, SLINGSHOT_BASE_DURATION } = await import('../src/powerups/skillSpiderman2002.js');
const { createIronManSkill, UNIBEAM_SVG_ICON } = await import('../src/powerups/skillIronMan.js');
const { createBlackPantherSkill, VIBRANIUM_SVG_ICON } = await import('../src/powerups/skillBlackPanther.js');
const { shatterObstacle, activeDebrisSystems } = await import('../src/vfxCore.js');
const { game } = await import('../src/game.js');
const { events } = await import('../src/events.js');
// Same singleton web.js bound getUpgradeBonus to: buying here moves the real bonus.
const shop = await import('../src/shop.js');
const { CONFIG } = await import('../src/config.js');

// ------------------------------------------------------------------ TEST HARNESS
const results = [];
function test(name, fn) {
  try {
    fn();
    results.push({ name, pass: true });
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    results.push({ name, pass: false, error: err });
    console.error(`  [FAIL] ${name}: ${err.message}\n${err.stack}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'Mismatch'}: expected ${expected}, got ${actual}`);
  }
}

function assertInRange(val, min, max, message) {
  if (val < min || val > max || Number.isNaN(val)) {
    throw new Error(`${message || 'Out of range'}: expected [${min}, ${max}], got ${val}`);
  }
}

// Bases like 2.6 / 2.2 / 5.5 are not exact binary floats: compare durations with a tolerance.
function assertClose(actual, expected, message, epsilon = 1e-9) {
  if (!(Math.abs(actual - expected) <= epsilon)) {
    throw new Error(`${message || 'Not close'}: expected ${expected} ±${epsilon}, got ${actual}`);
  }
}

// ------------------------------------------------------------------ MOCK FACTORY
function createMockGameEnvironment(initialSkin = 'spider') {
  const scene = new THREE.Scene();
  const playerRoot = new THREE.Group();
  scene.add(playerRoot);

  const player = {
    root: playerRoot,
    x: 0,
    y: 0,
    floorY: 0,
    vy: 0,
    lane: 1,
    grounded: true,
    sliding: false,
    controlsLocked: false,
    gravityScale: 1.0,
    overrideState: null,
    override: null,
    clearOverride() {
      this.overrideState = null;
      this.override = null;
    },
    setOverride(mode) {
      this.overrideState = mode;
      this.override = mode;
    },
    jump() {
      this.grounded = false;
      this.vy = 12;
    },
    useModel(m) {
      this.model = m;
    },
    hooks: {
      onAirUp: null,
      onDoubleAction: null,
    },
    model: {
      root: new THREE.Group(),
      update() {},
    },
  };

  const obstacles = {
    active: [],
    graceTime: 0,
    hooks: {
      onFrontHit: null,
      onSideHit: null,
    },
    generator: {
      addExtra() {},
    },
    _pickups: {},
    registerPickup(kind, cfg) { this._pickups[kind] = cfg; },
    remove(ob) {
      const idx = this.active.indexOf(ob);
      if (idx !== -1) {
        this.active.splice(idx, 1);
      }
    },
    grace(time) {
      this.graceTime = Math.max(this.graceTime, time);
    },
  };

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const cameraRig = {
    camera,
    shakes: [],
    shake(strength, duration) {
      this.shakes.push({ strength, duration });
    },
    setTilt(on) {},
    setShot() {},
    clearShot() {},
  };

  const chaser = {
    isNear: false,
    droppedBack: false,
    _dropBack() {
      this.droppedBack = true;
    },
    hooks: {
      absorbCatch: null,
    },
  };

  game.state.mode = 'running';
  game.state.score = 0;
  game.state.coins = 0;
  game.state.distance = 0;
  game.state.speed = 15;
  game.state.webCharges = 1;
  game.state.ironCount = 1;
  game.state.ironTime = 0;
  game.state.time = 0;
  game.halted = false;
  game.speedOverride = null;
  game.skin = initialSkin;
  game.player = player;
  game.scene = scene;
  game.cameraRig = cameraRig;
  game.camera = camera;
  game.obstacles = obstacles;
  game.chaser = chaser;

  const webPowerup = new WebPowerup({ scene, player, obstacles, cameraRig, chaser });
  game.web = webPowerup;
  game.heroSpecials = webPowerup.heroSpecials;

  return { scene, player, obstacles, cameraRig, chaser, webPowerup, heroSpecials: webPowerup.heroSpecials };
}

// ------------------------------------------------------------------ START TEST SUITE
console.log('================================================================');
console.log(' ÖRÜMCEK KOŞUSU - SENIOR QA COMPREHENSIVE SIMULATION SUITE');
console.log('================================================================\n');

// ------------------------------------------------------------------ SECTION 1: HERO CONFIG & MAX CHARGES
console.log('--- TEST SECTION 1: HERO METADATA & MAX CHARGES MATRIX ---');

test('HERO_SKINS contains all 8 hero skins', () => {
  const expected = ['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther'];
  assertEqual(HERO_SKINS.length, 8, 'HERO_SKINS length');
  for (const s of expected) {
    assert(HERO_SKINS.includes(s), `HERO_SKINS includes '${s}'`);
  }
});

test('isHero(skin) accurately classifies 8 heroes and non-heroes', () => {
  const env = createMockGameEnvironment();
  const hs = env.heroSpecials;
  const heroes = ['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther'];
  for (const h of heroes) {
    assert(hs.isHero(h) === true, `isHero('${h}') must be true`);
  }
  const nonHeroes = ['spider', 'gwen', 'mcu', 'venom', 'toon', 'unknown'];
  for (const nh of nonHeroes) {
    assert(hs.isHero(nh) === false, `isHero('${nh}') must be false`);
  }
});

test('getMaxCharges(skin) matrix: Raimi = 2, Other 7 = 1, Spider/Gwen/MCU = 3', () => {
  const env = createMockGameEnvironment();
  const web = env.webPowerup;

  // Raimi = 2
  game.skin = 'raimi';
  assertEqual(web.getMaxCharges(), 2, 'Raimi maxCharges');

  // Other 7 = 1
  const singleChargeHeroes = ['hulk', 'cap', 'miles', 'kitty', 'batman', 'ironman', 'panther'];
  for (const h of singleChargeHeroes) {
    game.skin = h;
    assertEqual(web.getMaxCharges(), 1, `${h} maxCharges`);
  }

  // Non-hero suits = 3
  const classicSpideys = ['spider', 'gwen', 'mcu'];
  for (const s of classicSpideys) {
    game.skin = s;
    assertEqual(web.getMaxCharges(), 3, `${s} maxCharges`);
  }
});

// ------------------------------------------------------------------ SECTION 2: SIMULATION TESTS FOR 8 HEROES
console.log('\n--- TEST SECTION 2: 8 HEROES DEEP SIMULATION & COLLISION ---');

// 1. HULK SMASH SIMULATION
test('1. HULK: Smash activation, obstacle obliteration, stumble immunity, countdown & safety grace', () => {
  const env = createMockGameEnvironment('hulk');
  const hs = env.heroSpecials;
  game.state.webCharges = 1;

  // Key spam test before activation
  assert(env.webPowerup.tryActivate() === true, 'Hulk activate success');
  assert(hs.active === true, 'Hulk is active');
  assertEqual(hs.mode, 'hulk', 'Hulk mode');
  assertEqual(hs.timeRemaining, 6.0, 'Hulk duration 6.0s');
  assert(hs.hulk.kTo === 1.12 && hs.hulk.model === env.player.model, 'Hulk smash scale engaged (kTo 1.12, model bound)');
  assertEqual(game.state.webCharges, 0, 'Hulk charges consumed to 0');

  // Key spam protection: immediate re-activation must fail safely
  assert(env.webPowerup.tryActivate() === false, 'Hulk key spam blocked');
  assert(hs.activate('hulk') === false, 'Direct spam blocked');
  assertEqual(game.state.webCharges, 0, 'Charges not corrupted by spam');

  // Stumble immunity test
  env.player.overrideState = 'stumble';
  env.player.override = 'stumble';
  hs.update(0.1);
  assertEqual(env.player.overrideState, null, 'Stumble cleared by Hulk smash');

  // Active smash radius obstacle obliteration: the shipped Hulk crouches, hops, then slams on
  // landing (beforePlayer drives the crouch timer); only the slam/run phase runs the smash reach.
  hs.beforePlayer(0.12);          // crouch release -> power leap, phase 'air'
  env.player.vy = -1;             // touchdown
  env.player.grounded = true;
  const testObstacle = { x: 0, z: -3.0, length: 1.0, type: 'car' };
  env.obstacles.active.push(testObstacle);
  hs.update(0.1);                 // slam flattens everything in reach
  assertEqual(env.obstacles.active.length, 0, 'Obstacle pulverized by Hulk active radius');

  // Direct absorbHit test (simulating head-on obstacle crash)
  const headOnObstacle = { x: 0, z: -0.5, length: 1.0, type: 'wagon' };
  env.obstacles.active.push(headOnObstacle);
  const absorbed = hs.absorbHit({ obstacle: headOnObstacle });
  assert(absorbed === true, 'Hulk absorbHit returned true');
  assertEqual(env.obstacles.active.length, 0, 'Head-on obstacle removed');
  assert(env.obstacles.graceTime >= 0.35, 'Hulk collision grace granted');

  // Countdown & Clean Expiry
  hs.update(6.0);
  assert(hs.active === false, 'Hulk expired after 6s');
  assert(hs.hulk.kTo === 1, 'Hulk smash scale released on expiry (kTo back to 1)');
  assert(env.obstacles.graceTime >= 0.5, 'Safety grace period 0.5s granted on Hulk expiry');

  // Memory cleanup
  hs.reset();
  hs.dispose();
});

// 2. CAPTAIN AMERICA SHIELD SURF SIMULATION
test('2. CAPTAIN AMERICA: 0.32m hover, arm shield toggle, obstacle absorption with gong & 1.5s grace', () => {
  const env = createMockGameEnvironment('cap');
  const hs = env.heroSpecials;
  game.state.webCharges = 1;

  // Arm shield mock on player
  const armShield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial());
  armShield.name = 'capArmShield';
  env.player.root.add(armShield);

  assert(env.webPowerup.tryActivate() === true, 'Cap activate success');
  assert(hs.active === true, 'Cap active');
  assertEqual(hs.mode, 'cap', 'Cap mode');
  assertEqual(hs.timeRemaining, 8.0, 'Cap duration 8.0s');
  assert(hs.shield.root.visible === true, 'Vibranium shield board visible');
  assert(armShield.visible === false, 'Arm shield hidden during surfing');

  // Key spam protection
  assert(env.webPowerup.tryActivate() === false, 'Cap spam blocked');

  // beforePlayer hover test (standing: +0.32m, sliding: +0.22m)
  env.player.floorY = 0;
  env.player.grounded = true;
  env.player.sliding = false;
  hs.beforePlayer(0.016);
  assertInRange(env.player.floorY, 0.31, 0.33, 'Cap standing hover height 0.32m');

  env.player.floorY = 0;
  env.player.sliding = true;
  hs.beforePlayer(0.016);
  assertInRange(env.player.floorY, 0.21, 0.23, 'Cap sliding hover height 0.22m');

  // Obstacle collision absorption test: ends surfing safely, gives 1.5s grace, restores arm shield
  const crashObstacle = { x: 0, z: -1.0, length: 1.0, type: 'low' };
  env.obstacles.active.push(crashObstacle);
  const absorbed = hs.absorbHit({ obstacle: crashObstacle });
  assert(absorbed === true, 'Cap absorbHit returns true');
  assert(hs.active === false, 'Surfing safely terminated on impact');
  assertEqual(env.obstacles.active.length, 0, 'Crash obstacle cleared');
  hs.update(0.4); // the 0.38s shield flip-up exit animation must finish before the forearm shield returns
  assert(armShield.visible === true, 'Arm shield restored to character forearm');
  assert(env.obstacles.graceTime >= 1.5, 'Cap 1.5s vibranium gong grace granted');

  hs.reset();
  hs.dispose();
});

// 3. MILES MORALES VENOM BIO-ELECTRICITY SIMULATION
test('3. MILES: Speed boost (+10 m/s), lightning crackle, venom nova shockwave absorption & cleanup', () => {
  const env = createMockGameEnvironment('miles');
  const hs = env.heroSpecials;
  game.state.webCharges = 1;
  game.state.speed = 18;

  // the real game hands Miles a joint rig via prepare(); supply it so the arcs have a skeleton to trace
  const j = () => new THREE.Object3D();
  hs.milesFx.rig = { shoulderR: j(), elbowR: j(), hand: j(), shoulderL: j(), elbowL: j(), hipR: j(), kneeR: j(), hipL: j(), kneeL: j() };

  assert(env.webPowerup.tryActivate() === true, 'Miles activate success');
  assert(hs.active === true, 'Miles active');
  assertEqual(hs.mode, 'miles', 'Miles mode');
  assertEqual(hs.timeRemaining, 7.0, 'Miles duration 7.0s');
  assert(hs.arcs.core.visible === true, 'Bio-electricity visible');
  assertEqual(game.speedOverride, 28, 'Speed boosted by exactly +10 m/s (18 -> 28)');

  // Key spam test
  assert(env.webPowerup.tryActivate() === false, 'Miles spam blocked');

  // Update loop verification: speedOverride maintained, bioElectric lights pulsing
  hs.update(0.5);
  assertEqual(game.speedOverride, 28, 'Speed override maintained during run');

  // Obstacle absorption test: Venom Blast Nova explosion, ends skill safely, 1.5s grace
  const crashObstacle = { x: 0, z: -0.8, length: 1.0, type: 'wagon' };
  env.obstacles.active.push(crashObstacle);
  const absorbed = hs.absorbHit({ obstacle: crashObstacle });
  assert(absorbed === true, 'Miles absorbHit returns true');
  assert(hs.active === false, 'Miles skill terminated safely');
  assertEqual(game.speedOverride, null, 'Speed override restored to normal');
  assert(env.obstacles.graceTime >= 1.5, 'Miles 1.5s nova blast grace granted');

  hs.reset();
  hs.dispose();
});

// 4. HELLO KITTY FLYING HEART SIMULATION
test('4. HELLO KITTY: Smoothstep rise to 3.6m floorY, barrier/train clearance, heart burst & 1.5s landing grace', () => {
  const env = createMockGameEnvironment('kitty');
  const hs = env.heroSpecials;
  game.state.webCharges = 1;

  assert(env.webPowerup.tryActivate() === true, 'Kitty activate success');
  assert(hs.active === true, 'Kitty active in heroSpecials');
  assert(hs.skills.kitty.active === true, 'Kitty sub-skill active');
  assertEqual(hs.skills.kitty.duration, 8.0, 'Kitty duration 8.0s');
  assert(hs.skills.kitty.heartPlatform.root.visible === true, '3D Heart platform visible');

  // Key spam protection
  assert(env.webPowerup.tryActivate() === false, 'Kitty spam blocked');

  // Smoothstep ascent test in game loop (update increments elapsed, beforePlayer applies lift)
  env.player.floorY = 0;
  env.player.grounded = true;
  hs.update(0.425);
  hs.beforePlayer(0.016);
  assert(env.player.floorY > 0.5, 'Kitty smoothly lifting player floorY');

  hs.update(0.85);
  hs.beforePlayer(0.016);
  assertInRange(hs.skills.kitty.currentFlyOffset, 3.4, 3.8, 'Kitty peak flying altitude ~3.6m');

  // Obstacle absorption during flight: heart glitter nova, keeps flying, grants grace
  const hurdle = { x: 0, z: -2.0, length: 0.5, type: 'low' };
  env.obstacles.active.push(hurdle);
  const absorbed = hs.absorbHit({ obstacle: hurdle });
  assert(absorbed === true, 'Kitty absorbHit returns true');
  assert(hs.skills.kitty.active === true, 'Kitty keeps flying safely after absorption');
  assertEqual(env.obstacles.active.length, 0, 'Obstacle cleared');
  assert(env.obstacles.graceTime >= 0.8, 'Kitty 0.8s flight grace granted');

  // Expiry & soft landing
  hs.update(7.0);
  assert(hs.active === false, 'Kitty deactivated cleanly on expiry');
  assert(env.obstacles.graceTime >= 1.5, 'Kitty landing grace 1.5s granted');

  hs.reset();
  hs.dispose();
});

// 5. BATMAN GECE PELERINI (8 SANIYE) SIMULATION
test('5. BATMAN: Time-governed 8s glide, aerodynamic pitch 0.52 rad, obstacle strike & cleanup', () => {
  const env = createMockGameEnvironment('batman');
  const hs = env.heroSpecials;
  game.state.webCharges = 1;

  // the glide clock advances in beforePlayer(dt); update(dt) mirrors remaining/progress and expires
  const advanceTo = (target) => {
    while (hs.skills.batman.elapsed < target - 1e-9) {
      const dt = Math.min(0.1, target - hs.skills.batman.elapsed);
      hs.beforePlayer(dt);
      hs.update(dt);
    }
  };

  assert(env.webPowerup.tryActivate() === true, 'Batman activate success');
  assert(hs.active === true, 'Batman active');
  assertEqual(hs.skills.batman.maxTime, 8, 'Batman glide maxTime 8s');
  assertEqual(hs.skills.batman.elapsed, 0, 'Batman elapsed starts at 0');
  assert(hs.skills.batman.capeGroup.visible === true, '24x12 Bat-wing mantle visible');

  // Key spam protection
  assert(env.webPowerup.tryActivate() === false, 'Batman spam blocked');

  // Takeoff completes (0.8s) and the aerodynamic forward pitch settles at ~0.52 rad
  advanceTo(1.0);
  assertInRange(env.player.root.rotation.x, 0.45, 0.54, 'Batman aerodynamic forward pitch ~0.52 rad');

  // At 4s elapsed (half of the 8s glide): exactly 50% progress remaining
  advanceTo(4.0);
  assert(hs.active === true, 'Batman still gliding at 4s elapsed');
  assertInRange(hs.timeRemaining, 3.9, 4.1, 'Batman 4s of glide remaining');
  assertInRange(hs.skills.batman.progress, 0.49, 0.51, 'Batman progress 50%');

  // At 8s elapsed the glide must finish cleanly
  advanceTo(8.0);
  hs.beforePlayer(0.016);
  hs.update(0.016);
  assert(hs.active === false, 'Batman glide finished at exactly 8s');
  assertEqual(env.player.root.rotation.x, 0, 'Player rotation smoothly restored to 0');
  assert(env.obstacles.graceTime >= 0.5, 'Batman expiry grace granted');

  // Reset and test collision absorption
  game.state.webCharges = 1;
  env.webPowerup.tryActivate();
  assert(hs.active === true, 'Batman activated for crash test');

  const crashTrain = { x: 0, z: -1.0, length: 5.0, type: 'wagon' };
  env.obstacles.active.push(crashTrain);
  const absorbed = hs.absorbHit({ obstacle: crashTrain });
  assert(absorbed === true, 'Batman cloak strike absorbed crash');
  assert(hs.active === false, 'Batman glide safely exited on collision absorption');
  assertEqual(env.obstacles.active.length, 0, 'Crash train cleared');
  assert(env.obstacles.graceTime >= 1.5, 'Batman cloak strike 1.5s grace granted');

  hs.reset();
  hs.dispose();
});

// 6. SPIDER-MAN 2002 (RAIMI) SLINGSHOT WEB JUMP SIMULATION (2 CHARGES)
test('6. RAIMI: 2 charges, slingshot anticipation (0.3s) & launch, parabolic clearance, charge depletion to 0', () => {
  const env = createMockGameEnvironment('raimi');
  const hs = env.heroSpecials;
  game.state.webCharges = 2; // Raimi starts with 2 charges!

  // First activation: charges 2 -> 1
  assert(env.webPowerup.tryActivate() === true, 'Raimi 1st activation success');
  assert(hs.active === true, 'Raimi active');
  assertEqual(hs.skills.raimi.charges, 1, 'Raimi charges decremented from 2 to 1');
  assertEqual(game.state.webCharges, 1, 'game.state.webCharges synced to 1');
  assertEqual(hs.skills.raimi.phase, 'anticipation', 'Raimi in anticipation phase');
  assertInRange(env.player.root.rotation.x, -0.4, -0.3, 'Raimi lean backward tense catapult pose (-0.35)');

  // Key spam protection during active slingshot jump: MUST return false
  assert(env.webPowerup.tryActivate() === false, 'Raimi spam during flight blocked');
  assertEqual(hs.skills.raimi.charges, 1, 'Charges remained at 1');

  // Anticipation phase progresses (0.3s) -> Launch phase
  hs.skills.raimi.update(0, 0.35);
  assertEqual(hs.skills.raimi.phase, 'flight', 'Raimi transitioned to flight phase');
  assert(env.player.vy >= 18, 'Raimi launch upward velocity applied');
  assertEqual(env.player.gravityScale, 0.58, 'Raimi parabolic flight gravityScale set to 0.58');
  assert(game.speedOverride != null && game.speedOverride >= 28, 'Raimi explosive slingshot forward speed boost applied');

  // Obstacle collision during flight: absorbed, shattered with white sparks, grace granted
  const obstacleInAir = { x: 0, z: -2.0, length: 1.0, type: 'high' };
  env.obstacles.active.push(obstacleInAir);
  const absorbed = hs.absorbHit({ obstacle: obstacleInAir });
  assert(absorbed === true, 'Raimi slingshot absorbHit returns true');
  assertEqual(env.obstacles.active.length, 0, 'Obstacle shattered and removed');

  // Touchdown / landing simulation: player falls towards floor with negative vy
  env.player.vy = -1.0;
  env.player.y = env.player.floorY + 0.5;
  hs.skills.raimi.beforePlayer(0.016);
  assertEqual(hs.skills.raimi.phase, 'landing', 'Raimi entered landing phase on descent');

  env.player.y = env.player.floorY;
  env.player.grounded = true;
  hs.skills.raimi.beforePlayer(0.016);
  assertEqual(hs.skills.raimi.phase, 'idle', 'Raimi landed and returned to idle');
  assertEqual(game.speedOverride, null, 'game.speedOverride cleanly reset on landing');
  assertEqual(hs.skills.raimi.baseSpeed, null, 'Raimi baseSpeed cleanly reset on landing');
  hs.update(0.016);
  assert(hs.active === false, 'heroSpecials active cleared after landing');

  // Second activation: charges 1 -> 0
  assert(env.webPowerup.tryActivate() === true, 'Raimi 2nd activation success');
  assertEqual(hs.skills.raimi.charges, 0, 'Raimi charges decremented from 1 to 0');
  assertEqual(game.state.webCharges, 0, 'game.state.webCharges synced to 0');

  // Launch second jump
  hs.skills.raimi.update(0, 0.35);
  assertEqual(hs.skills.raimi.phase, 'flight', 'Raimi 2nd jump in flight');
  assert(game.speedOverride != null, 'Raimi 2nd jump speedOverride applied');

  // Deactivate second jump
  hs.skills.raimi.deactivate();
  assertEqual(game.speedOverride, null, 'game.speedOverride cleanly reset on deactivate');
  assertEqual(hs.skills.raimi.baseSpeed, null, 'Raimi baseSpeed cleanly reset on deactivate');
  hs.update(0.016);

  // Third activation attempt with 0 charges: MUST return false
  assert(env.webPowerup.tryActivate() === false, 'Raimi blocked when charges are 0');

  // Refill charges via cartridge pickup
  hs.skills.raimi.refillCharges();
  assertEqual(hs.skills.raimi.charges, 2, 'Raimi charges refilled to 2');

  hs.reset();
  hs.dispose();
});

// 7. IRON MAN UNIBEAM SIMULATION
test('7. IRON MAN: 3-layer Unibeam (200m sweep), arc reactor chest flare, obstacle vaporization & 1.5s grace', () => {
  const env = createMockGameEnvironment('ironman');
  const hs = env.heroSpecials;
  game.state.webCharges = 1;

  assert(env.webPowerup.tryActivate() === true, 'Iron Man activate success');
  assert(hs.active === true, 'Iron Man active');
  assertEqual(hs.timeRemaining, 2.2, 'Iron Man duration 2.2s');
  assert(hs.skills.ironman.root.visible === false, 'Unibeam held during the 0.3s lock-on');

  // Key spam protection
  assert(env.webPowerup.tryActivate() === false, 'Iron Man spam blocked');

  // Lock-on ends at 0.3s: the beam fires, the arc reactor chest flare appears
  hs.skills.ironman.update(0, 0.35);
  assert(hs.skills.ironman.root.visible === true, '3-layer Unibeam visible after fire');
  assert(hs.skills.ironman.flare.visible === true && hs.skills.ironman.flare.scale.x > 0, 'Arc reactor chest flare visible');

  const distantCar = { x: 0, z: -50, length: 2.0, type: 'car' };
  const nearBar = { x: 1.5, z: -10, length: 1.0, type: 'low' };
  env.obstacles.active.push(distantCar, nearBar);
  hs.skills.ironman.update(0.4, 0.05);
  assertEqual(env.obstacles.active.length, 0, 'Obstacles swept and pulverized by 200m Unibeam');

  // Collision absorption test
  const testWagon = { x: 0, z: -1.0, length: 5.0, type: 'wagon' };
  env.obstacles.active.push(testWagon);
  const absorbed = hs.absorbHit({ obstacle: testWagon });
  assert(absorbed === true, 'Iron Man absorbHit returns true');
  assertEqual(env.obstacles.active.length, 0, 'Test wagon cleared');
  assert(env.obstacles.graceTime >= 1.5, 'Iron Man 1.5s grace granted');

  // Deactivate
  hs.skills.ironman.deactivate(true);
  assert(hs.skills.ironman.root.visible === false, 'Beam hidden on deactivation');
  assert(env.obstacles.graceTime >= 1.5, 'Unibeam end grace period granted');

  hs.reset();
  hs.dispose();
});

// 8. BLACK PANTHER VIBRANIUM KINETIC SHOCKWAVE SIMULATION
test('8. BLACK PANTHER: Expanding icosahedron dome, hex rings, lightning arcs, 16m radial shatter & violet crystals', () => {
  const env = createMockGameEnvironment('panther');
  const hs = env.heroSpecials;
  game.state.webCharges = 1;

  assert(env.webPowerup.tryActivate() === true, 'Panther activate success');
  assert(hs.active === true, 'Panther active');
  assertEqual(hs.timeRemaining, 5.5, 'Panther duration 5.5s');
  assert(game.speedOverride != null, 'Panther speedOverride active');
  assert(hs.skills.panther.active === true, 'Vibranium kinetic shockwave engaged');
  assert(hs.skills.panther.charge > 0 && hs.skills.panther.fade === 1, 'Kinetic charge building, overlay fully present');

  // Key spam protection
  assert(env.webPowerup.tryActivate() === false, 'Panther spam blocked');

  // 16m radial obstacle shattering test
  const obstacleInBlastZone = { x: 1.5, z: -3.0, length: 1.0, type: 'low' };
  const obstacleOutsideRadius = { x: 0, z: -25.0, length: 1.0, type: 'car' };
  env.obstacles.active.push(obstacleInBlastZone, obstacleOutsideRadius);

  hs.skills.panther.update(0.1, 0.1);
  assertEqual(env.obstacles.active.length, 1, 'Only obstacle within blast dome was shattered');
  assertEqual(env.obstacles.active[0], obstacleOutsideRadius, 'Distant obstacle left intact');

  // Direct 16m sweep test
  const obstacleIn16m = { x: 0, z: -14.0, length: 1.0, type: 'car' };
  env.obstacles.active.push(obstacleIn16m);
  const swept = hs.skills.panther.shatterNearbyObstacles(16.0);
  assert(swept >= 1, 'Obstacle at 14m shattered by full 16m radius');

  // Direct absorbHit test: shatters colliding obstacle + all nearby obstacles
  const directHitObstacle = { x: 0, z: -0.5, length: 1.0, type: 'car' };
  env.obstacles.active.push(directHitObstacle);
  const absorbed = hs.absorbHit({ obstacle: directHitObstacle });
  assert(absorbed === true, 'Panther absorbHit returns true');
  assertEqual(env.obstacles.active.length, 1, 'Colliding obstacle destroyed');
  assert(env.obstacles.graceTime >= 1.5, 'Panther 1.5s kinetic grace granted');

  // Expiry & cleanup
  hs.skills.panther.update(5.5);
  assert(hs.skills.panther.active === false, 'Panther expired cleanly after 5.5s');
  assert(game.speedOverride === null, 'Panther speedOverride cleared after expiry');
  assert(hs.skills.panther.active === false && hs.skills.panther.timeRemaining === 0, 'Panther kinetic skill switched off on expiry');

  hs.reset();
  hs.dispose();
});

// ------------------------------------------------------------------ SECTION 3: REGRESSION TESTING (NON-HEROES & IRON SPIDER)
console.log('\n--- TEST SECTION 3: REGRESSION TEST FOR OLD SUITS & IRON SPIDER ---');

test('Non-hero skins (Spider, Gwen, MCU): maxCharges = 3, web zip triggers on airborne up, no hero specials', () => {
  const env = createMockGameEnvironment('spider');
  game.skin = 'spider';
  assertEqual(env.webPowerup.getMaxCharges(), 3, 'Classic Spider-Man has 3 charges');

  game.skin = 'gwen';
  assertEqual(env.webPowerup.getMaxCharges(), 3, 'Gwen has 3 charges');

  game.skin = 'mcu';
  assertEqual(env.webPowerup.getMaxCharges(), 3, 'MCU Spidey has 3 charges');

  // Web shooting does not trigger hero specials
  game.skin = 'spider';
  game.state.webCharges = 3;
  env.player.grounded = true;
  env.player.hooks.onAirUp();
  assert(env.heroSpecials.active === false, 'Classic Spidey does not activate hero specials');
});

test('Iron Spider Suit: Activation, 12s countdown, gold arms high-barrier grab, save-clear & disposal', () => {
  const env = createMockGameEnvironment('spider');
  const ironModel = {
    root: new THREE.Group(),
    setGrabTarget() {},
  };
  mockStorage.setItem('spidey.iron', '3'); // 3 cores in inventory
  const ironSpider = new IronSpiderPowerup({
    player: env.player,
    obstacles: env.obstacles,
    chaser: env.chaser,
    ironModel,
  });

  assertEqual(game.state.ironCount, 3, 'Loaded 3 persistent Iron cores');

  // Activation: 1 core consumed, 12s duration, model swapped
  assert(ironSpider.activate() === true, 'Iron Spider activated');
  assert(ironSpider.active === true, 'Iron Spider active');
  assertEqual(game.state.ironCount, 2, 'Iron core count decremented from 3 to 2');
  assertEqual(game.state.ironTime, 12, 'Iron Spider duration set to 12s');

  // Update countdown
  ironSpider.update(2.0);
  assertEqual(game.state.ironTime, 10, 'Iron Spider countdown working');

  // Collision absorption (save): clears incoming obstacles, resets suit, gives grace
  const incomingObstacle = { x: 0, z: -5.0, length: 1.0, speed: 0, parts: [{ y0: 0, y1: 1.5 }] };
  env.obstacles.active.push(incomingObstacle);
  ironSpider._absorb();
  assert(ironSpider.active === false, 'Iron Spider broke on crash save');
  assertEqual(game.state.ironTime, 0, 'ironTime zeroed out');
  assertEqual(env.obstacles.active.length, 0, 'Incoming obstacles cleared');
  assert(env.obstacles.graceTime >= 0.5, 'Iron Spider grace period granted');

  ironSpider.reset();
});

// ------------------------------------------------------------------ SECTION 4: HUD & UI VALIDATION
console.log('\n--- TEST SECTION 4: HUD ICONS & UI BAR COLOR CLASSES ---');

test('SVG Icons and unicode badges are valid and defined for all 8 heroes', () => {
  const env = createMockGameEnvironment();
  const hs = env.heroSpecials;

  const configs = [
    { skin: 'hulk', label: 'HULK SMASH', icon: '👊', className: 'hulk' },
    { skin: 'cap', label: 'SHIELD SURF', icon: '🛡️', className: 'cap' },
    { skin: 'miles', label: 'VENOM BLAST', icon: '⚡', className: 'miles' },
    { skin: 'kitty', label: 'UÇAN KALP', icon: '💖', className: 'kitty' },
    { skin: 'batman', label: 'GECE PELERİNİ', icon: '🦇', className: 'batman' },
    { skin: 'raimi', label: 'MANCINIK AĞ', icon: '🕸️', className: 'raimi' },
    { skin: 'ironman', label: 'UNIBEAM', icon: '💥', className: 'ironman' },
    { skin: 'panther', label: 'VİBRANYUM ŞOK', icon: '🟣', className: 'panther' },
  ];

  for (const c of configs) {
    const cfg = hs.getHeroConfig(c.skin);
    assert(cfg !== null, `Config for ${c.skin} exists`);
    assertEqual(cfg.label, c.label, `${c.skin} label`);
    assertEqual(cfg.icon, c.icon, `${c.skin} icon`);
    assertEqual(cfg.className, c.className, `${c.skin} className`);
  }

  // SVG String checks
  assert(HEART_SVG_ICON.includes('<svg') && HEART_SVG_ICON.includes('</svg>'), 'HEART_SVG_ICON is valid SVG');
  assert(BAT_SVG_ICON.includes('<svg') && BAT_SVG_ICON.includes('</svg>'), 'BAT_SVG_ICON is valid SVG');
  assert(SLINGSHOT_SVG_ICON.includes('<svg') && SLINGSHOT_SVG_ICON.includes('</svg>'), 'SLINGSHOT_SVG_ICON is valid SVG');
  assert(UNIBEAM_SVG_ICON.includes('<svg') && UNIBEAM_SVG_ICON.includes('</svg>'), 'UNIBEAM_SVG_ICON is valid SVG');
  assert(VIBRANIUM_SVG_ICON.includes('<svg') && VIBRANIUM_SVG_ICON.includes('</svg>'), 'VIBRANIUM_SVG_ICON is valid SVG');
});

// ------------------------------------------------------------------ SECTION 4B: REAL UPGRADED DURATIONS
// Task 11.2.1: the bought level must lengthen the real skill clock, not a label. These drive the
// shipped skills end-to-end through web.tryActivate (which adds getUpgradeBonus) and the parent ring.
console.log('\n--- TEST SECTION 4B: UPGRADED HERO DURATIONS, RING CLOCK & CHARGE COST ---');

const HERO_BASE = { hulk: 6, cap: 8, miles: 7, kitty: 8, batman: 8, raimi: SLINGSHOT_BASE_DURATION, ironman: 2.2, panther: 5.5 };
const HERO_ORDER = ['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther'];
const DELEGATED = ['kitty', 'batman', 'raimi', 'ironman', 'panther'];
const DT = 1 / 60;

// Read the ring (and the delegated skill) right after a real activation at the current bought level.
function checkHeroDuration(skin, bonus, tag) {
  const env = createMockGameEnvironment(skin);
  const hs = env.heroSpecials;
  game.state.webCharges = skin === 'raimi' ? 2 : 1;
  assert(env.webPowerup.tryActivate() === true, `${tag}: ${skin} activates`);
  const expected = HERO_BASE[skin] + bonus;
  assertClose(hs.maxTime, expected, `${tag}: ${skin} ring maxTime`, 1e-6);
  assertClose(hs.timeRemaining, expected, `${tag}: ${skin} ring remaining`, 1e-6);
  if (DELEGATED.includes(skin)) {
    const s = hs.skills[skin];
    assertClose(s.maxTime, expected, `${tag}: ${skin} delegated maxTime`, 1e-6);
    assertClose(s.timeRemaining, expected, `${tag}: ${skin} delegated remaining`, 1e-6);
  }
  hs.reset(); hs.dispose();
}

// Advance the parent ring (beforePlayer + update, the real loop order) down to a target remaining.
// Fixed frame dt like the real loop: the last step overshoots and the source clamps to 0, so the
// skill actually deactivates (an adaptive dt = remaining can leave float dust above 0 that never ends).
function driveClock(hs, targetRemaining) {
  let guard = 0;
  while (hs.active && hs.timeRemaining > targetRemaining + 1e-9 && guard++ < 200000) {
    hs.beforePlayer(DT);
    hs.update(DT);
  }
}

test('4B.1 Raimi base arc measures SLINGSHOT_BASE_DURATION (anticipation + flight + cushioned landing)', () => {
  const env = createMockGameEnvironment('raimi');
  const hs = env.heroSpecials, p = env.player;
  game.state.webCharges = 2;
  assert(hs.activate('raimi', SLINGSHOT_BASE_DURATION) === true, 'raimi base activates');
  let elapsed = 0, guard = 0;
  while (hs.active && guard++ < 2000) {
    hs.beforePlayer(DT);
    if (!p.grounded) { // the mock player has no update(): inject the real gravity step
      p.vy -= CONFIG.gravity * p.gravityScale * DT;
      p.y += p.vy * DT;
      if (p.y <= p.floorY) { p.y = p.floorY; p.vy = 0; p.grounded = true; }
    }
    hs.update(DT);
    elapsed += DT;
  }
  assert(!hs.active, 'raimi base arc completed');
  assertClose(elapsed, SLINGSHOT_BASE_DURATION, 'measured arc == verified base phase sum', DT + 1e-9);
  hs.reset(); hs.dispose();
});

test('4B.2 All 8 heroes report base / base+0.5 / base+10 at upgrade lv0 / lv1 / lv20', () => {
  assertEqual(shop.getPlayerData().upgrades.heroSpecial, 0, 'heroSpecial starts lv0');
  for (const skin of HERO_ORDER) checkHeroDuration(skin, 0, 'lv0');
  assert(shop.buyUpgrade('heroSpecial') === true, 'buy heroSpecial lv1');
  assertEqual(shop.getPlayerData().upgrades.heroSpecial, 1, 'heroSpecial now lv1');
  for (const skin of HERO_ORDER) checkHeroDuration(skin, 0.5, 'lv1');
  for (let i = 0; i < 19; i++) assert(shop.buyUpgrade('heroSpecial') === true, `buy heroSpecial lv${i + 2}`);
  assertEqual(shop.getPlayerData().upgrades.heroSpecial, 20, 'heroSpecial now lv20');
  for (const skin of HERO_ORDER) checkHeroDuration(skin, 10, 'lv20');
  assert(shop.buyUpgrade('heroSpecial') === false, 'heroSpecial capped at lv20');
});

test('4B.3 Past original duration but before extended end: active; past new end: inactive (lv20)', () => {
  for (const skin of HERO_ORDER) {
    if (skin === 'raimi') continue; // the arc/landing is the authority for raimi, covered in 4B.4
    const env = createMockGameEnvironment(skin);
    const hs = env.heroSpecials;
    game.state.webCharges = 1;
    assert(env.webPowerup.tryActivate() === true, `${skin} lv20 activates`);
    const base = HERO_BASE[skin], extended = base + 10;
    driveClock(hs, extended - (base + 1)); // stop with 9s left: elapsed base+1, past the original end
    assert(hs.active === true, `${skin} still active past its original duration`);
    assertClose(hs.timeRemaining, 9, `${skin} ~9s remaining`, 0.05);
    if (DELEGATED.includes(skin)) {
      const s = hs.skills[skin];
      assertClose(hs.timeRemaining, s.timeRemaining, `${skin} ring == delegated remaining`, DT + 1e-6);
      assertClose(hs.maxTime, s.maxTime, `${skin} ring == delegated max`, DT + 1e-6);
    }
    driveClock(hs, 0);
    assert(hs.active === false, `${skin} inactive past its extended end`);
    hs.reset(); hs.dispose();
  }
});

test('4B.4 Raimi bought seconds hover as coast: active past base, ring tracks delegated, lands clean (lv20)', () => {
  const env = createMockGameEnvironment('raimi');
  const hs = env.heroSpecials, s = hs.skills.raimi, p = env.player;
  game.state.webCharges = 2;
  assert(env.webPowerup.tryActivate() === true, 'raimi lv20 activates');
  assertClose(s.maxTime, SLINGSHOT_BASE_DURATION + 10, 'raimi delegated maxTime = base+10', 1e-6);
  assertClose(hs.maxTime, SLINGSHOT_BASE_DURATION + 10, 'raimi ring maxTime = base+10', 1e-6);
  let guard = 0;
  while (s.phase === 'anticipation' && guard++ < 200) { hs.beforePlayer(DT); hs.update(DT); }
  assertEqual(s.phase, 'flight', 'raimi reached flight');
  // force the descent condition that flips flight -> landing, then prime the coast hover
  p.vy = -1; p.y = p.floorY + 0.5; p.grounded = false;
  hs.beforePlayer(DT);
  assertEqual(s.phase, 'landing', 'raimi entered landing');
  hs.beforePlayer(DT);
  assertEqual(p.gravityScale, 0, 'coast hover zeroes gravity while bought seconds remain');
  let frames = 0;
  while (p.gravityScale === 0 && frames++ < 3000) {
    hs.beforePlayer(DT);
    if (!p.grounded) {
      p.vy -= CONFIG.gravity * p.gravityScale * DT;
      p.y += p.vy * DT;
      if (p.y <= p.floorY) { p.y = p.floorY; p.vy = 0; p.grounded = true; }
    }
    hs.update(DT);
  }
  assert(frames > 300, 'coast hovered for the bought seconds, not a single frame');
  assert(s.active === true, 'raimi still active after the coast');
  assert(hs.active === true, 'ring still active after the coast');
  assertClose(hs.timeRemaining, s.timeRemaining, 'ring == delegated remaining during coast', DT + 1e-6);
  assertClose(hs.maxTime, s.maxTime, 'ring == delegated max during coast', DT + 1e-6);
  // the landing stays the authority that ends the arc
  p.grounded = true; p.y = p.floorY; p.vy = -6;
  hs.beforePlayer(DT);
  hs.update(DT);
  assert(s.active === false, 'raimi deactivated on landing');
  assert(hs.active === false, 'ring deactivated on landing');
  assertEqual(game.speedOverride, null, 'speed override cleared on landing');
  hs.reset(); hs.dispose();
});

test('4B.5 Iron Spider runtime duration 12 / 12.5 / 22 at lv0 / lv1 / lv20', () => {
  const env = createMockGameEnvironment('spider');
  const ironModel = { root: new THREE.Group(), setGrabTarget() {} };
  const iron = new IronSpiderPowerup({ player: env.player, obstacles: env.obstacles, chaser: env.chaser, ironModel });
  const expected = [12, 12.5, 22];
  assertEqual(shop.getPlayerData().upgrades.ironSpider, 0, 'ironSpider starts lv0');
  for (let i = 0; i < 3; i++) {
    if (i === 1) assert(shop.buyUpgrade('ironSpider') === true, 'buy ironSpider lv1');
    if (i === 2) for (let k = 0; k < 19; k++) assert(shop.buyUpgrade('ironSpider') === true, `buy ironSpider lv${k + 2}`);
    iron.reset();
    game.state.mode = 'running'; game.halted = false;
    env.player.controlsLocked = false;
    game.state.ironCount = 5;
    assert(iron.activate() === true, `iron activates at level index ${i}`);
    assertClose(game.state.ironTime, expected[i], `iron runtime duration ${expected[i]}`, 1e-6);
    iron.reset();
  }
  assert(shop.buyUpgrade('ironSpider') === false, 'ironSpider capped at lv20');
  iron.reset();
});

test('4B.6 Blocked activation consumes 0 charges, success consumes exactly 1', () => {
  let env = createMockGameEnvironment('hulk');
  game.state.webCharges = 1;
  assert(env.webPowerup.tryActivate() === true, 'hulk success');
  assertEqual(game.state.webCharges, 0, 'hulk success consumed exactly 1');
  assert(env.webPowerup.tryActivate() === false, 'hulk spam blocked while active');
  assertEqual(game.state.webCharges, 0, 'hulk spam consumed 0');
  env.heroSpecials.reset(); env.heroSpecials.dispose();

  const blocks = [
    ['halted', () => { game.halted = true; }],
    ['controlsLocked', (e) => { e.player.controlsLocked = true; }],
    ['verticalLocked', (e) => { e.player.verticalLocked = true; }],
    ['no charges', () => { game.state.webCharges = 0; }],
  ];
  for (const [label, setup] of blocks) {
    env = createMockGameEnvironment('cap');
    game.state.webCharges = 1;
    setup(env);
    assert(env.webPowerup.tryActivate() === false, `cap blocked by ${label}`);
    assertEqual(game.state.webCharges, label === 'no charges' ? 0 : 1, `cap ${label} consumed 0`);
    env.heroSpecials.reset(); env.heroSpecials.dispose();
  }

  env = createMockGameEnvironment('cap');
  game.state.webCharges = 1;
  assert(env.webPowerup.tryActivate() === true, 'cap success');
  assertEqual(game.state.webCharges, 0, 'cap success consumed exactly 1');
  env.heroSpecials.reset(); env.heroSpecials.dispose();

  env = createMockGameEnvironment('raimi');
  game.state.webCharges = 2;
  assert(env.webPowerup.tryActivate() === true, 'raimi success');
  assertEqual(game.state.webCharges, 1, 'raimi success consumed exactly 1 (2 -> 1)');
  env.heroSpecials.reset(); env.heroSpecials.dispose();
});

test('4B.7 Cartridge fills the correct cap per skin: hero 1, Raimi 2, costume 3', () => {
  const cases = [['hulk', 1], ['raimi', 2], ['spider', 3], ['cap', 1], ['gwen', 3]];
  for (const [skin, cap] of cases) {
    const env = createMockGameEnvironment(skin);
    game.state.webCharges = 0;
    assertEqual(env.webPowerup.getMaxCharges(), cap, `${skin} max charges ${cap}`);
    env.obstacles._pickups.web.onCollect();
    assertEqual(game.state.webCharges, cap, `${skin} cartridge filled to ${cap}`);
    env.obstacles._pickups.web.onCollect();
    assertEqual(game.state.webCharges, cap, `${skin} second cartridge does not exceed cap`);
    env.heroSpecials.reset(); env.heroSpecials.dispose();
  }
});

const { initAlbum, getAlbum } = await import('../src/album.js');
test('11.4 task4: actual eight specials and ten Iron Spider activations reach album', () => {
  game.state.intro = game.state.runClosing = game.state.runFinalized = false;
  game.state.runId = 'session:task4:1';
  game.album = initAlbum(0, 1, game);
  game.album.begin();
  for (const mode of HERO_SKINS) {
    const env = createMockGameEnvironment(mode);
    assert(env.webPowerup.tryActivate(), `${mode} actual activation succeeds`);
    assert(getAlbum().specials.includes(mode), `${mode} actual specialOn reaches album`);
    assert(!env.webPowerup.tryActivate(), `${mode} repeated input does not activate twice`);
    env.heroSpecials.reset(); env.heroSpecials.dispose();
  }
  assertEqual(getAlbum().specials.length, 8, 'eight actual distinct powers');
  assert(getAlbum().unlocked.includes(15), 'all eight unlock cover15');
  assertEqual(getAlbum().counters.armour, 0, 'real Iron Man quiet ironOn does not count as Iron Spider');
  for (const mode of ['spider', 'gwen', 'mcu']) {
    const env = createMockGameEnvironment(mode);
    assert(!env.heroSpecials.activate(mode), `${mode} is a costume, no special activation`);
    env.heroSpecials.reset(); env.heroSpecials.dispose();
  }
  assertEqual(getAlbum().specials.length, 8, 'costumes do not change power union');
  const env = createMockGameEnvironment('spider');
  const iron = new IronSpiderPowerup({ player: env.player, obstacles: env.obstacles, chaser: env.chaser,
    ironModel: { root: new THREE.Group(), setGrabTarget() {} } });
  game.iron = iron;
  for (let i = 1; i <= 10; i++) {
    game.state.ironCount = 1;
    assert(iron.activate(), `real suit activation${i}`);
    assert(!iron.activate(), 'input spam cannot consume or count another core');
    assertEqual(game.state.ironCount, 0, 'one real core consumed');
    assertEqual(getAlbum().counters.armour, i, 'only successful activation counts');
    iron.update(game.state.ironTime);
  }
  assert(getAlbum().unlocked.includes(16), 'ten actual suit activations unlock16');
  env.heroSpecials.reset(); env.heroSpecials.dispose(); iron.reset();
});

// ------------------------------------------------------------------ FINAL CONSOLE & ERROR CHECK
console.log('\n--- TEST SECTION 5: LIVE RUNTIME ERROR AUDIT ---');

test('Zero console.errors, TypeErrors, ReferenceErrors, or NaN values during execution', () => {
  assertEqual(capturedErrors.length, 0, `Captured console.errors: [${capturedErrors.join(', ')}]`);
});

// ------------------------------------------------------------------ TEST SUMMARY REPORT
console.log('\n================================================================');
console.log(' SIMULATION TEST SUITE SUMMARY');
console.log('================================================================');
const total = results.length;
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;

console.log(`Total Tests Run: ${total}`);
console.log(`Passed:         ${passed}`);
console.log(`Failed:         ${failed}`);
console.log(`Success Rate:   ${((passed / total) * 100).toFixed(1)}%`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
