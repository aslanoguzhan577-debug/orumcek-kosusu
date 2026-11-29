// Task 8: the Venom gulp's 47 pooled parts in two merged meshes, built once at load.
// update() only rewrites preallocated Float32Array ranges; no geometry/material/vector is created after load.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { toonMaterial, TubeShape } from './models/toon.js';

const C = CONFIG.deathClose;
const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const mix = (a, b, t) => a + (b - a) * t;
const rgb = hex => new THREE.Color(hex);

// Black (lit toon): goo 12x8 (168) + 6 tubes 16x8 (6x248) + cocoon 16x12 (352) = 2008 triangles.
// Colour (unlit): 24 tooth prisms (192) + 2 gums (24) + 4 gloss quads (8) + 2 eyes (8) + tongue strip (12) + 4 saliva quads (8) + 2 jaw boxes (24) = 276. Total 2284.
export const DEATH_ART_PARTS = { goo: 1, tendrils: 6, cocoon: 1, jaws: 2, teeth: 24, gums: 2, gloss: 4, eyes: 2, tongue: 1, saliva: 4 };

function merge(templates) {
  let verts = 0, tris = 0;
  for (const t of templates) { verts += t.position.length / 3; tris += t.index.length / 3; }
  const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), index = new Uint16Array(tris * 3);
  const ranges = []; let v = 0, i = 0;
  for (const t of templates) {
    const n = t.position.length / 3;
    for (let k = 0; k < t.index.length; k++) index[i + k] = t.index[k] + v;
    ranges.push({ start: v, count: n, rest: t.position, restNormal: t.normal });
    v += n; i += t.index.length;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return { geometry, ranges, triangles: tris };
}
const fromGeometry = g => ({ position: Float32Array.from(g.attributes.position.array), normal: Float32Array.from(g.attributes.normal.array), index: Array.from(g.index.array) });
const prism = () => ({ position: new Float32Array(18), normal: new Float32Array(18),
  index: [0, 1, 2, 3, 5, 4, 0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 2, 5, 0, 0, 5, 3] });
const quad = () => ({ position: new Float32Array(12), normal: new Float32Array(12), index: [0, 1, 2, 0, 2, 3] });
const fan6 = () => ({ position: new Float32Array(18), normal: new Float32Array(18), index: [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5] });
const strip = segments => {
  const index = [];
  for (let s = 0; s < segments; s++) { const a = s * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return { position: new Float32Array((segments + 1) * 6), normal: new Float32Array((segments + 1) * 6), index };
};
// Almond eye in its box (0..1); the inner corner (x=1) sits low (the 35 degree slant). Mirrored for the right eye.
// The prototype's Venom eye (tasarim/proto/11-4-yutma.html upper jaw path) in its box; mirrored for the right eye.
const EYE = [[0, .54], [.22, 0], [1, .33], [.8, .8], [.3, 1], [.11, .89]];

export class DeathArt {
  constructor(scene) {
    const box = fromGeometry(new THREE.BoxGeometry(1, 1, 1));
    this.tubes = Array.from({ length: C.tendrils }, () => new TubeShape(16, 8));
    this.points = Array.from({ length: 16 }, () => new THREE.Vector3());
    this.radii = new Float32Array(16);
    const black = merge([fromGeometry(new THREE.SphereGeometry(1, 12, 8)),
      ...this.tubes.map(t => fromGeometry(t.geometry)), fromGeometry(new THREE.SphereGeometry(1, 16, 12))]);
    const colour = merge([...Array.from({ length: C.teeth }, prism), box, box, quad(), quad(), quad(), quad(),
      fan6(), fan6(), strip(6), quad(), quad(), quad(), quad(), box, box]);
    this.black = black; this.colour = colour;
    // Same toon recipe as the event tendrils (event-art.js createTendrils): gloss #ffffff, sheen, rim #c4d0ff.
    this.blackMaterial = toonMaterial(0x14141b, { shade: 'soft',
      gloss: { color: 0xffffff, threshold: 0.972, strength: 0.95, soft: 0.01 },
      sheen: { color: 0xffffff, threshold: 0.75, strength: 0.06, soft: 0.2 },
      rim: { color: 0xc4d0ff, threshold: 0.8, strength: 0.32, soft: 0.04 } });
    this.colourMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); // flat screen-space quads face either way
    const colours = new Float32Array(colour.geometry.attributes.position.count * 3);
    colour.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    const paint = (range, hex, top) => {
      const c = rgb(hex), t = top && rgb(top);
      for (let k = 0; k < range.count; k++) (t && k < 2 ? t : c).toArray(colours, (range.start + k) * 3);
    };
    const r = colour.ranges;
    for (let k = 0; k < 24; k++) paint(r[k], C.teethColor);
    paint(r[24], C.gum); paint(r[25], C.gum);
    // Gloss quads 0/1 are the inside of the mouth (top #5c0a16 -> bottom #1d0207); 2/3 are the goo and cocoon highlights.
    paint(r[26], '#3c0610', C.mouth); paint(r[27], C.mouthDark, '#3c0610'); paint(r[28], C.gloss); paint(r[29], C.gloss);
    paint(r[30], C.teethColor); paint(r[31], C.teethColor); paint(r[32], C.tongue);
    for (let k = 33; k < 37; k++) paint(r[k], C.rim);
    paint(r[37], C.body); paint(r[38], C.body); // jaws #14141b
    this.meshes = [new THREE.Mesh(black.geometry, this.blackMaterial), new THREE.Mesh(colour.geometry, this.colourMaterial)];
    this.meshes.forEach((m, i) => { m.visible = false; m.frustumCulled = false; m.renderOrder = 10 + i; scene.add(m); });
    this.parts = Object.values(DEATH_ART_PARTS).reduce((a, b) => a + b, 0);
    this.triangles = black.triangles + colour.triangles;
    this.bytes = [black.geometry, colour.geometry].reduce((n, g) => n + Object.values(g.attributes).reduce((m, a) => m + a.array.byteLength, 0) + g.index.array.byteLength, 0);
    this.available = this.parts; this.active = 0; this.visibleMeshes = 0; this.acquisitions = 0; this.runId = null;
    this.v = new THREE.Vector3(); this.n = new THREE.Vector3(); this.right = new THREE.Vector3(); this.up = new THREE.Vector3(); this.toward = new THREE.Vector3();
    this.collapseAll();
  }

  acquire(runId, W, H, D) {
    if (this.active && this.runId === runId) return; // idempotent per close
    this.runId = runId; this.W = W; this.H = H; this.D = D;
    this.available = 0; this.active = this.parts; this.acquisitions++;
    this.collapseAll();
    for (const m of this.meshes) m.visible = true;
    this.visibleMeshes = 2;
  }

  release() {
    this.collapseAll();
    for (const m of this.meshes) m.visible = false;
    this.available = this.parts; this.active = 0; this.visibleMeshes = 0; this.runId = null;
  }

  collapseAll() {
    for (const g of [this.black.geometry, this.colour.geometry]) { g.attributes.position.array.fill(0); g.attributes.position.needsUpdate = true; }
  }
  collapse(geometry, range) {
    geometry.attributes.position.array.fill(0, range.start * 3, (range.start + range.count) * 3);
  }
  set(geometry, k, x, y, z) {
    const a = geometry.attributes.position.array; a[k * 3] = x; a[k * 3 + 1] = y; a[k * 3 + 2] = z;
  }
  // Camera-space point (screen fractions u/v on a plane at distance d) -> world, written into vertex k.
  screen(geometry, k, u, v, d, cam, fw, fh) {
    const s = d / this.d0; // keep screen fractions true at any depth (jaw box backs, mouth plane)
    this.v.set((u - .5) * fw * s, (.5 - v) * fh * s, -d).applyMatrix4(cam.matrixWorld);
    this.set(geometry, k, this.v.x, this.v.y, this.v.z);
  }

  update(p, camera) {
    if (!this.active) return;
    camera.updateMatrixWorld();
    const B = this.black.geometry, K = this.colour.geometry, R = this.black.ranges, Q = this.colour.ranges;
    const pos = B.attributes.position.array, nor = B.attributes.normal.array;
    const { W, H } = this, x0 = p.heroX, z0 = p.heroZ, floor = p.floor, low = p.reduced;
    const on = value => low ? value >= .5 : value > 0; // reduced: opaque parts cut at the cross-fade midpoint
    // Goo: flattened sculpted sphere with the B2 wobble on its rings.
    const goo = R[0];
    if (on(p.gooOpacity) && p.ms < (low ? C.reducedBeats[3] : C.beats[4])) {
      for (let k = 0; k < goo.count; k++) {
        const rx = goo.rest[k * 3], ry = goo.rest[k * 3 + 1], rz = goo.rest[k * 3 + 2], th = Math.atan2(rz, rx);
        const r = p.gooRadius + p.wobble * Math.sin(C.wobbleWaves * th + p.wobblePhase);
        const j = goo.start + k;
        pos[j * 3] = x0 + rx * r; pos[j * 3 + 1] = floor + (ry + 1) * .5 * p.gooThickness; pos[j * 3 + 2] = z0 + rz * r;
        nor[j * 3] = goo.restNormal[k * 3]; nor[j * 3 + 1] = goo.restNormal[k * 3 + 1]; nor[j * 3 + 2] = goo.restNormal[k * 3 + 2];
      }
    } else this.collapse(B, goo);
    // Six tendrils: spiral theta = i*pi/3 + 3*pi*q, r = (.55 - .10q)W, y = floor + .02H + .70Hq; R3 pulse about the hero axis.
    const wrapOn = on(p.wrapOpacity) && p.ms < (low ? C.reducedBeats[4] : C.beats[4]);
    const cRadius = p.cocoonRadius * p.pulseXZ, cHalf = (p.cocoonHeight + C.cocoonSink) / 2 * p.pulseY, cBase = floor - C.cocoonSink;
    const onCocoon = low ? 1 : smooth((p.ms - C.wrapEnd) / (C.beats[3] - C.wrapEnd));
    for (let i = 0; i < C.tendrils; i++) {
      const range = R[1 + i];
      if (!wrapOn || p.wrap <= 0) { this.collapse(B, range); continue; }
      for (let j = 0; j < 16; j++) {
        const q = j / 15 * p.wrap, th = i * Math.PI / 3 + C.spiralTurns * 2 * Math.PI * q, y = floor + (C.spiralFloor * H + C.spiralHeight * H * q) * p.pulseY;
        // Once the cocoon grows the tendrils ride on its surface (they would vanish inside it otherwise).
        const yy = Math.min(1, Math.abs((y - cBase - cHalf) / cHalf)), onSkin = cRadius * Math.pow(1 - yy ** C.cocoonPower, 1 / C.cocoonPower) * 1.04;
        const r = mix((C.spiralRadius - C.spiralTaper * q) * W * p.pulseXZ, Math.max(onSkin, .3 * W), onCocoon);
        this.points[j].set(x0 + Math.cos(th) * r, y, z0 + Math.sin(th) * r);
        this.radii[j] = (C.tubeBase + (C.tubeTip - C.tubeBase) * j / 15) * W;
      }
      const tube = this.tubes[i]; tube.set(this.points, this.radii, .1);
      pos.set(tube.geometry.attributes.position.array, range.start * 3); nor.set(tube.geometry.attributes.normal.array, range.start * 3);
    }
    // Cocoon: a barrel (superellipse profile, n=cocoonPower) so the hero's box corners stay inside; R3 pulse.
    const cocoon = R[1 + C.tendrils];
    if (wrapOn && (low || p.ms >= C.wrapEnd)) {
      const rr = p.cocoonRadius * p.pulseXZ, half = (p.cocoonHeight + C.cocoonSink) / 2 * p.pulseY, base = floor - C.cocoonSink;
      for (let k = 0; k < cocoon.count; k++) {
        const rx = cocoon.rest[k * 3], ry = cocoon.rest[k * 3 + 1], rz = cocoon.rest[k * 3 + 2];
        const ring = Math.hypot(rx, rz), ys = Math.sign(ry) * Math.abs(ry) ** (2 / C.cocoonPower), rs = ring ** (2 / C.cocoonPower), j = cocoon.start + k;
        const ringScale = ring > 1e-6 ? rs / ring : 0;
        pos[j * 3] = x0 + rx * ringScale * rr; pos[j * 3 + 1] = base + half + ys * half; pos[j * 3 + 2] = z0 + rz * ringScale * rr;
        nor[j * 3] = cocoon.restNormal[k * 3]; nor[j * 3 + 1] = cocoon.restNormal[k * 3 + 1]; nor[j * 3 + 2] = cocoon.restNormal[k * 3 + 2];
      }
    } else this.collapse(B, cocoon);
    // Jaws and everything on them live on the camera's near plane (near + .15), sized 1.10x the frustum.
    const jawsOn = on(p.jawOpacity) && p.black < 1;
    const d = this.d0 = p.jawDistance, fh = p.jawHeight / C.jawFrustum, fw = p.jawWidth / C.jawFrustum;
    const gap = p.gapNow ?? p.jawGap; // gapNow adds the slide-in from beyond the screen edges (death-closer.js paint)
    const vUp = .5 - gap / 4, vLow = .5 + gap / 4, lift = vUp - (.5 - C.jawOpen / 4);
    for (let s = 0; s < 2; s++) {
      const range = Q[37 + s]; // flat ink jaws live in the unlit mesh: a lit box near the lens showed a grey specular band
      if (!jawsOn) { this.collapse(K, range); continue; }
      const top = s ? vLow + C.lipLower : -.1, bottom = s ? 1.1 : vUp; // the lower box starts at the sag's lowest point; the DOM lip fills up to the curve
      for (let k = 0; k < range.count; k++) {
        const rx = range.rest[k * 3], ry = range.rest[k * 3 + 1], rz = range.rest[k * 3 + 2];
        this.screen(K, range.start + k, .5 + rx * 1.2, ry > 0 ? top : bottom, d + .03 + rz * .06, camera, fw, fh);
      }
    }
    B.attributes.position.needsUpdate = B.attributes.normal.needsUpdate = true;
    // Teeth: R4 jagged pattern (upper as written, lower reversed), tips lean toward the screen centre.
    for (let t = 0; t < C.teeth; t++) {
      const range = Q[t], j = t % 12, lower = t >= 12;
      if (!jawsOn) { this.collapse(K, range); continue; }
      const u = (j + .5) / 12, bw = C.toothWidth, h = C.toothHeight * C.toothPattern[lower ? 11 - j : j];
      const sag = 4 * u * (1 - u); // the grin: both rows follow the DOM lips' curve (death-closer.js paintOverlay)
      const edge = lower ? vLow + C.lipLower * sag : vUp + C.lipUpper * sag, tipV = lower ? edge - h : edge + h, lean = Math.sign(.5 - u) * C.toothLean * bw;
      for (let back = 0; back < 2; back++) {
        const dz = d + back * .01, k = range.start + back * 3;
        this.screen(K, k, u - bw / 2, edge, dz, camera, fw, fh); this.screen(K, k + 1, u + bw / 2, edge, dz, camera, fw, fh);
        this.screen(K, k + 2, u + lean, tipV, dz, camera, fw, fh);
      }
    }
    for (let s = 0; s < 2; s++) { // gums along each jaw edge
      const range = Q[24 + s];
      if (!jawsOn) { this.collapse(K, range); continue; }
      const edge = s ? vLow + C.lipLower + .03 : vUp - .03; // straight gum boxes sit under the DOM lips, whose curved gum lines show instead
      for (let k = 0; k < range.count; k++) {
        const rx = range.rest[k * 3], ry = range.rest[k * 3 + 1], rz = range.rest[k * 3 + 2];
        this.screen(K, range.start + k, .5 + rx * 1.2, edge + ry * .03, d + .005 + rz * .01, camera, fw, fh);
      }
    }
    // Inside of the mouth: two halves of a back plane at mouthBack, grown from the centre with the jaw.
    const grow = smooth(p.jaw * 4);
    for (let s = 0; s < 2; s++) {
      const range = Q[26 + s], k = range.start;
      if (!jawsOn) { this.collapse(K, range); continue; }
      const a = .5 - .55 * grow, b = .5 + .55 * grow, top = s ? .5 : a, bottom = s ? b : .5;
      this.screen(K, k, a, top, C.mouthBack, camera, fw, fh); this.screen(K, k + 1, b, top, C.mouthBack, camera, fw, fh);
      this.screen(K, k + 2, b, bottom, C.mouthBack, camera, fw, fh); this.screen(K, k + 3, a, bottom, C.mouthBack, camera, fw, fh);
    }
    // Gloss highlights (billboards): goo top and cocoon upper-left streak.
    this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.up.setFromMatrixColumn(camera.matrixWorld, 1); this.toward.setFromMatrixColumn(camera.matrixWorld, 2);
    const billboard = (range, cx, cy, cz, w, h) => {
      for (let k = 0; k < 4; k++) {
        const sx = k === 0 || k === 3 ? -w / 2 : w / 2, sy = k < 2 ? h / 2 : -h / 2;
        this.v.set(cx, cy, cz).addScaledVector(this.right, sx).addScaledVector(this.up, sy);
        this.set(K, range.start + k, this.v.x, this.v.y, this.v.z);
      }
    };
    const gooVisible = on(p.gooOpacity) && p.ms < (low ? C.reducedBeats[3] : C.beats[3]);
    if (gooVisible) { const t = this.toward; billboard(Q[28], x0 - .3 * p.gooRadius + t.x * p.gooRadius * .6, floor + p.gooThickness * 1.05, z0 + t.z * p.gooRadius * .6, .35 * p.gooRadius, .06); }
    else this.collapse(K, Q[28]);
    if (wrapOn && (low || p.ms >= C.wrapEnd)) {
      const t = this.toward, rr = p.cocoonRadius * p.pulseXZ * 1.02;
      billboard(Q[29], x0 + t.x * rr - this.right.x * .4 * rr, floor + p.cocoonHeight * .62, z0 + t.z * rr - this.right.z * .4 * rr, .035, .035); // a small glint: the long bar read as a white stick
    } else this.collapse(K, Q[29]);
    // Eyes ride the upper jaw; R4 squint .12 -> .07 about the eye box centre.
    for (let e = 0; e < 2; e++) {
      const range = Q[30 + e];
      if (!jawsOn) { this.collapse(K, range); continue; }
      const x = C.eyeX[e], y = C.eyeY + lift, cy = y + C.eyeHeight / 2;
      const tall = Math.min(1, camera.aspect * 1.1); // portrait: .12 of the height made the eyes taller than wide (blobs)
      for (let k = 0; k < 6; k++) {
        const [ex, ey] = EYE[k], u = x + (e ? 1 - ex : ex) * C.eyeWidth, v = cy + (ey - .5) * p.eyeHeight * tall;
        this.screen(K, range.start + k, u, v, d - .002, camera, fw, fh);
      }
    }
    // Tongue: six segments from the lower jaw centre to the licking tip; the last two segments curl.
    const tongue = Q[32];
    if (jawsOn && p.tongueOut > 0) {
      // The lick stays inside the current opening, so the tongue never paints over the upper jaw.
      const baseV = vLow + C.lipLower, tipU = low ? .5 : p.tongueX, tipV = baseV - Math.min(p.tongue + p.tongueRise, (baseV - vUp - C.lipUpper) * .85);
      for (let s = 0; s <= 6; s++) {
        const q = s / 6, curl = s >= 5 ? p.tongueCurl * (s - 4) / 2 : 0;
        const u = .5 + (tipU - .5) * q * q, v = baseV + (tipV - baseV) * q - Math.sin(curl) * .02, half = (.04 - .03 * q) * (1 + .2 * Math.cos(curl));
        this.screen(K, tongue.start + s * 2, u - half, v, d + .02, camera, fw, fh);
        this.screen(K, tongue.start + s * 2 + 1, u + half, v, d + .02, camera, fw, fh);
      }
    } else this.collapse(K, tongue);
    // Saliva ribbons are DOM (alpha .65); their four mesh quads stay collapsed (budgeted, never drawn).
    for (let s = 0; s < 4; s++) this.collapse(K, Q[33 + s]);
    K.attributes.position.needsUpdate = true;
  }
}
