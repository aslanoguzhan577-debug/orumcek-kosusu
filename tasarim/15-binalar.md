# 15 Building facades: five New York archetypes, base-shaft-crown, light and depth

Owner's request (2026-11-30): "the facades around the track look monotonous; make them professional." He chose all three directions together: (1) building types, (2) base / shaft / crown, (3) light and depth. This file is the design; `tasarim/proto/15-binalar.html` is the phone prototype (the real game with the new facades); `tasarim/proto/15-binalar-tex.js` and `15-binalar-kit.js` ARE the recipes the coder moves into `src/`.

Owner rules kept: no dot / halftone / screen-tone / hatching on facades (2026-11-11), calm comic look with ink lines, iPhone 11+, nothing drawn from image files, +0 draw calls (the scene sits at its 150-call ceiling).

## 1 What changes, in one paragraph

Today every Midtown building uses one window grammar (16 interiors on one wall) and a random tint from a pastel list, so the street reads as one long patterned wall. After: every building is one of five archetypes, each with its own window shape, trim colour and ornament; every building reads as a shop floor, a body with string courses and a crown; windows sit in the wall (lintel and jamb shadows), glass reflects the day-cycle sky with a soft sheen that slides past as you run, and the street level is a little darker and weathered. Everything still draws with the same two meshes per segment: one atlas, one material, one geometry swap.

## 2 The five archetypes

Bay = one window column, floor = one storey; the atlas cell is one bay x one floor. Heights and footprints stay exactly as the game builds them today (same rng sequence: billboards and Bugle anchors do not move); only the facade language and some small boxes change.

| Type | Replaces (old type) | Bay / ground / upper floor (m) | Shaft window | Ground floor | Crown | Night |
|---|---|---|---|---|---|---|
| **B Brownstone** | brown 80 %, walk 15 % | 2.6 / 3.3 / 3.2, no band | tall narrow 2:1 sash, cross bars; v0 segmental hood + keystone, v1 flat heavy lintel with ears and consoles; lace, plant, lamp, dark | garden window behind an iron railing on a rusticated base; door bay: hood, transom, double door, two lanterns; **stoop** (3 steps + cheek walls, geometry) | frieze + 4 painted brackets + projecting cornice (geometry) | amber lamps, density 0.75; door lanterns always on |
| **W Brick walk-up** | walk 60 %, brown 20 %, mid 10 % (<= 9 floors) | 2.8 / 3.6 / 3.0, band every 3 | white-framed sash under a soldier-course lintel; v0 window AC + blind, v1 curtains / cat, v2 plant / poster / person | two shop fronts (BAKKAL with shelves, PİZZA with a slice), sign band, lit display, kick plate, awning (geometry); door bay with "42" transom | pressed-metal cornice in the accent colour, 3 brackets | warm, TV blue, lamp; density 0.9; shops + signs always on |
| **D Art deco office** | mid 50 %, tower podiums | 3.0 / 4.4 / 3.2, band every 4 | wide window between continuous limestone **piers** (also geometry boxes), dark spandrel panel with a gold chevron | bronze frieze, flower shop; lobby bay with sunburst transom and bronze door, bronze canopy (geometry) | stepped gold crown with two chevrons; crown B lights it at night; roof setback tiers (geometry) | office white, density 0.55; lobby always on; crown B floodlit |
| **L Cast-iron loft** | mid 40 %, walk 25 % | 3.6 / 4.6 / 3.8, no band | very wide window between slim iron columns with capitals, transom + centre bar; v0 segmental top; plant, art, lamp | GALERİ (two canvases) and KAHVE (cup) shop fronts with sign; door "112"; iron columns (geometry) | entablature with a console over each column, cornice | warm + lamp, density 0.7; shops always on |
| **G Glass tower** | tower (all) | 3.0 / podium / 3.0, band every 8 (mechanical floor with four fins) | two curtain-wall modules per cell, silver mullions, dark spandrel glass, office ceiling strip or half blind | stands on a D podium (10 m, no crown); own lobby cell exists for later | dark crown band with a light line (crown A/B) | cool office white and pale cyan, density 0.6; crown line always on |

Side walls: D, L and G turn their windows round the corner; B and W show a blank brick party wall (cell 31), as row houses do.

### Palettes (exact colours, wall = vertex tint, trim/accent painted untinted)

| Set | B walls / trim / accent | W walls / trim / accent / sign | D walls / trim / accent | L walls / trim / accent | G mullion / trim / glass |
|---|---|---|---|---|---|
| **A Klasik New York** | #7e5443 #8c5d47 #6f4a3d / #2c4a3e / #e8dcc4 | #b5523c #a3483a #c26a4c #9a5a48 / #efe6d2 / #2f4f4a / #1f2a44 + #e8b84a | #e6d9bf #d8c9ab #efe3cb / #3f4a5c / #d6a03e | #d3cbb8 #bccbbf #e0d6c4 / #24302d / #8e2f2a | #a9b9c8 #8ea3b5 #c3ccd4 / #26313d / #4f86a6 → #1f3d5a |
| **B Canlı çizgi roman** | #a4583a #b5653f #93503a / #1f7a78 / #f3e2b8 | #cf4630 #bd3f2f #e0603f #c2513c / #fff3d6 / #23406e / #d8262c + #ffe23a | #f2e1b0 #f6d98e #ead7b8 / #1f8a86 / #f2b632 | #bfe0cf #f0d9b5 #cfd8ea / #c8322b / #23406e | #cfe7f2 #b4d6ea #e6eef4 / #1d3557 / #3aa6c8 → #1d5f8a |
| **C Koyu mürekkep** | #5e4036 #6a463a #553a33 / #16181d / #c9b48e | #8e3b30 #7d352d #9a4a3a #7a4038 / #d9c9a8 / #1a1c22 / #14161c + #d9b25a | #c4b596 #b3a385 #d0c2a4 / #202329 / #b8893a | #9aa09d #8b928f #aaa59a / #5e1f1c / #16181d | #6f8291 #5d7080 #83939f / #141a22 / #2b5168 → #12243a |

Window glass (B, W, D, L): A #3d6383 → #1c2f47, B #3f78a8 → #1a3358, C #2c4a66 → #121f33. Ink stays `#1c1016`.

## 3 Base, shaft, crown

The shader picks the cell per bay and floor (no extra geometry): ground floor (v 0..1) = shop cells, the door bay = door cell; top floor = crown cell; every `band`-th floor = band cell (string course); else a hashed shaft variant. The ground floor is its own quad with its own height (3.3-4.6 m, taller than the floors above, as in New York); the shaft quad maps the remaining height to whole floors. Geometry adds a storefront ledge on top of every ground floor (the base/shaft line), the stoop, deco piers, loft columns, awnings and the crown (cornice + brackets, or deco setback tiers). All of it merges into the existing plain mesh.

Crown styles (one choice for the whole city): **A** heavy bracketed cornice (deco: two setback tiers), **B** raised name block on cornices, three deco tiers + gold spire, deco crown and glass crown line lit at night, **C** plain coping, no cornice.

## 4 Light and depth model

| Effect | Where | How |
|---|---|---|
| Window recess | atlas (baked) | a darker reveal ring round every opening, a lintel shadow gradient inside the top (0.35-0.5 x depth), symmetric jamb shadows (chunks mirror, so no one-sided light), sill shadow below the sill |
| Classes | atlas alpha | 1.0 wall (vertex tint), 0.66 trim (painted colour), 0.33 glass; painted twice with the same code (`pen`, colour pass + mask pass) and packed into one RGBA `DataTexture` (no canvas premultiply loss) |
| Sky in the glass | shader | glass class mixes toward the sky colour of the reflected view direction (`uTop`/`uHorizon` of the skyline material, shared uniforms: follows the day cycle), stronger at grazing angles (fresnel), plus one soft streak along the reflected direction: it slides across the panes as buildings pass. Lit windows switch it off (emission wins) |
| Street weathering | shader | wall and trim below ~6 m over the street get a warm 0.8 multiply x `uWeather`; the existing under-the-deck shade (0.62 → 1.0) now applies to trim and glass too, the tint only to the wall |
| Night windows | glow atlas + shader | same layout at half scale; alpha 255 = switchable (per bay hash x phase `winOn` x type density), 128 = always on (shops, signs, lobby, lanterns, crowns); sash bars stay dark |
| Mirrored chunks | shader | `det(modelMatrix) < 0` mirrors the cell, so BAKKAL / PİZZA / GALERİ / KAHVE / 42 / 112 always read the right way |
| Mip seams | shader | `textureGrad` with the derivative of the continuous (bay, floor) coordinate: no seam lines at cell edges |

Light / depth choices: **A Yumuşak** sheen 0.55, weathering 0.5, recess 1.0; **B Derin** 0.9 / 0.8 / 1.5; **C Düz** 0.2 / 0.2 / 0.45.

Per fragment (facade pixels only): old = 2 fetches + 1 hash. New = 2 `textureGrad` + 2 hashes + ~50 ALU (cell choice ~15, colour ~8, sheen ~25). iPhone 11 at ratio 2: 828 x 1792 px; facades cover at most ~45 % → ~0.7 M fragments x ~50 ops ≈ 35 M ops a frame, under 1 % of the A13 GPU. Not measured on the phone (the desktop pane was hidden, so fps there means nothing).

## 5 Along the street

- Footprints, heights, cross streets, cars, billboards: unchanged (same rng). A second rng (seed 15015 + 104729 x variant) picks the archetype, palette index, door bay and hash seeds.
- Mapping from the old type (weights above) with **one rule: two neighbours never share an archetype**; the only exception is two towers in a row, which then always differ in wall colour (checked over 20 000 random streets in `15-binalar-check.mjs`). Within a chunk this is guaranteed; across a chunk seam (12 variants, random order and mirror) a repeat is possible but rare.
- Rhythm that results: low brownstones and walk-ups, broken by deco and loft mid-rises and one glass tower at most per side; the back wall at x = 26 m uses W / D / L / B (never two equal side by side) so the skyline is crowns, not boxes.
- Districts: **Midtown** and **Dawn** (both use the Midtown facade): fully. **Chinatown** and **Neon**: keep their own atlases and old shader on the new geometry (it keeps the old uv meaning: 1 unit = 1 bay / 1 floor), so they borrow the stoops, ledges, piers and cornices for free; a Chinatown cell set (arched windows, signs) in the same base/shaft/crown grammar is a later, optional stage. **Bridge** and **Tunnel**: no building chunks, unchanged.

## 6 Budget

| | Today (computed full bound, test-skills) | After | Measured in the prototype |
|---|---|---|---|
| Draw calls | 148 (150 worst with death art) | **+0** (same meshes; the Midtown material is swapped, not added) | same frame before / after: 83 / 83 and 76 / 76 |
| Triangles | 198 036 (200 320 worst) | worst +354 per segment x 13 = **+4 602** → ~204 900 (< 250 000) | same frame: 91 204 → 92 894, 87 276 → 87 950 |
| Facade + plain per variant | avg 2 680, max 3 430 | crown A 2 760 / 3 712, B 2 824 / 3 784, C 2 584 / 3 452 | from the built geometry |
| Texture memory | 45 962 574 B | Midtown 1024² + 512² (6.99 MB with mips) → 2048 x 1024 + 1024 x 512 (13.98 MB): **+6.99 MB → ~52.95 MB** (< 60 MB) | computed (RGBA8 x 4/3) |
| CPU at load | — | painting both atlases + masks: ~44 ms desktop (expect ~150-250 ms on iPhone 11, behind the loader) | desktop Chromium |
| Shader | — | see §4 | phone not measured |

`texScale 0.5` keeps working: the painter is written in atlas pixels; the coder wraps both contexts in `g.scale`.

## 7 The prototype

Open `tasarim/proto/15-binalar.html` (GitHub Pages or `python tools/serve.py`). It loads the real game in a frame; **every localStorage / sessionStorage write of that frame stays in memory**, so no save, record or setting is touched. The run starts by itself in watch mode (no collisions, intro skipped) and the whole loop is kept as a Midtown street.

- **ÖNCE / SONRA**: today's facades / the new ones, same moment.
- **GÜN / AKŞAM / GECE**: the game's own day (600 m), sunset (3000 m, city skyline kept) and night (4400 m) light.
- **RENK A/B/C**, **TAÇ A/B/C**, **IŞIK A/B/C**: the choices below (repaints in ~0.2 s).
- **DUR / DEVAM**: freeze the street to look closely. **GİZLE / AYAR**: hide the panel. Touches on the game still steer Spider-Man.
- The info line shows draw calls and triangles of the last frame.

## 8 Choices for the owner (on the phone)

1. **RENK**: A Klasik New York (natural brick and limestone, bottle-green and bronze trims), B Canlı çizgi roman (warmer brick, turquoise and gold), C Koyu mürekkep (darker, more contrast). Designer's pick: **A**.
2. **TAÇ**: A heavy bracketed cornices, B stepped and lit crowns, C plain parapets. Designer's pick: **A** (B if he likes the lit crowns at night).
3. **IŞIK**: A Yumuşak, B Derin (more sky in the glass, deeper recesses, dirtier street level), C Düz. Designer's pick: **A**.

## 9 Kesin kararlar

1. One facade material for Midtown/Dawn, one 2048 x 1024 day atlas (8 x 4 cells of 256 px) + one 1024 x 512 glow atlas; cell table = `ROLES` in `15-binalar-tex.js`. +0 draw calls.
2. Atlas alpha is a class mask (wall / trim / glass); textures are `DataTexture`s packed from a colour canvas and a mask canvas painted by the same code.
3. Cell choice in the shader from `aBld = (type, floors, integer seed, door bay)`; `flat` varyings and an integer seed (an interpolated float seed made lit windows sparkle per pixel: found and fixed in the prototype).
4. The old rng sequence of `buildVariant` is kept call for call; new choices use a second rng. Anchors, heights, cars, billboards unchanged.
5. No dots, halftone, screen-tone or hatching: blinds are one flat panel, louvres are four wide fins, brick joints stay as faint as today; the check fails on any circle smaller than 6 px.
6. Shop text is painted in the atlas and mirrored back in the shader on mirrored chunks.
7. Chinatown and Neon keep their atlases in this stage; Bridge and Tunnel untouched.
8. Day tint and night strength come from the existing day cycle (shared `color`, same `emissiveIntensity`, `winOn` from `phaseAt`).

## 10 Coding tasks (next stage, in order)

1. `src/city-tex.js`: add `pen`, the five type painters, `paintAtlas`, `paintGlow`, `packMask`, `PALETTES` (owner's pick only), `SHAPE`, `ROLES`, `chooseType`, `choosePalette` from `15-binalar-tex.js` unchanged; delete `drawMidtownAtlas`/`drawMidtownGlow` only after task 4 passes.
2. `src/city.js` textures: build the two `DataTexture`s in `initCity` (colorSpace sRGB, mipmaps, anisotropy as today), push to `textures` so warm-up uploads them; the facade material for `midtown` gets `facadeHook2` (the `FRAG_*` chunks of the kit) instead of `facadeHook`; chinatown/neon keep `facadeHook`. Uniforms: `uSkyTop`/`uSkyHor` = the skyline material's `uTop`/`uHorizon` objects, `uWinOn` the shared `U.uWinOn`, `uSheen`/`uWeather` from CONFIG, `uRoleA/B/C` from `ROLES`.
3. `src/city.js` geometry: `Facade` gets the `aBld` attribute and the `v0` offset; `addSolid` → `addFront` + `roofAndInk`; `addShop` keeps its rng calls but draws only the awning (W, L); `extras` after each building; back wall with types. Keep every `rng()` call in place (compare `anchors` of all 12 variants before/after in a test).
4. CONFIG: `city.facade = { pal, crown, sheen, weather, depth }` with the owner's picks.
5. Tests (`test-skills`): variants keep identical anchors / buildings; facade + plain triangles per variant <= old max + 400; texture bound +6 990 508 B; neighbour rule; no circles < 6 px in the painters; the full-scene bound still <= 150 / 250 000 / 60 000 000.
6. Warm-up: compile the new program behind the loader (the facade mesh already renders in warm-up).
7. HARITA.md: city-tex/city rows and the budget line.
8. Phone check (owner): fps in Midtown at noon and at Dawn, look of the three choices.

## 11 Not verified / risks

- Real iPhone GPU: not measured (frame time, `textureGrad` cost on Apple GPUs, load time of the 2048 atlas). The desktop pane ran hidden, so its fps is meaningless.
- `textureGrad`, `flat` varyings and dynamic uniform-array indexing need WebGL2 (three r170 already requires it; iPhone 11 Safari has it).
- Mip bleeding between neighbour cells at far distances: cells keep wall or pier at their edges and the sample is clamped 0.4 % in; not seen in the screenshots, not proven.
- Shops and doors sit below the deck: from the running camera they show mostly at cross streets, curves and between trains; the crowns, bands and windows carry the look.
