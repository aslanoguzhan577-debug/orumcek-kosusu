// repulsor.js — Iron Man Repulsor Boost (jet start, a market item; stock: shop.js):
// In the first 7 seconds of any run, press the bottom-left button.
// Iron Man swoops in from behind, grabs the player from behind/above,
// rotates both characters into a horizontal rocket flight pose, and fires
// full ARC-REACTOR CYAN/BLUE LINEAR REPULSOR THRUSTERS to rocket forward
// until reaching 2000 score!
// Then descends, lands the player safely on the track, and blasts off into space.

import * as THREE from 'three';
import { game } from '../game.js';
import { CONFIG } from '../config.js';
import { createIronMan } from '../models/ironman.js';
import { getJetStartCount, useJetStart } from '../shop.js';
import { puffBurst, sparkBurst, spark, burst, sticker, impactFrame, hitStop, kick, edgeLines, createGlowTexture } from '../vfxCore.js';

// Look: four toon repulsor flames (white-hot core with shock diamonds, cyan, blue rim), a pooled
// billboard set of nozzle glows + heat-haze sprites (1 draw call), twin palm blasts on the grab
// and the sonic boom, and two clean cyan speed trails off the boots in flight (1 draw call).

const FLY_HEIGHT = 4.8;             // altitude during horizontal flight
const ARRIVE_TIME = 0.40;           // swoop in from behind camera
const LIFTOFF_TIME = 0.45;          // grab player, rise and pitch horizontal
const MAX_FLY_DURATION = 3.2;       // max flight time to cover the distance
const DESCEND_TIME = 0.50;          // descent and level out back to track
const DEPART_TIME = 0.60;           // Iron Man rockets up into the clouds
const WINDOW_SECONDS = 7;           // skill window from run start

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _c = new THREE.Color();
const _w = new THREE.Vector3();
const _w2 = new THREE.Vector3();
const _ws = new THREE.Vector3();
const _Z = new THREE.Vector3(0, 0, 1);

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// Toon repulsor flame: one cone per boot / palm, banded by the view angle (white-hot core,
// cyan, blue rim) with a flicker; one shared material, no lights.
const FLAME_VERT = /* glsl */`
varying vec3 vN;
varying vec3 vV;
varying float vT;
void main() {
  vT = -position.y;                       // 0 at the nozzle, 1 at the tip
  vec4 mv = viewMatrix * curveWorld(modelMatrix * vec4(position, 1.0));
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FLAME_FRAG = /* glsl */`
uniform float uTime;
varying vec3 vN;
varying vec3 vV;
varying float vT;
void main() {
  float f = abs(dot(normalize(vN), normalize(vV))) * (1.0 - vT * 0.6);
  // shock diamonds: standing bright knots down the core, shimmering
  float dia = step(0.72, abs(sin(vT * 15.0 + 0.6 + sin(uTime * 41.0) * 0.25))) * step(vT, 0.8);
  f += dia * 0.3 * step(0.18, f);
  vec3 col = f > 0.5 ? vec3(1.0) : f > 0.22 ? vec3(0.5, 0.91, 1.0) : vec3(0.18, 0.48, 1.0);
  gl_FragColor = vec4(col, 1.0);
}`;

// boot speed trails: two crossed quads per boot along the flame axis (local -y), stripes
// streaming back, fading toward the end
const TRAIL_VERT = /* glsl */`
varying vec2 vU;
void main() {
  vU = uv;
  gl_Position = projectionMatrix * viewMatrix * curveWorld(modelMatrix * vec4(position, 1.0));
}`;
const TRAIL_FRAG = /* glsl */`
uniform float uTime;
uniform float uA;
varying vec2 vU;
void main() {
  float x = abs(vU.x - 0.5) * 2.0;
  float core = 1.0 - smoothstep(0.15, 1.0, x);
  float stripe = 0.65 + 0.35 * step(0.5, fract(vU.y * 9.0 - uTime * 14.0));
  float a = core * (1.0 - vU.y) * (1.0 - vU.y) * stripe * uA;
  gl_FragColor = vec4(mix(vec3(0.35, 0.85, 1.0), vec3(1.0), core * core) * a, 1.0);
}`;
const flameGeo = new THREE.ConeGeometry(1, 1, 12, 1, true).rotateX(Math.PI).translate(0, -0.5, 0); // base at 0, tip at -1
let flameMat = null;

function createThrusterAssembly() {
  flameMat = flameMat || new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, side: THREE.DoubleSide, fog: false });
  const group = new THREE.Group();
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.frustumCulled = false;
  group.add(flame);
  group.visible = false;
  return {
    group,
    setPower(power, time) {
      group.visible = power > 0.01;
      if (!group.visible) return;
      const flick = 1 + Math.sin(time * 60) * 0.08 + Math.sin(time * 37) * 0.06;
      flame.scale.set(0.13 * power, 1.25 * power * flick, 0.13 * power);
      flameMat.uniforms.uTime.value = time;
    },
  };
}

export class RepulsorBoost {
  constructor({ player, scene }) {
    this.player = player;
    this.scene = scene;
    this.active = false;
    this.used = false;
    this.phase = 'idle'; // 'arrive' | 'liftoff' | 'fly' | 'descend' | 'depart' | 'idle'
    this.elapsed = 0;
    this.flightTime = 0;
    this.targetDistance = 2000;

    // Helper Iron Man model
    this.ironModel = createIronMan();
    this.ironRoot = this.ironModel.root;
    this.ironRoot.visible = false;
    this.ironModel.setState('jump');
    scene.add(this.ironRoot);

    // Build linear cyan thrusters (2 boots, 2 hands)
    this.thrusters = [];
    const thrusterDefs = [
      { x: -0.12, y: 0.04, z: 0 },       // left boot
      { x: 0.12, y: 0.04, z: 0 },        // right boot
      { x: -0.27, y: 0.32, z: -0.06 },   // left hand
      { x: 0.27, y: 0.32, z: -0.06 },    // right hand
    ];

    for (const def of thrusterDefs) {
      const th = createThrusterAssembly();
      th.group.position.set(def.x, def.y, def.z);
      this.ironRoot.add(th.group);
      this.thrusters.push(th);
    }

    // nozzle glows (4) + heat haze (4): one instanced additive billboard set
    this.glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: createGlowTexture('#ffffff', '#ffffff', 64), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    }), 8);
    this.glows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.glows.frustumCulled = false;
    this.glows.renderOrder = 13;
    this.glows.visible = false;
    for (let i = 0; i < 8; i++) { this.glows.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.glows.setColorAt(i, _c.set(0)); }
    scene.add(this.glows);

    // boot speed trails (flight only)
    const P = [], UV = [], I = [];
    for (const bx of [-0.12, 0.12]) {
      for (let q = 0; q < 2; q++) {
        const b = P.length / 3, w = 0.09;
        const ax = q ? [w, 0, 0] : [0, 0, w];
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const sx = (u * 2 - 1);
          P.push(bx + ax[0] * sx * (1 - v * 0.6), 0.02 - v * 4.2, ax[2] * sx * (1 - v * 0.6));
          UV.push(u, v);
        }
        I.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    tg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    tg.setIndex(I);
    this.trailMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uA: { value: 0 } }, vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    this.trail = new THREE.Mesh(tg, this.trailMat);
    this.trail.frustumCulled = false;
    this.trail.renderOrder = 12;
    this.trail.visible = false;
    this.trail.position.y = -0.2; // starts past the boot flames
    this.ironRoot.add(this.trail);
    this.trailA = 0;
  }

  // nozzle glows + heat haze billboards at the four thrusters (world positions, no allocation)
  _updateGlows(power, time) {
    const cam = game.cameraRig && game.cameraRig.camera;
    this.glows.visible = power > 0.01 && !!cam && this.ironRoot.visible;
    if (!this.glows.visible) return;
    this.ironRoot.updateMatrixWorld();
    for (let i = 0; i < 4; i++) {
      const g = this.thrusters[i].group;
      _w.set(0, 0, 0).applyMatrix4(g.matrixWorld);
      const boot = i < 2;
      const fl = 1 + 0.15 * Math.sin(time * 53 + i * 1.7);
      const s = (boot ? 0.42 : 0.32) * power * fl;
      this.glows.setMatrixAt(i, _m.compose(_w, cam.quaternion, _ws.set(s, s, s)));
      this.glows.setColorAt(i, _c.setRGB(0.55 * power, 0.9 * power, power));
      // heat haze: a faint wobbling smear a flame-length behind the nozzle
      _w2.set(0, -1.1 * power, 0).applyMatrix4(g.matrixWorld);
      const h = (boot ? 0.6 : 0.4) * power * (1 + 0.2 * Math.sin(time * 23 + i * 2.3));
      _q.setFromAxisAngle(_Z, Math.sin(time * 9 + i) * 0.6).premultiply(cam.quaternion);
      this.glows.setMatrixAt(4 + i, _m.compose(_w2, _q, _ws.set(h * (1 + 0.15 * Math.sin(time * 31 + i)), h * 0.75, h)));
      this.glows.setColorAt(4 + i, _c.setRGB(0.05, 0.07, 0.09).multiplyScalar(Math.min(1, power)));
    }
    this.glows.instanceMatrix.needsUpdate = true;
    this.glows.instanceColor.needsUpdate = true;
  }

  // twin palm blasts: flash + sparks out of both hand thrusters
  _palmBlast(size) {
    this.ironRoot.updateMatrixWorld();
    for (let i = 2; i < 4; i++) {
      _w.set(0, -0.1, 0).applyMatrix4(this.thrusters[i].group.matrixWorld);
      burst('glow', _w, { color: 0x9ff3ff, size: 0.3 * size, grow: 1.6 * size, life: 0.22, additive: true });
      sparkBurst(_w, { n: 6, speed: 6, up: -0.6, colors: [0xffffff, 0x7fe9ff], scroll: false, life: 0.25 });
    }
  }

  get available() {
    return !this.active
      && !this.used
      && getJetStartCount() > 0
      && game.state.mode === 'running'
      && !game.state.intro
      && game.state.time <= WINDOW_SECONDS;
  }

  get windowLeft() {
    if (this.used || this.active) return 0;
    if (game.state.mode !== 'running') return WINDOW_SECONDS;
    return Math.max(0, WINDOW_SECONDS - game.state.time);
  }

  activate() {
    if (!this.available) return;
    if (!useJetStart()) return;
    this._launch();
  }

  // the flight itself (activate() has paid for it)
  _launch() {
    this.active = true;
    this.used = true;
    this.elapsed = 0;
    this.flightTime = 0;
    this.phase = 'arrive';

    // Target: advance until score/distance reaches 2000!
    this.targetDistance = game.state.distance < 2000 ? 2000 : (game.state.distance + 2000);

    // Show Iron Man, high above and behind the player (out of the camera's near zone)
    this.ironRoot.visible = true;
    this.ironModel.setState('jump');
    this.ironRoot.position.set(this.player.x + 2.5, this.player.y + 8.0, this.player.root.position.z + 3.0);
    this._trailT = 0;
    this.ironRoot.rotation.set(-0.6, 0, 0);

    // Thrusters start firing with arc-reactor cyan energy
    this._setThrusterPower(0.65, 0);
  }

  _setThrusterPower(p, time) {
    for (const th of this.thrusters) th.setPower(p, time);
    this._updateGlows(p, time);
  }

  // repulsor exhaust: short white / cyan streaks off the boots (player frame)
  _exhaust(n, back) {
    const r = this.ironRoot;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      spark(r.position.x + s * 0.12, r.position.y + 0.05, r.position.z + 0.3,
        s * (0.5 + Math.random()), -0.5 - Math.random(), back * (0.7 + Math.random() * 0.6),
        0.14 + Math.random() * 0.1, 0.07, i % 3 ? 0x7fe9ff : 0xffffff, false);
    }
  }

  beforePlayer(dt) {
    if (!this.active) return;
    this.elapsed += dt;

    // While boost is active, keep player invincible
    if (this.phase !== 'depart' && this.phase !== 'idle') {
      if (game.obstacles) game.obstacles.grace(0.5);
    }

    const px = this.player.x;
    const pz = this.player.root.position.z;

    switch (this.phase) {
      case 'arrive': {
        // Iron Man swoops in from behind camera to right behind player's back
        const k = Math.min(1, this.elapsed / ARRIVE_TIME);
        const sk = smoothstep(k);

        const targetY = this.player.y + 0.22;
        const targetZ = pz + 0.38;

        this.ironRoot.position.set(
          THREE.MathUtils.lerp(px + 2.5, px, sk),
          THREE.MathUtils.lerp(this.player.y + 8.0, targetY, sk),
          THREE.MathUtils.lerp(pz + 3.0, targetZ, sk)
        );
        this._exhaust(1, 6);
        this.ironRoot.rotation.x = THREE.MathUtils.lerp(-0.6, 0, sk);

        this._setThrusterPower(0.65 + sk * 0.35, this.elapsed);

        if (k >= 1) {
          this.phase = 'liftoff';
          this.elapsed = 0;

          // Lock player controls, superhero flight pose
          this.player.controlsLocked = true;
          this.player.setOverride('soar', Infinity);

          // Tilt camera up to capture the ascent
          if (game.cameraRig) game.cameraRig.setTilt(true);
          // the grab: a blast of smoke off the track, FWOOSH!
          const p = this.player;
          puffBurst({ x: p.x, y: p.floorY + 0.05, z: 0 }, { n: 10, ring: true, radius: 0.6, speed: 4.5, size: 0.75, rise: 0.8, colors: [0xeeeef2, 0xd6d8e0], scroll: false });
          sticker('fwoosh', new THREE.Vector3(p.x > 0.5 ? -1.2 : 1.2, 2.4, -1.4), { follow: p.root, life: 0.8 });
          this._palmBlast(1);
          kick(0.3);
        }
        break;
      }

      case 'liftoff': {
        // Both characters lift off and pitch forward into horizontal rocket pose!
        const k = Math.min(1, this.elapsed / LIFTOFF_TIME);
        const sk = smoothstep(k);

        const h = THREE.MathUtils.lerp(this.player.floorY, FLY_HEIGHT, sk);
        this.player.y = h;
        this.player.vy = 0;
        this.player.grounded = false;

        // Pitch both forward horizontally: 0 -> -1.42 radians (~82 degrees prone)
        const pitch = THREE.MathUtils.lerp(0, -1.42, sk);
        this.player.root.rotation.x = pitch;
        this.ironRoot.rotation.x = pitch;

        // Iron Man holding player from behind/above
        this.ironRoot.position.set(px, h + 0.22, pz + 0.38);

        this._setThrusterPower(0.85 + sk * 0.15, this.elapsed);

        this._exhaust(2, 8);
        if (k >= 1) {
          this.phase = 'fly';
          this.elapsed = 0;
          this.flightTime = 0;
          // sonic boom: vapour rings, freeze frame, comic panel, speed lines
          const at = new THREE.Vector3(px, h + 0.3, pz + 0.6);
          burst('ring', at, { size: 0.8, grow: 6, life: 0.45 });
          burst('ring', at, { size: 0.4, grow: 3.5, life: 0.35 });
          hitStop(0.05);
          impactFrame({ at, bg: 0xe8f7ff, dot: 0xbfe6ff, line: 0xc8202f });
          sparkBurst(at, { n: 14, speed: 7, colors: [0xffffff, 0x7fe9ff, 0xffd23a], scroll: false });
          edgeLines(0.85);
          this._palmBlast(1.6);
          kick(-0.5);
        }
        break;
      }

      case 'fly': {
        this.flightTime += dt;

        // Aerodynamic hover wave
        const bob = Math.sin(this.flightTime * 9) * 0.08;
        const h = FLY_HEIGHT + bob;
        this.player.y = h;
        this.player.vy = 0;
        this.player.grounded = false;

        // Locked in horizontal flight
        this.player.root.rotation.x = -1.42;
        this.ironRoot.rotation.x = -1.42;
        this.ironRoot.position.set(px, h + 0.22, pz + 0.38);

        // Calculate supersonic speed to hit exactly 2000 score in ~2.8s
        const distRemaining = Math.max(0, this.targetDistance - game.state.distance);
        const timeRemaining = Math.max(0.15, MAX_FLY_DURATION - this.flightTime);
        const neededSpeed = distRemaining / timeRemaining;
        const speed = THREE.MathUtils.clamp(neededSpeed, 250, 800);

        game.speedOverride = speed;

        // Arc-reactor linear thrusters at full power with subtle reactor pulse
        this._setThrusterPower(1.0, this.elapsed);
        this._trail(dt, 1);
        this._exhaust(2, 14);

        // Continuous subtle rocket rumble
        if (game.cameraRig && Math.random() < 0.4) {
          game.cameraRig.shake(0.04, 0.1);
        }

        // Distance reached target score; game.update pays these metres into the multiplied accumulator.
        if (game.state.distance >= this.targetDistance || this.flightTime >= MAX_FLY_DURATION) {
          game.state.distance = Math.max(game.state.distance, this.targetDistance);

          this.phase = 'descend';
          this.elapsed = 0;

          // Decelerate
          game.speedOverride = CONFIG.cruiseSpeed;
          edgeLines(0);
        }
        break;
      }

      case 'descend': {
        // Lower back to the track and pitch back to vertical
        const k = Math.min(1, this.elapsed / DESCEND_TIME);
        const sk = smoothstep(k);

        const h = THREE.MathUtils.lerp(FLY_HEIGHT, this.player.floorY, sk);
        this.player.y = Math.max(this.player.floorY, h);
        this.player.vy = 0;
        this.player.grounded = false;

        // Pitch back: -1.42 -> 0
        const pitch = THREE.MathUtils.lerp(-1.42, 0, sk);
        this.player.root.rotation.x = pitch;
        this.ironRoot.rotation.x = pitch;

        this.ironRoot.position.set(px, this.player.y + 0.22, pz + 0.38);

        this._setThrusterPower(1.0 - sk * 0.4, this.elapsed);
        this._trail(dt, 0);

        if (k >= 1) {
          this.phase = 'depart';
          this.elapsed = 0;

          // Release player safely
          this.player.y = this.player.floorY;
          this.player.grounded = true;
          this.player.controlsLocked = false;
          this.player.clearOverride();
          this.player.root.rotation.x = 0;

          // Restore normal game speed and give post-flight grace
          game.speedOverride = null;
          if (game.obstacles) game.obstacles.grace(1.5);
          if (game.cameraRig) {
            game.cameraRig.setTilt(false);
            game.cameraRig.shake(0.12, 0.25);
          }
          puffBurst({ x: px, y: this.player.floorY + 0.05, z: 0 }, { n: 8, ring: true, radius: 0.5, speed: 3.5, size: 0.6, rise: 0.5, colors: [0xeeeef2, 0xd6d8e0], scroll: false });
          kick(0.25);
        }
        break;
      }

      case 'depart': {
        // Iron Man rockets up into the sky and departs
        const k = Math.min(1, this.elapsed / DEPART_TIME);
        const sk = smoothstep(k);

        this.ironRoot.position.y += 35 * dt;
        this.ironRoot.position.z -= 18 * dt;
        this.ironRoot.rotation.x = -0.7;

        this._setThrusterPower(1.2, this.elapsed);
        this._trailT -= dt;
        if (this._trailT <= 0) { // smoke trail up into the sky
          this._trailT = 0.035;
          puffBurst({ x: this.ironRoot.position.x, y: this.ironRoot.position.y - 0.2, z: this.ironRoot.position.z }, { n: 1, size: 0.55, speed: 0.4, rise: 0.2, life: 0.55, colors: [0xffffff, 0xe6e8ee] });
        }

        if (k >= 1) {
          burst('star', this.ironRoot.position, { size: 0.3, grow: 1.4, life: 0.35, spin: 4, scroll: true });
          this.ironRoot.visible = false;
          this._setThrusterPower(0, 0);
          this.phase = 'idle';
          this.active = false;
        }
        break;
      }
    }

    this.ironModel.update(dt);
  }

  // boot speed trails fade in over the flight, out on the descent
  _trail(dt, target) {
    this.trailA += (target - this.trailA) * Math.min(1, dt * (target ? 6 : 9));
    this.trail.visible = this.trailA > 0.02;
    this.trailMat.uniforms.uA.value = this.trailA;
    this.trailMat.uniforms.uTime.value += dt;
  }

  update(dt) {
    // nothing needed after player update
  }

  reset() {
    if (this.active) {
      this.player.controlsLocked = false;
      this.player.clearOverride();
      this.player.root.rotation.x = 0;
      game.speedOverride = null;
      if (game.cameraRig) game.cameraRig.setTilt(false);
      if (game.obstacles) game.obstacles.grace(0);
      edgeLines(0);
    }
    this.active = false;
    this.used = false;
    this.elapsed = 0;
    this.flightTime = 0;
    this.phase = 'idle';
    this.ironRoot.visible = false;
    this.ironRoot.rotation.set(0, 0, 0);
    this._setThrusterPower(0, 0);
    this.trailA = 0;
    this.trail.visible = false;
  }
}
