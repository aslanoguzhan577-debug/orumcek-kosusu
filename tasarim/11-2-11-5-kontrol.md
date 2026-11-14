# 11.2 / 11.5 kontrol raporu

What this change does: 11.2 adds effective hero duration upgrades, first-run gifts, action buttons, saved guidance, mobile menu/market, hero previews, character tokens and the four-page comic. 11.5 adds event art, automatic Venom/Goblin encounters, effects, six missions and sound hooks.

Checked on branch `main`, HEAD `d48da4d6525399b5b23bc40993eb8856a59c6526`, against `ff62388`, including the changes from `b043cb6` and `053e4ff`. Read the requested map, both progress documents and both task documents; the owner's decisions in the checker request take precedence over their older HUD/caption requirements. Target: one local browser player, iPhone 11, plain ES modules. Review and in-memory reproductions only; no game code, tests, dependencies or Git state changed.

Scope traced: `main.js` wiring and render loop; camera/preview restore; `ui.js`, onboarding, HTML/CSS and market callers; shop and mission persistence; delegated hero clocks; RoadEvents and obstacle/chaser hooks; FX/audio/music subscribers; warm-up/pools and the seven requested checks.

## Findings

1. **BLOCKER — Loading a valid old save discards earned mission progress.**

   **Location:** `src/missions.js:42` (six additions to the shuffled pool), `src/missions.js:121`, `src/missions.js:128`, `src/missions.js:145`.

   **Failure scenario:** Load an actual ff62388-format set-1 save with `decoy 1/1 done`, `sense 3/4`, `swing 1/2`. HEAD recomputes the seeded shuffle using the larger pool. It now expects `sense`, `magnet`, `gapJump`, so the first mismatch returns the entirely fresh set: all progress 0, all done flags false. The next pause/completion/reset persists this replacement over the original save. Set number and permanent multiplier level survive, but earned open-set progress and its completed mission do not. This directly violates the owner's preservation decision.

   **Evidence:** Executed the ff62388 and HEAD mission modules in isolated VM contexts with the real `createRng`; seeded the old module's generated items and passed the resulting JSON to HEAD's real `load()`. The result was:

   ```text
   before: set=1 level=0 [decoy 1/1 done, sense 3/4, swing 1/2]
   after:  set=1 level=0 [sense 0/4, magnet 0/2, gapJump 0/3]
   ```

   **Smallest fix:** Validate and keep the saved three distinct, known mission IDs, their valid goals, progress and done flags independently of the current shuffled selection. Generate from the expanded pool only for a new or completed set. Retain numeric validation and reject corrupt records. Add one old-save regression with a completed item and partial progress, including a subsequent persist/reload.

2. **MAJOR — The new guidance scheduler allocates an array every idle run frame.**

   **Location:** `src/ui-onboarding.js:125`, `src/ui-onboarding.js:210`, `src/ui-onboarding.js:211`; called every UI frame at `src/ui.js:1143`.

   **Failure scenario:** Once guidance is exhausted, a normal running frame still calls `selectNext()` with no active item and an empty queue. Its unconditional `filter()` creates a fresh empty array every frame, for the rest of every run. An in-memory counter around the real scheduler measured **600 filter-created arrays in 600 empty-queue frames**. At 60 Hz that is 18,000 unnecessary arrays in five minutes, even on a save that has already seen every lesson. The per-frame `some` callback is also recreated. This fails the explicit no-per-frame-allocation constraint; this review does not claim a measured phone stutter.

   **Smallest fix:** Return before filtering an empty queue, compact a nonempty queue in place, and hoist/reuse the priority predicate (or use an indexed loop). Queue-item and event-detail objects may still be created on discrete events. Add a small scheduler allocation self-check covering the exhausted-guidance path.

3. **MINOR — The first double-tap lesson promises armour when it activates a hero power.**

   **Location:** `src/ui-onboarding-copy.js:13`, triggered by `src/ui.js:505`; actual action priority at `src/main.js:122`.

   **Failure scenario:** Start a first Hulk run with one saved armour core. The new gift supplies one hero charge. The queued lesson says “ÇİFT DOKUN! / Çekirdeğin varsa zırhı çağır.” Following it activates Hulk and spends the hero charge; it does not activate armour. The same mismatch affects the other charged special heroes. Because this guidance is saved once, its incorrect instruction is not corrected on the next run.

   **Evidence:** Executed the production `onDoubleAction` assignment with `skin=hulk`, `webCharges=1`, `ironCount=1`: hero activation calls=1, armour activation calls=0. The comic already describes the actual priority.

   **Smallest fix:** Change the guidance sentence to state the existing priority: a ready hero power first, otherwise armour with a core. Keep action routing unchanged and assert the copy agrees with that priority.

## Merge seams and owner decisions

- **Bus/UI:** RoadEvents emits `eventStart {kind,duration}`, `eventReward {kind,coins,mult,clean,position}`, `eventEnd {kind,clean,hits,dodged,aborted}`, `eventDodge {kind,position}` and `eventBonusOff {}`. Obstacles emits `rowWarn {type,open,position}` and `rowPass {type,position}`; the city emits `districtEnter {id,lap}`. Consumers in missions/FX/audio/music use those names and fields. `src/ui.js:509` guards missing detail; its six optional district/row/event hooks at line 514 are intentionally no-ops. No production repeat-binding path or payload-driven UI exception was found. `eventDodge`/`rowPass` need no caption listener under the owner's decision. The two audio eventStart listeners perform distinct jobs: ladder reset and sound playback.
- **HUD/render:** The ff62388 top HUD markup, bars and update path are restored with `-top` IDs where the retained bottom buttons need the old IDs. No live 196/100 px HUD band, eight-ring row, event title/gauge or band-driven camera resize remains. `src/main.js:211` sizes the renderer/camera to the full window; line 283 restores the full viewport outside the menu preview. Scissor/framing is confined to menu/character previews. The dormant event catalogue/icon and old test fixture IDs do not resize the camera or display event UI. The 11.5 additions do not depend on a HUD band.
- **Caption:** The live narrator uses `guidanceOnly: true` (`src/ui.js:410`), accepts only eight guidance IDs and validates strict numeric seen flags under `spidey.seen.guidance`. Displayed guidance is persisted and suppressed across runs/reloads; other root keys are preserved. Mission/set/flash announcements use the restored ff62388 toast behavior, not the caption. Blocked storage retains in-page dedup only. Finding 3 concerns the lesson's content, not repetition.
- **Save/shop:** Coin, upgrade and consumable save shape is unchanged. Upgrade bonuses now use the shop's validated levels instead of separate raw JSON reads. Gift claims are guarded and separate from the old save. Gifts precede transfer, and only transferred banked charges are deducted (`src/shop.js:220`). Character selection still exposes all eleven skins without locks. No additional coin/level/banked-charge reset was found; mission compatibility fails as finding 1 describes.
- **Lifecycle:** Traced start/pause/resume/death/restart/menu through Game, RoadEvents, narrator, preview, FX and audio. The existing headless checks exercise paused event clocks, camera ownership, pool release, special/halt/menu/death aborts and narrator cleanup. RoadEvents clears rows, live bombs, warnings/tendrils, Goblin/shadow, event state and owned dolly; start/reset clears the event bonus. New delayed FX use the paused simulation clock and clear on start/menu. Guidance clears on gameover/menu/start while seen flags survive. The ff62388 mission/flash toast timeout behavior remains unchanged; it is not a new merge regression. No additional lifecycle defect was demonstrated.
- **Rewards:** `src/road-events.js:332` is the single payer: run coins are increased once, `mult.event` and the 12-second bonus are set, eventReward is emitted, then the event ends. UI pays nothing. `src/shop.js:250` banks the final run coins on gameover. Abort paths call `_end(true)` without `_finish()`, so pay zero; the clean mission rejects aborted ends. The documented conflict is real: the design's outro/8.8-second payment differs from the retained completion-time payment, normally 10 seconds (or the guarded early zone boundary). The code consistently uses completion-time payment; no duplicate or missing successful-event payment was found. Treat earlier task wording as unresolved documentation, not evidence of a second payer.
- **Resources:** Factories allocate event geometry/materials/maps before warm-up; event updates reuse fixed pools and scratch vectors. No added dynamic lights or run-time material/texture construction was found in the event path. Finding 2 violates the separate CPU allocation requirement. New atlas memory is **1,835,008 raw bytes**, at most **2,446,678 bytes with mipmaps (~2.45 MB)**. It exceeds 11.5's **1.5 MB** sublimit, but **fits the owner's +60 MB texture budget**. The requested skills check reports a combined static bound of **45,962,574 bytes**, leaving **14,037,426 bytes** against 60,000,000. Its calculated rendering bound is **148 calls / 198,036 triangles**, below 150 / 250,000. These are headless resource estimates, not measured renderer/frame-time/device-memory acceptance. The phone measurement requirement remains unverified.

## Checks run by this checker

All seven commands exited **0**. The table quotes each command's literal last nonblank output line; two scripts end with a separator, so their useful summary is also retained.

| Command | Last nonblank line | Useful summary where different |
|---|---|---|
| `node tools/test-skills.mjs` | `OK 1696527 checks` | |
| `node tools/test-ui-hud-qa.mjs` | `================================================================` | `Total: 17 \| Passed: 17 \| Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `================================================================` | `Success Rate:   100.0%` (22/22) |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` | 119/119 |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` | |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` | |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` | |

The skills run also printed Node's MaxListenersExceededWarning from the test harness's repeated module instances; it still exited 0. The checked production wiring does not repeatedly import those cache-busted test instances. The green suites do not cover the demonstrated old-set migration loss or the idle narrator allocation count.

Counts: **BLOCKER 1 / MAJOR 1 / MINOR 1**. No repairs were made. Only this report was written.

Not checked: live browser rendering, a real >3.5 km phone run, iPhone 11 draw calls/frame times/texture residency, speaker balance and touch/rotation visuals. Static tests cannot establish those results. Beyin context/receipt commands were attempted; the configured Python executable returned `Access is denied`, so no successful receipt is claimed.

VERDICT: NEEDS FIXES
