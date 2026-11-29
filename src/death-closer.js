// One presentation clock, advanced only by main's existing loop. Art is task 8's load-time pool.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { DEATH_CAUSES } from './game.js';
import { emit } from './events.js';
import { rigOf } from './vfxCore.js';

const C = CONFIG.deathClose;
const clamp = n => Math.max(0, Math.min(1, n));
const progress = (t, a, b) => clamp((t - a) / (b - a));
const smooth = n => n * n * (3 - 2 * n);
const mix = (a, b, t) => t === 0 ? a : t === 1 ? b : a + (b - a) * t;
const rad = Math.PI / 180;
const HOOKS = ['venomLunge', 'venomGoo', 'venomWrap', 'jawSnap', 'gulp'];

// Invert the x component; interpolating bezier y directly is a different easing.
export function closeBezier(t, x1, y1, x2, y2) {
  if (t <= 0 || t >= 1) return clamp(t);
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 24; i++) {
    const v = 1 - u, x = 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u;
    if (x < t) lo = u; else hi = u;
    u = (lo + hi) / 2;
  }
  const v = 1 - u;
  return 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u;
}

const popAt = dt => dt < C.popTurnMs ? mix(C.popStart, C.popPeak, closeBezier(progress(dt, 0, C.popTurnMs), .2, 1.2, .4, 1))
  : mix(C.popPeak, 1, closeBezier(progress(dt, C.popTurnMs, C.popMs), .2, 1.2, .4, 1));

export function sampleDeathClose(p, t, reduced, venom, W, H, D = W) {
  const b = reduced ? C.reducedBeats : C.beats;
  p.ms = t; p.reduced = reduced; p.venom = venom; p.W = W; p.H = H;
  p.beat = t < b[1] ? 1 : t < b[2] ? 2 : t < b[3] ? 3 : t < b[4] ? 4 : 5;
  p.timeScale = reduced ? 0 : 1 - progress(t, 0, C.freezeMs);
  p.lunge = reduced ? 0 : smooth(progress(t, 0, b[1]));
  const melt = reduced ? 1 : smooth(progress(t, b[1], b[2]));
  p.melt = melt; p.venomY = mix(1, C.meltY, melt); p.venomXZ = mix(1, C.meltXZ, melt);
  p.wobble = reduced || t < b[1] || t >= b[2] ? 0 : C.wobbleWidth * W;
  p.wobblePhase = reduced ? 0 : t * C.wobbleRate;
  p.gooRadius = mix(C.gooStart, C.gooEnd, melt) * W; p.gooThickness = C.gooThickness * H;
  p.gooOpacity = t < b[1] ? 0 : reduced ? progress(t, b[1], b[2]) : 1;
  p.wrap = reduced ? 1 : smooth(progress(t, b[2], C.wrapEnd));
  p.wrapOpacity = t < b[2] ? 0 : reduced ? progress(t, b[2], b[3]) : 1;
  p.cocoonHeight = reduced ? H + C.cocoonExtra : mix(C.cocoonStart * H, H + C.cocoonExtra, smooth(progress(t, C.wrapEnd, b[3])));
  p.cocoonRadius = Math.max(W, D) / 2 + C.cocoonMargin;
  p.shake = reduced || t < C.shakeStart || t >= C.shakeEnd ? 0 : Math.sin((t - C.shakeStart) / C.shakePeriod * 2 * Math.PI);
  p.arm = p.shake * C.armDegrees * rad; p.yaw = p.shake * C.yawDegrees * rad; p.x = p.shake * C.shakeWidth * W;
  p.heroOpacity = reduced ? 1 - p.wrapOpacity : t < C.hideHero ? 1 : 0;
  p.venomOpacity = reduced ? 1 - p.gooOpacity : t < b[2] ? 1 : 0;
  p.jaw = reduced ? 1 : closeBezier(progress(t, b[3], C.jawSnapMs), .4, 0, .2, 1);
  p.jawOpacity = t < b[3] ? 0 : reduced ? progress(t, b[3], b[4]) : 1;
  const seal = reduced ? progress(t, C.reducedJawSnapMs, b[4]) : progress(t, C.jawSnapMs, b[4]);
  p.jawGap = mix(C.jawOpen, C.jawClosed, p.jaw) * (1 - seal);
  p.iris = C.irisRadius * (1 - seal); p.black = seal;
  // R4: out 780-840, lick .30W->.70W 840-1000 with a curl, back by 1080; eyes squint 1000-1080.
  p.tongueOut = reduced ? (t >= C.reducedJawSnapMs ? 0 : 1)
    : smooth(progress(t, b[3], C.tongueOutMs)) * (1 - smooth(progress(t, C.lickEndMs, C.jawSnapMs)));
  p.tongue = C.tongueHeight * p.tongueOut;
  p.lick = reduced ? 0 : smooth(progress(t, C.tongueOutMs, C.lickEndMs));
  p.tongueX = mix(C.lickFrom, C.lickTo, p.lick); p.tongueRise = Math.sin(Math.PI * p.lick) * C.lickRise;
  p.tongueCurl = Math.sin(Math.PI * p.lick) * C.tongueCurl * rad;
  p.eyeHeight = reduced ? C.eyeHeight : mix(C.eyeHeight, C.squintEnd, smooth(progress(t, C.lickEndMs, C.jawSnapMs)));
  // R3: the cocoon (and its tendrils) bulge in each 60 ms struggle.
  const struggle = reduced || t < C.shakeStart || t >= C.shakeEnd ? 0 : Math.sin(Math.PI * ((t - C.shakeStart) % C.shakePeriod) / C.shakePeriod);
  p.pulseXZ = 1 + C.pulseXZ * struggle; p.pulseY = 1 - C.pulseY * struggle;
  // R2: the cry bubble lives 640-780 (reduced: the static wrap still 220-380).
  p.cry = venom && t >= (reduced ? b[2] : C.cryStart) && t < (reduced ? b[3] : C.cryEnd) ? 1 : 0;
  const cu = t - C.cryStart;
  p.cryScale = reduced ? 1 : cu < C.popTurnMs ? mix(C.cryPopStart, C.cryPopPeak, closeBezier(progress(cu, 0, C.popTurnMs), .2, 1.2, .4, 1))
    : mix(C.cryPopPeak, 1, closeBezier(progress(cu, C.popTurnMs, C.popMs), .2, 1.2, .4, 1));
  p.salivaLength = mix(C.salivaStart, C.salivaEnd, p.jaw);
  p.salivaWidth = mix(C.salivaWidthStart, C.salivaWidthEnd, p.jaw);
  p.salivaOpacity = reduced ? C.salivaAlpha * p.jawOpacity * (1 - seal) : t < C.salivaFadeMs ? C.salivaAlpha * p.jawOpacity : 0;
  const wordFade = b[5] - (reduced ? C.reducedWordFadeOutMs : C.fadeMs);
  p.wordOpacity = t < b[4] ? 0 : t >= wordFade ? 1 - progress(t, wordFade, b[5]) : reduced ? progress(t, b[4], b[4] + C.reducedWordFadeInMs) : 1;
  // R5: glyph i pops 12 ms after glyph i-1; wordScale is glyph 0.
  p.glyphScales ||= new Array(C.glyphs).fill(1);
  for (let i = 0; i < C.glyphs; i++) p.glyphScales[i] = reduced ? 1 : popAt(t - b[4] - i * C.glyphStaggerMs);
  p.wordScale = p.glyphScales[0];
  p.wordShake = reduced || t < b[4] || t >= b[4] + C.wordShakeMs ? 0 : Math.sin((t - b[4]) / C.wordPeriod * 2 * Math.PI);
  p.rise = reduced ? 1 : smooth(progress(t, b[1], C.gagPeakMs));
  p.settle = reduced ? 1 : smooth(progress(t, C.gagPeakMs, C.inkStartMs));
  p.gagOpacity = t < b[1] || t >= b[3] ? 0 : reduced ? progress(t, b[1], b[2]) : 1;
  p.edges = venom || t < b[3] ? 0 : reduced ? progress(t, b[3], b[4]) : smooth(progress(t, b[3], b[4]));
  return p;
}

export function deathFitDistance(W, H, aspect) {
  const tan = Math.tan(C.fov * rad / 2);
  return Math.max(C.fitMin, C.fitMargin * H / tan, C.fitMargin * W / (aspect * tan));
}

function makeOverlay(doc) {
  const layer = doc.createElement('div');
  layer.id = 'death-close'; layer.hidden = true;
  layer.setAttribute('role', 'button'); layer.setAttribute('aria-label', 'Kapanış, 250 milisaniyeden sonra dokunarak geç');
  layer.tabIndex = 0;
  layer.style.cssText = 'position:fixed;inset:0;z-index:1000;touch-action:none;overflow:hidden;';
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  layer.appendChild(svg);
  const path = () => { const n = doc.createElementNS(svg.namespaceURI, 'path'); svg.appendChild(n); return n; };
  const gag = Array.from({ length: 4 }, path), edges = Array.from({ length: 4 }, path);
  // The grin: two curved ink lips and their two gum lines hide the straight 3D jaw edges; drawn under the saliva.
  const lips = Array.from({ length: 4 }, (_, i) => {
    const n = path();
    n.setAttribute('fill', i < 2 ? C.body : 'none'); n.setAttribute('stroke', i < 2 ? 'none' : C.gum); n.setAttribute('stroke-width', C.lipGum); n.setAttribute('opacity', '0');
    return n;
  });
  const saliva = Array.from({ length: 4 }, path);
  const black = doc.createElement('div'); black.style.cssText = `position:absolute;inset:0;background:${C.black};pointer-events:none`;
  layer.appendChild(black);
  const punch = doc.createElementNS(svg.namespaceURI, 'svg');
  punch.setAttribute('viewBox', '0 0 320 180');
  punch.style.cssText = 'position:absolute;left:50%;top:50%;overflow:visible;pointer-events:none;';
  const star = doc.createElementNS(svg.namespaceURI, 'polygon');
  let points = '';
  for (let i = 0; i < C.starPoints * 2; i++) {
    const a = i * Math.PI / C.starPoints - Math.PI / 2, r = i % 2 ? .52 : 1;
    points += `${160 + Math.cos(a) * 155 * r},${90 + Math.sin(a) * 85 * r} `;
  }
  star.setAttribute('points', points); star.setAttribute('fill', C.yellow); star.setAttribute('stroke', C.ink); star.setAttribute('stroke-width', C.outline);
  punch.appendChild(star); layer.appendChild(punch);
  const word = doc.createElement('strong');
  // flex row: as grid items the per-glyph spans stacked one letter per line
  word.style.cssText = `position:absolute;left:50%;top:50%;display:flex;align-items:center;justify-content:center;font-family:Bangers,Impact,cursive;color:${C.cream};-webkit-text-stroke:${C.outline}px ${C.ink};paint-order:stroke fill;pointer-events:none;white-space:nowrap;line-height:1;`;
  const glyphs = Array.from({ length: C.glyphs }, () => {
    const g = doc.createElement('span'); g.style.cssText = 'display:inline-block;transform-origin:50% 60%'; word.appendChild(g); return g;
  });
  layer.appendChild(word);
  // R2 cry bubble: one pooled div, tail drawn in its own small svg.
  const cry = doc.createElement('div');
  cry.style.cssText = 'position:absolute;left:0;top:0;opacity:0;pointer-events:none;transform-origin:0 100%;';
  const tail = doc.createElementNS(svg.namespaceURI, 'svg');
  tail.setAttribute('viewBox', `0 0 ${C.cryWidth} ${C.cryHeight}`); tail.setAttribute('preserveAspectRatio', 'none');
  tail.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible';
  const balloon = doc.createElementNS(svg.namespaceURI, 'path');
  balloon.setAttribute('d', 'M6 4H100V40H30L8 56L16 40H6Z'); balloon.setAttribute('fill', C.cream);
  balloon.setAttribute('stroke', C.ink); balloon.setAttribute('stroke-width', C.outline); balloon.setAttribute('stroke-linejoin', 'round');
  tail.appendChild(balloon); cry.appendChild(tail);
  const cryText = doc.createElement('b');
  cryText.style.cssText = `position:absolute;inset:0;display:grid;place-items:center;font:${C.cryFont}px/1 Bangers,Impact,cursive;color:${C.ink};white-space:nowrap;`;
  cry.appendChild(cryText); layer.appendChild(cry);
  doc.body.appendChild(layer);
  return { layer, svg, gag, edges, lips, saliva, black, punch, word, glyphs, cry, balloon, cryText };
}

export class DeathCloser {
  constructor(game, view, doc = document, win = window) {
    this.game = game; this.view = view; this.doc = doc; this.win = win;
    this.overlay = makeOverlay(doc);
    this.snapshot = doc.createElement('canvas'); this.snapshot.width = C.snapshotWidth; this.snapshot.height = C.snapshotHeight;
    this.context = this.snapshot.getContext('2d'); this.slowCopy = false; this.snapshotFallback = false;
    this.pose = {}; sampleDeathClose(this.pose, 0, false, true, 1, 1);
    Object.assign(this.pose, { heroX: 0, heroZ: 0, floor: 0, jawDistance: 0, jawHeight: 0, jawWidth: 0, mouthBack: C.mouthBack });
    this.L = new THREE.Vector3(); this.C0 = new THREE.Vector3(); this.C1 = new THREE.Vector3(); this.look0 = new THREE.Vector3();
    this.look = new THREE.Vector3(); this.direction = new THREE.Vector3(); this.q0 = new THREE.Quaternion(); this.q1 = new THREE.Quaternion();
    this.lookMatrix = new THREE.Matrix4(); this.roll0 = new THREE.Quaternion(); this.roll = new THREE.Quaternion(); this.identity = new THREE.Quaternion();
    this.box = new THREE.Box3(); this.size = new THREE.Vector3(); this.point = new THREE.Vector3();
    this.nodes = [];
    for (const root of [game.player.root, game.chaser.root, game.chaser.shadow]) root.traverse(node => {
      this.nodes.push({ node, position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone(), visible: node.visible });
    });
    this.heroSaved = this.nodes[0];
    this.venomSaved = this.nodes.find(e => e.node === game.chaser.root);
    this.rigs = view.skins.map(e => ({ model: e.model, rig: rigOf(e.model) }));
    this.armL = new THREE.Quaternion(); this.armR = new THREE.Quaternion();
    const rig = game.cameraRig;
    this.rigKeys = Object.keys(rig).filter(k => typeof rig[k] === 'number' || typeof rig[k] === 'boolean');
    this.rigValues = this.rigKeys.map(k => rig[k]);
    this.rigVectors = ['_pos', '_look', '_shotPos', '_shotLook'].map(k => ({ k, value: rig[k].clone() }));
    this.soundDetail = { runId: null, closer: true }; this.soundIndex = 0;
    this.active = this.pendingSnapshot = false; this.pointer = null; this.skipAt = null; this.closerRAF = 0;
    this.onDown = e => {
      if (!this.active || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); e.stopImmediatePropagation(); this.pointer = e.pointerId;
    };
    this.onUp = e => {
      if (!this.active) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.type !== 'pointercancel' && this.pointer === e.pointerId) this.skip();
      this.pointer = null;
    };
    this.onKey = e => {
      if (!this.active) return;
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.skip(); }
      else if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopImmediatePropagation(); this.finish(); }
    };
    this.onHidden = () => { if (doc.hidden && this.active) this.finish(); };
    this.onPageHide = () => { if (this.active) this.finish(); };
    this.onClick = e => { if (this.active) { e.preventDefault(); e.stopImmediatePropagation(); } };
    win.addEventListener('pointerdown', this.onDown, true); win.addEventListener('pointerup', this.onUp, true);
    win.addEventListener('pointercancel', this.onUp, true); win.addEventListener('keydown', this.onKey, true);
    doc.addEventListener('visibilitychange', this.onHidden); win.addEventListener('pagehide', this.onPageHide);
    win.addEventListener('click', this.onClick, true);
    game.renderer.domElement.addEventListener('webglcontextlost', this.onPageHide);
  }

  begin() {
    if (this.active) return;
    const g = this.game, camera = g.camera, rig = g.cameraRig;
    this.runId = g.state.runId; this.cause = g.state.deathCause;
    this.venom = this.cause === 'venom' || this.cause === 'venomEvent';
    this.reduced = this.win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.active = this.pendingSnapshot = true; this.startAt = performance.now(); this.skipAt = this.pointer = null;
    this.soundIndex = 0; this.soundDetail = { runId: this.runId, closer: true };
    this.xrayEnabled = g.xray?.enabled;
    this.C0.copy(camera.position); this.q0.copy(camera.quaternion); this.fov0 = camera.fov; this.aspect0 = camera.aspect;
    camera.getWorldDirection(this.look0).multiplyScalar(this.C0.distanceTo(rig._look)).add(this.C0);
    this.lookMatrix.lookAt(this.C0, this.look0, camera.up);
    this.roll0.setFromRotationMatrix(this.lookMatrix).invert().multiply(this.q0);
    this.side = g.chaser._pickShotSide();
    this.model = g.player.model;
    this.heroRig = this.rigs.find(e => e.model === this.model).rig;
    if (this.heroRig) { this.armL.copy(this.heroRig.shoulderL.quaternion); this.armR.copy(this.heroRig.shoulderR.quaternion); }
    for (let i = 0; i < this.rigKeys.length; i++) this.rigValues[i] = rig[this.rigKeys[i]];
    for (const e of this.rigVectors) e.value.copy(rig[e.k]);
    for (const e of this.nodes) { const n = e.node; e.position.copy(n.position); e.quaternion.copy(n.quaternion); e.scale.copy(n.scale); e.visible = n.visible; }
    const entry = this.view.skins.find(e => e.model === g.player.model);
    g.player.root.updateMatrixWorld(true);
    this.box.copy(entry.box).applyMatrix4(g.player.root.matrixWorld); this.box.getSize(this.size);
    this.W = this.size.x; this.H = this.size.y; this.D = this.size.z;
    // G1: every death ends in the gulp; non-Venom causes first play a 300 ms (reduced 150 ms) cause beat.
    this.lead = this.venom ? 0 : this.reduced ? C.reducedCauseMs : C.causeMs;
    this.drop = this.cause === 'gap' ? C.gapDrop : 0;
    this.t = 0; this.wordAlpha = 0; this.causeSound = false;
    this.floor = this.box.min.y; // the posed hero's soles: a mid-air death is wrapped where it happened
    this.L.set(g.player.root.position.x, this.floor + .5 * this.H, g.player.root.position.z);
    g.player.controlsLocked = true; rig.owner = 'close';
    this.wordPhase = this.venom ? 1 : 0;
    const word = Array.from(this.venom ? 'GULP!' : DEATH_CAUSES[this.cause].word);
    this.overlay.glyphs.forEach((n, i) => { n.textContent = word[i] || ''; });
    this.overlay.word.setAttribute('aria-label', word.join(''));
    this.overlay.cryText.textContent = C.cries[(g.album?.runs || 0) % C.cries.length];
    this.overlay.cry.style.opacity = '0';
    this.overlay.layer.hidden = false; this.overlay.layer.style.opacity = '1';
    this.doc.documentElement?.classList?.add('death-closing'); // ui.css hides the run HUD under the close
    this.overlay.black.style.opacity = this.overlay.punch.style.opacity = this.overlay.word.style.opacity = '0';
    this.resize(this.win.innerWidth, this.win.innerHeight);
    if (this.doc.hidden) this.finish();
  }

  // Called immediately after the next NORMAL render, before any closer pose writes.
  afterRender(now) {
    if (!this.active || !this.pendingSnapshot) return;
    this.pendingSnapshot = false;
    const canvas = this.snapshot, source = this.game.renderer.domElement, ctx = this.context;
    canvas.width = this.slowCopy ? C.slowWidth : C.snapshotWidth; canvas.height = this.slowCopy ? C.slowHeight : C.snapshotHeight;
    const before = performance.now(); this.snapshotFallback = false;
    try {
      if (!ctx || this.game.renderer.getContext?.().isContextLost()) throw new Error('snapshot unavailable');
      const scale = Math.min(canvas.width / source.width, canvas.height / source.height);
      ctx.fillStyle = C.body; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, (canvas.width - source.width * scale) / 2, (canvas.height - source.height * scale) / 2, source.width * scale, source.height * scale);
    } catch (e) { this.drawFallback(); }
    this.copyMs = performance.now() - before;
    if (this.copyMs > C.copyBudgetMs) this.slowCopy = true; // The next copy shrinks; never make a second T0 copy.
    // Stop gameplay powers once, after the photograph; keep the captured visual rig until cleanup.
    gSilentCleanup(this.game, this.model, this.nodes);
    if (this.game.xray) this.game.xray.enabled = false;
    this.game.camera.position.copy(this.C0); this.game.camera.quaternion.copy(this.q0); this.game.camera.fov = this.fov0; this.game.camera.updateProjectionMatrix();
    this.game.deathArt?.acquire(this.runId, this.W, this.H, this.D);
    this.update(now);
  }

  drawFallback() {
    this.snapshotFallback = true;
    const c = this.context, w = this.snapshot.width, h = this.snapshot.height;
    if (!c) return;
    c.fillStyle = C.cream; c.fillRect(0, 0, w, h); c.strokeStyle = C.ink; c.lineWidth = C.outline;
    c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = C.yellow;
    c.beginPath(); c.arc(w / 2, h * .42, h * .26, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = C.ink; c.textAlign = 'center'; c.font = "72px Bangers, Impact, cursive";
    c.fillText(DEATH_CAUSES[this.cause].word, w / 2, h * .48);
    c.font = "20px 'Baloo 2', system-ui"; c.fillText('SON KARE ÇİZERDE KALDI.', w / 2, h * .8);
  }

  resize(w, h) {
    if (!this.active) return;
    this.width = w; this.height = h;
    this.game.camera.aspect = w / Math.max(1, h); this.game.camera.updateProjectionMatrix();
    const D = deathFitDistance(this.W, this.H, this.game.camera.aspect);
    this.C1.copy(this.direction.set(C.fitSide * this.side, C.fitUp, C.fitBack).normalize().multiplyScalar(D)).add(this.L);
    const o = this.overlay, small = w <= C.smallViewport;
    o.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    o.word.style.fontSize = `${small ? C.smallFont : C.font}px`;
    o.word.style.width = `${small ? C.smallWordWidth : C.wordWidth}px`; o.word.style.height = `${small ? C.smallWordHeight : C.wordHeight}px`;
    this.cryW = small ? C.smallCryWidth : C.cryWidth; this.cryH = small ? C.smallCryHeight : C.cryHeight;
    o.cry.style.width = `${this.cryW}px`; o.cry.style.height = `${this.cryH}px`;
    o.punch.style.width = `${small ? C.smallStarWidth : C.starWidth}px`; o.punch.style.height = `${small ? C.smallStarHeight : C.starHeight}px`;
    if (!this.pendingSnapshot) this.paint(performance.now());
  }

  skip(now = performance.now()) {
    if (!this.active || this.pendingSnapshot || now - this.startAt < C.skipAfterMs || this.skipAt !== null) return false;
    this.skipAt = now; this.skipBlack = this.pose.black;
    emit('deathCloseCancel', this.soundDetail);
    return true;
  }

  update(now) {
    if (!this.active || this.pendingSnapshot) return;
    if (this.skipAt !== null) {
      const k = progress(now, this.skipAt, this.skipAt + C.skipFadeMs);
      this.overlay.black.style.background = C.black;
      this.overlay.black.style.opacity = String(mix(this.skipBlack, 1, k));
      this.overlay.punch.style.opacity = this.overlay.word.style.opacity = String(this.wordAlpha * (1 - k));
      this.overlay.cry.style.opacity = String(this.pose.cry * (1 - k));
      if (k === 1) this.finish();
      return;
    }
    const t = Math.max(0, now - this.startAt), tg = t - this.lead;
    if (tg >= (this.reduced ? C.reducedBeats[5] : C.beats[5])) { this.finish(); return; }
    this.paint(now);
    // G1: a non-Venom death first plays its own cause sound, then the five gulp hooks shifted by the cause beat.
    if (!this.causeSound) { this.causeSound = true; const sound = !this.venom && C.gags[this.cause][9]; if (sound) emit(sound, this.soundDetail); }
    const b = this.reduced ? C.reducedBeats : C.beats;
    while (this.soundIndex < 5) {
      const at = this.soundIndex === 3 ? (this.reduced ? C.reducedJawSnapMs : C.jawSnapMs) : b[this.soundIndex];
      if (tg < at) break;
      emit(HOOKS[this.soundIndex++], this.soundDetail);
    }
  }

  paint(now) {
    const t = Math.max(0, now - this.startAt), tg = Math.max(0, t - this.lead), g = this.game, camera = g.camera;
    this.t = t;
    const p = sampleDeathClose(this.pose, tg, this.reduced, true, this.W, this.H, this.D);
    p.heroX = this.L.x; p.heroZ = this.L.z; p.floor = this.floor;
    if (!this.reduced) {
      if (t < this.lead) {
        // G1 cause beat: a small kick of the real run camera toward the hit, back to C0 by the end of the beat.
        camera.position.copy(this.C0).addScaledVector(this.direction.subVectors(this.L, this.C0).normalize(), C.causeKick * Math.sin(Math.PI * t / this.lead));
        camera.quaternion.copy(this.q0); camera.fov = this.fov0;
      } else {
        const k = tg < C.beats[1] ? C.firstCameraFraction * smooth(progress(tg, 0, C.beats[1]))
          : mix(C.firstCameraFraction, 1, smooth(progress(tg, C.beats[1], C.beats[2])));
        camera.position.copy(this.C0).lerp(this.C1, k);
        this.look.copy(this.look0).lerp(this.L, k); camera.lookAt(this.look);
        camera.quaternion.multiply(this.roll.copy(this.roll0).slerp(this.identity, k));
        if (k === 0) camera.quaternion.copy(this.q0);
        camera.fov = mix(this.fov0, C.fov, k);
        if (tg >= C.beats[3]) {
          camera.position.addScaledVector(this.direction.subVectors(this.L, this.C1).normalize(), C.mouthDolly * p.jaw);
          camera.lookAt(this.L); camera.fov = mix(C.fov, C.mouthFov, p.jaw);
        }
      }
      camera.updateProjectionMatrix();
    }
    this.poseRoots();
    p.jawDistance = camera.near + C.jawNear;
    p.jawHeight = 2 * p.jawDistance * Math.tan(camera.fov * rad / 2) * C.jawFrustum;
    p.jawWidth = p.jawHeight * camera.aspect; p.mouthBack = C.mouthBack;
    // The jaws slide in from beyond the top and bottom edges instead of popping in already on screen.
    p.gapNow = p.jawGap + (this.reduced ? 0 : C.jawEntry * (1 - smooth(progress(tg, C.beats[3], C.beats[3] + C.jawEntryMs))));
    g.deathArt?.update(p, camera);
    this.paintOverlay();
  }

  poseRoots() {
    const p = this.pose, g = this.game, root = g.player.root, r = this.heroSaved, t = this.t, low = this.reduced;
    root.position.copy(r.position); root.quaternion.copy(r.quaternion); root.scale.copy(r.scale); root.visible = r.visible;
    // Gap: the hero drops into the pit during the cause beat, then the tendrils pull him back to the pit edge during B1.
    if (!low) root.position.y += this.drop * (t < this.lead ? smooth(t / this.lead) : 1 - smooth(progress(t - this.lead, 0, C.beats[1])));
    if (low) { root.visible = r.visible && p.heroOpacity > 0; return; }
    if (t < this.lead && this.cause !== 'gap') { // cause recoil from the design's D2 row, back to the T0 pose by the end of the beat (gap: the drop is the fall)
      const a = C.gags[this.cause], k = Math.sin(Math.PI * t / this.lead);
      root.position.x += a[3] * this.side * k; root.position.y += a[4] * k; root.position.z += a[5] * k;
      root.rotateX(a[6] * k); root.rotateY(a[7] * k);
    }
    root.position.x += p.x; root.rotateY(p.yaw); root.visible = r.visible && p.heroOpacity > 0;
    if (this.heroRig) {
      this.heroRig.shoulderL.quaternion.copy(this.armL); this.heroRig.shoulderL.rotateZ(p.arm);
      this.heroRig.shoulderR.quaternion.copy(this.armR); this.heroRig.shoulderR.rotateZ(-p.arm);
    }
    const v = g.chaser.root, saved = this.venomSaved;
    // The lunge ends beside the hero (away from the camera side), so Venom never hides the hero from the run camera.
    const reach = Math.min(C.lungeSide, .5 + .35 * g.camera.aspect) * this.W;
    v.position.copy(saved.position).lerp(this.point.set(root.position.x - this.side * reach, root.position.y, root.position.z + C.lungeGap), p.lunge);
    v.quaternion.copy(saved.quaternion);
    v.rotateY(-this.side * C.lungeTurn * rad * p.lunge); // Turn into the bite, showing his face over the hero's shoulder.
    v.rotateX(C.lungePitch * rad * p.lunge);
    v.scale.copy(saved.scale); v.scale.x *= p.venomXZ; v.scale.z *= p.venomXZ; v.scale.y *= p.venomY;
    v.visible = p.venomOpacity > 0;
  }

  paintOverlay() {
    const o = this.overlay, p = this.pose, w = this.width, h = this.height, t = this.t, inBeat = t < this.lead;
    o.black.style.opacity = String(p.black);
    o.black.style.background = !this.reduced && p.beat === 4
      ? `radial-gradient(circle at center,transparent ${p.iris * Math.hypot(w, h)}px,${C.black} ${p.iris * Math.hypot(w, h)}px)` : C.black;
    // G1 cause beat: the cause word pops at the hit point; afterwards the same pooled word becomes GULP! in the centre.
    let cx = w / 2, cy = h / 2, beatAlpha = 0;
    if (inBeat) {
      const camera = this.game.camera; camera.updateMatrixWorld();
      this.point.set(this.L.x, this.L.y + C.causeLift * this.H, this.L.z - C.causeAhead).project(camera);
      cx = Math.max(C.cryMargin + 60, Math.min(w - C.cryMargin - 60, (this.point.x + 1) / 2 * w));
      cy = Math.max(C.cryMargin + 40, Math.min(h - C.cryMargin - 40, (1 - this.point.y) / 2 * h));
      beatAlpha = this.reduced ? 1 : 1 - progress(t, this.lead - C.causeFadeMs, this.lead);
    } else if (this.wordPhase === 0) {
      this.wordPhase = 1;
      const word = Array.from('GULP!');
      o.glyphs.forEach((n, i) => { n.textContent = word[i] || ''; });
      o.word.setAttribute('aria-label', 'GULP!');
    }
    o.word.style.left = o.punch.style.left = inBeat ? `${cx}px` : '50%';
    o.word.style.top = o.punch.style.top = inBeat ? `${cy}px` : '50%';
    this.wordAlpha = inBeat ? beatAlpha : p.wordOpacity;
    o.word.style.opacity = o.punch.style.opacity = String(this.wordAlpha);
    const pop = inBeat ? C.causeWordScale * (this.reduced ? 1 : popAt(t)) : 1;
    const shake = `translate(calc(-50% + ${p.wordShake * C.wordShakeX}px),calc(-50% + ${p.wordShake * C.wordShakeY}px))`;
    o.word.style.transform = `${shake} scale(${pop})`; o.punch.style.transform = `${shake} scale(${inBeat ? pop : p.wordScale})`;
    for (let i = 0; i < C.glyphs; i++) o.glyphs[i].style.transform = `scale(${inBeat ? 1 : p.glyphScales[i]})`;
    o.cry.style.opacity = String(p.cry);
    if (p.cry) {
      const camera = this.game.camera; camera.updateMatrixWorld();
      this.point.set(this.L.x, this.floor + this.H + C.cocoonExtra, this.L.z).project(camera);
      const x = (this.point.x + 1) / 2 * w, y = (1 - this.point.y) / 2 * h, m = C.cryMargin;
      this.cryLeft = Math.max(m, Math.min(w - m - this.cryW, x + C.cryOffsetX));
      this.cryTop = Math.max(m, Math.min(h - m - this.cryH, y - C.cryOffsetY - this.cryH));
      o.cry.style.transform = `translate(${this.cryLeft}px,${this.cryTop}px) rotate(${C.cryTilt}deg) scale(${p.cryScale})`;
    }
    for (let i = 0; i < 4; i++) o.edges[i].setAttribute('opacity', '0'); // the gulp's jaws close the page now
    // The grin: both lips sag in the middle (a smile), y = edge + a*4u(1-u); death-art.js puts the teeth on the same curves.
    const gap = p.gapNow ?? p.jawGap, yU = (.5 - gap / 4) * h, yL = (.5 + gap / 4) * h, aU = C.lipUpper * h, aL = C.lipLower * h, pad = C.lipPad * h;
    const jawsOn = (this.reduced ? p.jawOpacity >= .5 : p.jawOpacity > 0) ? '1' : '0';
    o.lips[0].setAttribute('d', `M0 ${yU - pad}H${w}V${yU}Q${w / 2} ${yU + 2 * aU} 0 ${yU}Z`);
    o.lips[1].setAttribute('d', `M0 ${yL}Q${w / 2} ${yL + 2 * aL} ${w} ${yL}V${yL + aL + pad}H0Z`);
    o.lips[2].setAttribute('d', `M0 ${yU}Q${w / 2} ${yU + 2 * aU} ${w} ${yU}`);
    o.lips[3].setAttribute('d', `M0 ${yL}Q${w / 2} ${yL + 2 * aL} ${w} ${yL}`);
    for (let i = 0; i < 4; i++) o.lips[i].setAttribute('opacity', jawsOn);
    // B4 saliva: four DOM strands (alpha .65) at x=.20/.40/.60/.80, each drooping from an upper tooth tip to a lower one, 3->1 px.
    for (let i = 0; i < 4; i++) {
      const n = o.saliva[i], x = C.salivaX[i] * w, c = 4 * C.salivaX[i] * (1 - C.salivaX[i]), tip = C.toothHeight * C.salivaTip * h;
      const y1 = yU + aU * c + tip, y2 = yL + aL * c - tip, bend = (i % 2 ? -1 : 1) * C.salivaBend;
      // hidden while the jaws are still sliding in (the strands would hang across an empty screen) and once the rows have met
      n.setAttribute('opacity', String(y2 - y1 > 2 && gap <= p.jawGap + 1e-6 ? p.salivaOpacity : 0));
      n.setAttribute('fill', 'none'); n.setAttribute('stroke', C.rim); n.setAttribute('stroke-width', p.salivaWidth); n.setAttribute('stroke-linecap', 'round');
      n.setAttribute('d', `M${x} ${y1}Q${x + bend} ${(y1 + y2) / 2} ${x + bend / 2} ${y2}`);
    }
    // The cause's own impact lines around the hit point, only during the cause beat.
    const a = C.gags[this.cause], rise = this.reduced ? 1 : smooth(progress(t, 0, C.causeRiseMs));
    for (let i = 0; i < 4; i++) {
      const n = o.gag[i]; n.setAttribute('opacity', String(inBeat && i < a[8] ? beatAlpha : 0));
      if (!inBeat || i >= a[8]) continue;
      n.setAttribute('fill', 'none'); n.setAttribute('stroke', C.cream); n.setAttribute('stroke-width', C.outline);
      if (this.cause === 'car') {
        const r = C.hornRadii[i]; n.setAttribute('stroke', C.yellow); n.setAttribute('d', `M${cx - r} ${cy}Q${cx} ${cy - 2 * r} ${cx + r} ${cy}`);
      } else if (this.cause === 'overhead' || this.cause === 'gate') {
        const x = cx + (i - 1) * C.headStarSpacing, y = cy - C.bubbleHeight, r = C.headStarRadius;
        n.setAttribute('fill', C.yellow); n.setAttribute('stroke', C.ink);
        n.setAttribute('d', `M${x} ${y - r}l${r / 3} ${r * .7}l${r * .7} 0l${-r * .5} ${r * .5}l${r * .2} ${r * .8}l${-r * .7} ${-r * .5}l${-r * .7} ${r * .5}l${r * .2} ${-r * .8}l${-r * .5} ${-r * .5}l${r * .7} 0Z`);
      } else if (this.cause === 'bomb') {
        const r = mix(C.smokeStart, C.smokeEnd, rise), x = cx + (i - 1) * r;
        if (i < 3) { n.setAttribute('fill', C.smokeColors[i]); n.setAttribute('stroke', C.smokeColors[i]); n.setAttribute('d', `M${x - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`); }
        else { n.setAttribute('stroke', C.ink); n.setAttribute('d', `M${cx - r} ${cy - r}q${r} ${-r} ${r * 2} 0`); }
      } else if (this.cause === 'gap') n.setAttribute('d', `M${cx - 70} ${cy + 46}H${cx + 70}`);
      else if (this.cause === 'unknown') { // (barrier: the starburst word already says PAT!; a second hand-drawn PAT box sat behind it)
        n.setAttribute('fill', C.cream); n.setAttribute('stroke', C.ink);
        n.setAttribute('d', `M${cx - C.bubbleWidth / 2} ${cy - C.bubbleHeight}h${C.bubbleWidth}v${C.bubbleHeight}h${-C.bubbleWidth}ZM${cx - 10} ${cy - 38}q0 -14 17 -10q20 9 -5 23v5m0 5v3`);
      } else if (this.cause === 'girder') n.setAttribute('d', `M${cx - 40} ${cy + (i ? 20 : -20)}l80 ${i ? -40 : 40}`);
      else n.setAttribute('d', `M${cx - 40 - 30 * rise} ${cy + i * 28}q-30 -20 -40 10`);
    }
  }

  finish(show = true) {
    if (!this.active) return;
    const g = this.game;
    try {
      if (this.pendingSnapshot) this.drawFallback();
      g.deathArt?.release();
    }
    finally {
      this.active = this.pendingSnapshot = false; this.pointer = this.skipAt = null;
      for (const e of this.nodes) { const n = e.node; n.position.copy(e.position); n.quaternion.copy(e.quaternion); n.scale.copy(e.scale); n.visible = e.visible; }
      if (g.xray) g.xray.enabled = this.xrayEnabled;
      const rig = g.cameraRig;
      for (let i = 0; i < this.rigKeys.length; i++) rig[this.rigKeys[i]] = this.rigValues[i];
      for (const e of this.rigVectors) rig[e.k].copy(e.value);
      g.camera.position.copy(this.C0); g.camera.quaternion.copy(this.q0); g.camera.fov = this.fov0; g.camera.aspect = this.aspect0; g.camera.updateProjectionMatrix();
      rig.owner = 'run'; g.player.override = null; g.player.overrideTimer = 0; g.player.controlsLocked = false;
      this.overlay.layer.hidden = true; this.doc.documentElement?.classList?.remove('death-closing');
      this.overlay.word.style.opacity = this.overlay.punch.style.opacity = this.overlay.black.style.opacity = this.overlay.cry.style.opacity = '0';
      emit('deathCloseCancel', this.soundDetail);
      if (show) g.readyLastPage();
    }
  }
}

function gSilentCleanup(g, model, nodes) {
  g.deathCloser.cleaningPowers = true;
  try { g.heroSpecials?.reset(); g.iron?.reset(); }
  finally { g.deathCloser.cleaningPowers = false; }
  g.player.model = model;
  for (const e of nodes) { const n = e.node; n.position.copy(e.position); n.quaternion.copy(e.quaternion); n.scale.copy(e.scale); n.visible = e.visible; }
}
