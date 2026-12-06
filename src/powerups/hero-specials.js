// powerups/hero-specials.js — hero special skills manager + Hulk, Captain America, Miles.
// Look: "Spider-Verse comic + vinyl toy" (vfxCore.js): cel-shaded outlined shapes, halftone,
// stickers, impact frames, hit-stop, squash & stretch. Everything is built at load and pooled.
//
// 1. HULK "Gamma Smash" (6 s): crouch -> power hop with both fists raised overhead, gamma light
//    gathering in them, the camera eases back (the held breath) -> slam (or a ground pound when
//    used mid-air): freeze frame, comic panel, a double lime shock ring, a glowing fissure that
//    races 8 m up the deck with outlined slabs heaving up along it in a domino wave and crashing
//    back in dust, cracks cooling white -> lime -> green -> ink. Hulk runs 12 % bigger, every
//    step thumps the camera and stamps a small glowing crack; everything in reach bursts into
//    rubble (same reach / grace as before).
// 2. CAPTAIN AMERICA "Shield Surf" (8 s): a big glossy shield (rings + raised star) under his
//    boots, 0.32 m hover (0.22 sliding), a star-spangled ribbon streaming off the shield (it
//    carves S-curves on every lane change), rail sparks that flare on the outside of a carve, a
//    glint on the rim now and then. A block: GONG!, three concentric shock rings + two air rings,
//    star burst, freeze frame, Cap's throwing arm snaps out and the shield ricochets off the hit
//    and back onto his back (same 0.38 s exit), the skill ends (1.5 s grace).
// 3. MILES "Venom Strike" (7 s, +10 m/s): animates "on twos" (12 fps), gold bio-electric arcs hug
//    his limbs, jump between them and down to the deck, red / cyan chromatic afterimages trail
//    behind him (they lag through lane changes), BZZT! + halftone burst on activation, a
//    camouflage shimmer for the last 0.6 s that ripples away when the skill ends. A block: ZZAP!,
//    a branching lightning fork from his palm into the hit, and the skill ends (1.5 s grace).
// Reduced motion: no camera kicks or comic panels, shakes at a quarter, no glitch flicker.
// Kitty, Batman, Raimi, Iron Man and Black Panther live in their own skill files.

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { emit } from '../events.js';
import { game } from '../game.js';
import { toonMaterial, addOutline } from '../models/toon.js';
import {
  initVfx, updateVfx, resetVfx, VFX_TEXTURES, INK, updateCameraFov,
  chunkBurst, puffBurst, sparkBurst, spark, sticker, burst, groundRing, impactFrame,
  hitStop, kick, sfx, ghostLayer, ghostMaterial, rigOf, canvasTex,
} from '../vfxCore.js';
import { createHelloKittySkill } from './skillHelloKitty.js';
import { createBatmanSkill } from './skillBatman.js';
import { createSpiderman2002Skill, SLINGSHOT_BASE_DURATION } from './skillSpiderman2002.js';
import { createIronManSkill } from './skillIronMan.js';
import { createBlackPantherSkill } from './skillBlackPanther.js';

export const HERO_SKINS = ['hulk', 'cap', 'miles', 'kitty', 'batman', 'raimi', 'ironman', 'panther'];

// every canvas texture of the effects (filled at construction, read by main.js's warm-up)
export const HERO_SPECIAL_TEXTURES = VFX_TEXTURES;

const HULK = { glow: 0xe4ff8c, hot: 0xfaffd8, dim: 0x4f8f34, rock: [0xa8a3b5, 0xc9c3d6, 0x8a8499, 0x6cb83e], dust: [0xeee9de, 0xdcd5c7] };
const MILES = { gold: 0xffd23a, white: 0xfff6c8, red: 0xe0263f, cyan: 0x36c8ff };
const CAP = { blue: 0x2f57b5, red: 0xd23a3a, white: 0xf4f4f6, sparks: [0xffd23a, 0xffe98a, 0xffffff] };

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _p = new THREE.Vector3();
const _o0 = new THREE.Vector3();
const _d0 = new THREE.Vector3(), _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);
const smooth = (t) => t * t * (3 - 2 * t);
const REDUCED = typeof matchMedia === 'function' && !!matchMedia('(prefers-reduced-motion: reduce)')?.matches;

// ------------------------------------------------------------------ HULK: gamma ground crack
// One ShaderMaterial mesh holds the glow pool, the ink cracks and their gamma cores: a ring of
// radial cracks plus a fissure that races 8 m up the deck (revealed by distance, so it runs
// ahead of him), glowing white-hot at its tip and cooling to ink. Twelve outlined slabs
// (one InstancedMesh + its ink hull) heave up around the crater and along the fissure in a
// domino wave, hang, crash back and sink. 3 draw calls; scrolls away with the world.
const CRACK_VERT = /* glsl */`
attribute float aKind;
attribute float aD;
varying float vKind;
varying float vD;
void main() {
  vKind = aKind;
  vD = aD;
  gl_Position = projectionMatrix * viewMatrix * curveWorld(modelMatrix * vec4(position, 1.0));
}`;
// colours are sRGB literals (a ShaderMaterial writes them straight to the canvas)
const CRACK_FRAG = /* glsl */`
uniform float uReveal;
uniform float uHeat;
uniform float uAlpha;
varying float vKind;
varying float vD;
vec3 heat(float h) {
  vec3 ink = vec3(0.11, 0.063, 0.086);
  vec3 dim = vec3(0.16, 0.32, 0.12);
  vec3 gam = vec3(0.42, 0.80, 0.22);
  vec3 lime = vec3(0.89, 1.0, 0.55);
  vec3 hot = vec3(1.0, 1.0, 0.88);
  if (h < 0.25) return mix(ink, dim, h * 4.0);
  if (h < 0.5) return mix(dim, gam, (h - 0.25) * 4.0);
  if (h < 0.75) return mix(gam, lime, (h - 0.5) * 4.0);
  return mix(lime, hot, (h - 0.75) * 4.0);
}
void main() {
  if (vD > uReveal) discard;
  vec3 col = vec3(0.11, 0.063, 0.086);
  if (vKind > 0.5) {
    float tip = clamp(1.0 - (uReveal - vD) / 1.5, 0.0, 1.0); // white-hot running tip
    col = heat(clamp(uHeat - (vKind - 1.0) * 0.18 + tip * 0.6, 0.0, 1.0));
  }
  gl_FragColor = vec4(col, uAlpha);
}`;

const FISSURE = 14; // longer than the 5.2 m reach: the world scrolls it under him in ~1 s
function createGammaCrack(scene) {
  const root = new THREE.Group();
  root.name = 'hulkCrack';
  root.visible = false;
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // fissure path: x jitter per 0.82 m, from the slam point straight up the deck (-z)
  const fx = [0];
  for (let i = 1; i <= 18; i++) fx.push((rand() - 0.5) * 0.55);
  const fissureX = (d) => { const f = Math.min(17.99, d / 0.82), i = Math.floor(f); return fx[i] + (fx[i + 1] - fx[i]) * (f - i); };

  const pos = [], kind = [], dist = [], idx = [];
  const vert = (x, y, z, k) => { pos.push(x, y, z); kind.push(k); dist.push(Math.hypot(x, z)); return pos.length / 3 - 1; };
  // polyline [[x, z], ...] -> quad strip, width w0 -> w1
  const strip = (pts, w0, w1, y, k) => {
    let prev = null;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b[0] - a[0], tz = b[1] - a[1], L = Math.hypot(tx, tz) || 1;
      const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2;
      const l = vert(pts[i][0] - (tz / L) * w, y, pts[i][1] + (tx / L) * w, k);
      vert(pts[i][0] + (tz / L) * w, y, pts[i][1] - (tx / L) * w, k);
      if (prev !== null) idx.push(prev, prev + 1, l, prev + 1, l + 1, l);
      prev = l;
    }
  };
  // glow pool under the crater slabs (dimmer kind 2)
  const c0 = vert(0, 0.012, 0, 2);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2, r = 0.95 + (i % 2) * 0.12;
    vert(Math.cos(a) * r, 0.012, Math.sin(a) * r, 2);
    if (i) idx.push(c0, c0 + i, c0 + i + 1);
  }
  // radial cracks (none straight ahead: the fissure is there) and fissure branches
  const lines = [];
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + 0.55 + (i / 9) * (Math.PI * 2 - 1.1) + rand() * 0.2;
    const len = 1.0 + rand() * 1.4;
    const pts = [];
    let ang = a;
    for (let k = 0; k <= 4; k++) { const r = 0.7 + (len * k) / 4; ang += (rand() - 0.5) * 0.35; pts.push([Math.cos(ang) * r, Math.sin(ang) * r]); }
    lines.push([pts, 0.16, 0.03, 0.065]);
  }
  const fis = [];
  for (let d = 0; d <= FISSURE + 0.01; d += 0.41) fis.push([fissureX(d) + (rand() - 0.5) * 0.08, -d]);
  lines.push([fis, 0.6, 0.12, 0.26]);
  for (const d0 of [1.4, 2.9, 4.4, 5.8, 7.1, 8.9, 10.6, 12.2]) {
    const s = rand() < 0.5 ? -1 : 1, pts = [];
    let x = fissureX(d0), z = -d0;
    for (let k = 0; k < 4; k++) { pts.push([x, z]); x += s * (0.28 + rand() * 0.18); z -= 0.1 + rand() * 0.3; }
    lines.push([pts, 0.16, 0.02, 0.06]);
  }
  for (const [pts, w0, w1] of lines) strip(pts, w0, w1, 0.016, 0);         // ink first ...
  for (const [pts, , , wc] of lines) strip(pts, wc, wc * 0.25, 0.02, 1);    // ... gamma cores over it
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  geo.setAttribute('aD', new THREE.Float32BufferAttribute(dist, 1));
  geo.setIndex(idx);
  const U = { uReveal: { value: 0 }, uHeat: { value: 1 }, uAlpha: { value: 1 } };
  const crack = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U, vertexShader: CRACK_VERT, fragmentShader: CRACK_FRAG,
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  crack.frustumCulled = false;
  crack.renderOrder = 4;
  root.add(crack);

  // slabs: x from -0.7 (the end that rises, toward the crack) to 0 (hinge), z across
  const shape = new THREE.Shape([[0, -0.28], [-0.2, -0.32], [-0.44, -0.24], [-0.64, -0.29], [-0.72, -0.04], [-0.66, 0.2], [-0.42, 0.31], [-0.2, 0.24], [0, 0.3]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.05, 0);
  const hull = slabGeo.clone(); // normals out from the middle: a gap-free ink hull on a faceted slab
  {
    const p = hull.attributes.position, n = [], v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(_hullC).normalize(); n.push(v.x, v.y, v.z); }
    hull.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  }
  const slabs = [];
  const add = (x, z, yaw, peak, sx, sz) => slabs.push({ x, z, yaw, peak, sx, sz, delay: Math.hypot(x, z) / 42, crashed: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    add(Math.cos(a) * 1.15, Math.sin(a) * 1.15, -a, 0.75 + rand() * 0.35, 1.05 + rand() * 0.35, 1.0 + rand() * 0.3);
  }
  for (let k = 0; k < 8; k++) {
    const d = 1.7 + k * 1.35, side = k % 2 ? 1 : -1;
    add(fissureX(d) + side * 0.95, -d, side > 0 ? 0 : Math.PI, 0.55 + rand() * 0.35, 1.15 + rand() * 0.35, 1.1 + rand() * 0.4);
  }
  const slabMesh = new THREE.InstancedMesh(slabGeo, toonMaterial(0xffffff), slabs.length);
  slabMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const tones = [0x9a93a6, 0xb5afc2, 0x857e92, 0xa89f90];
  for (let i = 0; i < slabs.length; i++) { slabMesh.setColorAt(i, _c0.setHex(tones[i % 4])); slabMesh.setMatrixAt(i, _m0.makeScale(0, 0, 0)); }
  slabMesh.frustumCulled = false;
  const ink = addOutline(slabMesh, 0.05, INK);
  ink.geometry = hull;
  root.add(slabMesh);
  scene.add(root);

  let t = -1;
  return {
    root,
    slabs,
    trigger(x, y, z) {
      root.position.set(x, y, z);
      root.scale.set(Math.random() < 0.5 ? -1 : 1, 1, 1); // mirrored now and then: never the same crack twice in a row
      root.visible = true;
      for (const s of slabs) s.crashed = false;
      t = 0;
      this.update(0, 0);
    },
    update(dt, dz) {
      if (t < 0) return;
      t += dt;
      root.position.z += dz;
      if (t > 2.4) { this.hide(); return; }
      U.uReveal.value = 0.35 + t * 42;
      // white-hot -> lime -> gamma green -> dim -> ink
      U.uHeat.value = t < 0.05 ? 1 : t < 0.3 ? 1 - 0.25 * (t - 0.05) / 0.25 : t < 1.0 ? 0.75 - 0.27 * (t - 0.3) / 0.7 : Math.max(0, 0.48 - 0.48 * (t - 1.0) / 1.2);
      U.uAlpha.value = t < 2.0 ? 1 : 1 - (t - 2.0) / 0.4;
      const sx = root.scale.x;
      for (let i = 0; i < slabs.length; i++) {
        const s = slabs[i], u = t - s.delay;
        if (u < 0) { slabMesh.setMatrixAt(i, _m0.makeScale(0, 0, 0)); continue; }
        let th, lift = 0;
        if (u < 0.06) { const k = u / 0.06; th = s.peak * 1.15 * (1 - (1 - k) * (1 - k)); lift = 0.24 * k; }  // heave
        else if (u < 0.24) { const k = (u - 0.06) / 0.18; th = s.peak * (1.15 - 0.08 * k); lift = 0.24 + 0.05 * Math.sin(k * Math.PI); } // hang
        else if (u < 0.34) { const k = (u - 0.24) / 0.1; th = s.peak * (1.07 - 0.85 * k * k); lift = 0.24 * (1 - k * k); } // crash
        else if (u < 0.48) { th = s.peak * (0.22 + 0.12 * Math.sin(((u - 0.34) / 0.14) * Math.PI)); }   // bounce
        else th = s.peak * 0.22;
        if (u >= 0.34 && !s.crashed) {
          s.crashed = true;
          if (i % 2 === 0) { // dust squeezed out where the slab lands
            const cx = root.position.x + sx * (s.x - Math.cos(s.yaw) * 0.4), cz = root.position.z + s.z + Math.sin(s.yaw) * 0.4;
            puffBurst({ x: cx, y: root.position.y + 0.05, z: cz }, { n: 2, size: 0.55, speed: 1.6, rise: 0.5, life: 0.65, colors: HULK.dust });
          }
        }
        let k = 1;
        if (t > 1.6) { k = Math.max(0, 1 - (t - 1.6) / 0.6); lift -= 0.12 * (1 - k); }
        _q0.setFromEuler(_e0.set(0, s.yaw, -th, 'YZX'));
        slabMesh.setMatrixAt(i, _m0.compose(_p0.set(s.x, lift, s.z), _q0, _s0.set(s.sx * k, k, s.sz * k)));
      }
      slabMesh.instanceMatrix.needsUpdate = true;
    },
    hide() { t = -1; root.visible = false; },
  };
}
const _c0 = new THREE.Color();
const _m0 = new THREE.Matrix4();
const _q0 = new THREE.Quaternion();
const _e0 = new THREE.Euler();
const _p0 = new THREE.Vector3();
const _s0 = new THREE.Vector3();
const _hullC = new THREE.Vector3(-0.36, 0.02, 0);

// ------------------------------------------------------------------ HULK: footstep stamps
// Every heavy step stamps a small glowing crack star on the deck (pooled, 1 draw call).
function createStamps(scene) {
  const tex = canvasTex(128, 128, (g, W) => {
    g.clearRect(0, 0, W, W);
    const c = W / 2;
    let s = 11;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [col, w] of [['#1c1016', 9], ['#d7f77c', 3.5]]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      s = 11;
      for (let i = 0; i < 7; i++) {
        let a = (i / 7) * Math.PI * 2 + r() * 0.4, x = c, y = c;
        g.beginPath();
        g.moveTo(x, y);
        const len = W * (0.28 + r() * 0.16);
        for (let k = 1; k <= 3; k++) { a += (r() - 0.5) * 0.6; x = c + Math.cos(a) * len * k / 3; y = c + Math.sin(a) * len * k / 3; g.lineTo(x, y); }
        g.stroke();
      }
    }
    g.fillStyle = '#1c1016';
    g.beginPath(); g.arc(c, c, W * 0.12, 0, 6.283); g.fill();
    g.fillStyle = '#eaff9c';
    g.beginPath(); g.arc(c, c, W * 0.075, 0, 6.283); g.fill();
  });
  const N = 6;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  for (let i = 0; i < N; i++) mesh.setMatrixAt(i, _m0.makeScale(0, 0, 0));
  scene.add(mesh);
  const S = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, rot: 0, size: 1, life: 0 }));
  let head = 0;
  return {
    mesh,
    spawn(x, y, z, size) {
      const s = S[head];
      head = (head + 1) % N;
      s.x = x; s.y = y + 0.02; s.z = z; s.rot = Math.random() * 6.283; s.size = size; s.life = 0.9;
      mesh.visible = true;
    },
    update(dt, dz) {
      if (!mesh.visible) return;
      let alive = 0;
      for (let i = 0; i < N; i++) {
        const s = S[i];
        if (s.life <= 0) { mesh.setMatrixAt(i, _m0.makeScale(0, 0, 0)); continue; }
        s.life -= dt;
        s.z += dz;
        alive++;
        const age = 0.9 - s.life;
        const k = s.size * (age < 0.06 ? 0.5 + (age / 0.06) * 0.6 : age < 0.14 ? 1.1 - (age - 0.06) * 1.25 : s.life < 0.2 ? Math.max(0, s.life / 0.2) : 1);
        _q0.setFromAxisAngle(_Y, s.rot);
        mesh.setMatrixAt(i, _m0.compose(_p0.set(s.x, s.y, s.z), _q0, _s0.set(k, 1, k)));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (!alive) mesh.visible = false;
    },
    clear() { for (const s of S) s.life = 0; this.update(0, 0); mesh.visible = false; },
  };
}
const _Y = new THREE.Vector3(0, 1, 0);

// ------------------------------------------------------------------ CAP: the surf shield
// A domed lathe with hard-banded vertex colours (red / white / red rings, blue centre), a raised
// glossy star on an ink star, a silver lip; ink outline. Gloss + rim = the fake metal highlight.
function createShieldBoard() {
  const root = new THREE.Group();
  root.name = 'vibraniumShieldBoard';
  const spin = new THREE.Group();
  root.add(spin);
  const R = 0.58;
  const h = (r) => 0.085 * (1 - (r / R) ** 2);
  const bands = [[0, 0.2, 0x2a5bc4], [0.2, 0.31, 0xc8202f], [0.31, 0.42, 0xf4f4f6], [0.42, 0.53, 0xc8202f], [0.53, R, 0xdfe3ec]];
  const prof = [], cols = [];
  for (const [r0, r1, col] of bands) {
    for (const r of [r0 + 0.0015, (r0 + r1) / 2, r1]) { prof.push(new THREE.Vector2(r, h(r))); cols.push(col); }
  }
  prof.push(new THREE.Vector2(R + 0.006, -0.02), new THREE.Vector2(R * 0.82, -0.045), new THREE.Vector2(0.001, -0.05));
  cols.push(0xdfe3ec, 0x26324d, 0x26324d);
  prof.reverse(); // lathe winding: bottom centre -> rim -> top centre faces outward
  cols.reverse();
  const segs = 48;
  const geo = new THREE.LatheGeometry(prof, segs);
  const colors = [];
  const cc = new THREE.Color();
  for (let i = 0; i <= segs; i++) for (let j = 0; j < prof.length; j++) { cc.setHex(cols[j]).convertSRGBToLinear(); colors.push(cc.r, cc.g, cc.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geo, toonMaterial(0xffffff, {
    vertexColors: true,
    gloss: { color: 0xffffff, threshold: 0.93, strength: 0.85 },
    rim: { color: 0xffffff, threshold: 0.7, strength: 0.35 },
  }));
  addOutline(dome, 0.022, INK);
  spin.add(dome);

  const starShape = (R1, r1) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r1 : R1;
      i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    return s;
  };
  const inkStar = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.205, 0.088)).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: INK }));
  inkStar.position.y = h(0) + 0.002;
  const starGeo = new THREE.ExtrudeGeometry(starShape(0.17, 0.07), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }).rotateX(-Math.PI / 2);
  const star = new THREE.Mesh(starGeo, toonMaterial(0xf6f7fb, { gloss: { color: 0xffffff, threshold: 0.9, strength: 1 }, rim: { color: 0xffffff, threshold: 0.6, strength: 0.4 } }));
  star.position.y = h(0) + 0.004;
  spin.add(inkStar, star);
  root.visible = false;
  return { root, spin };
}

// ------------------------------------------------------------------ CAP: star-spangled ribbon
// A flat energy ribbon streaming back off the shield: a history of the shield's position that
// scrolls with the world, so every lane change carves an S into it and every jump a hump.
// Blue field with white stars, red / white stripes, ink edges (one canvas texture, 1 draw call).
const RIB = 26;
function createRibbon(scene) {
  const tex = canvasTex(256, 64, (g, W, H) => {
    const band = (y0, y1, col) => { g.fillStyle = col; g.fillRect(0, y0, W, y1 - y0); };
    band(0, H, '#1c1016');
    band(5, 25, '#2a5bc4');
    band(25, 33, '#f4f4f6');
    band(33, 42, '#d23a3a');
    band(42, 50, '#f4f4f6');
    band(50, 59, '#d23a3a');
    g.fillStyle = '#ffffff';
    for (let x = 16; x < W; x += 32) { // little stars in the blue field
      const c = 15, R = 7, r = 2.9;
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * rr, c + Math.sin(a) * rr); }
      g.closePath();
      g.fill();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  const pos = new Float32Array(RIB * 2 * 3), uv = new Float32Array(RIB * 2 * 2), col = new Float32Array(RIB * 2 * 4);
  const idx = [];
  for (let i = 0; i < RIB; i++) {
    const a = Math.pow(1 - i / (RIB - 1), 1.3);
    for (let j = 0; j < 2; j++) {
      uv.set([i / 5, j], (i * 2 + j) * 2);
      col.set([1, 1, 1, a], (i * 2 + j) * 4);
    }
    if (i) idx.push((i - 1) * 2, (i - 1) * 2 + 1, i * 2, (i - 1) * 2 + 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, tex, x: new Float32Array(RIB), y: new Float32Array(RIB), z: new Float32Array(RIB), env: 0, on: false, time: 0 };
}

// ------------------------------------------------------------------ MILES: bio-electric strips
// World-space ribbons (white-hot core over gold over a dark ink ribbon), facing the camera,
// rebuilt "on twos". Used for the limb arcs and for the ZZAP! lightning fork.
const ARCS = 10, PTS = 7; // 0-3 limbs, 4-5 hand sparks, 6-7 down to the deck, 8-9 limb to limb
function createStrips(scene, n, m, order) {
  const make = (color, o) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * m * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let a = 0; a < n; a++) for (let i = 0; i < m - 1; i++) {
      const v = (a * m + i) * 2;
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false }));
    mesh.frustumCulled = false;
    mesh.renderOrder = o;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  return {
    n, m,
    ink: make(0x2a0d12, order),
    core: make(MILES.gold, order + 1),
    hot: make(0xfffbe6, order + 2),
    pts: new Float32Array(n * m * 3), // relative to (ox, oy, oz) given to writeStrips
    on: new Uint8Array(n),
    w: new Float32Array(n).fill(1),   // per-strip width
    setVisible(v) { this.ink.visible = this.core.visible = this.hot.visible = v; },
  };
}

// camera-facing ribbons through the stored points; widths scaled by k
function writeStrips(A, ox, oy, oz, cam, k) {
  const { n, m } = A;
  const ip = A.ink.geometry.attributes.position, cp = A.core.geometry.attributes.position, hp = A.hot.geometry.attributes.position;
  for (let a = 0; a < n; a++) {
    for (let i = 0; i < m; i++) {
      const v = (a * m + i) * 2;
      if (!A.on[a] || k <= 0) {
        ip.setXYZ(v, 0, -50, 0); ip.setXYZ(v + 1, 0, -50, 0); cp.setXYZ(v, 0, -50, 0); cp.setXYZ(v + 1, 0, -50, 0); hp.setXYZ(v, 0, -50, 0); hp.setXYZ(v + 1, 0, -50, 0);
        continue;
      }
      const base = a * m * 3, kk = base + i * 3;
      _sp.set(A.pts[kk] + ox, A.pts[kk + 1] + oy, A.pts[kk + 2] + oz);
      const i0 = base + Math.max(0, i - 1) * 3, i1 = base + Math.min(m - 1, i + 1) * 3;
      _sa.set(A.pts[i1] - A.pts[i0], A.pts[i1 + 1] - A.pts[i0 + 1], A.pts[i1 + 2] - A.pts[i0 + 2]); // tangent
      _sb.subVectors(cam, _sp).normalize();                                                          // to camera
      _sc.crossVectors(_sa, _sb).normalize();
      _sp.addScaledVector(_sb, 0.14);
      const taper = (1 - Math.abs(i / (m - 1) - 0.5)) * A.w[a] * k;
      const wi = 0.065 * taper + 0.012, wc = 0.036 * taper + 0.005, wh = 0.013 * taper;
      ip.setXYZ(v, _sp.x + _sc.x * wi, _sp.y + _sc.y * wi, _sp.z + _sc.z * wi);
      ip.setXYZ(v + 1, _sp.x - _sc.x * wi, _sp.y - _sc.y * wi, _sp.z - _sc.z * wi);
      _sp.addScaledVector(_sb, 0.01);
      cp.setXYZ(v, _sp.x + _sc.x * wc, _sp.y + _sc.y * wc, _sp.z + _sc.z * wc);
      cp.setXYZ(v + 1, _sp.x - _sc.x * wc, _sp.y - _sc.y * wc, _sp.z - _sc.z * wc);
      _sp.addScaledVector(_sb, 0.01);
      hp.setXYZ(v, _sp.x + _sc.x * wh, _sp.y + _sc.y * wh, _sp.z + _sc.z * wh);
      hp.setXYZ(v + 1, _sp.x - _sc.x * wh, _sp.y - _sc.y * wh, _sp.z - _sc.z * wh);
    }
  }
  ip.needsUpdate = cp.needsUpdate = hp.needsUpdate = true;
}
const _sp = new THREE.Vector3(), _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _sc = new THREE.Vector3();

// jagged polyline a -> b into strip s of A (relative to o), mid points kicked sideways by j
function jag(A, s, a, b, o, j) {
  const m = A.m;
  for (let i = 0; i < m; i++) {
    const t = i / (m - 1), e = i === 0 || i === m - 1 ? 0 : j * Math.sin(t * Math.PI);
    const k = (s * m + i) * 3;
    A.pts[k] = a.x + (b.x - a.x) * t - o.x + rnd(-e, e);
    A.pts[k + 1] = a.y + (b.y - a.y) * t - o.y + rnd(-e, e);
    A.pts[k + 2] = a.z + (b.z - a.z) * t - o.z + rnd(-e * 0.5, e * 0.5);
  }
  A.on[s] = 1;
}

// MILES camouflage: see-through body, bright shimmering rim and scan lines, a band that sweeps up
const CAMO_VERT = /* glsl */`
varying float vRim;
varying float vY;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vY = w.y;
  vec4 mv = viewMatrix * curveWorld(w);
  vRim = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const CAMO_FRAG = /* glsl */`
uniform float uT;
uniform float uBand;
uniform float uAlpha;
varying float vRim;
varying float vY;
void main() {
  float band = 1.0 - smoothstep(0.0, 0.14, abs(vY - uBand));
  float scan = step(0.55, fract(vY * 14.0 - uT * 5.0));
  float rim = step(0.58, vRim);
  float a = max(max(rim * 0.85, 0.1 + 0.16 * scan), band * 0.9);
  vec3 col = mix(vec3(0.62, 0.9, 1.0), vec3(1.0, 0.97, 0.8), max(band, rim * 0.4));
  gl_FragColor = vec4(col, a * uAlpha);
}`;
function camoMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uBand: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: CAMO_VERT, fragmentShader: CAMO_FRAG, transparent: true, depthWrite: false, fog: false,
  });
}

// ------------------------------------------------------------------ HERO SPECIALS MANAGER
export class HeroSpecials {
  constructor({ scene, player, obstacles, cameraRig, chaser }) {
    this.scene = scene;
    this.player = player;
    this.obstacles = obstacles;
    this.cameraRig = cameraRig;
    this.chaser = chaser;

    this.active = false;
    this.mode = null;
    this.timeRemaining = 0;
    this.maxTime = 0;
    this.timeAlive = 0;
    this._lastSmashTime = -Infinity;
    this._lastImpact = -Infinity;
    this.milesBaseSpeed = null;

    initVfx({ scene, cameraRig });

    this.crack = createGammaCrack(scene);
    this.shield = createShieldBoard();
    this.shield.root.position.set(0, -0.02, 0);
    player.root.add(this.shield.root);
    this.arcs = createStrips(scene, ARCS, PTS, 12);
    this.bolt = createStrips(scene, 4, 8, 15); // ZZAP! lightning fork
    this.boltT = -1;
    this.boltAcc = 0;
    this.boltFrom = new THREE.Vector3();
    this.boltTo = new THREE.Vector3();
    this.stamps = createStamps(scene);
    this.ribbon = createRibbon(scene);
    this._q = Array.from({ length: 8 }, () => ({ t: -1, id: 0 })); // delayed beats (no closures in play)

    this.hulk = { phase: null, t: 0, model: null, base: 1, k: 1, kTo: 1, sq: 1, sqV: 0, sqTo: 1, rig: null, cross: 0, steam: 0, wind: 0, windTo: 0, slam: 0, sx: 0, sy: 0 };
    this.cap = { exit: -1, hover: 0, acc: 0, pop: 0, ricochet: false, pinged: false, hz: -1.3, hy: 0.9, lastX: 0, glint: 1.2, throwK: 0, bx: 0, by: 0, hit: new THREE.Vector3() };
    this.milesFx = { model: null, update: null, acc: 0, step: 0, ghostT: 0.5, ghostOn: 0, rig: null, layers: null, camo: false, camoLayer: null, camoMat: null, xs: new Float32Array(4), zap: 0, camoT: 0 };

    this.skills = {
      kitty: createHelloKittySkill({ scene, player, obstacles, cameraRig, chaser }),
      batman: createBatmanSkill({ scene, player, obstacles, cameraRig, chaser }),
      raimi: createSpiderman2002Skill({ scene, player, obstacles, cameraRig, camera: cameraRig?.camera }),
      ironman: createIronManSkill({ scene, player, obstacles, cameraRig }),
      panther: createBlackPantherSkill({ scene, player, obstacles, cameraRig, chaser }),
    };
  }

  // main.js, once the skins exist (still at load): per-skin ghost / overlay layers and rigs.
  prepare(skins) {
    if (skins.hulk) this.hulk.rig = rigOf(skins.hulk);
    if (skins.miles) {
      this.milesFx.rig = rigOf(skins.miles);
      this.milesFx.layers = [ghostMaterial(MILES.red, 0.62, 0.12), ghostMaterial(MILES.cyan, 0.62, 0.12)].map((m) => ghostLayer(skins.miles, m));
      this.milesFx.camoMat = camoMaterial();
      this.milesFx.camoLayer = ghostLayer(skins.miles, this.milesFx.camoMat);
    }
    if (skins.panther && this.skills.panther.prepare) this.skills.panther.prepare(skins.panther);
  }

  isHero(skin) {
    return HERO_SKINS.includes(skin);
  }

  getHeroConfig(skin) {
    if (skin === 'hulk') return { name: 'hulk', duration: 6.0, label: 'HULK SMASH', icon: '👊', className: 'hulk' };
    if (skin === 'cap') return { name: 'cap', duration: 8.0, label: 'SHIELD SURF', icon: '🛡️', className: 'cap' };
    if (skin === 'miles') return { name: 'miles', duration: 7.0, label: 'VENOM BLAST', icon: '⚡', className: 'miles' };
    if (skin === 'kitty') return { name: 'kitty', duration: 8.0, label: 'UÇAN KALP', icon: '💖', className: 'kitty' };
    if (skin === 'batman') return { name: 'batman', duration: 8.0, label: 'GECE PELERİNİ', icon: '🦇', className: 'batman' };
    if (skin === 'raimi') return { name: 'raimi', duration: SLINGSHOT_BASE_DURATION, label: 'MANCINIK AĞ', icon: '🕸️', className: 'raimi', maxCharges: 2 };
    if (skin === 'ironman') return { name: 'ironman', duration: 2.2, label: 'UNIBEAM', icon: '💥', className: 'ironman' };
    if (skin === 'panther') return { name: 'panther', duration: 5.5, label: 'VİBRANYUM ŞOK', icon: '🟣', className: 'panther' };
    return null;
  }

  _armShield(visible) {
    const s = this.player.root.getObjectByName('capArmShield');
    if (s) s.visible = visible;
  }

  _chest(out) {
    return out.set(this.player.x, this.player.y + 0.9, 0);
  }

  // reduced motion: a quarter of the shake, no dolly punch, no comic panel
  _shake(s, d) {
    this.cameraRig.shake(s * (REDUCED ? 0.25 : 1), d);
  }

  _kick(m) {
    if (!REDUCED) kick(m);
  }

  _later(t, id) {
    for (const q of this._q) if (q.t < 0) { q.t = t; q.id = id; return; }
  }

  _tickBeats(dt) {
    for (const q of this._q) {
      if (q.t < 0) continue;
      q.t -= dt;
      if (q.t < 0) this._beat(q.id);
    }
  }

  _beat(id) {
    const H = this.hulk, C = this.cap;
    if (id === 1) groundRing({ x: H.sx, y: H.sy, z: 0 }, { r0: 0.3, r1: 3.6, width: 0.34, life: 0.42, color: 0x6cd23a, edge: HULK.hot });
    else if (id === 2) groundRing({ x: C.bx, y: C.by, z: 0 }, { r0: 0.4, r1: 4.4, width: 0.24, life: 0.36, color: CAP.white, edge: CAP.red });
    else if (id === 3) groundRing({ x: C.bx, y: C.by, z: 0 }, { r0: 0.4, r1: 5.6, width: 0.2, life: 0.4, color: CAP.red, edge: CAP.white });
    else if (id === 4) burst('ring', C.hit, { color: 0xffffff, size: 0.5, grow: 4.6, life: 0.34, depthTest: false });
  }

  _impact(opts, minGap = 0.45) {
    if (REDUCED) return;
    const now = performance.now() / 1000;
    if (now - this._lastImpact < minGap) return;
    this._lastImpact = now;
    impactFrame({ at: this._chest(_p), ...opts });
  }

  _start(skin, dur) {
    this.active = true;
    this.mode = skin;
    this.timeRemaining = dur;
    this.maxTime = dur;
    this.timeAlive = 0;
  }

  activate(skin, overrideDuration) {
    const cfg = this.getHeroConfig(skin);
    if (!cfg) return false;
    // verticalLocked: Ağ Salınışı / Duvar Koşusu owns the height while they run
    if (this.active || game.halted || (this.player && (this.player.controlsLocked || this.player.verticalLocked))) return false;
    const dur = (overrideDuration && overrideDuration > 0) ? overrideDuration : cfg.duration;
    const p = this.player;

    if (skin === 'hulk') {
      this._start(skin, dur);
      this._lastSmashTime = -Infinity;
      p.clearOverride();
      this.obstacles.grace(0.3);
      if (this.chaser && this.chaser.isNear) this.chaser._dropBack();
      const H = this.hulk;
      if (H.model && H.model !== p.model) this._hulkRestore(); // a previous settle still running
      H.model = p.model;
      H.base = H.model.root.scale.y;
      H.kTo = 1.12;
      H.cross = 0;
      if (p.grounded) { H.phase = 'crouch'; H.t = 0; H.sqTo = 0.78; H.windTo = 0.35; }
      else { H.phase = 'air'; H.t = 0; p.vy = -CONFIG.fastDropSpeed; H.sqTo = 1.16; H.windTo = 1; this._hulkGather(); } // ground pound
      H.slam = 0;
      this._shake(0.08, 0.3);
      emit('hulkRoar');
      emit('specialOn', { mode: this.mode, duration: this.maxTime });
      return true;
    }

    if (skin === 'cap') {
      this._start(skin, dur);
      this.cap.exit = -1;
      this.cap.pop = 0;
      this.cap.ricochet = false;
      this.cap.lastX = p.x;
      this.cap.glint = 0.9;
      this.shield.root.visible = true;
      this.shield.root.position.set(0, -0.02, 0);
      this._armShield(false);
      if (p.grounded) {
        p.floorY += 0.32;
        p.y = p.floorY;
      }
      this._chest(_p);
      sparkBurst({ x: p.x, y: p.floorY, z: 0.1 }, { n: 14, speed: 6, up: 0.2, colors: CAP.sparks, scroll: false });
      puffBurst({ x: p.x, y: p.floorY - 0.25, z: 0.1 }, { n: 6, ring: true, radius: 0.5, speed: 2.6, size: 0.5, rise: 0.4, colors: HULK.dust, scroll: false });
      groundRing({ x: p.x, y: p.floorY - 0.32, z: 0 }, { r0: 0.3, r1: 2.4, width: 0.22, life: 0.3, color: CAP.blue, edge: CAP.white });
      burst('star', _a.set(0, 0.1, 0.1), { follow: p.root, color: 0xffffff, size: 0.3, grow: 1.6, life: 0.28, spin: 5, additive: true });
      this._ribbonStart();
      this._kick(0.25);
      this._shake(0.08, 0.2);
      emit('capShieldSurf');
      emit('specialOn', { mode: this.mode, duration: this.maxTime });
      return true;
    }

    if (skin === 'miles') {
      this._start(skin, dur);
      this.milesBaseSpeed = game.state.speed;
      game.speedOverride = Math.min(CONFIG.topSpeed + 10, this.milesBaseSpeed + 10);
      this._milesOn();
      this._chest(_p);
      hitStop(0.06);
      this._impact({ bg: 0xffe066, dot: 0xf2a516, line: MILES.red }, 0);
      // follow: offsets are relative to the player root
      burst('halftone', _a.set(0, 0.95, -0.4), { color: MILES.gold, size: 1.2, grow: 3.6, life: 0.4, follow: p.root });
      sticker('bzzt', _a.set(p.x > 0.5 ? -1.2 : 1.2, 2.3, -1.2), { follow: p.root, life: 0.85 });
      sparkBurst(_p, { n: 18, speed: 7, colors: [MILES.gold, MILES.white, MILES.red], scroll: false });
      groundRing({ x: p.x, y: p.floorY, z: 0 }, { r0: 0.3, r1: 3.0, width: 0.3, life: 0.34, color: MILES.gold, edge: MILES.white });
      this._kick(0.4);
      this._shake(0.12, 0.25);
      emit('milesVenomBlast');
      emit('specialOn', { mode: this.mode, duration: this.maxTime });
      return true;
    }

    if (skin === 'kitty') {
      if (!this.skills.kitty.activate(dur)) return false;
      this._start(skin, dur);
      return true;
    }

    if (skin === 'batman') {
      if (!this.skills.batman.activate(dur)) return false;
      this._start(skin, dur);
      return true;
    }

    if (skin === 'raimi') {
      this.skills.raimi.charges = game.state.webCharges;
      if (!this.skills.raimi.activate(dur)) return false;
      this._start(skin, dur);
      emit('specialOn', { mode: 'raimi', duration: this.maxTime });
      return true;
    }

    if (skin === 'ironman') {
      this.skills.ironman.charges = 1;
      if (!this.skills.ironman.activate(dur)) return false;
      this._start(skin, dur);
      emit('specialOn', { mode: 'ironman', duration: this.maxTime });
      return true;
    }

    if (skin === 'panther') {
      if (!this.skills.panther.activate(dur)) return false;
      this._start(skin, dur);
      return true;
    }
    return false;
  }

  beforePlayer(dt) {
    if (this.skills.kitty && (this.skills.kitty.active || this.skills.kitty.currentFlyOffset > 0)) this.skills.kitty.beforePlayer(dt);
    if (this.skills.batman && (this.skills.batman.active || this.skills.batman.currentFlyOffset > 0)) this.skills.batman.beforePlayer(dt);
    if (!this.active || game.halted) return;

    if (this.mode === 'cap') {
      // 0.32 m hover running / jumping, 0.22 m sliding (clears the high barriers)
      const hover = (this.player.sliding && this.player.grounded) ? 0.22 : 0.32;
      this.cap.hover = hover;
      this.player.floorY += hover;
      if (this.player.grounded) this.player.y = this.player.floorY;
      // board stance (not the run cycle) on the shield; short timer: it lapses when the surf ends
      const ov = this.player.override;
      if (this.player.sliding) { if (ov === 'surf') this.player.clearOverride(); }
      else if (!ov || ov === 'surf') this.player.setOverride('surf', 0.1);
    } else if (this.mode === 'raimi') {
      this.skills.raimi.beforePlayer(dt);
    } else if (this.mode === 'hulk' && this.hulk.phase === 'crouch') {
      this.hulk.t += dt;
      if (this.hulk.t >= 0.11) { // release: hop, then slam on landing
        this.player.jump(0.9);
        this.player.setOverride('run', 1); // a power leap, not the spider flip
        this.hulk.phase = 'air';
        this.hulk.sqTo = 1.16;
        this.hulk.sqV += 6;
        this.hulk.windTo = 1; // both fists up over his head
        this._hulkGather();
        this._kick(-0.4);     // the camera eases back: the held breath before the slam
      }
    }
  }

  update(dt) {
    if (game.state.runClosing) return;
    updateVfx(dt);
    updateCameraFov(dt);
    const running = game.state.mode === 'running' && !game.halted;
    const dz = running ? game.state.speed * dt : 0;
    this.crack.update(dt, dz);
    this.stamps.update(dt, dz);
    this._tickBeats(dt);
    this._hulkScale(dt);
    this._capShield(dt, dz);
    this._bolt(dt);
    if (this.milesFx.zap > 0) { // Miles' palm thrust (miles.js pose)
      this.milesFx.zap = Math.max(0, this.milesFx.zap - dt / 0.45);
      const fx = this.player.model && this.player.model.fx;
      if (fx) fx.zap = smooth(this.milesFx.zap);
    }

    if (this.skills.kitty) this.skills.kitty.update(dt);
    if (this.skills.batman) this.skills.batman.update(dt);
    if (this.skills.raimi) this.skills.raimi.update(this.timeAlive, dt);
    if (this.skills.ironman) this.skills.ironman.update(this.timeAlive, dt);
    if (this.skills.panther) this.skills.panther.update(this.timeAlive, dt);

    if (!this.active || game.halted) return;
    this.timeAlive += dt;

    if (this.mode === 'batman') {
      this.timeRemaining = this.skills.batman.timeRemaining;
      if (!this.skills.batman.active || this.timeRemaining <= 0) this.deactivate(true);
      return;
    }
    if (this.mode === 'kitty') {
      this.timeRemaining = this.skills.kitty.timeRemaining;
      if (!this.skills.kitty.active || this.timeRemaining <= 0) this.deactivate(true);
      return;
    }
    if (this.mode === 'raimi') {
      const s = this.skills.raimi;
      this.timeRemaining = s.timeRemaining;
      this.maxTime = s.maxTime;
      // the landing stays the authority: the clock feeds the ring, it never cuts the arc short
      if (!s.active) this.deactivate(false);
      return;
    }
    if (this.mode === 'ironman' || this.mode === 'panther') {
      const s = this.skills[this.mode];
      this.timeRemaining = s.timeRemaining;
      if (!s.active || this.timeRemaining <= 0) this.deactivate(true);
      return;
    }

    // Hulk, Cap, Miles: duration countdown
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.deactivate(true);
      return;
    }
    if (this.mode === 'hulk') this._hulkUpdate(dt);
    else if (this.mode === 'cap') this._capRails(dt);
    else if (this.mode === 'miles') {
      if (this.milesBaseSpeed != null) game.speedOverride = Math.min(CONFIG.topSpeed + 10, this.milesBaseSpeed + 10);
      this._milesUpdate(dt);
    }
  }

  // ---------------------------------------------------------------- HULK
  // gamma light gathering in the raised fists while he rises (follows him; offsets from the root)
  _hulkGather() {
    const p = this.player;
    burst('glow', _a.set(0, 2.55, 0.05), { follow: p.root, color: HULK.glow, size: 0.3, grow: 1.7, life: 0.5, additive: true, alpha: 0.95 });
    burst('halftone', _a.set(0, 2.55, 0.1), { follow: p.root, color: HULK.glow, size: 1.6, grow: 0.5, life: 0.45, spin: -2 }); // dots sucked in
    sparkBurst({ x: p.x, y: p.y + 0.3, z: 0.1 }, { n: 8, speed: 4, up: 1.6, flat: 0.4, grav: -4, life: 0.35, width: 0.05, colors: [HULK.glow, HULK.hot], scroll: false });
  }

  _hulkSlam() {
    const p = this.player;
    const H = this.hulk;
    H.phase = 'run';
    if (p.override === 'run') p.clearOverride();
    H.sq = 0.7; H.sqV = 0; H.sqTo = 1;
    H.wind = H.windTo = 0;
    H.slam = 1; // fists driven into the deck, deep squat
    if (H.model && H.model.fx) { H.model.fx.wind = 0; H.model.fx.slam = 1; } // this very frame
    const fy = p.floorY;
    H.sx = p.x; H.sy = fy;
    this.crack.trigger(p.x, fy, 0);
    // double shock: a wide lime ring at once, a tighter hot one a beat later
    groundRing({ x: p.x, y: fy, z: 0 }, { r0: 0.4, r1: 5.6, width: 0.7, life: 0.46, color: HULK.glow, edge: 0xffffff });
    this._later(0.08, 1);
    burst('glow', _a.set(p.x, fy + 0.3, 0.1), { color: HULK.glow, size: 1.4, grow: 5.2, life: 0.32, additive: true, alpha: 0.75 });
    chunkBurst({ x: p.x, y: fy + 0.15, z: 0 }, { n: 16, force: 9, size: 0.26, colors: HULK.rock, floor: fy });
    sparkBurst({ x: p.x, y: fy + 0.2, z: -0.3 }, { n: 14, speed: 9, up: 1.3, life: 0.4, colors: [HULK.glow, HULK.hot, 0xffffff], scroll: true });
    // dust curtain round the crater, lingering
    puffBurst({ x: p.x, y: fy + 0.1, z: 0 }, { n: 12, ring: true, radius: 1.1, speed: 3.4, size: 1.0, rise: 0.55, colors: HULK.dust, life: 1.05, drag: 3 });
    // the fissure runs ahead: rubble and dust erupt along it in a wave
    for (let k = 1; k <= 5; k++) {
      const d = k * 2.3, delay = d / 42;
      chunkBurst({ x: p.x, y: fy + 0.1, z: -d }, { n: 4, force: 6, size: 0.2, colors: HULK.rock, floor: fy, delay });
      puffBurst({ x: p.x + (k % 2 ? 0.7 : -0.7), y: fy + 0.1, z: -d }, { n: 2, size: 0.9, speed: 1.4, rise: 0.9, colors: HULK.dust, life: 0.95, delay: delay + 0.04, drag: 3 });
    }
    sticker('smash', _a.set(p.x + (p.x > 0.5 ? -1.3 : 1.3), fy + 2.4, -1.4), { life: 1.0, width: 0.5 });
    hitStop(0.075);
    this._impact({ bg: 0xf4ffd0, dot: 0xb8e85a, line: 0x24502c }, 0);
    this._kick(0.9);
    this._shake(0.28, 0.4);
    sfx('hulkSmash', { position: this._chest(_c).clone() });
    // everything right in front is flattened by the slam too
    this._hulkReach(5.2);
  }

  _hulkReach(reach) {
    const p = this.player;
    const list = this.obstacles.active;
    let hitPos = null;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (Math.abs(o.x - p.x) <= 2.2 && o.z >= -reach && (o.z - o.length) <= 2.2) {
        this.obstacles.remove(o);
        hitPos = _b.set(o.x, 1.0, Math.max(o.z, -3.5));
      }
    }
    if (hitPos) this._hulkSmashFx(hitPos);
    return !!hitPos;
  }

  _hulkSmashFx(pos) {
    this.obstacles.grace(0.25);
    const now = performance.now();
    if (now - this._lastSmashTime <= 120) return;
    this._lastSmashTime = now;
    chunkBurst(pos, { n: 12, force: 9, size: 0.28, colors: [0xc9c3d6, 0xa8a3b5, 0xe0262c, 0xffd23a] });
    puffBurst(pos, { n: 4, size: 0.8, speed: 2.5, colors: HULK.dust });
    sparkBurst(pos, { n: 8, speed: 7, colors: [HULK.glow, 0xffffff] });
    burst('glow', pos, { color: HULK.glow, size: 0.8, grow: 2.6, life: 0.22, additive: true, alpha: 0.7, scroll: true });
    const keys = ['smash', 'krak', 'bam'];
    sticker(keys[(Math.random() * 3) | 0], _a.set(pos.x + (pos.x > this.player.x ? 0.6 : -0.6), pos.y + 1.6, pos.z), { width: 0.3, life: 0.6 });
    hitStop(0.05);
    this._impact({ bg: 0xf4ffd0, dot: 0xb8e85a, line: 0x24502c }, 0.6);
    this._kick(0.35);
    this._shake(0.22, 0.3);
    sfx('hulkSmash', { position: pos.clone() });
  }

  _hulkUpdate(dt) {
    const p = this.player;
    const H = this.hulk;
    if (p.override === 'stumble') p.clearOverride(); // immune to stumbles
    if (H.phase === 'air') {
      H.sqTo = p.vy > 0 ? 1.16 : 1.08;
      if (p.grounded) this._hulkSlam();
      return; // smashing waits for the slam
    }
    if (H.phase === 'crouch') return;
    this._hulkReach(5.2);

    // footfalls: the legs cross under the body -> a heavy step
    const rig = H.rig;
    if (rig && p.model === H.model && p.grounded && !p.sliding) {
      const c = Math.sign(rig.hipL.rotation.x - rig.hipR.rotation.x);
      if (c && H.cross && c !== H.cross) {
        this._shake(0.045, 0.1);
        H.sqV -= 2.2;
        const side = c > 0 ? 1 : -1;
        puffBurst({ x: p.x + side * 0.22, y: p.floorY + 0.05, z: 0.15 }, { n: 2, size: 0.36, speed: 1.6, rise: 0.4, life: 0.4, colors: HULK.dust, vz: 2 });
        this.stamps.spawn(p.x + side * 0.24, p.floorY, 0.05, rnd(0.55, 0.75));
      }
      if (c) H.cross = c;
    }
    // gamma steam off the shoulders, small and behind the head
    H.steam -= dt;
    if (H.steam <= 0) {
      H.steam = 0.16;
      const s = Math.random() < 0.5 ? -1 : 1;
      puffBurst({ x: p.x + s * 0.32, y: p.y + 1.15, z: 0.12 }, { n: 1, size: 0.18, speed: 0.4, rise: 1.6, life: 0.45, colors: [0xbfe89a, 0xd8f5b8], drag: 2, scroll: false });
    }
  }

  // root scale (bigger Hulk) + squash & stretch spring; settles back after the skill.
  // Also drives the model's skill pose (hulk.js: fx.wind = fists overhead, fx.slam = smash squat).
  _hulkScale(dt) {
    const H = this.hulk;
    if (!H.model) return;
    if (H.phase === 'crouch') H.sqTo = 0.78;
    H.k += (H.kTo - H.k) * Math.min(1, dt * 8);
    H.sqV += ((H.sqTo - H.sq) * 340 - H.sqV * 16) * dt;
    H.sq += H.sqV * dt;
    const sy = Math.max(0.55, H.sq), sxz = 1 / Math.sqrt(sy);
    H.model.root.scale.set(H.base * H.k * sxz, H.base * H.k * sy, H.base * H.k * sxz);
    H.wind += (H.windTo - H.wind) * Math.min(1, dt * 14);
    H.slam = Math.max(0, H.slam - dt / 0.42);
    if (H.model.fx) { H.model.fx.wind = H.wind; H.model.fx.slam = smooth(H.slam); }
    if (!this.active || this.mode !== 'hulk') {
      H.windTo = 0;
      if (Math.abs(H.k - 1) < 0.004 && Math.abs(H.sq - 1) < 0.004 && Math.abs(H.sqV) < 0.05) this._hulkRestore();
    }
  }

  _hulkRestore() {
    const H = this.hulk;
    if (H.model) {
      H.model.root.scale.setScalar(H.base);
      if (H.model.fx) H.model.fx.wind = H.model.fx.slam = 0;
    }
    H.model = null;
    H.phase = null;
    H.k = H.kTo = 1;
    H.sq = H.sqTo = 1;
    H.sqV = 0;
    H.wind = H.windTo = H.slam = 0;
  }

  // ---------------------------------------------------------------- CAP
  _capRails(dt) {
    const p = this.player, C = this.cap;
    const vx = dt > 0 ? (p.x - C.lastX) / dt : 0;
    C.lastX = p.x;
    if (!p.grounded) return;
    const ground = p.floorY - C.hover;
    // a carve (lane change) throws a rooster tail of sparks off the outside edge
    const carve = Math.min(1, Math.abs(vx) / 8);
    C.acc += dt * ((p.sliding ? 120 : 80) + carve * 160);
    while (C.acc >= 1) {
      C.acc -= 1;
      const s = carve > 0.2 && Math.random() < 0.8 ? -Math.sign(vx) : Math.random() < 0.5 ? -1 : 1;
      const hex = CAP.sparks[(Math.random() * 3) | 0];
      spark(p.x + s * rnd(0.3, 0.5), ground + 0.03, rnd(0.25, 0.5), s * rnd(0.6, 2.8 + carve * 4), rnd(0.8, 2.8 + carve * 2), rnd(4, 9), rnd(0.12, 0.24), rnd(0.06, 0.1), hex, false);
    }
  }

  _capShield(dt, dz) {
    const S = this.shield, C = this.cap, p = this.player;
    this._ribbon(dt, dz);
    if (C.throwK > 0) {
      C.throwK = Math.max(0, C.throwK - dt / 0.5);
      const fx = p.model && p.model.fx;
      if (fx) fx.throwK = smooth(C.throwK);
    }
    if (!S.root.visible) return;
    if (C.exit >= 0) {
      C.exit += dt;
      const t = Math.min(1, C.exit / 0.38); // the exit length is gameplay (obstacles.js pit check)
      if (C.ricochet) {
        // out into the hit face first, spinning, then it rebounds up over him onto his back
        if (t < 0.3) {
          const k = smooth(t / 0.3);
          S.root.position.set(0, -0.02 + (C.hy + 0.02) * k, C.hz * k);
          S.root.rotation.set((-Math.PI / 2) * k, 0, 0);
          S.root.scale.setScalar(1.15);
        } else {
          if (!C.pinged) {
            C.pinged = true;
            burst('star', _a.set(p.x, p.y + C.hy, C.hz), { color: 0xffffff, size: 0.35, grow: 1.8, life: 0.22, spin: 6, additive: true });
            sparkBurst(_a, { n: 10, speed: 6, colors: [0xffffff, CAP.sparks[0]], scroll: false });
          }
          const k = smooth((t - 0.3) / 0.7);
          S.root.position.set(0, C.hy + (1.0 - C.hy) * k + Math.sin(k * Math.PI) * 0.85, C.hz + (0.22 - C.hz) * k);
          S.root.rotation.set(-Math.PI / 2 - k * Math.PI * 2.5, 0, 0);
          S.root.scale.setScalar(1.15 - 0.7 * k);
        }
        S.spin.rotation.y += dt * 26;
      } else { // flips up onto his back, shrinking, then the back shield takes over
        const e = smooth(t);
        S.root.position.set(0, -0.02 + (1.0 - -0.02) * e + Math.sin(t * Math.PI) * 0.6, 0.22 * e);
        S.root.rotation.set(-t * Math.PI * 3, 0, 0);
        S.root.scale.setScalar(1 - 0.55 * e);
      }
      if (t >= 1) {
        S.root.visible = false;
        S.root.rotation.set(0, 0, 0);
        S.root.scale.setScalar(1);
        S.root.position.set(0, -0.02, 0);
        C.exit = -1;
        this.ribbon.on = false;
        if (!(this.active && this.mode === 'cap')) this._armShield(true);
        sparkBurst(_a.set(p.x, p.y + 1.0, 0.25), { n: 6, speed: 3, colors: [0xffffff, CAP.sparks[0]], scroll: false });
        burst('star', _a.set(0, 1.05, 0.3), { follow: p.root, color: 0xffffff, size: 0.2, grow: 1.1, life: 0.25, spin: 5, additive: true }); // the catch: ting
      }
      return;
    }
    C.pop += dt;
    const k = C.pop < 0.08 ? 0.4 + (C.pop / 0.08) * 0.8 : C.pop < 0.2 ? 1.2 - ((C.pop - 0.08) / 0.12) * 0.2 : 1;
    S.root.scale.setScalar(k);
    S.spin.rotation.y += dt * 7;
    S.root.rotation.x = THREE.MathUtils.clamp(-p.vy * 0.012, -0.18, 0.18) + (C.pop < 0.18 ? (1 - C.pop / 0.18) * Math.PI * 2 : 0);
    // a glint runs over the polished rim now and then
    C.glint -= dt;
    if (C.glint <= 0) {
      C.glint = rnd(1.1, 1.7);
      burst('star', _a.set(rnd(-0.45, 0.45), 0.08, rnd(-0.25, 0.3)), { follow: p.root, color: 0xffffff, size: 0.12, grow: 0.6, life: 0.3, spin: 4, additive: true });
    }
  }

  _capExit() {
    this.cap.exit = 0;
    this.cap.pinged = false;
    this.shield.root.rotation.set(0, 0, 0);
  }

  _ribbonStart() {
    const R = this.ribbon;
    this.shield.root.updateWorldMatrix(true, false);
    this.shield.root.getWorldPosition(_a);
    R.x.fill(_a.x); R.y.fill(_a.y); R.z.fill(_a.z + 0.28);
    R.on = true;
    R.env = 0;
  }

  // the trail: history scrolls with the world, the head follows the shield (also in the ricochet)
  _ribbon(dt, dz) {
    const R = this.ribbon;
    if (!R.on && R.env <= 0) return;
    R.env = R.on ? Math.min(1, R.env + dt * 5) : Math.max(0, R.env - dt * 3.5);
    if (R.env <= 0) { R.mesh.visible = false; return; }
    R.mesh.visible = true;
    R.time += dt;
    for (let i = RIB - 1; i > 0; i--) { R.x[i] = R.x[i - 1]; R.y[i] = R.y[i - 1]; R.z[i] = R.z[i - 1] + dz; }
    if (R.on && this.shield.root.visible) {
      this.shield.root.getWorldPosition(_a);
      R.x[0] = _a.x; R.y[0] = _a.y + 0.03; R.z[0] = _a.z + (this.cap.exit >= 0 ? 0 : 0.3);
    } else R.z[0] += dz;
    const pa = R.mesh.geometry.attributes.position;
    for (let i = 0; i < RIB; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(RIB - 1, i + 1);
      let tx = R.x[i1] - R.x[i0], tz = R.z[i1] - R.z[i0];
      const L = Math.hypot(tx, tz);
      if (L < 1e-4) { tx = 0; tz = 1; } else { tx /= L; tz /= L; }
      const u = i / (RIB - 1);
      const w = (0.34 * Math.pow(1 - u, 0.55) + 0.015) * R.env;
      const bank = THREE.MathUtils.clamp((R.x[i0] - R.x[i1]) * 2.5, -0.7, 0.7); // rolls through a carve
      const y = R.y[i] + Math.sin(R.time * 13 - i * 0.7) * 0.06 * u;          // flutters toward the tail
      pa.setXYZ(i * 2, R.x[i] - tz * w, y + bank * w, R.z[i] + tx * w);
      pa.setXYZ(i * 2 + 1, R.x[i] + tz * w, y - bank * w, R.z[i] - tx * w);
    }
    pa.needsUpdate = true;
    R.tex.offset.x -= dt * 1.6; // the stars stream back along it
  }

  // ---------------------------------------------------------------- MILES
  _milesOn() {
    const M = this.milesFx;
    const model = this.player.model;
    M.model = model;
    M.update = model.update;
    M.acc = 0;
    M.step = 0;
    M.ghostT = 0.35;
    M.ghostOn = 0;
    M.camo = false;
    M.camoT = 0;
    M.xs.fill(this.player.x);
    const orig = M.update;
    model.update = (dt, speed) => { // "on twos": the pose advances in 12 fps steps
      M.acc += dt;
      if (M.acc < 1 / 12) return;
      const n = Math.ceil(M.acc / CONFIG.dtCap);
      for (let i = 0; i < n; i++) orig(M.acc / n, speed);
      M.acc = 0;
      M.step++;
    };
    this.arcs.setVisible(true);
    this._milesArcs(true);
  }

  _milesOff(expired = false) {
    const M = this.milesFx;
    if (M.model && M.update) M.model.update = M.update;
    if (expired && M.model) { // the camouflage ripples away
      const p = this.player;
      burst('ring', _a.set(0, 0.95, 0), { follow: p.root, color: 0xbff0ff, size: 0.5, grow: 3.4, life: 0.36, depthTest: false });
      burst('halftone', _a.set(0, 0.95, -0.3), { follow: p.root, color: MILES.cyan, size: 0.8, grow: 2.6, life: 0.3 });
      sparkBurst(this._chest(_c), { n: 8, speed: 4, colors: [MILES.cyan, 0xffffff, MILES.gold], life: 0.25, scroll: false });
    }
    M.model = null;
    M.update = null;
    this.arcs.setVisible(false);
    this._milesCamo(false);
    if (M.layers) for (const l of M.layers) l.setVisible(false);
  }

  _milesCamo(on) {
    const M = this.milesFx;
    if (!M.layers || M.camo === on) return;
    M.camo = on;
    for (const o of M.layers[0].originals) o.visible = !on;
    if (M.camoLayer) M.camoLayer.setVisible(on);
  }

  // new arc paths: along the limbs, sparks off the hands, down to the deck and limb to limb
  _milesArcs(regen) {
    const M = this.milesFx, A = this.arcs, p = this.player;
    const rig = M.rig;
    if (!rig || p.model !== M.model) { A.setVisible(false); return; }
    const root = p.root.position;
    if (regen) {
      const chains = [
        [rig.shoulderR, rig.elbowR, rig.hand], [rig.shoulderL, rig.elbowL, null],
        [rig.hipR, rig.kneeR, null], [rig.hipL, rig.kneeL, null],
      ];
      for (let a = 0; a < ARCS; a++) {
        A.on[a] = Math.random() < (a < 4 ? 0.72 : a < 6 ? 0.5 : a < 8 ? 0.4 : 0.3) ? 1 : 0;
        A.w[a] = rnd(0.7, 1.3);
        if (!A.on[a]) continue;
        if (a < 4) {
          const [j0, j1, j2] = chains[a];
          j0.getWorldPosition(_a);
          j1.getWorldPosition(_b);
          if (j2) j2.getWorldPosition(_c);
          else _c.copy(_b).sub(_a).multiplyScalar(0.95).add(_b); // forearm / shin end
          for (let i = 0; i < PTS; i++) {
            const t = i / (PTS - 1);
            const u = t * 2;
            if (u <= 1) _p.lerpVectors(_a, _b, u); else _p.lerpVectors(_b, _c, u - 1);
            const j = i === 0 || i === PTS - 1 ? 0.02 : 0.11;
            const k = (a * PTS + i) * 3;
            A.pts[k] = _p.x - root.x + rnd(-j, j);
            A.pts[k + 1] = _p.y - root.y + rnd(-j, j);
            A.pts[k + 2] = _p.z - root.z + rnd(-j * 0.5, j * 0.5);
          }
        } else if (a < 6) { // a short spark jumping off a hand
          (a === 4 ? rig.hand : rig.elbowL).getWorldPosition(_a);
          _b.set(_a.x + rnd(-0.35, 0.35), _a.y + rnd(-0.1, 0.3), _a.z + rnd(-0.1, 0.2));
          jag(A, a, _a, _b, root, 0.08);
        } else if (a < 8) { // a crackle from the shin down to the deck / rail
          const hip = a === 6 ? rig.hipR : rig.hipL, knee = a === 6 ? rig.kneeR : rig.kneeL;
          hip.getWorldPosition(_a);
          knee.getWorldPosition(_b);
          _c.copy(_b).sub(_a).multiplyScalar(0.95).add(_b);
          _b.set(_c.x + (a === 6 ? 1 : -1) * rnd(0.25, 0.7), p.floorY + 0.02, _c.z + rnd(-0.2, 0.5));
          jag(A, a, _c, _b, root, 0.12);
          if (Math.random() < 0.35) sparkBurst(_b, { n: 2, speed: 2.5, up: 1, colors: [MILES.gold, MILES.white], life: 0.16, width: 0.04 });
        } else { // limb to limb: right fist to the left knee, left elbow to the right hip
          (a === 8 ? rig.hand : rig.elbowL).getWorldPosition(_a);
          (a === 8 ? rig.kneeL : rig.hipR).getWorldPosition(_b);
          jag(A, a, _a, _b, root, 0.14);
        }
      }
    }
    writeStrips(A, root.x, root.y, root.z, this.cameraRig.camera.position, 1);
  }

  _milesUpdate(dt) {
    const M = this.milesFx, p = this.player;
    const step = M.step;
    const regen = step !== M.lastStep;
    M.lastStep = step;
    this._milesArcs(regen);
    if (regen && Math.random() < 0.3) {
      M.rig?.hand.getWorldPosition(_a);
      sparkBurst(_a, { n: 2, speed: 3, colors: [MILES.gold, MILES.white], life: 0.18, width: 0.04, scroll: false });
    }
    if (!M.layers) return;
    const [red, cyan] = M.layers;
    const camo = this.timeRemaining < 0.6;
    if (regen) {
      for (let i = 3; i > 0; i--) M.xs[i] = M.xs[i - 1];
      M.xs[0] = p.x;
      // chromatic afterimages: now and then for 2 steps, and through every lane change
      M.ghostT -= 1 / 12;
      if (M.ghostOn > 0) M.ghostOn--;
      else if (M.ghostT <= 0) { M.ghostOn = 2; M.ghostT = rnd(0.3, 0.6); }
      const dodge = Math.abs(M.xs[0] - M.xs[2]) > 0.25;
      if (camo) this._milesCamo(REDUCED || step % 3 !== 0); // camouflage: mostly see-through
      const glitch = !REDUCED && M.ghostOn > 0;
      // a glitch pulse shows one colour per step (cheaper, more flicker); a dodge shows both
      red.setVisible(!M.camo && (dodge || (glitch && step % 2 === 0)));
      cyan.setVisible(!M.camo && (dodge || (glitch && step % 2 === 1)));
      const r = red.meshes[0]?.material.uniforms, c = cyan.meshes[0]?.material.uniforms;
      if (r && c) { // trailing behind him, lagging toward where he was: red further, cyan nearer
        r.uOffset.value.set((M.xs[2] - p.x) * 0.55 - 0.07, rnd(-0.03, 0.03), 0.75);
        c.uOffset.value.set((M.xs[1] - p.x) * 0.35 + 0.07, rnd(-0.03, 0.03), 0.4);
        r.uAlpha.value = c.uAlpha.value = 0.5;
      }
    }
    if (M.camo && M.camoMat) {
      const u = M.camoMat.uniforms;
      M.camoT += dt;
      u.uT.value = M.camoT;
      u.uBand.value = p.floorY - 0.2 + ((0.6 - this.timeRemaining) / 0.6) * 2.6; // sweeps up once
      u.uAlpha.value = Math.min(1, (0.6 - this.timeRemaining) * 8);
      M.camoLayer.sync();
    }
    if (red.on) red.sync();
    if (cyan.on) cyan.sync();
  }

  // the ZZAP! fork: a jagged bolt from his palm into the hit, three branches, redrawn on twos
  _boltFire(from, to) {
    this.boltFrom.copy(from);
    this.boltTo.copy(to);
    this.boltT = 0.34;
    this.boltAcc = 1;
    this.bolt.setVisible(true);
    this._bolt(0);
  }

  _bolt(dt) {
    if (this.boltT < 0) return;
    const B = this.bolt;
    this.boltT -= dt;
    if (this.boltT <= 0) { this.boltT = -1; B.setVisible(false); return; }
    this.boltAcc += dt;
    if (this.boltAcc >= 1 / 12) {
      this.boltAcc = 0;
      _o0.set(0, 0, 0);
      jag(B, 0, this.boltFrom, this.boltTo, _o0, 0.35);
      B.w[0] = 2.4;
      for (let s = 1; s < 4; s++) {
        const k = (s + 1 + ((Math.random() * 2) | 0)) * 3; // a point a third of the way or further
        _d1.set(B.pts[k], B.pts[k + 1], B.pts[k + 2]);
        _d2.set(_d1.x + rnd(-1.0, 1.0), _d1.y + rnd(-0.5, 0.9), _d1.z + rnd(-0.6, 0.3));
        jag(B, s, _d1, _d2, _o0, 0.16);
        B.w[s] = rnd(1.0, 1.5);
      }
    }
    writeStrips(B, 0, 0, 0, this.cameraRig.camera.position, Math.sqrt(this.boltT / 0.34) * 1.4);
  }

  // ---------------------------------------------------------------- hits
  absorbHit(hit) {
    if (!this.active) return false;
    const p = this.player;

    if (this.mode === 'hulk') {
      if (hit?.obstacle) this.obstacles.remove(hit.obstacle);
      const list = this.obstacles.active;
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        if (Math.abs(o.x - p.x) <= 2.2 && o.z >= -8.0 && (o.z - o.length) <= 3.0) this.obstacles.remove(o);
      }
      this.obstacles.grace(0.35);
      this._hulkSmashFx(hit?.position ? _b.copy(hit.position) : _b.set(p.x, 1.0, -0.5));
      return true;
    }

    if (this.mode === 'cap' || this.mode === 'miles') {
      const mode = this.mode;
      const at = hit?.position ? _b.copy(hit.position) : _b.set(p.x, 1.0, -0.6);
      at.z = Math.min(at.z, -0.4);
      if (mode === 'cap') { // the shield ricochets off the hit face (local to the player root)
        this.cap.ricochet = true;
        this.cap.hz = Math.max(at.z, -2.2);
        this.cap.hy = THREE.MathUtils.clamp(at.y - p.y, 0.3, 1.4);
      } else {
        (this.milesFx.rig && p.model === this.milesFx.model ? this.milesFx.rig.hand.getWorldPosition(_c) : this._chest(_c));
      }
      this.deactivate(false);
      if (hit?.obstacle) this.obstacles.remove(hit.obstacle);
      const list = this.obstacles.active;
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        if (Math.abs(o.x - p.x) <= 1.8 && o.z > -7.0 && (o.z - o.length) < 2.0) this.obstacles.remove(o);
      }
      hitStop(0.08);
      this._kick(0.45);
      this._shake(0.26, 0.35);
      if (mode === 'cap') {
        const C = this.cap;
        C.hit.copy(at);
        C.bx = p.x; C.by = p.floorY;
        C.throwK = 1;
        burst('star', _a.copy(at).setY(at.y + 0.2), { size: 0.6, grow: 3, life: 0.35, spin: 3 });
        burst('ring', at, { color: 0xdfe8ff, size: 0.35, grow: 3.4, life: 0.3, depthTest: false });
        // the gong rings out: three concentric ground rings, blue / white / red, and a second air ring
        groundRing({ x: p.x, y: p.floorY, z: 0 }, { r0: 0.5, r1: 3.2, width: 0.3, life: 0.32, color: CAP.blue, edge: 0xffffff });
        this._later(0.06, 2);
        this._later(0.12, 3);
        this._later(0.09, 4);
        sparkBurst(at, { n: 24, speed: 9, colors: CAP.sparks, up: 0.2 });
        chunkBurst(at, { n: 8, force: 7, size: 0.22, colors: [0xc9c3d6, 0xe0262c, 0xffd23a] });
        sticker('gong', _a.set(p.x + (p.x > 0.5 ? -1.2 : 1.2), p.y + 2.3, -1.4), { life: 0.9, width: 0.46 });
        this._impact({ bg: 0xfff3e0, dot: 0xf6c6c0, line: CAP.blue }, 0);
        sfx('capShieldGong', { position: at.clone() });
      } else {
        // the fork strikes forward down the lane (the hit point itself sits at his chest: too short to read)
        _d0.set(at.x, Math.max(0.6, at.y - 0.2), -3.6);
        this._boltFire(_c, _d0);
        const fx = p.model && p.model.fx;
        if (fx) this.milesFx.zap = 1;
        burst('halftone', _a.copy(_d0), { color: MILES.gold, size: 1, grow: 3.4, life: 0.35 });
        burst('glow', _d0, { color: MILES.gold, size: 0.8, grow: 3, life: 0.25, additive: true, alpha: 0.85 });
        sparkBurst(_d0, { n: 12, speed: 7, colors: [MILES.white, MILES.gold], scroll: false });
        groundRing({ x: p.x, y: p.floorY, z: 0 }, { r0: 0.4, r1: 3.4, width: 0.28, life: 0.32, color: MILES.gold, edge: MILES.white });
        sparkBurst(at, { n: 26, speed: 10, colors: [MILES.gold, MILES.white, MILES.red] });
        chunkBurst(at, { n: 8, force: 8, size: 0.22, colors: [0x2a0d12, MILES.red, MILES.gold] });
        sticker('zzap', _a.set(p.x + (p.x > 0.5 ? -1.2 : 1.2), p.y + 2.3, -1.4), { life: 0.9, width: 0.46 });
        this._impact({ bg: 0xffe066, dot: 0xf2a516, line: MILES.red }, 0);
        sfx('venomBlastNova', { position: at.clone() });
      }
      this.obstacles.grace(1.5);
      return true;
    }

    if (this.mode === 'kitty' && this.skills.kitty) return this.skills.kitty.absorbHit(hit);
    if (this.mode === 'batman' && this.skills.batman) {
      const res = this.skills.batman.absorbHit(hit);
      if (!this.skills.batman.active) this.deactivate(false);
      return res;
    }
    if (this.mode === 'raimi' && this.skills.raimi) return this.skills.raimi.absorbHit(hit);
    if (this.mode === 'ironman' && this.skills.ironman) return this.skills.ironman.absorbHit(hit);
    if (this.mode === 'panther' && this.skills.panther) return this.skills.panther.absorbHit(hit);
    return false;
  }

  deactivate(expired = false) {
    if (game.deathCloser && game.state.runClosing && !game.deathCloser.cleaningPowers) return;
    const mode = this.mode;
    this.active = false;
    this.timeRemaining = 0;

    if (mode === 'kitty' && this.skills.kitty?.active) this.skills.kitty.deactivate(expired);
    if (mode === 'batman' && this.skills.batman?.active) this.skills.batman.deactivate(expired);
    if (mode === 'raimi' && this.skills.raimi?.active) this.skills.raimi.deactivate();
    if (mode === 'ironman' && this.skills.ironman?.active) this.skills.ironman.deactivate(expired);
    if (mode === 'panther' && this.skills.panther?.active) this.skills.panther.deactivate();

    if (mode === 'hulk') {
      this.hulk.kTo = 1;
      this.hulk.sqTo = 1;
      this.hulk.sqV -= 4; // a last vinyl wobble while he shrinks back
      this.hulk.phase = null;
      if (expired) this.obstacles.grace(0.5);
    }
    if (mode === 'cap') {
      this._capExit();
      if (this.player.grounded) {
        this.player.floorY = Math.max(0, this.player.floorY - 0.32);
        this.player.y = this.player.floorY;
      }
    }
    if (mode === 'miles') this._milesOff(expired);
    if (mode === 'miles' || mode === 'raimi' || this.milesBaseSpeed != null) {
      game.speedOverride = null;
      this.milesBaseSpeed = null;
    }
    this.mode = null;
    emit('specialOff');
  }

  reset() {
    if (this.active) this.deactivate(false);
    for (const s of Object.values(this.skills)) if (s && typeof s.reset === 'function') s.reset();
    resetVfx();
    this.crack.hide();
    this.stamps.clear();
    for (const q of this._q) q.t = -1;
    this.boltT = -1;
    this.bolt.setVisible(false);
    this.ribbon.on = false;
    this.ribbon.env = 0;
    this.ribbon.mesh.visible = false;
    this.cap.throwK = 0;
    this.milesFx.zap = 0;
    this._hulkRestore();
    this._milesOff();
    this.cap.exit = -1;
    this.shield.root.visible = false;
    this.shield.root.rotation.set(0, 0, 0);
    this.shield.root.scale.setScalar(1);
    this.shield.root.position.set(0, -0.02, 0);
    this._armShield(true);
    this.timeRemaining = 0;
    this.timeAlive = 0;
    this.mode = null;
    this._lastSmashTime = -Infinity;
  }

  dispose() {
    this.reset();
    for (const s of Object.values(this.skills)) if (s && typeof s.dispose === 'function') s.dispose();
  }
}

function _chest(p) {
  return new THREE.Vector3(p.x, p.y + 0.9, 0);
}
