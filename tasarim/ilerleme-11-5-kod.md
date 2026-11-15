# Stage 11.5 coding handoff — tasks 8–15

## Retained scope
Tasks 1–7 remain: row config/colliders/art, sense, generator zones/C1–C14,
pure rows/rewards, manual Venom. Prior fixes remain: explicit Cap pit exemption
and 0.1 s pit-only exit grace; deck-level Iron Spider sparks; no per-frame slam
payload allocation; chained decoy/catch hooks. District/home tables unchanged.
Historical tasks8–10 checks below kept as evidence. Events are ON after task13;
11.2 owns all event UI. No character locks, dependencies or commits added.

## Initial checks / blockers
- FIXED: tools/test-skills.mjs:1631 rejected CRLF despite correct city disposal.
  Accept LF/CRLF, requiring the same dayCycle.update(0) statement. No runtime change.
- Initial patterns, quality and audio passed.
- NOT DONE: tools/test-ui-hud-qa.mjs:4 imports absent Node package `three`.
  ERR_MODULE_NOT_FOUND; index.html:33 provides it by browser import map only.
  Fetch of that same version is also blocked by network EACCES. No test weakened.
- NOT DONE: browser/GPU/phone QA and renderer.info/frame-time measurements.
- Beyin context/receipt attempted; specified Python executable denied by environment.
  No successful receipt or vault fact claimed.

## Task 8 — implemented; visual QA pending
Touched: src/event-art.js, src/road-events.js, src/main.js, src/config.js,
tools/test-skills.mjs, HARITA.md and this file.
- DONE src/event-art.js:8: M4 128×512 texture, stripes, 6 px edges, all chevrons,
  repeat 1×4, subdivided shared base/fill geometries and six independent materials.
- DONE src/event-art.js:25: exact positions, render orders, polygon offsets,
  pulse/fill, 0.06 s flash, dt texture flow, 0.25 s intro at opacity 0.3.
- DONE src/event-art.js:76: M5 four TubeShape(16,8), exact shared GLOSS, 0.03 ink
  outlines, preallocated A/B/blended controls, CatmullRom samples and radii.
- DONE src/event-art.js:57: every idle/rear/slam control point, sway and side value.
- DONE src/road-events.js:172: staggered growth, smooth rear, accelerating slam,
  1.2 thickness, 0.25 s hold, 0.3 s retract, final shrink; warning fill and tip agree.
- DONE src/road-events.js:61: Venom poses, exact 1.6 dolly, 0.25/0.5 s opening shake
  and owned camera cleanup (src/road-events.js:186).
- DONE src/main.js:164: build once, add hidden, inject art; whole-scene warm-up;
  director imports no art module. Optional calls allow headless execution.
- DONE tools/test-skills.mjs:2753: fill/flash/slam/retract, pause timers/vertices,
  normal/reset camera restore, wall/Raimi takeover; task-7 asserts retained.
- NOT DONE: visual checker at 1.5 km/top speed, portrait/landscape, straight/curve,
  player/lane occlusion, clean lane, chevron direction and Q8 framing need rendering.
- NOT DONE: B.3 early reward at 8.8 s conflicts with S.2 reward+end and task-7 full
  timer at completion (tools/test-skills.mjs:2718). Source conflict is
  tasarim/11-5-olaylar.md:105/112 versus :163/:275. S.2 payment at 10 s retained;
  8.8 s closing pose implemented. No duplicate or aborted payment.

## Kendi kararlarım
- 2026-11-14 yüksek Venom kamerası: mevcut 1.6 m dolly korunur, kameranın Y'sine
  9.40 m eklenir; bakış hedefi aynı kalır. Ek yükseklik aşağı eğimi kendiliğinden
  artırır: 390×844'te yaklaşık 38.70°, 844×390'da 39.89° (yataydan aşağı).
  Zemindeki kamera yüksekliği sırasıyla 14.105 / 12.731 m; zıplama takibi buna
  mevcut jumpFollow kadar eklenir. Ayrı kamera sahibi veya sabit shot eklenmez.
- Eşik ölçümü: gerçek M4/M5, Venom ve oyuncu mesh köşeleri, normal boyunca
  genişletilen ink hull'ları ve curved-world shader ofseti projekte edildi.
  60 Hz uyarı kareleri, üç oyuncu şeridi, zemin/1.5 m zıplama tepesi, iki ekran
  oranı ve ±1/220 m en dar viraj kontrol edildi. Düz yolda eşik ~7.73 m;
  belirleyici viraj/kenar şerit taraması eşiği [8.16504, 8.16797] m aralığına
  daralttı. Üst sınır ×1.15 = 9.39316 m; santimetreye yukarı yuvarlama 9.40 m.
  Daha küçük yükseltmelerde en az bir uyarı merkezi tendril ekran kutusuna girer.
  Bu ölçüt kutuları kullanır; yalnızca görünür üçgen/raycast örtüşmesiyle gevşetilmez.
- Nihai headless tarama (seed11507, 20000 m, tüm uyarı kareleri): uyarı merkezi ile
  en yakın Venom/tendril ekran kutusu arası en az 20.836 px / 12.748 px;
  oyuncunun ekran kenarına payı en az 86.300 px / 62.669 px (portre / yatay).
  En büyük tendril ekran alanı bu taramada olayın 3.4333 saniyesinde yakalandı.
  Tam projeksiyon/assert: tools/test-skills.mjs:627; GPU/telefon çizimi ölçülmedi.
- Task15: report the exact recipes' full atlas memory, including three stickers
  and mipmaps; preserve all required art and flag E's conflicting <1.5MB sublimit.
- Task15: use PLAN.md for local measurement notes; external vault access is
  denied and device measurements cannot be inferred from static resource counts.
- Task14: D.4 gives sound identities, not oscillator values; reuse adjacent
  jump/land/crash/Venom/gong voices for boing/thunk/boom/roar/clang, and the
  existing pentatonic coin pitches for dodge ticks and short/clean fanfares.
- Task14: bombBlast MIN_GAP0.12 coalesces a row; eventDodge0.08 prevents same-frame
  ticks without losing normally spaced event dodges. Ladder resets at eventStart.
- Task14: tension is active when eventKind is set OR an existing near chase is
  active; ending a survived event must not silence the remaining chase.
- Task13: queue one horizon zone, consume once at entry, including a skipped
  flight/special/near-chaser crossing; chain the prior onEventZone subscriber.
- Task13: event icon reuses burstShape's adjacent 12-point geometry and icon
  typography, with D.5's exact red/yellow and x+; no new UI markup.
- Task11: M7.5's positive vx*0.12 roll wins over C.3's negative sign (M recipe priority).
- Task12: unspecified WORDS widths use adjacent effects' 0.22 (hop), 0.3
  (cank/gum) and showText's existing 0.8s lifetime.
- Task12: same FX time and target z identify the first simultaneous blast of a row;
  bombBlast payload stays exactly D.4's position/lane, with no extra row id.
- Task12: move opening Venom shake from the director to M8's eventStart listener
  so it fires once and respects the existing reduced-motion factor.
- Task 8: four fixed whip slots alternate on each side so hold/retract can overlap rear.
- Task 8: slam blend occupies the final slamTime of warning; tip/fill arrive together.
- Task 8: final shrink occupies the last 0.3 s before hiding the event art.
- Task 8: preserve wall/Raimi camera takeover using owner state and live dolly target.
- Reward conflict above: retain S.2 and completed task-7 payment semantics.
- Task 9: preallocate eight row records and eight bomb records; recycle finished slots.
- Task 9: reserve blastBehind plus this frame's travel before the early zone boundary,
  so a legal last toss has time to resolve its whole collision window before eventEnd.
- Task 9: when the model is absent use the exact (aimX,3.5,-13) station for toss origin.
- Task 10: share the authored pumpkin face path between bomb and marker textures.
- Task 10: prime TubeShape at load so its first bounding sphere allocation is also
  behind the loader; return each mesh hidden afterward.
- Task 10: main primes all eight instances during existing warm-up, explicitly
  uploads all three maps, then restores zero counts before display.
- Task 10: process blast emits before row hits, so a catch cannot swallow bombBlast.

## Sahip kararı 2026-11-14: Venom hamlesinde yüksek kamera

Sahip, kolların tarzını koruyarak tehlikeli şeritleri üstten görmek istedi.
Yalnız Venom'un ilk şerit flicker uyarısıyla mevcut dolly sahibi 0.35 s smoothstep
ile yükselir, olay boyunca tutar; bitiş/iptalde 0.5 s smoothstep ile tam normal
koşu pozuna döner (src/road-events.js:76,196; src/camera.js:182,267,315).
Menü/restart snap yüksekliği anında sıfırlar; ölüm aynı dönüş yolunu kullanır.
Pause kamera/olay saatini dondurur, resume kaldığı yerden tamamlar. Wall/Raimi
devralması hedeflerini korur ve Venom yüksekliğini 0.5 s içinde temizler.
Tendril/Venom, uyarı görselleri, olay süreleri ve Goblin kamerası değişmedi.
Seçilen değerler ve ölçüm gerekçesi yukarıdaki Kendi kararlarım bölümündedir.
Kontrol kapısı: test-skills OK2979403; HUD17/17; hero22/22; deep119/119;
quality, değiştirilmemiş check-patterns (>=0.4s) ve audio geçti. Değişen dört
JS/MJS için node --check ve git diff --check geçti. Commit/arka plan işi yok.

## Section G
- Q1: YES: toon.js:373-384 passes the radius+offset sphere point to deform and
  permits scaling; radius=1, offset=0.006 and M7.2's complete deformation used.
- Q2: YES: fx.js:527 showText(key,x,y,z,widthFrac,life=0.8,scroll=true,
  wobble=false,spin=false); existing hop/cank/gum WORDS are reused.
- Q3: YES: wall.js:105/134 and skillSpiderman2002.js:182/333 also setDolly.
  _calm refuses them at entry; mid-event takeover abort preserves camera (tested).
- Q4: YES: test-skills registers stub-hooks; rowHarness drives real Player/Obstacles/
  Chaser. Task 9 uses only Vector3, covered by the same stub; art stays optional.
- Q5: NO: sliding Cap can be 0.22 m; prior authorized D6 repair explicitly exempts
  active Cap from pits and adds pit-only exit grace. obstacles.js:457 and
  hero-specials.js:675; real collider regression retained. No geometry retuning here.
- Q6: YES: shop.js banks state.coins at gameover; event reward silently adds run coins.
- Q7: NOT VERIFIED on GPU (prior task-3 visual QA remains pending).
- Q8: NOT VERIFIED in portrait; exact recipe controls retained; tune values require
  visual evidence. Task11 model/movement is implemented, but no phone/GPU render
  was observed here; Q8's visibility answer cannot be claimed from the code alone.
- Q9: YES after task14: audio.js:596 bombBlast MIN_GAP0.12 emits one boom for
  simultaneous bombs; eventDodge0.08 handles ticks, actual cadence is >=0.68s.
  test-audio.mjs:208 covers same-frame/next-window, rising/reset ladder and caps.
- Q10: prior task-3 acceptance/visual QA pending; no gate retuning in this run.

## Checks after task 8
- test-skills: OK 1694537 checks.
- check-patterns: OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds × 38424 m, minimum 0.45 s, rows 1.4/km, zones 0.5/km.
- check-quality: OK: adaptive resolution.
- test-audio: OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36).
- test-ui-hud-qa: BLOCKED as above; final output line Node.js v24.22.1.
- node --check: event-art.js, road-events.js, main.js, config.js, test-skills.mjs passed.
- Computed city bound 123 calls / 176862 triangles / 43515896 texture bytes.
  Venom adds <=12 / 2060 / 349526 with mipmaps; conservative sum
  <=135 / 178922 / 43865422 versus 150 / 250000 / 60000000. Not phone measurements.

## Task 9 — implemented; reward timing conflict above
Touched src/road-events.js, tools/test-skills.mjs, HARITA.md and this file.
- DONE src/road-events.js:54: real kind parameter; guard accepts only Venom/Goblin;
  begin, own duration/update dispatch and conditional hunt teardown changed together.
- DONE src/road-events.js:192: C.3 safePrev/lastD/nextToss schedule, aim/nextRow,
  max(lead, previous D + speed*warn), exact toss interval and end-of-toss cutoff.
- DONE src/road-events.js:194: eight-bomb pool, flight/land/blast lifecycle and
  discrete position snapshots; row collision window, one hit/dodge per row, sense.
- DONE src/road-events.js:251: wait until rows resolve, own Goblin outro/end;
  model calls guarded. Goblin start/end never performs Venom hunt/teardown.
- DONE tools/test-skills.mjs:2799: every row has a safe lane; :2800 full lead;
  :2801 D spacing >= speed*warn-0.5, at 3000/20000/300000000 m.
- DONE tools/test-skills.mjs:2786: first row hit stumbles and chaser near; :2788
  second hit inside nearTime catches, no reward.
- DONE tools/test-skills.mjs:2793: nearest live row strategy has no hits; dodge
  count equals rows and reward equals rows*6+30.
- DONE tools/test-skills.mjs:2797: never more than eight live bombs, including
  forced distance 300000000 deep into endless difficulty.
- DONE tools/test-skills.mjs:2809: sense on without input has no hit.
- DONE tools/test-skills.mjs:2834: no toss beyond early boundary; :2835 every
  tossed row dodged/resolved before normal early eventEnd.
- DONE tools/test-skills.mjs:2814: pause freezes rows/flight/schedule and preserves
  deterministic tosses; :2819 restart clears rows/bombs/bonus/spare/hunt;
  :2828 special/halt/menu/gameover abort without reward and release the pools.
- DONE tools/test-skills.mjs:2840: independent Goblin duration; no Venom timer reuse.
- NOT DONE: C.3 reward-at-outro timing has the same S.2/task-7 conflict recorded for
  task 8; payment remains at event completion. Model movement belongs to task 11.

## Checks after task 9
- test-skills: OK 1694834 checks.
- check-patterns: OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds × 38424 m; minimum 0.45 s; rows 1.4/km; zones 0.5/km.
- check-quality: OK: adaptive resolution.
- test-audio: OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36).
- test-ui-hud-qa: same missing Node three blocker, final line Node.js v24.22.1.
- node --check road-events.js and test-skills.mjs passed. Task 9 adds no render resources.
- Beyin receipt task9-20261114-02 attempted; Python Access is denied, as task 8.

## Task 10 — implemented; phone checker pending
Touched src/event-art.js, src/road-events.js, src/main.js, tools/test-skills.mjs,
HARITA.md and this file. No other design file edited.
- DONE src/event-art.js:137: M6 sphere r0.28/16×10, y×0.85, exact cone stem,
  constant green UV, merged indexed geometry, 256×128 rib/ink/carved-face atlas,
  exact emissive soft toon and 0.03 ink outline; eight dynamic instances.
- DONE src/event-art.js:114: both exact eye triangles and all 12 mouth vertices,
  yellow fill/3 px ink, green corner texel; face reused at exact marker transform.
- DONE src/event-art.js:164: 2×2 ring plane, 256² transparent map, radius92 fill,
  radius104/22 px orange and dashed ink ring, [28,22] dash, 1.6× pumpkin icon;
  exact depth offset/renderOrder; y0.085, rotation time*2 and breathing formula.
- DONE src/event-art.js:187: radius0.18/height7/10-segment open column at y3.5,
  orange additive material, opacity0.35, double-sided/no fog/no depth write;
  exact horizontal breathing scale, eight instances.
- DONE src/road-events.js:259: fixed toss origin without model, complete 0.45 s
  arc with 2.2*4u(1-u), 9 rad/s flight spin, y0.3/zero spin on deck, exact
  closeness pulse, immediate markers/columns, all three hidden at blast threshold.
- DONE src/main.js:164/245: all factories at load, hidden scene objects, injected
  optional art, explicit maps and eight-instance warm-up then zero counts restored.
- DONE tools/test-skills.mjs:2504: actual builder recipe/texture/transform tests,
  outlined instance count sync and no construction during updates;
  :2843 real director trajectory/spin/target/pause/blast/restart/no-art checks.
- DONE tools/test-skills.mjs:2765: same-run second Venom clears stale whip poses.
- NOT DONE: M6 phone checker: ring/column readability from 60 m at 39 m/s,
  clearly clean third lane and player-facing carved face require rendering.

## Checks after task 10 / final state
- node tools/test-skills.mjs -> OK 1694923 checks.
- node tools/check-patterns.mjs -> OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds × 38424 m; minimum 0.45 s; rows 1.4/km; zones 0.5/km; checker unchanged.
- node tools/check-quality.mjs -> OK: adaptive resolution.
- node tools/test-audio.mjs -> OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36).
- node tools/test-ui-hud-qa.mjs -> ERR_MODULE_NOT_FOUND (three); last line Node.js v24.22.1.
  Same initial dependency/network blocker; no false pass or substituted test.
- node --check passed every touched JS/MJS: src/config.js, src/event-art.js,
  src/road-events.js, src/main.js, tools/test-skills.mjs. git diff --check passed.
- Computed conservative combined bound: 135 calls / 181902 triangles /
  44389710 texture bytes, versus 150 / 250000 / 60000000. Venom adds <=12 calls /
  2060 triangles; Goblin art through task10 adds <=4 calls / 5040 triangles.
  All three new maps with mipmaps <=873814 bytes (<1.5 MB). Actual renderer calls,
  smoothed frame time, adaptive ratio and device memory remain unmeasured.
- No scratch files, new dependencies, commits, subagents or background workers.

## Current run — baseline / task 11
- Baseline: skills OK 1694923 checks; patterns/quality/audio pass. HUD QA again
  fails at tools/test-ui-hud-qa.mjs:4 (Node cannot resolve three). Fetching the
  existing browser version from index.html:33 failed: network connection denied.
  NOT DONE: repair this environment dependency; no tests substituted or weakened.
- Beyin context and receipt stage115-baseline-20261114-01 attempted; configured
  Python executable returns Access is denied. No successful vault write claimed.

### Task 11 checklist
Touched src/models/goblin.js, src/road-events.js, src/main.js,
tools/test-skills.mjs, HARITA.md and this progress file.
- DONE src/models/goblin.js:8: M7.1 paint/blob/put/fuse/cap/cone; vertex colours
  survive mergeGeometries; exact VINYL/FACE/FLAME and outline recipes.
- DONE src/models/goblin.js:49: M7.2 full hierarchy: glider/nose/both eight-point
  wings/thrusters/stirrups, both flames, shared pre-bent legs/boots/toes, tunic with
  six scallops/belt/satchel/flap, shared arms/mitts, hand/held outlined bomb,
  skull/ears/hood/peak, face patch, moving hood tail. No overview simplifications.
- DONE src/models/goblin.js:27: 512x384 face with mirrored eyes/brows/nostrils,
  grin/clip/nine teeth lines/corners/chin; texture exposed for warm-up.
- DONE src/models/goblin.js:106: M7.3 all four poses, 0.12 blend, repeated throw,
  0.35/0.8 return clocks, held bomb visibility. M7.4 flame/tail formulas and pools.
- DONE src/road-events.js:271: M7.5 exact cubic swoop/turn/roll, station damping,
  clean spinning exit and hit laughing climb; shadow follows at y0.08.
- DONE src/main.js:167: construct hidden once, shadow radius0.9/opacity0.5,
  optional director injection, face texture in warm-up. Director imports no art.
- DONE tools/test-skills.mjs:2630: recipe/pose/pooling/resource self-check;
  real director M7 flight block: hand origin, pause, exit and cleanup at3000/20000m.
- NOT DONE: task11 browser checker at 3km/top speed, portrait/landscape and M7
  Look at/Q8. No GPU/phone readings; framing/face readability/outline cracks are
  not established by headless recipe checks. viewer.html has a fixed registry
  without Goblin; its conditional model-name checker cannot select this model.

### Checks after task 11
- test-skills: OK 1694999 checks.
- check-patterns: OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds x38424 m, minimum0.45 s; rows1.4/km; zones0.5/km.
- check-quality: OK: adaptive resolution.
- test-audio: OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36).
- test-ui-hud-qa: ERR_MODULE_NOT_FOUND three; last line Node.js v24.22.1.
- node --check src/models/goblin.js, src/road-events.js, src/main.js,
  tools/test-skills.mjs and git diff --check pass.
- M7 computed: 21 calls /16134 triangles /1048576 mipmapped face bytes.
  Conservative city+Goblin+bombs: 148 calls /198036 triangles /45438286 texture
  bytes, below150/250000/60000000. Computed bounds, not device readings.

### Task 12 checklist
Touched src/fx.js, src/vfxCore.js, src/road-events.js (remove duplicate unscaled
opening shake), tools/test-skills.mjs, HARITA.md and this file.
- DONE src/fx.js:674: rowPass gap HOP at exact point; gate five specified sparks;
  girder edgeLines0.8 then0 after0.25 FX seconds; gapPatch CANK and16 sparks.
- DONE src/fx.js:684: strikeSlam per-lane8 chunks/6 puffs/full ground ring,
  one shake and one exact-position slak; strikeHit hitStop/impact/white flash.
- DONE src/fx.js:698: eventDodge4 gold sparks; bombLand3 scrolling puffs;
  each bombBlast glow/10 chunks/6 puffs/shake, first of row only BOOM.
- DONE src/fx.js:708: eventStart venom shake; goblin green flash and HA HA HA
  at1.5 FX seconds; eventReward30/16 sparks and both clean punchlines.
- DONE src/fx.js:722/1490: delay clocks freeze in paused mode; abort cancels HAHA;
  restart/menu clears pending blip/cackle. Existing SHAKE_K/FLASH_K retained.
- DONE src/vfxCore.js:100: three exact STICKERS text/colours, built into
  existing load-time textures/warm-up list; existing three sticker slots reused.
- DONE tools/test-skills.mjs:2704: production M8 callbacks executed once each;
  delayed timing/abort and first-bomb-only asserts; conservative simultaneous
  blast+reward lifetime peaks chunks40/72,puffs18/56,sparks34/96 (no pool increase).
- NOT DONE: browser checker of every effect and phone reduced-motion appearance;
  headless checks do not establish visual legibility.

### Checks after task 12
- test-skills: OK 1695040 checks.
- check-patterns: OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds x38424m; minimum0.45s; rows1.4/km; zones0.5/km.
- check-quality: OK: adaptive resolution.
- test-audio: OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36).
- test-ui-hud-qa: unchanged ERR_MODULE_NOT_FOUND three; last line Node.js v24.22.1.
- node --check fx.js/vfxCore.js/road-events.js/test-skills.mjs passes.
- Same148 calls /198036 triangles computed bound; three new mipmapped stickers
  add524288 bytes ->45962574 texture bytes. No new meshes or particle capacity.

### Task 13 checklist (manager UI boundary applied)
Touched src/road-events.js, src/pickup-art.js, src/missions.js,
tools/test-skills.mjs, HARITA.md and this file.
- DONE src/road-events.js:25: chained onEventZone records generated descriptors;
  :99 entry crossing consumes the zone once and applies calm/away guards;
  original d/len retained. Patterns/ROW_HOME/district tables unchanged.
- DONE src/pickup-art.js:838: event power icon, red/yellow comic burst with x+.
- DONE src/missions.js:42: all six exact D.6 ids/text/base/growth/max, no onerun;
  :190 typed rowPass/eventDodge/eventEnd counting. Clean requires !aborted.
  Existing stale-save migration keeps earned set/level. No character/save changes.
- DONE src/road-events.js:85/97/169/221/337/352 and obstacles.js:346/350:
  D.4 eventStart{kind,duration}, eventEnd{kind,clean,hits,dodged,aborted},
  eventReward{kind,coins,mult,clean,position}, eventDodge{kind,position},
  rowPass{type,position}, rowWarn{type,open?,position}, eventBonusOff{}.
  Other D.4 strike/toss/land/blast events retained with original payloads.
- DONE tools/test-skills.mjs:535: every new goal <=max for sets1..80;
  gap rowPass bumps only gapJump; every typed listener checked;
  eventEnd clean:false or aborted:true cannot bump eventClean; progress survives run.
- DONE tools/test-skills.mjs:3069: real generated Venom/Goblin zones cross through
  Obstacles; no horizon start; both begin once, preserve bounds, skip swinging;
  skipped zones never start late; chained subscriber retained. Payload keys checked.
- DONE: menu mission card markup stays exactly as it is; src/ui.js/ui.css/
  index.html untouched in this run.
- NOT DONE: captions/banners/ev-caption/h-event implementation — owned by 11.2.
- NOT DONE: caption shown once / spidey.seen reload and malformed-value assert — owned by 11.2.
- NOT DONE: #h-event follows eventBonusTime UI assert — owned by 11.2.
- NOT DONE: full browser run >3.5km, banner/toast queue and 360x740 gauge fit —
  owned by 11.2 for UI; phone run verification pending.

### Checks after task 13
- test-skills: OK 1695572 checks.
- check-patterns: OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds x38424m; minimum0.45s; rows1.4/km; zones0.5/km. Checker unchanged.
- check-quality: OK: adaptive resolution.
- test-audio: OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36).
- test-ui-hud-qa: unchanged ERR_MODULE_NOT_FOUND three; last line Node.js v24.22.1.
- node --check road-events.js/pickup-art.js/missions.js/test-skills.mjs passes.
- Render bound unchanged:148 calls /198036 triangles /45962574 texture bytes.

### Task 14 checklist
Touched audio modules src/audio.js, src/music.js, tools/test-audio.mjs,
HARITA.md and this file; no game-code changes for this task.
- DONE src/audio.js:309: rowWarn gap two-tone klaxon, gate bell/ratchet,
  girder two honks/creak; rowPass whoosh/heavier girder; gapPatch steel clang.
- DONE src/audio.js:327: eventStart Venom roar or Goblin cackle/jet;
  strikeWarn rising hiss lasts supplied warn (long cached buffer loops);
  strikeSlam crack/thud; strikeHit uses existing stumble, no duplicate sound.
- DONE src/audio.js:341: goblinToss boing/giggle; bombLand thunk; bombBlast
  throttled boom; eventDodge rising pentatonic soft tick reset per event;
  eventReward fanfare, clean longer; eventBonusOff soft down-chime.
- DONE src/audio.js:643: register each under its event's own SOUNDS key so
  existing auto-subscription applies all mute/gesture/hidden/pause/voice guards.
- DONE src/music.js:424/477: tension follows eventKind, also retaining existing
  near-chase tension; clean end clears, survived near chase stays, muted music
  still tracks state. eventEnd sound-column requirement is tension off.
- DONE tools/test-audio.mjs:190: all new keys produce/release voices, warning
  duration, same-frame boom throttle, eight rising dodge notes/reset, clean
  fanfare length, state-driven tension, pause/mute; event burst overlap included
  throughout 20-minute source/node-leak soak. Caps24 SFX/44 music retained.
- NOT DONE: phone speaker/headphone listening balance and browser audio QA.

### Checks after task 14
- test-skills: OK 1695572 checks.
- check-patterns: OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds x38424m; minimum0.45s; rows1.4/km; zones0.5/km.
- check-quality: OK: adaptive resolution.
- test-audio: OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35).
- test-ui-hud-qa: unchanged ERR_MODULE_NOT_FOUND three; last line Node.js v24.22.1.
- node --check audio.js/music.js/test-audio.mjs passes.
- Render bound unchanged:148 calls /198036 triangles /45962574 texture bytes.
- Receipts for tasks11/12/13 attempted after their checks: every call blocked by
  the configured Python executable's Access is denied; no vault source assumed.

### Task 15 checklist — map done, device measurements NOT DONE
Touched PLAN.md, HARITA.md, tools/test-skills.mjs and this file.
- DONE tasarim/HARITA.md:25: RoadEvents automatic entry and manual API;
  new models/goblin.js file, M7 factory/poses, M8 FX, D.4 bus payloads/listeners,
  mission pool/counting, sound hooks, event state fields, mult.event and CONFIG
  events/rows/owner-budget entries mapped. Existing district/home rows retained.
- DONE tasarim/HARITA.md:586: spidey.seen contract mapped explicitly as owned
  by11.2, with shape/ids/broken-value fallback; no claim that it exists in11.5.
- DONE PLAN.md:266: E measurement notes, full computed resource totals, budget
  conflict and six required phone scenes recorded, with no fabricated readings.
- DONE tools/test-skills.mjs:2759: full M4-M8 plus existing city bound asserts
  148 calls /198036 triangles /45962574 texture bytes vs150/250000/60000000.
  M7 alone21/16134/1048576; no new FX mesh slots or capacities.
- NOT DONE: E before/after renderer.info.render.calls, smoothed frame time,
  actual triangles/memory and adaptive pixel ratio on iPhone11+: no test phone
  or browser/GPU run was observed. Applies to busiest normal block, gap, gate,
  girder, Venom and Goblin. Static assertions are not substitute measurements.
- NOT DONE: E's "new texture memory <1.5MB" (11-5-gorevler.md:35) conflicts with
  complete M4/M6/M7/M8 atlases (11-5-modeller.md:303,375 and M4/M6 sizes).
  Raw new atlas bytes1835008; mipmapped <=2446678. Event maps+face alone are
  1441792 raw; three required stickers add393216 raw. No recipe was reduced,
  atlas removed or existing test weakened to hide this conflict.
- NOT DONE: vault receipt/source update: configured Python execution is denied.
  PLAN.md local notes serve the authorized in-worktree handoff instead.
  Receipt attempts stage115-task14-20261114-05 and stage115-task15-20261114-06
  also returned Access is denied; no receipt was successfully stored this run.

### Checks after task 15 / final state
- node tools/test-skills.mjs -> OK 1695575 checks.
- node tools/check-patterns.mjs -> OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.
  150 seeds x38424m; actual per-minute minimum0.45s; rows1.4/km; zones0.5/km.
- node tools/check-quality.mjs -> OK: adaptive resolution.
- node tools/test-audio.mjs -> OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35).
- node tools/test-ui-hud-qa.mjs -> ERR_MODULE_NOT_FOUND three, last line Node.js v24.22.1.
  Same baseline blocker, not a passing test. tools/test-ui-hud-qa.mjs:4 imports
  absent Node dependency; browser uses index.html:33 CDN. Network fetch also failed.
- node --check passes all13 dirty JS/MJS files, including prior-run config/art:
  config.js,event-art.js,models/goblin.js,main.js,road-events.js,fx.js,vfxCore.js,
  pickup-art.js,missions.js,audio.js,music.js,test-skills.mjs,test-audio.mjs.
- git diff --check passes. Branch11-5-olaylar retained; no commits, new libraries,
  scratch files, agents or background jobs. No src/ui.js/ui.css/index.html,
  src/patterns.js or tools/check-patterns.mjs diff; 11.2 UI boundary preserved.

## Next coder / remaining work
Tasks11/12/14 implementation and task13's non-UI scope are done. Task15 map and
local measurement notes done; phone measurements and visual/listening QA remain
NOT DONE. Events are ON at generated zone entry. Do not infer device completion
from the headless checks or the computed148-call upper bound.
Task13 UI is owned by 11.2: do not touch src/ui.js/ui.css/index.html or menu
mission card markup; captions, banners, h-event and two UI asserts remain NOT DONE.
Keep ROW_HOME/district event-kind generation unchanged when task13 connects zones.
All art uses director dt; pause/hit-stop freeze it. Human phone QA: 360×740 and
landscape, straight/curve, start/39 m/s; Venom/player framing, warning/impact sync,
two dangerous lanes and one clean lane, pause mid-whip/flight and camera restoration.
Reward timing conflict and HUD dependency blocker above remain explicit open items.
