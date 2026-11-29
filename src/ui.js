// ui.js (G12) — menu, HUD, pause menu, game-over screen, local scores, sharing.
//
// Hooks into the game only through the public API:
//   reads   game.state (mode, score, coins, distance, multiplier, webCharges, ironCount, ironTime,
//                       senseTime, magnetTime, bugleTime, springTime, swingTime: seconds left, undefined = 0)
//           and game.mult.factor
//   calls   game.start() / pause() / resume() / restart(), game.flash.use()
//   listens events: start, pause, resume, gameover, menu, missionDone, missionSet, flashBoost, and the
//           narrator triggers (pickup, *On power events, ironOn, specialOn, jump, slide, web, intro via state)
// It sets game.tapToStart = false (the G1 tap-anywhere placeholder is off).
// Markup lives in index.html (#ui), styling in ui.css. All DOM is built once; the frame
// loop only touches an element when its value changed.
//
// "Ana menü" from pause / game over calls game.toMenu() (mode 'menu', start layout) and
// shows the menu overlay; OYNA then calls game.start().

import { game, DEATH_CAUSES } from './game.js';
import { events, emit } from './events.js';
import { missions, missionText } from './missions.js';
import { isMusicOn, setMusicOn, isSfxOn, setSfxOn } from './audio.js';
import { drawPowerIcon } from './pickup-art.js';
import { HEART_SVG_ICON } from './powerups/skillHelloKitty.js';
import { BAT_SVG_ICON } from './powerups/skillBatman.js';
import { SLINGSHOT_SVG_ICON } from './powerups/skillSpiderman2002.js';
import { UNIBEAM_SVG_ICON } from './powerups/skillIronMan.js';
import { VIBRANIUM_SVG_ICON } from './powerups/skillBlackPanther.js';
import { GIFT_SKINS, readGifts, giftEligible, pillView, pillTap, createOnboarding, TIMING, helpPageIndex, helpSwipeStep } from './ui-onboarding.js';
import { timerFraction } from './hud-layout.js';
import { CONFIG } from './config.js';
import { getRecords, topRecords, multiplierLabel, recordsStatus } from './run-results.js';
import { COVERS, getAlbum, albumStatus, coverHero, coverProgress } from './album.js';
import { coverArt, HEROES } from './cover-art.js';
import { HEADLINES } from './bugle-logic.js';
import { printShareCard } from './share-card.js';
import { localDay, getDaily, dailyStatus } from './daily-course.js';
import { linkCode, ghostLink } from './ghost.js';
import { raceLine } from './ghost-race.js';

const KEY_NAME = 'spidey.name';
const KEY_SKIN = 'spidey.skin';
const KEY_HELP = 'spidey.helpSeen';
const OVER_DELAY_MS = CONFIG.results.legacyOverDelayMs; // task 7/9 replace the existing presentation delay
const MAX_NAME = 12;

// ---------- storage (always guarded) ----------
function lsGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function lsSet(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode etc. */ } }


// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const el = {
  hud: $('hud'),
  score: $('h-score'), coins: $('h-coins'), mult: $('h-mult'), pause: $('h-pause'),
  pPowers: $('p-powers'),
  web: $('h-web'),
  webLbl: $('h-web-lbl'), webSlots: $('h-web-slots'), webHint: $('h-web-hint'),
  gift: $('h-gift'), giftUsed: $('h-gift-used'),
  iron: $('h-iron'), ironN: $('h-iron-n'),
  menu: $('scr-menu'), market: $('scr-market'), mkCoins: $('mk-coins'), mkList: $('mk-list'), skin: $('scr-skin'), skinBtn: $('b-skin'), skinOk: $('b-skin-close'), mkBtn: $('b-market'), mkClose: $('b-market-close'), help: $('scr-help'), pauseScr: $('scr-pause'), over: $('scr-over'), overMarket: $('b-over-market'),
  nameBox: $('m-namebox'), name: $('m-name'), best: $('m-best'), bestName: $('m-bestname'),
  msTitle: $('m-ms-title'), msList: $('m-ms-list'),
  play: $('b-play'), helpBtn: $('b-help'), helpOk: $('b-help-ok'),
  resume: $('b-resume'), restart: $('b-restart'), pauseMenu: $('b-pause-menu'),
  again: $('b-again'), share: $('b-share'), overMenu: $('b-over-menu'),
  oScore: $('o-score'), oCoins: $('o-coins'), oDist: $('o-dist'), oBest: $('o-best'),
  oRecord: $('o-record'), oList: $('o-list'),
  repulsor: $('h-repulsor'), repulsorTimer: $('h-repulsor-timer'),
  flash: $('h-flash'), flashTimer: $('h-flash-timer'),
};
if (!el.hud || !el.menu) {
  console.warn('[ui] #ui markup missing from index.html');
}
const screens = { intro: $('intro-hint'), hud: el.hud, menu: el.menu, market: el.market, skin: el.skin, help: el.help, pause: el.pauseScr, over: el.over, album: $('scr-album'), daily: $('scr-daily') };
const musicButtons = Array.from(document.querySelectorAll('[data-music]'));
const sfxButtons = Array.from(document.querySelectorAll('[data-sfx]'));
const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
if ($('intro-hint')) $('intro-hint').textContent = coarse ? 'Geçmek için dokun' : 'Geçmek için tıkla veya bir tuşa bas';
const reduceMotion = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// ---------- state ----------
let scores = topRecords();
let current = '';          // screen name currently shown
let forced = null;         // 'menu' | 'help' overlay chosen by the player
let helpReturn = null;
let helpPage = 0;
let helpPointer = null;
let helpCompleted = lsGet(KEY_HELP) === '1';
let overAt = Infinity;     // time (ms) from which the game-over card may show
let lastResult = null;     // { name, score, coins, distance, record, entry }
// Task 5 ability/core clocks: SVG r18, C 113.097; the ring reads the delegated skill clock.
const CLOCK_C = 113.097;
const GIFT_MS = 4000;
const webClock = { arc: el.web && el.web.querySelector('.active-clock .arc'), q: -1 };
const ironClock = { arc: el.iron && el.iron.querySelector('.active-clock .arc'), q: -1 };
const ironRing = { max: 1, prev: 0 };
const pillIn = { skin: 'spider', active: false, zipping: false, locked: false, charges: 0, cap: 3, remaining: 0, touch: coarse };
const HERO_ICON = {
  hulk: '👊', cap: '🛡️', miles: '⚡', kitty: HEART_SVG_ICON, batman: BAT_SVG_ICON,
  raimi: SLINGSHOT_SVG_ICON, ironman: UNIBEAM_SVG_ICON, panther: VIBRANIUM_SVG_ICON,
};
let giftArmed = false;     // set on start; read once the first HUD frame after the intro runs
let giftLeft = 0;          // ms of playable run time the HEDİYE ŞARJ! sticker stays
let stripLeft = 0;         // ms for the claimed / costume strip when the button is empty
function setClock(c, k) {
  const q = Math.round(Math.min(1, Math.max(0, k)) * 200) / 200;
  if (q !== c.q && c.arc) { c.q = q; c.arc.style.strokeDashoffset = String(CLOCK_C * (1 - q)); }
}
// HEAD power bars, in their original order.
const timers = [
  ['sense', 'Örümcek Hissi', 'senseTime'], ['magnet', 'Mıknatıs', 'magnetTime'], ['bugle', 'Bugle Manşeti', 'bugleTime'],
  ['spring', 'Örümcek Yayı', 'springTime'], ['swing', 'Ağ Salınışı', 'swingTime'], ['decoy', 'Ağ Kuklası', 'decoyTime'],
  ['wall', 'Duvar Koşusu', 'wallTime'], ['tracer', 'Örümcek İzi', 'tracerTime'],
].map(([kind, name, key]) => {
  const box = $('h-' + kind);
  const cv = box && box.querySelector('canvas');
  if (cv && kind !== 'event') drawPowerIcon(cv, kind);
  return { kind, name, key, cv, box: box || document.createElement('div'), fill: (box && box.querySelector('.fill')) || document.createElement('div'), max: 1, prev: 0, k: 0, show: null, q: -1, low: null, sec: -1 };
});
let lastHudAt = 0;
const jetCv = el.repulsor && el.repulsor.querySelector('canvas');
if (jetCv) drawPowerIcon(jetCv, 'ironSpider'); // the drawn icon replaces the old repulsor PNG
const cache = { score: -1, coins: -1, mult: -1, multGold: null, ironN: -1, ironSec: -1, ironShow: null, ironOn: null, pill: null, pActive: null, pZip: null, pLocked: null, pCharges: -1, pCap: -1, pSec: -1, gift: null, strip: null, repulsorShow: null, repulsorText: '', flashShow: null, flashText: '', heroSkin: null };

const topEl = {
  web: $('h-web-top'), webLbl: $('h-web-lbl-top'), webSlots: $('h-web-slots-top'), webHint: $('h-web-hint-top'),
  iron: $('h-iron-top'), ironN: $('h-iron-n-top'), ironHint: $('h-iron-hint'),
  ironBar: $('h-ironbar'), ironLbl: $('h-ironbar-lbl'), ironFill: $('h-ironfill'),
};
const topCache = { web: -1, heroSkin: null, ironN: -1, ironShow: null, hint: null, barScale: -1, low: null };
let ironMax = 1, prevIronTime = 0;
const HERO_SKINS = GIFT_SKINS;

game.tapToStart = false;

const fmt = (n) => Math.floor(n).toLocaleString('tr-TR');

// ---------- name ----------
function cleanName(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME); }
function getName() { return cleanName(el.name && el.name.value); }
if (el.name) {
  el.name.value = cleanName(lsGet(KEY_NAME));
  el.name.addEventListener('input', () => {
    lsSet(KEY_NAME, getName());
    el.nameBox.classList.remove('need');
  });
  el.name.addEventListener('focus', () => el.menu.classList.add('editing'));
  el.name.addEventListener('blur', () => { el.name.value = getName(); el.menu.classList.remove('editing'); });
  el.name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); el.name.blur(); onPlay(); }
  });
}

// ---------- screens ----------
function showScreen(name) {
  if (name === current) return;
  if (current === 'over') closePrintPreview();
  current = name;
  for (const k in screens) if (screens[k]) screens[k].hidden = k !== name;
  const active = document.activeElement;
  if (active && active !== document.body && active.blur && !(screens[name] && screens[name].contains(active))) active.blur();
  if (name === 'menu') refreshMenu();
  if (name === 'market') paintMarket();
  if (name === 'hud') resetHudCache();
  if (name === 'pause') paintPausePowers();
  if (name === 'over') openLastPage();
  if (name === 'pause' || name === 'menu') paintSound();
  syncMenuView();
}

export function syncMenuView() {
  if (!game.setMenuView || !game.ready) return false;
  let rect = null;
  if (current === 'menu') {
    rect = $('m-hero').getBoundingClientRect();
    if (window.innerWidth > window.innerHeight && window.innerHeight <= 500) {
      const top = Math.max(rect.top, el.menu.querySelector('.logo').getBoundingClientRect().bottom + 8);
      rect = { left: rect.left, top, width: rect.width, height: rect.bottom - top };
    }
  } else if (current === 'skin' && game.state.mode === 'menu') {
    const window = $('skin-hero-window').getBoundingClientRect();
    if (window.width >= 44 && window.height >= 44) rect = window;
  }
  const active = game.setMenuView(rect ? current : null, rect);
  el.skin.classList.toggle('previewing', active && current === 'skin');
  const overlay = $('hero-preview');
  if (overlay) {
    overlay.hidden = !active;
    if (active) {
      overlay.style.left = rect.left + 'px'; overlay.style.top = rect.top + 'px';
      overlay.style.width = rect.width + 'px'; overlay.style.height = rect.height + 'px';
      overlay.style.setProperty('--disc', Math.min(rect.width * 1.05, rect.height * .95) + 'px');
    } else if ($('hero-puff')) $('hero-puff').hidden = true;
  }
  return active;
}

const heroPuff = $('hero-puff');
heroPuff?.addEventListener('animationend', e => { if (e.target === heroPuff) heroPuff.hidden = true; });

window.addEventListener('resize', syncMenuView);

// Pause lists every active power with its full name and seconds.
function paintPausePowers() {
  if (!el.pPowers) return;
  const list = timers.filter((g) => g.prev > 0).map((g) => `${g.name} ${Math.ceil(g.prev)} sn`);
  el.pPowers.hidden = list.length === 0;
  el.pPowers.textContent = list.length ? 'Aktif güçler: ' + list.join(' · ') : '';
}

function wantScreen(now) {
  if (forced) return forced;
  switch (game.state.mode) {
    case 'running': return game.state.intro ? 'intro' : 'hud';
    case 'paused': return 'pause';
    case 'over': return now >= overAt ? 'over' : 'hud';
    default: return 'menu';
  }
}

function paintSkin() {
  const skin = game.skin || 'spider';
  for (const b of skinTokens) {
    const selected = b.dataset.skin === skin;
    b.setAttribute('aria-pressed', String(selected));
    if (!selected) continue;
    $('stage-name').textContent = b.dataset.name;
    $('stage-ability').textContent = b.dataset.ability;
    $('stage-description').textContent = b.dataset.description;
    $('stage-gift').textContent = b.dataset.costume === 'true' ? 'Kostüm · ortak ağ' :
      giftEligible(skin, readGifts(typeof localStorage !== 'undefined' ? localStorage : null)) ? 'İlk koşuna 1 hediye şarj!' : 'Kartuşla doldur · dokun, kullan';
  }
}
const skinTokens = Array.from(document.querySelectorAll('[data-skin]'));
for (const b of skinTokens) {
  b.querySelector('.token-icon').innerHTML = HERO_ICON[b.dataset.skin] || '<svg viewBox="0 0 24 24"><use href="#i-spider"/></svg>';
}

// ---------- market (src/shop.js is loaded lazily so a missing file cannot break the game) ----------
let shop = null;
let marketReturn = 'menu';
async function openMarket() {
  try { shop = shop || await import('./shop.js'); } catch (e) { console.warn('[ui] shop.js yok', e); return; }
  marketReturn = forced || (game.state.mode === 'over' ? 'over' : (game.state.mode === 'paused' ? 'pause' : 'menu'));
  selectedTab = 'sarf';
  selectMarketTab('sarf');
  $('mk-status').textContent = '';
  forced = 'market';
  paintMarket();
}
let selectedTab = 'sarf';
const marketRows = [];
const marketTabs = { sarf: $('mk-tab-sarf'), upgrade: $('mk-tab-upgrade') };
const marketPanels = { sarf: $('mk-panel-sarf'), upgrade: $('mk-panel-upgrade') };
function selectMarketTab(name, resetScroll = true) {
  selectedTab = name;
  for (const key of ['sarf', 'upgrade']) {
    const on = key === name;
    marketTabs[key].setAttribute('aria-selected', String(on));
    marketTabs[key].tabIndex = on ? 0 : -1;
    marketPanels[key].hidden = !on;
    if (resetScroll) marketPanels[key].scrollTop = 0;
  }
}
for (const key of ['sarf', 'upgrade']) {
  onButton(marketTabs[key], () => selectMarketTab(key));
  marketTabs[key]?.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const next = key === 'sarf' ? 'upgrade' : 'sarf';
    selectMarketTab(next);
    marketTabs[next].focus();
  });
}
function buildMarket() {
  const names = { ironCore: 'Zırh Çekirdeği', heroCharge: 'Kahraman Şarjı', jetStart: 'Jet Başlangıcı', flashBooster: 'Flaş Fotoğraf', heroSpecial: 'Kahraman Gücü' };
  const icons = { ironCore: 'ironSpider', heroCharge: 'heroSpecial', jetStart: 'ironSpider', flashBooster: 'flash' };
  const purchases = { ironCore: shop.buyIronCore, heroCharge: shop.buyHeroCharge, jetStart: shop.buyJetStart, flashBooster: shop.buyFlashBooster };
  for (const tab of ['sarf', 'upgrade']) {
    const config = tab === 'sarf' ? shop.CONSUMABLE_ITEMS : shop.SKILL_UPGRADE_CONFIG;
    for (const key of Object.keys(config)) {
      const row = document.createElement('div'); row.className = 'market-row';
      const cv = document.createElement('canvas'); cv.width = cv.height = 96; cv.className = 'item-icon'; cv.setAttribute('aria-hidden', 'true');
      drawPowerIcon(cv, icons[key] || key);
      const info = document.createElement('div'); info.className = 'item-info';
      const nm = document.createElement('b'); nm.textContent = names[key] || config[key].name;
      const level = document.createElement('small'); level.className = 'item-level';
      const detail = document.createElement('small'); detail.className = 'item-chip';
      const pips = document.createElement('span'); pips.className = 'pips'; pips.setAttribute('aria-hidden', 'true');
      const dots = [];
      if (tab === 'upgrade') for (let i = 0; i < 5; i++) { const dot = document.createElement('i'); dots.push(dot); pips.appendChild(dot); }
      info.append(nm, level);
      if (tab === 'upgrade') { level.appendChild(pips); info.appendChild(detail); }
      const action = document.createElement('div'); action.className = 'market-action';
      const buy = document.createElement('button'); buy.type = 'button'; buy.className = 'btn price';
      const status = document.createElement('small');
      action.append(buy, status);
      const entry = { key, tab, row, cv, nm, level, detail, pips, dots, buy, status };
      onButton(buy, () => {
        const success = tab === 'sarf' ? purchases[key]() : shop.buyUpgrade(key);
        paintMarket();
        $('mk-status').textContent = success ? nm.textContent + ' · Alındı!' : 'Şimdi alınamadı. Tekrar dene.';
        if (success && tab === 'upgrade') {
          pips.classList.remove('pip-pop'); void pips.offsetWidth; pips.classList.add('pip-pop');
        }
        if (game.state.mode === 'running') updateHud();
        if (!buy.disabled) buy.focus(); else marketTabs[selectedTab].focus();
      });
      row.append(cv, info, action);
      $('mk-rows-' + tab).appendChild(row);
      marketRows.push(entry);
    }
  }
}
function paintMarket() {
  if (!shop) return;
  if (!marketRows.length) buildMarket();
  const data = shop.getPlayerData(), wallet = data.totalCoins;
  el.mkCoins.textContent = fmt(wallet);
  selectMarketTab(selectedTab, false);
  const skin = game.skin || 'spider', hero = GIFT_SKINS.includes(skin);
  const cap = skin === 'raimi' ? 2 : hero ? 1 : 3;
  const decimal = n => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  for (const r of marketRows) {
    const c = r.tab === 'sarf' ? shop.CONSUMABLE_ITEMS[r.key] : shop.SKILL_UPGRADE_CONFIG[r.key];
    let full, cost;
    if (r.tab === 'sarf') {
      const count = r.key === 'ironCore' ? shop.getIronCoreCount() : r.key === 'heroCharge' ? (game.state.mode === 'running' ? game.state.webCharges || 0 : data.bankedHeroCharge) : r.key === 'jetStart' ? data.jetStarts : data.flashBoosters;
      const max = r.key === 'heroCharge' ? cap : c.maxCount;
      full = count >= max; cost = c.cost;
      if (r.key === 'heroCharge') {
        r.nm.textContent = hero ? 'Kahraman Şarjı' : 'Ağ Şarjı';
        drawPowerIcon(r.cv, hero ? 'heroSpecial' : 'web');
      }
      const desc = r.key === 'ironCore' ? 'Zırh için 1 kullanım' : r.key === 'heroCharge' ? 'Bir sonraki koşuya' : "İlk 7 sn'de kullan";
      r.level.textContent = count + '/' + max + ' · ' + desc;
      if (r.key === 'heroCharge' && data.bankedHeroCharge > cap) r.level.textContent = 'Stok: ' + data.bankedHeroCharge + ' · Bu koşuya en çok ' + cap;
    } else {
      const lv = data.upgrades[r.key]; full = lv >= c.maxLevel; cost = full ? 0 : shop.getUpgradeCost(r.key);
      r.level.textContent = 'Sv. ' + lv + '/' + c.maxLevel;
      r.level.appendChild(r.pips);
      for (let i = 0; i < 5; i++) r.dots[i].classList.toggle('on', lv / c.maxLevel >= (i + 1) / 5);
      const bonus = r.key === 'heroSpecial';
      const now = bonus ? shop.getUpgradeBonus(r.key) : shop.getEffectiveSkillDuration(r.key);
      const sign = bonus ? '+' : '';
      r.detail.textContent = sign + decimal(now) + (full ? ' sn' : ' → ' + sign + decimal(now + c.stepDuration) + ' sn');
    }
    r.buy.textContent = '';
    r.buy.disabled = full || wallet < cost;
    if (full) r.buy.textContent = r.tab === 'sarf' ? 'DOLU' : 'EN ÜST';
    else r.buy.append(document.createTextNode(fmt(cost) + ' '), Object.assign(document.createElement('i'), { className: 'coin-ico' }));
    r.buy.setAttribute('aria-label', r.nm.textContent + (full ? ', ' + r.buy.textContent : ', ' + fmt(cost) + ' altın'));
    r.status.textContent = full ? 'Tamamı sende!' : wallet < cost ? 'Altın yetmiyor' : '';
  }
}

// "demet" easter egg: ~3 s of floating hearts at the start of a run
function heartRain() {
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;overflow:hidden';
  for (let i = 0; i < 400; i++) {
    const h = document.createElement('span');
    h.textContent = '❤';
    h.className = 'heart-fly';
    h.style.cssText = `left:${Math.random() * 100}%;font-size:${20 + Math.random() * 36}px;animation-delay:${Math.random() * 2}s;animation-duration:${1.6 + Math.random() * 0.8}s`;
    layer.appendChild(h);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 4600);
}

function refreshMenu() {
  paintDailyTile();
  scores = topRecords();
  const top = scores[0];
  el.best.textContent = top ? fmt(top.s) : '0';
  el.bestName.textContent = top && top.n ? top.n : '';
  if ($('m-distance')) $('m-distance').textContent = fmt(getRecords().bestDistanceM) + ' m';
  if ($('m-record-status')) $('m-record-status').textContent = recordsStatus();
  paintMissions();
}

// Görev kartı: "Görevler · Set N · xM" + üç görev satırı (Bangers yazı, patlak sayı sticker'ı).
function paintMissions() {
  el.msTitle.textContent = `GÖREVLER · SET ${missions.set} · x${game.mult.base}`;
  el.msList.textContent = '';
  for (const it of missions.items) {
    const row = document.createElement('div');
    row.className = 'ms-row' + (it.done ? ' done' : '');
    const txt = document.createElement('span');
    txt.className = 'ms-txt';
    txt.textContent = missionText(it.id, it.goal);
    const n = document.createElement('b');
    n.className = 'ms-n';
    if (it.done) {
      n.textContent = 'TAMAM!';
    } else {
      const now = document.createElement('span');
      now.className = 'ms-now';
      now.textContent = fmt(it.progress);
      const goal = document.createElement('span');
      goal.className = 'ms-goal';
      goal.textContent = '/' + fmt(it.goal);
      n.append(now, goal);
    }
    row.append(txt, n);
    el.msList.appendChild(row);
  }
}

// ---------- First-run guidance: one comic shell, persisted once per save ----------
export const narrator = createOnboarding({ guidanceOnly: true, storage: typeof localStorage !== 'undefined' ? localStorage : null });
const obState = { visible: true, running: false, intro: false, halted: false };
const capEl = $('h-caption');
const cap = {
  tab: capEl && capEl.querySelector('.caption-tab'), cv: capEl && capEl.querySelector('.caption-icon canvas'),
  glyph: capEl && capEl.querySelector('.caption-glyph'), head: capEl && capEl.querySelector('.caption-copy b'),
  body: capEl && capEl.querySelector('.caption-copy span'), shown: null, phase: '',
};
const STOCK_MS = 7000;
const DRAWN = ['ironSpider', 'sense', 'magnet', 'bugle', 'spring', 'swing', 'decoy', 'wall', 'tracer'];
const ARROW = { 'control.lane': 'r', 'control.jump': 'u', 'control.slide': 'd', gap: 'u', gate: 'd', girder: 'r' };
const SVGI = (id) => `<svg class="svg-ico"><use href="#i-${id}"/></svg>`;
const GLYPH = {
  spider: SVGI('spider'), web: SVGI('web'), camera: SVGI('camera'), pause: '<i class="pause-ico"></i>', check: '✔',
  fist: '👊', shield: '🛡️', bolt: '⚡', heart: HEART_SVG_ICON, bat: BAT_SVG_ICON, slingshot: SLINGSHOT_SVG_ICON,
  unibeam: UNIBEAM_SVG_ICON, vibranium: VIBRANIUM_SVG_ICON,
  bomb: '<i class="caption-bomb"></i>', city: '<i class="caption-city"></i>',
  lantern: '<i class="caption-lantern"></i>', signal: '<i class="caption-signal"></i>',
};
let runArmed = false;
let prevFlashAv = false, prevJetAv = false;
let prevWebStock = false, prevIronStock = false;
const isHeroSkin = () => GIFT_SKINS.includes(game.skin || 'spider');
const specialOn = () => Boolean(game.web && game.web.heroSpecials && game.web.heroSpecials.active);
const say = (id, extra) => narrator.enqueue(extra ? Object.assign({ id }, extra) : { id });

function tabFor() { return 'İLK KEZ!'; }
// Icons: the existing 96×96 pickup canvas at 30×30, hero emoji/SVG, or the existing action symbols.
function paintIcon(a) {
  const kind = a.id === 'pickup.web' ? 'web' : a.icon;
  const drawn = DRAWN.includes(kind) || a.id === 'pickup.web';
  if (cap.cv) { cap.cv.hidden = !drawn; if (drawn) drawPowerIcon(cap.cv, kind); }
  if (!cap.glyph) return;
  cap.glyph.hidden = drawn;
  if (drawn) return;
  const hero = HERO_ICON[game.skin];
  cap.glyph.innerHTML = kind === 'arrow' ? `<svg class="svg-ico arr ${ARROW[a.id] || 'u'}"><use href="#i-arrow"/></svg>`
    : kind === 'hero' || (a.id === 'charge.empty' && hero) ? (hero || SVGI('web'))
    : (GLYPH[kind] || SVGI('spider'));
}
function paintCaption() {
  if (!capEl) return;
  const a = narrator.active;
  if (a !== cap.shown) {
    cap.shown = a; cap.phase = '';
    capEl.classList.remove('enter', 'leave');
    if (!a) { capEl.hidden = true; return; }
    const cut = a.text.indexOf(' / ');
    if (cap.head) cap.head.textContent = (cut < 0 ? a.text : a.text.slice(0, cut)) + ' ';
    if (cap.body) cap.body.textContent = cut < 0 ? '' : a.text.slice(cut + 3);
    if (cap.tab) cap.tab.textContent = tabFor(a);
    paintIcon(a);
    capEl.hidden = false;
    void capEl.offsetWidth; // restart the entry animation
    if (!a.skipEntry) capEl.classList.add('enter');
  }
  if (!a) return;
  const entry = a.skipEntry ? 0 : TIMING.ENTRY;
  const phase = a.elapsed < entry ? 'enter' : a.elapsed < entry + TIMING.HOLD ? 'hold'
    : a.elapsed < entry + TIMING.HOLD + TIMING.EXIT ? 'leave' : 'gap';
  if (phase === cap.phase) return;
  cap.phase = phase;
  if (phase === 'hold') capEl.classList.remove('enter'); // a resume mid-hold does not replay the pop
  else if (phase === 'leave') capEl.classList.add('leave');
  else if (phase === 'gap') capEl.hidden = true;
}
function clearNarrator() {
  narrator.reset(); // pending lessons may return; displayed guidance stays seen
  cap.shown = null; cap.phase = '';
  if (capEl) { capEl.hidden = true; capEl.classList.remove('enter', 'leave'); }
}

// First post-intro frame and stock windows (adapter predicates, not invented events).
function adaptFrame() {
  const st = game.state;
  if (st.mode !== 'running' || st.intro) return;
  const fa = Boolean(game.flash && game.flash.available), ja = Boolean(game.repulsor && game.repulsor.available);
  const fRise = fa && !prevFlashAv, jRise = ja && !prevJetAv;
  prevFlashAv = fa; prevJetAv = ja;
  if (fRise || jRise) {
    const expires = narrator.clock + STOCK_MS;
    const fNew = fRise && !narrator.isSeen('power.flash'), jNew = jRise && !narrator.isSeen('power.jet');
    if (fNew && jNew) {
      say('power.flash', { also: ['power.jet'], text: 'KOŞU BAŞI FIRSATI! / Flaş çarpanı artırır; jet ileri uçurur.', expires, context: () => game.flash.available || game.repulsor.available });
    } else {
      if (fRise) say('power.flash', { expires, context: () => game.flash.available });
      if (jRise) say('power.jet', { expires, context: () => game.repulsor.available });
    }
  }
  if (runArmed) { runArmed = false; say('control.lane'); }
  const webStock = st.webCharges > 0, ironStock = st.ironCount > 0;
  if (webStock && !prevWebStock) {
    if (isHeroSkin()) say('control.ability', { firstTime: true, icon: 'hero', text: 'GÜCÜN HAZIR! / Yetenek düğmesine dokun, şarjını kullan.' });
    else say('control.web');
  }
  if (ironStock && !prevIronStock) say('control.double');
  prevWebStock = webStock; prevIronStock = ironStock;
}

const on = (name, fn) => events.addEventListener(name, (e) => fn(e.detail || {}));
on('start', () => { clearNarrator(); runArmed = true; prevFlashAv = prevJetAv = prevWebStock = prevIronStock = false; });
on('gameover', clearNarrator);
on('menu', clearNarrator);
// Keep the optional task-12 hooks installed; HEAD had no HUD text for these signals.
for (const name of ['districtEnter', 'rowWarn', 'eventStart', 'eventReward', 'eventEnd', 'eventBonusOff']) on(name, () => {});
on('jump', d => say('control.jump', { quiet: d.quiet, specialActive: specialOn() }));
on('slide', d => say('control.slide', { quiet: d.quiet, specialActive: specialOn() }));
on('web', d => {
  if (!d.quiet && !game.state.intro && !isHeroSkin() && game.web?.zipping) say('control.web');
});
on('ironOn', d => { if (!d.quiet && !specialOn() && game.state.ironTime > 0) say('control.double'); });

const flashes = [];
const flashNode = document.createElement('div');
let flashing = false;
function hudFlash(text, cls) {
  flashes.push([text, cls]);
  if (!flashing) nextFlash();
}
function nextFlash() {
  const next = flashes.shift();
  if (!next) { flashing = false; return; }
  flashing = true;
  const node = flashNode;
  node.className = '';
  node.textContent = next[0];
  el.hud.appendChild(node);
  void node.offsetWidth; // restart the HEAD animation when consecutive toasts reuse this node
  node.className = next[1];
  setTimeout(() => { node.remove(); nextFlash(); }, 1900); // matches the ms-toast / ms-banner animation
}
events.addEventListener('missionDone', (e) => hudFlash('✔ ' + e.detail.text, 'ms-toast'));
events.addEventListener('missionSet', (e) => hudFlash('ÇARPAN x' + e.detail.multiplier + '!', 'ms-banner'));
events.addEventListener('flashBoost', (e) => hudFlash('FLAŞ · x' + e.detail.bonus + '!', 'ms-banner'));

// ---------- actions ----------
function startRun() {
  if (game.state.mode === 'running') return; // a second fast tap on BİR DAHA! before the page hides must not start another run
  forced = null;
  overAt = Infinity;
  if (game.setMenuView) game.setMenuView(null);
  if ($('hero-preview')) $('hero-preview').hidden = true;
  // BİR DAHA! after a daily run is a daily run again, dated at the click (a new day picks the new course).
  const daily = game.state.mode !== 'menu' && game.result?.course?.kind === 'daily';
  if (game.state.mode === 'menu') game.start(); else game.restart(daily ? { course: { kind: 'daily' } } : undefined);
}
function onPlay() {
  if (!getName()) {
    el.name.focus();
    el.nameBox.classList.add('need');
    el.nameBox.classList.remove('shake');
    void el.nameBox.offsetWidth; // restart the shake animation
    el.nameBox.classList.add('shake');
    return;
  }
  lsSet(KEY_NAME, getName());
  el.name.blur();
  startRun();
}
const helpPages = [0, 1, 2, 3].map(i => $('help-page-' + i));
const helpDots = Array.from(el.help.querySelectorAll('[data-page]'));
for (const cv of el.help.querySelectorAll('[data-help-power]')) drawPowerIcon(cv, cv.dataset.helpPower);
for (const icon of el.help.querySelectorAll('.comic-hero-icon')) icon.innerHTML = HERO_ICON.miles;
function showHelpPage(index, focus = false) {
  helpPage = helpPageIndex(index);
  helpPointer = null;
  helpPages.forEach((page, i) => { page.hidden = i !== helpPage; page.inert = i !== helpPage; });
  helpDots.forEach((dot, i) => {
    if (i === helpPage) dot.setAttribute('aria-current', 'page'); else dot.removeAttribute('aria-current');
  });
  $('b-help-prev').disabled = helpPage === 0;
  el.helpOk.textContent = helpPage === 3 ? 'ANLADIM!' : 'İLERİ →';
  $('page-count').textContent = `${helpPage + 1} / 4`;
  if (focus) helpPages[helpPage].querySelector('h2').focus();
}
function openHelp() {
  helpReturn = forced || current || 'menu';
  forced = 'help';
  for (const page of helpPages) { page.scrollTop = 0; for (const details of page.querySelectorAll('details')) details.open = false; }
  showHelpPage(0);
}
function closeHelp() {
  helpPointer = null;
  forced = helpReturn;
}
function nextHelpPage() {
  if (forced !== 'help') return;
  if (helpPage < 3) { showHelpPage(helpPage + 1, true); return; }
  if (!helpCompleted) { lsSet(KEY_HELP, '1'); helpCompleted = true; }
  closeHelp();
}
for (const dot of helpDots) dot.addEventListener('click', () => showHelpPage(Number(dot.dataset.page), true));
onButton($('b-help-prev'), () => showHelpPage(helpPage - 1, true));
onButton($('b-help-close'), closeHelp);
el.help.addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault(); showHelpPage(helpPage + (e.key === 'ArrowRight' ? 1 : -1), true);
});
for (const page of helpPages) {
  page.addEventListener('pointerdown', e => {
    if (helpPointer || e.isPrimary === false) { helpPointer = null; return; }
    if (e.target?.closest('button, summary, a')) return;
    helpPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    page.setPointerCapture(e.pointerId);
  });
  page.addEventListener('pointercancel', () => { helpPointer = null; });
  page.addEventListener('pointerup', e => {
    if (!helpPointer || e.pointerId !== helpPointer.id) return;
    const step = helpSwipeStep(e.clientX - helpPointer.x, e.clientY - helpPointer.y);
    helpPointer = null;
    if (step) showHelpPage(helpPage + step, true);
  });
}
function goMenu() {
  if (typeof game.toMenu === 'function') game.toMenu();
  forced = 'menu';
}

function paintToggle(list, on, label) {
  const text = `${label}: ${on ? 'AÇIK' : 'KAPALI'}`;
  for (const b of list) { if (b.textContent !== text) b.textContent = text; b.setAttribute('aria-pressed', String(on)); }
}
function paintSound() { paintToggle(musicButtons, isMusicOn(), 'MÜZİK'); paintToggle(sfxButtons, isSfxOn(), 'EFEKT'); }

function onButton(node, fn) {
  if (!node) return;
  node.addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (b.blur) b.blur();
    return fn(e);
  });
}
onButton(el.play, onPlay);
onButton(el.helpBtn, openHelp);
onButton(el.helpOk, nextHelpPage);
onButton(el.mkBtn, openMarket);
onButton(el.skinBtn, () => { if (game.state.mode === 'menu') { forced = 'skin'; paintSkin(); } });
onButton(el.skinOk, () => { forced = 'menu'; });
onButton($('b-skin-back'), () => { forced = 'menu'; });
for (const b of skinTokens) {
  b.addEventListener('click', () => {
    lsSet(KEY_SKIN, b.dataset.skin);
    if (game.setSkin) game.setSkin(b.dataset.skin);
    paintSkin();
    b.classList.remove('popping'); void b.offsetWidth; b.classList.add('popping');
    if (syncMenuView() && heroPuff) {
      heroPuff.hidden = false;
      heroPuff.classList.remove('puffing'); void heroPuff.offsetWidth; heroPuff.classList.add('puffing');
    }
  });
}
onButton(el.mkClose, () => { forced = marketReturn || 'menu'; });
if (el.overMarket) onButton(el.overMarket, openMarket);
onButton(el.pause, () => game.pause());
onButton(el.resume, () => game.resume());
onButton(el.restart, () => { forced = null; game.restart(); });
onButton(el.pauseMenu, goMenu);
onButton(el.again, startRun);
onButton(el.overMenu, goMenu);
onButton(el.share, () => shareRun());
for (const b of musicButtons) onButton(b, () => { setMusicOn(!isMusicOn()); paintSound(); });
for (const b of sfxButtons) onButton(b, () => { setSfxOn(!isSfxOn()); paintSound(); });
paintSound();

// ---------- repulsor boost & hero special skill buttons ----------
function triggerHeroSpecial() {
  if (game.state.mode !== 'running' || game.halted) return;
  if (game.web && typeof game.web.tryActivate === 'function') {
    game.web.tryActivate();
  }
}

// Only a ready button spends (tryActivate decides and keeps charges on a reject); an empty tap
// explains and stays enabled; active/blocked taps do nothing.
onButton(el.web, () => {
  const route = pillTap(cache.pill);
  if (route === 'use') triggerHeroSpecial();
  else if (route === 'explain') explainEmpty();
});
function explainEmpty() {
  el.web.classList.remove('shaking');
  void el.web.offsetWidth; // restart the 180 ms shake
  el.web.classList.add('shaking');
}

onButton(el.repulsor, () => {
  if (game.repulsor && game.repulsor.available) game.repulsor.activate();
});
onButton(el.flash, () => {
  if (game.flash) game.flash.use();
});
onButton(topEl.iron, () => {
  if (game.iron && game.state.mode === 'running') game.iron.activate();
});
onButton(topEl.web, () => {
  if (pillTap(cache.pill) === 'use') triggerHeroSpecial();
  else if (pillTap(cache.pill) === 'explain') explainEmpty();
});
onButton(el.iron, () => {
  if (game.iron && game.state.mode === 'running') game.iron.activate();
});

// ---------- keyboard ----------
// Runs before input.js (capture). Outside a run, game keys must not leak into the game
// (e.g. P / Esc would resume a game that is hidden behind the menu overlay).
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'Enter', 'KeyP', 'Escape', 'KeyQ', 'KeyE', 'KeyF', 'KeyC']);
window.addEventListener('keydown', (e) => {
  if (!GAME_KEYS.has(e.code)) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const s = current;
  if (s === 'hud' || s === 'intro' || s === 'pause' || s === '') return;
  if (s === 'market' && (e.target === marketTabs.sarf || e.target === marketTabs.upgrade) && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return;
  if (s === 'help' && el.help.contains(e.target) && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return;
  if (e.repeat) { e.stopImmediatePropagation(); return; }
  e.stopImmediatePropagation();
  if (s === 'over' && !printPreview.hidden) return; // Enter activates the download link; Escape belongs to the dialog.
  if (tag === 'BUTTON') return; // native click on Enter / Space
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    if (s === 'menu') onPlay();
    else if (s === 'help') nextHelpPage();
    else if (s === 'over') startRun();
  } else if (e.code === 'Escape' && s === 'help') {
    closeHelp();
  }
}, true);

// ---------- game over / scores ----------
function recordScore(detail) {
  if (detail.id && lastResult?.runId === detail.id) return false;
  const name = getName() || 'Adsız';
  const score = Math.max(0, Math.floor(detail.score || 0));
  scores = topRecords();
  const entry = getRecords().entries.find(e => e.id === detail.id);
  lastResult = {
    runId: detail.id || null,
    name, score,
    coins: detail.coins || 0,
    distance: detail.distance || 0,
    record: score > 0 && score > (detail.bestScore ?? getRecords().bestScore),
    entry,
  };
  return true;
}

function paintOver() {
  const r = lastResult;
  if (!r) return;
  el.oScore.textContent = fmt(r.score);
  el.oCoins.textContent = fmt(r.coins);
  el.oDist.textContent = fmt(r.distance);
  el.oBest.textContent = fmt(scores.length ? scores[0].s : r.score);
  el.oRecord.hidden = !r.record;
  if ($('o-distance-best')) $('o-distance-best').textContent = `EN UZUN MESAFE ${fmt(getRecords().bestDistanceM)} m`;
  if ($('o-record-status')) $('o-record-status').textContent = recordsStatus();
  if ($('record-export')) $('record-export').value = getRecords().entries.map(recordText).join('\n\n');
  if ($('record-archive-list')) {
    $('record-archive-list').textContent = '';
    for (const entry of getRecords().entries) {
      const p = document.createElement('p'); p.textContent = recordText(entry);
      $('record-archive-list').appendChild(p);
    }
  }
  el.share.textContent = 'PAYLAŞ';
  paintLastPage(r);
  el.oList.textContent = '';
  for (let i = 0; i < CONFIG.results.recordRows; i++) {
    const li = document.createElement('li');
    const e = scores[i];
    if (e) {
      if (e.id === r.entry?.id) li.className = 'me';
      const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = String(i + 1);
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.n || 'Adsız';
      const meta = document.createElement('small'); meta.textContent = multiplierLabel(e) + (e.day ? ` · ${recordDay(e.day)} GÜNLÜK` : '');
      if (e.legacy) meta.title = 'Eski kayıtta çarpan tutulmuyordu.';
      nm.appendChild(meta);
      const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = fmt(e.s);
      li.append(rk, nm, sc);
    } else {
      li.className = 'empty';
      li.textContent = '—';
    }
    el.oList.appendChild(li);
  }
}


// ---------- 11.4 last page (tasarim/11-4-bir-kosu-daha.md B; R6 GEĞİRK!) ----------
// Every button is live from S=0; the page clock only paints numbers and fires the sound hooks once per run.
const LP = CONFIG.results.lastPage;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const runCovers = [];
events.addEventListener('coverUnlock', e => { if (e.detail.runId && e.detail.runId === game.state.runId) runCovers.push(e.detail.issue); });
events.addEventListener('start', () => { runCovers.length = 0; });
// Turkish genitive for the masthead: ASLAN'IN, AYŞE'NİN, UMUT'UN, GÜL'ÜN.
export function genitive(name) {
  const n = String(name || 'ADSIZ').toLocaleUpperCase('tr-TR'), vowels = n.match(/[AEIİOÖUÜ]/g);
  const last = vowels ? vowels[vowels.length - 1] : 'I', suffix = { A: 'I', I: 'I', E: 'İ', İ: 'İ', O: 'U', U: 'U', Ö: 'Ü', Ü: 'Ü' }[last];
  return `${n}'${/[AEIİOÖUÜ]$/.test(n) ? 'N' : ''}${suffix}N`;
}
let pageRun = null, pageStart = 0, pageFrame = 0, pageFired = 0;
const counterNodes = () => [[el.oScore, 'score'], [el.oDist, 'distance'], [el.oCoins, 'coins']];
function paintLastPage(r) {
  const result = game.result && game.result.id === r.runId ? game.result : null;
  const cause = result?.cause && DEATH_CAUSES[result.cause] ? result.cause : 'unknown';
  const variant = (result?.runsBefore || 0) % 3, name = r.name || 'Adsız';
  const daily = result?.course?.kind === 'daily' ? result.course : null; // the daily page names its frozen day
  $('lp-owner').textContent = daily ? `${genitive(name)} SAYISI · ${dottedDay(daily.day)} · PARKUR v${daily.v}` : `${genitive(name)} YENİ SAYISI`;
  $('lp-heading').textContent = daily ? 'GÜNÜN PARKURU!' : 'SON SAYFA!';
  if ($('share-fallback')) $('share-fallback').hidden = true;
  $('lp-word').textContent = DEATH_CAUSES[cause].word;
  $('lp-cause').textContent = DEATH_CAUSES[cause].copy[variant];
  $('lp-burp').hidden = false; // G2: every death ends in Venom's gulp, so every last page burps
  const closer = game.deathCloser, frame = $('lp-frame');
  if (closer?.snapshot && closer.snapshot.parentNode !== frame && frame.insertBefore) frame.insertBefore(closer.snapshot, frame.firstChild);
  $('lp-label').textContent = !closer?.snapshot || closer.snapshotFallback ? 'SON KARE ÇİZERDE KALDI.' : 'SON KARE';
  $('lp-score-label').textContent = `SKOR · TEPE ×${Math.max(1, Math.floor(result?.multiplierPeak || 1))}`;
  // Badges: start -> final fill, at most three, the rest behind «+N GÖREV».
  const row = $('lp-badge-row'), visible = result?.visibleMissions || [], extra = result?.extraMissions || [];
  row.textContent = '';
  visible.forEach((m, i) => {
    const chip = document.createElement('span'); chip.className = 'lp-chip';
    chip.style.setProperty('--start', String(Math.min(1, m.start / m.goal))); chip.style.setProperty('--end', String(Math.min(1, m.end / m.goal)));
    chip.style.setProperty('--delay', `${LP.badgeDelays[i]}ms`);
    const fill = document.createElement('i'), text = document.createElement('span');
    text.textContent = `${missionText(m.id, m.goal).toLocaleUpperCase('tr-TR')} · ${m.done || m.end >= m.goal ? 'TAMAM!' : `${fmt(m.end)} / ${fmt(m.goal)}`}`;
    chip.append(fill, text); row.appendChild(chip);
  });
  $('lp-badges-title').textContent = visible.length ? 'BU SAYIDA İLERLEDİN!' : 'BU SAYI ISINMAYDI. GÖREVLER SENİ BEKLİYOR.';
  $('lp-more').hidden = !extra.length; $('lp-more-title').textContent = `+${extra.length} GÖREV`;
  $('lp-more-list').textContent = extra.map(m => `${missionText(m.id, m.goal)} · ${fmt(m.end)} / ${fmt(m.goal)}`).join('\n');
  // Covers: the first new cover large (same R7 drawing as the album), the rest as 56px stamps.
  const issues = [...new Set(runCovers)].sort((a, b) => a - b), album = getAlbum(), cover = $('lp-cover'), extraBox = $('lp-extra');
  cover.classList.toggle('empty', !issues.length); $('lp-seal').hidden = !issues.length; extraBox.textContent = ''; extraBox.hidden = issues.length < 2;
  if (issues.length) {
    const first = COVERS[issues[0] - 1];
    $('lp-mini').innerHTML = coverArt(first.issue, { skin: coverHero(album, first.issue), name });
    $('lp-cover-title').textContent = first.title;
    $('lp-cover-reward').textContent = `KAPAK +${fmt(first.reward)} ALTIN · ALBÜMDE · SAYI #${first.issue}`;
    for (const issue of issues.slice(1, 1 + LP.extraStamps)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn cream';
      b.textContent = `#${issue} · ${COVERS[issue - 1].title} +${fmt(COVERS[issue - 1].reward)}`; onButton(b, () => openAlbum(issue)); extraBox.appendChild(b);
    }
    const more = document.createElement('button'); more.type = 'button'; more.className = 'btn yellow';
    more.textContent = `+${issues.length - 1} KAPAK`; onButton(more, () => openAlbum(issues[1])); extraBox.appendChild(more);
  } else {
    $('lp-mini').textContent = '';
    $('lp-cover-title').textContent = 'BU SAYI DA ALBÜME GİRDİ.';
    $('lp-cover-reward').textContent = `ALBÜM: ${album.unlocked.length} / 20 KAPAK`;
  }
  // Midnight: the finished run keeps its day; BİR DAHA! starts the new day's course.
  $('lp-target').textContent = $('lp-target-land').textContent = daily && localDay() !== daily.day
    ? `YENİ GÜN, YENİ PARKUR · ${dottedDay(localDay())}` : result?.target?.text || '';
  const race = daily && game.ghostRace?.lastRunId === result?.id ? raceLine(game.ghostRace.outcome) : '';
  if ($('lp-race')) { $('lp-race').textContent = race; $('lp-race').hidden = !race; }
  $('lp-status').textContent = `${race ? race + ' ' : ''}${fmt(r.score)} puan, ${fmt(r.distance)} metre, ${fmt(r.coins)} koşu altını. ${DEATH_CAUSES[cause].copy[variant]}`;
  const albumMessage = albumStatus().message;
  if (albumMessage && $('o-record-status')) $('o-record-status').textContent = [recordsStatus(), albumMessage].filter(Boolean).join(' · ');
}
// S=0 clock: numbers 220-540 / 340-660 / 460-780 ease-out, lastPagePanel at each end, burp 420, coverSlap 1120.
function openLastPage() {
  const r = lastResult; if (!r) return;
  const page = $('last-page'), first = pageRun !== r.runId;
  page.classList.toggle('lp-settled', !first);
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(pageFrame);
  if (!first) { for (const [node, key] of counterNodes()) node.textContent = fmt(r[key]); return; }
  pageRun = r.runId; pageStart = performance.now(); pageFired = 0;
  const low = reducedMotion(), venom = !$('lp-burp').hidden, cover = runCovers.length > 0, detail = { runId: r.runId };
  const tick = now => {
    if (current !== 'over' || pageRun !== r.runId) return;
    const t = now - pageStart;
    counterNodes().forEach(([node, key], i) => {
      const [a, b] = LP.counters[i], k = low ? 1 : Math.max(0, Math.min(1, (t - a) / (b - a)));
      node.textContent = fmt(Math.round(r[key] * (1 - (1 - k) ** 3)));
      if (k >= 1 && !(pageFired & (1 << i)) && (!low || i === 0)) { pageFired |= 1 << i; if (!low) emit('lastPagePanel', detail); }
    });
    if (venom && !(pageFired & 8) && t >= (low ? LP.reducedAt : LP.burpAt)) { pageFired |= 8; emit('burp', detail); }
    if (cover && !(pageFired & 16) && t >= (low ? LP.reducedAt : LP.coverAt)) { pageFired |= 16; emit('coverSlap', detail); }
    if (t < LP.coverAt + LP.coverMs || (low && t < LP.reducedAt)) pageFrame = requestAnimationFrame(tick);
  };
  tick(pageStart);
}

// ---------- 11.4 cover album (C; R1 fixed rows, R7 your hero, R8 compositions) ----------
// Twenty cards are built on the first open and only repainted afterwards; nothing is drawn during a run.
const albumCards = [];
let albumReturn = 'menu', albumOpener = null;
const kmText = m => (Math.floor(m / 100) / 10).toLocaleString('tr-TR');
export function coverProgressText(state, cover) {
  const p = coverProgress(state, cover.issue);
  if (cover.field === 'bestDistanceM' || cover.field === 'bestCleanStartM')
    return cover.goal < 2000 ? `${fmt(p)} / ${fmt(cover.goal)} m` : `${kmText(p)} / ${cover.goal / 1000} km`;
  return `${fmt(p)} / ${fmt(cover.goal)}${cover.field === 'maxSeenLap' ? ' tur' : ''}`;
}
function coverLine(state, status, c) {
  if (!state.unlocked.includes(c.issue)) return `${c.condition} · ${coverProgressText(state, c)} · +${fmt(c.reward)} ALTIN${c.id === 'snow' ? ' · Kar görünmeden tamamlanmaz.' : ''}`;
  return status.pendingRewards.includes(c.issue) ? 'BASILDI · ÖDÜL KAYDI BEKLİYOR' : `BASILDI · +${fmt(c.reward)} ALTIN`;
}
function paintAlbum() {
  const state = getAlbum(), status = albumStatus(), name = getName() || 'ADSIZ';
  $('al-owner').textContent = `${name.toLocaleUpperCase('tr-TR')} SUNAR`;
  $('al-count').textContent = `${state.unlocked.length} / 20`;
  $('al-note').textContent = status.message || 'Her sayı senin hikâyen. Kapaklar altın verir; kahramanların hepsi zaten senin!';
  if (!albumCards.length) for (const c of COVERS) {
    const b = document.createElement('button'), art = document.createElement('span'), info = document.createElement('span');
    b.type = 'button'; b.className = 'al-card'; art.className = 'al-art'; info.className = 'al-info';
    b.append(art, info); onButton(b, () => openCover(c.issue, b)); $('al-grid').appendChild(b);
    albumCards.push({ b, art, info });
  }
  COVERS.forEach((c, i) => {
    const card = albumCards[i], locked = !state.unlocked.includes(c.issue), line = coverLine(state, status, c);
    card.art.innerHTML = coverArt(c.issue, { locked, skin: coverHero(state, c.issue), name }); // every string escaped by cover-art.js
    const title = document.createElement('b'); title.textContent = `#${c.issue} · ${c.title}`;
    card.info.textContent = ''; card.info.append(title, document.createTextNode(line));
    card.b.setAttribute('aria-label', `#${c.issue} ${c.title}. ${c.condition}. ${coverProgressText(state, c)}. Ödül ${c.reward} altın. ${locked ? 'Henüz basılmadı.' : 'Basıldı.'}`);
  });
}
function openAlbum(issue = 0) {
  if (forced !== 'album') albumReturn = forced || (game.state.mode === 'over' ? 'over' : 'menu');
  forced = 'album';
  paintAlbum();
  albumCards[issue - 1]?.b.scrollIntoView?.({ block: 'center' });
}
function openCover(issue, opener) {
  const c = COVERS[issue - 1], state = getAlbum(), dialog = $('cover-dialog'), locked = !state.unlocked.includes(issue);
  albumOpener = opener;
  $('cd-art').innerHTML = coverArt(issue, { locked, skin: coverHero(state, issue), name: getName() || 'ADSIZ' });
  $('cd-title').textContent = `#${issue} · ${c.title}`;
  $('cd-condition').textContent = `${c.condition} · ${coverProgressText(state, c)}`;
  $('cd-hero').textContent = locked ? 'KAHRAMAN: HENÜZ BASILMADI' : `KAHRAMAN: ${HEROES[coverHero(state, issue)].name}`;
  $('cd-reward').textContent = coverLine(state, albumStatus(), c);
  if (dialog.showModal) { if (!dialog.open) dialog.showModal(); } else dialog.setAttribute('open', '');
  $('cd-close').focus();
}
function closeCover() {
  const dialog = $('cover-dialog');
  if (dialog.close) { if (dialog.open) dialog.close(); } else dialog.removeAttribute('open');
}
onButton($('cd-close'), closeCover);
$('cover-dialog')?.addEventListener('close', () => albumOpener?.focus?.());
$('cover-dialog')?.addEventListener('click', e => { if (e.target === e.currentTarget) closeCover(); }); // backdrop
onButton($('b-album-back'), () => { closeCover(); forced = albumReturn || 'menu'; });
onButton($('b-album-market'), () => { closeCover(); openMarket(); });
onButton($('b-album'), () => { if (game.state.mode === 'menu') openAlbum(); });
onButton($('b-over-album'), () => openAlbum());

const recordDay = day => day.split('-').reverse().join('.');
function recordText(e) {
  return `${e.n || 'Adsız'} · ${fmt(e.s)} PUAN · ${e.d === null ? 'MESAFE BU SÜRÜMDEN İTİBAREN' : `${fmt(e.d)} m`} · ${multiplierLabel(e)}`
    + (e.legacy ? '\nEski kayıtta çarpan tutulmuyordu.' : '') + (e.day ? `\n${recordDay(e.day)} · GÜNLÜK` : '');
}
if ($('b-record-select')) onButton($('b-record-select'), () => { $('record-export').focus(); $('record-export').select(); });

events.addEventListener('runFinalized', (e) => {
  if (e.detail.result.status !== 'finished') return;
  if (recordScore(e.detail.result) && lastResult.record) emit('newRecord', { score: lastResult.score });
});
events.addEventListener('gameover', (e) => {
  if (recordScore(game.result || e.detail || {}) && lastResult.record) emit('newRecord', { score: lastResult.score });
  paintOver();
  overAt = performance.now() + (game.deathCloser ? 0 : OVER_DELAY_MS);
});
events.addEventListener('start', () => { if (getName().toLowerCase() === 'demet') heartRain(); forced = null; overAt = Infinity; resetHudCache(); giftArmed = true; giftLeft = stripLeft = 0; });

// ---------- share ----------
let shareTimer = 0;
function flashShare(text) {
  el.share.textContent = text;
  clearTimeout(shareTimer);
  shareTimer = setTimeout(() => { el.share.textContent = 'PAYLAŞ'; }, 2500);
}
// ---------- 11.4 daily course: Daily Bugle panel (R9), start, 5-line share ----------
const MONTHS = ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ', 'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK'];
const dayParts = day => day.split('-').map(Number);
export const dottedDay = day => day.split('-').reverse().join('.');
export const writtenDay = day => { const [y, m, d] = dayParts(day); return `${d} ${MONTHS[m - 1]} ${y}`; };
// R9: the sub-headline is HEADLINES.generic[local day number % length], {N} = the player's name.
export function bugleHeadline(day, name) {
  const [y, m, d] = dayParts(day), list = HEADLINES.generic;
  return list[(Date.UTC(y, m - 1, d) / 86400000) % list.length][1].replaceAll('{N}', String(name || 'ADSIZ').toLocaleUpperCase('tr-TR'));
}
export function dailyShareText(result, name, link = '') {
  return ['ÖRÜMCEK KOŞUSU · GÜNÜN PARKURU', `${dottedDay(result.course.day)} · Parkur v${result.course.v}`,
    `${cleanName(name) || 'Adsız'}: ${fmt(result.score)} puan · ${fmt(result.distance)} m · tepe ×${Math.max(1, Math.floor(result.multiplierPeak || 1))}`,
    'Aynı yolu koş, sayını yaz!', 'Çarpan ve güçler kişisel; mesafeyi de karşılaştır.',
    ...(link ? ['Hayaletimle yarış: ' + link] : [])].join('\n');
}
// 14: the just-finished daily run as a race link ('' when there is none)
const pageBase = () => location.href.split('#')[0];
function raceLink(result) {
  const g = game.ghostRace;
  return result?.course?.kind === 'daily' && g?.lastRunId === result.id ? ghostLink(g.lastCode, pageBase()) : '';
}
let dailyReturn = 'menu';
function paintDaily() {
  const day = localDay(), today = getDaily().days[day], name = getName() || 'ADSIZ';
  $('dl-date').textContent = `${writtenDay(day)} · PARKUR v1`;
  $('dl-sub').textContent = bugleHeadline(day, name);
  $('dl-score').textContent = today?.bestScore ? fmt(today.bestScore.s) : '—';
  $('dl-peak').textContent = today?.bestScore ? `TEPE ×${today.bestScore.m}` : 'HENÜZ KOŞU YOK';
  $('dl-distance').textContent = today?.bestDistance ? `${fmt(today.bestDistance.d)} m` : '—';
  $('dl-status').textContent = dailyStatus() || 'Sınırsız deneme · ayrı günlük rekor.';
  const rival = game.ghostRace?.rivalFor(day), ghostLine = $('dl-ghost');
  if (ghostLine) {
    ghostLine.textContent = linkNote || (rival ? (rival.own ? `HAYALETİNLE YARIŞ: BUGÜNKÜ EN UZUN KOŞUN ${fmt(rival.d)} m.`
      : `${rival.name} SENİ ÇAĞIRDI: HAYALETİ ${fmt(rival.d)} m KOŞTU. GEÇEBİLİR MİSİN?`) : '');
    ghostLine.hidden = !ghostLine.textContent;
  }
}
// 14: a friend's race link (#g=...). Today's opens the daily page against their ghost; another
// day's is only explained (its course is gone) and today's course is offered instead.
let linkNote = '';
function readRaceLink() {
  const code = linkCode(location.hash);
  if (!code || !game.ready || !game.ghostRace) return;
  try { history.replaceState(null, '', pageBase()); } catch { /* the hash just stays */ }
  const r = game.ghostRace.acceptLink(code);
  linkNote = r.ok ? '' : r.reason === 'stale'
    ? `${r.name || 'ARKADAŞIN'} ${dottedDay(r.day)} PARKURUNDAN ÇAĞIRDI; O GÜNÜN YOLU KAPANDI. BUGÜNÜN PARKURUNU KOŞ, LİNKİNİ SEN GÖNDER!`
    : 'YARIŞ LİNKİ OKUNAMADI (EKSİK KOPYALANMIŞ OLABİLİR). BUGÜNÜN PARKURU HAZIR.';
  if (game.state.mode === 'menu') openDaily();
}
events.addEventListener('ready', readRaceLink);
window.addEventListener('hashchange', readRaceLink); // a link opened in the tab that already runs the game
function openDaily() {
  if (game.state.mode !== 'menu') return;
  dailyReturn = forced || 'menu'; forced = 'daily'; paintDaily();
  $('dl-head').focus?.();
}
function startDaily() {
  if (game.state.mode === 'running') return;
  linkNote = '';
  if (!getName()) { forced = 'menu'; onPlay(); return; } // the existing name validation shows the shake
  lsSet(KEY_NAME, getName());
  forced = null; overAt = Infinity;
  if (game.setMenuView) game.setMenuView(null);
  if (game.state.mode === 'menu') game.start({ course: { kind: 'daily' } }); else game.restart({ course: { kind: 'daily' } });
}
function paintDailyTile() {
  const tile = $('b-daily'); if (!tile) return;
  const [, m, d] = dayParts(localDay());
  tile.querySelector('small').textContent = `${d} ${MONTHS[m - 1]} · AYNI YOL!`;
}
onButton($('b-daily'), openDaily);
onButton($('b-daily-run'), startDaily);
onButton($('b-daily-back'), () => { forced = dailyReturn || 'menu'; });
const printPreview = $('share-preview'), printImage = $('share-image'), printDownload = $('share-download');
function closePrintPreview() {
  if (printPreview.open) printPreview.close();
  printPreview.hidden = true;
  printImage.removeAttribute('src'); printDownload.removeAttribute('href');
}
printPreview.addEventListener('close', () => { closePrintPreview(); el.share.focus?.(); });
onButton($('share-close'), closePrintPreview);
// 14: the image alone cannot carry the race link: copy the share text (link included) next to it
const printLink = $('share-link');
if (printLink) onButton(printLink, async () => {
  try { await navigator.clipboard.writeText(printLink.dataset.text || ''); printLink.textContent = 'LİNK KOPYALANDI!'; }
  catch { printLink.textContent = 'KOPYALANAMADI'; }
  setTimeout(() => { printLink.textContent = 'YARIŞ LİNKİNİ KOPYALA'; }, 2500);
});

async function shareRun() {
  const r = lastResult, result = game.result && game.result.id === r?.runId ? game.result : null;
  if (!r || el.share.disabled) return;
  const origin = current;
  const daily = result?.course?.kind === 'daily';
  const title = daily ? 'Örümcek Koşusu · Günün Parkuru' : 'Örümcek Koşusu';
  const name = r.name;
  const link = raceLink(result);
  const text = daily ? dailyShareText(result, name, link) : `Örümcek Koşusu'nda ${fmt(r.score)} puan yaptım! Beni geçebilir misin? — ${name}`;
  let card;
  try { card = printShareCard({ ...(result || r), name }); } catch { /* Text edition if the canvas cannot export. */ }
  if (card) {
    try {
      if (card.file && navigator.share && navigator.canShare?.({ files: [card.file] })) {
        el.share.disabled = true;
        await navigator.share(link ? { files: [card.file], title, text } : { files: [card.file], title });
        return;
      }
    } catch (error) {
      if (error?.name === 'AbortError' || game.state.mode !== 'over' || r !== lastResult || current !== origin) return;
    } finally { el.share.disabled = false; }
    printImage.src = printDownload.href = card.url;
    printImage.alt = `${name} · ${HEROES[result?.skin]?.name || 'SPIDER-MAN'} · ${fmt(r.score)} puan · ${fmt(r.distance)} m${daily ? ' · ' + dottedDay(result.course.day) : ''}`;
    printDownload.download = card.filename;
    if (printLink) { printLink.hidden = !link; printLink.dataset.text = text; }
    printPreview.hidden = false;
    printPreview.showModal?.(); printDownload.focus();
    return;
  }
  const say = msg => { $('lp-status').textContent = msg; flashShare(msg === 'METİN KOPYALANDI!' ? 'KOPYALANDI!' : 'PAYLAŞ'); };
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
    await navigator.clipboard.writeText(text); say('METİN KOPYALANDI!');
  } catch {
    const box = $('share-fallback'), area = $('share-text');
    box.hidden = false; area.value = text; area.focus?.(); area.select?.();
    say('PAYLAŞIM AÇILMADI. METNİ KOPYALAYABİLİRSİN.');
  }
}
onButton($('b-share-select'), () => { $('share-text').focus?.(); $('share-text').select?.(); });
// ---------- pause when the page is hidden ----------
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state.mode === 'running') game.pause();
});
window.addEventListener('pagehide', () => {
  if (game.state.mode === 'running') game.pause();
});

// ---------- HUD ----------

function resetHudCache() {
  cache.score = cache.coins = cache.mult = cache.ironN = cache.ironSec = cache.pCharges = cache.pCap = cache.pSec = -1;
  cache.ironShow = cache.ironOn = cache.multGold = null;
  cache.pill = cache.pActive = cache.pZip = cache.pLocked = cache.gift = cache.strip = cache.heroSkin = null;
  webClock.q = ironClock.q = -1;
  ironRing.max = 1; ironRing.prev = 0;
  topCache.web = topCache.ironN = topCache.barScale = -1;
  topCache.heroSkin = topCache.ironShow = topCache.hint = topCache.low = null;
  prevIronTime = 0;
  for (const g of timers) { g.max = 1; g.prev = 0; g.k = 0; g.show = null; g.q = -1; g.low = null; g.sec = -1; }
}

function updateTimer(g, t) {
  const active = t > 0;
  if (active && g.prev <= 0) g.max = t;
  if (t > g.max) g.max = t;
  g.prev = t;
  if (active !== g.show) { g.show = active; g.box.hidden = !active; }
  if (!active) return;
  const k = Math.min(1, Math.max(0, t / g.max));
  const q = Math.round(k * 200) / 200;
  if (q !== g.q) { g.q = q; g.fill.style.transform = `scaleX(${q})`; }
  const low = k < 0.2;
  if (low !== g.low) { g.low = low; g.box.classList.toggle('low', low); }
}

function updateTopHud(st) {
  const skin = game.skin || 'spider';
  const isHero = HERO_SKINS.includes(skin);

  // Karakter skin değiştiğinde Hero Skill göstergesini güncelle (1 slot veya 3 slot)
  if (skin !== topCache.heroSkin) {
    topCache.heroSkin = skin;
    topCache.web = -1; // slotların durumunu güncellemeye zorla

    if (topEl.web) {
      topEl.web.classList.remove(...HERO_SKINS);
      if (isHero) topEl.web.classList.add(skin);
    }

    if (topEl.webLbl) {
      if (skin === 'hulk') topEl.webLbl.textContent = 'HULK SMASH';
      else if (skin === 'cap') topEl.webLbl.textContent = 'SHIELD SURF';
      else if (skin === 'miles') topEl.webLbl.textContent = 'VENOM BLAST';
      else if (skin === 'kitty') topEl.webLbl.textContent = 'UÇAN KALP';
      else if (skin === 'batman') topEl.webLbl.textContent = 'GECE PELERİNİ';
      else if (skin === 'raimi') topEl.webLbl.textContent = 'MANCINIK AĞ';
      else if (skin === 'ironman') topEl.webLbl.textContent = 'UNIBEAM';
      else if (skin === 'panther') topEl.webLbl.textContent = 'VİBRANYUM ŞOK';
      else topEl.webLbl.textContent = 'AĞ';
    }

    if (topEl.webHint) {
      topEl.webHint.textContent = coarse ? 'DOKUN' : 'E';
    }

    if (topEl.webSlots) {
      if (skin === 'hulk') {
        topEl.webSlots.innerHTML = '<i class="slot"><span class="hero-ico">👊</span></i>';
      } else if (skin === 'cap') {
        topEl.webSlots.innerHTML = '<i class="slot"><span class="hero-ico">🛡️</span></i>';
      } else if (skin === 'miles') {
        topEl.webSlots.innerHTML = '<i class="slot"><span class="hero-ico">⚡</span></i>';
      } else if (skin === 'kitty') {
        topEl.webSlots.innerHTML = `<i class="slot"><span class="hero-ico">${HEART_SVG_ICON}</span></i>`;
      } else if (skin === 'batman') {
        topEl.webSlots.innerHTML = `<i class="slot"><span class="hero-ico">${BAT_SVG_ICON}</span></i>`;
      } else if (skin === 'raimi') {
        topEl.webSlots.innerHTML = `<i class="slot"><span class="hero-ico">${SLINGSHOT_SVG_ICON}</span></i>` +
                               `<i class="slot"><span class="hero-ico">${SLINGSHOT_SVG_ICON}</span></i>`;
      } else if (skin === 'ironman') {
        topEl.webSlots.innerHTML = `<i class="slot"><span class="hero-ico">${UNIBEAM_SVG_ICON}</span></i>`;
      } else if (skin === 'panther') {
        topEl.webSlots.innerHTML = `<i class="slot"><span class="hero-ico">${VIBRANIUM_SVG_ICON}</span></i>`;
      } else {
        topEl.webSlots.innerHTML = '<i class="slot"><svg><use href="#i-web"/></svg></i>' +
                               '<i class="slot"><svg><use href="#i-web"/></svg></i>' +
                               '<i class="slot"><svg><use href="#i-web"/></svg></i>';
      }
    }
  }

  // Hero Skill şarj slotlarını güncelle
  if (st.webCharges !== topCache.web) {
    topCache.web = st.webCharges;
    const currentSlots = topEl.webSlots ? Array.from(topEl.webSlots.querySelectorAll('.slot')) : [];
    if (skin === 'raimi') {
      if (currentSlots[0]) currentSlots[0].classList.toggle('on', st.webCharges >= 1);
      if (currentSlots[1]) currentSlots[1].classList.toggle('on', st.webCharges >= 2);
    } else if (isHero) {
      if (currentSlots[0]) currentSlots[0].classList.toggle('on', st.webCharges >= 1);
    } else {
      for (let i = 0; i < currentSlots.length; i++) {
        currentSlots[i].classList.toggle('on', i < st.webCharges);
      }
    }
  }

  // Iron Spider rozeti (h-iron): TÜM karakterler için Iron Spider çekirdek sayısını gösterir
  const n = st.ironCount | 0;
  const ironActive = Boolean(st.ironTime > 0);
  const showIron = n > 0 || ironActive;
  if (showIron !== topCache.ironShow) { topCache.ironShow = showIron; topEl.iron.hidden = !showIron; }
  if (n !== topCache.ironN) { topCache.ironN = n; topEl.ironN.textContent = String(n); }
  const hintOn = n > 0 && !ironActive;
  if (hintOn !== topCache.hint) { topCache.hint = hintOn; topEl.ironHint.hidden = !hintOn; }

  // Süre çubuğu (Hero Special yeteneği veya Iron Spider için)
  const heroSpecActive = Boolean(game.web?.heroSpecials?.active || game.heroSpecials?.active);
  const ironSuitActive = Boolean(st.ironTime > 0);

  if (heroSpecActive) {
    const hs = game.web?.heroSpecials || game.heroSpecials;
    const mode = hs.mode || skin;
    const cfg = hs.getHeroConfig(mode);
    if (topEl.ironLbl) topEl.ironLbl.textContent = cfg ? cfg.label : 'ÖZEL YETENEK';
    if (topEl.ironBar) {
      topEl.ironBar.hidden = false;
      topEl.ironBar.classList.remove(...HERO_SKINS);
      topEl.ironBar.classList.add(mode);
      const k = Math.min(1, Math.max(0, hs.timeRemaining / (hs.maxTime || 1)));
      const q = Math.round(k * 200) / 200;
      if (q !== topCache.barScale) { topCache.barScale = q; topEl.ironFill.style.transform = `scaleX(${q})`; }
      const low = k < 0.2;
      if (low !== topCache.low) { topCache.low = low; topEl.ironBar.classList.toggle('low', low); }
    }
  } else if (ironSuitActive) {
    const t = st.ironTime || 0;
    if (t > 0 && prevIronTime <= 0) ironMax = t;
    if (t > ironMax) ironMax = t;
    prevIronTime = t;

    if (topEl.ironLbl) topEl.ironLbl.textContent = 'IRON SPIDER';
    if (topEl.ironBar) {
      topEl.ironBar.hidden = false;
      topEl.ironBar.classList.remove(...HERO_SKINS);
      const k = Math.min(1, Math.max(0, t / (ironMax || 1)));
      const q = Math.round(k * 200) / 200;
      if (q !== topCache.barScale) { topCache.barScale = q; topEl.ironFill.style.transform = `scaleX(${q})`; }
      const low = k < 0.2;
      if (low !== topCache.low) { topCache.low = low; topEl.ironBar.classList.toggle('low', low); }
    }
  } else {
    prevIronTime = 0;
    if (topEl.ironBar) {
      topEl.ironBar.hidden = true;
      topEl.ironBar.classList.remove(...HERO_SKINS);
    }
  }

}

const ghostCue = $('ghost-cue');
function updateHud(dtMs = 0) {
  const st = game.state;
  if (st.score !== cache.score) { cache.score = st.score; el.score.textContent = fmt(st.score); }
  if (st.coins !== cache.coins) { cache.coins = st.coins; el.coins.textContent = fmt(st.coins); }

  // Çarpan rozeti: x1 iken gizli, değişince zıplar, 2x çarpan açıkken altın parlar
  const mult = Math.round(st.multiplier || 1);
  if (mult !== cache.mult) {
    cache.mult = mult;
    el.mult.hidden = mult <= 1;
    el.mult.textContent = 'x' + mult;
    el.mult.classList.remove('pop');
    void el.mult.offsetWidth; // restart the pop animation
    el.mult.classList.add('pop');
  }
  const gold = game.mult.factor === 2;
  if (gold !== cache.multGold) { cache.multGold = gold; el.mult.classList.toggle('gold', gold); }

  updateTopHud(st);
  // 14 ghost race cue: its own small element below the top HUD, never part of it
  const cue = st.mode === 'running' && !st.runClosing ? game.ghostRace?.cue || '' : '';
  if (cue !== cache.ghostCue && ghostCue) { cache.ghostCue = cue; ghostCue.textContent = cue; ghostCue.hidden = !cue; }

  // Yetenek düğmesi: gerçek durum (aktif > birazdan > boş > hazır); UI game.state'e yazmaz
  const skin = game.skin || 'spider';
  const hs = game.web && game.web.heroSpecials;
  const pl = game.player || {};
  const pin = pillIn;
  pin.skin = skin;
  pin.active = Boolean(hs && hs.active);
  pin.zipping = Boolean(game.web && game.web.zipping);
  pin.locked = Boolean(game.halted || pl.controlsLocked || pl.verticalLocked);
  pin.charges = st.webCharges | 0;
  pin.cap = game.web && game.web.getMaxCharges ? game.web.getMaxCharges() : 3;
  pin.remaining = pin.active ? hs.timeRemaining : 0;
  const sec = Math.ceil(Math.max(0, pin.remaining || 0));
  if (skin !== cache.heroSkin) {
    cache.heroSkin = skin;
    cache.pill = null;
    if (el.web) { el.web.classList.remove(...GIFT_SKINS); if (GIFT_SKINS.includes(skin)) el.web.classList.add(skin); el.web.classList.toggle('costume', !GIFT_SKINS.includes(skin)); }
    if (el.webSlots) el.webSlots.innerHTML = HERO_ICON[skin] || '<svg class="svg-ico"><use href="#i-web"/></svg>';
  }
  if (cache.pill === null || pin.active !== cache.pActive || pin.zipping !== cache.pZip || pin.locked !== cache.pLocked
    || pin.charges !== cache.pCharges || pin.cap !== cache.pCap || sec !== cache.pSec) {
    cache.pActive = pin.active; cache.pZip = pin.zipping; cache.pLocked = pin.locked;
    cache.pCharges = pin.charges; cache.pCap = pin.cap; cache.pSec = sec;
    const v = pillView(pin);
    if (v.state !== cache.pill) {
      if (el.web) { el.web.classList.remove('ready', 'empty', 'active', 'blocked'); el.web.classList.add(v.state); }
      if (v.state !== 'ready') giftLeft = 0; // the gift promise ends once the charge is used
      cache.pill = v.state;
    }
    if (el.webLbl) el.webLbl.textContent = v.short;
    if (el.webHint) el.webHint.textContent = v.count;
    if (el.web) el.web.setAttribute('aria-label', v.aria);
  }
  if (pin.active) setClock(webClock, hs.timeRemaining / (hs.maxTime || 1));
  // first-run gift sticker / claimed strip: 4000 ms of playable run time, after the intro
  if (giftArmed) {
    giftArmed = false;
    giftLeft = st.heroGift === skin ? GIFT_MS : 0;
    stripLeft = giftLeft ? 0 : GIFT_MS;
    if (el.giftUsed) el.giftUsed.textContent = GIFT_SKINS.includes(skin) ? 'Hediyeni kullandın · Kartuş ya da market.' : 'Kostüm · ortak ağ · hediye verilmez';
  }
  const live = st.mode === 'running' && !st.intro;
  const playMs = Math.min(dtMs, 100); // a long frame (tab return) never eats the whole gift window
  if (live) { giftLeft = Math.max(0, giftLeft - playMs); stripLeft = Math.max(0, stripLeft - playMs); }
  const showGift = giftLeft > 0 && cache.pill === 'ready';
  if (showGift !== cache.gift && el.gift) { cache.gift = showGift; el.gift.hidden = !showGift; }
  const showStrip = stripLeft > 0 && cache.pill === 'empty';
  if (showStrip !== cache.strip && el.giftUsed) { cache.strip = showStrip; el.giftUsed.hidden = !showStrip; }

  // Zırh çekirdeği (h-iron): sayaç tüm karakterlerde, takım süresi kendi halkasında (yetenekle aynı anda)
  const n = st.ironCount | 0;
  const ironActive = Boolean(st.ironTime > 0);
  const showIron = n > 0 || ironActive;
  if (showIron !== cache.ironShow) { cache.ironShow = showIron; el.iron.hidden = !showIron; }
  const ironSec = ironActive ? Math.ceil(st.ironTime) : 0;
  if (n !== cache.ironN || ironSec !== cache.ironSec) {
    cache.ironN = n; cache.ironSec = ironSec;
    el.ironN.textContent = String(n);
    el.iron.setAttribute('aria-label', ironActive ? `Zırh aktif, ${ironSec} saniye kaldı, ${n} çekirdek` : `Zırh, ${n} çekirdek`);
  }
  if (ironActive !== cache.ironOn) { cache.ironOn = ironActive; el.iron.classList.toggle('active', ironActive); }
  const ironK = timerFraction(ironRing, st.ironTime || 0);
  if (ironK) setClock(ironClock, ironK);

  for (const g of timers) updateTimer(g, st[g.key] || 0);

  // Repulsor boost button (Iron Man fly skill)
  if (el.repulsor && game.repulsor) {
    const rep = game.repulsor;
    const wl = rep.windowLeft;
    const shouldShow = rep.available; // includes the bought jet-start stock
    if (shouldShow !== cache.repulsorShow) {
      cache.repulsorShow = shouldShow;
      el.repulsor.hidden = !shouldShow;
    }
    if (shouldShow) {
      const txt = Math.ceil(wl) + 's';
      if (txt !== cache.repulsorText) {
        cache.repulsorText = txt;
        el.repulsorTimer.textContent = txt;
        el.repulsor.setAttribute('aria-label', `Jet, ${Math.ceil(wl)} saniye`);
      }
      el.repulsor.classList.toggle('low', wl < 3);
    }
  }

  // Flaş Fotoğraf button (start-of-run score boost; the C key does the same)
  if (el.flash && game.flash) {
    const fl = game.flash;
    const wl = fl.windowLeft;
    const shouldShow = fl.available;
    if (shouldShow !== cache.flashShow) {
      cache.flashShow = shouldShow;
      el.flash.hidden = !shouldShow;
    }
    if (shouldShow) {
      const txt = Math.ceil(wl) + 's · ' + fl.count;
      if (txt !== cache.flashText) {
        cache.flashText = txt;
        el.flashTimer.textContent = txt;
        el.flash.setAttribute('aria-label', `Flaş, ${Math.ceil(wl)} saniye, ${fl.count} kullanım`);
      }
      el.flash.classList.toggle('low', wl < 3);
    }
  }
}

// ---------- frame loop ----------
// the loader stays until game.ready (src/warmup.js: shaders compiled, textures uploaded)
function hideLoader() {
  const l = document.getElementById('loading');
  if (!l) return;
  performance.mark('spidey-ready');
  l.classList.add('done');
  setTimeout(() => l.remove(), 400);
}

let loaderHidden = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (!loaderHidden && game.ready) { loaderHidden = true; hideLoader(); }
  showScreen(wantScreen(now));
  const st = game.state;
  obState.visible = !document.hidden;
  obState.running = st.mode === 'running';
  obState.intro = Boolean(st.intro);
  obState.halted = Boolean(game.halted);
  adaptFrame();
  narrator.update(Math.min(Math.max(0, now - lastHudAt), 100), obState);
  paintCaption();
  if (current === 'hud') updateHud(now - lastHudAt);
  lastHudAt = now;
}
requestAnimationFrame(frame);
