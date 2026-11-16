# 11.4 · Sıralı uygulama ve kabul

**Gelecek kod turunun tarifi. Bu tasarım turunda hiçbir oyun görevi uygulanmadı.** Önce HARITA ve ilgili kodu oku; mevcut hook zincirlerini grep et; bir görevi tamamla, kontrol kapısını geç, sonra diğerine başla. Görsel sadelik hedefi yok; mantıkta en küçük eksiksiz değişiklik. Tam metinler [ana tasarım](11-4-bir-kosu-daha.md),20 tarif [kapaklar](11-4-kapaklar.md); telefonda onay [prototipler](proto/11-4-son-sayfa.html). Task dosya yollarında `src/` dışındaki kısa isimler aynı src altındadır; aşağıda tümü açık yazılmıştır.

## Check gate after every task

Her görevden sonra proje kökünden **yedi komutu aynen** çalıştır:

```sh
node tools/test-skills.mjs
node tools/test-ui-hud-qa.mjs
node tools/test-hero-specials-qa.mjs
node tools/test-qa-deep-audit.mjs
node tools/check-quality.mjs
node tools/check-patterns.mjs
node tools/test-audio.mjs
```

Her assert mevcut dosyaya eklenir; yeni test framework/dependency yok. DOM kimliği değişirse mock aynı görevde güncellenir. Gelecek modül hazır olmadan unconditional import yok. Check failure kayıt altına alınır; “tasarımda öngörüldü” geçme sayılmaz. Her görevde current in-run HUD ve 11.2 caption/mission toast davranışının HEAD ile aynı kaldığını koru. Normal/daily seed tests ayrı; fairness guard kaldırılmaz. Yeni JSON fixture'ları testin içinde, kullanıcının localStorage'ı üzerinde deneme yok, clear() yok. Test çıktısını ilerleme dosyasına yaz; state değiştiren git/commit/push ayrı yetki işidir.

## 1 · Ölüm nedenini kaybetme — hard

Dosyalar: `src/obstacles.js`, `src/chaser.js`, `src/road-events.js`, `src/game.js`, `tools/test-skills.mjs`, `tools/test-qa-deep-audit.mjs`.

Önce bütün `gameOver/catchPlayer/onCrash/onSideStumble/eventHit` çağrılarını ara. Aynı hit nesnesini shared hook zincirinden geçir; eventHit source venom/goblin (tanımsız unknown). Neden whitelist train/wagon/car/barrier/overhead/gap/gate/girder/venom/venomEvent/bomb/unknown. Ana belgedeki `o.type` eşlemesi bağlayıcı; gerçek kaynakta `block` gibi başka tip varsa unknown'a düşürmek yerine listede belgeleyip aynı en yakın closure'a bağla. Tipleri masa başında varsayma. İlk kabul edilen ölüm nedenini mühürle, sonraki catch çağrılarını yok say. Araya armor/kukla/special absorb girebilmeli. Bus detail eskisine3 yeni optional alan ekleyebilir, eski3 alan asla kaldırılmaz.

Asserts: her gerçek obstacle tipi front hit doğru cause; iki side stumble venom; first side0 ölüm, affedilen spare0 ölüm, absorbed front0; event goblin'in ilk side hit'i0 ölüm, yakalamayı tetikleyen goblin hit bomb; aynı koşuda eski bomb sonra tren=>train; venom event=>venomEvent; gap pit=>gap, çatıdan yere düşme0; gameOver() parametresiz unknown, ikinci call0 yeni gameover;11 kahramanda absorb hook sırası aynı. Checker: bu görev animasyonu değiştirmez; mevcut suite regresyonu yok. Nedeni olmayan fixture'lar crash olmaz.

## 2 · Tek finalize ve güvenli run kimliği — hard

Dosyalar: `src/game.js`, `src/shop.js`, `src/missions.js`, yeni `src/run-results.js`, `src/ui.js` recordScore adapter, `tools/test-skills.mjs`, `tools/test-ui-hud-qa.mjs`.

RunSeq start'ta persist, id `v1:{seq}`; storage kapalı oturum id. T=0 freeze, son running kare skor formülünden sonra sonucu bir kere finalize et. RunClosing,runFinalized,lastPageReady ayrımı; shop run credit `lastRunCreditId` aynı wallet JSON'unda. Normal gameover listener yeni aynı API'ye geçer, çift ödeme yapmaz. Snapshot missions `{set,id,goal,start,end,done}`, en fazla3 görünür, fazlası listede. Menüye terk edilen koşu o ana dek kazanılan progress/coins bankalar, finished/daily-finished saymaz. Eski upgrades/charges/missions alanları korunur. Arşiv/pending-run yüklemesi tekrar finalize etmez.

Asserts: coin300/eventReward20=>wallet+320 tek; close→skip→gameover→reload toplam+320, +640 olmaz; pause/resume0 ek ödeme; menu abandon+mevcut coins ama runs0; pendingRun recovery idempotent; signature bozuk/null/NaN coin=>0, negative=>0; score son frame distance artışını içerir; missionSet değişiminde eski setin done rozetleri kaybolmaz. Her8 hero duration/stock fixture'ı eskisiyle eşit; bankedHeroCharge/Raimi cap2 korunur. Checker: snapshot/finalize bir sonraki task'a hazır ama eski ekran işlevsel; yeni visual olmadan lastPageReady eski beklemeyi kullanabilir.

## 3 · Album sayacı, migration, atomik ödül — hard

Dosyalar: yeni `src/album.js`, `src/shop.js`, `src/missions.js`, `src/game.js`, `tools/test-skills.mjs`, `tools/test-qa-deep-audit.mjs`.

`spidey.album.v1` ve shop `coverPaid` ana belgedeki şekil.20 unique issue; ödüller13×100+4×250+2×500+1000=4300. Sayaç max/set union, saf predicate'ler, storage guarded. Eski record raw key kalır, kanıtsız mesafe/earnedCoins çıkarılmaz. Migration `missions.level>=5`=>#14, base>=10=>#8; gerçek eski d varsa #2/3/4; eski geçerli score listesi=>runs>=1/#1. Her unlocked için tek shop.creditCover; paid durumu shop ile aynı JSON yazısında. Unknown version raw korunur. Slogan «ESKİ SAYILAR BULUNDU!»; write failure «KAYIT CİHAZA YAZILAMADI.»

Asserts: tüm20 sınır goal−1/goal/goal+1; duplicate unlock1 reward; reload1 reward; album-write fail/shop success ve tersinde sonraki retry toplam doğru; valid unlocked+bozuk counter unlocked kalır; []/null/string/badJSON boş,unknownv2 aynı byte'larla korunur; ledger paid=>cover restored; totalCoins10000 tek başına earnedCoins0; existing {s:100000} distance0; distance6000 gerçek eski field varsa #2/#3 open, #4locked; level4 set5 #14locked,level5open; first migration1 pay/second0. Counter lower merge düşmez, whitelist prototype injection yok. Checker: cüzdan tek yazıcı, shop save validator yeni alanları atmıyor, satın alınmış20lv geri düşmüyor.

## 4 · Gerçek koşu ve şehir kancalarını bağla — routine

Dosyalar: `src/album.js`, `src/city.js`, `src/city-life.js`, `src/city-dragon.js`, `src/city-chinatown.js`, `src/chaser.js`, `src/powerups/ironspider.js` (gerekiyorsa real activation adapter), `tools/test-skills.mjs`, `tools/test-hero-specials-qa.mjs`.

Mevcut events coin/eventReward/eventEnd/specialOn/ironOn; state distance/multiplier. citySight gerçek night/snow/ferry/dragon render koşulundan, her id/lap en çok1; hiçbir yeni HUD caption yok. Districts actual districtAt,60m erken announcer'ı kullanma. 3700m Neon gece; üçüncü tur weather k>0 ve count>0; ferry actual portal/frustum; dragon current head visibility/delta[-15,60], her tur. firstCleanStart ilk stumble'da donmalı. #20 yalnız venom/venomEvent gerçek gulp, skiple sayılır, diğer cause'lar0. Frustum/Box3 tamponları load'da allocate.

Asserts: districtEnter bridge d2480 tek başına bridge set'ine eklemez; actual2540 ekler; starting midtown sayılır. night3699false/3700true, tunnel3340false; snow16200 k0false,16201 count>0 true, ikinci gecefalse; scene pooled but offscreen0 sight, real visible1, repeated60frames1; dragon seed42 headD1742, delta60 visible/frustum1; eventEnd aborted clean=>0; hits1 clean yanlışsa0; specialOn eight unique8, costume0; quiet ironOn0/real10=>#16; clean stumble100m sonrası3km #11locked; no stumble2000 #11open. Checker: mevcut renderer bound ve403-loop soak sabit kalır.

## 5 · Seed'li günlük bağlam ve rekor arşivi — hard

Dosyalar: yeni `src/daily-course.js`, `src/run-results.js`, `src/game.js`, `src/obstacles.js`, `src/ui.js`, `src/city.js` recordPass okuyucusu, `tools/test-skills.mjs`, `tools/test-ui-hud-qa.mjs`. Kaynakta eski skor anahtarının iki okuyucusu var: ui.js ve city.js:561; ikisi de yeni arşivin bestScore görünümüne geçer, eski anahtar yalnız migration kaynağı kalır.

FNV-1a `orumcek-daily-v1|YYYY-MM-DD`; local date getter, UTC yok; context reset öncesi. `spidey.records.v1`, `spidey.daily.v1` ana belgede. Eski spidey.scores read-only, eski ikiz satırlar dahil archive; top5 görünüm. Tepe çarpan «TEPE ×10», legacy «×1 · ESKİ». Global best distance bağımsız, daily score/distance iki ayrı argmax. score0 gerçek finish kaydedilir. Gün değişimi aktif koşuyu değiştirmez; yeni start click anında yerel gün.

Asserts: test bağımsız FNV referansıyla2026-11-15,2026-11-16,2028-02-29; hash uint32,seed0 kabul; local23:59 ve00:01=>farklı seed, aynırun context aynı. New daily start ilk generated block günlükseed; normal start CONFIG.seed/null davranışı aynı. Migration old5+new1 =>archive6/top5, old raw aynı, duplicate old rows2 olarak kalır; reload0 extra; distance5000 score100 vs distance3000 score10000 bağımsız rekor; peak değişimleri1,10,2 badge10,score matematiği aynı. Comparator ties erken timestamp sonra id; legacy null distance bestDistance0; quota throw history truncate yok. Checker: UI/city old best reader yeni store'a geçer, skor/newRecord fanfarı yalnız1.

## 6 · Günlük yol eşitliği ve fairness — hard

Dosyalar: `src/curve.js`, `src/daily-course.js`, `src/patterns.js` ctx, `src/road-events.js`, `src/powerups/web.js`, kaynak taramasında state'e göre descriptor değiştiren diğer mevcut `src/powerups/*.js`, `tools/check-patterns.mjs`, `tools/test-skills.mjs`.

Genel generator algoritması/difficulty sabitleri aynı. curve RNG seed xor0x85ebca6b, plan başlangıçs0 `speedAt(s0)`; daily extras state'ten bağımsız, web daily chance=CONFIG.web.pickupChance, RNG roll yine unconditional; bütün extras sırayla kayıt edilir. RoadEvents günlük zone serial stream salt0x27d4eb2d; skipped zone sonraki zone planını değiştiremez. Mevcut player.lane aim'i daily plan'dan çıkar:8 pooled row, row başına ilk draw aim=floor(rng()*3), ardından mevcut nextRow'a2 draw, safePrev=[true,true,true], d=zone.d; zone başına24 draw. Üç konumun en kötü delta'sı warning floor'unu korur. Normal olayların oyuncuya nişan alma davranışı değişmez. Dinamik güvenlik/calm/absorb güçleri aynı kalır. Paylaşımda eşit ham yol, kişisel güçler açıklanır; güçler yasaklanmaz.

Asserts:11 hero×charge empty/full×production batch20/260m,seed[0,1,0xffffffff, günlük 3 örnek] descriptor obstacle/road/coin imzası eşit; collect sonrası kırılmış mesh ham descriptor listesini değiştirmez. curve at each100m for30km dt1/30,1/60 ve jet lookahead aynı; previous normal run→same daily seed eşit. Skip zone1=>zone2 günlük row plan aynı; her row için player lane0/1/2 aynı deadly dizi; üç başlangıç konumundan da floorW payı korunur, zone draw sayısı24. Farklı local day imzası farklı. `check-patterns` mevcut defaultların yanında bu explicit seeds aynı modeli geçer;150 deterministic seeds×30km,403 loop bounds; her generated row/zone reaksiyon>=0.4s, pool overflow0, coin trap0. Seed retry/hash mod/reaction gevşetme yasak. Checker: hiçbir sample seti “tüm uint32 seed ispatı” diye raporlanmaz; fairness invariant aynı yapısal üreticiden gelir.

## 7 · Yutma beat sequence, kamera, skip ve snapshot — hard

Dosyalar: yeni src/death-closer.js, src/main.js, src/game.js, src/chaser.js, src/camera.js, src/road-events.js, src/warmup.js, tools/test-skills.mjs, tools/check-quality.mjs. Modeller/pool görev8; task8 bitmeden görsel kabul yok.

- [ ] A trigger tablosundaki her file:line zincirini bağla; venom/venomEvent aynı B1–B5, diğer10cause yutma0. Special/armor expiry-before-hit ve hit-before-expiry absorb önceliği; halted öncesi scale/FOV update close owner'ını yazamaz.
- [ ] T0 snapshot normal render1/copy1/ek şehir pass0;768×432,8ms üstü512×288,copy hatası çizim fallback. Tek runId finalize/credit; eski catch/lunge/afterCaught+750ms gecikme0.
- [ ] B1 0–180(timeScale1→0 0–120linear/lunge); B2 180–400(wobble/scale/goo); B3 400–780(6spiral,580–760 üç60ms shake,±25°arm); B4 780–1200(2jaw24diş/dil4salya2göz/iris); B5 1200–1500(72pxBangers/4pxink/20uç/pop60/shake90/hold120/fade120). Her alt aralık/easing/hex ana tasarımla bire bir.
- [ ] C0 gerçek run camera; L ve D fit formülü/her beat offset(m)/look/FOV/easing,390/360/844 merkezleme/resize; near+.15/frustum1.10/dolly.35m/FOV60→56. RoadEvents dolly return close'a yazamaz.
- [ ] Fresh pointerdown;tap249ignored/250accepted→80ms siyah(scene/jaw/word/star kapanır);önceki tap kuyruk0;Enter/Space aynı;restart'a sızma0. Pause/hidden/pagehide her anda anında son sayfa,pending frame/audio0.
- [ ] Reduced0–100/100–220/220–380/380–560/560–800, yalnız opacity cross-fade;camera/root/arm/shake/wobble0;aynı skip/sonuç.
- [ ] Her diğer10cause kendi D1–D5 1500ms beat/part/camera/sound/cost tablosu;reduced800 ve250/80ms skip/pause/background aynı. Yutma part acquire0.

R-revizyonu: R2 balon (640/780, %3 metin, ekran içi 11×3), R3 koza nabzı, R5 harf stagger (12ms) ve R10 diğer kapanış DOM zenginleştirmesi bu göreve aittir.

Asserts:1499ready0/1500ready1;reduced799no/800yes;tap0/249ignored,250/779/1080/1380ready1credit1;pause0/hidden120ready1;ikinci gameover0.12neden×3viewport×11rig project bbox;C0 başlangıç eşit. Her çıkışta pool47available/0active,visibleMesh0,pendingAudio0,closerRAF0,camera owner=run;position/quaternion/FOV/shot/dolly/raise/tilt/kick **yeni start/intro öncesi** restore.17resize canvas1,son skor sabit,eski Off/dolly callback etkisi0.Tek main loop.

## 8 · Yutma models / pool ve diğer closer art — visual-spec

Dosyalar: yeni src/death-art.js, src/death-closer.js, src/config.js, src/warmup.js, src/main.js, src/fx.js, tools/test-skills.mjs.

- [ ] Load'da47part/2mergedmesh/siyah2032+renkli252=2284tri/texture0MB/geometri.300MB. Goo1,tendril6,koza1,jaw2,diş24,gum2,gloss4,eye2,tongue1,saliva4;DOM ink/word/star ve diğer closer ortak7+max4gag pooled. Runtime geometry/material/texture/vector/canvas allocation0.
- [ ] Reuse src/event-art.js:76 createTendrils,:77–81 toonMaterial gloss#ffffff/rim#c4d0ff,:82 TubeShape16×8,:103 tube.set;src/models/toon.js:477. Spiral θ=iπ/3+3πq,r=(.55−.10q)W,y=.02H+.70Hq;event4tüpü çalma,yeni outline mesh0.
- [ ] B2 wobble.035W/6θ/.025T,scale1→1.35/.14,goo radius.25W→1.10W/thickness.08H;B3 omuz±25°/3×60ms;B4 teeth24prism,eyes2×6vertex,tongue#c83b68,saliva4 x.2/.4/.6/.8 length.08→.55screen width3→1px,iris.75→0;B5 font72/ink4/star20uç/yellow#ffd23a/cream#fdf7e6. Hex/shape/size/part sayısı tek tek protoyla karşılaştırılır.
- [ ] MenuView.constructor src/camera.js:50–65 entry.box cache:11karakter ölçü tablosu, Hulk width1.3765/Kitty height1.7531, küçük-width spider1.1092. Kitty en küçük varsayma. T0scale/quaternion/armor kol union ve sweptarms;koza radius=max(W,D)/2+.18,H+.30.
- [ ] Diğer10cause gag parça/hex/radiusları, her pool iade/root/omuz/camera restore. Paylaşılan materyal dispose edilmez.

R-revizyonu: R3 koza/dokunaç ölçeği, R4 diş boy çarpanları+eğim, dil yalama 840–1000/geri1080, göz .12→.07 1000–1080; 47/2284 değişmez.

Asserts:47part/2mesh/2284tri,allocate-after-load0;100replay count/bytes sabit;11model+armor koza içinde760ms,Hulk/Kitty gerçek ölçü oranında;root/rig restore. Worst148+2=150call/198036+2284=200320tri/45962574Btexture;ek<=12/15000/1MB.Diğer closer0/0/0ek.360/390/844/reduced800,kan/flash0.GPU ölçümü task12,hesap cihaz testi sayılmaz.

## 9 · Son sayfayı mevcut ekran yerine koy — visual-spec

Dosyalar: `index.html` scr-over içi, `ui.css`, `src/ui.js`, `src/run-results.js`, `src/album.js`, `tools/test-ui-hud-qa.mjs`, `tools/test-skills.mjs`.

390×844 kesin y: header12/56,frame76/206,stats290/80,badges378/88,cover474/124,target606/56,CTA688/80,footer776/56.360×740:12/56,76/174,258/76,342/80,430/90,528/56,592/72,672/56.844×390: header12/56,body76/222,footer306/72; sol326,right482. Safe insets, gövde scroll; min font12, tüm secondary56. Exact cause metni3variants/runCount%3; ana son sayfa alt öğe koordinat tablosundaki her kutu/font/renk assert. Summary coin ve cover credit ayrı. S0 CTA aktif; counters220–780,rozet780/920/1060,big cover1120–1360; reduced100ms final. Hedef mission>=.80→cover>=.75→score→ilk1km. Menü/market/albüm geri dönüşü mühürlü sayfaya, tekrar ödeme0.

R-revizyonu: R6 GEĞİRK! (S420, 92×32, +7°, üç viewport konumu, burp sesi, yalnız venom/venomEvent, reduced100) ve R7 mini kapak aynı kahraman çizimi.

Asserts: tüm12 cause×3 copy36 boş değil; chooseTarget eşitlik set/id/issue stable, no eligible=>record, new record best+1; missionSet rollover old badges retained. Prototype coordinate arithmetic final CTA bottom832/728, layout landscape sum352+220+112+112+24=820; safe top47/bottom34'te CTA h>=72 and footer>=56 scroll. Rapid BİR DAHA×5 start1; old tapToStart false; share/album/result return no restart; Enter focused dialog no background start. UI node IDs unique, mocks updated. Checker: original HUD/caption classes unchanged, no gappy HUD band introduced.

## 10 ·20 kapak ve mobil albümü yap — visual-spec

Dosyalar: yeni `src/cover-art.js` (DOM SVG/canvas, no Three), `src/ui.js`, `index.html` scr-album/dialog, `ui.css`, `tools/test-ui-hud-qa.mjs`, `tools/test-skills.mjs`.

Kapaklar belgesinin300×400 gerçek tarifini uygula,20 ayrı motif ve palet. Menü mevcut2kolon grid yeni177×56/162×56 tile; album177/162 genişlik2kolon, yatay4×196 ve90×120 art. Şart/progress12/16 visible; locked silhouette/grayscale; kart button en az56. Detay portre350/320 genişlik,306×408/276×368 art; yatay676w/210×280 art. Native dialog focus/esc/backdrop/return; markete56px. Oyuncu adını textContent/escaped SVG text ile max12; `<script>` metin, kod değildir.

R-revizyonu: R1 sabit satır ölçüsü (305/285/213, art236/216/120) ve ölçümle kanıt; R7 heroes map (whitelist, spider default, menü/göç anı seçili kahraman), 11 kahraman çizimi ve «KAHRAMAN: {AD}»; R8 A/B/C/D atama ve başlık taşmaz.

Asserts:20 issue ve20 title, every issue art motif exists, reward sum4300; locked progress3.2/5km=>«3,2 / 5 km»,0/6,5/8; condition text lockedken kaybolmaz; evilname `</text><script>` SVG node yaratmaz. Name change unlocked count aynı; dialog focus trap/Escape returns opener; portrait/landscape dimensions min targets;20 open-close listeners1,canvas/card count stable21; album entry ücretsiz. Checker: Prototip art ile20 kapak görsel karşılaştırma; no `<img>`/remote image/library, fonts existing allowed, fonts offline fallback okunur.

## 11 · Günlük sticker, sonuç ve paylaşım — routine + visual-spec

Dosyalar: `src/ui.js`, `src/daily-course.js`, `index.html`, `ui.css`, `tools/test-ui-hud-qa.mjs`, `tools/test-skills.mjs`.

Menü yeni satırda album ve daily56px, mevcut tile görünümü; daily ön panel başlık, günün score/distance,72px BUGÜNÜ KOŞ!; owner adı aynı validation. Last page daily day/year + Parkurv1, normal/ günlük modu belirgin. Share tam beş satır ana belge metni,12.840/3.720m/tepe×10. Native share→clipboard→readonly select; AbortError sessiz. Gece değişimi «YENİ GÜN, YENİ PARKUR · {dd.mm.yyyy}». Eski güne resume aynıcontext, tekrar click güncelcontext. Normal OYNA normal.

R-revizyonu: R9 Daily Bugle paneli (masthead, GÜNÜN PARKURU, tarih yazıyla, HEADLINES.generic[gün%10]).

Asserts: navigator.share success1clip0,abort0clip,otherreject1clip; share absentclip1,cliprejecttextarea visible/select; promise reject handled no unhandledrejection; not secure clipboard absent samefallback; multiline Turkish copy exact; native user click dışında share0. Date23:59run→00:01death previousday record/share; next daily start newday; normal starter stale dailyfixedSeed kullanmaz. Shared line personal powers explanatory; günlük bestScore ve bestDistance different runId labels correct; #19 first death unlock, menu abandon0. Checker: popup/copy platform hata sonuç kaydını bozamaz, phone tek başparmak CTA/secondary height.

## 12 · Ses, bütçe ve son telefon kapısı — hard acceptance

Dosyalar: `src/audio.js`, `src/audio-logic.js` gerekirse, `src/music.js` yalnız double-fanfare guard gerekiyorsa, `tools/test-audio.mjs`, `tools/test-skills.mjs`, `tools/test-ui-hud-qa.mjs`, `tasarim/HARITA.md`, uygulama ilerleme dosyası.

SOUNDS venomLunge0/venomGoo180/venomWrap400/jawSnap1080/gulp1200ms bir (reduced0/100/220/500/560); gulpClose alias çift emit0, lastPagePanel540/660/780ms minGap100, coverSlap1120ms gain.10 C5/E5/G5×80ms; existing gameover/newRecord stinger çakışınca record kazanır, cover fanfar240ms sonra sessiz alanına kayar (sticker görseli beklemez), panel ticks duck .5. FX voice cap mevcut; music/sfx ayrı toggle. Bound150calls200320tri45962574 WebGLtexture; UI/compositor dahil tahsis üst sınır51116782B, geometri ek300000B. Snapshot8ms eşik/fallback512×288. Prewarm2mesh/47part;20dakika ısı/bellek/10restart, all11heroes,360×740/390×844/844×390. Gerçek phone unavailable ise rapor «SAHİP CİHAZ KONTROLÜ BEKLİYOR», geçti deme.

R-revizyonu: R6 burp sesi SOUNDS tarifinde (sine95→60Hz,140ms,gain.10).

Asserts: WebAudio fake gesture/mute/hidden cases; gulp skipbefore1200=>gulp sound0,after=>1; cover+newRecord overlapping no voice leak/double stinger; music on/off scorefanfare1;200closure/replay no texture/material/canvas growth; all seven check gate pass; album/daily storage malformed fixture old saved levels/stock remain byte/value equivalent. Checker: no server/11.6/no extra HUD/no forbidden facade dots, pool bound count printed per element; fake bounds gerçek GPU ölçümü diye yazılmaz. Harita yalnız gerçek uygulanmış son sözleşmeleri yansıtır; tamamlanmamış görev yoksa sonraki sahip onayına hazırlanır.

## Director decisions

Her seçilebilir ürün/görsel kararı ve varsayılanı; teknik invariant olan veri kaybetmeme,72/56px, bütçe ve fairness owner standing rule'dur ve seçenek değildir.

| Karar | Varsayılan |
|---|---|
| Ton / yutma şiddeti | Komik kapalı çene, kan yok; GULP cream/yellow, tek1500ms |
| Yutma hangi ölümlerde? | Yalnız saf Venom ve Venom event; tren/bomba kendi gag'i |
| Diğer neden ayrıntısı | train/wagon/car/low/high/gap/gate/girder ayrı; ikinci affedilmeyen sendeleme Venom;12 sebep ×3 copy |
| Kapanışın geçilmesi / reduced | Tap<250ignored,>=250fade80ms;pause/hidden son sayfa;reduced800ms |
| Fotoğraf | T0 normal render'dan tek768×432canvas;8ms üstü512×288 |
| Sayfa motion | Sayaç220–780ms,kapak1120ms;CTA baştan aktif |
| Hedef önceliği | Görev80%→kapak75%→puan rekoru→ilk1km |
| Kapak sırası | Verilen20 sıra; #5 gece; issue achievement kimliği |
| Kapak listesi |20/20koru, #18 mevcut ejder her tur, festival şartı yok |
| Kar ve gece tanımı | Dış Neon3700m;3turda gerçek görünen kar |
| Temiz2km | İlk2km, sonradan temiz seri değil |
| Zırh sayımı |10gerçek IronSpider;IronMan SFX hariç |
| Ödül ekonomisi |100/250/500/1000,toplam4300;first1km200;repeat0;fiyat ayarı sonraki denge turu |
| Altının albümde kullanımı |Kapak açma ücretsiz;reward mevcut markette harcanır;zorunlu yeni sink yok |
| Kapak görseli |300×400ink/paper/20ayrı motif; oyuncu isim max12; locked silhouette+şart |
| Menü büyümesi |Aynı2kolon tile;album+daily yeni satır;short screen scroll |
| Ödül sunumu |İlk büyük,sonraki en çok3 küçük;hepsi ücretsiz albümde |
| Eski save unlock |Yalnız kanıt,örneğin score'dan mesafe hesaplanmaz;kanıtlı ödül bir kez |
| Record multiplier |Tepe×N;legacy×1·ESKİ açıklaması;ortalama türetme yok |
| Record saklama |Arşiv kesilmez;top5sadece görünüm;mesafe ayrı |
| Günlük zaman sınırı |Yerel tarihFNV;aynı tarih/v1aynıhamyol;midnight aktifrun değişmez |
| Günlük güçler |Satınalınan güç/çarpanlar açık;kişisel oldukları share'de yazılı |
| Günlük tekrar |Sınırsız;daily score/distance2rekor;normalOYNA normal |
| Paylaşım |5satırtext;native→clipboard→select;görsel kart yok |
| Ses |Yumuşak yutma,paper slap,3nota;mute/voicecap korunur |
| Typeface/network |OnaylıBangers/Baloo2font linkleri;offline cursive/system fallback;image0 |
| Son onay |Prototip sahip onayı,sonra sırayla12kodgörevi;cihaz ölçümü kod turunda |

## Questions the code did not settle / fallbacks

| Soru / kanıt sınırı | Default |
|---|---|
| 148call bound iPhone gerçek pik mi? | Kod bound;150e kadar2mesh. Cihazda ölç;fazlaysa görsel yayınını beklet,check gevşetme. |
| Canvas kopyası iPhoneGPU'da kaçms? |768×432,8ms üstü512×288;contextloss sebep illüstrasyonu. Ölçülmedi. |
| Pelerin/kulak/8güç rig'leri koza içinde mi? |MenuView11bbox+T0scale/armor/sweptarms;Hulk geniş,Kitty yüksek;task8phone. |
| Tüm actual obstacle tip adları ana haritada mı? |Task1tip switch/kayıt tablosu taranır;beklenmeyenunknown güvenli copy,tip bulununca enyakın gag. |
| Eski score mesafeyi kanıtlar mı? |Hayır,mesafe0/null;gerçek dbest varsa içeaktar. |
| “Her gün herkes aynı” farklı timezone'da? |Aynı yerel tarih etiketi ve Parkurv1 aynı;sunuculu UTCzorunluluğu yok. |
| Aktif güçlerde event'ler atlanırsa adil mi? |Hamzone/descriptors eşit,güçlerkişisel;UIbunu açıklar,mesafe ayrı. Eşit inventory rankedmode bu aşamada yok. |
| Daily extras state tam etkisi |Task6bütünaddExtra callbacks taranır;daily state bağımsız production;test11skin+full/empty. Çözülemezse günlük tile devreye açılmaz. |
| Viewer “görme”yi gerçekten ölçer mi? |Render frustum kesişimi;oyuncunun baktığını izleyen takip yok. Lowqualityparticles0 ise karhenüzaçılmaz. |
| Storage engelli / quota dolu |Oturum belleği,uyarı,eski keysilinmez;kalıcılık garanti edilmiş sayılmaz. |
| Gelecek save v2 |Ham değer korunur,bellek modu ve sürüm mesajı;downgradeoverwrite yok. |
| Çok sekmede aynı anda koşu |Varsayılan tek aktif koşu;diğer sekme uyarısı/lock. Sunucusuz cross-device merge yok. |
| Fontlar çevrimdışı? |Yerleşik cursive/systemfallback;enaz12px,content scroll;font request görsel asset değildir. |
| Gerçek telefon/safearea görünüşü |Sahibinportrait/yataykontrolübekler;prototipstatik/runtimecheckcihazölçümüdeğil. |

## Completeness checklist

Her satır bağlayıcı task item/assert'tir. Tam sözleşme ana tasarım A/B/D ve kapaklar kaynak endeksidir; implementer «genel olarak var» diyerek alt öğeyi atlayamaz.

| İstenen satır / kabul assert'i | Task |
|---|---|
| Venom trigger: chaser catch, event ikinci hit, diğer bütün gameOver yolları file:line | 1,7 |
| Başka ölümde yutma0; special/armor sona ererken iki sıra ve absorb0closer | 1,7 |
| Toplam1500ms beş beat start/end/easing | 7 |
| B1 timeScale1→0 ramp ms, lunge ve kamera başlangıcı | 7 |
| B2 melt vertex wobble/scale/sculpted mesh, gloss hex, hero-width goo radius | 7,8 |
| B3 dokunaç6, mevcut geometry/material file:line reuse, spiral | 8 |
| B3 ayak→göğüs, arm flail±25°,3shake×60ms | 7,8 |
| B4 üst-alt2jaw,24diş ve prizma shape | 8 |
| B4 tongue hex/shape ve4saliva stretch/en | 8 |
| B4 beyaz2Venom eye shape, kamera inside, vignette iris | 7,8 |
| B5 black/GULP Bangers/ink outline/starburst hex | 8 |
| B5 390×844 size/position,shake amplitude,hold/fade→last page | 7,8 |
| Kamera başlangıcı gerçek run pose; her beat offset m/look/FOV/easing | 7 |
| Portre ve landscape merkezleme/fit/resize | 7,12 |
|11karakter measured bbox, mevcut measuring helper adı+file:line | 8 |
| Hulk ve Hello Kitty extreme ölçüm assert'i, kaynakla farklı en küçük varsayımının açıklaması | 8 |
| Tap>=250→son sayfa/fade hangi öğeler/80ms | 7 |
| Tap<250 ignored, önceki pointerup ignore | 7 |
| Background veya pause anında son sayfa; bekleyen clock/audio0 | 7,12 |
| Sound hook adları+beat, existing stinger reuse file:line | 7,12 |
| Her part load'da prebuilt ve pool, runtime allocation0 | 8 |
| Worst added draw/tri/textureMB tablosu; <=12/15000/1 | 8,12 |
| Yeni worst total<=150/250000/60MB | 8,12 |
| Reduced shake0/cross-fade/800ms/same ending | 7,12 |
| Cleanup pool/root/camera new run'dan önce restore ve asserts | 7,8 |
| Her gerçek diğer death cause ayrı beat ms/parts/camera/sound | 1,7,8,12 |
| Her diğer cause cost/reduced/skip/background | 7,8,12 |
| LAST PAGE her element x/y/w/h390×844 | 9,12 |
| LAST PAGE her element x/y/w/h360×740 | 9,12 |
| LAST PAGE her element x/y/w/h844×390 | 9,12 |
| Frozen-frame yöntemi/copy/fallback/cost | 7,12 |
| Bütün Türkçe copy, cause başına3varyant | 1,9 |
| Page open/panels/counter/badges one-by-one tam order/ms | 9 |
| Sıradaki hedef priority rule/eşitlik/fallback | 2,9 |
| Cover unlock sticker slap ms/parts/copy/sound | 9,12 |
| BİR DAHA>=72px,menu>=56px ve ilk andan etkin | 9,12 |
| Last page reduced motion100ms/finalprogress | 9 |
| COVER ALBUM20hook file:line/condition/progress/reward | 3,4,10 |
| COVER ALBUM20palettehex/artrecipe/locked/detail | 10 |
| FAIR RECORD keys/validation/oldsave migration/archive/top5view | 3,5 |
| DAILY keys/validation/oldsave migration | 3,5 |
| Günlük seed kesin FNV formula/vector/context | 5,6 |
| Share tam5satır/metin/isim/clipboard fallback | 11 |
| Midnight aktifrun önceki gün/newstart yeni gün | 5,11 |
| Gulp en az2task: models/pool + sequence/camera/skip | 8 +7 |
| Bu completeness section her isteği task numarasına bağlar | 1–12 |
| Yutma proto5beat gerçek saat/tap skip/Hulk-Kitty/landscape/reduced | 7,8,12 |
| Diğer protolar tüm görünür cause36copy/target/sticker/20cover/fairrecord/daily/midnight | 9,10,11,12 |
| Son rapor missing→added/finalgulpbeat/cost/unsettled | 12 |
| R1 albüm kartı sabit satır, ölçümle kanıt (prototip+oyun) | 10 |
| R2 koza balonu 640/780, %3 metin, ölçü/renk/kuyruk/−4°, ekran içi 11×3, reduced still | 7 |
| R3 koza+dokunaç nabzı 1+.08k / 1−.04k üç çırpınma | 7,8 |
| R4 diş boy çarpanları, uç eğimi, dil yalama .30→.70W, göz kısılma .12→.07 | 8 |
| R5 sözcük harf harf 12ms stagger, reduced yok | 7 |
| R6 GEĞİRK! etiketi S420, üç konum, burp sesi, yalnız Venom | 9,12 |
| R7 heroes map, 11 kahraman maskotu, KAHRAMAN satırı, mini kapak | 3,10 |
| R8 dört kompozisyon A/B/C/D ataması, başlık bandı taşmaz | 10 |
| R9 Daily Bugle günlük panel | 11 |
| R10 diğer kapanış zenginleştirmesi yalnız DOM | 7 |
| G1 her 12 neden yutma ile biter: neden beat'i 0–300 (sözcük isabet noktasında, çarpma çizgileri, .30 m kamera tekmesi, D2 geri tepme), yutma 300–1800; venom/venomEvent 0–1500 | 7,8 |
| G1 gap: çukura .6 m, B1'de kenara çekilme; Venom lunge yanda | 7 |
| G2 skip 250/80, pause/hidden, reduced 150+800=950, GEĞİRK!+burp her ölümde, #20 yalnız Venom, havuz/kamera 1800 sonra geri | 7,9,12 |
| G3 gerçek oyunda ekran görüntüsü kontrolü (390×844, 844×390; tren/bariyer/gap/Venom; Hulk/Kitty) | 12 |

Task10 ek assert:20cover hook+progress template endeksi20/20; reward/palette/art her issue'da; migration/error/pending reward görünür. Task11 ek assert:records eski×1 açıklaması,global score/distance ayrı,değişmez eski archive;geceyarısı demo aktifshare15/nextstart16. Task9 ek assert:empty/multi/fallback/error/migrated ve hedef4dal prototype seçimi;panel/badge başlangıç-progress sıfırdan değil start→final. Task12 son koşul:bu tasarım turunda yalnız11-4md/html/sharedjs/css ve ilerleme düzenlenir;game/git state değişmez;report anında agent/server/background job0.
