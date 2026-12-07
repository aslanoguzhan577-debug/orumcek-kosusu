// config.js — every tunable number of the game lives here (G1 owns, others add keys).
// Units: metres, seconds, m/s. Forward is -Z, the world scrolls toward +Z.

export const CONFIG = {
  // --- Lanes ---
  laneCount: 3,
  laneWidth: 2.2,          // distance between lane centres
  laneSwitchTime: 0.14,    // seconds for one lane change (works mid-air too)

  // --- Speed and score ---
  // Three phases: start -> cruiseSpeed quickly (~100 s), then slowly on to maxSpeed (~8.8 min),
  // then creeping on to topSpeed, the hard cap (~18.5 min).
  startSpeed: 11,          // m/s at run start
  cruiseSpeed: 26,         // end of the first phase
  maxSpeed: 32,            // second phase end (fx / run cadence treat this as "full speed")
  topSpeed: 39,            // hard cap, end of the third phase
  acceleration: 0.15,      // m/s gained per second, first phase
  acceleration2: 0.014,    // m/s gained per second, second phase
  acceleration3: 0.012,    // m/s gained per second, third phase
  boostFadeTime: 0.6,      // s: a skill's speed boost eases back to the natural speed
  scorePerMeter: 1,
  deathClose: {
    beats: [0, 180, 400, 780, 1200, 1500], reducedBeats: [0, 100, 220, 380, 560, 800],
    freezeMs: 120, skipAfterMs: 250, skipFadeMs: 80,
    snapshotWidth: 768, snapshotHeight: 432, slowWidth: 512, slowHeight: 288, copyBudgetMs: 8,
    fitMin: 4.8, fitMargin: .60, fitSide: 1.8, fitUp: 1.3, fitBack: 4.8, firstCameraFraction: .40,
    fov: 60, mouthFov: 56, mouthDolly: .35, jawNear: .15, jawFrustum: 1.10, mouthBack: .60,
    lungeGap: .25, lungeSide: .90, lungePitch: -18, lungeTurn: 148, meltY: .14, meltXZ: 1.35,
    wobbleWidth: .035, wobbleWaves: 6, wobbleRate: .025, wobbleRings: 16,
    gooStart: .25, gooEnd: 1.10, gooThickness: .08,
    wrapEnd: 620, hideHero: 760, shakeStart: 580, shakeEnd: 760, shakePeriod: 60,
    armDegrees: 25, yawDegrees: 6, shakeWidth: .035,
    tendrils: 6, spiralTurns: 1.5, spiralRadius: .55, spiralTaper: .10, spiralFloor: .02, spiralHeight: .70,
    tubeBase: .10, tubeTip: .035, cocoonStart: .72, cocoonExtra: .30, cocoonMargin: .18,
    jawSnapMs: 1080, reducedJawSnapMs: 500, salivaFadeMs: 1120, teeth: 24, toothWidth: .035, toothHeight: .10,
    salivaX: [.20, .40, .60, .80], salivaStart: .08, salivaEnd: .55, salivaWidthStart: 3, salivaWidthEnd: 1, salivaAlpha: .65,
    tongueHeight: .22, eyeX: [.16, .61], eyeY: .08, eyeWidth: .23, eyeHeight: .12, eyeVertices: 26, eyeAngle: 35,
    faceMaxAspect: 1.45, eyeHeightScale: 1.1,
    jawOpen: .65, jawClosed: .10, irisRadius: .75,
    popMs: 60, popTurnMs: 40, popStart: .78, popPeak: 1.04, wordShakeMs: 90, wordPeriod: 30, wordShakeX: 3, wordShakeY: 2,
    holdMs: 120, fadeMs: 120, reducedWordFadeInMs: 60, reducedWordHoldMs: 80, reducedWordFadeOutMs: 100,
    font: 72, smallFont: 68, wordWidth: 280, wordHeight: 100, starWidth: 320, starHeight: 180,
    smallWordWidth: 260, smallWordHeight: 96, smallStarWidth: 296, smallStarHeight: 166, smallViewport: 360,
    starPoints: 20, outline: 4,
    ink: '#0d0d14', black: '#050509', body: '#14141b', cream: '#fdf7e6', yellow: '#ffd23a',
    gloss: '#ffffff', rim: '#c4d0ff', teethColor: '#f4f4f6', gum: '#b8283c', mouth: '#5c0a16', mouthDark: '#1d0207', tongue: '#c83b68',
    gagPeakMs: 520, inkStartMs: 780,
    // camera dx/dy/dz, hero dx/dy/dz/pitch/yaw, gag parts, D2 sound (collision sounds already happened)
    gags: {
      train: [.8, .25, 0, 0, 0, .18, -.12, 0, 2, null], wagon: [.8, .25, 0, 0, 0, .18, -.12, 0, 2, null],
      car: [.6, .15, 0, 0, .08, .12, 0, -.10, 3, 'horn'], barrier: [0, .20, 0, 0, .18, 0, -.20, 0, 1, null],
      overhead: [0, 0, .25, 0, -.12, 0, .10, 0, 3, 'tap'], gap: [0, 3.2, 4.8, 0, -1.4, 0, 0, 0, 1, 'fall'],
      gate: [0, 0, .25, 0, -.12, 0, .10, 0, 3, 'ding'], girder: [.4, 0, 0, -.20, 0, 0, 0, .15, 2, 'tap'],
      bomb: [0, 0, .35, 0, 0, 0, 0, .20, 4, null], unknown: [0, 0, 0, 0, 0, 0, 0, 0, 1, 'tap'],
    },
    hornRadii: [12, 20, 28], headStarRadius: 10, headStarSpacing: 24, bubbleWidth: 96, bubbleHeight: 56,
    smokeStart: 16, smokeEnd: 36, smokeColors: ['#fdf7e6', '#aeb3bf', '#6a7180'], gapScale: .55,
    // R2 cocoon cry bubble (finishedRunsBefore % 3), R3 cocoon pulse, R5 per-glyph pop
    cries: ['İMDAT!', 'YİNE Mİ?!', 'HOP HOP!'], cryStart: 640, cryEnd: 780, cryWidth: 104, cryHeight: 52, smallCryWidth: 96, smallCryHeight: 48,
    cryTilt: -4, cryFont: 24, cryPopStart: .6, cryPopPeak: 1.08, cryOffsetX: 12, cryOffsetY: 6, cryMargin: 12,
    pulseXZ: .08, pulseY: .04, glyphStaggerMs: 12, glyphs: 6,
    // G1 (owner feedback): every death ends in the gulp; non-Venom causes lead with a cause beat
    causeMs: 300, reducedCauseMs: 150, causeKick: .30, causeWordScale: .62, causeFadeMs: 60, causeRiseMs: 180, causeLift: .25, causeAhead: .8, gapDrop: -.6,
    cocoonSink: .05, cocoonPower: 8, // sink: the barrel starts under the road so soles never poke out; superellipse profile |r/R|^n + |y/h|^n = 1: barrel, so posed box corners and flailing arms stay inside
    // R4 jagged grin: tooth height multipliers (upper as written, lower reversed), tip lean, lick and squint
    toothPattern: [1, .62, .86, .5, .92, .7, 1, .58, .88, .66, .95, .54], toothLean: .30,
    lipUpper: .035, lipLower: .06, lipPad: .05, lipGum: 8, // the grin: lip sag as fractions of the screen height, gum line px
    jawEntry: 1.9, jawEntryMs: 110, salivaTip: .8, salivaBend: 10, // jaws slide in from off screen; saliva hangs tooth tip to tooth tip
    tongueOutMs: 840, lickEndMs: 1000, lickFrom: .30, lickTo: .70, lickRise: .04, tongueCurl: 35, squintEnd: .07,
  },
  results: { visibleMissions: 3, missionTargetFraction: 0.80, coverTargetFraction: 0.75, firstDistance: 1000, legacyOverDelayMs: 750, recordRows: 5,
    // last page clock from S=0 (B «Dolum ve kapak anı», R6): counters, badge fills, GEĞİRK!, cover slap, reduced final
    lastPage: { counters: [[220, 540], [340, 660], [460, 780]], badgeDelays: [780, 920, 1060], burpAt: 420, coverAt: 1120, coverMs: 240, reducedAt: 100, extraStamps: 3 } },
  // 14: daily ghost race (src/ghost.js, src/ghost-race.js) and the near-miss style (src/near-miss.js)
  ghost: {
    fill: 0xbfeaff, ink: 0x1b2f8f, // pale veil, comic-blue ink rim
    opacity: 0.9,
    aheadFade: [4, 14],   // m in front of the player: fades out before it can stand over obstacles
    behindFade: [1.5, 4], // m behind: it would sit between the camera and the player
    shared: 0.45,         // opacity factor while it overlaps the player's own spot
    endFade: 0.6,         // s the ghost takes to fade where its run ended
    runFrames: 8,         // baked stride frames (one draw call, one visible mesh at a time)
    cueHz: 4,             // updates per second of the small ahead/behind cue
  },
  nearMiss: {
    window: 0.25,         // s: the dodge (lane change away, jump, slide) began at most this long before contact
    styleTime: 2.5,       // s a combo stays alive after the last near miss
    maxCombo: 5,
    stylePerCombo: 0.1,   // distance score x(1 + 0.1 * combo) while the combo lives
  },
  album: {
    nightMetre: 3700, snowLap: 3,
    // R7: the eleven hero ids a cover may remember (album save `heroes`), default spider
    heroes: ['spider', 'kitty', 'gwen', 'miles', 'raimi', 'mcu', 'ironman', 'panther', 'batman', 'cap', 'hulk'],
    // issue, achievement ID, title, reward, goal, measured field, condition
    covers: [
      [1, 'firstRun', 'İLK KOŞU', 100, 1, 'runs', 'Bir koşuyu bitir'],
      [2, 'oneKm', 'İLK KİLOMETRE', 100, 1000, 'bestDistanceM', 'Tek koşuda 1 km koş'],
      [3, 'fiveKm', 'BEŞ KİLOMETRE', 250, 5000, 'bestDistanceM', 'Tek koşuda 5 km koş'],
      [4, 'tenKm', 'ON KİLOMETRE', 500, 10000, 'bestDistanceM', 'Tek koşuda 10 km koş'],
      [5, 'night', 'GECEYİ GÖREN ADAM', 100, 1, 'night', 'Neon geceye ulaş · 3.700 m'],
      [6, 'snow', 'KARLI GECE', 1000, 3, 'maxSeenLap', 'Üçüncü gecede karı gör'],
      [7, 'districts', 'ŞEHİR TURU', 250, 6, 'districts', 'Altı mahalleye gir'],
      [8, 'tenX', 'ON KAT', 100, 10, 'maxMultiplier', 'Tepe çarpanı ×10 yap'],
      [9, 'cleanVenom', 'TEMİZ HAMLE', 100, 1, 'cleanVenom', 'Venom Hamlesi’ni darbesiz bitir'],
      [10, 'cleanGoblin', 'CİN AVCISI', 100, 1, 'cleanGoblin', 'Cin baskınını darbesiz bitir'],
      [11, 'cleanStart', 'SENDELEMEDEN', 100, 2000, 'bestCleanStartM', 'İlk 2 km’de hiç sendeleme'],
      [12, 'coins500', 'ALTIN AVCISI', 100, 500, 'bestRunCoins', 'Bir koşuda 500 altın kazan'],
      [13, 'bank10000', 'KUMBARA', 500, 10000, 'earnedCoins', 'Koşularda toplam 10.000 altın kazan'],
      [14, 'set5', 'GÖREV USTASI', 250, 5, 'completedSet', 'Beş görev setini bitir'],
      [15, 'heroes8', 'KAHRAMANLAR TOPLANSIN', 250, 8, 'specials', 'Sekiz özel gücü de kullan'],
      [16, 'armour10', 'ZIRHLI', 100, 10, 'armour', 'Iron Spider zırhını 10 kez aç'],
      [17, 'ferry', 'VAPUR', 100, 1, 'ferry', 'İstanbul vapurunu gör'],
      [18, 'dragon', 'EJDERHA DANSI', 100, 1, 'dragon', 'Chinatown ejderhasını gör'],
      [19, 'daily', 'GÜNÜN KAHRAMANI', 100, 1, 'dailyFinished', 'Günlük bir parkur koşusunu bitir'],
      [20, 'gulp10', 'YUTULDUN!', 100, 10, 'venomCaught', 'Venom’a 10 kez yakalan'],
    ],
  },

  // --- Player body / hitbox ---
  playerHeight: 1.6,       // models are built to about this height
  playerWidth: 0.7,
  playerDepth: 0.6,
  slideHeight: 0.75,       // hitbox height while sliding

  // --- Jump, gravity, slide ---
  gravity: 42,             // m/s^2
  jumpHeight: 1.95,        // apex height of a normal jump; stays under the girder top (2.1) and event hitHeight (2.2)
  fastDropSpeed: 28,       // downward speed when "down" is pressed mid-air
  slideAfterDrop: true,    // a fast drop turns into a slide on landing
  jumpBufferHeight: 0.6,   // "up" pressed while falling this close to the floor = jump on landing
  coyoteTime: 0.12,        // "up" this soon after running off a roof edge = normal jump, not a web
  slideDuration: 0.7,
  slideChain: 2,           // slides in a row with no stand: a press while sliding chains the next one (two bars)
  slideRest: 0.25,         // s of standing (or a jump) that starts a fresh chain (= the old stand-up rhythm)
  slideRecover: 0.4,       // s he must stand after a full chain (a press in it is remembered): no endless spam

  // --- Input ---
  input: {
    swipeThreshold: 28,    // px of finger travel before a swipe fires
    tapSlop: 12,           // px a tap may move and still count as a tap
    tapMaxTime: 0.3,       // s a tap may last
    doubleTapWindow: 0.3,  // s between two taps for a double tap
    doubleTapDistance: 60, // px the two taps may be apart
  },

  // --- Camera (offsets are relative to the player) ---
  camera: {
    fov: 60,               // vertical FOV in landscape
    fovPortrait: 60,       // vertical FOV in tall portrait (narrower = flatter, bigger hero)
    portraitAspect: 0.46,  // aspect at which the portrait values fully apply
    height: 8,             // above the player's floor
    distance: 8,           // behind the player (+Z)
    lookAhead: 7,          // look at a point this far ahead (-Z)
    lookHeight: 0.9,
    curveLook: 30,         // curved world: the camera yaws toward the road this far ahead ...
    curveYaw: 0.6,         // ... this much of the way
    curveRoll: 0.03,       // radians the camera banks at full curvature
    sideMargin: 1.2,       // extra metres kept visible beyond the outer lane centre ...
    fitAhead: 4,           // ... this far ahead of the player (where obstacles come from)
    playerMargin: 1.1,     // the player in an outer lane: this much beyond his lane centre
                           // stays visible at his own depth
    maxScale: 2.2,         // max factor the offsets may grow to fit a narrow screen
    minScale: 0.9,         // ... and may shrink to on a wide one (bigger hero in landscape)
    maxShake: 0.05,        // vertical-only impact shake keeps the centre lane stable
    dampY: 5,
    jumpFollow: 0.25,      // how much of a jump the camera follows
    zipLookUp: 2.2,        // web zip: look this much higher (G9)
    tiltRate: 4,
    shotRate: 7,           // blend speed into / out of the catch cam (G8)
  },

  // --- Curved world (src/curve.js): visual only, gameplay stays straight ---
  curve: {
    enabled: true,
    straightMin: 15,       // seconds of straight road between two curves ...
    straightMax: 30,
    radiusMin: 220,        // curve radius in metres (smaller = sharper)
    radiusMax: 380,
    easeTime: 2.5,         // seconds to ease into / out of a curve
    holdMin: 3,            // seconds a curve holds at full bend
    holdMax: 7,
    sBendChance: 0.3,      // a curve turns straight into the opposite one
    sampleStep: 6,         // metres between bend samples (36 samples = 210 m)
    lean: 0.12,            // radians Spider-Man / Venom lean into a full curve
  },

  // --- X-ray silhouette: the player's parts hidden behind obstacles (src/xray.js) ---
  xray: {
    color: 0xff5a4a,
    edge: 0x4a0a10,        // darker toward the silhouette's rim
    pull: 0.35,            // metres an occluder must be in front before it shows
  },

  // --- World / track ---
  world: {
    segmentLength: 20,
    segmentCount: 13,
    backZ: 96,             // segments fully behind this z are recycled to the front
                           // (track reaches 96 m behind the player for the intro clip's
                           // reverse angle; behind the chase camera it is culled)
    sleeperSpacing: 0.75,
    postSpacing: 5,
  },

  // --- Rendering ---
  render: {
    maxPixelRatio: 2,
    // Adaptive resolution (src/quality.js): starts at min(devicePixelRatio, maxPixelRatio) and
    // steps down through these values (only those below the start are used) while frames are slow.
    adaptive: {
      steps: [2, 1.5, 1.25, 1],
      slowMs: 17.5,        // smoothed frame time above this for slowTime -> one step down
      slowTime: 1.5,
      fastMs: 11,          // below this for fastTime -> one step up
      fastTime: 6,
      probeTime: 30,       // 60 Hz screens never show < 11 ms: after this long without being
                           // slow, try one step up anyway (a failed try locks probing out,
                           // for longer each time)
      lockTime: 30,        // no step up for this long after a step down (doubles on every repeat)
      settle: 1,           // s ignored after a change (the resize itself costs a frame)
    },
    skyColor: 0x8fd0ff,
    fogNear: 45,
    fogFar: 160,
  },

  lights: {
    skyColor: 0xdff1ff,
    groundColor: 0x6b5d50,
    hemiIntensity: 1.6,
    sunColor: 0xfff1dc,
    sunIntensity: 2.2,
    sunPosition: [-6, 12, 6],
  },

  dtCap: 1 / 20,           // longest frame step in seconds

  // --- Obstacles (G2). Sizes in metres; "length" runs along the track. ---
  obstacles: {
    stepUp: 0.4,           // ledges this much above the feet are stepped onto, not crashed into
    stumbleTime: 0.6,      // seconds of the 'stumble' model state after a side hit
    sideHitCooldown: 0.35, // ignore further side hits for this long
    low:  { width: 1.9, height: 0.8, depth: 0.35 },              // jump over
    high: { width: 1.9, bottom: 0.95, top: 2.5, depth: 0.35 },   // slide under (gap > slideHeight)
    car:  { width: 1.6, length: 3.2, height: 1.13, hoodHeight: 0.78, hood: 0.75, trunk: 0.5 },
    wagon: { width: 2.05, height: 2.88, length: 9, gap: 0.5 },  // gap < playerDepth: roofs join
    rampLength: 6,
    trainSpeedMin: 6,      // own speed of oncoming trains (m/s, added to the run speed)
    trainSpeedMax: 11,
    spawnDistance: 160,    // oncoming trains appear this far ahead
    releaseZ: 16,          // obstacles / coins / pickups this far behind are released
    // Stage 11.5 row obstacles: one descriptor, all lanes; each lane gets its own collider.
    gap:    { lenMin: 4, lenMax: 6, lenTime: 0.16, pitTop: 0.35, width: 2.2 },
    gate:   { bottom: 0.95, top: 3.3, depth: 0.35, width: 2.2, raised: 1.9, dropFrom: 2.4, dropTo: 1.6 },
    girder: { length: 4.4, bottom: 0.3, top: 2.1, depth: 0.5, amp: 1.1, period: 2.0, lockTime: 1.2, pivotY: 16 },
    rowWarnTime: 2.4,      // s before arrival: rowWarn event (horn / clang, first-time caption)
  },

  // --- Coins (G2) ---
  coins: {
    spacing: 3.4,          // metres between coins in a row
    height: 0.6,           // coin centre above the feet of a running player
    pickupSize: 0.4,       // half size of the coin pickup box
    maxRow: 14,
    // coins in more than the route lane (patterns.js): per block, the chance of a row /
    // obstacle coins in a second lane, and in the third lane too
    sideChance: 0.95,
    thirdChance: 0.4,
    routeRowChance: 0.85,  // a row on the route lane's free stretch
    zigzagChance: 0.7,     // a diagonal line across when the route moves one lane
    roofChance: 0.7,       // a row on the roof of stationary wagons (no ramp)
    trapTime: 0.8,         // side-lane rows end this many s before a blocking car / train
  },
  coinScore: 10,          // score per coin (score = distance * scorePerMeter + coins * coinScore)

  // --- Venom chase (G8). Gaps are metres behind the player (+Z). ---
  chaser: {
    introTime: 1.3,        // seconds Venom stays right behind at run start
    nearTime: 4.5,         // seconds he stays close after a stumble; a 2nd stumble inside = caught
    farGap: 30,            // where he waits when he has fallen back (off screen)
    minGap: 2.6,           // closest he gets while chasing (catching goes closer)
    maxScreenShare: 0.24,  // when close, he fills at most this much of the screen height
    feetMargin: 0.08,      // ... and his head stays this far (NDC) below Spider-Man's feet
    nearScale: 0.8,        // his size while chasing (the catch cam shows him at full size)
    approachRate: 3.5,     // how fast he closes in (damping rate)
    retreatRate: 1.4,      // how fast he falls back
    followRate: 6,         // how fast he follows the lane and height
    catchStartGap: 11,     // a catch starts at most this far back ...
    catchSpeed: 22,        // ... and rushes in at this speed (m/s)
    catchGap: 1.1,         // where he grabs the player
    lungeTime: 0.7,        // catch cam on Venom's face before 'caught' (ink splash)
    afterCaught: 0.35,     // seconds between 'caught' and game over
    knockback: 3,          // metres the player is yanked back during a catch ...
    knockbackSpeed: 9,     // ... at this speed (m/s)
    catchSide: 0.75,       // Venom lunges in this far toward the catch cam's side
    shotSide: 3.2,         // catch cam: metres to the side of the player ...
    shotHeight: 2.8,       // ... above the floor ...
    shotAhead: 1.6,        // ... and in front (-Z), looking back at Venom's face
                           // (small enough that the view passes in front of whatever he hit)
    heightFactor: 1.3,     // assumed size vs playerHeight if the model cannot be measured
  },

  // --- Power-ups of all kinds (patterns.js keeps the gap between any two pickups) ---
  pickups: {
    minGapAny: 300,        // metres between two power-up pickups, whatever their kind
  },

  // --- Web cartridge and web zip (G9) ---
  web: {
    maxCharges: 3,
    pickupChance: 0.11,    // per pattern block with a free stretch on the route lane
    pickupChanceFull: 0.04, // ... while already holding maxCharges
    pickupMinGap: 350,     // metres between two cartridges at least (about 1 per 1400 m)
    pickupY: 0.15,         // height of the cartridge's bottom above the track
    pickupScale: 1.3,
    hangHeight: 6,         // nothing ahead: rise to this height above the floor ...
    hangGravityScale: 0.3, // ... and float down with this much gravity
    roofLookTime: 2.6,     // look for a train / wagon roof arriving within this many seconds
    roofClear: 0.35,       // feet this far above the roof when its front reaches the player
    maxRiseSpeed: 34,      // fastest upward speed of a zip (m/s)
    minGravityScale: 0.12, // gentlest gravity while rising toward a far roof
    cooldown: 1.2,         // game seconds between two web shots (a refused shot costs nothing)
    lineMaxTime: 1.6,      // the web line disappears after this long (or on landing)
    lineRadius: 0.03,
    anchorHeight: 45,      // anchor high on a building: above the player ...
    anchorAhead: 24,       // ... ahead (-Z) ...
    anchorSide: 8,         // ... and to the side (facades at |x| 7-9 m), always out of frame
    handOffset: [0.32, 1.72, -0.05], // fallback web line start (models without a hand marker)
  },

  // --- Iron Spider (G10) ---
  iron: {
    duration: 12,          // seconds the suit lasts
    maxCount: 5,           // most cores you can hold
    pickupChance: 0.08,    // per pattern block with a free stretch on the route lane
    pickupChanceFull: 0.04, // ... while holding maxCount
    pickupMinGap: 900,     // metres between two cores at least (about 1 per 1800-2400 m)
    pickupY: 0.15,
    pickupScale: 1.3,
    clearTime: 2,          // a save clears everything reaching the player within this many s
    graceTime: 0.5,        // no collisions for this long after a save
    storageKey: 'spidey.iron',
    // gold arms grab a high barrier while sliding (visual only): reach = speed * leadTime,
    // clamped; ~0.3-0.4 s for the arms to reach out
    grabLeadTime: 0.35,
    grabReachMin: 4.5,
    grabReachMax: 9,
  },

  // --- Spider-sense (powerups/sense.js) ---
  sense: {
    duration: 5,           // seconds of auto-dodge after a pickup
    pickupChance: 0.4,     // per pattern block with a free stretch on the route lane (and no
                           // other pickup there: web / core go first) ...
    pickupMinGap: 900,     // ... and this many metres after the last one: ~1 per 2000 m
    pickupY: 0.15,
    pickupScale: 1.3,
    lookAhead: 0.7,       // s: obstacles reaching the player within this are simulated
    actTime: 0.3,          // s: dodge only a hit this close (later = "he could not have")
    laneActTime: 0.45,     // ... for a wall / train face (a lane change; the next lane may close)
    laneClearTime: 0.6,    // a lane is a way out if no wall / train reaches the player sooner
    laneRankTime: 1.5,     // of two ways out, take the one whose next wall is further (up to this) ...
    centerBonus: 0.25,     // ... counting the middle lane this many s better (two ways out from there)
    simStep: 1 / 120,      // s per step of the jump / slide prediction
  },

  // --- Magnet (powerups/magnet.js) ---
  magnet: {
    duration: 5,           // seconds
    pickupChance: 0.15,    // like sense: ~1 per 1600 m (the web cartridge: ~1 per 1400 m)
    pickupMinGap: 400,
    pickupY: 0.15,
    pickupScale: 1.3,
    ahead: 22,             // pull coins this many metres ahead ...
    behind: 2,             // ... up to this far behind ...
    side: 5,               // ... and this far to the side (all three lanes), at any height
    flyTime: 0.32,         // s from the coin's place to Spider-Man
    arc: 0.9,              // m the flight bows upward
    chest: 0.9,            // target height above the feet
  },

  // --- Bugle Manşeti (powerups/bugle.js): the Daily Bugle front page, x2 score multiplier ---
  bugle: {
    duration: 10,          // seconds of factor = 2
    pickupChance: 0.15,    // like the magnet: ~1 per 1600 m
    pickupMinGap: 400,
    pickupY: 0.15,
    pickupScale: 1.3,
  },

  // --- Örümcek Yayı (powerups/spring.js): web-spring shoes, a much higher jump ---
  spring: {
    duration: 10,          // seconds
    jumpScale: 1.7,        // a normal jump reaches this times the usual apex (~3.3 m, as before the higher jump)
    pickupChance: 0.15,
    pickupMinGap: 400,
    pickupY: 0.15,
    pickupScale: 1.3,
  },

  // --- Ağ Salınışı (powerups/swing.js): 8 s binalar arasında yüksekte ağla salınma ---
  swing: {
    duration: 8,           // seconds
    height: 6,             // m: the middle of the arc; a wagon roof is 2.88, so nothing reaches him
    arcRise: 1.2,          // the arc swings this much above and below `height`
    arcTime: 0.7,          // seconds per arc (the intro clip's swing cadence)
    takeoffTime: 0.5,      // s to rise to the arc ...
    landingTime: 0.8,      // ... and to get back down at the end (1.5 s grace after)
    pickupChance: 0.17,  // last in the extras order, so it only gets the blocks the others passed on: first one at ~3 km
    pickupMinGap: 500,
    pickupY: 0.15,
    pickupScale: 1.3,
    anchorAhead: 12,       // the web anchor on the facade: this far ahead of the arc's middle ...
    anchorRise: 26,        // ... and this far above the swing height (CONFIG.web.anchorSide: |x| 8 m)
    coinAhead: 22,         // the air coin ribbon is laid this far ahead (the magnet's reach)
    coinStop: 1,           // and stops this many seconds before the end
  },

  // --- Ağ Kuklası (powerups/decoy.js): a web cocoon towed behind him; Venom takes the bait ---
  decoy: {
    duration: 20,          // seconds he tows the cocoon: the first hit that would end the run is forgiven
    pickupChance: 0.16,  // last in the extras order, so it only gets the blocks the others passed on: first one at ~3 km
    pickupMinGap: 600,
    pickupY: 0.15,
    pickupScale: 1.3,
    behind: 20,            // a released cocoon is out of sight this far behind
    // towing: metres behind him, sideways sway, how much of a jump it follows, its size; it lies
    // low behind his feet, so in the chase camera it shows under him and never over the road ahead
    tow: { back: 1.9, sway: 0.35, lift: 0.45, follow: 6, scale: 1.15, spin: 0.55 },
    // the bait (s from the hit): cut to the front shot, Venom runs in, bites, finds out, cut back, run resumes
    bait: { hitStop: 0.07, shotIn: 0.4, venomIn: 0.35, bite: 1.0, fake: 1.85, out: 2.4, resume: 2.75, calm: 0.75 },
    // front shot: metres ahead of him (landscape .. tall portrait), to the side, above the floor
    shot: { near: 3.6, far: 5.6, side: 1.3, height: 1.8 },
    clearTime: 2,          // the road is cleared of everything reaching him within this many s ...
    grace: 0.9,            // ... and nothing collides for this long after the run resumes
    rampFrom: 0.45,        // the run picks up again from this share of its speed ...
    rampTime: 0.8,         // ... over this many s
  },

  // --- Duvar Koşusu (powerups/wall.js): 6 s running sideways on the wall beside the track ---
  wall: {
    duration: 6,           // seconds
    height: 3.2,           // m: his feet above the deck; above every train roof (2.88)
    x: 3.5,                // m: |x| of his feet; the comic wall face rises out of the trackside
                           // wall at 3.65, so his soles nearly touch it
    liftTime: 0.35,        // s to hop up to the wall ...
    landingTime: 0.5,      // ... and to drop back onto the deck at the end (1.5 s grace after)
    camBack: 2.4,          // m the camera pulls back: his feet stay inside a tall portrait frame
    pickupChance: 0.22,  // last in the extras order, so it only gets the blocks the others passed on: first one at ~3 km
    pickupMinGap: 600,
    pickupY: 0.15,
    pickupScale: 1.3,
    coinAhead: 22,         // the wall coin row is laid this far ahead
    coinStop: 0.8,         // and stops this many seconds before the end
  },

  // --- Örümcek İzi (powerups/tracer.js): a drone traces the open lane; staying on it pays ---
  tracer: {
    duration: 10,          // seconds the drone flies
    stepTime: 3,           // s on the traced lane per +1 of game.mult.temp (x3 at 9 s of the 10) ...
    maxTemp: 3,            // ... up to this
    ahead: 6,              // m the drone flies in front of the player
    height: 2.5,           // m above the deck
    leadTime: 3,           // s of track ahead the ribbon is already traced
    ribbonSpacing: 3,      // m between the ribbon's stamps ...
    ribbonTail: 8,         // ... and how far behind the player the strip is still drawn (m)
    ribbonWidth: 1.5,      // m across
    pickupChance: 0.32,  // last in the extras order, so it only gets the blocks the others passed on: first one at ~3 km
    pickupMinGap: 600,
    pickupY: 0.15,
    pickupScale: 1.3,
  },

  // --- Road events (11.5): Venom Hamlesi and Yeşil Cin baskını on a reserved zone ---
  events: {
    firstAt: 1200,         // m: first event zone is due (never in the first km)
    gapMin: 1400, gapMax: 2200, // m from a zone's end to the next due point ...
    gapEndless: 0.6,       // ... times this at endless k = 1
    tail: 2.0,             // s of reserved track beyond the event's duration (speed grows up to 1.5 m/s in 10 s)
    endMargin: 1.0,        // s: an event stops this long before its zone ends, whatever the clock says
    pickupClear: 9,        // s: no pickup this long before a zone is due (a flight would skip it)
    rowClear: 120,         // m after a zone before the next row obstacle
    hitHeight: 2.2,        // feet below this are hit (a normal jump, apex 1.95, does not dodge)
    laneHalf: 1.0,         // |player.x - laneX| below this = in that lane
    warnEasy: 1.3, warnHard: 0.9, warnEndless: 0.78,   // s of warning: start, difficultyMax, x at k = 1
    restEasy: 0.45, restHard: 0.15, restEndless: 0.6,  // s between a slam and the next warning
    switchSlack: 0.08,     // s added per lane to laneSwitchTime (a human's second swipe)
    inputSlack: 0.06,      // s added once
    doubleFrom: 0.5, doubleSpan: 1.0, doubleMax: 0.6,  // two-lane rows: chance = clamp((diff - from) / span, 0, max)
    senseActTime: 0.45,    // spider-sense moves him this long before a slam / blast (= sense.laneActTime)
    bonusTime: 12,         // s the reward multiplier lasts
    bonusClean: 3, bonusHit: 1, // game.mult.event after a flawless / a survived event
    venom:  { duration: 10, intro: 1.4, outro: 1.2, slamTime: 0.12, holdTime: 0.25, retractTime: 0.3,
              coinPerDodge: 5, cleanCoins: 25, dolly: 1.6, cameraRaise: 9.4, scale: 1.0, screenShare: 0.34 },
    goblin: { duration: 10, intro: 1.6, outro: 1.4, lead: 1.6, fly: 0.45, blastAhead: 0.6, blastBehind: 1.0,
              coinPerRow: 6, cleanCoins: 30, stationZ: -13, stationY: 3.5, height: 1.85 },
  },

  // --- Start-of-run intro clip (intro.js). Seconds unless noted; z is metres behind the
  //     player's start spot (the world stands still during the clip). ---
  intro: {
    swings: 3,
    swingTime: 0.7,        // per swing
    webEmptyTime: 0.3,     // the shot that does not come ("TIK TIK")
    fallTime: 0.5,
    rollTime: 0.5,
    roarTime: 0.55,
    screamTime: 0.5,
    runTime: 0.9,          // from the crouch to full start speed; the camera swings behind
    swingLength: 9,        // metres along the track per swing
    swingHigh: 7,          // height at the ends of a swing ...
    swingLow: 3.2,         // ... and at its lowest point
    emptyForward: 1.5,     // metres drifted during the failed shot
    fallForward: 4,
    rollDistance: 3.5,
    anchorHeight: 34,      // web anchors: this far above the swing's low point ...
    anchorAhead: 4,        // ... and this far ahead of it (toward the camera); out of frame
    anchorSide: 6,
    venomLag: 8,           // Venom runs this far behind during the swings
    venomLeap: 2.4,        // his leap height in the middle swing
    venomRoarGap: 3.2,     // how close he gets while roaring
    camSide: 1.4,          // reverse-angle camera: to the side ...
    camDistSwing: 10,      // ... and this far ahead of Spider-Man while he swings ...
    camDistGround: 6.5,    // ... and on the ground
    camHeight: 2.2,        // height above the deck (+ a share of Spider-Man's height)
    camFollowY: 0.45,
    orbitPullIn: 0.5,      // run phase: the camera orbit comes this much closer beside him ...
    orbitRise: 1.5,        // ... and this much higher
    fogNear: 14,           // tighter fog while the camera looks back down the track
    fogFar: 58,            // (hides the end of the track behind)
  },

  // --- Pattern generator (G2) ---
  seed: null,              // null = new random track each run; a number = same track every run
  patterns: {
    safeStart: 60,         // metres with no obstacles at run start
    reactionTime: 0.5,     // seconds a player needs to react (used for spacing)
    blockTimeEasy: 1.5,    // seconds of running per pattern block at the start ...
    blockTimeHard: 1.05,   // ... and at full difficulty (0.915 s at difficultyMax) ...
    blockTimeEndless: 0.76, // ... shrinking toward this in the endless phase (k -> 1)
    difficultyDistance: 2500, // metres until difficulty 1 (first phase) ...
    difficultyDistance2: 12000, // ... then it creeps on to difficultyMax over this many metres
    difficultyMax: 1.3,
    // Endless phase (after difficultyMax, ~8.8 min): difficulty keeps growing as
    // difficultyMax + endlessGain * ln(1 + metres past it / endlessScale), with no plateau.
    // The extra part h drives the "hard" knobs through k = h / (h + endlessHalf) (0 -> 1, never
    // quite there): tighter route spacing, jump->slide combos, fuller side lanes, more and
    // faster trains.
    endlessGain: 0.4,
    endlessScale: 5000,
    endlessHalf: 0.2,
    afterTimeHard: 0.72,   // route spacing after an obstacle shrinks to this share at k = 1
    comboChance: 0.55,     // chance of a 2nd route obstacle in the same block at k = 1
    sideSecondChance: 0.6, // chance of a 2nd obstacle in a side lane in the same block at k = 1
    sideGapHard: 2,        // random extra gap after side-lane obstacles: 0-6 m -> 0-this
    blockWeightHard: 2.5,  // extra weight of stationary wagons in side lanes at k = 1
    trainSpeedMinHard: 9,  // oncoming train speed range at k = 1
    trainSpeedMaxHard: 16,
    trainStart: 200,       // no oncoming trains before this distance
    checkGapTime: 0.6,     // tools/check-patterns.mjs: min seconds between two actions in a lane ...
    minReaction: 0.4,      // ... which may shrink to this in the endless phase (never lower)
    escapeLook: 1.5,       // s: a lane that ends must have had its sideways escape open for that
                           // reaction time within this long before the last moment (escape.js T2)
    // 13: difficulty by distance, separate from the speed curve. c = 0 up to `from` m (the track
    // stays as it was), rising evenly to 1 at `full` m and staying there. Every knob below is its
    // value at c = 1; the no-trap guard (escape.js) still refuses anything unfair.
    ramp: {
      from: 500, full: 3000,
      zigzag: 0.45,        // chance per block to plan a lane change of the route for the next block
      forceSwitch: 0.6,    // chance the lane the route just left gets a wall (the switch is needed)
      chain: 0.6,          // chance of a second route obstacle right after the first (jump -> slide)
      sideFill: 0.2,       // + chance a side lane gets an obstacle (fewer free lanes)
      sideSecond: 0.8,     // chance of a second side obstacle right after the first
      train: 5,            // + weight of oncoming trains in the side lanes
      pack: 0.6,           // side obstacles follow each other closer: placement spread and gap shrink by this
    },
    // Stage 11.5 row obstacles (gap / gate / girder) share one generator schedule.
    rows: {
      firstAt: 600,        // m: first gap
      gateAt: 1100,        // m: gates join
      girderAt: 1700,      // m: girders join
      gapMin: 260, gapMax: 520, // m between two rows (random in between) ...
      gapEndless: 0.7,     // ... times this at endless k = 1
      comboChance: 0.4,    // at k = 1: gap -> gate (or gate -> gap) back to back
      weights: { gap: 3, gate: 3, girder: 2.5 },
    },
  },
  city: {
    loop: 6000,
    districts: [['midtown', 0], ['chinatown', 1500], ['bridge', 2540], ['tunnel', 3340], ['neon', 3700], ['dawn', 5200]],
    announceAhead: 60,
    tunnel: [3330, 3360, 3670, 3700],
    cityFade: [2460, 2600, 3400, 3420],
    clearX: 4.6, clearY: 9.5,
    texScale: 1,
    // 15 Midtown facades, the owner's choice (tasarim/15-binalar.md §8): pal A Klasik New York /
    // B Canlı çizgi roman / C Koyu mürekkep; crown A bracketed cornice / B stepped, lit / C plain
    // parapet; light A Yumuşak / B Derin / C Düz. Designer's picks until the owner chooses.
    facade: { pal: 'A', crown: 'A', light: 'A' },
    obstacleGlow: 0.18,
    bridge: { railX: 5, railTop: 1, clamp: 0.08, towerTop: 32.8 },
    budget: { calls: 200, triangles: 400000, textureBytes: 80000000 }, // iPhone 13 and newer (owner 2026-12-06; was iPhone 11: 150 / 250k / 60 MB)
    chinatown: { bannerHeight: 0.9, sway: 3, hz: 0.7, ropeSag: 0.25, ropeColor: 0x3a2a1a },
    dragon: { rings: 12, sideOffset: 1.0, spacing: 0.75, waveY: 0.35, waveX: 0.2, jaw: 25, jawSwing: 10, jawHz: 0.6, ahead: 60, behind: 15 },
    boards: { tabela: 32, ads: 40, bugle: 24 },
    life: { birds: 12, steam: 39, weather: 160, sparks: 120,
      flock: { block: 400, chance: 0.7, offset: 80, spread: 240, first: 300, border: 100, range: 150, avoid: 15, launch: 34, ahead: 1.3, life: 2.2, fade: 0.3, scale: 1.6, flap: 9,
        fan: 70, vx: 4.5, vy: 5.5, lift: 3, forward: 5, pass: 12, easeAt: 0.5, easeTime: 0.4 },
      gull: { life: 12, flap: 3, peelX: 6, peelY: 2, endX: 30 },
      puff: { interval: 0.28, life: 3.4, rise: 4.2, drift: 0.5, radius: [0.4, 1.2], grow: 0.6, color: 0xf4f1e6, fog: 0.35 },
      blimp: { x: -34, sway: 6, period: 9, y: 44, z: -120, ry: -1.25 },
      fireworks: { shells: 11, interval: 0.7, live: 3, sparks: 40, life: 1.3, x: [-45, 45], y: [48, 70], z: -140,
        radius: 16, gravity: 3, size: 0.7, fade: 0.6, colors: [0xff2fa8, 0x22e6ff, 0xffe23a, 0x8cff3a, 0xffffff] },
      tape: { count: 140, life: 6, size: [0.18, 0.5, 0.02], colors: [0xffffff, 0xffd23a, 0xd8262c, 0x2f80ed],
        fall: 2.6, sway: 0.6, hz: 2.3, spin: 4, x: [4.8, 10], y: [2, 16], z: [-60, 0] },
      rain: { size: [0.03, 1.1, 0.03], rz: 0.2, color: 0xbfe6ff, opacity: 0.55, fall: 24, vx: -4.9, laneShare: 0.4,
        sheen: 0x24407a, intensity: 0.3, glow: 0.1 },
      snow: { size: [0.09, 0.09, 0.09], color: 0xffffff, opacity: 0.9, fall: 2.2, sway: 0.5, hz: 1.7,
        sheen: 0x8090c0, intensity: 0.12 },
      volume: { x: [-10, 10], y: [0, 16], z: [-45, 5] },
    },
    weather: [4200, 4240, 4460, 4500],
    stumbleNews: 600,
    liveEvery: 12,      // 14: s between two live Bugle pages (km / ghost passed / KIL PAYI master)
    liveBoards: 3,      // 14: the next Bugle boards that show a fresh live page
    repaintEvery: 1,
    phase: {
      DAY: { skyTop: 0x3f9eee, skyMid: 0x8fd0ff, horizon: 0xc9e9ff, fog: 0x9ad4ff, far: 0xa9c6e6, near: 0x8fb0d8, win: 0xffffff, skyWin: 0.2,
        hemiSky: 0xdff1ff, hemiGround: 0x6b5d50, hemiI: 1.6, sun: 0xfff1dc, sunI: 2.2, sunPos: [-6, 12, 6], tint: 0xffffff, sign: 0.9,
        winOn: 0, glow: 0, stars: 0, skyDots: 1, fogNear: 45, fogFar: 160, water: 0x2f86cc, lamp: 0.25, coin: 1, nightBlend: 0 },
      GOLDEN: { skyTop: 0x4f86d8, skyMid: 0xffc27a, horizon: 0xffe0a0, fog: 0xffcf96, far: 0xe0a084, near: 0xb9727e, win: 0xffe2a0, skyWin: 0.2,
        hemiSky: 0xffeedb, hemiGround: 0x7a5648, hemiI: 1.5, sun: 0xffd0a0, sunI: 2.5, sunPos: [-10, 5, 7], tint: 0xffdcb8, sign: 0.95,
        winOn: 0.1, glow: 0.35, stars: 0, skyDots: 1, fogNear: 44, fogFar: 158, water: 0xe0955c, lamp: 0.7, coin: 1.2, nightBlend: 0 },
      SUNSET: { skyTop: 0x35297a, skyMid: 0xe2507e, horizon: 0xffa040, fog: 0xf07c5c, far: 0x8a3f78, near: 0x552a60, win: 0xffd27a, skyWin: 0.5,
        hemiSky: 0xffe0dc, hemiGround: 0x6a4458, hemiI: 1.5, sun: 0xffc4a4, sunI: 2.1, sunPos: [-9, 4, 2], tint: 0x8a4a6c, sign: 1,
        winOn: 0.5, glow: 0.8, stars: 0.15, skyDots: 0.8, fogNear: 44, fogFar: 158, water: 0xd8556a, lamp: 1, coin: 1.5, nightBlend: 0.25 },
      NIGHT: { skyTop: 0x080a26, skyMid: 0x191c56, horizon: 0x3b2f80, fog: 0x1b1a4a, far: 0x1d1d48, near: 0x121236, win: 0xffd27a, skyWin: 0.9,
        hemiSky: 0xa8b6ff, hemiGround: 0x5a3a78, hemiI: 1.4, sun: 0xcfd8ff, sunI: 1.75, sunPos: [6, 12, 7], tint: 0x5a62a6, sign: 1,
        winOn: 0.85, glow: 1.15, stars: 1, skyDots: 0, fogNear: 42, fogFar: 155, water: 0x1a2a6a, lamp: 1, coin: 2.2, nightBlend: 1 },
      DAWN: { skyTop: 0x6b8fd8, skyMid: 0xf6b0c8, horizon: 0xffe0b8, fog: 0xf4c4cc, far: 0xb89ab8, near: 0x9a7aa8, win: 0xffe2a0, skyWin: 0.25,
        hemiSky: 0xffe0f0, hemiGround: 0x6a5670, hemiI: 1.5, sun: 0xffd0b0, sunI: 2.0, sunPos: [6, 6, 7], tint: 0xf0c4d4, sign: 0.95,
        winOn: 0.25, glow: 0.45, stars: 0.1, skyDots: 0.8, fogNear: 45, fogFar: 160, water: 0xc890b0, lamp: 0.6, coin: 1.2, nightBlend: 0.1 },
    },
    phaseKeys: [[0, 'DAY'], [1300, 'DAY'], [1700, 'GOLDEN'], [2440, 'GOLDEN'], [2700, 'SUNSET'], [3340, 'SUNSET'],
      [3520, 'NIGHT'], [5000, 'NIGHT'], [5300, 'DAWN'], [5650, 'DAWN'], [6000, 'DAY']],
    discKeys: [[0, 0.5, 0.95, 0, 0xfff0b0], [1300, 0.5, 0.95, 0, 0xfff0b0], [1700, 0.5, 0.42, 0.075, 0xfffbe0],
      [2440, 0.5, 0.3, 0.085, 0xfff6c8], [2700, 0.5, 0.27, 0.11, 0xfff0a0], [3340, 0.5, 0.2, 0.125, 0xffc070],
      [3341, 0.38, 0.6, 0.06, 0xf4f0d8], [5000, 0.38, 0.6, 0.06, 0xf4f0d8], [5300, 0.38, 0.5, 0, 0xf4f0d8],
      [5301, 0.5, 0.12, 0.07, 0xffb08a], [5650, 0.5, 0.26, 0.07, 0xfff0c8], [6000, 0.5, 0.95, 0, 0xfff0b0]],
    tunnelLook: { fog: 0x0a0b16, hemiSky: 0xbfe8ff, hemiI: 1.15, sunI: 1.0, coin: 3 },
  },
};
