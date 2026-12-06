// Run: node tools/test-camera.mjs — real THREE projections and camera ownership.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CameraRig } from '../src/camera.js';
import { CONFIG } from '../src/config.js';
import { curve } from '../src/curve.js';

const camera = new THREE.PerspectiveCamera(60, 1, .1, 240);
const rig = new CameraRig(camera);
const player = { x: 0, y: 0, floorY: 0 };
const point = new THREE.Vector3();
const project = (x,y,z) => point.set(x + curve.offsetAt(z),y,z).project(camera);
const results=[];
curve.reset();
for (const [width,height] of [[360,800],[390,844],[430,932],[844,390],[1280,720]]) {
  rig.resize(width,height);
  const poses=[];
  for (const floor of [0,CONFIG.obstacles.wagon.height]) for (const lane of [-1,0,1]) {
    player.x=lane*CONFIG.laneWidth;player.y=player.floorY=floor;
    rig.snap(player);rig.update(1/60,player);camera.updateMatrixWorld();
    assert.equal(camera.position.x,0,'no lane follow');assert.equal(rig._look.x,0,'no lane target follow');
    poses.push(camera.position.toArray());
    for(const x of [-.7,.7]) for(const y of [0,CONFIG.playerHeight]) for(const z of [-.55,.55]) {
      const p=project(player.x+x,floor+y,z);
      assert(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1,'whole outer-lane hero fits');
    }
    const centre=project(player.x,floor+CONFIG.playerHeight/2,0);
    assert((1-centre.y)/2>2/3&&(1-centre.y)/2<.9,'grounded hero stays in lower third');
    for(const x of [-CONFIG.laneWidth*1.5,CONFIG.laneWidth*1.5]) {
      const p=project(x,floor,-CONFIG.camera.fitAhead);assert(Math.abs(p.x)<1,'three full lanes fit ahead');
    }
  }
  assert.deepEqual(poses[0],poses[1]);assert.deepEqual(poses[1],poses[2]);
  player.x=0;player.y=player.floorY=0;rig.snap(player);camera.updateMatrixWorld();
  results.push({viewport:width+'x'+height,height:camera.position.y,pitch:THREE.MathUtils.radToDeg(Math.atan2(camera.position.y-rig._look.y,camera.position.z-rig._look.z)),heroCentre:(1-project(0,.8,0).y)/2});
}
rig.resize(390,844);rig.snap(player);const baseline=camera.position.clone();
rig.shake(100,.3);
for(let i=0;i<30;i++){rig.update(1/120,player);assert.equal(camera.position.x,0);assert(Math.abs(camera.position.y-baseline.y)<=CONFIG.camera.maxShake);}
rig.update(1,player);
const offsets=curve.uniforms.curveX.value;
for(let i=0;i<offsets.length;i++)offsets[i]=(i*CONFIG.curve.sampleStep)**2/(2*CONFIG.curve.radiusMin);
curve.bank=.7;rig.setDolly(1.6,0,.5,.35);rig.update(.35,player);
assert.equal(camera.position.x,0,'dolly stays centred on bends');assert(rig._look.x>0,'road bend still yaws the view');
const look=rig._look.x;player.x=CONFIG.laneWidth;rig.update(1/60,player);assert.equal(rig._look.x,look,'curved aim is independent of lane');
const shot=new THREE.Vector3(4,5,-2), target=new THREE.Vector3(1,1,0);
rig.setShot(shot,target,true);rig.update(0,player);assert(camera.position.equals(shot),'intro/catch shot keeps lateral framing');
rig.owner='close';const frozen=JSON.stringify([camera.position,camera.quaternion,rig.scale,rig._look]);
rig.snap(player);rig.resize(844,390);rig.update(1,player);rig.shake(1,1);rig.kick(1);rig.clearShot();
assert.equal(JSON.stringify([camera.position,camera.quaternion,rig.scale,rig._look]),frozen,'death owner freezes run camera');
rig.owner='run';curve.reset();rig.snap(player);assert.equal(camera.position.x,0);assert.equal(rig.shotBlend,0);
console.log('camera: PASS',JSON.stringify(results));
