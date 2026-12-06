import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CONFIG } from '../src/config.js';
import { createObstacleArt } from '../src/obstacle-art.js';
import { CAR_CAPACITY, CAR_SECTIONS, carModelFor, carShape } from '../src/car-profile.js';

const O = CONFIG.obstacles;
const art = createObstacleArt(new THREE.Scene());
const oldTriangles = { wagon: 468, ramp: 112, low: 168, high: 240 };
let extraAtCapacity = 0;
for (const [name, old] of Object.entries(oldTriangles)) {
  const { mesh, outline, capacity } = art.kinds[name];
  assert.equal(mesh.material, art.obstacleMaterial);
  assert.equal(mesh.instanceMatrix, outline.instanceMatrix);
  let triangles = 0;
  for (const object of [mesh, outline]) {
    const g = object.geometry;
    triangles += g.attributes.position.count / 3;
    for (let i = 0; i < g.attributes.normal.count; i += 3) {
      assert.ok(new THREE.Vector3().fromBufferAttribute(g.attributes.normal, i).lengthSq() > .99,
        name + ' contains a degenerate face');
    }
  }
  extraAtCapacity += Math.max(0, triangles - old) * capacity;
}

// Use the actual instance transforms and front-face culling just as the renderer does.
art.begin();
art.add('ramp', 0, 0, 0);
art.add('wagon', 0, 0, -O.rampLength, 0, true);
art.add('wagon', CONFIG.laneWidth, 0, -O.rampLength);
art.add('low', 0, 0, 0);
art.add('high', 0, 0, 0);
art.end(0);
const stock = art.kinds.wagon.mesh;
const m = new THREE.Matrix4();
stock.getMatrixAt(0, m);
const dock = new THREE.Vector3(0, O.wagon.height, -O.wagon.length).applyMatrix4(m);
assert.ok(dock.distanceTo(new THREE.Vector3(0, O.wagon.height, -O.rampLength)) < 1e-5);
stock.getMatrixAt(1, m);
assert.ok(new THREE.Vector3(0,0,1).transformDirection(m).z > .99, 'express faces the runner');

const ray = new THREE.Raycaster();
for (const x of [-.74, 0, .74]) {
  for (let f = .1; f <= O.rampLength + 1; f += .10) {
    ray.set(new THREE.Vector3(x, 5, -f), new THREE.Vector3(0,-1,0));
    const mesh = f < O.rampLength ? art.kinds.ramp.mesh : stock;
    const [hit] = ray.intersectObject(mesh, false);
    const expected = O.wagon.height * Math.min(1, f / O.rampLength);
    assert.ok(hit && Math.abs(hit.point.y - expected) < .025, 'walkable ramp-to-roof surface at ' + f);
  }
}
function seesBarrier(kind, x, y) {
  ray.set(new THREE.Vector3(x,y,2), new THREE.Vector3(0,0,-1));
  return ray.intersectObject(art.kinds[kind].mesh, false).length > 0;
}
for (const kind of ['low', 'high']) {
  const g = art.kinds[kind].mesh.geometry;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const width = O[kind].width;
  const top = kind === 'low' ? O.low.height : O.high.top;
  assert.ok(min.x >= -width / 2 - 1e-5 && max.x <= width / 2 + 1e-5, kind + ' stays in its lane');
  assert.ok(Math.abs(min.y) < 1e-5 && Math.abs(max.y - top) < 1e-5, kind + ' stands on the track at collision height');
}
for (const x of [-.70, -.35, 0, .35, .70]) {
  assert.ok(!seesBarrier('high', x, O.high.bottom - .025), 'open sliding aperture');
  assert.ok(seesBarrier('high', x, O.high.bottom + .025), 'lower contact bar spans the opening');
  assert.ok(seesBarrier('high', x, 1.5), 'clearance board is solid across the lane');
  assert.ok(seesBarrier('low', x, O.low.height - .04), 'horizontal reflector beam marks jump height');
  assert.ok(!seesBarrier('low', x, O.low.height + .025), 'visible jump clearance');
}
assert.ok(!seesBarrier('low', 0, .25), 'daylight between the two barrier supports');

// Sample the top faces with back-face culling enabled, exactly as the runner sees them.
const models = Object.keys(CAR_SECTIONS);
const counts = [];
for (const [style, model] of models.entries()) {
  art.begin();
  art.add('car', 0, 0, 0, style);
  art.end(0);
  const kind = art.kinds[model];
  assert.equal(kind.mesh.material, art.obstacleMaterial);
  assert.equal(kind.outline, null);
  assert.equal(kind.mesh.count, 1);
  const geometry = kind.mesh.geometry;
  geometry.computeBoundingBox();
  const {min, max} = geometry.boundingBox;
  assert.ok(Math.abs(max.x - O.car.width / 2) < .001 && Math.abs(min.x + O.car.width / 2) < .001);
  assert.ok(Math.abs(min.y) < .001 && max.y <= O.car.height + .001);
  assert.ok(min.z >= -O.car.length - .015 && max.z <= .015, 'bumper detailing fits the obstacle');
  const normals = geometry.attributes.normal;
  for (let i = 0; i < normals.count; i += 3) {
    assert.ok(new THREE.Vector3().fromBufferAttribute(normals, i).lengthSq() > .99, model + ' degenerate triangle');
  }
  counts.push(geometry.attributes.position.count / 3);
  const {parts} = carShape(model);
  const probes = [[0, .32], [.38, 1.1]];
  for (let f = .012; f < O.car.length; f += .017) probes.push([0, f]);
  if (model === 'pickupTruck') probes.push([-.70, .50], [.70, .50]);
  for (const [x, f] of probes) {
    ray.set(new THREE.Vector3(x, 3, -f), new THREE.Vector3(0, -1, 0));
    const [hit] = ray.intersectObject(kind.mesh);
    const top = Math.max(...parts.filter(p => p.f0 <= f && f <= p.f1 && p.x0 <= x && x <= p.x1).map(p => p.y1));
    assert.ok(hit && Math.abs(hit.point.y - top) < .044, model + ' roof/collision disagree at ' + [x, f]);
  }
}
assert.equal(carModelFor(undefined), 'taxi');
assert.deepEqual([0,1,2,3,4,5].map(carModelFor), [...models, ...models]);
for (const styles of [[0,1,2], [2]]) {
  art.begin();
  for (let i = 0; i < CAR_CAPACITY + 4; i++) art.add('car', i, 0, -i, styles[i % styles.length]);
  art.end(0);
  for (const [style, name] of models.entries()) {
    const mesh = art.kinds[name].mesh;
    const indices = Array.from({length: CAR_CAPACITY}, (_, i) => i).filter(i => styles[i % styles.length] === style);
    assert.equal(mesh.count, indices.length);
    assert.equal(mesh.visible, indices.length > 0);
    for (const [index, position] of indices.entries()) {
      mesh.getMatrixAt(index, m);
      assert.equal(m.elements[12], position);
      assert.equal(Math.abs(m.elements[14]), position);
    }
  }
}
// Original car: two boxes and two ink hulls, plus fifteen detail boxes, at 12 triangles each.
const oldCarTriangles = (2 + 2 + 15) * 12;
extraAtCapacity += Math.max(0, Math.max(...counts) - oldCarTriangles) * CAR_CAPACITY;
console.log('Car profiles, upward surfaces, open bed, six seeded IDs and shared 24-car capacity passed:', counts);
const preHudsonWorst = 204922; // Full stage-15 bound including death art, tools/test-skills.mjs.
const bound = preHudsonWorst + extraAtCapacity;
assert.ok(bound <= CONFIG.city.budget.triangles, 'worst-case full instance pools exceed the city budget');
console.log('Hudson geometry, normals, underpass, roof join, both train orientations and pools passed.');
console.log(`Worst-case triangle bound: ${bound} / ${CONFIG.city.budget.triangles}`);
