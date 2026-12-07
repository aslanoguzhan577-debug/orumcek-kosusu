# Örümcek Koşusu — code map

Read-only map for designer/coder agents. Every claim carries `file:line`.
Paths are relative to the repository root. Turkish UI strings are quoted as-is.

Owner decision 2026-11-14: see tasarim/ilerleme-11-2-kod.md section “Sahip kararı 2026-11-14: üst HUD eski haline”. Current HUD behaviour below supersedes historical task-4/6/12 descriptions.

## 1 File map

### Entry and core

| File | Role | Key lines |
|---|---|---|
| `index.html` | loader, HUD, menus, last page and archive | 168 sound buttons, 211 market, 234 pause, 248 last page and run archive, 305 PNG preview, 317 daily, 337 album, 363 main module |
| `style.css` | page frame only (full-screen canvas, no zoom/selection) | 1-30 |
| `ui.css` | comic UI and responsive layouts | 38 shared buttons, 146 cover/fit, 187 menu audio targets (56×56), 376 record metadata and archive, 1378 share preview with long-press image and 56 px controls |
| `src/main.js` | renderer, systems and single view owner | 31 DeathCloser import; 203 closing input reset; 209 resize routes to close owner; 222 MenuView also caches armor; 223 preallocated closer before warmup; 246 single loop; 254 closing branch freezes city/curve/shadow/gameplay, normal render then259 copy; B5 render0; 298 ordinary city sight; 304 existing warmup |
| `src/game.js` | immutable course, death seal, single end-frame finalize and closer bridge | 178 pause closes immediately; 191 seal calls deathCloser.begin once; 224 ready routes through cleanup before gameover; 238 direct/fallback gameOver waits for installed closer; 274 close freezes gameplay/legacy Chaser clock; 339 reset restores close C0/root BEFORE world/power/intro reset; legacy headless API retained |
| `src/run-results.js` | run identity, pending close, immutable result/target and lossless record archive | 41 beginRun also bounds IDs by archived v1 IDs; 59 chooseTarget unchanged; 83 finalize seals course/name/time and appends once; 112 score/timestamp/id comparator; 115 strict records validator; 133 guarded merge-before-write; 154 legacy migration preserves original indices/twins/raw key; 182 getRecords/bestScore; 186 top5 view; 189 recordRun and daily reconciliation; 212 silent pending recovery |
| `src/daily-course.js` | daily identity, pooled zone plan and independent records | 7 planDailyRows: seed xor0x9e3779b9 xor imul(serial,0x27d4eb2d),8 rows/24 draws, all3 start lanes; 14 localDay; 18 exact FNV-1a; 25 calendar validation; 32 frozen click-time course; 48 strict daily validator/legacyDays; 68 guarded storage; 83 warning; 88 uncut days/argmax/count merge. Visible daily starter/share remains task11 |
| `src/album.js` | twenty pure predicates, monotone facts, real run/event adapters and reward reconciliation | 9 catalogue; 22 validator; 33 max/union; 49/57 allocation-free strict issue lookup/progress/eligibility; 66 refresh; 75 persist; 92 status; 102 intent then creditCover; 117 idempotent commit, 131 only venom/venomEvent gulp; 138 evidence migration plus optional game binding; 157 bindRun; 160 measure distance/run coins/peak/first clean start; 174 first stumble freezes; 176 clean event; 181 eight specials; 185 actual suit; 191 completed sets; 194 citySight; 203 actual district/lap visit; 213 lifecycle flush. Visual album task10 |
| `src/config.js` | all tunables | 22 deathClose clocks, camera, words, gags and pooled art, 38 face width cap and eye scale, 71 results, 74 album, 453 events, 551 city |
| `src/death-closer.js` | single-loop death presentation and camera/root restoration | 32 pose sampler, 150 class, 201 begin and snapshot, 303 update and once-per-run sounds, 389 pooled overlay including curved lips and saliva |
| `src/events.js` | single `EventTarget` bus | 2-6 name contract, citySight only on first actual normal rendered frame/id/lap; 11 bus; 13-15 emit; districtEnter remains the60m early announcement |
| `src/player.js` | lanes, jump, gravity, slide, hitbox, model state | 39 class; 107-119 actions; 214-300 update |
| `src/world.js` | endless track segments, shared track material, fence measurements and recycle callbacks | 24 `laneX`; 40-41 fence outer face/top; 100 class; 110 `trackMaterial`; 134 `onRecycle`; 150 `update`; 202 blob shadow |
| `src/obstacles.js` | obstacle/coin/pickup system, shared hit object and source-aware event hits | 126 class; 149-160 hooks (154-157 cause-aware fallback); 183 reset reads daily course.seed (including0) before initial generation, otherwise existing fixedSeed/randomSeed; 264 pickups; 307-310 `eventHit(x,source)`; 411 floor; 437 collide; 457-460 pit-only surf/drop exemption; 488-506 shared hit/absorb/stumble/crash; 528 draw |
| `src/obstacle-art.js` | Shared instancing for obstacles, coins and rows. Three car models share 24 slots. Parked carriages show their flat vestibule, approaching trains show the streamlined cab. | `ShapeBuilder`, `InstancedKind`, `createObstacleArt` |
| `src/car-profile.js`, `src/car-art.js` | The taxi, fastback coupé and service pickup have separate longitudinal profiles. The renderer and standing/collision geometry use the same dimensions, including the pickup bed and taxi light. | `carModelFor`, `carShape`, `buildCarArt` |
| `src/transit-art.js` | Hudson line rolling stock, truss bridge ramp, striped work barricade and overhead clearance board. The game and `tasarim/proto/hudson-hatti.html` share the geometry. | `buildTransitShape(kind)` |
| `src/event-logic.js` | pure event row/timing/reward maths | 8 rAt; 9 floorW; 11 warnAt; 12 restAt; 13 doubleChance; 16 nextRow with optional pooled output; 35 nearestSafe; 44 rewardFor |
| `src/patterns.js` | pure seeded track generator | 56 createRng; 73-140 speed/difficulty/ramp/length; 97 rampAt (13); 141 descLanes; 149 girderOffset; 172 reactionAt; 179 class; 188 reset(seed,course)/daily/serial; 214 `_admit` no-trap guard (13) + 245 `_guardScan`; 270 block (ramp knobs, `_zig` zigzag plan, refused-side fallback); 449 row; 474 placeRow; 503 eventZone; 521 `_train`; monotonic serial, no extra RNG draw |
| `src/escape.js` | 13: pure no-trap rule shared by the guard and check-patterns | 26 cell kinds, 27 CELL 0.5 m; 34 descCells (lane spans in player distance, trains beside him); 52 createTrapScan; 65 scan (strict ok backward, generous reach forward, T1 no jump/slide/ramp in front of a dead end, T2 escape open r within escapeLook); 148 mark |
| `src/ghost.js` | 14: pure daily ghost — recorder, link codec, sampler, storage `spidey.ghost.v1` | 26 createRecorder (20 Hz, frame-interpolated, halves its rate when full, `close(dist)`); 61 EASE + 70 keyframes (linear/smoothstep/quad per channel); 136 encodeWith (d, x, y, pose tracks, Fletcher-16); 153 encodeGhost (coarser until LINK_TARGET 1600, never truncated); 164 decodeGhost (untrusted: checksum, version, day, UTF-8 name, speed/clamps, tracks end together; `stale`); 224 createSampler; 252 ghostLink/linkCode; 266 validateGhosts/loadGhosts; 277 saveOwnGhost (longer only); 285 saveFriendGhost |
| `src/ghost-race.js` | 14: ghost scene system — records daily runs, plays the rival, cue text, outcome | 25 bakePoses (body meshes of a load-time classic Spider-Man into 8 stride + air + slide geometries); 72 rim material (curve-patched MeshBasic); 91 GhostRace (10 meshes, 1 visible, 1 call, no shadow, no collision); 115 acceptLink; 122 rivalFor (today's friend, else own best); 129 reset; 139 update (record, fade ahead/behind/shared, end fade, `ghostPassed`, cue 4 Hz); 188 _finish on lastPageReady (encode, save own best, outcome); 200 raceLine |
| `src/near-miss.js` | 14: "KIL PAYI!" system after obstacles | 20 NearMiss (lane/jump/slide times from bus); 37 qualifies (contact window, no spider-sense); 46 update (contact mark `o.nm`, paid on full pass without `o.hit`); 61 _fire (combo, `game.mult.style`, emits `nearMiss`) |
| `src/bugle-live.js` | 14: live Bugle rows (km / ghost / style) for slot G4 | LIVE, liveRow; bugle-logic.js stays the approved catalogue byte for byte |
| `src/road-events.js` | normal aimed events and daily pooled row plans | Existing daily fairness unchanged:21 eight buffers,69 salted begin,134 Venom/251 Goblin consume fixed rows. 211 releaseDolly consumes its ownership but cannot write during runClosing/close owner, including late gameover reset |
| `src/event-art.js` | load-time lane warnings, four outlined tendrils and eight pooled bombs/rings/columns; exact M4-M6 recipes | 8 createLaneWarnings; 57 controls; 76 createTendrils; 137 createBombs; 164 createBombMarkers; 187 createBombColumns |
| `src/chaser.js` | Venom chase/hunt and source-preserving catch | 149 stumble: spare/absorb before cause; 173 seal; 174 installed closer bypasses old catch/lunge/caught entirely; 237 update guard; legacy finalizer only without closer for earlier callers/tests |
| `src/intro.js` | start-of-run clip and its camera | 28 class; 37-47 phases; 67 `begin`; 80-134 update/emit |
| `src/camera.js` | cached menu/armor bounds, raised centre-lane run camera and shot ownership | 30 MenuView and51 cached local mesh union; 150 CameraRig; 153 owner=run; 177 initializes dolly interpolation endpoints for exact restore; 181-278 every public pose writer guards close ownership. Closer captures all numeric/boolean rig fields and four vectors |
| `src/input.js` | keyboard/swipe/tap/double-tap to actions | 19-29 `KEYMAP`; 37 `createInput`; 121-133 listeners |
| `src/curve.js` | curved-world material patch and seeded daily bend state | 49-71 shader patch; 93 daily plan uses speedAt(plan start); 125 curve; 129 explicit reset(course), seed xor0x85ebca6b, normal Math.random; 137 update; 168 offsetAt; game.js:363 resets before world/systems |
| `src/xray.js` | player silhouette through obstacles | 35 `createXray`; 14 render order |
| `src/lights.js` | hemisphere + one directional sun, no shadow maps | 7-15 |
| `src/quality.js` | adaptive pixel ratio | 9 `createAdaptiveRatio`; 28 `tick` |
| `src/warmup.js` | load-time upload/compile of city variants/pieces/boards, Chinatown, life and clamps | 13 warmUp; 35 chunks; 62 boards; 66 Chinatown; 69 life; 72 clamps |
| `src/city-pieces.js` | district recipes, shared bird/puff/blimp geometry, normal/festival lanterns and K6 banner/rope anchors, bridge clamps | 13 fin; 32 birdGeometry; 42 puffGeometry; 44 blimp; 55 blimpBanner; 82 lanternString; 112 ctDress; 145 cableY; 156 clamps; 348 cached pieces |
| `src/city-boards.js` | fixed swap-remove board ownership and top-edge banner sway; wall-only matrix/UV options removed | 5 createBoards; 23 take; 33 release; 42 update |
| `src/city-chinatown.js` | seeded signs/banners, facade banners and tassels; dance dragon only, no wall objects/pools | 26 createChinatown; 32 dragon; 40 assign; 83 warm-up meshes |
| `src/city-dragon.js` | full dance head/jaw/fan geometry and fixed dance-only pools; wall dragons removed by ruling A | 23 dragonGeometry; 77 createDragon; 103 update |
| `src/daycycle.js` | shared sky/light clock, wet track sheen, rain facade glow and own-colour obstacle emission; no hull writes | 5 createDayCycle; 23 facade glow; 27 sheen; 32 coin; 33 obstacle k=0..0.18; 34 scenery glow |
| `src/city-tex.js` | node-safe facade/window/sky/news/Chinese painters (no building dots), blimp glyph strip and dragon scales | 30 Chinatown/Neon 4x4 atlases; 58 MIDTOWN FACADES (15): SHAPE/ROLES/PALETTES A-C/CROWNS/LIGHTS, 130 chooseType + choosePalette, pen, five type painters, 527 paintAtlas, 548 paintGlow, packMask, 594 paintFacadePixels, 607 roleRows; 915 facadeHook (Chinatown/Neon); 985 facadeHook2 (Midtown/Dawn: cell choice, class mask, sky sheen, weathering); 1113 paintBugle; 1201 Chinese atlas; 1258 drawBlimpGlyphs; 1271 drawDragonScales |
| `src/city-life.js` | fixed bird/steam/weather/spark pools and blimp; one city updater, record-event celebration, reduced motion | 12 createCityLife; 35 weather/sparks; 71 hashed weather respawn; 80 record listener; 88 reset; 100 snowVisible requires actual snow/k>0/count>0, excludes tape; 102 update; 195 tunnel wait; 208 fireworks/Goblin; 227 tape; 238 rain/snow; 259 dispose |
| `src/bugle-logic.js` | unchanged pure headline catalogue and chooser with self-check | 8 HEADLINES; 65 SLOT; 72 buildSlots; 96 bugleDeck; 110 heroSlot; 112 recordPassed |
| `src/city-logic.js` | pure route/day/dress/announcer, loop flavours/weather/celebration, ROW_HOME, lantern clearance and flock placement | 5 lanternLift; 6 ANCHOR_COUNTS; 16 ROW_HOME; 17 cityHash; 23 loopFlavor; 27 weatherAt; 33 celebrationKind; 35 flockAt; 48 districtInfo; 136 districtEvent |
| `src/city.js` | fixed city pools, records-v1 Bugle and post-render scenery evidence | 15: 179 addFront (aBld, ground quad v 0..1), 220 extras, 343 makeBuilding (second rng ctx.r2), 490 buildVariant(index, opts = CONFIG.city.facade), 554 export buildVariant, 628 Midtown DataTextures, 673 U15 + facadeHook2, 952 API facadeUniforms; 472 createCitySight caches Frustum/Box3/Matrix4/Vector3/geometry bounds; 484 curved-world bounds and >=1 screen-pixel area; 503 normal-run guard; 508 actual districtAt; 509 outdoor night; 513 ferry; 514 dragon; 518 snow; 527 initCity; 612 refreshBugle reads topRecords and619 getRecords().bestScore (no old key); 803 final game system; 830 exported afterRender; 831 disposal |
| `src/fx.js` | existing event-driven comic VFX clock | 478 initFx; 662 handlers; existing own rAF retained; 1485 runClosing freezes its presentation updates so snapshot/closer pose is stable. No new closer rAF |
| `src/vfxCore.js` | pooled toon particles/stickers/screen panels and shared rig helper | 224 ToonPool; 451 initVfx; 865 rigOf is reused by closer for shoulder flail; 917 runClosing cancels old FOV tween and callback; 920/925 trigger/update cannot write closing FOV |
| `src/pickup-art.js` | 3D pickup builders and 2D HUD power icons | 15 icon kinds; 811 `drawPowerIcon`; 959-2040 builders | | 11.5: event red/yellow x+ icon (838)
| `src/ui.js` | menu, HUD, guidance, records and last page | 814 paintLastPage, 927 openAlbum, 970 result reveal delay, 991 dailyShareText, 1027 print preview cleanup, 1036 shareRun using the sealed result |
| `src/hud-layout.js` | pure remaining-time fraction for retained action clocks | 5 timerFraction; band/viewport/overflow/score-label maths removed by owner decision |
| `src/ui-onboarding.js` | scheduler, ability truth, help and validated guidance save | 12 timing; 13 help clamp/swipe; 23 ability map; 84 eight guidance IDs; 86 guidanceOnly mode; 98 strict guidance flag load; 111 guarded save; 214 mark displayed guidance once |
| `src/audio.js` | Web Audio graph, SFX voices, mute settings, event glue | 20 event ladder; 308 SOUNDS; 309-357 D.4 event/row cues; 595-597 MIN_GAP; 642 ladder reset; 643 auto-subscribe |
| `src/audio.js` | Web Audio graph, SFX voices, mute settings, event glue | 18-19 settings/coin state; 25-28 toggle API; 37-77 `ensureContext`; 80-116 unlock + visibility; 117 `menu` listener; 120-129 claim/release; 287-304 coin voice; 306-541 `SOUNDS`; 544 `MIN_GAP`; 546-558 `play`; 564-592 event glue; 595-601 intro map; 603 `audioStats` |
| `src/audio-logic.js` | pure audio maths and tables (no Web Audio) | 1 storage keys; 2-11 load/save settings; 13 `hz`; 15-27 coin ladder; 29-36 `VoicePool`; 38-40 pool size + ducking; 42-120 music tables (chords, patterns, tiers, stinger gate) |
| `src/music.js` | synthesized layered music, tension bed and stingers | 36 initMusic; 352 tick; 424 eventKind/near-chase tension; 432 stingers; 477-478 eventStart/eventEnd |
| `src/missions.js` | mission sets/base, end-frame snapshots, pending recovery and validated album evidence | 118 validator; 143 validated missions; 144 pending recovery; 158 persist; 167 capture; 180 measure; 194 runMissions bridge; 203 rollover; 277 initAlbum binds real game/event tracker with validated level/base; 286 final-score measurement remains deferred |
| `src/shop.js` | sole wallet writer, stock/raw preservation, atomic run-credit and coverPaid ledgers | 48 load validates coverPaid1..20; 80 guarded single JSON write (startup unreadable wallet remains in RAM until reload); 91 paid/durable/error view; 95 creditCover checks canonical reward, re-reads other-tab ledger and pays once; 115 creditRun; 126 pending recovery; 129 runFinalized; 313 legacy gameover same credit API; existing bought durations/start grants retained |

### Power-ups and hero skills

| File | Role | Key lines |
|---|---|---|
| `src/powerups/web.js` | web cartridge + zip/glide | 109 save read; 136 placement consumes unconditional draw; 143 daily ignores inventory/hero capacity and uses CONFIG.web.pickupChance, normal full chance retained; 174 web event |
| `src/powerups/ironspider.js` | Iron Spider inventory/suit/absorb | 104 daily placement remains inventory independent; 120 activate; 158 late suitOff cannot mutate installed close rig except closer cleanup. Existing duration/stock/absorb semantics retained without a closer |
| `src/powerups/hero-specials.js` | 8 hero modes, activation/absorb and close ownership | 34 HERO_SKINS; 248 manager; 469 runClosing guard BEFORE VFX/FOV/Hulk-scale/Cap updates; 887 late deactivate ignored with installed closer, except its post-copy silent cleanup; existing absorb order retained |
| `src/powerups/skillHelloKitty.js` | Hello Kitty flying heart | 129 class; 208-209 start; 338-339 end |
| `src/powerups/skillBatman.js` | Batman glide/cloak | 125 class; 273-274 start; 487-488 end |
| `src/powerups/skillSpiderman2002.js` | Raimi web slingshot | 19 icon; 232 anticipation; 357 launch |
| `src/powerups/skillIronMan.js` | Iron Man unibeam | 100 class; 220-221 start; 327 end |
| `src/powerups/skillBlackPanther.js` | Panther kinetic release | 70 class; 149-150 shockwave; 288 end |
| `src/powerups/sense.js` | spider-sense auto-dodge, pits/gates/girders and two-lane escapes | 131 simulation (actual Euler step + swept tail); 203 walls; 226-255 timer; 300 lane search; 329 two-lane fallback; 349 dodge |
| `src/powerups/magnet.js` | coin magnet | 27 class; 35-43 register; 85-117 pull |
| `src/powerups/bugle.js` | x2 score front page | 41-71 on/off |
| `src/powerups/spring.js` | high-jump shoes | 42-72 on/off |
| `src/powerups/swing.js` | 8 s web swinging + coin ribbon | 33 class; 50-58 register; 82 start; 108 place |
| `src/powerups/decoy.js` | 19: towed web cocoon; the first run-ending hit (front crash, gap, Venom's catching stumble) becomes a scripted bait | 76-82 hook chains (onFrontHit, absorbCatch); 134 `_bait`; 235 `_baitStep` beats; 301 `_poseVenom`; 327 `_moveCocoon`; 426 `drawInk` |
| `src/powerups/wall.js` | wall run | 107-136 on/off |
| `src/powerups/tracer.js` | drone traces open lane, temp multiplier | 80-148 events |
| `src/powerups/flash.js` | start-of-run flash score boost consumable | 48 `flashBoost` |
| `src/powerups/repulsor.js` | Iron Man jet boost consumable | no event of its own |

### Models

| File | Role | Key lines |
|---|---|---|
| `src/models/toon.js` | shared toon material, outline, canvas/texture helpers, `TubeShape`, `PoseBlend` | 58 `toonMaterial`; 144 `addOutline`; 176-585 helpers |
| `src/models/heroKit.js` | merge sculpted extras into head/torso; swatch UVs | 89 `attach`; 117 `rangeToggle`; 143 `headPoint` |
| `src/models/spiderman.js` | shared Funko-style body builder and classic skin | 558 `createSpiderCharacter`; 1226 `createSpiderman` |
| `src/models/ironspider.js` | Iron Spider paint + four gold arms | 456 `createIronSpider` |
| `src/models/venom.js` | chibi Venom | 82 VENOM_EYE contour shared by the face texture and closing eyes, 399 createVenom |
| `src/models/goblin.js` | full M7 Yeşil Cin/glider, held pooled bomb, animated hood tail/flames and four poses | 8 paint; 27 face; 49 createGoblin; 106 poses |
| `src/models/placeholder.js` | simple stand-ins for player/Venom | 56 player; 190 Venom |
| `src/models/hellokitty.js` | Hello Kitty skin | 117 `createHelloKitty` |
| `src/models/gwen.js` | Spider-Gwen skin | 181 `createGwen` |
| `src/models/miles.js` | Miles Morales skin | 119 `createMiles` |
| `src/models/raimi.js` | 2002 Raimi Spider-Man skin | 157 `createRaimi` |
| `src/models/mcu.js` | MCU Homecoming skin | 80 `createMcuSpidey` |
| `src/models/ironman.js` | Iron Man skin | 149 `createIronMan` |
| `src/models/panther.js` | Black Panther skin | 135 `createPanther` |
| `src/models/batman.js` | Batman skin with rigged merged cape | 172 `createBatman` |
| `src/models/cap.js` | Captain America skin with back shield | 188 `createCap` |
| `src/models/hulk.js` | Hulk skin | 147 `createHulk` |

### Tools and docs

| File | Role | Key lines |
|---|---|---|
| `tools/serve.py` | local no-cache server on port 5173 | 5-12 |
| `tools/check-patterns.mjs` | fairness/solvability invariant test | 1-20 unchanged model; 79 adds0/1/0xffffffff and5 exact local-date hashes (incl. 2026-11-29/30) to default150 seeds; 126 marks kept for C15; 335 each zone/8row/3start floorW and>=0.4s reaction; 408 C15 no trap from any reachable state (escape.js on own CELL marks, centre start, all generated obstacles, reported to LENGTH); 444 owner's trap by name (T1) + T2 blink/fair cases + generator refusal in every placement order; 480 ramp values 0/500/1500/3000/6000, identical track before 500 m, 3-6 km harder on/off; route/margin checks; CLI150 30000 150 exercises every sample margin |
| `tools/check-quality.mjs` | adaptive resolution plus closing capture invariants | Existing adaptive checks unchanged; 26-40 assert one normal close render then copy, no additional city pass/clock/render target/readPixels/dataURL, DOM/canvas allocation before existing warmup; no task7 mesh/material/texture |
| `tools/test-skills.mjs` | powers, city, resources, transaction, archive, daily and closer QA | 5165+ real rigs and camera, clock, copy, skip and restore, 5439+ real 47-part pool and resource budget, 5464+ projected mouth coverage and alpha, 5479+ projected eye proportions across three viewports |
| `tools/test-qa-deep-audit.mjs` | hero regressions, death expiry races and atomic cover saves | 504-574 actual main hooks ×11 skins and real expiry ordering; 575 task3 old/current wallet snapshots: same JSON money+ledger, quota retry/reload, every bought level/stock/raw field retained, records/daily/iron bytes untouched, second-tab duplicate credit0 |
| `tasarim/ilerleme-11-4-kod.md` | stage11.4 implementation evidence | Görev1-6 preserved; Görev7 clock/camera/snapshot/skip/DOM gag implementation and each mapped checklist assert; task8 visual/pool and task12 audio/device dependencies explicitly pending; legacy UI writer conflict remains |
| `tools/test-audio.mjs` | fake `AudioContext` lifecycle + music/stinger/leak soak; imported by `test-skills.mjs`, also runnable alone | 24-79 fake context; 81-95 pump + cap asserts; 97-202 behaviour asserts |
| `tools/test-ui-hud-qa.mjs` | DOM-mocked HUD, market, hero, comic, archive and last-page QA | Archive/export/quota and responsive layout checks, 1142+ daily play and five-line fallback, 1194+ asynchronous file share, 1266+ print contents, fallback and sound targets |
| `tools/test-hero-specials-qa.mjs` | simulation QA of8 specials and actual album activation adapters | 1022 task4 actual eight successful powers/costumes/quiet Iron Man/ten real Iron Spider activations; prior22 tests retained |
| `tools/test-qa-deep-audit.mjs` | regression suite for 3 hero fixes | 1-2 |
| `tools/stub-hooks.mjs` | node resolver stubs for `three`, world, curve, pickup/obstacle art | 1-6; 8-68; 50 magnet pickup export lets fairness run the real magnet placement callback |
| 11.4 daily fairness assertions | `tools/test-skills.mjs:4975` | actual10 extra callbacks in main order,11 heroes×empty/full×20/260m×6seeds over30km; real collection/removal leaves descriptors intact; original nextRow reference;8 pooled rows/24draws/zone skip/all3 lanes; actual strike/bomb playback prefixes; curve each100m×30km at30/60FPS and jet, explicit pre-world reset; 403-loop and resource bounds remain in existing checks |
| `PLAN.md` | product plan; section list only used here | 30-82 sections 1-9; 177-211 §10; 213-266 §11 |
| `README.md` | Turkish current-game guide with code source links | 7 run/controls; 31 eleven characters/eight specials and upgraded clocks; 86 powers/Iron Spider; 109 market/upgrades; 141 missions; 151 districts/Bugle; 172 road events; 185 guidance/comic; 202 audio; 212 server; 224 tests |
| `tasarim/ilerleme-temizlik.md` | cleanup evidence, decisions and final check gate | per-item source lines, before/after and headless limits |
| `AGENTS.md` | lazy-senior working rules | not mapped |
| `viewer.html`, `audio-test.html` | model/audio sandboxes | `audio-test.html` 47-48 imports `isSfxOn/setSfxOn`, 107-108 toggles them; `viewer.html` not mapped |
| `tasarim/11-1-ses-muzik.md`, `tasarim/proto/*` | design notes/prototypes | not mapped |

## 2 Boot and frame order

1. `index.html` loads Google fonts and `style.css` + `ui.css` (13-15), then the import map for `three@0.170.0` (30-37), then `src/main.js` as a module (287).
2. `main.js` imports config/events/game/world/player/systems/models/UI (4-52); side-effect imports are at 49-52.
3. Renderer/quality/output (55-59); scene/fog/lights (61-64); camera/rig (66-67).
4. World (70); all skins built once and saved skin selected (73-76); player and hidden skin roots (77-79).
5. Shadow (81-82); `game.init` (84).
6. System order: obstacles (85), chaser (89), web (92), Iron Spider (98), sense (138), magnet (141),
   bugle (144), spring (147), swing (150), decoy (154), wall (157), tracer (160), RoadEvents (163),
   flash (166), repulsor (169). Hero specials belong to web.
7. Front/side absorb hooks (102-113), catch absorb (114-119), double action (120-126); decoy chains
   onFrontHit and chaser.hooks.absorbCatch after them (19) and RoadEvents never replaces them.
8. Skin switching (128-138); road event director is exposed as `game.roadEvents` (169).
   It receives load-time warnings/tendrils/bombs/rings/columns/Goblin/shadow and cameraRig (165-170); chained zone hook records the horizon descriptor (road-events.js:25), entry consumes it once with calm/away guards (:99).
9. Scene/camera/rig assigned (176-179), intro (180), font readiness (181), city/fx (182-183), `window.game` (184). City registers the last system.
10. Input reset on start/resume/intro end (187-194); full-window resize (200-207); initial camera snap (211).
11. Warm-up (240) compiles/uploads behind the loader, including the explicit city textures.
   11.5 adds: warm-up also includes explicit event textures and all eight event instances; main clears the event counts before the loader's next visible frame.

Frame loop (src/main.js:246): capped gameplay dt; adaptive ratio excludes closing frames. After game.update, runClosing branches before city/curve/camera/shadow updates. DeathCloser advances with uncapped performance time; its pending T0 consumes one normal scene render and immediately copies it, then subsequent frames use the owned camera. B5 and ready pages do not render the world. Other frames retain preview/chase, blob shadow, menu-only scissor and the normal render followed by city.afterRender. Closing frames cannot add sights. No HUD band changes camera aspect or particle size.

`game.update` order (`game.js:265`):

1. A sealed close finalizes once; an installed DeathCloser suppresses the legacy Chaser clock (274-279). Gameplay, physics and powers stay frozen. Otherwise paused/hit-stop/intro return as before.
2. While running and not halted: advance time/speed/distance/world, then beforePlayer systems, stopping at an accepted death (284-307).
3. Player and update systems run only until the close seal (310-316).
4. Apply final frame multiplier/distance+coin score, then mission measurement (318-322); clear frame guard, finalize once, deliver any deferred ready request (324-326). Final score/mission data do not depend on the presentation timer.

`_resetRun` (`game.js:339`): DeathCloser.finish(false) restores camera/root/material depth/shoulders before any new world/player/power/intro reset. Start/restart then install the frozen click-time course and persisted run ID. Explicit curve.reset(course) precedes world/system reset; Obstacles reads that seed/daily flag before first generation. Normal start clears stale daily context. Menu passes false and allocates no ID. Clear close flags/result/cause and per-run counters; capture initial mission state last. Permanent base, ironCount, purchased levels and banked stock survive. Restart/menu finalize the previous run before reset.

## 3 Event bus

`events.js` is a single `EventTarget` (9); `emit(name, detail)` dispatches a `CustomEvent` (11-13). Cross-system communication goes through it; UI only reads `game.state` and calls game methods (`game.js:1-2`).

Audio auto-listens to **every** `SOUNDS` key except `start` and `i_*` (`audio.js:589-592`), so any event named in `SOUNDS` also plays a sound. `music.js` adds its own listeners for `venomNear`, `venomFar`, `pickup`, `missionDone`, `missionSet`, `gameover`, `newRecord` (455-499); `audio.play()` skips the `gameover` SFX while music is on (`audio.js:548`). `fx.js` skips events whose detail has `quiet: true` (`fx.js:669`); `vfxCore.sfx()` emits with that flag (`vfxCore.js:727-729`).

| Event | Emit site(s) | Detail | Listeners |
|---|---|---|---|
| `start` | game.js:140 (first), :148 (restart) | `{restart}`, run ID already persisted | audio; chaser; shop.js:268 grants; vfxCore; UI; main |
| `pause` | game.js:174 | `{}`; no wallet credit | audio; missions persist |
| `resume` | game.js:180 | `{}`; no wallet credit | audio; main |
| `flock` | city-life.js:87 on one pigeon take-off | `{position}` (preallocated) | no sound listener |
| `recordPass` | city.js:810 | `{score}`, once per run crossing an existing best | city-life.js:80; fireworks at night, tape by day, queued inside tunnel; no new sound |
| `districtEnter` | city.js:808 via city-logic.js:142 createAnnouncer | `{id,lap}`,60m early; actual visit is city.js:507 | ui.js:514 installed, no HUD/caption output (HEAD behaviour); album does not count this announcement |
| `citySight` | city.js:501/508/512/515/520, called only after main.js:285 normal render | `{id:'night'\|'snow'\|'ferry'\|'dragon',lap}`, at most1/id/lap/run; cached projected frustum bounds | album.js:194 monotone sight union, no HUD/caption/audio listener; actual district uses album.visit, not early districtEnter |
| `menu` | game.js:159 | none; previous run already banked as abandoned unless death sealed | city.js:816 cleanup; audio.js:117 resumes context; UI clears narrator |
| `runClosing` | game.js:205 | `{runId,cause}`, once on accepted death/freeze; closer already owns T0 | input reset; FOV tween/callback cancellation; result lifecycle |
| `venomLunge`, `venomGoo`, `venomWrap`, `jawSnap`, `gulp` | death-closer.js:289 | `{runId,closer:true}`, once/beat:0/180/400/1080/1200ms; reduced0/100/220/500/560 | SOUNDS `src/audio.js:516`–`:525` (venomLunge reuses venomNear with its 1.5 s gap); voices tracked for cancel. No caught/gulpClose duplicate |
| `deathCloseCancel` | death-closer.js skip/finish | `{runId,closer:true}` | `src/audio.js` stopCloser stops every in-flight closer voice (`closerVoices()` 0) |
| `runFinalized` | game.js:218 | `{runId,result}`, once after final score/missions/album measurement and records-v1 append; frozen course and actual multiplierPeak | shop.js:129 idempotent credit; ui.js:793 finished-only one newRecord fanfare; album.js:117/131 one commit; pending load silently repairs archive/daily without events |
| `newDistanceRecord` | game.js:217 | `{distance}`, finished run exceeds independent known bestDistanceM, once | separate from score newRecord/recordPass; no extra fireworks or sound listener |
| `lastPageReady` | game.js:227 | `{runId}`, once after finalize; future visual clock is task7 | presentation API (current UI retains750ms delay) |
| `gameover` | game.js:228 | existing `{score,coins,distance,cause}` unchanged; sealed result, once per run | existing audio/music/missions/FX/events; shop.js:313 same creditRun API; ui.js:788 sealed record reused, not appended twice |
| `newRecord` | ui.js:786/789 | `{score}`, once for finished best (legacy fallback retained) | music.js:495 record fanfare |
| `intro` | intro.js:75 start, :116 end (`skipped?`), :132 each phase | `{phase}` / `{phase:'end',skipped}` | audio.js:596; fx.js:1322; main.js:192 |
| `lane` | player.js:129 | `{dir, lane}` | audio auto; fx.js? no `lane` handler; missions COUNTED (missions.js:166) |
| `jump` | player.js:151; skillSpiderman2002.js:337 | `{}` | audio auto; fx.js:700; missions COUNTED (163-164) |
| `land` | player.js:246; skillSpiderman2002.js:256 | `{}` | audio auto; fx.js:771 |
| `slide` | player.js:206 | `{}` | audio auto; fx.js:801; missions COUNTED (165) |
| `pickup` | obstacles.js:405 | `{type, position}` | fx.js:864; music.js:465 (crash stinger + duck); missions.js:177 (also type missions `magnet`, `bugle`) |
| `stumble` | obstacles.js:496 | `{position}` | audio auto; fx.js:829; missions resets no-stumble run; album.js:174 measures and freezes first clean start |
| `crash` | obstacles.js:502 | `{position}` | audio auto; fx.js:842 |
| `coin` | obstacles.js:519; magnet.js:126 | `{position}` | audio auto; fx.js:671; missions COUNTED; album.js:175 measures actual state.coins |
| `eventStart` | road-events.js:85 | `{kind,duration}` | Venom first-warning flicker and raised owned dolly already started at :76 (0.35s ease); fx.js:708 shake/green flash/delayed HAHA; audio auto; music.js:477 tension; 11.2 UI listener ui.js:514 (no on-screen output by owner decision) |
| `strikeWarn` | road-events.js:135 | `{lanes,warn}` | M4 fill/M5 rear; audio rising hiss of length warn |
| `strikeSlam` | road-events.js:148 | `{lanes}` | M4 flash/M5 slam; fx.js:684 chunks/puffs/rings/one SLAK; audio crack/thud |
| `strikeHit` | road-events.js:158 | `{position}` | fx.js:695 hit-stop/impact/flash; existing stumble sound |
| `goblinToss` | road-events.js:257 | `{lanes,position}` | M7 model throw/hand origin; M6 flight/rings/columns; audio boing/giggle |
| `bombLand` | road-events.js:213 | `{position}` | fx.js:699 three puffs; audio thunk |
| `bombBlast` | road-events.js:210 | `{position,lane}` | hide bomb/ring/column; fx.js:700 glow/chunks/puffs/shake/one BOOM per row; audio throttled boom |
| `eventDodge` | road-events.js:169,221 | `{kind,position}` | fx.js:698 gold sparks; missions.js:194 typed count; audio rising pentatonic tick |
| `eventReward` | road-events.js:337 | `{kind,coins,mult,clean,position}` | run-coin deposit; album.js:175 uses total run coins (no cover/shop bonus); fx.js:713 fountain/clean punchline; audio fanfare; 11.2 UI listener ui.js:514 (no on-screen output by owner decision) |
| `eventEnd` | road-events.js:352 | `{kind,clean,hits,dodged,aborted}` | owned dolly return unchanged; missions clean count; album.js:176 requires clean===true, aborted===false, hits===0; music.js:478 tension; fx.js:712 delayed HAHA cleanup |
| `eventBonusOff` | road-events.js:97 | `{}` | multiplier expires; audio down-chime; 11.2 UI listener ui.js:514 (no on-screen output by owner decision) |
| `rowWarn` | obstacles.js:346 | `{type, open?, position}` | typed audio klaxon/bell/honk; 11.2 UI listener ui.js:514 (no caption by owner decision) |
| `rowPass` | obstacles.js:350 | `{type,position}` | fx.js:674 HOP/sparks/lines; missions.js:190 typed count; audio whoosh |
| `gapPatch` | obstacles.js:319 | `{position}` | fx.js:680 CANK/sparks; audio steel clang |
| `web` | web.js:175; sfx in skillSpiderman2002.js:220 | `{from, to}`; quiet variant may carry `{from:number,to:0}` | audio auto; fx.js:885 (quiet skipped) |
| `venomNear` | chaser.js:177, :253 | `{}` | audio auto; fx.js:1303; music.js:455 (tension in) |
| `venomFar` | chaser.js:166, :258 | `{}` | audio auto; fx.js:1304; music.js:461 (tension out) |
| `caught` | chaser.js:275 | `{}` | audio auto; fx.js:859; music.js:405 (bar break + duck) |
| `missionDone` | missions.js:147 | `{id, text}` | ui.js:541 HEAD ms-toast; music.js:472 bell |
| `missionSet` | missions.js:210 | `{set,multiplier}`, new open set | ui.js:542 HEAD ms-banner; music.js:481 chord; album.js:191 counts completed set−1 |
| `ironOn` | ironspider.js:120; skillIronMan.js:220 (`sfx`) | `{}` / `{position,quiet}` | audio auto; fx.js:917; album.js:185 requires !quiet, game.iron.active, ironTime>0 and distinct activation |
| `ironOff` | ironspider.js:166; skillIronMan.js:326 (`sfx`) | `{}` / `{quiet}` | audio auto; fx.js:928 |
| `ironSave` | ironspider.js:188 | `{positions}` | audio auto; fx.js:940 |
| `ironGrab` | ironspider.js:153 | `{position}` | fx.js:755 |
| `senseOn` | sense.js:234 | `{}` | audio auto; fx.js:1016 |
| `senseOff` | sense.js:254, :227 reset | `{}` / `{reset:true}` | audio auto; fx.js:1023 |
| `senseDodge` | sense.js:355 | `{action, position}` | audio auto; fx.js:1028; missions COUNTED (171) |
| `magnetOn` | magnet.js:57 | `{}` | audio auto; fx.js:1054 |
| `magnetOff` | magnet.js:81, :50 reset | `{}` / `{reset:true}` | audio auto; fx.js:1055 |
| `magnetCoin` | magnet.js:115 | `{position}` | fx.js:1056 |
| `bugleOn` | bugle.js:49 | `{}` | fx.js:1095; missions type mission (missions.js:180) |
| `bugleOff` | bugle.js:71, :41 reset | `{}` / `{reset:true}` | fx.js:1105 |
| `springOn` | spring.js:50 | `{}` | fx.js:1082 |
| `springOff` | spring.js:72, :42 reset | `{}` / `{reset:true}` | fx.js:1086 |
| `swingOn` | swing.js:94 | `{duration}` | fx.js:1143; missions COUNTED (168) |
| `swingOff` | swing.js:103 | `{}` / `{reset:true}` | fx.js:1172 |
| `swingArc` | swing.js:151 | `{side}` | fx.js:1160 |
| `decoyOn` | decoy.js:119 | `{duration, position}` | fx.js:1710; missions COUNTED (169) |
| `decoyLure` | decoy.js:120 | `{position}` | fx.js:1719 |
| `decoyUse` | decoy.js:187 (bait start) | `{position, positions, dazed}` | fx.js:1736 (GÜM!, silk on cleared obstacles, dizzy stars); audio bonk |
| `decoyCut` | decoy.js:245 (in), 254 (out) | `{calm}` | fx.js:1768 3-frame ink-blue comic panel (impactFrame); none with reduced motion |
| `decoyBite` | decoy.js:249 | `{position, side}` | fx.js:1752 HAM!; audio chomp |
| `decoyFake` | decoy.js:252 | `{position}` | fx.js:1761; audio womp womp |
| `decoyPoof` | decoy.js:263 | `{position}` | fx.js:1774 (Venom and cocoon vanish in silk) |
| `decoyOff` | decoy.js:129, 279 (run resumes), 94 reset | `{}` / `{reset:true}` | no listener found |
| `wallOn` | wall.js:107 | `{duration, side}` | fx.js:1235 |
| `wallOff` | wall.js:136 | `{}` / `{reset:true}` | fx.js:1250 |
| `tracerOn` | tracer.js:80 | `{duration}` | fx.js:1262 |
| `tracerOff` | tracer.js:91 | `{}` / `{reset:true}` | fx.js:1294 |
| `tracerLost` | tracer.js:138 | `{position}` | fx.js:1284 |
| `tracerStep` | tracer.js:148 | `{temp, position}` | fx.js:1274; missions COUNTED (170) |
| `flashBoost` | flash.js:48 | `{bonus}` | fx.js:1108; ui.js:543 HEAD ms-banner |
| `specialOn` | hero-specials.js:360, 381, 399, 419, 427; skillBatman.js:274; skillHelloKitty.js:209; skillBlackPanther.js:150 | `{mode, duration, label?}` | no listener found |
| `specialOff` | hero-specials.js:913; skillBatman.js:488; skillHelloKitty.js:339; skillSpiderman2002.js:390; skillBlackPanther.js:288 | `{mode?, expired?}` | no listener found |
| `hulkRoar` | hero-specials.js:359 | `{}` | audio auto |
| `capShieldSurf` | hero-specials.js:380 | `{}` | audio auto |
| `milesVenomBlast` | hero-specials.js:398 | `{}` | audio auto |
| `hulkSmash` | hero-specials.js:537, 571 (`sfx`) | `{position, quiet}` | audio auto; fx.js:964 |
| `capShieldGong` | hero-specials.js:857 (`sfx`) | `{position, quiet}` | audio auto; fx.js:975 |
| `venomBlastNova` | hero-specials.js:864; skillIronMan.js:235 (`sfx`) | `{position, quiet}` | audio auto; fx.js:985 |
| `slingshotAnticipation` | skillSpiderman2002.js:221 | `{charges}` | no listener found |
| `slingshotLaunch` | skillSpiderman2002.js:338 | `{vy, speedBoost}` | no listener found |
| `kittyFlyStart` | skillHelloKitty.js:208 | `{duration}` | no listener found |
| `kittyHeartBurst` | skillHelloKitty.js:323 | `{position}` | no listener found |
| `kittyFlyEnd` | skillHelloKitty.js:338 | `{}` | no listener found |
| `batmanGlideStart` | skillBatman.js:273 | `{duration}` | no listener found |
| `batmanCloakSweep` | skillBatman.js:471 | `{position}` | no listener found |
| `batmanGlideEnd` | skillBatman.js:487 | `{expired}` | no listener found |
| `vibraniumShockwave` | skillBlackPanther.js:149 | `{position}` | no listener found |
| `vibraniumShatter` | skillBlackPanther.js:243 | `{position}` | no listener found |
| `vibraniumAbsorb` | skillBlackPanther.js:275 | `{position}` | no listener found |
| `unibeam` | skillIronMan.js:221 | `{position}` | no listener found |
| `unibeamEnd` | skillIronMan.js:327 | `{expired}` | no listener found |

fx.js still listens to start/gameover (1397-1404). UI guidance (ui.js:483-519) uses stock/control lessons only; displayed flags persist in spidey.seen.guidance (ui-onboarding.js:98,111,214). Pickups/powers/specials/districts/events never use h-caption. HEAD mission/set/flash hudFlash returns (ui.js:525-543); task-12 hooks remain installed without output (514). Missions/power-up bus behaviour is unchanged.
`fx.js` also listens to start/gameover (1438 onward). `missions.js` listens to
COUNTED/pickup plus typed rowPass/eventDodge/eventEnd (168-200), stumble and save
lifecycle events. No power-up system subscribes to the bus; power-ups call each other directly.

## 4 Player

`Player` owns only x and y; z stays 0 (`player.js:1-3`).

| Concern | Facts |
|---|---|
| Construction | group named `player`, hitbox `Box3`, hooks `onAirUp`/`onDoubleAction` (40-50) |
| Model swap | `setModel` removes previous root (53-58); `useModel` keeps both roots and toggles visibility (60-69) |
| Reset | lane center, x from `laneX`, y/vy/floor 0, grounded, slide/queue/coyote/override flags, state `idle` (71-100) |
| Actions | `left/right/up/down/double/special/flash`; `tap` ignored while running (107-119) |
| Lane change | bounds-checked; `_laneT` eased with smoothstep over `CONFIG.laneSwitchTime` (122-131, 218-223) |
| Bounce back | side hit returns to previous lane only mid-change (134-142) |
| Jump | `vy = sqrt(2*g*h)`, default height `CONFIG.jumpHeight * jumpScale()`; emits `jump` (144-152) |
| Override | `setOverride(name, seconds)` / `clearOverride`; `Infinity` persists (154-162) |
| Up | grounded/coyote jumps; near-floor falling press queues a jump; otherwise `hooks.onAirUp` (164-177) |
| Down | airborne fast drop (`fastDropSpeed`), queues slide if `slideAfterDrop`; grounded starts slide unless recovering (179-191) |
| Rescue slide | sense.js can force a slide ignoring recovery (194-199) |
| Slide | duration `slideDuration`, recover `slideRecover`, emits `slide` once (201-212) |
| Vertical update | follows floor, leaves edge into coyote fall, gravity * `gravityScale`, landing emits `land`, queued jump/slide fires (225-253) |
| Model state | `override` > `idle` (not running) > `slide` > `jump` > `run` (276-287) |
| Visuals | root placed at x/y; lean/bank damped (289-296); `model.update(dt, game.state.speed)` (298) |
| Hitbox | width/depth from config, height `slideHeight` while sliding (302-308) |
| Locks | `controlsLocked` blocks input; `verticalLocked` blocks up/down and swing/wall own height (16-18, 108, 165, 180) |

Extension points documented at `player.js:5-24`: `onAirUp`, `onDoubleAction`, `floorY`, `jump(height)`, `gravityScale`, `setOverride`, `controlsLocked`, `verticalLocked`, `setModel`/`useModel`, `hitbox`, `lastX`/`lastY`, `bounceBack`.

## 5 Obstacles and collisions

`Obstacles` owns pools and all collision outcomes (`obstacles.js:126-170`). The generator emits the
`gap` / `gate` / `girder` rows and the `event` zones (`patterns.js:345`, `387`); rows collide and draw
normally, a zone only calls `hooks.onEventZone`, still the default no-op (`obstacles.js:153`, `211`), so
Road events now start automatically at a generated zone entry (road-events.js:99);
`game.roadEvents.start('venom' | 'goblin')` remains the manual console entry.

| Concern | Facts |
|---|---|
| Generator | `PatternGenerator(1)`; optional fixed `CONFIG.seed` (132-134) |
| Pools | obstacles `_pool`, coins `_coinPool`, pickup pools per kind, pending trains; scrolling `patches` cleared by reset (136-145, 176-180) |
| Hooks | `onFrontHit`/`onSideHit` absorb; `onSideStumble` reacts after stumble (chain wrappers); `onCrash`; `onEventZone(desc)` emits at generation (149-160,211), chained by RoadEvents to queue entry (road-events.js:25) |
| Row groups | `gap`/`gate`: 3 lane colliders; `girder`: centre + covered outer lane; `descLanes` once at spawn, shared `group`, one `owner`; pool reuse resets row flags (212-244) |
| Row removal | requested collider spliced immediately, mates sent to `z = 1e6` for next-frame release; gap leaves one patch and emits `gapPatch` (313-325) |
| Row events | owner emits `rowWarn {type,open,position}` at tau <= 2.4; `rowPass {type,position}` after the swept far face clears (`z - dz - length`), only if no group member hit (342-351) |
| Default crash | lock controls, `caught` pose, `game.gameOver(deathCauseForHit(hit))` (154-158) |
| Generation trigger | `world.onRecycle` computes far distance and generates (162-165) |
| Movement | obstacles move `(runSpeed + ownSpeed) * dt`; coins/pickups/patches move at run speed; release behind `CONFIG.obstacles.releaseZ` (331-378) |
| Train spawn | `_spawnTrains` called every `beforePlayer` (376) |
| Floor | `_floorUnder` checks overlap/top/stepUp; ramps rise with speed; `pit` parts never supply a floor (411-434) |
| Collision gate | `_graceTimer > 0` disables collision; `grace(seconds)`, `graced`; `eventHit(x,source)` enters shared side-hit path unless graced, preserving venom/goblin/undefined source (301-310, 437-438) |
| Pit collision | feet below `gap.pitTop`, entering or falling from above = front hit; active Cap surf ignores pits; exit only exempts pits while the shield exit animation is active, lastY is above floorY and vy ≤ 0 (`obstacles.js:457-460`). Gates/girders retain swept hits; no general exit grace (`hero-specials.js:674`) |
| Swept test | player current and previous x/y, swept z span `[pfMin, fMax]` so thin bars cannot tunnel (439-483) |
| Hit side | front/side decided by separation and crossing time; jump-up-into-bar and fall-into-pit count front (462-478) |
| One hit | returns after the first hit per frame (480-481) |
| Side hit | absorbed hook first; cooldown `sideHitCooldown`; bounce, `stumble` pose, emit `stumble`, then `onSideStumble`/`onSideHit` (490-499) |
| Front hit | `onFrontHit` may absorb; else emit `crash`, call `onCrash` (501-503) |
| Pickup registration | `registerPickup(kind, {create, onCollect})` stores a pool (264-266) |
| Pickup placement | pooled art root, visible, world position (268-279); release returns to pool (281-286) |
| Pickup collect | box ~1 m tall, origin at bottom (`s = 0.55`), x/y/z overlap, then `onCollect()`, emit `pickup`, release (393-407) |
| Extra coins | `obstacles.extraCoins` is drawn with normal coins (magnet.js:33) |
| Coin collect | box `coins.pickupSize`, increments `state.coins`, emits `coin` (506-522) |
| Draw | art `begin/add/addRow/addPatch/addCoin/end(time)`; owner draws once, removed mates skipped (525-537); rows animate by tau, patches retain hole + ends |

Obstacle descriptors are plain objects made by `patterns.js` (the header comment at 6-13 lists only the
pre-11.5 kinds). Collision reads `o.parts` with per-part `x0/x1`, `f0/f1`, `y0/y1`, optional `ramp` or
`pit` (`obstacles.js:33-114`, 411-481). The new forms: `{ type: 'gap', lane, d, len }` and
`{ type: 'gate', lane, d, len }` (all three lanes, `lane` unused), `{ type: 'girder', lane, d, len, open }`
(`open` = the free outer lane, 0 or 2) and `{ type: 'event', kind, d, len }`.

## 6 Pattern generator

Pure logic, no Three.js (`patterns.js:1-2`), so node tests can run it.

| Function | Line | Purpose |
|---|---|---|
| `createRng(seed)` | 49 | mulberry32; one stream per track |
| `randomSeed()` | 60 | uint32 seed |
| `speedAt(d)` | 66 | expected speed from the three acceleration phases |
| `difficultyAt(d)` | 80 | 0→1→`difficultyMax`, then logarithmic endless growth |
| `endlessK(diff)` | 90 | endless share 0→1 |
| `descLength(desc)` | 96 | track length of a descriptor (`gap`/`gate`/`girder` use `len`) |
| `trainSpawnD(meetD, speed)` | 115 | where an oncoming train appears |
| `descLanes(desc)` | 128 | lanes a row covers: gap/gate `[0,1,2]`, girder `[1, 2 - open]`, else `[lane]` |
| `girderOffset(tau, open)` | 136 | signed x of the girder's swing (art only; parks at `lockTime`) |
| `PatternGenerator` | 157 | `reset`, `addExtra`, `generateUntil`, `_block`, route/coin helpers |

`_block` (194-347) generates a block. Safe-start blocks have only coins. Once a row or zone
is due, all lanes drain in calm blocks, then a row or zone is placed; the block stretches to its end.
Ordinary blocks retain route changes, route obstacles/combos, side obstacles/trains and coin rows.
Extras run once on **every** block, including safe-start, calm, row and zone blocks (337-347).
They receive `{rng, A, B, speed, difficulty, route, routeFree, pickups, daily, farFromPickup, push}`;
`routeFree` is null on special/calm blocks and within `events.pickupClear` of a due zone.
Pickup extras still consume their one roll before early return; tracer records all block routes.
`reset(seed, course)` (164) seals ctx.daily and resets zoneSerial. Web and Iron Spider alone
had inventory-dependent placement; daily uses their configured pickupChance regardless of stock.
The other eight callbacks read config/placement history only. Production order remains
web, iron, sense, magnet, bugle, spring, swing, decoy, wall, tracer (main.js:94-165).

`_row` (351) selects unlocked gap/gate/girder types without consecutive repeats, and only where
both ends of the span (`354-358`) lie in that type's `ROW_HOME` districts (`city-logic.js:16`); an
empty masked table places no row and leaves it due, consuming the roll. Endless adds
gap/gate combos, with a full 0.6 s run-up for each partner. `_placeRow` (375) places all-lane
jump/slide rows or a parked two-lane girder, with two lane-change windows to its open outer lane.
`_eventZone` (401) picks `goblin` only in Neon Meydan and `venom` elsewhere from 1200 m (`404`),
skips any zone overlapping the tunnel range read from `CONFIG.city.districts` (`406-408`), keeps all lanes empty, suppresses
pickups before zones and rows for 120 m afterwards. RoadEvents now consumes the
queued zone at its entry (road-events.js:99); district/home generation is unchanged.
Each accepted generated zone has serial1,2,... (patterns.js:410), without an extra RNG draw.

No trap (13): every obstacle goes through `_admit` (patterns.js:214) before it is pushed; it
marks the remembered obstacles plus the candidate into escape.js cells around it and refuses it
when a reachable state loses its way out (T1/T2). Refused = not placed (a refused row stays due;
with the ramp on, a refused side obstacle is retried as the other sort). The window grows back
while the candidate dooms a cell near its start. `rampAt(d)` (0 to 500 m, 1 from 3 km) drives
the 13 ramp knobs; c = 0 draws nothing new, so the track before 500 m is the guarded one.

`tools/check-patterns.mjs` checks C1-C14: lane-expanded cells, coin profiles, gap jump timing
(including 20 FPS swept-tail viability), row approach/landing, girder swing/locked clearance,
zone emptiness/length/spacing/pickup clearance, owner-counted art and patch lifetime capacities,
all old invariants and the unchanged route search/per-minute reaction margin.

## 7 Chaser / Venom and road events

`Chaser` (chaser.js:43) owns the chase and catch camera; its original modes are away, intro,
near, catch, lunge, caught, bait (19: decoy.js poses him with clipPose, update stands down). Constructor installs side-stumble/crash hooks (57-58); decoy chains absorbCatch later. RoadEvents uses `obstacles.eventHit` and leaves this chain intact.

| Concern | Facts |
|---|---|
| Reset | clears spare/hunting/pose; normal away/hidden state (76-91) |
| Hunt | near, infinite timer, one spare hit, hunting=true (131-137) |
| End hunt | clear spare/hunting/pose; if still near, drop back when clean or nearTime when hit (139-147); never replaces catch mode |
| Stumble | catching guard, then consume hunt spare; otherwise existing near -> absorbCatch or catch (149-163) |
| Catch | `catchPlayer(cause)` rejects repeat/non-running calls and seals first accepted cause (172-173), then unchanged halt/lock/shot side/knockback (174-183); shot aim (202-210); old finalizer keeps seal (282) |
| Near gap | camera projection, current root scale, hunting screenShare from events.venom (216-233) |
| Update | existing chase/catch machine, forced pose except while catching, hunting scale target (235-324) |
| Placement | model/shadow follow player/floor (326-337) |

`RoadEvents` (road-events.js:11) is registered after tracer (main.js:170-172). It owns eventKind,
eventTime, eventBonusTime and mult.event, and has its own RNG derived from the obstacle seed.
Daily _begin (road-events.js:69) fills8 prebuilt row/deadly buffers (:21),24 draws per zone,
via daily-course.js:7. Each aim is seeded, independent of player.lane; all3 possible starting
lanes contribute to worst warning delta. Venom (:134) and Goblin (:251) consume this plan,
bounded to8 rows; actual-distance warning floors can only raise warnings. Skipped zones do
not advance a shared daily stream. Normal aiming/nearestSafe/calm/absorb are unchanged.
event-logic.js:16 nextRow accepts an optional output buffer; its original two-draw result is
unchanged and checked against the original algorithm in test-skills.mjs:5057.
Automatic entry uses the single pending generated zone (road-events.js:25,99);
manual start remains available (:58): running, >=1200 m, chaser away, no flight,
special, zip, tracer, speed override or locked controls. A blocked crossing consumes
the zone, so returning from swing cannot start an event late.
Venom starts with one spare, then aimed rows use pure nextRow warnings and nearestSafe for sense.
Hits go through the shared side-hit path, with one hit per strike; a halt aborts immediately.
Finish grants silent coins and +3 clean / +1 survived for 12 s, then ends the hunt. The closing
pose starts at 8.8 s; reward/end happen at 10 s (S.2); an early zone boundary finishes before any
new slam. Pause/hit-stop freeze dt; restart/menu/gameover clear event state and reward clocks.

Art is optional and injected; the director imports no art module and reset/end hide supplied
objects. M4/M5 warnings/tendrils retain their art/timing. Venom's first warning flicker starts
the existing owned dolly with +9.4 m Y and a0.35s smoothstep (road-events.js:76);
the unchanged look target gives a38.70°/39.89° downward pitch at390×844/844×390.
End/abort releases it in0.5s (:196); snap clears it immediately (camera.js:248).
Pause/resume freezes/continues the blend; wall/Raimi takeover is preserved. See the
2026-11-14 owner decision and measured clearance in ilerleme-11-5-kod.md.
Task 9 supplies independent Goblin duration/dispatch and eight pooled rows/bombs (road-events.js:202).
Goblin never starts or ends a Venom hunt; bomb rows use the shared side-hit/sense/reward rules.
Tosses reserve lead and warning distance; the final blast window resolves before the zone boundary.
The director emits goblinToss, bombLand and bombBlast; M6 arc/spin/deck pulse/ring/column matrices are written at road-events.js:302. M7's cubic entry, station, both exits and shadow run at271; model construction/poses live in models/goblin.js:49/106.
Task13 enables zone entry and six capped typed missions (missions.js:42,190-200);
captions/banners/h-event/spidey.seen remain owned by11.2. Slam collision scans
the deadly mask directly; payload allocations happen only on discrete events.

## 8 Power-up recipe

A **timed ground pickup** needs all of the following touch points. `magnet.js` and `swing.js` are the reference pair.

| # | Touch point | Evidence / required edit |
|---|---|---|
| 1 | `CONFIG` group | Add a group like `magnet` (config.js:271-284) or `swing` (305-321): `duration`, `pickupChance`, `pickupMinGap`, `pickupY`, `pickupScale`. Global spacing is `CONFIG.pickups.minGapAny` (207-210). |
| 2 | Game state | Add a timer/flag beside `state.magnetTime` / `state.swingTime` (game.js:25-35). `_resetRun` zeroes only some timers (248-251); each system's `reset()` owns its own. |
| 3 | Timer source | Use `getEffectiveSkillDuration('<key>')` (shop.js:88-93), never the raw config duration. |
| 4 | New `src/powerups/<name>.js` | Constructor: `obstacles.registerPickup(kind, {create, onCollect})` (magnet.js:35-42, swing.js:50-57), then `obstacles.generator.addExtra(ctx => this._place(ctx))` (magnet.js:43, swing.js:58), then `this.reset()`. |
| 5 | Reset | Return flying objects to pools, emit `<kind>Off {reset:true}` only if active, zero timer (magnet.js:47-52). |
| 6 | Start | Set timer, emit `<kind>On {duration}` once if it was off (magnet.js:54-58, swing.js:82-95). Swing also refuses while another owner of height is active (swing.js:82-85). |
| 7 | Placement | `_place(ctx)`: one `ctx.rng()` roll, reset the per-instance last-pickup distance if the generator reset, require `ctx.routeFree` and `ctx.pickups === 0`, minimum free length 4, own `pickupMinGap`, `ctx.farFromPickup(d)`, then `ctx.push({type:'pickup', kind, lane:ctx.route, d:(d0+d1)/2, y:pickupY})` (magnet.js:62-71, swing.js:108-117). |
| 8 | Per-frame | `beforePlayer(dt)` for movement/height/pull; `update(dt)` for countdown; stop on `game.halted` (magnet.js:73-117, swing.js:120-164). |
| 9 | Main wiring | Import in `main.js` (13-24), construct after `obstacles` exists (137-167), `game.addSystem(x)`, `game.<name> = x`. Timing matters: decoy is deliberately built after chaser (152-155). |
| 10 | 3D art | Add `create<Name>Pickup()` in `pickup-art.js`, pooled by `obstacles.registerPickup`; the builder returns `{root, update(dt)}` (e.g. magnet 994, swing 1238, decoy 1788). `warmup.js:26-33` instantiates every registered kind once. |
| 11 | 2D icon | Add a drawPowerIcon branch (pickup-art.js:811-840) and a HEAD bar timers entry (ui.js:113). |
| 12 | HUD markup | Use HEAD pgauge canvas + track/fill inside .hud-timers (index.html:98), not a ring row. |
| 13 | HUD CSS | Use HEAD .pgauge rules (ui.css:660); no capacity or +N overflow. |
| 14 | HUD read | Automatic: `updateHud` reads `st[key]` for every `timers` entry (`ui.js` HUD loop); give the entry its state key. |
| 15 | FX | Add `on('<kind>On')`, `on('<kind>Off')` (and any per-tick event) beside fx.js:1054-1301. Emit with `quiet:true` via `sfx()` only when the effect draws itself (vfxCore.js:726-729). |
| 16 | Audio (optional) | Add a `SOUNDS.<event>()` function (`audio.js:306-541`); the auto-listener at `audio.js:589-592` then subscribes it, so the name must not start with `i_`. Music ducking goes in `DUCK_SFX` (`audio-logic.js:40`), a fanfare in `ST` (`music.js:420-448`). |
| 17 | Missions | Add the event to `COUNTED` (missions.js:162-173); the `pickup` counter is automatic (177-182). Per-frame metrics go in `MEASURED` (187-192). |
| 18 | Shop upgrade | Add a key to `SKILL_UPGRADE_CONFIG` (shop.js:12-23) and to `defaults().upgrades` (35); market lists keys automatically (ui.js:337-359). |
| 19 | Tests | Extend `tools/test-skills.mjs` (powers/swing) and, if it changes generation, `tools/check-patterns.mjs`. Headless imports may need stubs in `tools/stub-hooks.mjs:41-66`. |
| 20 | Pickup collision shape | No edit needed, but know the box: origin at bottom, ~1 m tall, half-size 0.55 (obstacles.js:398-403). |

Existing timed/ground and charge power-ups:

| Kind | File | Config | Behaviour |
|---|---|---|---|
| web cartridge | `powerups/web.js` | config.js:212-233 | up to 3 charges; not timed; zip/glide |
| iron core | `powerups/ironspider.js` | 235-252 | persistent inventory; 12 s suit; save on hit |
| sense | `powerups/sense.js` | 257-288 | 5 s auto-dodge; pit jump, gate slide, girder lane escape; two-lane fallback 329-345 |
| magnet | `powerups/magnet.js` | 271-284 | 5 s coin pull |
| bugle | `powerups/bugle.js` | 286-293 | 10 s score factor 2 |
| spring | `powerups/spring.js` | 295-303 | 10 s jump ×2.2 |
| swing | `powerups/swing.js` | 305-321 | 8 s swinging + air coin ribbon |
| decoy | `powerups/decoy.js` | 421-443 | 20 s tow, one forgiven run-ending hit (2.75 s bait) |
| wall | `powerups/wall.js` | 333-348 | 6 s wall run |
| tracer | `powerups/tracer.js` | 350-365 | 10 s drone + temp multiplier up to +3 |

Hero specials are **not pickups**: they are activated with a web charge on a hero skin (`main.js:120-126`; `game.web.tryActivate()`).

| Skin | #scr-skin (index.html:191) | eleven tokens, 332px sheet, exact ribbons, measured 3D preview and immediate persistence (ui.js:222) |
|---|---|---|---|
| Hulk | `hulk` | 6.0 s | smash |
| Captain America | `cap` | 8.0 s | shield surf |
| Miles | `miles` | 7.0 s | venom blast |
| Hello Kitty | `kitty` | 8.0 s | flying heart |
| Batman | `batman` | 8.0 s | glide/cloak |
| Raimi Spider-Man | `raimi` | 2.6 s base | slingshot, capacity 2; one charge per activation; base is the measured phase sum (`SLINGSHOT_BASE_DURATION`), bought seconds extend coast only |
| Iron Man | `ironman` | 2.2 s | unibeam |
| Black Panther | `panther` | 5.5 s | vibranium shock |

Durations and labels: `hero-specials.js:300-310`; `HERO_SKINS` at 34; activation/absorb at 336-438 and 820-881. Since 11.2 task 1 every hero base above consumes the `heroSpecial` upgrade (+0.5 s/level, max 20) through `web.js:109` → `getUpgradeBonus`; delegated skills receive the effective duration (`hero-specials.js:417,425,432`).

## 9 UI

`index.html` owns the DOM; `ui.js` owns behaviour; `ui.css` owns styling (index.html:53-55).

| Area | DOM | Behaviour |
|---|---|---|
| Loader | `#loading` inline markup/CSS (index.html:17-43) | removed when `game.ready` (ui.js:879-891) |
| Canvas | `#game` (51) | renderer target (main.js:55-56) |
| HUD | #hud (index.html:70) | HEAD top (71), live power/armour bars; guidance only (132), task-5 dock (139) and gift strip; no permanent band/event space |
| Menu | #scr-menu (index.html:165) | mobile thumb layout: logo + 52px corner sound, hero, original missions, then name/best, 76px OYNA and 60px icon tiles (KARAKTER/MARKET/NASIL OYNANIR); landscape hero+sound / card / missions columns (ui.css:148,177,204); direct OYNA and optional comic (ui.js:553) |
| Skin | #scr-skin (index.html:191) | eleven tokens, 332px sheet, exact ribbons, measured 3D preview and immediate persistence (ui.js:222) |
| Market | #scr-market (index.html:207); paintMarket (ui.js:317) | bright 40px title + yellow coin wallet badge in one header (index.html:209, ui.css:924); fourteen rows with 60px round icon badge, 22px title, segmented level bar, value chip and 52px price (ui.css:943); landscape tabs beside title, rows in two columns (ui.css:962); preserved tab/scroll/focus and opening SARF reset |
| Help | #scr-help (index.html:224) | four pages, hidden/inert/dots/arrows/swipe; only final ANLADIM saves helpSeen; returns without starting (ui.js:570) |
| Pause | `#scr-pause` (224-235) | resume/restart/menu, sound row (230) |
| Over | `#scr-over` (237-265) | score/coins/distance/best, top-5, again/market/share/menu |

`ui.js` screen flow:

| Concern | Facts |
|---|---|
| Element cache | `el` map 52-75; required `hud` + `menu` else abort 76-78; sound buttons collected by attribute 79-80 |
| Screen map | `intro/hud/menu/market/skin/help/pause/over` (77) |
| Desired screen | mode + intro + `overAt` delay (135-144); `OVER_DELAY_MS = 750` (31) |
| Show | toggles `hidden`, blurs focus, repaints menu/market, resets HUD cache, repaints sound labels on menu/pause (123-133) |
| Sound toggles | `paintToggle`/`paintSound` (473-477) write `MÜZİK: AÇIK/KAPALI`, `EFEKT: AÇIK/KAPALI` and `aria-pressed` on every `[data-music]`/`[data-sfx]`; wired through `onButton` (click + `blur()`) at 509-511, painted once at 511 and again on every screen change (132); state lives in `audio.js` |
| Hidden page | `visibilitychange` and `pagehide` pause a running game (657-663) |
| HUD timers | HEAD sense…tracer bars (ui.js:855); all active bars wrap naturally; pause lists full names/seconds (ui.js:205) |
| HUD update | HEAD top state/values (ui.js:869,995), x1 hidden, Bugle gold; retained pillView, r18 ability/core clocks and 4000ms gift sticker/strip; HEAD h-ironbar restored |
| Market | #scr-market (index.html:207); paintMarket (ui.js:317) | bright 40px title + yellow coin wallet badge in one header (index.html:209, ui.css:924); fourteen rows with 60px round icon badge, 22px title, segmented level bar, value chip and 52px price (ui.css:943); landscape tabs beside title, rows in two columns (ui.css:962); preserved tab/scroll/focus and opening SARF reset |
| Missions panel | original paintMissions (ui.js:382); three rows/stamp; HEAD hudFlash toast/banner queue (ui.js:525,541) |
| Name | persisted on input, max 12 (107-120, 32) |
| Start | OYNA validates name and starts directly regardless of helpSeen (ui.js:553); optional comic never starts a run |
| Keyboard | capture game keys (ui.js:799); help-focused arrows navigate; Enter/Space next/final, Escape closes without marking; BUTTON targets retain native click |
| Scores | top 5 in `spidey.scores` (38-46, 559-578) |
| Over screen | record flag, top-5 list (579-612); `gameover` listener feeds it (606) and emits `newRecord` on a record (608) |
| Share | copies fallback text and uses `navigator.share` when present (614-656) |
| Frame | own rAF (ui.js:1133): loader, screen, guidance adapters, scheduler/paint, HUD; no event/district caption output or extra loop |

`style.css` only handles the page frame; UI styling belongs in `ui.css` (style.css:1-2).

## 10 Audio

Code-generated Web Audio; no sound files (`audio.js:1-2`). Three modules: `audio.js` owns the context and SFX, `music.js` owns the sequenced soundtrack, `audio-logic.js` holds the pure maths and the settings table shared by both.

| Concern | Facts |
|---|---|
| Context | created suspended at start-up behind the loading screen (`prepareAudio`, `audio.js:78`, comment 76-77); the first gesture only resumes it (`unlock`, 80-96) |
| Unlock | `pointerdown, touchstart, touchend, pointerup, click, keydown` on window with `{capture, passive}` (`UNLOCK_EVENTS` 99, opts 100, add/remove 101-107); iOS silent 1-sample buffer 87-95; `visibilitychange` suspends and resumes (108-112), `pagehide` suspends (113), `resumeContext` (114-116); `ctx.onstatechange` re-arms listeners after an interruption (68-71) |
| Output chain | SFX: `master 0.55 → comp (-16 dB, knee 8, 12:1) → limiter (-4 dB, knee 0, 20:1) → out 0.9 → destination` (`audio.js:43-56`). `music.js` is handed the **limiter** as its destination (`audio.js:67`), so the EFEKT toggle cannot mute music; music never passes through `master` |
| Settings | `spidey.music` + `spidey.sfx`, load/save with legacy `spidey.muted` fallback and mirror (`audio-logic.js:1-11`, wrapped in try/catch by `audio.js:17`, 20); API `isMusicOn/setMusicOn/isSfxOn/setSfxOn` (`audio.js:25-28`); `setSfxOn` only ramps `master` (`applyMasterGain` 29-34, τ 0.015), `setMusicOn` ramps the music bus (`music.js:68-75`) |
| SFX voices | `MAX_VOICES 24`, `SOFT_VOICES 14` (above 14 only `low !== true` sounds play); claim/release `audio.js:120-129`; `voices` is not clamped at release (127) |
| Coin bus | `coinIn → lowpass 5200 Q 0.5 → master` (`audio.js:57-60`); one-voice ladder `coinNext` over MIDI `[81,84,86,88,91,93,96,98]` × comp `[1.0…0.7]`, reset after `COIN_RESET 0.6` s, min gap `COIN_GAP 1/12` s (`audio-logic.js:15-27`, used by `audio.js:290-304`) |
| Sound map | `SOUNDS` 306-541; names listed below |
| Playback | `play(name, detail)` gates on `settings.sfx`, `unlocked`, `!paused`, `!document.hidden`, `ctx.state === 'running'` (`audio.js:546-547`); skips the gameover SFX while music is on (548); per-name `MIN_GAP` throttle (544, no `coin` key); `DUCK_SFX[name]` ducks music 0.25 s out (555-556, table `audio-logic.js:40`) |
| Auto-subscribe | every `SOUNDS` key except `start`/`i_*` (`audio.js:589-592`) |
| Start/pause/resume/menu | `start` clears `paused`, schedules the jingle 40 ms later unless the intro took over, resumes the context (562-573); `pause` suspends (574-580); `resume` resumes (581-587); `menu` clears `paused` and resumes (`audio.js:117`) |
| Intro | `INTRO_SOUND` maps phase `swing→i_swing, webEmpty→i_webEmpty, fall→i_fall, roll→i_roll, roar→i_roar, scream→i_scream, run→start` (`audio.js:595`); the listener marks `introActive` on `start`, replays `start` on a skipped `end` (596-601) |
| Music graph | `musicGain 0.14 → limiter`, `duck → musicGain`, `fade → duck`, `lowpass 16 kHz Q 0.7 → fade`, layer gains → lowpass, stingers → musicGain at gain 2.2 (so they ignore `fade`) (`music.js:38-41, 49`, `21-25`) |
| Echo and colour | dotted-8th echo: `echoIn 0.22 → delay 0.75 × 60/bpm → echoLP 2600 Q 0.7 → musicLP`, feedback 0.28 (`music.js:43-47`); soft-clip shapers on the drums layer (k 1.6) and bass (k 1.8 → lowpass 3200) (`music.js:50-55`) |
| Scheduler | 16-step grid, look-ahead 0.12 s on a 25 ms `setInterval` (`music.js:9, 66, 357-365`); `resyncTime` skips ahead instead of bursting (`audio-logic.js:76`); far-future notes queue in `pendingVoices` (`music.js:91-92`) |
| Music voices | `VoicePool` of `musicPoolMax(cores)` = 36 on ≤4 cores else 44, with per-layer reserves 0/4/8/12/16 (`music.js:65`, `audio-logic.js:29-38`); release on `onended` (`music.js:99-103`) |
| Scenes | `menu / silent / run / over / hold` from `musicScene(mode, intro)` (`audio-logic.js:71-75`), re-evaluated every tick (`music.js:350-351`); `changeScene` clears queue/timers/tension, fades `fade` to 0 (τ 0.1 into `over`, 0.25 otherwise) and starts the new song on a delay (`music.js:329-347`); `startSong` ramps `fade` to the scene gain (τ 0.8 into menu, 0.01 otherwise) and resets lp/duck (`music.js:318-328`); scene gain `menu 1.6`, `run 1.0` (`music.js:24`); 7 s after game over `tick` cross-fades into the menu song (`music.js:352-354`) |
| Songs | A minor, 16-step grid, 8-bar phrases (`audio-logic.js:42-49`, `MENU_BARS` 50, `BOX` 60-69); menu song: swing 0.58, fixed BPM 84, drums from bar 4 only (`music.js:300-316`); run song: swing 0.5, BPM 112→122→128 by speed tier (`bpmFor`, `audio-logic.js:78-83`), per-tier layer set from `layersFor` (`music.js:371-386`), echo delay follows BPM (376), riser + crash on a tier change (377-378), arp dropped on low-end hardware (390) |
| Tension | `venomNear` sets `tension` and `setTension` ramps the drone layer in (τ 0.17) while ducking lead ×0.5 and chords ×0.7 (τ 0.6 out); `venomFar` disarms (`music.js:412-417`, `455-460`); while armed the run song adds a drone on step 0 and hearts at steps 0/8 (1.0) and 3/11 (0.65) (`music.js:391-395`) |
| Stingers | `ST.pickup/missionDone/missionSet/record/closing` (`music.js:420-448`), gated by `stingerReady` 2 s (`audio-logic.js:120`); `caught` sweeps the music lowpass to 300 Hz in 0.45 s and ducks 0.5 for 0.6 s (`music.js:405-410`) |
| Crackle | one 3 s vinyl buffer: 0.004-amplitude noise plus 66 one-to-three-sample clicks (~22/s) built at init (`music.js:56-62`); looped through highpass 1000 → gain 0.09 → the `crackle` layer, and it holds a pool voice while playing (`music.js:275-284`, `276-277`) |

`SOUNDS` keys: `jump, land, slide, lane, coin, senseOn, senseDodge, senseOff, magnetOn, magnetOff, web, ironOn, ironOff, ironSave, stumble, crash, venomNear, caught, gameover, start, hulkRoar, hulkSmash, capShieldSurf, capShieldGong, milesVenomBlast, venomBlastNova, i_swing, i_webEmpty, i_fall, i_roll, i_roar, i_scream` (`audio.js:306-541`).

11.5 D.4 sound keys are registered in `audio.js:309-357`: rowWarn (typed), rowPass,
gapPatch, eventStart (typed), strikeWarn, strikeSlam, goblinToss, bombLand,
bombBlast, eventDodge, eventReward, eventBonusOff. strikeHit uses the existing
stumble sound. `MIN_GAP` coalesces bombBlast0.12s/eventDodge0.08s (:596-597);
eventStart resets the pentatonic dodge ladder (:642). Music tension follows
`state.eventKind` OR near-chase state (`music.js:424`, :477-478).

Power-ups without a `SOUNDS` entry (bugle, spring, swing, decoy, wall, tracer, flash, hero `specialOn`) are silent unless a sound is added; their feedback is visual.

## 11 World and look

11.3 pure logic: `city-logic.js` reads `CONFIG.city` (config.js:471), preserving the 6000 m route and phase/disc tables. `districtEvent` announces 60 m ahead; negative distances stay Midtown. City runs last; reset clears news/life/announcer and restores the day clock; start refreshes news and shifted scenery before intro. Gameover/menu clear pools/portals/dress/shell, restore Midtown/noon and dry track, without changing gameplay distance or score (`city.js:727`, `:734`). Pause freezes the scene and particle clocks; Bugle still checks its signature every repaintEvery seconds (`city.js:585-589`). Loop2 has rain/festival, loop3 snow, later weather uses the prescribed hash and even-loop festival (`city-logic.js:23`).


| Concern | Facts |
|---|---|
| Track geometry | box-built deck/sleepers/rails/walls, vertex colours (`world.js:47-97`) |
| Track markers | `TRACK` 35; `laneX(lane)` 24 |
| Segments | 13 segments × 20 m (`config.js:104-112`); 96 m kept behind |
| Recycle | `onRecycle(fn)` returns unsubscribe (132-138); `reset` re-fires all (141-145); `update` scrolls and recycles (147-163) |
| Blob shadow | canvas radial texture (182-198), factory (199) |
| City | 300 chunk specs plus300 normal/300 festival plans cached at load; assign (city.js:642) swaps geometry, board/clamp instances and portal ownership. Only chunks mirror; bridge/tunnel hide chunks. K6 ropes/banners follow normal/festival lantern rows. Full far dress remains |
| Skyline | one 700 × 175 shader plane (`city.js:447`), approved RGB skyline/shore masks; curve shader wrapper still chains |
| City API | skyline, variants, textures, atlases, facades, dayCycle, cityShift, pieces, materials, boards, portals, chinatown, bridgeClamps, life, updateIdle, dispose (city.js:765); dispose restores dry/day state then removes pooled meshes/listeners and fixed city children (775) |
| Debug city | `?gun=<metres>` rounds to a 20 m city-only shift; score, generator and world distance stay unchanged |
| Lighting | hemisphere + one directional sun, no shadow maps (`lights.js:1-2, 7-15`) |
| Curved world | every material's shader patched (48-70); bend samples 36 × 6 m (24-26); `curve.update` 126; `curve.offsetAt` 157 |
| Camera | fixed centre lane, elevated view, portrait fit and shot blend plus cached menu hero framing (src/camera.js:24,30,150); main owns view selection (src/main.js:221) |
| X-ray | shared shader, `GreaterDepth`, player render group 10 (`xray.js:6-14, 35-69`) |
| Resolution | adaptive steps `[2,1.5,1.25,1]` (`config.js:115-134`); algorithm `quality.js:9-49` |
| Warm-up | fonts before city paint (`main.js:181`); all chunk/facade/dress/portal geometries and board shader instances, sky and all explicit city textures, every life geometry and preallocated bird/weather/spark instanceColor (`warmup.js:13`, `city-life.js:31`) |
| Palette | five-phase sky/fog/scenery CONFIG table (config.js:504), fog near >=42/far >=155; original obstacle ink0x15171c stays constant; body emissive = own colour times0.18 times linear nightBlend/tunnel blend (daycycle.js:33, obstacle-art.js:505, city.js:710). Track keeps specified rain/snow sheen (daycycle.js:27) |

## 12 VFX and art kits

| Kit | Facts |
|---|---|
| `fx.js` | event-only subscriber (`fx.js:1-17`); `initFx` 479; normal pool 360 + additive glow pool 300 with 28 reserved; 5 comic text sprites; M8 rows/events at672; paused FX-clock blip/cackle at722/1490; DOM speed lines/vignette/flash/caught splash; own rAF so effects survive `over` |
| fx handlers | `coin` 671, `jump` 700, `ironGrab` 755, `land` 771, `slide` 801, `stumble` 829, `crash` 842, `caught` 859, `pickup` 864, `web` 885, `iron*` 917-963, hero hits 964-1015, `sense*` 1016-1053, magnet 1054-1081, spring 1082-1094, bugle 1095-1107, flash 1108-1142, swing 1143-1199, decoy 1200-1234, wall 1235-1261, tracer 1262-1302, venom 1303-1321, intro 1322-1396, start/gameover 1397-1404 |
| Comic words | 16 base words + `x5/x6/x7` shutter stickers (`fx.js:247-267`) |
| `vfxCore.js` | `initVfx` 451; pools of chunks/puffs/sparks, 9 sticker sprite slots, 3 rings; `ToonPool` 224; spawners 560-663; `impactFrame` 691; `edgeLines` 713; `hitStop` 717; `kick` 722; `sfx` 727 |
| vfx stickers | keys `smash,krak,bam,bzzt,zzap,whoom,thwip,gong,yay,boing,kapow,bwoom,fwoosh,slak,boom,haha` (86-103); M8 uses existing three sticker slots |
| Ghost/shatter | `ghostLayer` 797, `ghostMaterial` 850, `shatterObstacle` 884, compatibility camera/light helpers 906-935 |
| `pickup-art.js` | icon switch 811-840; builders: web 247, iron 251, sense 959, magnet 994, bugle 1121, spring 1156, swing 1238, decoy 1788, wall 1821, tracer 1854; props: dummy 1914, drone 1946, wall panel 1978, ribbon 2006 |
| `obstacle-art.js` | one InstancedMesh per model. Cars carry ink in their body mesh and share a total cap of 24. Trains, barriers and coins have separate merged ink hulls. Row caps 3/3/3/3/3/3/3/6/3 |
| Obstacle art API | `begin/add(kind,x,y,z,colorIndex)/addRow(type,z,len,open,tau)/addPatch(z,len)/addCoin/end(time)` 504-552; gap/patch z scale, gate CONFIG smoothstep, girder high pivot + static pads/arrows; all built at load and included in warm-up's scene traversal |
| `toon.js` | 3-step gradient 20-29, soft vinyl ramp 34-49, `toonMaterial` 58, outline shell 119-171, canvas texture 176, lathe/sphere grids 220-271, `flatPicture` 277, `smoothLathe` 349, `facePatch` 373, `roundCube`/`boxify` 414-438, `TubeShape` 477, `PoseBlend` 561 |
| `heroKit.js` | merged sculpted extras with hidden swatch UVs 1-7, `attach` 89, `rangeToggle` 117, `headPoint`/`headRing` 143-168 |
| Models | every hero is a Funko-style vinyl figure on `createSpiderCharacter`; `spiderman.js:558`; Iron Spider adds four arms `ironspider.js:456`; Venom `venom.js:399`; skins listed in §1 |

## 13 Persistence

Storage access is generally guarded; a broken save falls back to defaults. See the 11.2 verification addendum for raw upgrade-read limits.

| Key | Writer | Reader | Shape |
|---|---|---|---|
| `spidey.skin` | ui.js:741 immediately on token tap | main.js:73-76 | unchanged skin ID string |
| `spidey.name` | ui.js:113, 454 | ui.js:111 | string, max 12 |
| `spidey.scores` | no writer | run-results.js:167 migration; album.js:141 read-only evidence | raw bytes untouched; original-index legacy IDs retain twins; unknown old distance null, multiplier ×1 · ESKİ |
| `spidey.records.v1` | run-results.js:133 guarded full archive write | run-results.js:182; game.js:210; ui.js:30/364/745; city.js:614/619 | v1 entries uncut, one/runId, importedLegacy only after durable success; bestScore view; independent bestDistanceM; top5 score desc/t asc/id asc; quota RAM+warning+UI full-text selection; future raw untouched |
| `spidey.daily.v1` | daily-course.js:88 | daily-course.js:68 | v1 days retained without7/30day truncation; courseVersion1 + exact date hash seed; bestScore/bestDistance separate argmax, finished max; mismatch archived in legacyDays; midnight uses sealed course.day; future raw/read denial never overwritten |
| `spidey.album.v1` | album.js:75 facts/unlocks/albumApplied; run-results.js:27 sequence/pending result | album.js:66; run-results.js:15 | v1 counters max, whitelist sets union, unlocked1..20, runSeq, one pendingRun; future raw untouched; read/write denial retains RAM and warning; coverPaid restores unlock intent |
| `spidey.helpSeen` | ui.js:688 final ANLADIM only, once | ui.js:91 | unchanged `'1'`; top close never writes |
| spidey.seen.guidance | ui-onboarding.js:111,214 | ui-onboarding.js:98 | strict numeric 1 for eight guidance IDs; legacy/absent/malformed compatible, other root keys preserved |
| `spidey.missions` | missions.js:158 on completion/gameover/pause/visibility/pagehide | missions.js:118; album init receives validated level/base at277 | `{set, level, items:[{id,goal,progress,done}]}`; stale open set retains set/level; album migration does not rewrite this key |
| `spidey.seen` | owned by stage11.2; not written in11.5 | proposed stage11.2 caption consumer | D.5 contract `{id:1}`, malformed value = nothing seen; five ids gap/gate/girder/venom/goblin; not implemented here |
| `spidey.music`, `spidey.sfx` | audio.js:23 via `saveSettings` | audio.js:17 via `loadSettings` (`audio-logic.js:1-11`) | `'1'` / `'0'`; an absent key falls back to the inverted legacy `spidey.muted`, and `spidey.muted` is rewritten on every save as `'1'` only when both toggles are off (`audio-logic.js:2-11`) |
| `orumcek_kosusu_save` | shop.js:80 sole JSON writer, run115/cover95/start284 | shop.js:48 validator; getUpgradeBonus163; album uses getCoverLedger91 | existing totalCoins/upgrades/bankedHeroCharge/jetStarts/flashBoosters and raw extra fields retained; lastRunCreditId and whitelist coverPaid are atomic with wallet; memory paid and durable paid reported separately |
| `spidey.iron` | ironspider.js:49; shop.js:129 | ironspider.js:39; shop.js:8/109 | integer core count |
| `orumcek_kosusu_iron_count` | ironspider.js:50; shop.js:130 | ironspider.js:39; shop.js:109 | legacy mirror |

Defaults: shop starts with 250 coins and 10 upgrade levels at 0 (`shop.js:32-40`). Mission defaults: set 1, level 0, three generated items (`missions.js:105-107`). Score = floor(distance score) + coins × 10 (`game.js:220-221`, `config.js:178`).

## 14 CONFIG

`config.js` is the only tuning file; units are metres/seconds/m/s (`config.js:1-2`).

| Group | Lines | Main knobs |
|---|---|---|
| lanes | 5-8 | 3 lanes, 2.2 m apart, 0.14 s switch |
| speed/score | 10-21 | 11→26→32→39 m/s; accelerations 0.15/0.014/0.012; score 1/m |
| results/album | 22-48 | existing target/legacy-screen values;20 issue IDs/titles/conditions/goals/rewards in one table,13×100+4×250+2×500+1000=4300; art palettes/recipes remain task10 |
| player | 23-27 | height 1.6, width 0.7, depth 0.6, slide height 0.75 |
| jump/slide | 29-37 | gravity 42, jump 1.5, fast drop 28, coyote 0.12, slide 0.7, recover 0.25 |
| input | 39-46 | swipe 28 px, tap slop 12, tap ≤0.3 s, double window 0.3 s / 60 px |
| camera | 48-79 | FOV 60, height 3.4, distance 6.2, follow/damping/portrait fit |
| curve | 81-94 | straight 15-30 s, radius 220-380, ease 2.5, hold 3-7, lean 0.12 |
| xray | 96-101 | color, edge, pull 0.35 |
| world | 103-112 | segment 20 × 13, backZ 96, sleeper/post spacing |
| render | 114-134 | pixel ratio 2, adaptive steps, sky/fog |
| lights | 136-143 | hemi 1.6, sun 2.2 |
| dtCap | 145 | 1/20 s |
| obstacles | 147-166 | stepUp 0.4, stumble 0.6, cooldown 0.35, sizes, train speeds, spawn/release; 11.5 rows: `gap`/`gate`/`girder`/`rowWarnTime` (162-166) |
| coins | 168-182 | spacing 3.4, height 0.6, pickup 0.4, row/zigzag/roof/trap chances |
| coinScore | 183 | 10 |
| chaser | 185-210 | intro 1.3, near 4.5, far 30, min 2.6, catch speeds/gaps/camera |
| pickups | 212-215 | global min gap 300 m |
| web | 217-238 | 3 charges, chances/gaps, hang/roof/zip/line/anchor |
| iron | 240-257 | 12 s, 5 cores, chances, clear/grace, storage key, grab reach |
| sense | 259-274 | 5 s, chance 0.4, gap 900, look-ahead/sim step |
| magnet | 276-289 | 5 s, chance 0.15, gap 400, ahead 22/side 5/fly 0.32/arc 0.9 |
| bugle | 291-298 | 10 s, chance 0.15, gap 400 |
| spring | 300-308 | 10 s, jump ×2.2, chance 0.15 |
| swing | 310-326 | 8 s, height 6±1.2, arc 0.7, takeoff 0.5, landing 0.8, anchors, coin ribbon |
| decoy | 421-443 | 20 s, chance 0.16, gap 600, behind 20; tow, bait beats, front shot, clearTime 2, grace 0.9, speed ramp |
| wall | 338-353 | 6 s, height 3.2, x 3.5, lift/landing, camera back, coin row |
| tracer | 355-370 | 10 s, step 3 s, max temp 3, drone/ribbon geometry |
| events | 372-395 | 11.5 road events: firstAt 1200, zone gaps/tail/margins, warn/rest curves, `senseActTime` 0.45, bonus +3/+1 for 12 s, `venom`/`goblin` timings |
| intro | 397-429 | 3 swings, phase times, swing geometry, Venom lag, reverse camera, fog |
| seed | 432 | null = random run, number = same track |
| patterns | 513-570 | safe start 60, block times, difficulty curve, endless knobs, train start, reaction limits; 540 `escapeLook` (13 T2); 545 `ramp` distance difficulty 500->3000 m (zigzag, forceSwitch, chain, sideFill, sideSecond, train, pack); `rows` schedule |
| city | 471 onwards | 6000m loop, six districts,60m announcements, no building dots, `facade: { pal, crown, light }` (594, stage 15: A/A/A until the owner picks), bridge rail/clamp/towerTop32.8, single CONFIG.city.budget (iPhone 13: 200 calls / 400000 tris / 80 MB since 2026-12-06) (481), birds12/steam39/weather160/sparks120 and exact life/weather/celebration constants (485-499); obstacleGlow 0.18 / phase.nightBlend (no rim controls) |

## 15 Tools and tests

No `package.json` and no `node_modules` at the repo root (root glob). Browser imports `three` from the CDN import map (`index.html:30-37`). Tools are plain node ESM scripts run individually.

| Command / file | What it proves |
|---|---|
| `python tools/serve.py` | serves the game at `http://localhost:5173` with `Cache-Control: no-store` (serve.py:1-12) |
| `node tools/check-patterns.mjs [seeds] [metres] [marginSeeds]` | independent solvability model, 20-minute speed curve, reaction margin, static/train overlap, coin placement, pool capacity (1-20); 13: C15 no-trap proof, owner regression, ramp (~27 s) |
| `node tools/check-quality.mjs` | adaptive ratio steps down/up, locks, hidden-tab gaps, failed probe backoff (1-23) |
| `node tools/test-skills.mjs` | powers/audio/fairness and existing city/weather/festival/403-loop budgets retained. New real-geometry checks at27 (dragon: all parts linked ≤0.02m, outside CONFIG lanes; 1996 head+jaw /2468 model /4792 with ink triangles) and95 (Batman: 20 opening samples outside 90% torso/shoulder boxes); menu/market minimum targets read CSS at3937. Full computed bound148 calls/198036 triangles/45962574 texture bytes before stage 15; with the 15 facades 148 calls/202638 triangles/52953081 B (worst with death art 150/204922); phone measurements pending |
| `node tools/test-audio.mjs` | audio only: a fake `AudioContext` proves gesture gating, hidden-tab silence, per-bus mute, ladder/coalescing behaviour, stinger timing, voice caps and a simulated 20-minute leak soak (1-208) |
| `node tools/test-ui-hud-qa.mjs` | HUD/market/shop integration for 8 heroes with a DOM mock; CSS-reading geometry at665 covers 844×390 /740×360 /390×844 /360×740, four action buttons and top HUD/timers with safe-area insets |
| `node tools/test-hero-specials-qa.mjs` | simulation/verification of 8 hero specials with DOM mock (1-2) |
| `node tools/test-qa-deep-audit.mjs` | regression suite for 3 critical hero fixes and global integrity (1-2) |
| `tools/stub-hooks.mjs` | node resolver hooks: stubs `three`, `world.js` (`laneX`), `curve.js`, `pickup-art.js`, `obstacle-art.js` (no-op drawing) so real obstacles/player/power-ups import headless (1-67) |

These are assertion scripts, not a test runner: they print `OK` / `FAIL` and set `process.exitCode` (e.g. check-patterns.mjs:41-44). Visual output is not tested; there are no browser-automation tests in `tools/`.

## 16 Conventions and limits

**Architecture**

- The event bus is the only cross-system channel (`events.js:1-6`). UI reads `game.state` and calls the game API; it never writes state (`game.js:1-2`).
- Systems implement optional `beforePlayer(dt)`, `update(dt)`, `reset()` and are run in registration order (`game.js:5-9, 215, 221, 255`).
- Extension hooks are plain objects: player (45-48), obstacles (149-160), chaser (47). Plug in by assignment; reaction wrappers chain the previous hook (`obstacles.js:9-16`, decoy.js:76-82).
- All tunables live in `CONFIG`; section owners add keys there (`config.js:1`).
- Pools are preallocated and reused: obstacles/coins/pickups (obstacles.js:136-143), fx particles/text (fx.js:6-12), vfxCore (vfxCore.js:451+), instanced art (obstacle-art.js:421-498).
- The generator is one seeded stream; extras must consume their roll unconditionally to keep tracks deterministic (`patterns.js:32`, `magnet.js:62-65`).
- Models are built once in `main.js`; skins are hidden children, not rebuilt (main.js:71-78). Iron Spider and Venom are also single instances (88, 96).
- UI strings are Turkish; code comments are mixed Turkish/English. Keep the local style.

**Known limits**

- `dt` is capped at 1/20 s; longer frames are not simulated (config.js:145, main.js:210).
- Collision processes at most one hit per frame (`obstacles.js:480-481`); grace periods are the escape hatch.
- The pattern generator assumes the speed curve in `game.js`; `tools/check-patterns.mjs` is the guard (patterns.js:64-76).
- Toon shading is a 3-step or soft ramp; no shadow maps (`lights.js:1-2`). Outlines are inverted hulls (toon.js:111-171).
- `prefers-reduced-motion` weakens shake/flash and removes speed lines (`fx.js:24-26`).
- localStorage is best-effort; private mode/broken JSON falls back to defaults (`shop.js:45-61`, `missions.js:110-134`).
- Audio is fully code-generated; the soundtrack is a sequenced synth in `music.js`, not a file (`audio.js:1-2`, `music.js:1-2`).
- Music enters the graph at the limiter, so the EFEKT toggle mutes SFX only and MÜZİK mutes music only (`audio.js:67`, §10).
- The music voice pool is sized by `navigator.hardwareConcurrency` (36 on ≤4 cores, else 44), so note density is device-dependent (`audio-logic.js:38`, `music.js:65`).
- `music.js` keeps its own 25 ms `setInterval` running for the life of the page; it no-ops while the context is not running (`music.js:66, 349`).
- Pickups without a `SOUNDS` key are silent; see §10.
- The market upgrade panel follows config key order; adding a key affects menu order and save validation (src/shop.js:12,54; src/ui.js:274). Four consumables and ten upgrades are built once; purchases repaint in place, opening resets SARF (src/ui.js:235,269,309; index.html:215; ui.css:582).
- `PLAN.md` §11.3-11.6 describes city/day-cycle/road-event roadmaps; this map only covers code that exists in `src/` (PLAN.md:213-266).
- Not mapped in this pass: `AGENTS.md`, `viewer.html`, `tasarim/11-1-ses-muzik.md`, `tasarim/proto/*`, and the exact line ranges of `pickup-art.js` intermediate builders (247-810 were skimmed in the earlier pass, not re-read here).

## 17 11.2 source verification addendum (2026-11-10)

This section is current code evidence, not implementation of the proposed 11.2 design.

| Correction / clarification | Verified source |
|---|---|
| Three costume-only skins (spider/gwen/mcu) retain common web zip, capacity3. Eight unique heroes replace web with a special; Raimi capacity2, cost1, others capacity1. A cartridge fills to the selected cap. | web.js:46–55,82–86,99–138; skillSpiderman2002.js:198–205 |
| Double action prioritizes a charged unique hero ability; otherwise Iron Spider. Task11 help now states the same rule; explicit h-iron always calls iron.activate. | main.js:120–126; index.html:229; ui.js:792 |
| Iron Spider duration upgrades ARE read: 12 s + level×0.5. Since 11.2 task 1 the level comes from `getUpgradeBonus('ironSpider')` (shop.js:97), which reads the load()-validated 0..20 band — the old unclamped raw JSON read is gone. | ironspider.js:117; shop.js:97 |
| Hero duration upgrade now reaches every delegated clock (11.2 task 1): web.js:109 adds `getUpgradeBonus('heroSpecial')`, Iron Man/Panther/Raimi `activate(dur)` set their own max/remaining (skillIronMan.js:201, skillBlackPanther.js:116, skillSpiderman2002.js:208), Kitty/Batman already received dur, Hulk/Cap/Miles use parent dur. Parent Raimi mirrors the delegated remaining AND max each frame (hero-specials.js:497-498); landing stays the authority. Raimi bought seconds hover as coast (skillSpiderman2002.js:259), anticipation/launch force fixed. | web.js:109,122-125; hero-specials.js:417,425,432,495-501; skillIronMan.js:201-210; skillBlackPanther.js:116-126; skillSpiderman2002.js:205-206,259 |
| Since 11.2 task 3, shop.start (`applyStartGrants`) grants a once-per-hero first-run gift (+1; eight whitelisted heroes only, costumes none) BEFORE a bank-preserving transfer: the bank is decremented by the amount actually moved up to the selected cap (Raimi 2 / hero 1 / costume 3), never cleared wholesale. Gift result on `state.heroGift` (cleared every start); claims persist in `spidey.gifts`, separate from `spidey.seen`; corrupt/blocked storage degrades to empty claims + in-page dedup. | shop.js:66,214–247; ui-onboarding.js:8,15–17,31–41; game.js:94–105,226–249 |
| Since 11.2 task 5 the h-web tap routes by truth state: ready calls tryActivate; empty shakes 180ms with ŞARJ YOK on the button; active/blocked do nothing. No empty caption after owner decision. | ui.js:681,686; ui-onboarding.js:28-56 |
| Since 11.2 task7 OYNA validates name and starts directly regardless of helpSeen; help stays optional. Original paintMissions and mission data remain intact. | src/ui.js:374,555; index.html:168; ui.css:148; tools/test-ui-hud-qa.mjs:554 |
| Since 11.2 task9 main owns game.setMenuView and reuses all eleven roots. Menu uses actual DOM band; old selection screen only previews in safe measured top space, otherwise skips until task10. FOV35, yaw envelope fit1.18, cached visible-mesh bounds, .08/.22 spin, .18s tween; transforms/visibility/FOV/viewport restored before intro. | src/main.js:219,221,274; src/camera.js:24,30,135; src/ui.js:169,548 |
| Since 11.2 task 4 the jet button draws `drawPowerIcon('ironSpider')` into its canvas; no `<img>`/PNG reference remains (the unused root file `ironman-icon.png` was not deleted). | index.html:146; ui.js jet canvas |
| 11.2 tasks10–12 retain eleven tokens and the optional comic. Owner decision removes district/event/row caption output and reserved title; optional hooks stay installed. Road events start automatically at generated zone entry; their HUD caption hooks remain silent. | src/ui.js:514; src/road-events.js:99; tools/test-ui-hud-qa.mjs:912 |

The duration values in §8 are nominal bases; since 11.2 task 1 every delegated hero clock and Iron Spider consume the bought level through `getUpgradeBonus` (shop.js:97), which reads the load()-validated 0..20 band rather than raw JSON. Raimi's §8 base is the measured phase sum (2.6 s), and its upgrade extends coast only. §8's generic recipe “use getEffectiveSkillDuration” remains the rule for new ground powers.


## 18 11.4 addendum (opus-11-4, 2026-11-16)

| File | Role | Key lines |
|---|---|---|
| `src/death-art.js` | 47 pooled gulp parts prewarmed at src/main.js:225, two meshes, 2008 toon + 276 colour triangles | 50 DeathArt, 92 acquire, 101 release, 133 update, 208+ full-width mouth lining with vertex alpha, 233 eyes in a centred face with constant pixel proportions |
| `src/cover-art.js` | 300×400 SVG album covers and matching Canvas portraits | COVER_ART, HEROES, COMPOSITION, coverArt, titleLines and 64 drawCoverPortrait |
| `src/share-card.js` | Daily Bugle front-page PNG from a sealed run | 9 drawShareCard (960×1200), 81 printShareCard (PNG URL and optional File in the tap) |
| `src/album.js` | + `heroes` map (issue → skin, whitelist, first recorded stays), `coverHero`, bridge `runs` and `covers()` (target priority 2) | 29, 75, bindRun return |
| `src/ui.js` | last page, cover album, daily Bugle and sharing | paintLastPage, openLastPage, paintAlbum, openAlbum, openCover, openDaily, startDaily, shareRun |
| `index.html` | last page, daily and album | #scr-over includes #share-preview with image, download and close. #scr-album contains #cover-dialog. Menu tiles b-album and b-daily open the respective screens |
| `src/audio.js` | 11.4 SOUNDS: venomLunge/venomGoo/venomWrap/jawSnap/gulp/horn/tap/fall/ding, lastPagePanel/burp/coverSlap; `closerVoices()` | 154 closerSound; 516– recipes |

Bus additions consumed: `coverUnlock` (ui collects per runId for the last page), `lastPagePanel`, `burp`, `coverSlap` (ui → audio), `newRecord` (audio shifts the cover fanfare 240 ms). Result fields added by `game.finalize`: `runsBefore`, `skin` (covers list feeds the target only, not stored).

## 19 Stage 14 addendum (opus-14-yaratici, 2026-11-30)

Ghost race, near-miss style and live Bugle pages. Progress and decisions: `tasarim/ilerleme-14-yaratici.md`.

| Where | What |
|---|---|
| `src/main.js:186-187` | `game.nearMiss` (system after obstacles) and `game.ghostRace` (system; bakes a second `createSpiderman()` at load, then drops it) |
| `src/game.js` | `mult.style` (near-miss combo) multiplies the distance score only: `scoreAcc += dd * scorePerMeter * multiplier * (1 + mult.style)`; reset in `_resetRun`; `state.multiplier`, the HUD and `multiplierPeak` never see it |
| `src/obstacles.js` `_addObstacle` | `o.nm = 0` (near-miss contact mark on pooled obstacles) |
| `src/city-life.js:185` | steam pool hidden while the ghost is visible: pays the ghost's draw call |
| `src/city.js:30, 621-663, 837-838` | live Bugle: load-time 512x256 canvas, `showLive` (at most every `CONFIG.city.liveEvery` s) paints slot G4 and sends only that rect with `renderer.copyTextureToTexture` (flipY row 0), next `CONFIG.city.liveBoards` boards take G4; km milestones, `ghostPassed`, first 5-combo `nearMiss`; `refreshBugle` repaints the ordinary G4 after a live run |
| `src/fx.js` WORDS + handlers | `fiuu`, `kil`, `vizz`, `ustuste`, `usta`, `gectin`; `nearMiss` (gap keeps its HOP!) and `ghostPassed` words through the existing 5-sprite pool; `showText` returns the slot, `s.calm` = reduced motion (no pop, no rise) |
| `src/audio.js` SOUNDS | `nearMiss` (whoosh + bell a tone higher per combo step, MIN_GAP 0.08) and `ghostPassed` |
| `src/ui.js` | `readRaceLink` on `ready` + `hashchange` (strips the hash, opens the daily page, stale/bad messages); `paintDaily` rival line `#dl-ghost`; last page `#lp-race` from `raceLine`; `dailyShareText(result, name, link)` sixth line with the race link; file share sends `text` when there is a link; preview button `#share-link`; HUD cue `#ghost-cue` painted from `game.ghostRace.cue` (outside the top HUD) |
| `index.html`, `ui.css` | `#ghost-cue` (bottom left above the gift note, pointer-events none), `#dl-ghost`, `#lp-race`, `#share-link` |
| `src/config.js` | `ghost`, `nearMiss`, `city.liveEvery`, `city.liveBoards` |
| `tools/test-ghost-nearmiss.mjs` | codec round trip, 30/60 fps, decimation, hostile/garbled/stale links, storage defaults, near-miss window/combo; imported by `tools/test-skills.mjs` after test-audio |
| `tools/test-skills.mjs` news block | 14 live Bugle checks (km page, liveEvery limit, three G4 boards, one style page, ordinary G4 back) |

New bus events: `nearMiss { type, combo, side, x }` (near-miss.js -> fx, audio, city), `ghostPassed { name, own, distance }` (ghost-race.js -> fx, audio, city). New save key: `spidey.ghost.v1` `{ v: 1, own, friend }` (today only; missing or garbled loads empty). URL: `#g=<base64url>` on the Pages URL.

## 20 Stage 15 addendum (opus-15-kod, 2026-11-30)

Midtown/Dawn facades: five New York archetypes, base/shaft/crown, sky sheen. Design `tasarim/15-binalar.md`, progress `tasarim/ilerleme-15-kod.md`.

| Where | What |
|---|---|
| `src/city-tex.js:58-618` | painters of the 2048x1024 day + 1024x512 glow atlas (8x4 cells, one bay x one floor), alpha = class mask (wall 255 / trim 170 / glass 85; glow 255 switchable, 128 always on); `paintFacadePixels(opts, canvas, scale)` returns RGBA bytes; `roleRows()` = uRoleA/B/C rows (type index B0 W1 D2 L3 G4 party5) |
| `src/city-tex.js:985` | `facadeHook2(U)`: aBld = (type, floors incl. ground (99 = no crown), integer seed, door bay or -9) in flat varyings; ground = shop/door, top = crown, every n-th = band, else hashed shaft; mirrored chunks mirror the cell; `textureGrad`; glass mixes the skyline `uTop`/`uHorizon` |
| `src/city.js:98-490` | builder keeps the stage-14 rng call order (anchors/footprints sha256 4d400480... asserted in test-skills); `ctx.r2 = mulberry32(15015 + 104729 i)` picks archetype/palette/door/seeds; neighbours never share an archetype (two towers differ in colour); buildings carry `type`, `pal` |
| `src/city.js:628-680` | two DataTextures in `textures` (warm-up uploads them); skyline built before the facade materials; `U15` shares `U.uWinOn`; Chinatown/Neon keep `facadeHook` on the new geometry (uv 1 unit = 1 bay / 1 floor) |
| `src/city-chinatown.js:59` | facade banners hang 0.4 m out (was 0.1) so the new storefront ledges / piers / loft columns do not cut them |
| `src/config.js:594` | `city.facade = { pal, crown, light }`: the owner's choice is a one-line change |
| `tasarim/proto/15-binalar*.{html,js,mjs}` | phone prototype imports src/ (no copy); RENK/TAÇ repaint into the game's DataTextures and rebuild variants with `buildVariant`; ÖNCE/SONRA removed (the old Midtown painters are deleted) |
| `tools/test-skills.mjs` | 15 block after the 12 chunks: fingerprint, RENK/TAÇ independence, neighbour rule, FRAG_MAP mirror over every facade quad, triangles <= 3430 + 400 (worst crown B 3784, +4602 for 13 segments), +6 990 507 texture bytes into the stage bound; Midtown hook uniforms/varyings; circles >= 6 px for all 27 choices |

## 21 Stage 19 addendum (opus-19-ag-kuklasi, 2026-12-07)

Ağ Kuklası rework. Progress and decisions: `tasarim/ilerleme-19-ag-kuklasi.md`.

| Where | What |
|---|---|
| `src/powerups/decoy.js` | towed cocoon (spin -> tow -> left), bait on the first run-ending hit: `game.halted`, hero override `dazed`/`dazedUp`, road cleared + coins in the shot paid, `cameraRig.setShot` front shot (instant comic cuts in and out, never a blend), Venom via `chaser.clipPose` (mode `bait`), `obstacles.grace`, `game.speedOverride` ramp; SpiderInk tow line, silk wrap, shreds, dizzy spiders, Venom's "?" |
| `src/chaser.js:239` | `mode === 'bait'`: update returns (decoy owns him) |
| `src/models/venom.js` | poses `chomp` (bite + dog shake, model `.shake`) and `huh` |
| `src/models/spiderman.js` | poses `dazed` (sitting, head lolling) and `dazedUp`; `DAZED_SIT`/`DAZED_STAND` |
| `src/pickup-art.js` | `createDecoyCocoon()` replaces the box doll (`createDecoyDummy` and its geometries deleted) |
| `src/fx.js` | WORDS `ham` (+0.79 MB canvas), decoy handlers, `headY` lowered while dazed |
| `src/audio.js` | SOUNDS `decoyUse`, `decoyBite`, `decoyFake` |
| `tools/test-decoy.mjs` | 52 checks: forgiven crash/gap/catch, beats, shot, clear + grace, ramp, second crash kills, pause/restart, reduced motion |
