// skillIronMan.js — Iron Man "Unibeam" special skill.
//
// Gameplay (unchanged): 1 charge, 2.2 s; everything in his lane up to 200 m ahead is destroyed,
// hits are absorbed, 1.5 s grace at the end.
// Look ("comic + vinyl", vfxCore.js; everything built at load, no lights):
//   * charge (first 0.3 s, the player is protected, nothing is destroyed yet): cyan light streaks
//     converge on the chest, an imploding ring and a growing reactor glow behind him; the armour
//     edges (rim light), reactor, eye slits, back vents and boot soles blaze cyan-white; he
//     throws his chest out, fists swept back (ironman.js pose); one HUD reticle mesh locks onto
//     every obstacle ahead (white while acquiring, a gold blink, then locked red);
//   * fire: freeze frame, cream / red comic panel, BWOOM!, a muzzle shock ring, camera kick and
//     a body recoil; a thick toon beam (white-hot core, cyan sheath, deep blue rim, ink outline)
//     inside a rippling additive glow shell, its bright tip racing ahead; shock rings run down it;
//   * targets: each one superheats (white -> orange -> red bloom) the moment the tip reaches it,
//     then bursts into glowing slag (orange / yellow / charcoal rubble), embers and dark smoke;
//   * the deck under the beam melts: a molten line (white core, orange, red, inky scorch) that
//     cools as it scrolls past him, then drifts away with the world once the beam is gone;
//   * the beam thins out over the last 0.3 s; the back vents puff steam as the suit cools down.

import * as THREE from 'three';
import { emit } from '../events.js';
import { game } from '../game.js';
import {
  canvasTex, createGlowTexture, chunkBurst, sparkBurst, puffBurst, burst, sticker, impactFrame, hitStop, kick, sfx,
  triggerCameraShake,
} from '../vfxCore.js';

export const UNIBEAM_SVG_ICON = `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="32" cy="32" r="29" fill="#c8202f" stroke="#1c1016" stroke-width="4"/>
  <circle cx="32" cy="32" r="20" fill="#ffd23a" stroke="#1c1016" stroke-width="3"/>
  <polygon points="32,17 45,40 19,40" fill="#e8f7ff" stroke="#1c1016" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="32" cy="33" r="6" fill="#ffffff" stroke="#1c1016" stroke-width="2"/>
</svg>`;

const DURATION = 2.2;
const LOCK = 0.3;        // reticles lock on, then the beam fires
const LEN = 200;         // beam length (m)
const SHOOT = 0.14;      // the tip reaches the end of the beam
const RETICLES = 6;
const HEATS = 10;        // superheat blooms (pool)
const SCORCH_AHEAD = 70, SCORCH_BEHIND = 10; // molten deck strip (m)
const PALETTE = { red: 0xc8202f, gold: 0xffd23a, cyan: 0x7fe9ff, white: 0xffffff };
const SLAG = [0xff7a1a, 0xffc23a, 0x3a2f33, 0xe8461c, 0x262025];
const SMOKE = [0x4a4550, 0x5f5a66, 0x3b3741];

const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOTION = reduceMotion ? 0.25 : 1; // shakes and kicks; reduced motion: calm version

const _p = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _k = new THREE.Vector3();
const _c = new THREE.Color();
const _z = new THREE.Vector3(0, 0, 1);

// toon beam: banded across its width (white-hot core along the middle, cyan sheath, blue rim;
// the view vector is flattened onto the beam's cross-section, so it works seen end-on too),
// energy bands running forward; bends with the curved world
const BEAM_VERT = /* glsl */`
uniform float uLen;
varying vec3 vN;
varying vec3 vV;
varying float vZ;
void main() {
  vec3 pos = position;
  pos.z *= uLen;
  vZ = -pos.z;
  vec4 w = modelMatrix * vec4(pos, 1.0);
  vec3 ax = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 v = cameraPosition - w.xyz;
  vV = v - ax * dot(v, ax);
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * curveWorld(w);
}`;
const BEAM_FRAG = /* glsl */`
uniform float uTime;
varying vec3 vN;
varying vec3 vV;
varying float vZ;
void main() {
  float f = abs(dot(normalize(vN), normalize(vV)));
  // the core line wavers a little: a living beam, not a pipe
  float wav = 0.06 * sin(vZ * 0.9 - uTime * 40.0) + 0.04 * sin(vZ * 2.3 + uTime * 23.0);
  vec3 col = f > 0.58 + wav ? vec3(1.0) : f > 0.3 + wav ? vec3(0.62, 0.95, 1.0) : vec3(0.16, 0.42, 0.95);
  float band = step(fract(vZ * 0.12 - uTime * 7.0), 0.18);
  col = mix(col, vec3(1.0), band * 0.6 * step(0.25, f));
  gl_FragColor = vec4(col, 1.0);
}`;
// outer glow shell: additive, bright where the view grazes the beam's middle, rippling radius
const SHELL_VERT = /* glsl */`
uniform float uLen;
uniform float uTime;
varying float vF;
varying float vZ;
void main() {
  vec3 pos = position;
  pos.z *= uLen;
  vZ = -pos.z;
  float rip = 1.0 + 0.16 * sin(vZ * 0.55 - uTime * 30.0) + 0.08 * sin(vZ * 1.7 + uTime * 17.0);
  pos.xy *= rip;
  vec4 w = modelMatrix * vec4(pos, 1.0);
  vec3 ax = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 v = cameraPosition - w.xyz;
  v = normalize(v - ax * dot(v, ax));
  vF = abs(dot(normalize(mat3(modelMatrix) * normal), v));
  gl_Position = projectionMatrix * viewMatrix * curveWorld(w);
}`;
const SHELL_FRAG = /* glsl */`
uniform float uAlpha;
varying float vF;
varying float vZ;
void main() {
  float a = smoothstep(0.05, 0.9, vF);
  a = a * a * uAlpha * (1.0 - smoothstep(60.0, 190.0, vZ) * 0.6);
  gl_FragColor = vec4(vec3(0.35, 0.8, 1.0) * a, 1.0);
}`;

// molten deck strip under the beam; age = seconds since that bit of deck left the beam
const SCORCH_VERT = /* glsl */`
varying vec2 vP;
void main() {
  vP = position.xz;
  gl_Position = projectionMatrix * viewMatrix * curveWorld(modelMatrix * vec4(position, 1.0));
}`;
const SCORCH_FRAG = /* glsl */`
uniform float uReach;
uniform float uSpeed;
uniform float uCool;
uniform float uTime;
varying vec2 vP;
void main() {
  float z = vP.y;
  if (-z > uReach) discard;
  // behind him: cooled since it scrolled out from under the beam; ahead: cools fast once it stops
  float age = uCool * (1.0 + max(-z, 0.0) * 0.06) + max(z, 0.0) / max(uSpeed, 4.0);
  float x = abs(vP.x) * 2.0;                      // 0 centre .. 1 edge
  float wob = 0.1 * sin(z * 2.3 + 1.7 * sign(vP.x)) + 0.07 * sin(z * 5.3 - 0.8);
  float edge = 0.62 + wob;
  float fade = 1.0 - smoothstep(0.8, 1.5, age);
  if (x > edge * (0.6 + 0.4 * fade)) discard;     // ragged ink-dark scorch, shrinking as it cools
  float heat = 1.0 - smoothstep(0.0, 0.85, age);
  vec3 col = vec3(0.16, 0.1, 0.12);
  float crack = step(0.86, fract(z * 1.3 + 0.35 * sin(z * 0.7 + vP.x * 9.0)));
  if (x < 0.42 + wob * 0.6) col = mix(col, vec3(0.78, 0.13, 0.05), smoothstep(0.0, 0.4, heat));
  if (x < 0.27 + wob * 0.4) col = mix(col, vec3(1.0, 0.5, 0.08), smoothstep(0.3, 0.75, heat) * (1.0 - 0.45 * crack));
  if (x < 0.1 + wob * 0.15) col = mix(col, vec3(1.0, 0.93, 0.62), smoothstep(0.6, 0.95, heat) * (0.85 + 0.15 * sin(uTime * 30.0 + z)));
  gl_FragColor = vec4(col, fade);
}`;

// Converging energy streaks (gather / absorb beats): n crossed quads around a centre; the
// vertex shader moves them in, so the CPU only sets uT (0..1). One draw call, built at load.
// Also used by skillBlackPanther.js.
const STREAK_VERT = /* glsl */`
attribute vec3 aDir;
attribute float aSeed;
uniform float uT;
uniform float uR;
varying float vL;
void main() {
  float k = clamp((uT - aSeed * 0.45) / 0.55, 0.0, 1.0);
  float on = step(0.001, k) * (1.0 - step(0.985, k));
  float head = uR * (1.0 - k * k) + 0.06;
  float len = uR * (0.18 + 0.4 * k) * (1.0 - k * k * 0.7);
  vec3 dir = normalize(aDir);
  vec3 side = normalize(cross(dir, abs(dir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  if (position.z > 0.5) side = cross(dir, side);
  float w = 0.045 * (1.0 - position.x * 0.85) * on;
  vec3 p = dir * (head + position.x * len) + side * position.y * w;
  vL = position.x;
  gl_Position = projectionMatrix * viewMatrix * curveWorld(modelMatrix * vec4(p, 1.0));
}`;
const STREAK_FRAG = /* glsl */`
uniform vec3 uColor;
uniform vec3 uHot;
varying float vL;
void main() { gl_FragColor = vec4(mix(uHot, uColor, vL) * (1.0 - vL * 0.85), 1.0); }`;

export function createStreaks(n, color, hot, radius) {
  const P = [], D = [], S = [], idx = [];
  for (let i = 0; i < n; i++) {
    // spread round him, a little flattened, more to the sides and back (seen from the chase camera)
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const u = Math.random() * 1.6 - 0.6;
    const r = Math.sqrt(Math.max(0, 1 - u * u * 0.6));
    const d = [Math.cos(a) * r * 1.3, u, Math.sin(a) * r];
    const seed = Math.random();
    for (let q = 0; q < 2; q++) for (const [l, w] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { P.push(l, w, q); D.push(...d); S.push(seed); }
    const b = i * 8;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 4, b + 5, b + 6, b + 4, b + 6, b + 7);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(D, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(S, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uR: { value: radius }, uColor: { value: new THREE.Color(color) }, uHot: { value: new THREE.Color(hot) } },
    vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 13;
  return mesh;
}

// HUD lock-on: segmented ring, corner brackets, ticks and a centre pip
function drawReticle(g, W) {
  g.clearRect(0, 0, W, W);
  const c = W / 2;
  g.lineCap = 'round';
  const pass = (w, col) => {
    g.lineWidth = w;
    g.strokeStyle = col;
    for (let i = 0; i < 3; i++) { // three arcs
      const a = i * Math.PI * 2 / 3 + 0.3;
      g.beginPath(); g.arc(c, c, W * 0.3, a, a + Math.PI * 2 / 3 - 0.55); g.stroke();
    }
    for (let i = 0; i < 4; i++) { // corner brackets
      const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, o = W * 0.43, l = W * 0.13;
      g.beginPath();
      g.moveTo(c + sx * o, c + sy * (o - l)); g.lineTo(c + sx * o, c + sy * o); g.lineTo(c + sx * (o - l), c + sy * o);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) { // ticks pointing in
      const a = i * Math.PI / 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * W * 0.4, c + Math.sin(a) * W * 0.4);
      g.lineTo(c + Math.cos(a) * W * 0.22, c + Math.sin(a) * W * 0.22);
      g.stroke();
    }
  };
  pass(10, '#1c1016');
  pass(4.5, '#ffffff');
  g.fillStyle = '#1c1016';
  g.beginPath(); g.moveTo(c, c - 9); g.lineTo(c + 9, c); g.lineTo(c, c + 9); g.lineTo(c - 9, c); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(c, c - 4.5); g.lineTo(c + 4.5, c); g.lineTo(c, c + 4.5); g.lineTo(c - 4.5, c); g.fill();
}

export class IronManSkill {
  constructor({ scene, player, obstacles, cameraRig }) {
    this.scene = scene;
    this.player = player;
    this.obstacles = obstacles;
    this.cameraRig = cameraRig;

    this.active = false;
    this.charges = 1;
    this.maxCharges = 1;
    this.duration = DURATION;
    this.maxTime = DURATION;
    this.timeRemaining = 0;
    this.t = 0;
    this.fired = false;
    this.unibeamSvgIcon = UNIBEAM_SVG_ICON;
    this.glow = 0;       // suit glow 0..1
    this.recoil = 0;     // body recoil impulse 0..1
    this.post = 0;       // cool-down after the beam (steam, scorch drifting away)
    this.steamT = 0;

    // beam: one shader cylinder (40 length segments, so the curved world can bend it) + ink hull
    this.root = new THREE.Group();
    this.root.name = 'unibeam';
    this.root.visible = false;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 18, 40, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
    this.beamMat = new THREE.ShaderMaterial({
      uniforms: { uLen: { value: LEN }, uTime: { value: 0 } },
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, fog: false,
    });
    this.inkMat = new THREE.ShaderMaterial({
      uniforms: { uLen: this.beamMat.uniforms.uLen, uTime: this.beamMat.uniforms.uTime },
      vertexShader: BEAM_VERT, fragmentShader: 'void main() { gl_FragColor = vec4(0.11, 0.063, 0.086, 1.0); }',
      side: THREE.BackSide, fog: false,
    });
    this.beam = new THREE.Mesh(geo, this.beamMat);
    this.ink = new THREE.Mesh(geo, this.inkMat);
    for (const m of [this.beam, this.ink]) { m.frustumCulled = false; this.root.add(m); }
    // rippling additive glow round the beam
    this.shellMat = new THREE.ShaderMaterial({
      uniforms: { uLen: this.beamMat.uniforms.uLen, uTime: this.beamMat.uniforms.uTime, uAlpha: { value: 1 } },
      vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    });
    this.shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 40, true).rotateX(Math.PI / 2).translate(0, 0, -0.5), this.shellMat);
    this.shell.frustumCulled = false;
    this.shell.renderOrder = 12;
    this.root.add(this.shell);
    // shock rings running down the beam: one instanced torus (1 draw call)
    this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.11, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 6);
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rings.frustumCulled = false;
    this.root.add(this.rings);
    // muzzle flare at the chest (always faces the camera)
    const flareTex = canvasTex(128, 128, (g, W) => {
      const c = W / 2;
      g.clearRect(0, 0, W, W);
      g.fillStyle = '#7fe9ff';
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, r = i % 2 ? W * 0.2 : W * 0.48;
        i ? g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) : g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(c, c, W * 0.2, 0, 6.283); g.fill();
    });
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, fog: false, depthWrite: false }));
    this.flare.renderOrder = 13;
    this.root.add(this.flare);
    this.tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, fog: false, depthWrite: false }));
    this.tip.renderOrder = 13;
    this.root.add(this.tip);
    scene.add(this.root);

    // charge: converging streaks + reactor glow behind him (both follow the chest)
    const glowTex = createGlowTexture('#ffffff', '#ffffff', 64); // vfxCore's cached glow
    this.charge = new THREE.Group();
    this.charge.visible = false;
    this.streaks = createStreaks(26, 0x3fb8ff, 0xffffff, 2.4);
    this.streaks.visible = true;
    this.charge.add(this.streaks);
    this.core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x8fefff, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true }));
    this.core.renderOrder = 12;
    this.charge.add(this.core);
    scene.add(this.charge);

    // lock-on reticles: one instanced billboard (1 draw call for all six)
    this.reticleMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, drawReticle), transparent: true, depthTest: false, depthWrite: false, fog: false }), RETICLES);
    this.reticleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.reticleMesh.frustumCulled = false;
    this.reticleMesh.renderOrder = 27;
    this.reticleMesh.visible = false;
    for (let i = 0; i < RETICLES; i++) { this.reticleMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.reticleMesh.setColorAt(i, _c.set(0xffffff)); }
    scene.add(this.reticleMesh);
    this.reticles = [];
    for (let i = 0; i < RETICLES; i++) this.reticles.push({ o: null, t: 0 });

    // superheat blooms: one instanced additive billboard pool, scrolls with the world
    this.heatMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), HEATS);
    this.heatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.heatMesh.frustumCulled = false;
    this.heatMesh.renderOrder = 12;
    this.heatMesh.visible = false;
    for (let i = 0; i < HEATS; i++) { this.heatMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.heatMesh.setColorAt(i, _c.set(0)); }
    scene.add(this.heatMesh);
    this.heat = { p: new Float32Array(HEATS * 3), delay: new Float32Array(HEATS), life: new Float32Array(HEATS), size: new Float32Array(HEATS), head: 0 };

    // molten deck strip
    this.scorchMat = new THREE.ShaderMaterial({
      uniforms: { uReach: { value: 0 }, uSpeed: { value: 18 }, uCool: { value: 0 }, uTime: { value: 0 } },
      vertexShader: SCORCH_VERT, fragmentShader: SCORCH_FRAG,
      transparent: true, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const sg = new THREE.PlaneGeometry(1.5, SCORCH_AHEAD + SCORCH_BEHIND, 1, 80).rotateX(-Math.PI / 2)
      .translate(0, 0, (SCORCH_BEHIND - SCORCH_AHEAD) / 2);
    this.scorch = new THREE.Mesh(sg, this.scorchMat);
    this.scorch.frustumCulled = false;
    this.scorch.renderOrder = 4;
    this.scorch.visible = false;
    scene.add(this.scorch);

    // his own suit (built before the skills, hidden under player.root): rim + emissive + pose
    this.suit = [];
    this.pose = null;
    const model = player && player.root && player.root.children.find((c) => c.name === 'ironman');
    if (model) {
      this.pose = model.userData.fx || null;
      model.traverse((o) => {
        const mt = o.isMesh && o.material;
        if (!mt || o.userData.isOutline || !mt.userData || !mt.userData.fx) return;
        const u = mt.userData.fx;
        this.suit.push({ mt, u, rim: u.fxRimColor.value.clone(), rs: u.fxRimStrength.value, rt: u.fxRimThreshold.value, e: mt.emissiveIntensity });
      });
    }
  }

  getChestPosition() {
    const p = this.player;
    return _p.set(p.x, p.y + (p.sliding ? 0.45 : 0.88), -0.3);
  }

  // obstacles in the line of fire (his lane, up to 200 m)
  _inLine(o) {
    return Math.abs(o.x - this.player.x) <= 2.0 && o.z >= -LEN && o.z <= 4.0;
  }

  _destroyObstaclesInRange(fx = true) {
    const list = this.obstacles.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (!this._inLine(o)) continue;
      if (fx) {
        const cy = o.parts && o.parts[0] ? (o.parts[0].y0 + o.parts[0].y1) * 0.5 : 1;
        const z = Math.min(o.z, -1);
        const delay = this.t < LOCK + SHOOT ? Math.max(0, (-z / LEN) * SHOOT - (this.t - LOCK)) : 0;
        const at = { x: o.x, y: cy, z };
        // superheat glow first, then the slag bursts out of it
        const h = 1.2 + (o.parts && o.parts[0] ? (o.parts[0].y1 - o.parts[0].y0) : 1);
        this._heat(o.x, cy, z, delay, h);
        if ((o.length || 0) > 4 && z > -90) this._heat(o.x, cy, z - o.length * 0.6, delay + 0.03, h * 1.1); // long wagons glow along
        chunkBurst(at, { n: 10, force: 9, size: 0.26, colors: SLAG, delay: delay + 0.08 });
        sparkBurst(at, { n: 10, speed: 9, colors: [0xffd23a, 0xff8a1e, 0xffffff], delay: delay + 0.08, life: 0.45, grav: 9 });
        if (z > -60) puffBurst({ x: o.x, y: cy + 0.3, z }, { n: 3, size: 0.8, speed: 1.6, rise: 2.4, life: 0.9, colors: SMOKE, delay: delay + 0.14, drag: 2 });
      }
      this.obstacles.remove(o);
    }
  }

  _heat(x, y, z, delay, size) {
    const H = this.heat;
    const i = H.head;
    H.head = (H.head + 1) % HEATS;
    H.p[i * 3] = x; H.p[i * 3 + 1] = y; H.p[i * 3 + 2] = z;
    H.delay[i] = delay; H.life[i] = 0.55; H.size[i] = size;
  }

  activate(duration) {
    if (this.active || this.charges <= 0) return false;
    this.charges--;
    this.active = true;
    // the upgrade lengthens the post-shot hold only: LOCK / SHOOT timings stay fixed
    const dur = Number.isFinite(duration) && duration > 0 ? duration : DURATION;
    this.duration = dur;
    this.maxTime = dur;
    this.timeRemaining = dur;
    this.t = 0;
    this.fired = false;
    this.post = 0;
    this.root.visible = false;
    this.scorch.visible = false;

    // lock-on: reticles on the nearest targets in the lane
    const targets = this.obstacles.active.filter((o) => this._inLine(o) && o.z > -70).sort((a, b) => b.z - a.z);
    this.reticles.forEach((r, i) => {
      r.o = targets[i] || null;
      r.t = -i * 0.035;
    });
    const chest = this.getChestPosition();
    this.charge.visible = true;
    this.streaks.visible = true;
    // imploding ring: the energy is pulled in
    burst('ring', chest, { color: PALETTE.cyan, size: 3.2, grow: 0.35, life: LOCK, additive: true });
    this.obstacles.grace(LOCK + 0.2);
    sfx('ironOn', { position: chest.clone() });
    emit('unibeam', { position: chest.clone() });
    return true;
  }

  _fire() {
    this.fired = true;
    const chest = this.getChestPosition();
    this.root.visible = true;
    this.streaks.visible = false;
    hitStop(0.06);
    impactFrame({ at: chest, bg: 0xfff4d6, dot: 0xffd99a, line: PALETTE.red });
    sticker('bwoom', _s.set(this.player.x > 0.5 ? -1.2 : 1.2, 2.3, -1.4), { follow: this.player.root, life: 0.8 });
    kick(-0.45 * (reduceMotion ? 0.5 : 1)); // recoil
    triggerCameraShake(this.cameraRig, 0.22 * MOTION, 0.35);
    this.recoil = 1;
    burst('ring', chest, { color: 0xffffff, size: 0.5, grow: 4.2, life: 0.3, additive: true });
    sparkBurst(chest, { n: 14, speed: 7, colors: [PALETTE.cyan, 0xffffff, PALETTE.gold], scroll: false });
    sfx('venomBlastNova', { position: chest.clone() });
    this.reticleMesh.visible = false;
    // molten deck: laid under the beam, follows his lane
    this.scorch.visible = true;
    this.scorch.position.set(this.player.x, 0.025, 0);
    this.scorchMat.uniforms.uCool.value = 0;
    this.scorchMat.uniforms.uReach.value = 0;
    this._destroyObstaclesInRange();
    this._updateBeam(chest, 0); // the freeze frame already shows the beam leaving the chest
  }

  update(time, dt) {
    this._suit(dt);
    this._updateHeat(dt);
    if (!this.active) { this._after(dt); return; }
    this.timeRemaining -= dt;
    this.t += dt;
    const chest = this.getChestPosition();
    this.charge.position.copy(chest);

    if (!this.fired) {
      this._updateCharge();
      this._updateReticles(dt);
      if (this.t >= LOCK) this._fire();
    } else {
      this._updateBeam(chest, dt);
      this._destroyObstaclesInRange();
      if (!reduceMotion && Math.random() < 0.3) this.cameraRig.shake(0.03, 0.08);
    }
    if (this.timeRemaining <= 0) this.deactivate(true);
  }

  _updateCharge() {
    const k = Math.min(1, this.t / LOCK);
    this.streaks.material.uniforms.uT.value = k;
    // the reactor glow swells behind his back (peeks round his silhouette), flickering
    const s = (0.4 + 2.1 * k * k) * (1 + 0.08 * Math.sin(this.t * 70));
    this.core.scale.setScalar(s);
    this.core.material.opacity = 0.35 + 0.6 * k;
  }

  // suit glow (rim + emissive) and the unibeam pose, from the skill's phase
  _suit(dt) {
    let target = 0;
    if (this.active) target = this.fired ? Math.min(1, 0.75 + Math.max(0, this.timeRemaining) * 0.5) : Math.min(1, this.t / LOCK);
    this.glow += (target - this.glow) * Math.min(1, dt * (target > this.glow ? 30 : 4));
    this.recoil = Math.max(0, this.recoil - dt * 3.2);
    if (this.pose) {
      this.pose.beam = this.active ? Math.min(1, this.t / (LOCK * 0.8)) * Math.min(1, Math.max(0, this.timeRemaining) / 0.3) : 0;
      this.pose.recoil = this.recoil * this.recoil;
    }
    const g = this.glow;
    for (const s of this.suit) {
      s.u.fxRimColor.value.copy(s.rim).lerp(_c.set(0xbff6ff), g);
      s.u.fxRimStrength.value = s.rs + (0.95 - s.rs) * g;
      s.u.fxRimThreshold.value = s.rt + (0.42 - s.rt) * g;
      s.mt.emissiveIntensity = s.e + 1.8 * g;
    }
  }

  // after the beam: back vents puff steam, the molten strip drifts away and cools
  _after(dt) {
    if (this.post <= 0) return;
    this.post -= dt;
    const running = game.state && game.state.mode === 'running' && !game.halted;
    const dz = running ? (game.state.speed || 0) * dt : 0;
    if (this.scorch.visible) {
      this.scorch.position.z += dz;
      const u = this.scorchMat.uniforms;
      u.uCool.value += dt;
      u.uTime.value += dt;
      if (u.uCool.value > 2) this.scorch.visible = false;
    }
    this.steamT -= dt;
    if (this.post > 1.0 && this.steamT <= 0) {
      this.steamT = 0.06;
      const p = this.player;
      const s = Math.random() < 0.5 ? -1 : 1;
      // out of the back vents, past the shoulders, curling up beside the big helmet
      // (beside the helmet, not in front of him: a puff between him and the camera would x-ray him)
      puffBurst({ x: p.x + s * 0.34, y: p.y + 1.05, z: 0.02 }, { n: 1, size: 0.32, speed: 0.4, rise: 2.6, life: 0.5, colors: [0xffffff, 0xe6f4f8], drag: 2.5, scroll: false, vz: 0.25 });
    }
    if (this.post <= 0) this.scorch.visible = false;
  }

  _updateHeat(dt) {
    const H = this.heat, mesh = this.heatMesh;
    const running = game.state && game.state.mode === 'running' && !game.halted;
    const dz = running ? (game.state.speed || 0) * dt : 0;
    const cam = this.cameraRig && this.cameraRig.camera;
    let alive = 0;
    for (let i = 0; i < HEATS; i++) {
      if (H.life[i] <= 0) continue;
      H.p[i * 3 + 2] += dz;
      alive++;
      if (H.delay[i] > 0) { H.delay[i] -= dt; mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      H.life[i] -= dt;
      const t = 1 - Math.max(0, H.life[i]) / 0.55;
      if (H.life[i] <= 0 || !cam) { mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      // white-hot -> orange -> deep red -> out
      if (t < 0.25) _c.setRGB(1, 0.95 - t * 1.6, 0.7 - t * 2.4);
      else _c.setRGB(1 - (t - 0.25) * 0.6, Math.max(0.08, 0.55 - (t - 0.25) * 0.9), 0.08);
      _c.multiplyScalar(1 - t * t);
      mesh.setColorAt(i, _c);
      const s = H.size[i] * (0.7 + 1.6 * (1 - (1 - t) ** 3));
      mesh.setMatrixAt(i, _m.compose(_k.set(H.p[i * 3], H.p[i * 3 + 1], H.p[i * 3 + 2]), cam.quaternion, _s.set(s, s, s)));
    }
    mesh.visible = alive > 0;
    if (alive > 0) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }

  _updateReticles(dt) {
    const cam = this.cameraRig.camera;
    const mesh = this.reticleMesh;
    let shown = 0;
    for (let i = 0; i < RETICLES; i++) {
      const r = this.reticles[i];
      r.t += dt;
      if (!r.o || r.t < 0 || !this.obstacles.active.includes(r.o)) { mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      const o = r.o;
      const cy = o.parts && o.parts[0] ? (o.parts[0].y0 + o.parts[0].y1) * 0.5 : 1;
      _k.set(o.x, cy, Math.min(o.z, -1));
      const dist = cam.position.distanceTo(_k);
      const k = Math.min(1, r.t / 0.12);
      const locked = k >= 1;
      // swoops in large and spinning, snaps to size; on lock a gold blink, then a red pulse
      const size = dist * 0.12 * (2.2 - 1.2 * (1 - (1 - k) ** 3)) * (locked ? 1 + 0.12 * Math.sin(r.t * 40) : 1);
      _q.setFromAxisAngle(_z, (1 - k) * 1.6 + (locked ? 0 : r.t * 4));
      _q.premultiply(cam.quaternion);
      mesh.setMatrixAt(i, _m.compose(_k, _q, _s.set(size, size, size)));
      mesh.setColorAt(i, _c.set(!locked ? 0xffffff : r.t < 0.17 ? PALETTE.gold : PALETTE.red));
      shown++;
    }
    mesh.visible = shown > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  _updateBeam(chest, dt) {
    const age = this.t - LOCK;
    const fade = Math.min(1, Math.max(0, this.timeRemaining / 0.3));
    const pulse = 1 + Math.sin(age * 60) * 0.06;
    const r = 0.32 * fade * pulse;
    const reach = Math.min(1, age / SHOOT);
    this.root.position.copy(chest);
    this.beamMat.uniforms.uLen.value = LEN * reach;
    this.beamMat.uniforms.uTime.value += dt;
    this.beam.scale.set(r, r, 1);
    this.ink.scale.set(r * 1.25 + 0.025, r * 1.25 + 0.025, 1);
    const sr = (0.95 + 0.25 * Math.sin(age * 23)) * Math.max(fade, 0.01);
    this.shell.scale.set(sr, sr, 1);
    this.shellMat.uniforms.uAlpha.value = 0.8 * fade;
    // muzzle + racing tip
    const f = (0.9 + 0.25 * Math.sin(age * 50)) * Math.max(fade, 0.2);
    this.flare.scale.setScalar(f * 1.25);
    this.flare.material.rotation = age * 6;
    this.tip.visible = reach < 1;
    this.tip.position.set(0, 0, -LEN * reach);
    this.tip.scale.setScalar(1.6 + reach * 6);
    // reactor glow keeps blazing behind him
    this.core.scale.setScalar((2.2 + 0.4 * Math.sin(age * 45)) * Math.max(fade, 0.1));
    this.core.material.opacity = 0.9 * fade;
    // shock rings: born at the chest, race forward, grow, shrink away
    for (let i = 0; i < 6; i++) {
      const k = ((age * 1.8 + i / 6) % 1);
      const z = -k * 45;
      const s = (r + 0.14) * (1 + k * 1.8) * (1 - k * k);
      this.rings.setMatrixAt(i, _m.compose(_s.set(0, 0, z), _q.identity(), _k.setScalar(s)));
    }
    this.rings.instanceMatrix.needsUpdate = true;
    // molten deck follows his lane under the beam
    const u = this.scorchMat.uniforms;
    this.scorch.position.x += (this.player.x - this.scorch.position.x) * Math.min(1, dt * 14);
    u.uReach.value = Math.min(SCORCH_AHEAD, LEN * reach);
    u.uSpeed.value = (game.state && game.state.speed) || 18;
    u.uTime.value += dt;
  }

  absorbHit(hit) {
    if (!this.active) return false;
    const hitPos = (hit && hit.position) ? hit.position : this.getChestPosition();
    if (hit && hit.obstacle) {
      chunkBurst(hitPos, { n: 12, force: 10, size: 0.26, colors: SLAG });
      sparkBurst(hitPos, { n: 10, speed: 9, colors: [PALETTE.cyan, 0xffffff, 0xff8a1e] });
      this._heat(hitPos.x, hitPos.y, hitPos.z, 0, 1.6);
      this.obstacles.remove(hit.obstacle);
    }
    triggerCameraShake(this.cameraRig, 0.2 * MOTION, 0.3);
    this.obstacles.grace(1.5);
    sfx('crash', { position: hitPos.clone() });
    return true;
  }

  deactivate(expired = false) {
    if (!this.active) return;
    this.active = false;
    this.timeRemaining = 0;
    this.root.visible = false;
    this.charge.visible = false;
    this.reticleMesh.visible = false;
    for (const r of this.reticles) r.o = null;
    if (this.fired) { this.post = 1.6; this.steamT = 0; } // steam + the scorch drifting away
    else this.scorch.visible = false;
    this.obstacles.grace(1.5);
    sfx('ironOff');
    emit('unibeamEnd', { expired });
  }

  reset() {
    this.deactivate(false);
    this.charges = this.maxCharges;
    this.post = 0;
    this.glow = 0;
    this.recoil = 0;
    this.scorch.visible = false;
    this.heat.life.fill(0);
    this.heatMesh.visible = false;
    this._suit(1);
  }

  dispose() {
    this.reset();
  }
}

export function createIronManSkill({ scene, player, obstacles, cameraRig }) {
  return new IronManSkill({ scene, player, obstacles, cameraRig });
}
