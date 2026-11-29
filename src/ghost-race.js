// ghost-race.js (14) — the daily ghost: records the player's daily run, plays a ghost back
// and owns the ahead/behind cue text (ui.js paints it) and the race outcome for the last page.
//
// The ghost is the classic Spider-Man baked at load into stride/air/slide poses: one mesh per
// pose under one group, sharing one material, only one visible -> 1 draw call, no shadow, never
// collides. A rim shader draws it as a pale veil with a comic-blue ink edge; it fades out when
// it would stand in front of the player (over the obstacles) or between the camera and him.
//
// Ghost choice for a daily run: today's friend link if there is one, else your own best today.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { events, emit } from './events.js';
import { game } from './game.js';
import { curve } from './curve.js';
import { runCadence } from './models/spiderman.js';
import { localDay } from './daily-course.js';
import { createRecorder, createSampler, encodeGhost, decodeGhost, loadGhosts, saveOwnGhost, saveFriendGhost, POSE } from './ghost.js';

const G = CONFIG.ghost;
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fmt = (n) => Math.round(n).toLocaleString('tr-TR');

// Bake the model's body meshes (no outlines) into one indexed geometry per pose.
function bakePoses(model) {
  const meshes = [];
  model.root.traverse((o) => { if (o.isMesh && !o.userData.isOutline && o.visible) meshes.push(o); });
  let verts = 0, idx = 0;
  for (const m of meshes) { verts += m.geometry.attributes.position.count; idx += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
  const index = new (verts > 65535 ? Uint32Array : Uint16Array)(idx);
  let v0 = 0, i0 = 0;
  for (const m of meshes) {
    const g = m.geometry, n = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) index[i0++] = g.index.array[i] + v0;
    else for (let i = 0; i < n; i++) index[i0++] = i + v0;
    v0 += n;
  }
  const indexAttr = new THREE.BufferAttribute(index, 1), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  const grab = () => {
    model.root.updateMatrixWorld(true);
    const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3);
    let o = 0;
    for (const m of meshes) {
      const P = m.geometry.attributes.position, Nn = m.geometry.attributes.normal;
      nm.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < P.count; i++, o += 3) {
        v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
        v.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize(); nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setIndex(indexAttr);
    geo.computeBoundingSphere();
    return geo;
  };
  const step = (state, seconds) => {
    model.setState(state);
    const n = Math.ceil(seconds / 0.02);
    for (let i = 0; i < n; i++) model.update(seconds / n, CONFIG.startSpeed);
  };
  const run = [];
  step('run', 0.5);
  const quarter = (Math.PI * 2 / G.runFrames) / runCadence(CONFIG.startSpeed);
  for (let f = 0; f < G.runFrames; f++) { run.push(grab()); step('run', quarter); }
  step('jump', 0.14); const air = grab();
  step('slide', 0.2); const slide = grab();
  return { run, air, slide, triangles: idx / 3 };
}

function ghostMaterial() {
  const mat = new THREE.MeshBasicMaterial({ color: G.fill, transparent: true, opacity: G.opacity, depthWrite: true });
  const ink = new THREE.Color(G.ink);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGhostInk = { value: ink };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGhostN;\nvarying vec3 vGhostV;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vGhostN = normalize( normalMatrix * normal );\n  vGhostV = -mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGhostN;\nvarying vec3 vGhostV;\nuniform vec3 uGhostInk;')
      .replace('#include <opaque_fragment>', [
        'float ghostRim = smoothstep( 0.3, 0.7, 1.0 - abs( dot( normalize( vGhostN ), normalize( vGhostV ) ) ) );',
        'outgoingLight = mix( outgoingLight, uGhostInk, ghostRim );',
        'diffuseColor.a *= mix( 0.42, 1.0, ghostRim );',
        '#include <opaque_fragment>'].join('\n'));
  };
  return mat;
}

export class GhostRace {
  constructor({ scene, player, model }) {
    this.player = player;
    this.recorder = createRecorder();
    this.root = new THREE.Group();
    this.root.name = 'ghost';
    this.root.visible = false;
    const poses = bakePoses(model), material = ghostMaterial();
    this.triangles = poses.triangles;
    const mesh = (geo) => { const m = new THREE.Mesh(geo, material); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; this.root.add(m); return m; };
    this.run = poses.run.map(mesh); this.air = mesh(poses.air); this.slide = mesh(poses.slide);
    this.material = material;
    this.shown = null;
    scene.add(this.root);
    this.friend = null;   // { code, name, d } accepted from a link this session (storage may fail)
    this.sampler = null; this.rival = null; this.out = { d: 0, x: 0, y: 0, s: 0, ended: false };
    this.cue = ''; this.lastCode = ''; this.lastRunId = null; this.outcome = null;
    this._cueT = 0; this._phase = 0; this._endT = -1; this._passed = false;
    events.addEventListener('runClosing', () => this._hide());
    events.addEventListener('menu', () => this._hide());
    events.addEventListener('lastPageReady', () => this._finish());
  }

  // A friend's link (untrusted text). -> decodeGhost's answer; today's ghost becomes the rival.
  acceptLink(code) {
    const today = localDay(), r = decodeGhost(code, today);
    if (r.ok) { this.friend = { code, name: r.ghost.name, d: r.ghost.dist }; saveFriendGhost(code, today); }
    return r;
  }

  // What today's daily run will race: { name, d, own } or null (ui.js daily panel).
  rivalFor(today = localDay()) {
    const saved = loadGhosts(today), f = this.friend && decodeGhost(this.friend.code, today).ok ? this.friend : saved.friend;
    if (f) return { name: (f.name || 'ARKADAŞ').toLocaleUpperCase('tr-TR'), d: f.d, own: false, code: f.code };
    if (saved.own) return { name: 'HAYALETİN', d: saved.own.d, own: true, code: saved.own.code };
    return null;
  }

  reset() {
    this.recorder.reset();
    this._hide();
    this.sampler = null; this.rival = null; this.cue = ''; this.outcome = null;
    this._endT = -1; this._passed = false; this._cueT = 0; this._phase = 0;
    if (game.state.course?.kind !== 'daily') return;
    const rival = this.rivalFor(game.state.course.day), r = rival && decodeGhost(rival.code, game.state.course.day);
    if (r?.ok) { this.rival = rival; this.sampler = createSampler(r.ghost); }
  }

  update(dt) {
    const st = game.state;
    if (st.course?.kind !== 'daily' || game.halted) return;
    const p = this.player;
    this.recorder.sample(st.time, st.distance, p.x, p.y, p.sliding ? POSE.slide : p.grounded ? POSE.run : POSE.air);
    if (!this.sampler) return;
    const g = this.sampler.at(st.time, this.out), dz = g.d - st.distance;
    // fade: ahead it would veil the obstacles, behind it would block the camera's view of the player
    let a = dz > 0 ? 1 - smooth(dz, G.aheadFade[0], G.aheadFade[1]) : 1 - smooth(-dz, G.behindFade[0], G.behindFade[1]);
    if (Math.abs(g.x - p.x) < 0.9 && Math.abs(dz) < 2) a *= G.shared;
    if (g.ended) {
      if (this._endT < 0) { this._endT = 0; if (st.distance >= g.d - 2) this._pass(); }
      this._endT += dt;
      a *= 1 - Math.min(1, this._endT / G.endFade);
      if (!this._passed && st.distance >= g.d) this._pass();
    }
    this.material.opacity = G.opacity * a;
    const show = a > 0.02;
    this.root.visible = show;
    if (show) {
      this._phase += dt * runCadence(st.speed);
      const frame = g.s === POSE.slide ? this.slide : g.s === POSE.air ? this.air
        : this.run[Math.floor(this._phase / (Math.PI * 2) * G.runFrames) % G.runFrames];
      if (frame !== this.shown) { if (this.shown) this.shown.visible = false; frame.visible = true; this.shown = frame; }
      this.root.position.set(g.x, g.y, -dz);
      this.root.rotation.z = -curve.bank * CONFIG.curve.lean;
    }
    if ((this._cueT -= dt) <= 0) { this._cueT = 1 / G.cueHz; this.cue = this._cueText(g, dz); }
  }

  _cueText(g, dz) {
    const name = this.rival.name;
    if (this._passed) return this._endT < 3 ? `${name} GERİDE KALDI · ${fmt(this.rival.d)} m` : '';
    if (g.ended) return '';
    return Math.abs(dz) < 2 ? `${name} · BAŞ BAŞA` : `${name} · ${dz > 0 ? '▲' : '▼'} ${fmt(Math.abs(dz))} m`;
  }

  _pass() {
    this._passed = true;
    emit('ghostPassed', { name: this.rival.name, own: this.rival.own, distance: this.rival.d });
  }

  _hide() {
    this.root.visible = false;
    this.cue = '';
  }

  // Run end (after the closing): encode this run for sharing, keep it if it is today's best,
  // and settle the race for the last page.
  _finish() {
    const result = game.result;
    if (!result || result.course?.kind !== 'daily' || this.lastRunId === result.id) return;
    this.lastRunId = result.id;
    this.recorder.close(game.state.distance);
    this.lastCode = encodeGhost(this.recorder, { day: result.course.day, name: result.name });
    if (result.status === 'finished' && this.lastCode) saveOwnGhost(this.lastCode, result.course.day);
    this.outcome = this.rival ? { name: this.rival.name, own: this.rival.own, theirs: this.rival.d, yours: result.distance } : null;
  }
}

// One line for the last page (ui.js), '' without a race.
export function raceLine(o) {
  if (!o) return '';
  const diff = Math.round(o.yours - o.theirs);
  if (o.own) return diff > 0 ? `HAYALETİNİ ${fmt(diff)} m GEÇTİN! BUGÜNÜN EN UZUN KOŞUSU.` : `HAYALETİN ÖNDE: ${fmt(-diff)} m KALDI.`;
  return diff > 0 ? `${o.name} YARIŞINI KAZANDIN! ${fmt(o.yours)} m'YE ${fmt(o.theirs)} m.`
    : diff === 0 ? `${o.name} İLE BERABERE: ${fmt(o.yours)} m.` : `${o.name} KAZANDI: ${fmt(o.theirs)} m. ${fmt(-diff)} m EKSİK.`;
}
