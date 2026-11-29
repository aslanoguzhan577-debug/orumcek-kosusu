// tools/test-ui-hud-qa.mjs
// Senior QA HUD, UI & Shop Integration Test Suite for 8 Hero Characters

import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { CONFIG } from '../src/config.js';
import { createAnnouncer } from '../src/city-logic.js';
import { mockCanvas } from './mock-canvas.mjs';

// ------------------------------------------------------------------ DOM MOCK WITH QUERY SELECTORS
class MockNode {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.classList = new Set();
    this.classList.add = (...classes) => classes.forEach(c => Set.prototype.add.call(this.classList, c));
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
    this.style = { setProperty(k, v) { this[k] = v; } };
    this.textContent = '';
    this.innerHTML = '';
    this.hidden = false;
    this.children = [];
    this._value = '';
    this.dataset = {};
  }
  get value() { return this._value; }
  getBoundingClientRect() { return this.rect || { left: 0, top: 0, width: 360, height: 740, bottom: 740 }; }
  get textContent() { return this._text || ''; }
  set textContent(v) { this._text = String(v); this.children = []; }
  set value(v) { this._value = String(v); }
  querySelector(sel) {
    if (sel === 'canvas') return null;
    // stable child per selector so a test can read back what ui.js wrote (e.g. a ring arc)
    this._q = this._q || {};
    return this._q[sel] || (this._q[sel] = new MockNode('div'));
  }
  querySelectorAll(sel) {
    if (this.id === 'scr-help' && sel === '[data-page]') return helpDots;
    if (sel === '.slot') {
      const s1 = new MockNode('i');
      s1.classList.add('slot');
      const s2 = new MockNode('i');
      s2.classList.add('slot');
      return [s1, s2];
    }
    return [];
  }
  appendChild(child) {
    if (child.parentNode) child.parentNode.children = child.parentNode.children.filter(c => c !== child);
    child.parentNode = this;
    this.children.push(child);
  }
  append(...children) { this.children.push(...children); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); }
  select() { this.selected = true; }
  contains(child) { return this === child || this.children.some(c => c.contains && c.contains(child)); }
  addEventListener(name, fn) { (this.listeners ||= {})[name] ||= []; this.listeners[name].push(fn); }
  dispatch(name, event = {}) { return Promise.all((this.listeners?.[name] || []).map(fn => fn({ currentTarget: this, preventDefault() {}, stopPropagation() {}, ...event }))); }
  removeEventListener() {}
  setAttribute(k, v) { this[`attr:${k}`] = String(v); }
  getAttribute(k) { return this[`attr:${k}`] ?? null; }
  removeAttribute(k) { delete this[`attr:${k}`]; }
  setPointerCapture(id) { this.capturedPointer = id; }
  blur() { if (document.activeElement === this) document.activeElement = null; this.dispatch('blur'); }
  focus() { document.activeElement = this; this.dispatch('focus'); }
}

const elementRegistry = new Map();
function getOrCreateElement(id, tag = 'div') {
  if (!elementRegistry.has(id)) {
    elementRegistry.set(id, new MockNode(tag, id));
  }
  return elementRegistry.get(id);
}

// Prepopulate required index.html UI IDs
const REQUIRED_IDS = [
  'hud', 'h-score', 'h-score-cell', 'h-coins', 'h-mult', 'h-bugle-tag', 'h-event-tag', 'h-pause',
  'h-powers', 'h-more', 'h-event', 'p-powers', 'h-flash', 'h-flash-timer',
  'help-page-0', 'help-page-1', 'help-page-2', 'help-page-3',
  'page-count', 'b-help-close', 'b-help-prev', 'b-skin-back', 'skin-hero-window',
  'stage-name', 'stage-ability', 'stage-description', 'stage-gift',
  'h-web', 'h-web-lbl', 'h-web-slots', 'h-web-hint',
  'h-iron', 'h-iron-n', 'h-gift', 'h-gift-used',
  'scr-menu', 'scr-market', 'mk-coins', 'mk-list', 'scr-skin', 'b-skin', 'b-skin-close',
  'b-market', 'b-market-close', 'scr-help', 'scr-pause', 'scr-over', 'b-over-market',
  'm-namebox', 'm-name', 'm-best', 'm-bestname', 'b-play', 'b-help', 'b-help-ok',
  'b-resume', 'b-restart', 'b-pause-menu', 'b-again', 'b-share', 'b-over-menu',
  'o-score', 'o-coins', 'o-dist', 'o-best', 'o-record', 'o-list', 'h-repulsor', 'h-repulsor-timer',
  'intro-hint', 'h-sense', 'h-magnet', 'mk-status', 'mk-tab-sarf', 'mk-tab-upgrade',
  'mk-panel-sarf', 'mk-panel-upgrade', 'mk-rows-sarf', 'mk-rows-upgrade', 'm-ms-title', 'm-ms-list',
  'm-distance', 'm-record-status', 'o-distance-best', 'o-record-status', 'record-archive-list', 'record-export', 'b-record-select'
];

REQUIRED_IDS.forEach(id => getOrCreateElement(id));
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const skinTokens = [...html.matchAll(/<button[^>]*data-skin="[^"]+"[^>]*>/g)].map(([markup]) => {
  const node = new MockNode('button');
  for (const [, key, value] of markup.matchAll(/data-([\w-]+)="([^"]*)"/g)) node.dataset[key] = value;
  return node;
});
const helpDots = [...html.matchAll(/<button[^>]*data-page="(\d)"[^>]*>/g)].map(([, page]) => {
  const node = new MockNode('button'); node.dataset.page = page; return node;
});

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
let uiFrameCallback = null;
global.requestAnimationFrame = (cb) => {
  uiFrameCallback = cb;
  return 1;
};
global.cancelAnimationFrame = () => {};
global.document = {
  body: new MockNode('body'),
  createElement(tag) {
    if (tag === 'canvas') { const cv = mockCanvas(); cv.setAttribute = () => {}; return cv; }
    return new MockNode(tag);
  },
  createTextNode(text) { const node = new MockNode('#text'); node.textContent = text; return node; },
  getElementById(id) {
    return getOrCreateElement(id);
  },
  querySelectorAll(sel) {
    return sel === '[data-skin]' ? skinTokens : [];
  },
  addEventListener() {},
  removeEventListener() {},
  activeElement: null,
};
global.localStorage = mockStorage;
global.matchMedia = () => ({ matches: false });

const { game } = await import('../src/game.js');
const { getRecords, recordRun } = await import('../src/run-results.js');
const { WebPowerup } = await import('../src/powerups/web.js');
const { HEART_SVG_ICON } = await import('../src/powerups/skillHelloKitty.js');
const { BAT_SVG_ICON } = await import('../src/powerups/skillBatman.js');
const { SLINGSHOT_SVG_ICON } = await import('../src/powerups/skillSpiderman2002.js');
const { UNIBEAM_SVG_ICON } = await import('../src/powerups/skillIronMan.js');
const { VIBRANIUM_SVG_ICON } = await import('../src/powerups/skillBlackPanther.js');
const shop = await import('../src/shop.js');
const uiToastTimers = [], nativeTimeout = global.setTimeout;
global.setTimeout = (fn, ms, ...args) => ms === 1900 ? uiToastTimers.push(fn) : nativeTimeout(fn, ms, ...args);
const { narrator, syncMenuView } = await import('../src/ui.js');
const { MenuView, CameraRig, heroViewDistance } = await import('../src/camera.js');
const { runViewport, bandHeight } = await import('../src/hud-layout.js');
const { missions } = await import('../src/missions.js');
const album = await import('../src/album.js');
const { emit: emitEvent, events: eventsForTask2 } = await import('../src/events.js');
function updateUi() {
  if (uiFrameCallback) uiFrameCallback(performance.now());
}

console.log('================================================================');
console.log(' HUD & SHOP INTEGRATION QA SUITE (8 HEROES)');
console.log('================================================================\n');

const tests = [];
function test(name, fn) {
  try {
    fn();
    tests.push({ name, pass: true });
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    tests.push({ name, pass: false, error: err });
    console.error(`  [FAIL] ${name}: ${err.message}\n${err.stack}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
}

// ------------------------------------------------------------------ SHARED HERO SETUP (real WebPowerup + hero specials)
const qaPlayer = {
  root: new THREE.Group(), model: { root: new THREE.Group(), update() {} },
  x: 0, y: 0, floorY: 0, vy: 0, grounded: true, sliding: false,
  override: null, overrideState: null, hooks: {},
  setOverride(mode) { this.override = mode; },
  clearOverride() { this.override = null; this.overrideState = null; },
};
const qaObstacles = { active: [], hooks: {}, grace() {}, registerPickup() {}, generator: { addExtra() {} } };
const qaCameraRig = { camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000), shake() {}, setTilt() {} };
const webPowerup = new WebPowerup({ scene: new THREE.Scene(), player: qaPlayer, obstacles: qaObstacles, cameraRig: qaCameraRig, chaser: { hooks: {} } });
game.web = webPowerup;
game.heroSpecials = webPowerup.heroSpecials;
const CLOCK_C = 113.097;
const arcOf = (id) => getOrCreateElement(id).querySelector('.active-clock .arc');

// ------------------------------------------------------------------ TEST SECTION 1: ABILITY BUTTON LABELS, ICONS & TRUTH STATES (11.2 task 5)
test('Ability button shows the one-line label, icon and charges/cap for all 8 heroes and 3 costumes', () => {
  const heroes = [
    { skin: 'hulk', label: 'HULK EZER', name: 'Hulk ezer', iconSnippet: '👊', cap: 1 },
    { skin: 'cap', label: 'KALKAN', name: 'Kalkan sörfü', iconSnippet: '🛡️', cap: 1 },
    { skin: 'miles', label: 'VENOM GÜCÜ', name: 'Venom patlaması', iconSnippet: '⚡', cap: 1 },
    { skin: 'kitty', label: 'UÇAN KALP', name: 'Uçan kalp', iconSnippet: HEART_SVG_ICON, cap: 1 },
    { skin: 'batman', label: 'PELERİN', name: 'Gece pelerini', iconSnippet: BAT_SVG_ICON, cap: 1 },
    { skin: 'raimi', label: 'MANCINIK', name: 'Mancınık ağ', iconSnippet: SLINGSHOT_SVG_ICON, cap: 2 },
    { skin: 'ironman', label: 'TEK IŞIN', name: 'Tek ışın', iconSnippet: UNIBEAM_SVG_ICON, cap: 1 },
    { skin: 'panther', label: 'VİBRANYUM', name: 'Vibranyum şoku', iconSnippet: VIBRANIUM_SVG_ICON, cap: 1 },
  ];
  const webEl = getOrCreateElement('h-web');
  const webLbl = getOrCreateElement('h-web-lbl');
  const webSlots = getOrCreateElement('h-web-slots');
  const webHint = getOrCreateElement('h-web-hint');

  game.state.mode = 'running';
  game.state.intro = false;
  game.state.score = 500;
  game.state.coins = 20;

  for (const h of heroes) {
    game.skin = h.skin;
    game.state.webCharges = h.cap;
    updateUi();
    assertEqual(webLbl.textContent, h.label, `${h.skin} pill label`);
    assert(webEl.classList.contains(h.skin), `${h.skin} colour class on the button`);
    assert(webSlots.innerHTML.includes(h.iconSnippet), `${h.skin} existing icon in the glyph`);
    assert(webEl.classList.contains('ready'), `${h.skin} with stock is ready`);
    assertEqual(webHint.textContent, `${h.cap} / ${h.cap} · E`, `${h.skin} count is charges / cap`);
    assertEqual(webEl.getAttribute('aria-label'), `${h.name}, ${h.cap} şarj. Kullan.`, `${h.skin} ready aria-label`);

    game.state.webCharges = 0;
    updateUi();
    assert(webEl.classList.contains('empty') && !webEl.classList.contains('ready'), `${h.skin} with 0 stock is empty`);
    assertEqual(webHint.textContent, `0 / ${h.cap}`, `${h.skin} empty count`);
    assertEqual(webEl.getAttribute('aria-label'), 'Şarj yok. Yoldan kartuş al veya marketten 75 altına doldur.', `${h.skin} empty aria-label`);
    assert(webPowerup.tryActivate() === false && game.state.webCharges === 0, `${h.skin} empty activation spends nothing`);

    game.state.webCharges = 1;
    game.halted = true;
    updateUi();
    assert(webEl.classList.contains('blocked'), `${h.skin} locked with stock is blocked, never empty`);
    assertEqual(webHint.textContent, `BİRAZDAN · 1 / ${h.cap}`, `${h.skin} blocked keeps the count`);
    assert(webPowerup.tryActivate() === false && game.state.webCharges === 1, `${h.skin} rejected activation keeps charges`);
    game.halted = false;
  }

  for (const skin of ['spider', 'gwen', 'mcu']) {
    game.skin = skin;
    game.state.webCharges = 3;
    updateUi();
    assertEqual(webLbl.textContent, 'AĞ', `${skin} costume label`);
    assert(webEl.classList.contains('costume') && webEl.classList.contains('ready'), `${skin} costume ready`);
    assertEqual(webHint.textContent, '3 / 3 · E', `${skin} costume cap 3`);
    webPowerup.zip = {}; // a running zip: costume is active without a fixed clock
    updateUi();
    assert(webEl.classList.contains('active'), `${skin} zipping is active`);
    assertEqual(webHint.textContent, 'AĞDA', `${skin} zip shows AĞDA, no invented seconds`);
    assertEqual(webEl.getAttribute('aria-label'), 'Yetenek aktif, ağda', `${skin} zip aria-label`);
    webPowerup.zip = null;
  }
});

// ------------------------------------------------------------------ TEST SECTION 2: ABILITY + CORE RINGS READ THE REAL CLOCKS (HEAD top bar also retained)
test('Ability ring (r18, C 113.097) follows the delegated skill clock; zırh ring runs concurrently', () => {
  const webEl = getOrCreateElement('h-web');
  const webHint = getOrCreateElement('h-web-hint');
  const hs = webPowerup.heroSpecials;

  // 1. Hulk special: active with 0 stock left is active, never empty
  game.state.mode = 'running';
  game.state.intro = false;
  game.skin = 'hulk';
  game.state.webCharges = 1;
  assert(webPowerup.tryActivate() === true && game.state.webCharges === 0, 'Hulk activation spends exactly 1');
  updateUi();
  assert(webEl.classList.contains('active') && !webEl.classList.contains('empty'), 'active + 0 charges => active');
  assertEqual(webHint.textContent, `AKTİF · ${Math.ceil(hs.timeRemaining)} sn`, 'Hulk active seconds from the real clock');
  assertEqual(webEl.getAttribute('aria-label'), `Yetenek aktif, ${Math.ceil(hs.timeRemaining)} saniye kaldı`, 'active aria-label');
  assertEqual(arcOf('h-web').style.strokeDashoffset, String(CLOCK_C * 0), 'ring full at activation');
  hs.deactivate(false);
  updateUi();
  assert(webEl.classList.contains('empty'), 'after the Hulk special the empty button returns');

  // 2. Batman glide: time-based 8 s budget, ring mirrors remaining/max
  game.skin = 'batman';
  game.state.webCharges = 1;
  const batman = hs.skills.batman;
  webPowerup.tryActivate();
  updateUi();
  assert(webEl.classList.contains('active') && webEl.classList.contains('batman'), 'Batman glide active');
  const advanceTo = (target) => {
    let guard = 0;
    while (batman.elapsed < target - 1e-9 && guard++ < 4000) {
      const dt = Math.min(0.05, target - batman.elapsed);
      qaPlayer.floorY = 0;
      hs.beforePlayer(dt);
      hs.update(dt);
    }
  };
  advanceTo(4.0);
  updateUi();
  assertEqual(arcOf('h-web').style.strokeDashoffset, String(CLOCK_C * (1 - 0.5)), 'Batman 50% ring at 4 s of 8 s');
  advanceTo(7.0);
  updateUi();
  assertEqual(arcOf('h-web').style.strokeDashoffset, String(CLOCK_C * (1 - 0.125)), 'Batman 12.5% ring at 7 s of 8 s');
  assertEqual(webHint.textContent, `AKTİF · ${Math.ceil(hs.timeRemaining)} sn`, 'Batman seconds ceil from the real clock');

  // 3. Zırh core ring at the same time as the hero ability (no mutually exclusive bar)
  game.state.ironCount = 2;
  game.state.ironTime = 6;
  updateUi();
  const ironEl = getOrCreateElement('h-iron');
  assert(ironEl.hidden === false && ironEl.classList.contains('active'), 'zırh active ring shown');
  assert(webEl.classList.contains('active'), 'hero ability still active alongside');
  game.state.ironTime = 3;
  updateUi();
  assertEqual(arcOf('h-iron').style.strokeDashoffset, String(CLOCK_C * (1 - 0.5)), 'zırh ring half at 3 s of 6 s');
  game.state.ironTime = 0;
  updateUi();
  assert(!ironEl.classList.contains('active'), 'zırh ring off when the suit ends');
  game.state.ironCount = 0;
  hs.deactivate(false);
  updateUi();
});

// ------------------------------------------------------------------ TEST SECTION 3: SHOP PURCHASES FOR HERO CHARGES
test('Shop: buyHeroCharge correctly handles 1 charge limit for heroes, 2 for Raimi, and 3 for Classic Spidey', () => {
  mockStorage.setItem('orumcek_kosusu_save', JSON.stringify({
    totalCoins: 1000,
    upgrades: { magnet: 0, spiderSense: 0, ironSpider: 0, heroSpecial: 0 },
    bankedHeroCharge: 0
  }));

  // Hulk in menu (banked hero charge max 1)
  window.game = game;
  game.skin = 'hulk';
  game.state.mode = 'menu';

  const bought1 = shop.buyHeroCharge();
  assert(bought1 === true, 'Bought 1st hero charge for Hulk');
  assertEqual(shop.getPlayerData().bankedHeroCharge, 1, 'Hulk banked charge = 1');

  // Buying 2nd hero charge while capped at 1: MUST return false
  const bought2 = shop.buyHeroCharge();
  assert(bought2 === false, 'Hulk cannot buy 2nd charge beyond max 1');

  // Raimi in running game (webCharges max 2)
  game.skin = 'raimi';
  game.state.mode = 'running';
  game.state.webCharges = 0;

  const raimiBuy1 = shop.buyHeroCharge();
  assert(raimiBuy1 === true, 'Raimi bought charge 1');
  assertEqual(game.state.webCharges, 1, 'Raimi webCharges = 1');

  const raimiBuy2 = shop.buyHeroCharge();
  assert(raimiBuy2 === true, 'Raimi bought charge 2');
  assertEqual(game.state.webCharges, 2, 'Raimi webCharges = 2');

  const raimiBuy3 = shop.buyHeroCharge();
  assert(raimiBuy3 === false, 'Raimi cannot buy charge 3 beyond max 2');
});

// ------------------------------------------------------------------ OWNER DECISION: EXACT HEAD TOP HUD
// Pinned to the pre-11.2 commit: HEAD moved when 11.2 was committed, so 'HEAD:' no longer holds the owner's reference top HUD.
const headSource = file => execFileSync('git', ['show', 'ff62388:' + file], { encoding: 'utf8' }).replace(/\r\n/g, '\n');
test('HEAD top markup/CSS and live bars return, with full-frame run rendering and the task-5 dock intact', () => {
  const oldHtml = headSource('index.html'), css = readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
  let oldTop = oldHtml.slice(oldHtml.indexOf('      <div class="hud-top">'), oldHtml.indexOf('      <!-- Iron Man Repulsor'));
  for (const id of ['h-web','h-web-lbl','h-web-slots','h-web-hint','h-iron','h-iron-n']) oldTop = oldTop.replaceAll('id="' + id + '"', 'id="' + id + '-top"');
  assert(html.replace(/\r\n/g, '\n').includes(oldTop), 'all HEAD top markup copied exactly, only duplicate dock IDs renamed');
  const oldCss = headSource('ui.css');
  const rules = oldCss.slice(oldCss.indexOf('/* ---------- HUD ---------- */'), oldCss.indexOf('/* ---------- landscape / short screens ---------- */'));
  for (const rule of rules.match(/[^{}]+\{[^{}]*\}/g)) {
    if (/^\s*#ui \.(hud|pill|round-btn|pause-ico|iron|pgauge)/.test(rule)) assert(css.includes(rule.trim()), 'exact HEAD rule: ' + rule.trim().split('{')[0]);
  }
  assert(!/hud-band|h-more|h-powers|h-event-tag/.test(html), 'band, ring row and overflow removed');
  assert(css.includes('#ui .web-gauge .key-hint { font-size: 12px; }'), 'legacy 11px key hint meets the required 12px label floor');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert(!/bandHeight|runViewport|runFramed|view\.height/.test(main), 'no band camera or road framing');
  assert(main.includes('cameraRig.resize(vw, vh)') && main.includes('renderer.setViewport(0, 0, vw, vh)'), 'full window aspect and render');
  assert(!main.includes('setScissor(0, 0'), 'no bottom road scissor');
  const fx = readFileSync(new URL('../src/fx.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const pointScale = headSource('src/fx.js').match(/const scale = pull \*[^;]+;/)[0];
  assert(fx.includes(pointScale), 'HEAD particle sizing statement retained exactly');
  assertEqual(fx.split(pointScale).length - 1, 1, 'HEAD particle sizing statement occurs exactly once');
  assert(!/getViewport|innerHeight|bandHeight|runViewport/.test(fx), 'no viewport or band particle sizing');
  for (const id of ['h-web','h-iron','h-flash','h-repulsor','p-powers']) assert(html.includes('id="' + id + '"'), 'retained ' + id);
  const st = game.state, keys = ['senseTime','magnetTime','bugleTime','springTime','swingTime','decoyTime','wallTime','tracerTime'];
  game.state.mode = 'running'; game.state.intro = false;
  keys.forEach(k => st[k] = 5); st.score = 12345; st.coins = 27; st.multiplier = 12; game.mult.factor = 2;
  updateUi();
  assertEqual(getOrCreateElement('h-score').textContent, (12345).toLocaleString('tr-TR'), 'HEAD score');
  assertEqual(getOrCreateElement('h-coins').textContent, '27', 'live coins');
  assertEqual(getOrCreateElement('h-mult').textContent, 'x12', 'HEAD multiplier');
  assert(getOrCreateElement('h-mult').classList.contains('gold'), 'HEAD Bugle gold');
  for (const key of keys) assert(!getOrCreateElement('h-' + key.slice(0,-4)).hidden, key + ' visible without overflow');
  keys.forEach(k => st[k] = 2.5); updateUi();
  for (const key of keys) assertEqual(getOrCreateElement('h-' + key.slice(0,-4)).querySelector('.fill').style.transform, 'scaleX(0.5)', key + ' live bar');
  st.ironCount = 2; st.ironTime = 6; updateUi(); st.ironTime = 3; updateUi();
  assertEqual(getOrCreateElement('h-iron-n-top').textContent, '2', 'top armour stock');
  assert(!getOrCreateElement('h-ironbar').hidden, 'HEAD armour bar visible');
  assertEqual(getOrCreateElement('h-ironfill').style.transform, 'scaleX(0.5)', 'HEAD armour bar updates');
  keys.forEach(k => st[k] = 0); st.ironCount = st.ironTime = 0; st.multiplier = 1; game.mult.factor = 1; updateUi();
  for (const key of keys) assert(getOrCreateElement('h-' + key.slice(0,-4)).hidden, key + ' expires');
  assert(getOrCreateElement('h-mult').hidden, 'HEAD x1 hidden');
});

// ------------------------------------------------------------------ TEST SECTION 5: FIRST-RUN GIFT STICKER / CLAIMED STRIP (11.2 task 5)
test('HEDİYE ŞARJ! sticker lasts 4000 ms of playable time; claimed hero and costume get their strip', () => {
  const gift = getOrCreateElement('h-gift');
  const strip = getOrCreateElement('h-gift-used');
  let t = performance.now();
  const frames = (ms) => { for (let left = ms; left > 0; left -= 16) { t += Math.min(16, left); uiFrameCallback(t); } };
  window.game = game;
  game.state.mode = 'running';
  game.state.intro = false;
  game.halted = false;

  game.skin = 'miles';
  game.state.webCharges = 0;
  emitEvent('start');                       // shop grants the first-run gift (+1, claimed)
  assertEqual(game.state.heroGift, 'miles', 'miles first start gifted');
  frames(16);
  assert(gift.hidden === false, 'gift sticker shows on the first HUD frame after the intro');
  frames(3800);
  assert(gift.hidden === false, 'sticker still up before 4000 ms');
  game.state.mode = 'paused';
  frames(5000);                              // pause freezes the playable clock
  game.state.mode = 'running';
  frames(16);
  assert(gift.hidden === false, 'pause does not consume the sticker time');
  frames(200);
  assert(gift.hidden === true, 'sticker gone after 4000 ms of play');

  emitEvent('start');                        // restart: claimed, bank empty => empty button + strip
  assertEqual(game.state.heroGift, null, 'restart grants nothing');
  game.state.webCharges = 0;
  frames(16);
  assert(gift.hidden === true, 'no sticker on a claimed start');
  assert(strip.hidden === false, 'claimed strip shows while the button is empty');
  assertEqual(strip.textContent, 'Hediyeni kullandın · Kartuş ya da market.', 'claimed strip copy');
  frames(4100);
  assert(strip.hidden === true, 'strip leaves after 4000 ms');

  game.skin = 'gwen';
  emitEvent('start');
  game.state.webCharges = 0;
  frames(16);
  assertEqual(strip.textContent, 'Kostüm · ortak ağ · hediye verilmez', 'costume never promises a gift');
  assert(strip.hidden === false, 'costume strip shows when empty');

  game.skin = 'cap';
  game.state.webCharges = 0;
  emitEvent('start');
  frames(16);
  assert(gift.hidden === false, 'cap gift sticker');
  assert(webPowerup.tryActivate() === true, 'gift charge activates');
  frames(16);
  assert(gift.hidden === true, 'using the gift removes the sticker');
  webPowerup.heroSpecials.deactivate(false);
  frames(16);
  assert(gift.hidden === true, 'sticker does not return after use');
});

// ------------------------------------------------------------------ GUIDANCE ONCE PER SAVE
// Timers are drained explicitly so the HEAD toast queue leaves no background jobs in this suite.
test('Guidance alone uses the comic shell, once per save across runs; HEAD mission/set/flash toasts return', () => {
  const capEl = getOrCreateElement('h-caption');
  let t = performance.now();
  const frames = ms => { for (let left = ms; left > 0; left -= 16) { t += Math.min(16,left); uiFrameCallback(t); } };
  const has = id => narrator.active?.id === id || narrator.pending.some(p => p.id === id);
  narrator.seen = { otherStage:1, 'control.lane':1, guidance:{} };
  window.game = game; game.skin = 'spider'; game.halted = false;
  game.state.mode = 'running'; game.state.intro = true; game.state.ironCount = 0; game.state.webCharges = 0;
  const realFlash = game.flash, realJet = game.repulsor, timers = uiToastTimers;
  const flash = {available:false,windowLeft:7,count:1}, jet = {available:false,windowLeft:7};
  game.flash = flash; game.repulsor = jet;
  while (timers.length) timers.shift()();
  try {
    emitEvent('start'); frames(16); assert(capEl.hidden, 'no guidance over intro');
    game.state.intro = false; game.state.webCharges = 0; frames(16);
    assert(narrator.active?.id === 'control.lane' && !capEl.hidden, 'old saves see lane guidance even with legacy seen ID');
    assertEqual(capEl.querySelector('.caption-tab').textContent, 'İLK KEZ!', 'comic tab retained');
    assert(narrator.isSeen('control.lane'), 'shown immediately persisted, even if run ends early');
    emitEvent('start'); game.state.webCharges = 0; frames(16);
    assert(!has('control.lane'), 'second run never repeats displayed lane lesson');
    emitEvent('jump', {quiet:true}); assert(!has('control.jump'), 'quiet launch never teaches jump');
    emitEvent('jump'); frames(16); assert(has('control.jump'), 'jump guidance'); frames(3100);
    emitEvent('slide'); frames(16); assert(has('control.slide'), 'slide guidance'); frames(3100);
    game.state.webCharges = 1; frames(16); assert(has('control.web'), 'costume web guidance'); frames(3100);
    game.state.ironCount = 1; frames(16); assert(has('control.double'), 'armour double tap guidance'); frames(3100);
    game.skin = 'hulk'; game.state.webCharges = 0; frames(16); game.state.webCharges = 1; frames(16);
    assert(has('control.ability'), 'first ability tap guidance'); frames(3100);
    flash.available = jet.available = true; frames(16);
    assert(has('power.flash'), 'flash and jet availability guidance'); frames(3100);
    assert(narrator.isSeen('power.flash') && narrator.isSeen('power.jet'), 'combined stock lesson persists both flags');
    const saved = JSON.parse(mockStorage.getItem('spidey.seen'));
    assertEqual(saved.otherStage, 1, 'foreign onboarding data preserved');
    for (const id of ['control.lane','control.jump','control.slide','control.web','control.double','control.ability','power.flash','power.jet']) assertEqual(saved.guidance[id], 1, id + ' stored');
    emitEvent('start'); frames(16); emitEvent('jump'); emitEvent('slide'); frames(16);
    assert(!narrator.active && !narrator.pending.length && capEl.hidden, 'no guidance on a later run');
    game.state.webCharges = 0; frames(16); getOrCreateElement('h-web').dispatch('click');
    assert(getOrCreateElement('h-web').classList.contains('shaking'), 'empty tap still shakes');
    const nonGuidance = [['pickup',{type:'web'}],['pickup',{type:'iron'}],['senseOn'],['magnetOn'],['bugleOn'],['springOn'],['swingOn'],['decoyOn'],['wallOn'],['tracerOn'],['specialOn',{mode:'hulk'}],['districtEnter',{id:'midtown',lap:1}],['eventStart',{kind:'venom',duration:12}],['eventReward',{kind:'venom',coins:45,mult:3}],['eventEnd',{kind:'venom'}],['eventBonusOff'],['rowWarn',{type:'gap'}],['pause'],['resume']];
    for (const [name,detail] of nonGuidance) { emitEvent(name,detail); frames(16); assert(!narrator.active && !narrator.pending.length && capEl.hidden, name + ' never uses caption'); }
    while (timers.length) timers.shift()();
    for (const [name,detail,text,cls] of [['missionDone',{text:'x'},'✔ x','ms-toast'],['missionSet',{multiplier:3},'ÇARPAN x3!','ms-banner'],['flashBoost',{bonus:2},'FLAŞ · x2!','ms-banner']]) {
      emitEvent(name, detail);
      const toast = getOrCreateElement('hud').children.find(c => c.className === cls);
      assert(toast && toast.textContent === text, name + ' exact HEAD toast');
      assert(!narrator.active && capEl.hidden, name + ' bypasses caption');
      while (timers.length) timers.shift()();
    }
    emitEvent('gameover',{score:0,coins:0,distance:0});
    assert(!narrator.active && !narrator.pending.length && capEl.hidden, 'gameover clears shell');
  } finally { while (timers.length) timers.shift()(); game.flash = realFlash; game.repulsor = realJet; }
});

test('Menu keeps all three original missions and TAMAM stamp; OYNA validates name and never forces help', () => {
  const start = game.start, toMenu = game.toMenu;
  const items = missions.items;
  let starts = 0;
  game.start = () => { starts++; emitEvent('start'); };
  game.toMenu = () => { game.state.mode = 'menu'; };
  missions.items = [{ id: 'coins', goal: 50, progress: 12, done: false }, { id: 'jump', goal: 30, progress: 30, done: true }, { id: 'slide', goal: 15, progress: 1, done: false }];
  try {
    getOrCreateElement('b-over-menu').dispatch('click');
    updateUi();
    const rows = getOrCreateElement('m-ms-list').children;
    assertEqual(rows.length, 3, 'all three rows remain visible');
    assert(rows.every(r => r.className.startsWith('ms-row') && r.children[0].className === 'ms-txt'), 'original row markup');
    assertEqual(rows[1].children[1].textContent, 'TAMAM!', 'original done stamp');
    assert(getOrCreateElement('m-ms-title').textContent.startsWith('GÖREVLER · SET '), 'original heading');
    for (const seen of [null, '1']) {
      if (seen) mockStorage.setItem('spidey.helpSeen', seen); else mockStorage.removeItem('spidey.helpSeen');
      getOrCreateElement('m-name').value = '   ';
      getOrCreateElement('b-play').dispatch('click');
      assertEqual(starts, 0, 'empty name cannot start');
      assert(document.activeElement === getOrCreateElement('m-name'), 'name receives focus');
    }
    for (const seen of [null, '1']) {
      if (seen) mockStorage.setItem('spidey.helpSeen', seen); else mockStorage.removeItem('spidey.helpSeen');
      const before = starts;
      getOrCreateElement('m-name').value = 'Aslan';
      getOrCreateElement('b-play').dispatch('click');
      assertEqual(starts, before + 1, 'valid name starts exactly once regardless of helpSeen');
    }
  } finally { game.start = start; game.toMenu = toMenu; missions.items = items; }
});

// Opening is asynchronous because the production market imports the existing shop lazily.
const claimsBeforeMarket = mockStorage.getItem('spidey.gifts');
const bankBeforeMarket = shop.getPlayerData().bankedHeroCharge;
await getOrCreateElement('b-market').dispatch('click');
updateUi();
test('Market tabs keep rows, exact levels, focus, scroll and one purchase listener; reopening resets SARF', () => {
  const sarf = getOrCreateElement('mk-panel-sarf'), upgrade = getOrCreateElement('mk-panel-upgrade');
  const sarfRows = getOrCreateElement('mk-rows-sarf').children;
  const upgradeRows = getOrCreateElement('mk-rows-upgrade').children;
  const price = row => row.children[2].children[0];
  const level = row => row.children[1].children[1];
  const pips = row => level(row).children[0].children;
  assert(!sarf.hidden && upgrade.hidden, 'initial SARF only');
  assertEqual(mockStorage.getItem('spidey.gifts'), claimsBeforeMarket, 'opening market does not grant gifts');
  assertEqual(shop.getPlayerData().bankedHeroCharge, bankBeforeMarket, 'opening market does not transfer stock');
  assertEqual(sarfRows.length, 4, 'all four consumables');
  assertEqual(upgradeRows.length, 10, 'all ten upgrades');
  const before = shop.getPlayerData().totalCoins;
  assert(price(sarfRows[0]).disabled, 'insufficient funds disabled');
  price(sarfRows[0]).dispatch('click');
  assertEqual(shop.getPlayerData().totalCoins, before, 'false purchase leaves wallet untouched');
  assertEqual(getOrCreateElement('mk-status').textContent, 'Şimdi alınamadı. Tekrar dene.', 'failure is announced');
  emitEvent('gameover', { runId: 'session:market-fixture:1', score: 0, distance: 0, coins: 100000000 });
  getOrCreateElement('mk-tab-upgrade').dispatch('keydown', { key: 'ArrowRight' });
  assert(!sarf.hidden && upgrade.hidden, 'arrow on upgrade goes to SARF');
  getOrCreateElement('mk-tab-sarf').dispatch('keydown', { key: 'ArrowLeft' });
  assert(sarf.hidden && !upgrade.hidden, 'arrow switches to upgrade');
  assert(document.activeElement === getOrCreateElement('mk-tab-upgrade'), 'arrow focus follows tab');
  const row = upgradeRows[3], buy = price(row);
  assertEqual(level(row).textContent, 'Sv. 0/20', 'exact initial level');
  assertEqual(pips(row).filter(p => p.classList.contains('on')).length, 0, 'level0 pips');
  upgrade.scrollTop = 137;
  buy.focus();
  const firstCost = shop.getUpgradeCost('heroSpecial'), wallet = shop.getPlayerData().totalCoins;
  buy.dispatch('click');
  assertEqual(shop.getPlayerData().totalCoins, wallet - firstCost, 'one purchase, one spend');
  assertEqual(level(row).textContent, 'Sv. 1/20', 'exact level1 retained');
  assertEqual(pips(row).filter(p => p.classList.contains('on')).length, 0, 'level1 is below first fifth');
  assertEqual(row.children[1].children[2].textContent, '+0,5 → +1 sn', 'Turkish bonus decimals');
  assert(document.activeElement === buy && upgrade.scrollTop === 137 && sarf.hidden, 'purchase preserves focus, scroll and tab');
  for (let i = 1; i < 20; i++) buy.dispatch('click');
  assertEqual(level(row).textContent, 'Sv. 20/20', 'exact level20');
  assertEqual(pips(row).filter(p => p.classList.contains('on')).length, 5, 'level20 fills five pips');
  assertEqual(buy.textContent, 'EN ÜST', 'maximum state');
  assertEqual(buy.listeners.click.length, 1, 'one callback after twenty repaints');
  const cappedWallet = shop.getPlayerData().totalCoins;
  buy.dispatch('click');
  assertEqual(shop.getPlayerData().totalCoins, cappedWallet, 'full upgrade cannot spend');
  assertEqual(getOrCreateElement('mk-coins').textContent, Math.floor(cappedWallet).toLocaleString('tr-TR'), 'wallet repainted');
  getOrCreateElement('b-market-close').dispatch('click'); updateUi();
});
await getOrCreateElement('b-market').dispatch('click');
updateUi();
test('Market reopen resets both scrolls and preserves gift-bank leftovers and return paths', () => {
  const sarf = getOrCreateElement('mk-panel-sarf'), upgrade = getOrCreateElement('mk-panel-upgrade');
  assert(!sarf.hidden && upgrade.hidden && sarf.scrollTop === 0 && upgrade.scrollTop === 0, 'reopen resets SARF and scroll');
  // A three-charge costume bank survives selecting a capacity-one hero; UI must show the whole stock.
  game.skin = 'spider'; game.state.mode = 'menu';
  while (shop.getPlayerData().bankedHeroCharge < 3) assert(shop.buyHeroCharge(), 'bank costume charge');
  game.skin = 'hulk';
  const buy = getOrCreateElement('mk-rows-sarf').children[1].children[2].children[0];
  const wallet = shop.getPlayerData().totalCoins;
  buy.dispatch('click');
  assertEqual(shop.getPlayerData().totalCoins, wallet, 'full bank never spends');
  assertEqual(getOrCreateElement('mk-rows-sarf').children[1].children[1].children[1].textContent, 'Stok: 3 · Bu koşuya en çok 1', 'bank leftovers and capacity remain truthful');
  assertEqual(buy.textContent, 'DOLU', 'full consumable state');
  getOrCreateElement('b-market-close').dispatch('click'); updateUi();
});
for (const mode of ['paused', 'over']) {
  game.state.mode = 'running'; emitEvent('start');
  game.state.mode = mode;
  await getOrCreateElement('b-over-market').dispatch('click'); updateUi();
  getOrCreateElement('b-market-close').dispatch('click');
  // Force over card delay to have elapsed, using the existing frame callback.
  uiFrameCallback(performance.now() + 1000);
  test('Market returns to ' + mode, () => assert(!getOrCreateElement(mode === 'paused' ? 'scr-pause' : 'scr-over').hidden, 'original return screen'));
}

// Owner 2026-11-14 (mobile menu + market): geometry from the shipped CSS, no layout engine here.
test('360x740: market title and coin wallet badge sit fully inside the viewport; OYNA is at least 72px', () => {
  const css = readFileSync(new URL('../ui.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const rule = sel => (css.match(new RegExp('^' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}', 'm')) || [])[1] || '';
  const px = (sel, prop) => Number((rule(sel).match(new RegExp('(?:^|[;\\s])' + prop + ':\\s*(?:[^;]*?\\s)?(\\d+)px')) || [])[1]);
  const play = px('#ui #scr-menu .menu-card .btn.big', 'height');
  assert(play >= 72 && px('#ui #scr-menu .menu-card .btn.big', 'min-height') >= 72, 'OYNA >= 72px');
  assert(/grid-template-rows: 60px minmax\(18px, max-content\) 76px max-content/.test(rule('#ui #scr-menu .menu-card')), 'card track holds the 76px OYNA');
  // Bangers glyphs measure ~0.41em in the browser; 0.5em keeps this conservative.
  const head = 360 - 2 * 12 - 2 * 4, gap = px('#ui .market-title', 'gap');
  const titleFont = Number(rule('#ui .market-title h2').match(/font: (\d+)px/)[1]), coinFont = Number(rule('#ui .wallet-line b').match(/font: (\d+)px/)[1]);
  const title = 'MARKET'.length * titleFont * .5 + 6;
  const badge = 8 + 14 + 2 * 3 + px('#ui .wallet-line .coin-ico', 'width') + px('#ui .wallet-line', 'gap') + '999.999'.length * coinFont * .5;
  assert(titleFont >= 32 && coinFont >= 22 && px('#ui .wallet-line .coin-ico', 'width') >= 24, 'title >= 32, amount >= 22, coin >= 24');
  assert(title + gap + badge <= head, 'title + badge fit the 360 header width: ' + (title + gap + badge) + ' <= ' + head);
  assertEqual(Number(rule('#ui .market-layout').match(/grid-template-rows: (\d+)px/)[1]) >= px('#ui .wallet-line', 'height') + 4, true, 'header row holds the badge and its shadow');
  assert(/background: var\(--yellow\)/.test(rule('#ui .wallet-line')) && /color: var\(--yellow\)/.test(rule('#ui .market-title h2')), 'yellow badge, bright title');
  assert(/<header class="market-title"><h2[^>]*>MARKET<\/h2><div class="wallet-line"[^>]*>.*id="mk-coins"/.test(html), 'wallet badge lives in the title header');
});

test('Action dock clears every HEAD gauge in four safe-area viewports (all eight timers visible)', () => {
  const source = readFileSync(new URL('../ui.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  for (const [width, height] of [[844, 390], [740, 360], [390, 844], [360, 740]]) {
    const landscape = width > height, safe = landscape ? { l: 47, r: 47, t: 0, b: 0 } : { l: 0, r: 0, t: 47, b: 34 };
    // Read the shipped rules, including active media blocks; no browser/layout dependency.
    let css = '', cursor = 0;
    for (const match of source.matchAll(/@(?:media|keyframes)[^{]*\{/g)) {
      if (match.index < cursor) continue;
      css += source.slice(cursor, match.index);
      let end = match.index + match[0].length, depth = 1;
      const start = end;
      while (depth && end < source.length) { if (source[end] === '{') depth++; if (source[end] === '}') depth--; end++; }
      const query = match[0];
      const enabled = query.startsWith('@media') && !/prefers-reduced-motion/.test(query)
        && [...query.matchAll(/(min|max)-(width|height):\s*(\d+)px/g)].every(([, limit, axis, n]) => limit === 'min' ? ({ width, height })[axis] >= +n : ({ width, height })[axis] <= +n)
        && (!/orientation:\s*landscape/.test(query) || landscape);
      if (enabled) css += source.slice(start, end - 1);
      cursor = end;
    }
    css += source.slice(cursor);
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const style = (...selectors) => {
      const props = {};
      for (const [, names, body] of rules) if (names.split(',').some(n => selectors.includes(n.trim()))) {
        for (const declaration of body.split(';')) {
          const colon = declaration.indexOf(':');
          if (colon > 0) props[declaration.slice(0, colon).trim()] = declaration.slice(colon + 1).trim();
        }
      }
      return props;
    };
    const px = value => { assert(/^[-.\d]+px$/.test(value), 'expected CSS px dimension: ' + value); return parseFloat(value); };
    const nums = value => value.match(/[.\d]+px/g).map(px);
    const pad = value => { const n = nums(value); return [n[0], n[1] ?? n[0], n[2] ?? n[0], n[3] ?? n[1] ?? n[0]]; };
    const boxHeight = (s, content) => { const p = pad(s.padding); return content + p[0] + p[2] + 2 * px(s.border.split(' ')[0]); };
    const rect = (name, left, top, w, h, degrees = 0) => {
      const a = degrees * Math.PI / 180, rw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), rh = Math.abs(h * Math.cos(a)) + Math.abs(w * Math.sin(a));
      return { name, left: left + (w - rw) / 2, right: left + (w + rw) / 2, top: top + (h - rh) / 2, bottom: top + (h + rh) / 2 };
    };
    const hud = style('#ui .hud'), dock = style('#ui .action-dock'), button = style('#ui .btn', '#ui .dock-btn');
    assert(hud['flex-direction'] === 'column' && dock.position === 'absolute', 'HEAD column and anchored dock contract');
    assert(/safe-area-inset-top/.test(hud.padding) && /safe-area-inset-left/.test(hud.padding) && /safe-area-inset-right/.test(hud.padding), 'HEAD honours safe-area padding');
    assert(/var\(--sl\)/.test(dock.left) && /var\(--sr\)/.test(dock.right) && /var\(--sb\)/.test(dock.bottom), 'dock honours safe areas');
    const left = Math.max(nums(dock.left)[0], safe.l), right = Math.max(nums(dock.right)[0], safe.r), inner = width - left - right;
    const columns = nums(dock['grid-template-columns']), gap = px(dock.gap), h = Math.max(px(button.height), px(button['min-height']));
    assertEqual(columns.length, 4, 'four dock columns');
    assert(columns.reduce((a, b) => a + b, 0) + gap * 3 <= inner, 'all buttons fit safe width');
    const spacing = (inner - columns.reduce((a, b) => a + b, 0)) / 3;
    assertEqual(dock['justify-content'], 'space-between', 'dock distributes its columns');
    for (const [i, sel] of ['#ui .dock-flash', '#ui .dock-jet', '#ui .dock-iron', '#ui .ability'].entries()) assertEqual(Number(style(sel)['grid-column']), i + 1, 'action keeps its own column');
    const tilt = Number(button.transform.match(/rotate\(([-.\d]+)deg\)/)[1]);
    let x = left;
    const actions = columns.map((w, i) => { const b = rect(['flash', 'jet', 'armour', 'ability'][i], x, height - safe.b - nums(dock.bottom)[0] - px(dock.height), w, h, tilt); x += w + spacing; return b; });
    const top = Math.max(nums(hud.padding)[0], safe.t), hudGap = px(hud.gap), topInner = width - 2 * Math.max(12, safe.l);
    const score = style('#ui .pill', '#ui .pill.score'), coin = style('#ui .pill', '#ui .pill.coin');
    const scoreH = boxHeight(score, px(style('#ui .pill.score .lbl')['font-size']) + px(style('#ui .pill b')['font-size'])) + 2;
    const coinH = boxHeight(coin, px(style('#ui .pill.coin b')['font-size'])) + px(coin['margin-top']);
    const multH = boxHeight(style('#ui .pill', '#ui .pill.mult'), px(style('#ui .pill.mult')['font-size'])) + 2;
    const topH = Math.max(scoreH, coinH, multH, px(style('#ui .round-btn').height));
    // Full-row envelopes conservatively include large score/coin/multiplier text and their tilt.
    const upper = ['score', 'coins', 'multiplier'].map(name => rect(name, Math.max(12, safe.l), top, topInner, topH + 6));
    const powH = Math.max(44, boxHeight(style('#ui .web-gauge'), px(style('#ui .slot').height)), boxHeight(style('#ui .iron-badge'), px(style('#ui .iron-ico').height)));
    const ironH = px(style('#ui .ironbar .lbl')['font-size']) + px(style('#ui .ironbar').gap) + px(style('#ui .ironbar .track').height);
    const gauge = style('#ui .pgauge'), canvas = style('#ui .pgauge canvas'), track = style('#ui .pgauge .track'), p = pad(gauge.padding);
    const gw = px(canvas.width) + px(track.width) + px(gauge.gap) + p[1] + p[3] + 2 * px(gauge.border.split(' ')[0]);
    const gh = boxHeight(gauge, Math.max(px(canvas.height), px(track.height))), gaps = nums(style('#ui .hud-timers').gap);
    const perRow = Math.floor((topInner + gaps[1]) / (gw + gaps[1]));
    assert(perRow > 0, 'timer fits available width');
    const timerTop = top + topH + hudGap + powH + hudGap + ironH + hudGap;
    for (let i = 0; i < 8; i++) upper.push(rect('power timer ' + i, Math.max(12, safe.l) + (i % perRow) * (gw + gaps[1]), timerTop + Math.floor(i / perRow) * (gh + gaps[0]), gw, gh, i % 2 ? 1 : -1));
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      assert(a.left >= 0 && a.right <= width && a.top >= 0 && a.bottom <= height, `${width}x${height}: ${a.name} stays in viewport after tilt`);
      for (const b of [...actions.slice(i + 1), ...upper]) assert(!overlaps(a, b), `${width}x${height}: ${a.name} overlaps ${b.name}`);
    }
  }
});

test('MenuView fits eleven conservative bounds, ignores hidden effects, restores transforms and keeps one skin through twenty cycles', () => {
  const dimensions = { spider: [2.4, 2.2, 1.8], kitty: [3, 2.8, 2], gwen: [2.6, 2.4, 1.8], miles: [2.4, 2.2, 1.8], raimi: [2.4, 2.2, 1.8], mcu: [2.4, 2.2, 1.8], ironman: [2.6, 2.6, 2], panther: [2.6, 2.4, 2], batman: [3, 3.6, 2.4], cap: [2.6, 2.6, 2.4], hulk: [3.2, 3.4, 2.6] };
  const root = new THREE.Group(), skins = {}, material = new THREE.MeshBasicMaterial();
  for (const [key, [h, w, d]] of Object.entries(dimensions)) {
    const r = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); body.position.y = h / 2; r.add(body);
    const hidden = new THREE.Group(); hidden.visible = false;
    hidden.add(new THREE.Mesh(new THREE.BoxGeometry(1000, 1000, 1000), material)); r.add(hidden);
    r.visible = key === 'spider'; root.add(r);
    skins[key] = { root: r, setState(s) { this.state = s; }, update() {} };
  }
  skins.cap.root.position.set(.1, 0, .1); skins.cap.root.scale.set(.9, 1.1, .9);
  root.position.set(1, 2, 3); root.rotation.set(.1, .2, .3); root.scale.set(1.2, .8, 1.1);
  const player = { root, model: skins.spider, x: 0, y: 0, floorY: 0 };
  const camera = new THREE.PerspectiveCamera(61, .5, .1, 200); camera.position.set(0, 3, 6); camera.lookAt(0, 1, 0);
  const view = new MenuView(camera, player, skins), rig = new CameraRig(camera);
  const chaser = new THREE.Group(), alreadyHidden = new THREE.Group(); alreadyHidden.visible = false;
  const snapshot = { position: root.position.clone(), quaternion: root.quaternion.clone(), scale: root.scale.clone() };
  const modelQs = Object.values(skins).map(s => s.root.quaternion.clone());
  const modelPs = Object.values(skins).map(s => s.root.position.clone());
  const modelSs = Object.values(skins).map(s => s.root.scale.clone());
  for (const aspect of [140 / 260, 336 / 132, 466 / 197, 344 / 336]) for (const [h, w, d] of Object.values(dimensions)) {
    const distance = heroViewDistance(h, w, d, aspect), tan = Math.tan(35 * Math.PI / 360);
    assert(distance * tan >= h / 2 * 1.18 - 1e-10, 'tallest extent fits');
    assert(distance * tan * aspect >= Math.hypot(w, d) / 2 * 1.18 - 1e-10, 'widest yaw envelope fits');
  }
  assert(view.skins.every(e => e.box.max.y < 4), 'hidden effect subtree excluded');
  const rect = { left: 12, top: 84, width: 336, height: 132 };
  view.set('menu', rect, [chaser, alreadyHidden]);
  assert(camera.fov === 35 && !chaser.visible && !alreadyHidden.visible, 'stage camera and hidden helpers');
  view.update(.18, true);
  assert(skins.spider.root.quaternion.angleTo(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI - .18)) < 1e-7, 'front-facing bias');
  assertEqual(view.spin, 0, 'reduced motion stops spin');
  view.update(1); assertEqual(view.spin, .08, 'menu spin .08');
  view.restore();
  assert(root.position.equals(snapshot.position) && root.quaternion.equals(snapshot.quaternion) && root.scale.equals(snapshot.scale), 'root transform restored exactly');
  assert(camera.fov === 61 && camera.aspect === .5 && chaser.visible && !alreadyHidden.visible, 'FOV, aspect and visibility restored');
  assert(Object.values(skins).every((s, i) => s.root.quaternion.equals(modelQs[i])), 'model quaternions restored');
  assert(Object.values(skins).every((s, i) => s.root.position.equals(modelPs[i]) && s.root.scale.equals(modelSs[i]) && s.root.visible === (s === skins.spider)), 'model position, scale and visibility restored');
  let objects = 0; root.traverse(() => objects++);
  for (let cycle = 0; cycle < 20; cycle++) {
    view.set('skin', rect, [chaser]);
    view.update(1); assertEqual(view.spin, .22, 'selection spin .22');
    for (const model of Object.values(skins)) {
      player.model = model; view.select(model); view.fit(); view.update(.18);
      assertEqual(Object.values(skins).filter(s => s.root.visible).length, 1, 'rapid select exactly one skin');
      assert(Object.values(skins).filter(s => s !== model).every((s, i) => Math.abs(s.root.rotation.y) < 1e-12), 'hidden skins do not spin');
    }
    view.restore();
    rig.resize(360, 740); rig.snap(player);
    assertEqual(camera.aspect, 360 / 740, 'chase restores full frame');
    assert(!rig._shotOn && rig.shotBlend === 0, 'no camera shot leak');
    let count = 0; root.traverse(() => count++); assertEqual(count, objects, 'twenty cycles keep object count');
  }
});

test('Menu screen hooks measure the real hero window and restore before start without granting gifts', () => {
  const previous = { ready: game.ready, setMenuView: game.setMenuView, start: game.start, toMenu: game.toMenu };
  const calls = [], gifts = mockStorage.getItem('spidey.gifts'), bank = shop.getPlayerData().bankedHeroCharge;
  game.ready = true;
  window.innerWidth = 360; window.innerHeight = 740;
  getOrCreateElement('m-hero').rect = { left: 12, top: 84, width: 336, height: 132, bottom: 216 };
  game.setMenuView = (mode, rect) => { calls.push({ mode, rect }); return !!mode; };
  game.toMenu = () => { game.state.mode = 'menu'; };
  try {
    getOrCreateElement('b-over-menu').dispatch('click'); updateUi(); syncMenuView();
    assert(calls.at(-1).mode === 'menu' && calls.at(-1).rect.height === 132, 'uses actual menu band');
    getOrCreateElement('skin-hero-window').rect = { left: 36, top: 56, width: 288, height: 0, bottom: 56 };
    getOrCreateElement('b-skin').dispatch('click'); updateUi();
    assertEqual(calls.at(-1).mode, null, 'no reserved area safely skips selection preview');
    getOrCreateElement('skin-hero-window').rect.height = 200;
    syncMenuView(); assertEqual(calls.at(-1).mode, 'skin', 'available top area enables selection preview');
    getOrCreateElement('b-skin-close').dispatch('click'); updateUi();
    getOrCreateElement('b-help').dispatch('click'); updateUi();
    assertEqual(calls.at(-1).mode, null, 'help releases menu camera');
    getOrCreateElement('b-help-close').dispatch('click'); updateUi();
    assertEqual(mockStorage.getItem('spidey.gifts'), gifts, 'menu/help/selection never claim a gift');
    assertEqual(shop.getPlayerData().bankedHeroCharge, bank, 'preview never transfers bank stock');
    game.start = () => { assertEqual(calls.at(-1).mode, null, 'restored before game.start/intro'); };
    getOrCreateElement('m-name').value = 'Aslan'; getOrCreateElement('b-play').dispatch('click');
    game.state.mode = 'running'; game.state.intro = false; assert(!readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').includes('runFramed'), 'run uses full frame');
    game.state.intro = true; assert(!readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').includes('bandHeight'), 'intro uses full frame');
  } finally { Object.assign(game, previous); }
});

test('Eleven tokens persist immediately, keep focus and show exact ribbons and truthful gift strips', () => {
  const previous = { setSkin: game.setSkin, skin: game.skin, toMenu: game.toMenu };
  game.toMenu = () => { game.state.mode = 'menu'; };
  game.setSkin = skin => { game.skin = skin; };
  getOrCreateElement('b-over-menu').dispatch('click'); updateUi();
  getOrCreateElement('b-skin').dispatch('click'); updateUi();
  const claims = mockStorage.getItem('spidey.gifts');
  mockStorage.setItem('spidey.gifts', JSON.stringify({ hulk: 1 }));
  try {
    assertEqual(skinTokens.length, 11, 'eleven unique choices');
    for (const token of skinTokens) {
      token.focus(); token.dispatch('click');
      assertEqual(mockStorage.getItem('spidey.skin'), token.dataset.skin, 'saved before return');
      assertEqual(document.activeElement, token, 'token focus stays');
      assertEqual(skinTokens.filter(t => t.getAttribute('aria-pressed') === 'true').length, 1, 'single check');
      assertEqual(getOrCreateElement('stage-name').textContent, token.dataset.name, 'full name');
      assertEqual(getOrCreateElement('stage-ability').textContent, token.dataset.ability, 'exact ribbon');
      assertEqual(getOrCreateElement('stage-description').textContent, token.dataset.description, 'exact line');
      assertEqual(getOrCreateElement('stage-gift').textContent, token.dataset.costume === 'true' ? 'Kostüm · ortak ağ' : token.dataset.skin === 'hulk' ? 'Kartuşla doldur · dokun, kullan' : 'İlk koşuna 1 hediye şarj!', 'truthful gift');
      assert(token.classList.contains('popping'), 'selection pop');
      assert(token.querySelector('.token-icon').innerHTML.length > 0, 'existing icon');
    }
    getOrCreateElement('b-skin-close').dispatch('click'); updateUi();
    assertEqual(game.skin, 'hulk', 'TAMAM keeps immediate selection');
    assertEqual(mockStorage.getItem('spidey.gifts'), JSON.stringify({ hulk: 1 }), 'no gift granted');
  } finally {
    if (claims === null) mockStorage.removeItem('spidey.gifts'); else mockStorage.setItem('spidey.gifts', claims);
    Object.assign(game, previous);
  }
});

test('Pocket comic clamps pages, cancels gestures, shares dot/arrow navigation and only final ANLADIM records completion', () => {
  const previous = { start: game.start, toMenu: game.toMenu };
  const setItem = mockStorage.setItem;
  let starts = 0, writes = 0;
  game.start = () => { starts++; };
  game.toMenu = () => { game.state.mode = 'menu'; };
  mockStorage.removeItem('spidey.helpSeen');
  mockStorage.setItem = function(k, v) { if (k === 'spidey.helpSeen') writes++; setItem.call(this, k, v); };
  const pages = [0, 1, 2, 3].map(i => getOrCreateElement('help-page-' + i));
  const count = () => getOrCreateElement('page-count').textContent;
  const click = id => { getOrCreateElement(id).dispatch('click'); updateUi(); };
  const swipe = (dx, dy, interrupt) => {
    const page = pages.find(p => !p.hidden);
    page.dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 100, isPrimary: true });
    if (interrupt === 'cancel') page.dispatch('pointercancel', { pointerId: 1 });
    if (interrupt === 'second') page.dispatch('pointerdown', { pointerId: 2, clientX: 100, clientY: 100, isPrimary: false });
    page.dispatch('pointerup', { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
    page.dispatch('pointerup', { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
  };
  try {
    click('b-over-menu'); click('b-help');
    assertEqual(count(), '1 / 4', 'opens first page');
    click('b-help-prev'); assertEqual(count(), '1 / 4', 'lower clamp');
    swipe(-39, 0); assertEqual(count(), '1 / 4', '39px ignored');
    swipe(-41, 40); assertEqual(count(), '1 / 4', 'mostly vertical ignored');
    swipe(-80, 0, 'cancel'); assertEqual(count(), '1 / 4', 'cancel clears');
    swipe(-80, 0, 'second'); assertEqual(count(), '1 / 4', 'second finger clears');
    swipe(-41, 0); assertEqual(count(), '2 / 4', '41px one step despite duplicate up');
    assertEqual(document.activeElement, pages[1].querySelector('h2'), 'navigation heading focus');
    helpDots[3].dispatch('click'); assertEqual(count(), '4 / 4', 'dot to last');
    getOrCreateElement('scr-help').dispatch('keydown', { key: 'ArrowRight' });
    assertEqual(count(), '4 / 4', 'upper clamp, arrow does not complete');
    getOrCreateElement('scr-help').dispatch('keydown', { key: 'ArrowLeft' });
    assertEqual(count(), '3 / 4', 'arrow back');
    helpDots[1].dispatch('click'); click('b-help-ok'); assertEqual(count(), '3 / 4', 'dot and next agree');
    assertEqual(pages.filter(p => !p.hidden && !p.inert).length, 1, 'only selected exposed');
    assertEqual(helpDots.filter(d => d.getAttribute('aria-current') === 'page').length, 1, 'one current dot');
    click('b-help-close'); assertEqual(writes, 0, 'top close never marks seen');
    assert(!getOrCreateElement('scr-menu').hidden, 'returns menu');
    click('b-help'); assertEqual(count(), '1 / 4', 'reopen resets');
    helpDots[3].dispatch('click');
    assertEqual(getOrCreateElement('b-help-ok').textContent, 'ANLADIM!', 'last action exact copy');
    click('b-help-ok'); click('b-help-ok');
    assertEqual(writes, 1, 'one final write, double click safe');
    assertEqual(mockStorage.getItem('spidey.helpSeen'), '1', 'legacy key');
    click('b-help'); helpDots[3].dispatch('click'); click('b-help-ok'); assertEqual(writes, 1, 'repeated reading does not rewrite');
    click('b-skin'); click('b-help'); click('b-help-close');
    assert(!getOrCreateElement('scr-skin').hidden, 'original screen preserved');
    click('b-skin-close'); assertEqual(starts, 0, 'comic never starts a run');
  } finally { mockStorage.setItem = setItem; Object.assign(game, previous); }
});

test('Real district emitter and future event hooks stay installed without HUD output or state mutation', () => {
  game.state.mode = 'running'; game.state.intro = false; game.halted = false;
  narrator.reset(); narrator.seen = {guidance:{}};
  const announcer = createAnnouncer(emitEvent), score = game.state.score, coins = game.state.coins;
  for (const [,at] of CONFIG.city.districts) announcer.update(at);
  for (const kind of ['venom','goblin','unknown']) {
    emitEvent('eventStart',{kind,duration:12}); emitEvent('rowWarn',{type:'girder',open:2});
    emitEvent('eventReward',{kind,coins:45,mult:3,clean:true}); emitEvent('eventEnd',{kind,aborted:true}); emitEvent('eventBonusOff');
  }
  assert(!narrator.active && !narrator.pending.length, 'districts, hazards and event captions stay silent');
  assertEqual(game.state.score, score, 'UI never rewrites score'); assertEqual(game.state.coins, coins, 'UI pays zero');
  assert(!/id="h-event(?:-warning|-tag)?"/.test(html), 'no permanent event space');
  emitEvent('menu');
});

test('11.4/3: first finished run pays its cover once, independently of run coins', () => {
  const previous = { ...game }, state = { ...game.state };
  const before = shop.getPlayerData().totalCoins;
  assert(!album.getAlbum().unlocked.includes(1), 'first-run fixture has no finished run');
  try {
    game.systems = []; game.world = { reset() {}, update() {} };
    game.player = { reset() {}, update() {} }; game.cameraRig = null; game.intro = null;
    game.state.mode = 'menu'; game.start(); game.state.coins = 2; game.gameOver('train');
    assertEqual(shop.getPlayerData().totalCoins, before + 102, 'run2 plus cover100');
    assert(album.getAlbum().unlocked.includes(1), 'first issue is unlocked');
    album.commitAlbum(game.result); game.gameOver();
    assertEqual(shop.getPlayerData().totalCoins, before + 102, 'duplicate finalization adds zero');
  } finally { Object.assign(game, previous); Object.assign(game.state, state); }
});

test('11.4/2: sealed result records once before legacy screen, keeps archive and never records abandonment', () => {
  const previous = { ...game }, state = { ...game.state };
  const onRecord = e => recordEvents.push(e.detail), recordEvents = [];
  const { totalCoins: before } = shop.getPlayerData();
  // 11.4 D: the archive lives in spidey.records.v1; the old spidey.scores key is read-only and must stay byte-identical.
  const old = getRecords().entries.length, oldLegacyRaw = mockStorage.getItem('spidey.scores');
  const bus = eventsForTask2;
  bus.addEventListener('newRecord', onRecord);
  try {
    game.systems = []; game.world = { reset() {}, update() {} };
    game.player = { reset() {}, update() {} }; game.cameraRig = null; game.intro = null;
    game.state.mode = 'menu'; game.skin = 'spider';
    getOrCreateElement('m-name').value = 'Aslan';
    for (let i = 0; i < 6; i++) {
      game.start(); game.state.score = 500000 + i; game.state.coins = 2; game.state.distance = 100 + i;
      game.sealDeathCause('train'); game.finalize();
      const entries = getRecords().entries;
      assertEqual(entries.length, old + i + 1, 'one record at finalize, archive never cut to top5');
      assert(!game.state.lastPageReady, 'record saved before presentation');
      game.readyLastPage(); game.gameOver();
      emitEvent('gameover', { runId: game.state.runId, coins: 2 });
      assertEqual(getRecords().entries.length, entries.length, 'ready/duplicate gameover never records twice');
      assertEqual(mockStorage.getItem('spidey.scores'), oldLegacyRaw, 'old score key never written');
      assertEqual(getOrCreateElement('o-score').textContent, (500000 + i).toLocaleString('tr-TR'), 'old result screen still paints sealed score');
      assertEqual(getOrCreateElement('o-dist').textContent, String(100 + i), 'old result distance remains functional');
      assertEqual(getOrCreateElement('o-list').children.length, 5, 'only top5 displayed');
    }
    assertEqual(recordEvents.length, 6, 'one newRecord per new best, no duplicate fanfare');
    assertEqual(shop.getPlayerData().totalCoins, before + 12, 'six unique wallet credits only');
    game.state.mode = 'menu'; game.start(); game.state.coins = 3;
    game.toMenu();
    assertEqual(getRecords().entries.length, old + 6, 'menu abandonment creates zero finished records');
    assertEqual(shop.getPlayerData().totalCoins, before + 15, 'menu abandonment still banks coins');
  } finally {
    bus.removeEventListener('newRecord', onRecord);
    Object.assign(game, previous); Object.assign(game.state, state);
  }
});

test('11.4/5: real archive UI retains old bytes, records zero finishes, shows peak and offers every row for copying', () => {
  const previous = { ...game }, state = { ...game.state };
  const oldRaw = mockStorage.getItem('spidey.scores'), count = getRecords().entries.length;
  const recordEvents=[], distanceEvents=[];
  const onRecord=e=>recordEvents.push(e.detail), onDistance=e=>distanceEvents.push(e.detail);
  eventsForTask2.addEventListener('newRecord',onRecord);eventsForTask2.addEventListener('newDistanceRecord',onDistance);
  try {
    game.systems=[];game.world={reset(){},update(){}};game.player={reset(){},update(){}};game.intro=null;game.cameraRig=null;
    game.state.mode='menu';game.album={peak:10,commit(){}};
    const best=getRecords().bestScore, distance=getRecords().bestDistanceM;
    game.start();game.state.score=best+100;game.state.distance=distance+10;game.gameOver('train');
    game.readyLastPage();emitEvent('gameover', {coins:0});
    assertEqual(recordEvents.length,1,'one score fanfare for finalize/ready/duplicate gameover');
    assertEqual(distanceEvents.length,1,'independent distance event exactly once');
    assertEqual(mockStorage.getItem('spidey.scores'),oldRaw,'legacy raw stays read-only after real finish');
    assertEqual(getRecords().entries.length,count+1,'one entry per real finish');
    assertEqual(getOrCreateElement('o-list').children.length,5,'only top5 view');
    assertEqual(getOrCreateElement('o-list').children[0].children[1].children[0].textContent,'TEPE ×10','peak badge exact');
    assertEqual(getOrCreateElement('record-archive-list').children.length,count+1,'all history accessible');
    assert(getOrCreateElement('record-export').value.includes('TEPE ×10'),'full archive text available even without clipboard');
    getOrCreateElement('b-record-select').dispatch('click');
    assert(getOrCreateElement('record-export').selected,'native selection fallback');
    assertEqual(document.activeElement,getOrCreateElement('record-export'),'selection receives focus');
    game.restart();game.state.score=0;game.state.distance=0;game.gameOver('train');
    assertEqual(getRecords().entries.length,count+2,'zero score true finish retained');
    assertEqual(recordEvents.length,1,'zero score no fanfare');
    assertEqual(mockStorage.getItem('spidey.scores'),oldRaw,'old bytes unchanged after zero finish');
    game.restart();game.toMenu();
    assertEqual(getRecords().entries.length,count+2,'abandonment never added');
    const write=mockStorage.setItem;
    try {
      mockStorage.setItem=function(k,v){if(k==='spidey.records.v1')throw Error('quota');write.call(this,k,v);};
      game.start();game.state.score=1;game.state.distance=1;game.gameOver('train');
      assertEqual(getOrCreateElement('o-record-status').textContent,'KAYIT CİHAZA YAZILAMADI.','quota warning visible');
      assertEqual(getOrCreateElement('record-archive-list').children.length,count+3,'quota retains every history row for copying');
      assertEqual(mockStorage.getItem('spidey.scores'),oldRaw,'quota never deletes legacy history');
    } finally {mockStorage.setItem=write;recordRun(game.result);}
    const css=readFileSync(new URL('../ui.css',import.meta.url),'utf8');
    assert(/\.record-archive summary\s*\{[^}]*min-height: 56px/.test(css),'archive secondary target56');
    assert(/\.record-archive \.btn\s*\{[^}]*min-height: 56px/.test(css),'copy secondary target56');
    assert(/\.top5 \.nm small\s*\{[^}]*font-size: 12px/.test(css),'badge minimum12px');
  } finally {
    eventsForTask2.removeEventListener('newRecord',onRecord);eventsForTask2.removeEventListener('newDistanceRecord',onDistance);
    Object.assign(game,previous);Object.assign(game.state,state);
  }
});


const { genitive, coverProgressText } = await import('../src/ui.js');
const { DEATH_CAUSES } = await import('../src/game.js');
const { coverArt, HEROES, COMPOSITION } = await import('../src/cover-art.js');
const album114 = await import('../src/album.js');
const { CONFIG: CONFIG114 } = await import('../src/config.js');
const html114 = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('11.4/9: last page paints cause copy, R6 GEĞİRK!, peak label, badges, cover fallback and target; layout CSS is exact', () => {
  const previous = { ...game }, state = { ...game.state };
  try {
    for (const [n, g] of [['Aslan', "ASLAN'IN"], ['Ayşe', "AYŞE'NİN"], ['Umut', "UMUT'UN"], ['Gül', "GÜL'ÜN"], ['Elif', "ELİF'İN"], ['Can', "CAN'IN"], ['Ali', "ALİ'NİN"], ['Oğuz', "OĞUZ'UN"]])
      assertEqual(genitive(n), g, 'masthead genitive ' + n);
    game.systems=[];game.world={reset(){},update(){}};game.player={reset(){},update(){}};game.intro=null;game.cameraRig=null;
    for (const [cause, runs] of [['venom', 0], ['venomEvent', 4], ['train', 5], ['bomb', 2]]) {
      game.state.mode='menu';game.album={peak:7,runs,commit(){},covers:()=>[]};
      game.start();game.state.score=1234;game.state.distance=321;game.state.coins=12;game.gameOver(cause);
      game.readyLastPage();emitEvent('gameover',{coins:12});
      assertEqual(game.result.runsBefore, runs, 'finalize carries finishedRunsBefore');
      assertEqual(getOrCreateElement('lp-cause').textContent, DEATH_CAUSES[cause].copy[runs % 3], 'cause copy variant runsBefore%3 ' + cause);
      assertEqual(getOrCreateElement('lp-word').textContent, DEATH_CAUSES[cause].word, 'cause word ' + cause);
      assertEqual(getOrCreateElement('lp-burp').hidden, false, 'G2: GEĞİRK! on every death (R6 was Venom-only): ' + cause);
      assertEqual(getOrCreateElement('lp-score-label').textContent, 'SKOR · TEPE ×7', 'peak multiplier label');
      assertEqual(getOrCreateElement('lp-target').textContent, game.result.target.text, 'sealed target text');
      assertEqual(getOrCreateElement('lp-target-land').textContent, game.result.target.text, 'landscape footer target');
      assert(getOrCreateElement('lp-badge-row').children.length <= 3, 'at most three badges');
      assertEqual(getOrCreateElement('lp-cover-title').textContent, 'BU SAYI DA ALBÜME GİRDİ.', 'no-cover fallback copy');
      assert(/^ALBÜM: \d+ \/ 20 KAPAK$/.test(getOrCreateElement('lp-cover-reward').textContent), 'album progress line');
      assert(html114.includes('type="button">BİR DAHA!</button>'), 'CTA copy BİR DAHA!');
      assert(getOrCreateElement('lp-status').textContent.startsWith('1.234 puan, 321 metre, 12 koşu altını.'), 'polite one-line summary');
      game.restart(); game.toMenu();
    }
    // Priority 2 is wired: a locked cover at >= .75 from the album bridge becomes the sealed target.
    game.state.mode='menu';game.album={peak:1,runs:0,commit(){},covers:()=>[{issue:3,title:'BEŞ KİLOMETRE',goal:5000,progress:4000,unlocked:false,unit:'m'}]};
    game.start();game.state.score=1;game.state.distance=1;game.gameOver('train');game.readyLastPage();emitEvent('gameover',{coins:0});
    assertEqual(game.result.target.kind,'cover','album covers reach chooseTarget');assertEqual(getOrCreateElement('lp-target').textContent,'SIRADAKİ: BEŞ KİLOMETRE · 1.000 m KALDI.','cover target copy');
    assertEqual(game.result.covers,undefined,'the cover list is never stored in the result');game.restart();game.toMenu();
    const css=readFileSync(new URL('../ui.css',import.meta.url),'utf8'), html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
    assert(/\.lp-body \{[^}]*grid-template-rows: 206px 80px 88px 124px 56px/.test(css),'390x844 body rows 206/80/88/124/56');
    assert(/\.lp-body \{ grid-template-rows: 174px 76px 80px 90px 56px/.test(css),'360x740 body rows 174/76/80/90/56');
    assert(/\.lp-actions \{ grid-template-columns: minmax\(0, 1fr\) 220px 112px 112px; grid-template-rows: 72px/.test(css),'844x390 footer 352/220/112/112 (352 = 820-220-224-24)');
    assert(/\.last-page \.lp-again \{[^}]*height: 80px; min-height: 72px/.test(css),'BİR DAHA! 80px (>=72)');
    assert(/\.last-page \.btn \{ min-height: 56px/.test(css),'every last-page button >= 56px, overriding the short-landscape 46px rule');
    assert(/\.lp-burp \{[^}]*left: 253px; top: 64px; width: 92px; height: 32px;[^}]*background: #ffd23a; border: 3px solid var\(--ink\); font: 20px\/1 var\(--font-h\)[^}]*rotate\(7deg\)[^}]*lp-burp 120ms cubic-bezier\(\.2,1\.2,\.4,1\) 420ms/.test(css),'R6 390x844 sticker (268,143) 92x32 +7deg yellow ink3 Bangers20, 1.3->1 in 120 ms at 420');
    assert(/@keyframes lp-burp \{ from \{ transform: rotate\(7deg\) scale\(1\.3\)/.test(css),'R6 scale 1.3 -> 1');
    assert(css.includes('#ui .lp-burp { left: 223px; top: 62px; }')&&css.includes('#ui .lp-burp { left: 213px; top: 64px; }'),'R6 360x740 (238,141) and 844x390 (228,143)');
    assert(/#ui \.lp-burp \{ animation: lp-fade 1ms linear 100ms both; \}/.test(css),'R6 reduced: at 100 ms without the scale');
    for (const id of ['lp-owner','b-over-album','lp-frame','lp-label','lp-word','lp-burp','lp-cause','lp-stats','lp-badges','lp-cover','lp-mini','lp-seal','lp-target','b-again','b-over-menu','b-share','lp-status','o-score','o-dist','o-coins','o-list','b-over-market'])
      assertEqual((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1,'unique last-page id '+id);
    const LP=CONFIG114.results.lastPage;
    assertEqual(JSON.stringify(LP),JSON.stringify({counters:[[220,540],[340,660],[460,780]],badgeDelays:[780,920,1060],burpAt:420,coverAt:1120,coverMs:240,reducedAt:100,extraStamps:3}),'last page clock');
  } finally { Object.assign(game,previous);Object.assign(game.state,state); }
});

test('11.4/10: album paints 20 R7/R8 covers once, exact progress copy, hero memory, escaped names and fixed R1 rows', () => {
  const previous = { ...game }, state = { ...game.state };
  try {
    const st = album114.validateAlbum({ v: 1, counters: { bestDistanceM: 3200, bestCleanStartM: 1400, maxSeenLap: 2 }, specials: ['hulk','cap','miles','kitty','batman'] });
    const text = issue => coverProgressText(st, album114.COVERS[issue - 1]);
    assertEqual(text(3),'3,2 / 5 km','km one decimal');assertEqual(text(4),'3,2 / 10 km','10 km');assertEqual(text(2),'1.000 / 1.000 m','1 km in metres');
    assertEqual(text(7),'0 / 6','districts');assertEqual(text(15),'5 / 8','heroes');assertEqual(text(11),'1,4 / 2 km','clean start');assertEqual(text(6),'2 / 3 tur','snow laps');
    assertEqual(album114.validateAlbum({v:1,counters:{bestDistanceM:5000}}).counters.bestDistanceM,5000,'fixture');
    assertEqual(coverProgressText(album114.validateAlbum({v:1,counters:{bestDistanceM:5000}}),album114.COVERS[2]),'5 / 5 km','.0 hidden');
    // R7 hero memory: whitelist, default spider, old saves keep every unlock.
    const v = album114.validateAlbum({ v: 1, unlocked: [1, 2, 5], heroes: { 1: 'hulk', 2: 'evil', 5: 'kitty', 99: 'cap', __proto__: { 3: 'cap' } } });
    assertEqual(JSON.stringify(v.heroes), JSON.stringify({ 1: 'hulk', 5: 'kitty' }), 'heroes whitelisted');
    assertEqual(album114.coverHero(v, 2), 'spider', 'invalid hero -> spider'); assertEqual(album114.coverHero(album114.validateAlbum({ v: 1, unlocked: [4] }), 4), 'spider', 'old save without heroes -> spider');
    assertEqual(JSON.stringify(album114.validateAlbum({ v: 1, unlocked: [4, 7] }).unlocked), '[4,7]', 'old unlocks intact');
    assertEqual(JSON.stringify(album114.mergeAlbum({ v: 1, heroes: { 1: 'hulk' } }, { v: 1, heroes: { 1: 'cap', 2: 'gwen' } }).heroes), JSON.stringify({ 1: 'hulk', 2: 'gwen' }), 'first recorded hero stays');
    mockStorage.setItem('spidey.skin', 'panther'); game.skin = 'panther'; // in the game the selected token is game.skin
    const before = album114.getAlbum().unlocked.length;
    album114.updateAlbum({ v: 1, counters: { cleanGoblin: 1 } });
    const after = album114.getAlbum();
    assert(after.unlocked.length > before, 'cover #10 newly unlocked at menu time'); assertEqual(after.heroes[10], 'panther', 'menu-time unlock remembers the selected hero');
    // R8 compositions + R7 hero drawing + escaping.
    const R8 = { A: [1,5,9,16], B: [2,3,4,6,17,18], C: [8,12,13,20], D: [7,10,11,14,15,19] };
    for (const [k, list] of Object.entries(R8)) for (const n of list) assertEqual(COMPOSITION[n], k, 'R8 composition ' + n);
    assertEqual(Object.keys(HEROES).length, 11, 'eleven heroes');
    for (let n = 1; n <= 20; n++) {
      const open = coverArt(n, { skin: 'batman', name: '</text><script>alert(1)</script>' }), locked = coverArt(n, { locked: true });
      assert(open.includes(`data-issue="${n}"`) && open.includes('data-hero="batman"') && !/<script/i.test(open), 'cover ' + n + ' hero + escaped name');
      assert(locked.includes('HENÜZ BASILMADI') && locked.includes('data-hero="generic"'), 'locked cover ' + n + ' generic silhouette');
    }
    assert(coverArt(1, { skin: 'nobody' }).includes('data-hero="spider"'), 'unknown skin draws spider');
    // G2: every death shows the gulp, but cover #20 still counts only the Venom causes.
    const caught0 = album114.getAlbum().counters.venomCaught;
    album114.commitAlbum({ id: 'v1:900001', status: 'finished', cause: 'train', score: 1, coins: 0, distance: 1, multiplierPeak: 1 });
    assertEqual(album114.getAlbum().counters.venomCaught, caught0, 'a train death never counts for #20 YUTULDUN!');
    album114.commitAlbum({ id: 'v1:900002', status: 'finished', cause: 'venomEvent', score: 1, coins: 0, distance: 1, multiplierPeak: 1 });
    assertEqual(album114.getAlbum().counters.venomCaught, caught0 + 1, 'a venomEvent death counts once');
    // Album UI: twenty cards built once; detail shows KAHRAMAN.
    game.state.mode = 'menu';
    for (let i = 0; i < 20; i++) { getOrCreateElement('b-album').dispatch('click'); getOrCreateElement('b-album-back').dispatch('click'); }
    assertEqual(getOrCreateElement('al-grid').children.length, 20, 'twenty cards, stable after 20 open/close');
    getOrCreateElement('b-album').dispatch('click');
    getOrCreateElement('al-grid').children[0].dispatch('click');
    assert(/^KAHRAMAN: /.test(getOrCreateElement('cd-hero').textContent), 'detail line KAHRAMAN: {AD}');
    assertEqual(getOrCreateElement('cd-title').textContent, '#1 · İLK KOŞU', 'detail title');
    getOrCreateElement('cd-close').dispatch('click');
    getOrCreateElement('b-album-back').dispatch('click');
    const css = readFileSync(new URL('../ui.css', import.meta.url), 'utf8');
    assert(/\.al-grid \{[^}]*grid-auto-rows: 305px/.test(css) && /\.al-card \{[^}]*height: 305px/.test(css) && /\.al-art \{[^}]*height: 236px/.test(css), 'R1 390: fixed 305 rows, 236 art');
    assert(css.includes('#ui .al-grid { grid-auto-rows: 285px; }') && css.includes('#ui .al-art { height: 216px; }'), 'R1 360: 285 rows, 216 art');
    assert(css.includes('grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: 213px;') && css.includes('#ui .al-art { width: 90px; height: 120px; }'), 'R1 844x390: 4 columns, 213 rows, 90x120 art');
    assert(css.includes('width: min(350px, calc(100vw - 40px))')&&css.includes('#ui .cd-art { width: 306px; max-width: 100%; height: 408px;')&&css.includes('#ui .cover-dialog { width: min(320px, calc(100vw - 40px)); }')&&css.includes('#ui .cd-art { width: 276px; height: 368px; }')&&css.includes('width: min(676px, calc(100vw - 168px)); display: grid; grid-template-columns: 210px minmax(0, 1fr)')&&css.includes('#ui .cd-art { width: 210px; height: 280px; }'),'detail 350/306x408, 320/276x368, landscape 676/210x280');
    assert(/\.al-info \{[^}]*font: 12px\/16px/.test(css) && /\.album-page \.btn, #ui \.cover-dialog \.btn \{ min-height: 56px/.test(css), 'text >= 12px, buttons >= 56px');
  } finally { mockStorage.removeItem?.('spidey.skin'); Object.assign(game, previous); Object.assign(game.state, state); }
});


// 11.4/11: share needs awaiting, so the flows run here and the sync test below asserts their record.
const { bugleHeadline, writtenDay, dailyShareText } = await import('../src/ui.js');
const share11 = {};
{
  const previous = { ...game }, state = { ...game.state }, nav = globalThis.navigator;
  const setNav = v => Object.defineProperty(globalThis, 'navigator', { value: v, configurable: true, writable: true });
  try {
    game.systems=[];game.world={reset(){},update(){}};game.player={reset(){},update(){}};game.intro=null;game.cameraRig=null;
    game.state.mode='menu';game.album={peak:10,runs:0,commit(){},covers:()=>[]};
    const starts=[];const realStart=game.start.bind(game);game.start=o=>{starts.push(o?.course?.kind||'normal');return realStart(o);};
    getOrCreateElement('m-name').value='Aslan';
    getOrCreateElement('b-daily-run').dispatch('click');
    share11.dailyStart=starts.at(-1);share11.course=game.state.course.kind;
    game.state.score=12840;game.state.distance=3720;game.gameOver('train');game.readyLastPage();emitEvent('gameover',{coins:0});
    share11.text=dailyShareText(game.result,'Aslan');share11.heading=getOrCreateElement('lp-heading').textContent;share11.owner=getOrCreateElement('lp-owner').textContent;
    const calls={share:0,clip:0};
    const run=async(shareImpl,clipImpl)=>{calls.share=calls.clip=0;getOrCreateElement('share-fallback').hidden=true;
      setNav({share:shareImpl&&(async d=>{calls.share++;share11.payload=d;return shareImpl(d);}),clipboard:clipImpl&&{writeText:async t=>{calls.clip++;share11.clipText=t;return clipImpl(t);}}});
      await getOrCreateElement('b-share').dispatch('click');await new Promise(r=>setImmediate(r));
      return {...calls,fallback:!getOrCreateElement('share-fallback').hidden,selected:!!getOrCreateElement('share-text').selected,status:getOrCreateElement('lp-status').textContent};};
    share11.ok=await run(()=>undefined,()=>undefined);
    share11.abort=await run(()=>{const e=new Error('x');e.name='AbortError';throw e;},()=>undefined);
    share11.reject=await run(()=>{throw new Error('denied');},()=>undefined);
    share11.noShare=await run(null,()=>undefined);
    getOrCreateElement('share-text').selected=false;
    share11.clipFail=await run(null,()=>{throw new Error('insecure');});
    share11.fallbackValue=getOrCreateElement('share-text').value;
    // The canvas mock above cannot export PNG. Exercise the image branch through the same button, too.
    const createElement = document.createElement, priorPath = globalThis.Path2D, priorFile = globalThis.File;
    const preview = getOrCreateElement('share-preview'), image = getOrCreateElement('share-image');
    const printed = [], png = 'data:image/png;base64,iVBORw0KGgo=';
    try {
      globalThis.Path2D = class { ellipse() {} };
      document.createElement = tag => {
        const node = createElement(tag);
        if (tag === 'canvas') {
          node.getContext('2d').fillText = t => printed.push(t);
          node.toDataURL = () => png;
        }
        return node;
      };
      const sealed = game.result;
      game.result = { ...sealed, skin: 'hulk', course: { ...sealed.course, day: '2000-01-01' } };
      const tap = () => getOrCreateElement('b-share').dispatch('click');
      let shared;
      preview.hidden = true;
      setNav({ canShare: d => d.files[0].type === 'image/png', share: d => { shared = d; } });
      const click = tap();
      share11.inGesture = !!shared; await click;
      share11.file = shared.files[0]; share11.printed = printed.slice();
      share11.pngBytes = [...new Uint8Array(await share11.file.arrayBuffer())].join(',');
      const shareButton = getOrCreateElement('b-share');
      let rejectSheet, sheetCount = 0;
      const sheet = new Promise((resolve, reject) => { rejectSheet = reject; });
      setNav({ canShare: () => true, share() {
        sheetCount++;
        return sheet;
      } });
      const pending = Promise.all([tap(), tap()]);
      share11.singleSheet = sheetCount === 1 && shareButton.disabled;
      game.state.mode = 'menu';
      rejectSheet(new Error('sheet closed after leaving the last page'));
      await pending;
      share11.lateRejection = preview.hidden && !shareButton.disabled;
      game.state.mode = 'over';
      setNav({ canShare: () => true, share() { throw Object.assign(new Error(), { name: 'AbortError' }); } });
      await tap(); share11.quietCancel = preview.hidden;
      setNav({ canShare: () => true, share() { throw new Error('denied'); } });
      await tap(); share11.rejectedImage = !preview.hidden && image.src === png;
      getOrCreateElement('share-close').dispatch('click');
      share11.dismissed = preview.hidden;
      let textOnlyCalls = 0;
      setNav({ canShare: () => false, share() { textOnlyCalls++; } });
      await tap(); share11.unsupportedImage = !preview.hidden && !textOnlyCalls && getOrCreateElement('share-download').href === png;
      await getOrCreateElement('share-close').dispatch('click');
      const download = getOrCreateElement('share-download');
      globalThis.File = class { constructor() { throw new TypeError('File unavailable'); } };
      setNav({ canShare: () => true, share() { textOnlyCalls++; } });
      await tap();
      share11.imageOnly = !preview.hidden && !textOnlyCalls && download.href === image.src && image.src === png
        && download.download === 'daily-bugle-2000-01-01-12840.png' && image.alt.includes('HULK') && image.alt.includes('01.01.2000');
      await getOrCreateElement('share-close').dispatch('click');
      globalThis.File = priorFile;
      setNav({ canShare() { throw new TypeError('file check failed'); }, share() { textOnlyCalls++; } });
      game.result = { ...sealed, skin: 'kitty', course: { kind: 'normal' } };
      printed.length = 0; await tap(); share11.normalPrint = printed.slice();
      share11.normalPreview = !preview.hidden && !textOnlyCalls && download.download === 'daily-bugle-kosu-12840.png';
      game.result = sealed;
    } finally {
      document.createElement = createElement;
      globalThis.File = priorFile;
      if (priorPath) globalThis.Path2D = priorPath; else delete globalThis.Path2D;
    }
    // Midnight: a result sealed on an earlier day shows the new-day line in the target box.
    game.result=Object.freeze({...game.result,course:Object.freeze({...game.result.course,day:'2000-01-01'})});emitEvent('gameover',{coins:0});share11.newDay=getOrCreateElement('lp-target').textContent;
    game.state.mode='over';const runIds=new Set();for(let i=0;i<5;i++){getOrCreateElement('b-again').dispatch('click');runIds.add(game.state.runId);}share11.rapidRuns=runIds.size;share11.again=game.state.course.kind;
    game.toMenu();getOrCreateElement('b-play').dispatch('click');share11.play=game.state.course.kind;
    game.start=realStart;
  } finally { setNav(nav); Object.assign(game,previous);Object.assign(game.state,state); }
}
test('11.4/11: R9 Bugle panel, daily start/again/normal play, five-line text and native->clipboard->select when PNG is unavailable', () => {
  assertEqual(bugleHeadline('2026-11-15','Aslan'),'ÖRÜMCEK: TEHDİT Mİ, TEHLİKE Mİ?','R9 sub-headline = HEADLINES.generic[day % 10] (20772 -> 2)');
  assertEqual(bugleHeadline('2026-11-16','Aslan'),'RAYLARDA KOŞAN ADAM KİM?','next day next headline');
  assertEqual(bugleHeadline('2026-11-13','Aslan'),'ASLAN YİNE KAÇTI!','{N} filled with the player name');
  assertEqual(writtenDay('2026-11-16'),'16 KASIM 2026','date written out');assertEqual(writtenDay('2028-02-29'),'29 ŞUBAT 2028','leap day');
  assertEqual(share11.dailyStart,'daily','BUGÜNÜ KOŞ! starts a daily course');assertEqual(share11.course,'daily','sealed course daily');
  assertEqual(share11.heading,'GÜNÜN PARKURU!','daily last page title');assert(/^ASLAN'IN SAYISI · \d\d\.\d\d\.\d{4} · PARKUR v1$/.test(share11.owner),'daily day + Parkur v1 on the last page: '+share11.owner);
  assert(/^ÖRÜMCEK KOŞUSU · GÜNÜN PARKURU\n\d\d\.\d\d\.\d{4} · Parkur v1\nAslan: 12\.840 puan · 3\.720 m · tepe ×10\nAynı yolu koş, sayını yaz!\nÇarpan ve güçler kişisel; mesafeyi de karşılaştır\.$/.test(share11.text),'exact five lines');
  assertEqual(dailyShareText({course:{v:1,day:'2026-11-15'},score:12840,distance:3720,multiplierPeak:10},'As\nlan\u0007'),'ÖRÜMCEK KOŞUSU · GÜNÜN PARKURU\n15.11.2026 · Parkur v1\nAs lan: 12.840 puan · 3.720 m · tepe ×10\nAynı yolu koş, sayını yaz!\nÇarpan ve güçler kişisel; mesafeyi de karşılaştır.','fixture text, control characters removed');
  assertEqual(share11.payload.title,'Örümcek Koşusu · Günün Parkuru','native share title');
  assertEqual(share11.ok.share+'/'+share11.ok.clip,'1/0','native success: no clipboard');
  assertEqual(share11.abort.clip+'/'+share11.abort.fallback,'0/false','AbortError silent');
  assertEqual(share11.reject.clip,1,'other native failure -> clipboard');assertEqual(share11.reject.status,'METİN KOPYALANDI!','copied message');
  assertEqual(share11.noShare.clip,1,'no native share -> clipboard');
  assert(share11.clipFail.fallback&&share11.clipFail.selected,'clipboard failure -> visible selected readonly text');
  assertEqual(share11.clipFail.status,'PAYLAŞIM AÇILMADI. METNİ KOPYALAYABİLİRSİN.','fallback message');assertEqual(share11.fallbackValue,share11.text,'same text in the fallback');
  assertEqual(share11.again,'daily','BİR DAHA! after a daily run stays daily');assertEqual(share11.rapidRuns,1,'five fast BİR DAHA! taps start exactly one run');
  assert(/^YENİ GÜN, YENİ PARKUR · \d\d\.\d\d\.\d{4}$/.test(share11.newDay),'midnight line «YENİ GÜN, YENİ PARKUR · dd.mm.yyyy»: '+share11.newDay);assertEqual(share11.play,'normal','menu OYNA stays normal');
  const css=readFileSync(new URL('../ui.css',import.meta.url),'utf8');
  assert(/\.daily-page \.daily-run \{ height: 80px; min-height: 72px/.test(css)&&/\.daily-page \.btn \{ min-height: 56px/.test(css),'BUGÜNÜ KOŞ! 80 (>=72), others >= 56');
  assert(/\.bugle-mast \{[^}]*border-bottom: 6px double/.test(css)&&html114.includes('<p class="bugle-mast">DAILY BUGLE</p>')&&html114.includes('>GÜNÜN PARKURU</h2>'),'R9 masthead + headline');
  assert(/\.tile\.daily-tile \{[^}]*min-height: 56px; transform: rotate\(-3deg\)/.test(css),'daily sticker tile -3deg, >= 56');
});

test('Bugle PNG uses the finished edition and opens file sharing within the tap', () => {
  assert(share11.inGesture && share11.file.type === 'image/png' && share11.file.name === 'daily-bugle-2000-01-01-12840.png', 'one named PNG passed synchronously');
  assertEqual(share11.pngBytes, '137,80,78,71,13,10,26,10', 'File carries the canvas bytes');
  for (const s of ['HULK','12.840','3.720 m','ASLAN','01.01.2000']) assert(share11.printed.some(t => t.includes(s)), 'printed ' + s);
  assert(share11.normalPrint.includes('HELLO KITTY') && !share11.normalPrint.some(t => t.includes('GÜNÜN PARKURU')), 'next normal run replaces the hero and daily edition');
  assert(share11.quietCancel && share11.dismissed && share11.rejectedImage && share11.unsupportedImage, 'cancel, close, rejection and unsupported files');
  assert(share11.singleSheet && share11.lateRejection, 'rapid taps open one sheet and late rejection cannot reopen the previous page');
  assert(share11.imageOnly && share11.normalPreview, 'File construction or canShare failure preserves the correct printable PNG and download name');
  const css = readFileSync(new URL('../ui.css',import.meta.url),'utf8');
  assert(/\.menu-sound \.btn \{[^}]*width: 56px; height: 56px; min-height: 56px/.test(css), 'both menu audio switches have 56px targets');
});

while (uiToastTimers.length) uiToastTimers.shift()();
global.setTimeout = nativeTimeout;

// ------------------------------------------------------------------ SUMMARY
console.log('\n================================================================');
console.log(' HUD & SHOP TEST SUMMARY');
console.log('================================================================');
const total = tests.length;
const passed = tests.filter(t => t.pass).length;
const failed = tests.filter(t => !t.pass).length;
console.log(`Total: ${total} | Passed: ${passed} | Failed: ${failed}`);
console.log('================================================================\n');

if (failed > 0) process.exit(1);
