# Stage 18 effects, agent B (Batman, Hello Kitty, Raimi slingshot)

Budget (owner update): iPhone 13+, 200 calls / 400k tris / 80 MB; my skills add at most ~25 calls at their busiest frame, ~2 MB canvas textures.

## Plan

### Batman "Gece Pelerini"
1. Take-off: the glider cape unfurls like cloth: a wave travels from the spine to the wingtips (per-vertex open factor with overshoot), the scallops snap last; bats flurry out; Bat-Signal pops on the clouds, searchlight sweeps up.
2. Glide: cape keeps rippling (travelling waves), cool moonlit rim; wind streaks (shared spark pool, thin white, rushing toward the camera) and dusky mist puffs tearing past; wingtip ribbons flutter.
3. Landing: wings fold back into a hanging cape (reverse wave), heavy crouched superhero landing (batman.js pose hook), dark dust ring + ground ring, the model cape swings back and settles.
4. Hit: unchanged look (KAPOW, bats), plus the fold.
Reduced motion: no kicks/shakes, fewer streaks/bats.

### Hello Kitty "Uçan Kalp"
1. Pop-in: heart springs in with squash-stretch wobble, sparkle star burst, YAY!, hearts and a cloud ring.
2. Flight: two glittering pastel ribbons trail from the heart's lobes (vertex-coloured, waving), mini hearts, sparkles; wings flap and shed soft feathers that drift and flip away (new 1-call pool).
3. Hit: a bubble (canvas sprite) wraps her, wobbles, pops into hearts + BOING!.
4. Landing: the heart pops away, she twirls 1.5 turns into the run (hellokitty.js model root yaw), confetti + hearts puff.

### Raimi "Mancınık Ağ"
1. Shoot: two web lines fly to the walls, splat (sprite pop + spark puff).
2. Draw back: slingshot draw pose (raimi.js pose hook: both arms forward gripping, deep knee bend, lean back); the lines thin in the middle and vibrate as a standing wave, faster as tension rises (CPU-updated tube vertices).
3. Release: lines snap to the walls, sonic ring sprites, impact panel, strong speed-tunnel edge lines decaying, dust ring.
4. Flight: comic launch pose (one fist up-forward, other arm back, legs split), white wind-whipped trail ribbon.
5. Landing: web decal, dust ring + ground ring, THWIP!.

## Done (code, node-tested; browser check pending)
- skillBatman.js: exported `TrailRibbons` (shared by all three skills) and `snapOpen`, `REDUCED_MOTION`; cape unfurl/fold as per-vertex waves (`_updateCape`), wing pump drives `model.fx.tuck`, wind streaks + mist (`_updateWind`), heavy landing (`_land`, waits for touchdown after a hit).
- models/batman.js: `fx` {tuck, land}; pose hook (wing pump arms, CROUCH superhero landing 0.62 s); cape settle swing after the fold.
- skillHelloKitty.js: spring pop + star/spark burst, pastel vertex-colour ribbons + glitter, feathers on each wing downbeat (`flakes` pool, also confetti), hit bubble sprite (canvas 128 px), landing confetti + twirl.
- models/hellokitty.js: `fx.twirl`, one full turn of model root yaw on landing. spiderman.js 'lounge': head sway + foot kick in time with the bob.
- skillSpiderman2002.js: own tube per line, `bendLine` standing wave + pinch with tension, anchor splat sparks, fist flecks, release double sonic ring + impact panel + speed tunnel easing, flight web strands (TrailRibbons), ground ring at landing.
- models/raimi.js: `fx` {mode, tension, brace, handL}; DRAW / LAUNCH / BRACE poses.
- tools/test-vfx-b.mjs: 633 checks, green. Gate: test-skills OK (Batman cape bounds still green), hero-specials-qa 23/23, deep-audit, ui-hud 25/25, audio, transit, quality, patterns all green.

## Browser check (iPhone-sized 390x844 tab, stepped frames)
- Batman: unfurl wave reads (closed -> wings out at ~0.18 s), Bat-Signal now placed in the portrait sky band (was off-screen at y 34 / z -120), pale cloud wisps (dark ones read as floating rocks), smaller landing ring, crouch + cape fold seen. Peak 114 calls vs 102 base (+12), 123k tris.
- Kitty: pop + star + YAY, bubble wobble and pop, twirl + confetti seen. Peak 110 vs 86 base at take-off (+24 incl. vfxCore pools and the existing 9-call heart), 114 at a hit; mini hearts were ~136k tris, now ~1/5 (curveSegments 5, bevel 2). Feathers not clearly visible in the shots (node test proves they spawn).
- Raimi: lines + draw pose, rings, strands, launch pose (fist moved up-out so it clears the big head from behind), brace. Peak 107 vs 83-90 base (+17), 128k tris.
- Stepped capture keeps vfxCore's impact panel up (its 35 ms real-time rule): artefact, not a bug.
- Shots: %TEMP%\orumcek-18-b\ batman-1/2, batman-land, kitty-1/2, kitty-land, raimi-1..4 (.png).

## Left
nothing; report sent. Vault: extended knowledge/concepts/three-cizgi-roman-vfx-havuzu.md (items 15-18 + traps).
