# Stage 18 — agent A (Hulk / Cap / Miles effects) progress

Owner files: `src/powerups/hero-specials.js`, pose/extras for these skills in `src/models/hulk.js`, `cap.js`, `miles.js`.
Tests: `tools/test-vfx-a.mjs`. Screens: `%LOCALAPPDATA%\Temp\orumcek-18-a\`.

## Constraints noted (read before editing)
- Camera: 8 m up, 8 m behind, looks 7 m ahead -> anything at the hero's z leaves the frame in ~0.3 s at run speed.
  So lasting beats must sit AHEAD of the hero (negative z) or follow him.
- `obstacles.js:451` reads `heroSpecials.cap.exit >= 0` for the pit exemption: the shield exit must stay 0.38 s
  (test-hero-specials-qa also steps `update(0.4)` and expects the arm shield back).
- Hulk crouch 0.11 s, hop `jump(0.9)`, slam on landing, reach 5.2 m: gameplay, untouched.
- Old crack = 17 draw calls (7 slabs x 2 + glow + ink + core). Rebuilding it cheaper frees budget for new layers.

## Creative plan
### HULK "Gamma Smash"
1. Anticipation (crouch 0.11 s + hop): fists drawn back, then a double-fist overhead hammer pose while airborne;
   gamma glow gathers on the fists (additive sprite following him), camera eases back (negative kick) = breath held.
2. Impact (2 frames): existing comic panel + hit-stop, a double lime shock ring (fast white-edged + slower wide lime),
   crack decal with a FORWARD fissure racing 5 m up the deck (= his reach), slabs (instanced, outlined) heave up in a
   domino wave along it, debris + dust curtain.
3. Follow-through: slabs crash back down (second dust puff), cracks glow white -> lime -> green -> cool to ink.
4. 6 s rampage: heavy footfalls = dust puff + small lime crack-ring decal per step, gamma steam.

### CAP "Shield Surf"
1. Shield pops under his boots with a spin + star-spangled energy ribbon trailing back from the shield rim
   (red/white/blue banded ribbon, drag/secondary motion).
2. Rail-grind sparks with streaks (existing spark pool, denser and coloured).
3. Block: GONG! + concentric shock rings (2-3 rings, staggered), star burst, shield ricochet (spins forward into the
   hit and bounces back up onto his back within the same 0.38 s exit window).

### MILES "Venom Strike"
1. Activation: BZZT! + halftone, gold arcs.
2. While active: gold arcs between limbs AND down to the deck/rails (branching), on-twos glitch, red/cyan
   chromatic afterimage trail behind him, camo shimmer ripple at the end.
3. Block: ZZAP! with a branching lightning fork into the obstacle.

## Done (code written, hero-specials.js; node --check green)
- Hulk: crack rebuilt as 1 ShaderMaterial mesh (pool + radial cracks + 14 m forward fissure, reveal 42 m/s, heat
  white->lime->green->ink) + 14 instanced outlined slabs (domino heave / hang / crash with dust / bounce / sink).
  Old crack 17 calls -> 3. Footstep crack stamps (own InstancedMesh, canvas tex 128^2). Gather glow + halftone over the
  fists in the hop, camera eases back (kick -0.4), slam: double ring (2nd via beat queue), glow flash, dust curtain,
  rubble/dust wave along the fissure, bigger SMASH!. Pose hooks: hulk.js fx.wind / fx.slam.
- Cap: star-spangled ribbon (createRibbon, 26-point history, carve bank, flutter, 1 call), carve sparks, rim glint,
  block = 3 concentric ground rings (beats 2/3) + 2 air rings (beat 4) + shield ricochet inside the same 0.38 s exit
  (C.ricochet), throw pose cap.js fx.throwK.
- Miles: createStrips (ink/gold/white-hot, 3 calls) with 10 arcs (limbs, hand sparks, to the deck, limb to limb),
  afterimage trail (red/cyan ghosts behind, lagging x history, also on every lane change), camo shimmer layer
  (own ShaderMaterial via ghostLayer, last 0.6 s, band sweep) + decloak ring on expiry, ZZAP! bolt fork (4 strips,
  on twos, 0.34 s) + palm pose miles.js fx.zap.
- REDUCED (prefers-reduced-motion): no kicks/impact panels, shake x0.25, no glitch pulses.
- Browser: dev server was NOT running; started it via preview_start 'oyun'. Pane hidden -> rAF blocked: the game runs
  in a srcdoc iframe with a setTimeout rAF shim (harness in scratchpad harness-a.js, PNG receiver on :5791).

## Measurements (390x844, stepped 60 fps, virtual clock; calls include the whole scene)
- Hulk: old peak 101 (scene ~75) -> new 81-85 (scene ~68-75): about +10-13 calls at the slam, tris ~110-117k.
- Cap: peak 101 at the GONG (scene ~87): +14. Miles: peak 107 on a dodge with both afterimages (scene ~85): +22;
  ZZAP! frame 83, camo frames cheaper than normal (originals + outlines hidden).
- New textures: ribbon 256x64 + stamp 128x128 canvases (~0.17 MB with mips). No lights, no post passes, no run-time
  allocation in per-frame paths (event-time sfx detail objects only, as before).
- Sheets: %LOCALAPPDATA%\Temp\orumcek-18-a\ base-*.png (before), hulk-v3.png, cap-v1.png, miles-v2.png,
  miles-zap.png, miles-camo.png, hulk-reduced.png.

## Checks (all green)
tools/test-vfx-a.mjs 7 passed; test-skills OK; test-ui-hud-qa 25/25; test-hero-specials-qa 23/23; test-qa-deep-audit,
check-quality, check-patterns, test-audio, check-transit OK. No shared assert changed.

## Left / not verified
- Real iPhone GPU, sound sync. Hulk's overhead-fist pose is hard to read from the chase camera (the glow carries it).
- vfxCore `follow` sprites: I now pass offsets relative to the root (old Miles BZZT!/halftone passed absolute ones).
