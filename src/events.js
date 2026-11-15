// events.js — the single game event bus. Everyone listens here; game code emits here.
// Names (PLAN.md contract): start, pause, resume, menu, newRecord {score}, gameover {score, coins, distance},
// jump, land, slide, lane {dir}, coin {position}, stumble, crash {position}, caught,
// pickup {type}, web {from, to}, ironOn, ironOff, ironSave {positions}, venomNear, venomFar.
// districtEnter {id, lap}: city announces each district 60 m before its border.
// citySight {id: night|snow|ferry|dragon, lap}: first visible normal rendered frame, once/id/lap.
// recordPass {score}: city emits once when a run exceeds an existing best.
// flock {position}: one scenic pigeon burst, silent until a later sound stage.
//
// Listen:  events.addEventListener('jump', (e) => { ... e.detail ... });

export const events = new EventTarget();

export function emit(name, detail = {}) {
  events.dispatchEvent(new CustomEvent(name, { detail }));
}
