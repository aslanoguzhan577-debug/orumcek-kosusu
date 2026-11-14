import * as THREE from 'three';
import { laneX } from './world.js';
import { toonMaterial, addOutline, canvasTexture, TubeShape, mergeGeos } from './models/toon.js';

const smooth = (u) => u * u * (3 - 2 * u);
const clamp = (u) => Math.max(0, Math.min(1, u));

export function createLaneWarnings() {
  const root = new THREE.Group(), bases = [], fills = [], flashes = new Float32Array(3);
  const map = canvasTexture(128, 512, (g) => {
    g.fillStyle = '#ff1f3d'; g.fillRect(0, 0, 128, 512);
    g.fillStyle = '#b3122b';
    for (let k = -4; k <= 20; k++) {
      g.beginPath(); g.moveTo(0, k * 48); g.lineTo(128, k * 48 - 128);
      g.lineTo(128, k * 48 - 104); g.lineTo(0, k * 48 + 24); g.closePath(); g.fill();
    }
    g.fillStyle = '#4a0a10'; g.fillRect(0, 0, 6, 512); g.fillRect(122, 0, 6, 512);
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 10;
    for (const y of [64, 192, 320, 448]) {
      g.beginPath(); g.moveTo(34, y - 16); g.lineTo(64, y + 16); g.lineTo(94, y - 16); g.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 4);
  const baseGeo = new THREE.PlaneGeometry(2, 30, 1, 10).rotateX(-Math.PI / 2);
  const fillGeo = new THREE.PlaneGeometry(2, 27, 1, 9).rotateX(-Math.PI / 2).translate(0, 0, 13.5);
  for (let lane = 0; lane < 3; lane++) {
    const base = new THREE.Mesh(baseGeo, new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.5,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: 0xff1f3d, transparent: true, opacity: 0.5,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    base.position.set(laneX(lane), 0.085, -12); fill.position.set(laneX(lane), 0.09, -27);
    base.renderOrder = 4; fill.renderOrder = 5;
    base.visible = fill.visible = false; base.frustumCulled = fill.frustumCulled = false;
    bases.push(base); fills.push(fill); root.add(base, fill);
  }
  const hide = (lane) => { bases[lane].visible = fills[lane].visible = false; flashes[lane] = 0; };
  return {
    root, textures: [map],
    show(lane, p, time) {
      const base = bases[lane], fill = fills[lane];
      flashes[lane] = 0; base.visible = fill.visible = true;
      base.material.color.set(0xffffff); base.material.opacity = 0.45 + 0.2 * Math.sin(time * (8 + 18 * p));
      fill.scale.z = Math.max(0.001, p); fill.material.opacity = 0.5 + 0.35 * p;
    },
    flash(lane) { fills[lane].visible = false; bases[lane].visible = true; bases[lane].material.opacity = 0.9; flashes[lane] = 0.06; },
    flicker() { for (let lane = 0; lane < 3; lane++) { bases[lane].visible = true; bases[lane].material.opacity = 0.3; fills[lane].visible = false; } },
    hide,
    update(dt) {
      map.offset.y += dt * 1.5;
      for (let lane = 0; lane < 3; lane++) if (flashes[lane] > 0) {
        flashes[lane] -= dt; if (flashes[lane] <= 0) hide(lane);
      }
    },
  };
}

function controls(out, kind, lane, side, time, x, y, z) {
  const xL = laneX(lane);
  out[0].set(x, y, z);
  if (kind === 'rear') {
    out[1].set(x + (xL - x) * 0.3, y + 2.2, z - 1);
    out[2].set(x + (xL - x) * 0.7, 5.2, 1);
    out[3].set(xL, 5 + 0.3 * Math.sin(7 * time), -2.5);
    out[4].set(xL + 0.25 * Math.sin(9 * time), 3.9 + 0.25 * Math.sin(11 * time), -4.2);
  } else if (kind === 'slam') {
    out[1].set(x + (xL - x) * 0.5, y + 1.4, z - 1.2);
    out[2].set(xL, 1.6, 1.2); out[3].set(xL, 0.22, -1.5); out[4].set(xL, 0.2, -9);
  } else {
    out[1].set(x + side * 0.8, y + 1.6, z - 0.4);
    out[2].set(x + side * 1.5, y + 2.4 + 0.3 * Math.sin(3 * time), z - 1.2);
    out[3].set(x + side * 1.9, y + 2, z - 2);
    out[4].set(x + side * 1.7 + 0.3 * Math.sin(5 * time), y + 1.3, z - 2.6);
  }
}

export function createTendrils(count = 4) {
  const mat = toonMaterial(0x14141b, { shade: 'soft',
    gloss: { color: 0xffffff, threshold: 0.972, strength: 0.95, soft: 0.01 },
    sheen: { color: 0xffffff, threshold: 0.75, strength: 0.06, soft: 0.2 },
    rim: { color: 0xc4d0ff, threshold: 0.8, strength: 0.32, soft: 0.04 } });
  return Array.from({ length: count }, (_, index) => {
    const tube = new TubeShape(16, 8), mesh = new THREE.Mesh(tube.geometry, mat);
    mesh.visible = false; mesh.frustumCulled = false; addOutline(mesh, 0.03, 0x050509);
    const ctrlA = Array.from({ length: 5 }, () => new THREE.Vector3());
    const ctrlB = Array.from({ length: 5 }, () => new THREE.Vector3());
    const ctrl = Array.from({ length: 5 }, () => new THREE.Vector3());
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    const pts = Array.from({ length: 16 }, () => new THREE.Vector3()), radii = new Float32Array(16);
    const side = [-1, -0.4, 0.4, 1][index];
    const tendril = {
      mesh,
      pose(from, to, lane, u, time, x, y, z, grow) {
        mesh.visible = grow > 0.01;
        if (!mesh.visible) return;
        controls(ctrlA, from, lane, side, time, x, y, z); controls(ctrlB, to, lane, side, time, x, y, z);
        const blend = to === 'slam' ? clamp(u) ** 2 : smooth(clamp(u));
        for (let i = 0; i < 5; i++) ctrl[i].lerpVectors(ctrlA[i], ctrlB[i], blend);
        const thick = (from === 'slam' ? 1.2 : 1) + ((to === 'slam' ? 1.2 : 1) - (from === 'slam' ? 1.2 : 1)) * blend;
        for (let i = 0; i < 16; i++) {
          curve.getPoint(i / 15, pts[i]);
          radii[i] = (0.26 + (0.09 - 0.26) * Math.pow(i / 15, 0.8)) * thick * grow;
        }
        tube.set(pts, radii, 0.9);
      },
    };
    tendril.pose('idle', 'idle', 1, 1, 0, 0, 1.5, 5, 1); mesh.visible = false;
    return tendril;
  });
}

const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), rotation = new THREE.Quaternion();
const euler = new THREE.Euler(), scaleVector = new THREE.Vector3();

function pumpkinFace(g, fill, stroke) {
  g.fillStyle = fill; g.strokeStyle = stroke; g.lineWidth = 3;
  for (const points of [
    [[38, 60], [56, 60], [47, 42]], [[72, 60], [90, 60], [81, 42]],
    [[34, 78], [44, 72], [54, 80], [64, 72], [74, 80], [84, 72], [94, 78], [84, 94], [74, 88], [64, 96], [54, 88], [44, 94]],
  ]) {
    g.beginPath(); g.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
    g.closePath(); g.fill(); if (stroke) g.stroke();
  }
}

function instanceMesh(geometry, material, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}

function instanceCount(mesh, n) {
  mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true;
  for (const child of mesh.children) if (child.userData.isOutline) child.count = n;
}

export function createBombs(capacity = 8) {
  const body = new THREE.SphereGeometry(0.28, 16, 10).scale(1, 0.85, 1);
  const stem = new THREE.ConeGeometry(0.05, 0.14, 8).rotateZ(0.3).translate(0.02, 0.29, 0);
  const uv = stem.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.98, 0.02);
  const geometry = mergeGeos([body, stem]);
  const map = canvasTexture(256, 128, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#e2600f' : '#ff7a1a'; g.fillRect(i * 16, 0, 16, 128);
      g.fillStyle = '#b24a08'; g.fillRect(i * 16, 0, 2, 128);
    }
    pumpkinFace(g, '#ffe94a', '#15171c');
    g.fillStyle = '#3da12e'; g.fillRect(244, 120, 12, 8);
  });
  const material = toonMaterial(0xffffff, { map, shade: 'soft', emissive: 0x331400 });
  const mesh = instanceMesh(geometry, material, capacity);
  addOutline(mesh, 0.03, 0x15171c); instanceCount(mesh, 0);
  return {
    mesh, geometry, material,
    set(i, x, y, z, spin, scale) {
      position.set(x, y, z); rotation.setFromEuler(euler.set(spin, 0, spin * 0.7)); scaleVector.setScalar(scale);
      mesh.setMatrixAt(i, matrix.compose(position, rotation, scaleVector));
    },
    count(n) { instanceCount(mesh, n); },
  };
}

export function createBombMarkers(capacity = 8) {
  const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const map = canvasTexture(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.fillStyle = 'rgba(255,122,26,0.35)'; g.fill();
    g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.lineWidth = 22; g.strokeStyle = '#ff7a1a'; g.stroke();
    g.setLineDash([28, 22]); g.strokeStyle = '#15171c'; g.stroke();
    g.save(); g.translate(128, 128); g.scale(1.6, 1.6); g.translate(-64, -68);
    pumpkinFace(g, 'rgba(21,23,28,0.8)', null); g.restore();
  });
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = instanceMesh(geometry, material, capacity); mesh.renderOrder = 4; instanceCount(mesh, 0);
  return {
    mesh,
    set(i, x, z, time) {
      position.set(x, 0.085, z); rotation.setFromEuler(euler.set(0, time * 2, 0));
      scaleVector.setScalar(1 + 0.06 * Math.sin(time * 8)); mesh.setMatrixAt(i, matrix.compose(position, rotation, scaleVector));
    },
    count(n) { instanceCount(mesh, n); },
  };
}

export function createBombColumns(capacity = 8) {
  const geometry = new THREE.CylinderGeometry(0.18, 0.18, 7, 10, 1, true).translate(0, 3.5, 0);
  const material = new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.35,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = instanceMesh(geometry, material, capacity); instanceCount(mesh, 0);
  return {
    mesh,
    set(i, x, z, time) {
      const s = 1 + 0.25 * Math.sin(time * 10);
      mesh.setMatrixAt(i, matrix.makeScale(s, 1, s).setPosition(x, 0, z));
    },
    count(n) { instanceCount(mesh, n); },
  };
}
