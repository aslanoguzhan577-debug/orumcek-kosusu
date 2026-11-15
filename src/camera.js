// camera.js — chase camera: behind (+Z) and above the player, looking a little ahead.
// Follows the player's lane x and floor height with damping. On resize it pulls back just
// enough that all lanes fit a little ahead of the player in portrait (and moves a bit
// closer on wide screens), so the hero stays as big as the lanes allow.
// rig.shake(strength, seconds) gives a small decaying shake (for G11 effects).
// rig.setTilt(on) lifts the view a little (G9 web zip).
// rig.kick(m) punches the view m metres toward the hero (negative: away), springing back;
// rig.setDolly(back, follow, raise, seconds) also lifts the owned dolly shot; an explicit
// duration uses a finite smoothstep so event entry/exit restores the exact run pose.
// rig.setShot(position, lookAt) blends to a fixed shot (G8 catch cam); rig.clearShot()
// blends back. snap() drops both instantly (run start / menu).
// Curved world (curve.js): the view yaws toward the road ahead and banks a little.
// A tall obstacle between the camera and a side-lane player raises the lateral follow.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { curve } from './curve.js';
import { game } from './game.js';

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const _d = new THREE.Vector3();

export function heroViewDistance(height, width, depth, aspect) {
  const tan = Math.tan(35 * Math.PI / 360);
  return Math.max(height / (2 * tan), Math.hypot(width, depth) / (2 * tan * aspect)) * 1.18;
}

// The main loop owns this view; bounds and scratch vectors are cached before warm-up.
export class MenuView {
  constructor(camera, player, skins) {
    this.camera = camera;
    this.player = player;
    this.skins = Object.values(skins).map(model => ({ model, box: new THREE.Box3(), position: model.root.position.clone(), quaternion: model.root.quaternion.clone(), scale: model.root.scale.clone(), visible: model.root.visible }));
    this.position = player.root.position.clone();
    this.quaternion = player.root.quaternion.clone();
    this.scale = player.root.scale.clone();
    this.box = new THREE.Box3();
    this.size = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.from = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.fromLook = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.axis = new THREE.Vector3(0, 1, 0);
    this.hidden = [];
    this.active = false;
    this.mode = null;
    const inverse = new THREE.Matrix4(), matrix = new THREE.Matrix4(), part = new THREE.Box3();
    for (const e of this.skins) { e.model.setState('idle'); e.model.update(0); }
    player.root.updateWorldMatrix(true, true);
    inverse.copy(player.root.matrixWorld).invert();
    for (const entry of this.skins) {
      const root = entry.model.root, visible = root.visible;
      root.visible = true;
      root.traverseVisible(mesh => {
        if (!mesh.isMesh) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        matrix.multiplyMatrices(inverse, mesh.matrixWorld);
        part.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
        entry.box.union(part);
      });
      root.visible = visible;
    }
  }

  set(mode, rect, hide = []) {
    if (!mode || !rect || !(rect.width > 0 && rect.height > 0)) return false;
    if (!this.active) {
      const root = this.player.root;
      this.position.copy(root.position); this.quaternion.copy(root.quaternion); this.scale.copy(root.scale);
      this.visible = root.visible;
      this.fov = this.camera.fov; this.aspect = this.camera.aspect;
      for (const e of this.skins) {
        const r = e.model.root;
        e.position.copy(r.position); e.quaternion.copy(r.quaternion); e.scale.copy(r.scale); e.visible = r.visible;
      }
      this.hidden = hide.filter(Boolean).map(node => ({ node, visible: node.visible }));
      for (const e of this.hidden) e.node.visible = false;
      root.position.set(0, 0, 0); root.quaternion.identity(); root.visible = true;
      this.active = true;
    }
    const changed = this.mode !== mode;
    this.mode = mode;
    this.rect = rect;
    if (changed || this.model !== this.player.model) this.select(this.player.model);
    this.fit();
    return true;
  }

  select(model) {
    if (!this.active) return;
    if (this.entry) this.entry.model.root.quaternion.copy(this.entry.quaternion);
    this.model = model;
    this.entry = this.skins.find(e => e.model === model);
    for (const e of this.skins) { e.model.root.visible = e.model === model; e.visible = e.model === model; }
    model.setState('idle');
    this.spin = 0;
    this.pose();
  }

  pose() {
    // Existing models face -Z; half a turn presents their front to the +Z camera.
    this.turn.setFromAxisAngle(this.axis, Math.PI - .18 + this.spin);
    this.model.root.quaternion.copy(this.entry.quaternion).multiply(this.turn);
  }

  fit() {
    if (!this.entry || this.entry.box.isEmpty()) return;
    this.player.root.updateMatrixWorld(true);
    this.box.copy(this.entry.box).applyMatrix4(this.player.root.matrixWorld);
    this.box.getSize(this.size); this.box.getCenter(this.target);
    this.target.x = this.target.z = 0;
    const distance = heroViewDistance(this.size.y, this.size.x, this.size.z, this.rect.width / this.rect.height);
    this.from.copy(this.camera.position);
    this.camera.getWorldDirection(this.fromLook).multiplyScalar(this.camera.position.distanceTo(this.target)).add(this.camera.position);
    this.to.copy(this.target); this.to.y += this.size.y * .06; this.to.z += distance;
    this.elapsed = 0;
    this.camera.fov = 35; this.camera.aspect = this.rect.width / this.rect.height;
    this.camera.updateProjectionMatrix();
  }

  update(dt, reduced = false) {
    if (!this.active) return;
    if (!reduced) this.spin += dt * (this.mode === 'skin' ? .22 : .08);
    this.pose();
    this.elapsed = Math.min(.18, this.elapsed + dt);
    const k = reduced ? 1 : 1 - (1 - this.elapsed / .18) ** 3;
    this.camera.position.lerpVectors(this.from, this.to, k);
    this.look.lerpVectors(this.fromLook, this.target, k);
    this.camera.lookAt(this.look);
  }

  restore() {
    if (!this.active) return false;
    const root = this.player.root;
    root.position.copy(this.position); root.quaternion.copy(this.quaternion); root.scale.copy(this.scale); root.visible = this.visible;
    for (const e of this.skins) {
      const r = e.model.root;
      r.position.copy(e.position); r.quaternion.copy(e.quaternion); r.scale.copy(e.scale); r.visible = e.visible;
    }
    for (const e of this.hidden) e.node.visible = e.visible;
    this.camera.fov = this.fov; this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix();
    this.active = false; this.mode = null; this.entry = null;
    return true;
  }
}

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.owner = 'run';
    this.x = 0;
    this.refY = 0;          // damped floor/jump height the camera rides on
    this.scale = 1;         // offset multiplier from the portrait fit
    this.follow = CONFIG.camera.followX;
    this.block = 0;         // 0..1, eases toward followBlocked
    this._shakeTime = 0;
    this._shakeDuration = 0;
    this._shakeStrength = 0;
    this.tilt = 0;
    this._tiltOn = false;
    this.shotBlend = 0;
    this._shotOn = false;
    this._shotPos = new THREE.Vector3();
    this._shotLook = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this.dolly = 0;
    this._dollyTo = 0;
    this._follow = 0;
    this._followTo = 0;
    this.raise = this._raiseTo = 0;
    this._dollyTime = this._dollyDuration = 0;
    this._kick = 0;
    this._dollyFrom = this._followFrom = this._raiseFrom = 0;
  }

  kick(metres) {
    if (this.owner === 'close') return;
    this._kick += metres;
  }

  setDolly(back = 0, follow = 0, raise = 0, seconds = this.raise || this._raiseTo ? 0.5 : 0) {
    if (this.owner === 'close') return;
    this._dollyFrom = this.dolly;
    this._followFrom = this._follow;
    this._raiseFrom = this.raise;
    this._dollyTime = 0;
    this._dollyDuration = seconds;
    this._dollyTo = back;
    this._followTo = follow;
    this._raiseTo = raise;
  }

  setTilt(on) {
    if (this.owner === 'close') return;
    this._tiltOn = on;
  }

  // instant = jump straight into the shot (no blend), e.g. the intro clip driving the camera
  setShot(position, lookAt, instant = false) {
    if (this.owner === 'close') return;
    this._shotOn = true;
    if (instant) this.shotBlend = 1;
    this._shotPos.copy(position);
    this._shotLook.copy(lookAt);
  }

  clearShot() {
    if (this.owner === 'close') return;
    this._shotOn = false;
  }

  resize(width, height) {
    if (this.owner === 'close') return;
    const c = CONFIG.camera;
    const cam = this.camera;
    const aspect = width / Math.max(1, height);
    // 0 = landscape/square, 1 = tall phone portrait
    const t = clamp((1 - aspect) / (1 - c.portraitAspect), 0, 1);

    cam.aspect = aspect;
    cam.fov = lerp(c.fov, c.fovPortrait, t);
    cam.updateProjectionMatrix();
    this.follow = lerp(c.followX, c.followXPortrait, t);

    // Fit: with the player in an outer lane, the opposite outer lane must be visible
    // fitAhead metres in front of the player (where the next obstacles come from), and
    // the player himself must stay on screen at his own depth. Grow the offsets until
    // both fit.
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * aspect;
    const outer = ((CONFIG.laneCount - 1) / 2) * CONFIG.laneWidth;
    const needLanes = outer * (1 + this.follow) + c.sideMargin;
    const needPlayer = outer * (1 - this.follow) + c.playerMargin;
    const depthAt = (s, z) => {
      const camY = c.height * s;
      const camZ = c.distance * s;
      const fy = c.lookHeight - camY;
      const fz = -c.lookAhead - camZ;
      const len = Math.hypot(fy, fz);
      const py = CONFIG.playerHeight * 0.5 - camY; // vector camera -> point
      const pz = z - camZ;
      return (py * fy + pz * fz) / len;
    };
    let s = 1;
    for (let i = 0; i < 8; i++) {
      const k = Math.max(needLanes / (depthAt(s, -c.fitAhead) * tanH), needPlayer / (depthAt(s, 0) * tanH));
      s = clamp(s * k, c.minScale, c.maxScale);
    }
    this.scale = s;
  }

  // Jump straight to the target (run start).
  snap(player) {
    if (this.owner === 'close') return;
    this.block = 0;
    this.x = player.x * this.follow;
    this.refY = player.floorY;
    this.tilt = 0;
    this._tiltOn = false;
    this.shotBlend = 0;
    this._shotOn = false;
    this.dolly = this._dollyTo = this._follow = this._followTo = this._kick = 0;
    this.raise = this._raiseTo = this._dollyTime = this._dollyDuration = 0;
    this._place();
  }

  shake(strength = 0.15, seconds = 0.3) {
    if (this.owner === 'close') return;
    this._shakeStrength = Math.max(this._shakeStrength, strength);
    this._shakeDuration = Math.max(seconds, 0.01);
    this._shakeTime = this._shakeDuration;
  }

  update(dt, player) {
    if (this.owner === 'close') return;
    const c = CONFIG.camera;
    const kx = 1 - Math.exp(-c.dampX * dt);
    const ky = 1 - Math.exp(-c.dampY * dt);
    this.block += ((this._blocked(player) ? 1 : 0) - this.block) * (1 - Math.exp(-c.blockRate * dt));
    this.x += (player.x * lerp(this.follow, Math.max(this.follow, c.followBlocked), this.block) - this.x) * kx;
    const kd = 1 - Math.exp(-4 * dt);
    if (this._dollyDuration) {
      this._dollyTime = Math.min(this._dollyDuration, this._dollyTime + dt);
      const u = this._dollyTime / this._dollyDuration, k = u * u * (3 - 2 * u);
      this.dolly = lerp(this._dollyFrom, this._dollyTo, k);
      this._follow = lerp(this._followFrom, this._followTo, k);
      this.raise = lerp(this._raiseFrom, this._raiseTo, k);
    } else {
      this.dolly += (this._dollyTo - this.dolly) * kd;
      this._follow += (this._followTo - this._follow) * kd;
      this.raise += (this._raiseTo - this.raise) * kd;
    }
    this._kick *= Math.exp(-12 * dt);
    const targetY = player.floorY + (player.y - player.floorY) * Math.max(c.jumpFollow, this._follow);
    this.refY += (targetY - this.refY) * ky;
    this.tilt += ((this._tiltOn ? 1 : 0) - this.tilt) * (1 - Math.exp(-c.tiltRate * dt));
    this.shotBlend += ((this._shotOn ? 1 : 0) - this.shotBlend) * (1 - Math.exp(-c.shotRate * dt));
    this._place();

    if (this._shakeTime > 0) {
      this._shakeTime -= dt;
      const k = Math.max(0, this._shakeTime / this._shakeDuration) * this._shakeStrength;
      this.camera.position.x += (Math.random() * 2 - 1) * k;
      this.camera.position.y += (Math.random() * 2 - 1) * k;
      if (this._shakeTime <= 0) this._shakeStrength = 0;
    }
  }

  // a train / wagon in a lane between the camera and the player (he is in a side lane)
  _blocked(player) {
    const c = CONFIG.camera;
    const ob = game.obstacles;
    if (!ob || player.floorY > 1 || Math.abs(player.x) < 0.5) return false;
    const camZ = this.camera.position.z;
    for (const o of ob.active) {
      if (Math.abs(o.x) > Math.abs(player.x) - 0.5) continue; // not between camera and player
      if (o.z < -c.blockAhead || o.z - o.length > camZ) continue;
      for (const p of o.parts) if (p.y1 >= c.blockHeight) return true;
    }
    return false;
  }

  _place() {
    const c = CONFIG.camera;
    const s = this.scale;
    this._pos.set(this.x, this.refY + c.height * s, c.distance * s);
    this._look.set(this.x, this.refY + c.lookHeight + this.tilt * c.zipLookUp, -c.lookAhead);
    // yaw toward the bent road ahead (the bend fades out by itself in the catch cam)
    const camZ = this._pos.z;
    this._look.x += curve.offsetAt(-c.curveLook) * c.curveYaw * (c.lookAhead + camZ) / (c.curveLook + camZ);
    const back = this.dolly - this._kick;
    if (back) this._pos.addScaledVector(_d.subVectors(this._pos, this._look).normalize(), back);
    this._pos.y += this.raise;
    if (this.shotBlend > 0.001) {
      this._pos.lerp(this._shotPos, this.shotBlend);
      this._look.lerp(this._shotLook, this.shotBlend);
    }
    this.camera.position.copy(this._pos);
    this.camera.lookAt(this._look);
    if (curve.bank) this.camera.rotateZ(-curve.bank * c.curveRoll);
  }
}
