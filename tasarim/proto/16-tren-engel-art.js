// tasarim/proto/16-tren-engel-art.js — stage 16 train recipe (prototype, not game code yet).
// One New York subway car as ONE geometry for the existing 'wagon' InstancedMesh (+0 draw calls,
// +0 texture memory: everything is boxes with vertex colours). Every box carries a ZONE in uv.x:
//   0 fixed colour · 1 body paint (x livery body colour) · 2 route colour (x livery line colour)
//   3 side window (warm interior at night) · 4 headlight (lit when moving, dim parked)
//   5 front marker / destination sign (lit when moving or at night)
// Per car one instanced attribute aCar = (body index, line index, moving 0/1, unused) picks the
// livery in the shader, so neighbours differ without a second mesh.
// Origin: middle of the near face (+Z end) on the track (y = 0); the car runs to z = -L.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../../src/config.js';

const OUT = 0.045 * 2;
// body colours (vertex colour stays white on zone 1, the shader multiplies by these)
export const BODY = [0xc9d0d9, 0xb7bfca, 0xb9352c, 0xd6dbe2]; // stainless, darker steel, Redbird red, bright steel
// MTA-like route colours: A/C/E blue, 4/5/6 green, B/D/F orange, 7 purple, 1/2/3 red, N/Q/R yellow
export const LINE = [0x2850ad, 0x00933c, 0xff6319, 0xb933ad, 0xee352e, 0xfccc0a];
export const STYLES = {
  A: { name: 'R160 paslanmaz', bodies: [0, 1, 3], ribs: true, redEnds: false },
  B: { name: 'Redbird kırmızı', bodies: [2], ribs: false, redEnds: true },
  C: { name: 'Karışık hat', bodies: [0, 3, 2, 1], ribs: true, redEnds: true },
};

class B {
  constructor() { this.parts = []; this.hulls = []; }
  box(w, h, d, x, y, z, color, zone = 0, hull = false) {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
    const n = g.getAttribute('position').count, c = new THREE.Color(color), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); uv[i * 2] = zone; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.parts.push(g);
    if (hull) { const o = new THREE.BoxGeometry(w + OUT, h + OUT, d + OUT).translate(x, y, z); o.deleteAttribute('uv'); this.hulls.push(o.toNonIndexed()); }
    return this;
  }
  build() {
    const geometry = mergeGeometries(this.parts), outline = mergeGeometries(this.hulls);
    for (const g of [...this.parts, ...this.hulls]) g.dispose();
    return { geometry, outline };
  }
}

// style: 'A' | 'B' | 'C' (C = mixed liveries: the geometry is A's with Redbird ends allowed)
export function buildCar(style = 'A') {
  const S = STYLES[style], O = CONFIG.obstacles.wagon, L = O.length, W = O.width, H = O.height;
  const s = new B(), INK = 0x1c1f26, DARK = 0x2b2e35, STEEL = 0x8f98a5, GLASS = 0x263347;
  const bot = 0.55, roof = H - 0.14, sx = W / 2;
  // underframe: bogies with two wheel sets each, equipment boxes between them, couplers at both ends
  for (const f of [1.7, L - 1.7]) {
    s.box(W - 0.5, 0.32, 2.3, 0, 0.42, -f, DARK, 0, true);
    for (const df of [-0.75, 0.75]) for (const k of [-1, 1]) s.box(0.12, 0.5, 0.5, k * (W / 2 - 0.32), 0.25, -f + df, 0x4a4f58);
  }
  s.box(W - 0.6, 0.28, 3.0, 0, 0.42, -L / 2, 0x3a3e46);                       // battery / compressor boxes
  for (const z of [0.05, -L - 0.05]) s.box(0.24, 0.18, 0.3, 0, 0.62, z, INK);  // couplers (the gap is 0.5 m)
  // body shell (zone 1 = livery), dark skirt, roof and roof units
  s.box(W, roof - bot, L, 0, bot + (roof - bot) / 2, -L / 2, 0xffffff, 1, true);
  s.box(W + 0.02, 0.12, L + 0.01, 0, bot + 0.06, -L / 2, 0x5a616c);           // skirt line
  s.box(W - 0.24, 0.14, L - 0.3, 0, H - 0.07, -L / 2, 0xdfe4ea, 0, true);     // roof
  for (const f of [2.4, L - 2.4]) s.box(1.1, 0.16, 1.6, 0, H + 0.08, -f, 0xa3abb6, 0, true); // AC units
  s.box(0.5, 0.08, L - 4.0, 0, H + 0.04, -L / 2, 0x8b939e);                    // roof conduit
  // sides
  for (const k of [-1, 1]) {
    const x = k * (sx + 0.012);
    if (S.ribs) for (const y of [0.78, 0.92, 1.06]) s.box(0.03, 0.045, L - 0.5, k * (sx + 0.02), y, -L / 2, 0xeef1f5); // fluting: three long ribs (cheap, never dots)
    s.box(0.03, 0.16, L - 0.2, x, 1.38, -L / 2, 0xffffff, 2);                 // route stripe
    s.box(0.025, 0.72, L - 0.6, x, 1.95, -L / 2, INK);                         // black window band
    for (const f of [1.05, 4.5, 8.0]) s.box(0.035, 0.56, 1.25, k * (sx + 0.02), 1.95, -f, GLASS, 3); // windows (interior)
    for (const f of [2.75, 6.25]) {                                            // double doors
      s.box(0.04, 1.95, 1.4, k * (sx + 0.022), bot + 1.0, -f, STEEL);
      s.box(0.05, 1.95, 0.04, k * (sx + 0.03), bot + 1.0, -f, INK);           // door split
      for (const d of [-0.35, 0.35]) s.box(0.05, 0.6, 0.42, k * (sx + 0.03), 1.98, -f + d, GLASS, 3);
    }
  }
  // both ends: cab glass, destination sign, route badge, headlights, marker lights, anticlimber
  for (const [z, dir] of [[0, 1], [-L, -1]]) {
    const ez = z + dir * 0.02, END = S.redEnds && style === 'B' ? 0x1e2128 : 0xffffff;
    s.box(W - 0.06, roof - bot - 0.05, 0.03, 0, bot + (roof - bot) / 2, ez, END, END === 0xffffff ? 1 : 0); // end plate
    s.box(0.72, 0.8, 0.04, -0.42, 1.95, ez + dir * 0.01, GLASS, 3);           // cab window
    s.box(0.5, 1.6, 0.04, 0.5, 1.55, ez + dir * 0.01, STEEL);                  // end door
    s.box(0.36, 0.5, 0.05, 0.5, 2.0, ez + dir * 0.02, GLASS, 3);               // end door window
    s.box(1.3, 0.22, 0.05, 0, 2.6, ez + dir * 0.02, 0x2a1d10, 5);              // destination sign
    s.box(0.34, 0.34, 0.06, -0.42, 2.95 - 0.5, ez + dir * 0.03, 0xffffff, 2);  // route badge (square, line colour)
    for (const k of [-1, 1]) {
      s.box(0.3, 0.2, 0.06, k * 0.68, 0.98, ez + dir * 0.03, 0xfff3c4, 4);     // headlights
      s.box(0.14, 0.14, 0.06, k * 0.82, 2.6, ez + dir * 0.03, 0xff9a2e, 5);    // marker lights
    }
    s.box(W - 0.1, 0.18, 0.12, 0, 0.62, ez, 0x5b616c);                         // anticlimber / bumper
  }
  return s.build();
}

// Shader: livery per car, lamps and windows. Patches the toon material copy used only by wagons.
export function trainMaterial(base, U) {
  const mat = base.clone();
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBody = { value: BODY.map((h) => new THREE.Color(h)) };
    sh.uniforms.uLine = { value: LINE.map((h) => new THREE.Color(h)) };
    sh.uniforms.uNight = U.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCar;\nuniform vec3 uBody[4];\nuniform vec3 uLine[6];\nvarying float vZone;\nvarying float vMove;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        vZone = uv.x; vMove = aCar.z;
        if (abs(uv.x - 1.0) < 0.5) vColor.xyz *= uBody[int(aCar.x + 0.5)];
        if (abs(uv.x - 2.0) < 0.5) vColor.xyz *= uLine[int(aCar.y + 0.5)];`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vZone;\nvarying float vMove;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float z = floor(vZone + 0.5);
        if (z == 3.0) totalEmissiveRadiance += vec3(1.0, 0.78, 0.45) * 0.55 * uNight;
        if (z == 4.0) totalEmissiveRadiance += vec3(1.0, 0.95, 0.75) * (vMove * 1.1 + uNight * 0.25);
        if (z == 5.0) totalEmissiveRadiance += vec3(1.0, 0.6, 0.2) * max(vMove * 0.8, uNight * 0.5);`);
  };
  mat.customProgramCacheKey = () => 'train16';
  return mat;
}

// livery for car i of train `seed`: neighbours in one train never share body + line
export function livery(style, seed, i, moving) {
  const S = STYLES[style], h = (n) => ((Math.imul(n ^ 0x9e3779b1, 2654435761) >>> 0) % 997);
  const line = h(seed) % LINE.length;                                  // one route per train
  let body = S.bodies[(h(seed) + i) % S.bodies.length];                // consecutive cars step through the list
  if (style === 'C' && moving) body = S.bodies[i % 2];                 // oncoming: steel, alternating finish
  return [body, line, moving ? 1 : 0];
}
