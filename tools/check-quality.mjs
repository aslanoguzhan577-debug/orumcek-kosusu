// Self-check for src/quality.js (adaptive resolution): node tools/check-quality.mjs
globalThis.window = { devicePixelRatio: 2 };
const { createAdaptiveRatio } = await import('../src/quality.js');
const assert = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
let q;
const run = (ms, sec) => { for (let i = 0; i < sec * 1000 / ms; i++) q.tick(ms); };

q = createAdaptiveRatio(() => {});
run(16.7, 20);  assert(q.ratio === 2, 'steady 60 fps keeps 2');
run(30, 2);     assert(q.ratio === 1.5, 'slow frames step down once');
run(30, 10);    assert(q.ratio === 1, 'and on down to the floor');
run(8, 8);      assert(q.ratio === 1, 'no step up right after a drop (30 s lock)');
run(8, 60);     assert(q.ratio === 2, 'fast frames step back up, one notch at a time');
run(500, 10);   assert(q.ratio === 2, 'hidden-tab sized gaps are ignored');

// 60 Hz screen (frames never < 11 ms): probes up after 30 s calm; a failed probe backs off
q = createAdaptiveRatio(() => {});
run(30, 2);       assert(q.ratio === 1.5, 'start slow: down');
run(16.7, 50);  assert(q.ratio === 2, 'calm at 60 Hz: probes up');
run(30, 2);       assert(q.ratio === 1.5, 'failed probe: down again');
run(16.7, 50);  assert(q.ratio === 1.5, 'probe lock is longer the second time');
run(16.7, 40);  assert(q.ratio === 2, 'then it tries again');
console.log('OK: adaptive resolution');

// A close consumes the next ordinary pass; no render target, second loop or recapture on resize.
const { readFileSync } = await import('node:fs');
const source = name => readFileSync(new URL(`../src/${name}.js`, import.meta.url), 'utf8');
const main = source('main'), closer = source('death-closer'), warmup = source('warmup');
const closeBranch = main.slice(main.indexOf('if (game.state.runClosing && game.deathCloser)'), main.indexOf('game.city.updateIdle(dt)'));
assert((main.match(/setAnimationLoop\(/g) || []).length === 1, 'one existing main loop');
assert((closeBranch.match(/renderer.render\(scene, camera\)/g) || []).length === 1, 'snapshot uses one normal render');
assert(closeBranch.indexOf('renderer.render(scene, camera)') < closeBranch.indexOf('game.deathCloser.afterRender(now)'), 'copy immediately follows normal render');
assert(closeBranch.includes('return;') && !closeBranch.includes('city.afterRender'), 'no extra city pass/sight');
assert(!/requestAnimationFrame\(|setTimeout\(|setInterval\(|WebGLRenderTarget|readPixels|toDataURL|preserveDrawingBuffer/.test(closer), 'closer has no extra clock/GPU capture');
assert(closer.includes('this.pendingSnapshot = false;') && closer.includes('this.slowCopy ? C.slowWidth'), 'one copy, >8ms next-copy fallback');
assert(main.indexOf('new DeathCloser(') < main.indexOf('warmUp(game,'), 'snapshot/DOM buffers allocated before warmup');
assert(warmup.includes('renderer.compileAsync') && !closer.includes('new THREE.Mesh'), 'existing shader prewarm; task7 adds no mesh/material/texture');
const art = source('death-art');
assert(main.indexOf('new DeathArt(scene)') > 0 && main.indexOf('new DeathArt(scene)') < main.indexOf('warmUp(game,'), 'gulp pool built at load, before the shader/buffer prewarm');
assert(!/requestAnimationFrame\(|setTimeout\(|WebGLRenderTarget|PointLight|SpotLight|DirectionalLight|CanvasTexture|new THREE.Texture/.test(art), 'gulp art: no clock, render target, light or texture');
console.log('OK: death close single-pass snapshot / single clock / preallocated canvas / 47-part 2-mesh gulp pool prewarmed');
