// shop.js — coins banked across runs and the skill upgrades bought with them.
// Saved in localStorage (SAVE_KEY); every storage access is guarded, a broken save = defaults.

import { events } from './events.js';
import { CONFIG } from './config.js';
import { pendingRun, runNumber, validRunId } from './run-results.js';
import { giftEligible, readGifts, GIFT_KEY, GIFT_SKINS } from './ui-onboarding.js';

const SAVE_KEY = 'orumcek_kosusu_save';
const IRON_PRIMARY_KEY = (CONFIG && CONFIG.iron && CONFIG.iron.storageKey) || 'spidey.iron';
const IRON_FALLBACK_KEY = 'orumcek_kosusu_iron_count';
const IRON_DURATION = (CONFIG && CONFIG.iron && CONFIG.iron.duration) || 12;

export const SKILL_UPGRADE_CONFIG = {
  magnet:      { name: 'Mıknatıs',            baseDuration: 5,  stepDuration: 0.2, baseCost: 50,  costMultiplier: 1.35, maxLevel: 25 },
  spiderSense: { name: 'Örümcek Hissi',       baseDuration: 5,  stepDuration: 0.2, baseCost: 50,  costMultiplier: 1.35, maxLevel: 25 },
  ironSpider:  { name: 'Iron Spider Zırhı',   baseDuration: IRON_DURATION, stepDuration: 0.5, baseCost: 100, costMultiplier: 1.4,  maxLevel: 20 },
  heroSpecial: { name: 'Özel Kahraman Gücü',  baseDuration: 6,  stepDuration: 0.5, baseCost: 120, costMultiplier: 1.4,  maxLevel: 20 },
  bugle:       { name: 'Bugle Manşeti',       baseDuration: CONFIG.bugle.duration,  stepDuration: 0.25, baseCost: 80,  costMultiplier: 1.5,  maxLevel: 12 },
  spring:      { name: 'Örümcek Yayı',        baseDuration: CONFIG.spring.duration, stepDuration: 0.3,  baseCost: 60,  costMultiplier: 1.35, maxLevel: 20 },
  swing:       { name: 'Ağ Salınışı',         baseDuration: CONFIG.swing.duration,  stepDuration: 0.25, baseCost: 120, costMultiplier: 1.45, maxLevel: 16 },
  decoy:       { name: 'Ağ Kuklası',          baseDuration: CONFIG.decoy.duration,  stepDuration: 0.5,  baseCost: 60,  costMultiplier: 1.35, maxLevel: 20 },
  wall:        { name: 'Duvar Koşusu',        baseDuration: CONFIG.wall.duration,   stepDuration: 0.2,  baseCost: 120, costMultiplier: 1.45, maxLevel: 15 },
  tracer:      { name: 'Örümcek İzi',         baseDuration: CONFIG.tracer.duration, stepDuration: 0.25, baseCost: 80,  costMultiplier: 1.4,  maxLevel: 20 },
};

export const CONSUMABLE_ITEMS = {
  ironCore:   { name: 'Iron Spider Kullanım Hakkı', desc: '+1 Zırh Çekirdeği (Space / Çift dokun)', cost: 100, maxCount: (CONFIG && CONFIG.iron && CONFIG.iron.maxCount) || 5 },
  heroCharge: { name: 'Kahraman Şarjı / Ağ',        desc: '+1 Özel Yetenek / Ağ Şarjı [E]',        cost: 75,  maxCount: 1 },
  jetStart:   { name: 'Iron Man Jet Başlangıcı',    desc: 'Koşu başında 2000 m uçuş (ilk 7 sn, HUD butonu)', cost: 400, maxCount: 3 },
  flashBooster: { name: 'Flaş Fotoğraf', desc: 'Koşu başında çarpana +5 / +6 / +7 (ilk 7 sn, en fazla 3)', cost: 300, maxCount: 9 },
};

function defaults() {
  return {
    totalCoins: 250,
    upgrades: { magnet: 0, spiderSense: 0, ironSpider: 0, heroSpecial: 0, bugle: 0, spring: 0, swing: 0, decoy: 0, wall: 0, tracer: 0 },
    bankedHeroCharge: 0,
    jetStarts: 0,
    flashBoosters: 0,
    lastRunCreditId: null,
    coverPaid: [],
  };
}

let savedRaw = {};
let walletReadable = true;
function load(source) {
  const d = defaults();
  let raw = source;
  if (source === undefined) try { raw = localStorage.getItem(SAVE_KEY); }
  catch { walletReadable = false; return d; }
  try {
    const saved = source === undefined ? JSON.parse(raw) : source;
    if (saved && !Array.isArray(saved) && typeof saved === 'object') savedRaw = saved;
    d.lastRunCreditId = validRunId(saved?.lastRunCreditId) ? saved.lastRunCreditId : null;
    if (Array.isArray(saved?.coverPaid)) d.coverPaid = CONFIG.album.covers.map(c => c[0]).filter(id => saved.coverPaid.includes(id));
    const coins = Number(saved?.totalCoins);
    if (Number.isFinite(coins) && coins >= 0) d.totalCoins = coins;
    const heroCharge = Number(saved?.bankedHeroCharge);
    if (Number.isFinite(heroCharge) && heroCharge >= 0) d.bankedHeroCharge = Math.floor(heroCharge);
    const jetStarts = Number(saved?.jetStarts);
    if (Number.isInteger(jetStarts) && jetStarts >= 0 && jetStarts <= CONSUMABLE_ITEMS.jetStart.maxCount) d.jetStarts = jetStarts;
    const flashBoosters = Number(saved?.flashBoosters);
    if (Number.isInteger(flashBoosters) && flashBoosters >= 0 && flashBoosters <= CONSUMABLE_ITEMS.flashBooster.maxCount) d.flashBoosters = flashBoosters;
    for (const key of Object.keys(SKILL_UPGRADE_CONFIG)) {
      const lv = Number(saved?.upgrades?.[key]);
      if (Number.isInteger(lv) && lv >= 0 && lv <= SKILL_UPGRADE_CONFIG[key].maxLevel) {
        d.upgrades[key] = lv;
      }
    }
  } catch (e) { /* no save, or broken: defaults */ }
  return d;
}

const data = load();
let durableCoverPaid = data.coverPaid.slice(), writeFailed = false;
const giftClaims = readGifts(typeof localStorage !== 'undefined' ? localStorage : null);

function save() {
  // shortcut: unreadable startup wallet stays in RAM, reload after storage access returns.
  if (!walletReadable) { writeFailed = true; return false; }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...savedRaw, ...data }));
    durableCoverPaid = data.coverPaid.slice();
    writeFailed = false;
    return true;
  } catch (e) { writeFailed = true; return false; }
}

export function getCoverLedger() {
  return { paid: data.coverPaid.slice(), durable: durableCoverPaid.slice(), writeFailed };
}

export function creditCover(issue, reward) {
  const cover = CONFIG.album.covers.find(c => c[0] === issue);
  if (!cover || reward !== cover[3]) return false;
  // Re-read before credit: a second tab may already have paid this issue or bought an upgrade.
  if (!writeFailed) try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw && !Array.isArray(raw) && typeof raw === 'object') {
      const paid = data.coverPaid;
      Object.assign(data, load(raw));
      durableCoverPaid = data.coverPaid.slice();
      data.coverPaid = CONFIG.album.covers.map(c => c[0]).filter(id => paid.includes(id) || data.coverPaid.includes(id));
    }
  } catch { /* keep the current session wallet */ }
  if (data.coverPaid.includes(issue)) { save(); return false; }
  data.totalCoins = Math.min(Number.MAX_SAFE_INTEGER, data.totalCoins + reward);
  data.coverPaid.push(issue);
  save(); // wallet and paid ledger are one atomic localStorage write, also on retry
  return true;
}

export function creditRun(id, coins) {
  if (!validRunId(id)) return false;
  // A single active run and monotone IDs also reject an older recovered intent.
  if (data.lastRunCreditId === id || (id.startsWith('v1:') && data.lastRunCreditId?.startsWith('v1:')
    && Number(id.slice(3)) <= Number(data.lastRunCreditId.slice(3)))) { save(); return false; }
  data.totalCoins = Math.min(Number.MAX_SAFE_INTEGER, data.totalCoins + runNumber(coins));
  data.lastRunCreditId = id;
  save();
  return true;
}

const recovered = pendingRun();
if (recovered) creditRun(recovered.id, recovered.coins);
let finalizedId = null;
events.addEventListener('runFinalized', e => {
  if (!validRunId(e.detail?.runId) || e.detail?.result?.id !== e.detail.runId
    || !['finished', 'abandoned'].includes(e.detail.result.status)) return;
  finalizedId = e.detail.runId;
  creditRun(finalizedId, e.detail.result?.coins);
});

export function getPlayerData() {
  return {
    totalCoins: data.totalCoins,
    upgrades: { ...data.upgrades },
    bankedHeroCharge: data.bankedHeroCharge || 0,
    jetStarts: data.jetStarts || 0,
    flashBoosters: data.flashBoosters || 0,
    ironCount: getIronCoreCount(),
  };
}

export function getUpgradeCost(key) {
  const c = SKILL_UPGRADE_CONFIG[key];
  if (!c) return 0;
  const lv = data.upgrades[key] || 0;
  return Math.floor(c.baseCost * c.costMultiplier ** lv);
}

export function getEffectiveSkillDuration(key) {
  const c = SKILL_UPGRADE_CONFIG[key];
  if (!c) return 5;
  const lv = data.upgrades[key] || 0;
  return Math.round((c.baseDuration + lv * c.stepDuration) * 100) / 100;
}

// Bonus only: hero bases live in their own skill files, so the level is validated here once
// (load() already rejected NaN / negative / above maxLevel) instead of re-reading raw JSON.
export function getUpgradeBonus(key) {
  const c = SKILL_UPGRADE_CONFIG[key];
  if (!c) return 0;
  return (data.upgrades[key] || 0) * c.stepDuration;
}

export function buyUpgrade(key) {
  const c = SKILL_UPGRADE_CONFIG[key];
  if (!c || (data.upgrades[key] || 0) >= c.maxLevel) return false;
  const cost = getUpgradeCost(key);
  if (data.totalCoins < cost) return false;
  data.totalCoins -= cost;
  data.upgrades[key] = (data.upgrades[key] || 0) + 1;
  save();
  return true;
}

export function getIronCoreCount() {
  let count = 0;
  try {
    const raw = localStorage.getItem(IRON_PRIMARY_KEY) || localStorage.getItem(IRON_FALLBACK_KEY);
    const n = parseInt(raw, 10);
    if (Number.isFinite(n) && n >= 0) count = n;
  } catch (e) {}
  if (typeof window !== 'undefined' && window.game?.state && Number.isFinite(window.game.state.ironCount)) {
    count = Math.max(count, window.game.state.ironCount);
  }
  const max = CONSUMABLE_ITEMS.ironCore.maxCount || 5;
  return Math.min(max, count);
}

export function buyIronCore() {
  const item = CONSUMABLE_ITEMS.ironCore;
  if (!item || data.totalCoins < item.cost) return false;
  const max = item.maxCount || 5;
  let cur = getIronCoreCount();
  if (cur >= max) return false;
  data.totalCoins -= item.cost;
  cur = Math.min(max, cur + 1);
  try {
    localStorage.setItem(IRON_PRIMARY_KEY, String(cur));
    localStorage.setItem(IRON_FALLBACK_KEY, String(cur));
  } catch (e) {}
  if (typeof window !== 'undefined' && window.game?.state) {
    window.game.state.ironCount = cur;
  }
  save();
  return true;
}

export function buyHeroCharge() {
  const item = CONSUMABLE_ITEMS.heroCharge;
  if (!item || data.totalCoins < item.cost) return false;
  const skin = (typeof window !== 'undefined' && window.game?.skin) || 'spider';
  const HERO_SKINS = ['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther'];
  const isHero = HERO_SKINS.includes(skin);
  const max = skin === 'raimi' ? 2 : (isHero ? 1 : 3);

  if (typeof window !== 'undefined' && window.game?.state && window.game.state.mode === 'running') {
    if ((window.game.state.webCharges || 0) >= max) return false;
    data.totalCoins -= item.cost;
    window.game.state.webCharges = Math.min(max, (window.game.state.webCharges || 0) + 1);
  } else {
    if ((data.bankedHeroCharge || 0) >= max) return false;
    data.totalCoins -= item.cost;
    data.bankedHeroCharge = Math.min(max, (data.bankedHeroCharge || 0) + 1);
  }
  save();
  return true;
}

export function getJetStartCount() {
  return data.jetStarts || 0;
}

export function buyJetStart() {
  const item = CONSUMABLE_ITEMS.jetStart;
  if (!item || data.totalCoins < item.cost) return false;
  const max = item.maxCount || 3;
  if (getJetStartCount() >= max) return false;
  data.totalCoins -= item.cost;
  data.jetStarts = Math.min(max, getJetStartCount() + 1);
  save();
  return true;
}

export function useJetStart() {
  if (getJetStartCount() <= 0) return false;
  data.jetStarts = getJetStartCount() - 1;
  save();
  return true;
}

export function getFlashBoosterCount() {
  return data.flashBoosters || 0;
}

export function buyFlashBooster() {
  const item = CONSUMABLE_ITEMS.flashBooster;
  if (!item || data.totalCoins < item.cost) return false;
  const max = item.maxCount || 9;
  if (getFlashBoosterCount() >= max) return false;
  data.totalCoins -= item.cost;
  data.flashBoosters = Math.min(max, getFlashBoosterCount() + 1);
  save();
  return true;
}

export function useFlashBooster() {
  if (getFlashBoosterCount() <= 0) return false;
  data.flashBoosters = getFlashBoosterCount() - 1;
  save();
  return true;
}

function claimGift(skin) {
  giftClaims[skin] = 1;
  try { localStorage.setItem(GIFT_KEY, JSON.stringify(giftClaims)); } catch (e) { /* in-page dedup survives a blocked write */ }
}

// Gift (+1, once per skin) before a bank-preserving transfer; result on state.heroGift, cleared every start.
export function applyStartGrants(state, skin) {
  state.heroGift = null;
  const max = skin === 'raimi' ? 2 : (GIFT_SKINS.includes(skin) ? 1 : 3);
  if (giftEligible(skin, giftClaims)) {
    const cur = state.webCharges || 0;
    if (cur < max) {
      state.webCharges = cur + 1;
      state.heroGift = skin;
      claimGift(skin);
    }
  }
  if (data.bankedHeroCharge > 0) {
    const cur = state.webCharges || 0;
    const take = Math.min(max - cur, data.bankedHeroCharge);
    if (take > 0) {
      state.webCharges = cur + take;
      data.bankedHeroCharge -= take;
      save();
    }
  }
}

events.addEventListener('start', () => {
  if (typeof window !== 'undefined' && window.game?.state) {
    applyStartGrants(window.game.state, window.game.skin || 'spider');
    window.game.state.ironCount = getIronCoreCount();
  }
});

events.addEventListener('gameover', (e) => {
  creditRun(e.detail?.runId || finalizedId, e.detail?.coins);
});
