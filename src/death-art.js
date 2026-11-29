// Task 8: the Venom gulp's 47 pooled parts in two merged meshes, built once at load.
// update() only rewrites preallocated Float32Array ranges; no geometry/material/vector is created after load.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { toonMaterial, TubeShape } from './models/toon.js';
import { VENOM_EYE } from './models/venom.js';

const C = CONFIG.deathClose;
const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const visibleAt = (opacity, reduced) => reduced ? opacity >= .5 : opacity > 0;
const mix = (a, b, t) => a + (b - a) * t;
const rgb = hex => new THREE.Color(hex);

// Black (lit toon): goo 12x8 (168) + 6 tubes 16x8 (6x248) + cocoon 16x12 (352) = 2008 triangles.
// Colour: teeth 192 + gums 4 + gloss/lining 8 + eyes 48 + tongue 12 + cheek highlights 8 + jaws 4 = 276.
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
const strip = segments => {
  const index = [];
  for (let s = 0; s < segments; s++) { const a = s * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return { position: new Float32Array((segments + 1) * 6), normal: new Float32Array((segments + 1) * 6), index };
};
// Map the vinyl figure's scalloped eye silhouette to a screen-space box.
const EYE = VENOM_EYE.map(([x, y]) => new THREE.Vector2((.89 - x) / .80, (.82 - y) / 1.11));
// Paired blue-black reflections above the eyes and along the lower jaw, like ink brushstrokes.
const SHEEN = [[0, .72], [.26, .12], [1, 0], [.36, .43]];

export class DeathArt {
  constructor(scene) {
    const eye = { position: new Float32Array(EYE.length * 3), normal: new Float32Array(EYE.length * 3),
      index: THREE.ShapeUtils.triangulateShape(EYE, []).flat() };
    this.tubes = Array.from({ length: C.tendrils }, () => new TubeShape(16, 8));
    this.points = Array.from({ length: 16 }, () => new THREE.Vector3());
    this.radii = new Float32Array(16);
    const black = merge([fromGeometry(new THREE.SphereGeometry(1, 12, 8)),
      ...this.tubes.map(t => fromGeometry(t.geometry)), fromGeometry(new THREE.SphereGeometry(1, 16, 12))]);
    const colour = merge([...Array.from({ length: C.teeth }, prism), quad(), quad(), quad(), quad(), quad(), quad(),
      eye, eye, strip(6), quad(), quad(), quad(), quad(), quad(), quad()]);
    this.black = black; this.colour = colour;
    // Same toon recipe as the event tendrils (event-art.js createTendrils): gloss #ffffff, sheen, rim #c4d0ff.
    this.blackMaterial = toonMaterial(0x14141b, { shade: 'soft',
      gloss: { color: 0xffffff, threshold: 0.972, strength: 0.95, soft: 0.01 },
      sheen: { color: 0xffffff, threshold: 0.75, strength: 0.06, soft: 0.2 },
      rim: { color: 0xc4d0ff, threshold: 0.8, strength: 0.32, soft: 0.04 } });
    this.colourMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, forceSinglePass: true });
    const colours = new Float32Array(colour.geometry.attributes.position.count * 4).fill(1);
    colour.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 4).setUsage(THREE.DynamicDrawUsage));
    const paint = (range, hex, top) => {
      const c = rgb(hex), t = top && rgb(top);
      for (let k = 0; k < range.count; k++) (t && k < 2 ? t : c).toArray(colours, (range.start + k) * 4);
    };
    const r = colour.ranges;
    for (let k = 0; k < 24; k++) paint(r[k], C.teethColor, '#b8adc4');
    paint(r[24], C.gum); paint(r[25], C.gum);
    // Gloss quads 0/1 are the inside of the mouth (top #5c0a16 -> bottom #1d0207); 2/3 are the goo and cocoon highlights.
    paint(r[26], '#3c0610', C.mouth); paint(r[27], C.mouthDark, '#3c0610'); paint(r[28], C.rim, C.gloss); paint(r[29], C.rim, C.gloss);
    paint(r[30], C.teethColor); paint(r[31], C.teethColor); paint(r[32], C.tongue);
    for (let k = 33; k < 37; k++) paint(r[k], '#353449', '#66677d');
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
  screenBand(geometry, range, top, bottom, depth, camera, fw, fh) {
    for (let i = 0; i < 4; i++) this.screen(geometry, range.start + i, i === 0 || i === 3 ? -.05 : 1.05,
      i < 2 ? top : bottom, depth, camera, fw, fh);
  }
  glint(range, cx, cy, cz, w, h) {
    for (let k = 0; k < 4; k++) {
      this.v.set(cx, cy, cz).addScaledVector(this.right, (SHEEN[k][0] - .5) * w).addScaledVector(this.up, (.5 - SHEEN[k][1]) * h);
      this.set(this.colour.geometry, range.start + k, this.v.x, this.v.y, this.v.z);
    }
  }

  update(p, camera) {
    if (!this.active) return;
    camera.updateMatrixWorld();
    const B = this.black.geometry, K = this.colour.geometry, R = this.black.ranges, Q = this.colour.ranges;
    const pos = B.attributes.position.array, nor = B.attributes.normal.array;
    const { W, H } = this, x0 = p.heroX, z0 = p.heroZ, floor = p.floor, low = p.reduced;
    // Goo: flattened sculpted sphere with the B2 wobble on its rings.
    const goo = R[0];
    if (visibleAt(p.gooOpacity, low) && p.ms < (low ? C.reducedBeats[3] : C.beats[4])) {
      for (let k = 0; k < goo.count; k++) {
        const rx = goo.rest[k * 3], ry = goo.rest[k * 3 + 1], rz = goo.rest[k * 3 + 2], th = Math.atan2(rz, rx);
        const r = p.gooRadius + p.wobble * Math.sin(C.wobbleWaves * th + p.wobblePhase);
        const j = goo.start + k;
        pos[j * 3] = x0 + rx * r; pos[j * 3 + 1] = floor + (ry + 1) * .5 * p.gooThickness; pos[j * 3 + 2] = z0 + rz * r;
        nor[j * 3] = goo.restNormal[k * 3]; nor[j * 3 + 1] = goo.restNormal[k * 3 + 1]; nor[j * 3 + 2] = goo.restNormal[k * 3 + 2];
      }
    } else this.collapse(B, goo);
    // Six tendrils: spiral theta = i*pi/3 + 3*pi*q, r = (.55 - .10q)W, y = floor + .02H + .70Hq; R3 pulse about the hero axis.
    const wrapOn = visibleAt(p.wrapOpacity, low) && p.ms < (low ? C.reducedBeats[4] : C.beats[4]);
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
    const jawsOn = visibleAt(p.jawOpacity, low) && p.black < 1;
    const d = this.d0 = p.jawDistance, fh = p.jawHeight / C.jawFrustum, fw = p.jawWidth / C.jawFrustum;
    const gap = p.gapNow ?? p.jawGap; // gapNow adds the slide-in from beyond the screen edges (death-closer.js paint)
    const vUp = .5 - gap / 4, vLow = .5 + gap / 4;
    for (let s = 0; s < 2; s++) {
      const range = Q[37 + s]; // flat ink jaws live in the unlit mesh: a lit box near the lens showed a grey specular band
      if (!jawsOn) { this.collapse(K, range); continue; }
      const top = s ? vLow + C.lipLower : -.1, bottom = s ? 1.1 : vUp; // the lower box starts at the sag's lowest point; the DOM lip fills up to the curve
      this.screenBand(K, range, top, bottom, d + .03, camera, fw, fh);
    }
    B.attributes.position.needsUpdate = B.attributes.normal.needsUpdate = true;
    // Teeth: R4 jagged pattern (upper as written, lower reversed), tips lean toward the screen centre.
    for (let t = 0; t < C.teeth; t++) {
      const range = Q[t], j = t % 12, lower = t >= 12;
      if (!jawsOn) { this.collapse(K, range); continue; }
      const u = (j + (lower ? .88 : .5)) / 12, bw = Math.min(.062, C.toothWidth / Math.min(1, camera.aspect)), h = C.toothHeight * C.toothPattern[lower ? 11 - j : j];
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
      this.screenBand(K, range, edge - .015, edge + .015, d + .005, camera, fw, fh);
    }
    // Fade the street behind the teeth. Scaling these planes exposes four hard edges during entry.
    const lining = K.attributes.color;
    const opacity = low ? p.jawOpacity : smooth((p.ms - C.beats[3]) / (C.jawEntryMs * .68));
    for (let s = 0; s < 2; s++) {
      const range = Q[26 + s], k = range.start;
      if (!jawsOn) { this.collapse(K, range); continue; }
      if (Math.abs(lining.getW(k) - opacity) > 1e-7) {
        for (let j = 0; j < 4; j++) lining.setW(k + j, opacity);
        lining.needsUpdate = true;
      }
      this.screenBand(K, range, s ? .5 : -.05, s ? 1.05 : .5, C.mouthBack, camera, fw, fh);
    }
    // Gloss highlights (billboards): goo top and cocoon upper-left streak.
    this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.up.setFromMatrixColumn(camera.matrixWorld, 1); this.toward.setFromMatrixColumn(camera.matrixWorld, 2);
    const gooVisible = visibleAt(p.gooOpacity, low) && p.ms < (low ? C.reducedBeats[3] : C.beats[3]);
    if (gooVisible) { const t = this.toward; this.glint(Q[28], x0 - .3 * p.gooRadius + t.x * p.gooRadius * .6, floor + p.gooThickness * 1.05, z0 + t.z * p.gooRadius * .6, .18 * p.gooRadius, .05); }
    else this.collapse(K, Q[28]);
    if (wrapOn && (low || p.ms >= C.wrapEnd)) {
      const t = this.toward, rr = p.cocoonRadius * p.pulseXZ * 1.02;
      this.glint(Q[29], x0 + t.x * rr - this.right.x * .4 * rr, floor + p.cocoonHeight * .62, z0 + t.z * rr - this.right.z * .4 * rr, .08, .035);
    } else this.collapse(K, Q[29]);
    // Eyes ride the upper jaw; R4 squint .12 -> .07 about the eye box centre.
    const faceWidth = Math.min(1, C.faceMaxAspect / camera.aspect);
    const faceHeight = camera.aspect * faceWidth;
    const eyeCenter = vUp - (.5 - C.jawOpen / 4 - C.eyeY - C.eyeHeight / 2) * Math.min(1, faceHeight);
    for (let e = 0; e < 2; e++) {
      const range = Q[30 + e];
      if (!jawsOn) { this.collapse(K, range); continue; }
      const x = C.eyeX[e];
      for (let k = 0; k < range.count; k++) {
        const {x: ex, y: ey} = EYE[k];
        const u = .5 + (x + (e ? 1 - ex : ex) * C.eyeWidth - .5) * faceWidth;
        const v = eyeCenter + (ey - .5) * p.eyeHeight * C.eyeHeightScale * faceHeight;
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
        const u = .5 + ((tipU - .5) * q * q + .035 * Math.sin(1.5 * Math.PI * q) * p.tongueOut) / Math.max(1, camera.aspect);
        const v = baseV + (tipV - baseV) * q - Math.sin(curl) * .02, half = (.04 - .037 * q) * (1 + .2 * Math.cos(curl));
        this.screen(K, tongue.start + s * 2, u - half, v, d + .02, camera, fw, fh);
        this.screen(K, tongue.start + s * 2 + 1, u + half, v, d + .02, camera, fw, fh);
      }
    } else this.collapse(K, tongue);
    // Saliva uses the DOM ribbons. Their reserved quads catch light as the face moves past the camera.
    for (let s = 0; s < 4; s++) {
      const range = Q[33 + s], lower = s >= 2;
      if (!jawsOn) { this.collapse(K, range); continue; }
      for (let j = 0; j < 4; j++) {
        const u = .5 + (.08 + SHEEN[j][0] * .19 - .5) * faceWidth;
        const v = lower ? vLow + .20 + (1 - SHEEN[j][1]) * .04
          : eyeCenter - (C.eyeHeight * C.eyeHeightScale / 2 + .04 - SHEEN[j][1] * .03) * faceHeight;
        this.screen(K, range.start + j, s % 2 ? 1 - u : u, v, d - .002, camera, fw, fh);
      }
    }
    K.attributes.position.needsUpdate = true;
  }
}
