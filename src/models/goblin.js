import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMaterial, addOutline, canvasTexture, roundCube, smoothNormals, smoothLathe, boxify, facePatch, TubeShape, PoseBlend } from './toon.js';

const SKIN = 0x4fbf3a, MAIL = 0x3da12e, HOOD = 0x6a2fa0, DARK = 0x3b1a63;
const BAG = 0xff7a1a, FLAP = 0x8a4b1f, METAL = 0x9aa1ad;
const v = new THREE.Vector3();
function paint(geo, hex) {
  const c = new THREE.Color(hex), a = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
  return geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
function reshape(geo, n, x, y, z) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); roundCube(v, n);
    p.setXYZ(i, v.x * x, v.y * y, v.z * z);
  }
  return smoothNormals(geo);
}
const blob = (n, x, y, z, seg = 14) => reshape(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), n, x, y, z);
const put = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const fuse = (list) => mergeGeometries(list.map((g) => g.toNonIndexed()));
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);
const cone = (r, h) => new THREE.ConeGeometry(r, h, 8);

function drawFace(g) {
  g.fillStyle = '#4fbf3a'; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = '#15171c'; g.lineJoin = 'round'; g.lineCap = 'round';
  for (const mirror of [false, true]) {
    g.save(); if (mirror) { g.translate(512, 0); g.scale(-1, 1); }
    g.beginPath(); g.moveTo(226, 190); g.quadraticCurveTo(170, 96, 70, 96); g.quadraticCurveTo(110, 205, 226, 190);
    g.fillStyle = '#ffe94a'; g.fill(); g.lineWidth = 12; g.stroke();
    g.beginPath(); g.moveTo(236, 150); g.lineTo(60, 70); g.lineWidth = 16; g.stroke();
    g.beginPath(); g.moveTo(244, 222); g.lineTo(248, 236); g.lineWidth = 5; g.stroke();
    g.restore();
  }
  const grin = () => {
    g.beginPath(); g.moveTo(96, 250); g.quadraticCurveTo(256, 350, 416, 250); g.quadraticCurveTo(256, 285, 96, 250);
  };
  grin(); g.fillStyle = '#f4f4f6'; g.fill(); g.lineWidth = 10; g.stroke();
  g.save(); grin(); g.clip(); g.lineWidth = 5;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(128 + i * 32, 240); g.lineTo(128 + i * 32, 340); g.stroke(); }
  g.restore(); g.lineWidth = 8;
  for (const x of [92, 420]) { g.beginPath(); g.arc(x, 244, 14, 0.2 * Math.PI, 1.2 * Math.PI); g.stroke(); }
  g.beginPath(); g.arc(256, 340, 34, 0.2 * Math.PI, 0.8 * Math.PI); g.strokeStyle = '#3da12e'; g.lineWidth = 6; g.stroke();
}

export function createGoblin(bombs) {
  const faceTex = canvasTexture(512, 384, drawFace);
  const vinyl = toonMaterial(0xffffff, { vertexColors: true, shade: 'soft', gloss: { color: 0xffffff, threshold: 0.93, strength: 0.5, soft: 0.02 } });
  const faceMat = toonMaterial(0xffffff, { map: faceTex, shade: 'soft' });
  const flameMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const root = new THREE.Group(); root.visible = false;
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g;
  };
  const mesh = (parent, geo, mat = vinyl, x = 0, y = 0, z = 0, outline = 0.025) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false;
    if (outline) addOutline(m, outline, 0x15171c);
    parent.add(m); return m;
  };
  const rig = group(root);
  const gliderParts = [paint(put(blob(4, 0.26, 0.09, 0.8), 0, -0.09, 0.05), DARK), paint(put(blob(3, 0.2, 0.07, 0.22), 0, -0.08, -0.78), METAL)];
  const wingPoints = [[0.2, -0.45], [1.5, 0.05], [1.5, 0.3], [1.2, 0.18], [1.05, 0.5], [0.75, 0.28], [0.55, 0.62], [0.2, 0.45]];
  for (const sx of [1, -1]) {
    const pts = sx === 1 ? wingPoints : wingPoints.slice().reverse();
    const s = new THREE.Shape(); pts.forEach(([x, y], i) => { if (i) s.lineTo(sx * x, y); else s.moveTo(sx * x, y); }); s.closePath();
    gliderParts.push(paint(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2).rotateZ(sx * 0.12).translate(0, -0.06, 0), HOOD));
    gliderParts.push(paint(put(new THREE.CylinderGeometry(0.11, 0.13, 0.32, 12), sx * 0.2, -0.1, 0.86, Math.PI / 2), METAL));
  }
  gliderParts.push(paint(put(blob(3, 0.09, 0.03, 0.14), -0.12, 0.015, -0.18), METAL), paint(put(blob(3, 0.09, 0.03, 0.14), 0.12, 0.015, 0.2), METAL));
  mesh(rig, fuse(gliderParts));
  const flames = group(rig, 0, -0.1, 1.02), flameParts = [];
  for (const sx of [-1, 1]) {
    flameParts.push(paint(put(cone(0.1, 0.5), sx * 0.2, 0, 0.25, Math.PI / 2), 0xff7a1a));
    flameParts.push(paint(put(cone(0.05, 0.3), sx * 0.2, 0, 0.15, Math.PI / 2), 0xffe94a));
  }
  mesh(flames, fuse(flameParts), flameMat, 0, 0, 0, 0);
  const pelvis = group(rig, 0, 0.44, 0);
  const legGeo = fuse([paint(put(cap(0.085, 0.12), 0, -0.10, -0.05, 0.5), MAIL), paint(put(cap(0.075, 0.12), 0, -0.29, -0.06, -0.45), MAIL), paint(put(blob(3, 0.085, 0.06, 0.15), 0, -0.40, -0.05), DARK), paint(put(cone(0.04, 0.12), 0, -0.36, -0.21, -1.0), DARK)]);
  const legL = mesh(pelvis, legGeo, vinyl, -0.12), legR = mesh(pelvis, legGeo, vinyl, 0.12);
  const spine = group(pelvis);
  const tunic = smoothLathe([[0, -0.08], [0.16, -0.07], [0.21, 0], [0.2, 0.14], [0.19, 0.3], [0.15, 0.44], [0.07, 0.52], [0, 0.53]], { segments: 16, samples: 14, scaleZ: 0.72 });
  boxify(tunic, 3); smoothNormals(tunic);
  const torsoParts = [paint(tunic, HOOD)];
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; torsoParts.push(paint(put(cone(0.06, 0.1), 0.17 * Math.cos(a), -0.1, 0.12 * Math.sin(a), Math.PI), HOOD)); }
  torsoParts.push(paint(put(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 16).scale(1, 1, 0.72), 0, 0.05, 0), DARK), paint(put(blob(3.5, 0.11, 0.1, 0.07), -0.2, 0, -0.02), BAG), paint(put(blob(3.5, 0.115, 0.035, 0.075), -0.2, 0.075, -0.02), FLAP));
  mesh(spine, fuse(torsoParts));
  const armGeo = fuse([paint(put(cap(0.07, 0.12), 0, -0.10, 0), MAIL), paint(put(cap(0.065, 0.1), 0, -0.26, -0.06, 0.6), MAIL), paint(put(blob(2.6, 0.085, 0.09, 0.085), 0, -0.36, -0.13), DARK)]);
  const armL = mesh(spine, armGeo, vinyl, -0.2, 0.40), armR = mesh(spine, armGeo, vinyl, 0.2, 0.40);
  const hand = new THREE.Object3D(); hand.position.set(0, -0.44, -0.17); armR.add(hand);
  const heldBomb = mesh(hand, bombs.geometry, bombs.material, 0, 0, 0, 0.03);
  const head = group(spine, 0, 0.94, 0);
  const skullParts = [paint(blob(2.6, 0.46, 0.44, 0.44, 24), SKIN)];
  for (const sx of [-1, 1]) skullParts.push(paint(put(cone(0.085, 0.36), sx * 0.57, 0.19, 0.02, 0, 0, -sx * 0.971), SKIN));
  skullParts.push(paint(reshape(new THREE.SphereGeometry(1, 24, 12, 0, 2 * Math.PI, 0, 0.56 * Math.PI), 2.6, 0.485, 0.465, 0.465).rotateX(0.5), HOOD), paint(put(cone(0.07, 0.16), 0, 0.30, -0.42, 2.9), HOOD));
  mesh(head, fuse(skullParts));
  mesh(head, facePatch(1, -1.0, 1.0, -0.75, 0.55, 0.006, { segX: 20, segY: 12, deform: (p) => { roundCube(p, 2.6); p.x *= 0.46; p.y *= 0.44; p.z *= 0.44; return p; } }), faceMat, 0, 0, 0, 0);
  const tube = new TubeShape(8, 6);
  mesh(head, tube.geometry, toonMaterial(HOOD, { shade: 'soft' }), 0, 0, 0, 0.02);
  const points = Array.from({ length: 8 }, () => new THREE.Vector3()), radii = new Float32Array(8);
  const defaults = { rigY: 0, spineRX: -0.35, spineRY: 0, headRX: 0.3, armRX: 2.4, armRZ: 0.25, armLX: 0.3, armLZ: -0.45, legLX: 0.35, legRX: -0.35 };
  const blend = new PoseBlend(defaults, 0.12);
  let state = 'fly', t = 0, st = 0;
  function setState(name) {
    if (name === state && name !== 'throw') return;
    state = name; st = 0; blend.start(); heldBomb.visible = state !== 'throw' && state !== 'hit';
  }
  function update(dt) {
    t += dt; st += dt;
    if ((state === 'throw' && st >= 0.35) || (state === 'laugh' && st >= 0.8)) setState('fly');
    const p = blend.target();
    p.rigY = 0.03 * Math.sin(6.3 * t); p.spineRX = -0.35 + 0.04 * Math.sin(6.3 * t); p.armRX = 2.4 + 0.08 * Math.sin(6.3 * t + 1);
    if (state === 'throw') {
      const s = Math.sin(Math.PI * Math.min(1, st / 0.35)); p.spineRX = -0.35 - 0.2 * s; p.spineRY = 0.4 * s;
      p.armRX = 2.4 + (0.7 - 2.4) * (1 - (1 - Math.min(1, st / 0.15)) ** 2);
    } else if (state === 'laugh') {
      p.rigY = 0.03 * Math.sin(88 * t); p.spineRX = -0.15; p.headRX = 0.8; p.armRX = 0.4; p.armRZ = 0.9; p.armLZ = -0.9;
    } else if (state === 'hit') {
      p.rigY = 0; p.spineRX = 0.4; p.headRX = 0.9; p.armRX = p.armLX = 2.8; p.armRZ = 1.2; p.armLZ = -1.2; p.legLX = 0.9; p.legRX = -0.9;
    }
    const out = blend.finish(dt);
    rig.position.y = out.rigY; spine.rotation.set(out.spineRX, out.spineRY, 0); head.rotation.x = out.headRX;
    armR.rotation.set(out.armRX, 0, out.armRZ); armL.rotation.set(out.armLX, 0, out.armLZ);
    legL.rotation.set(out.legLX, 0, -0.12); legR.rotation.set(out.legRX, 0, 0.12);
    flames.scale.z = 1 + 0.3 * Math.sin(t * 40);
    for (let i = 0; i < 8; i++) {
      const f = i / 7;
      points[i].set(0.08 * f * Math.sin(t * 12 - f * 4), 0.36 - 0.25 * f * f + 0.04 * f * Math.sin(t * 9 - f * 3), 0.30 + 0.62 * f);
      radii[i] = 0.09 + (0.02 - 0.09) * f;
    }
    tube.set(points, radii, 0.9);
  }
  update(0);
  return { root, hand, setState, update, textures: [faceTex] };
}
