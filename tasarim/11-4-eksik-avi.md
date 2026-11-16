# 11.4 · Eksik avı (öz denetim, opus-11-4, 16.11.2026)

Liste: `s-eksik-avi.md` A1–E8 + yön revizyonu R1–R10. R değeri eski değerle çatışırsa R kazanır (ana belge «R · Yön revizyonu»). «Önce» = denetim başladığında (Görev7–12 kodu bitmişti), «Sonra» = bu turdaki düzeltmeden sonra. Test adları tırnak içinde; dosyalar: `tools/test-skills.mjs` (TS), `tools/test-ui-hud-qa.mjs` (UI), `tools/test-audio.mjs` (AU), `tools/check-quality.mjs` (CQ), `tasarim/proto/11-4-check.mjs` (PC).

## A · Yutma: sıra, kamera, geçiş (Görev 7)

| # | Önce | Kod | Kanıt | Sonra |
|---|---|---|---|---|
| A1 yalnız Venom/VenomEvent yutar | OK | `src/death-closer.js` begin `venom` bayrağı, `afterRender` acquire | TS «other10 acquire0», «other causes acquire0/draw0», gerçek Chaser/side/event zinciri | OK |
| A2 süre bitişi/darbe sırası, absorb0 | OK | önceki görev1/7 kodu | `test-qa-deep-audit` expiry-before/after, TS absorb | OK |
| A3 halt sonrası ölçek/FOV yazamaz | OK | `hero-specials.js` guard, `vfxCore` FOV iptali | TS «guard BEFORE scale/FOV», «stale FOV callback» | OK |
| A4 tek render+kopya, 768×432/512×288, fallback | OK | `death-closer.js` afterRender/drawFallback | TS «exactly one normal-pass copy», «slow fallback512», «copy error», CQ | OK |
| A5 tek finalize/kredi, 750 ms yok | OK | `game.js`, `ui.js` overAt | TS «credit before presentation», «production750delay0» | OK |
| A6 B1 0–120 lineer, lunge, kamera | OK | sampler `:32` | TS «0-120 linear», «B1 camera reaches40percent» | OK |
| A7 B2 erime + goo | OK | sampler; goo wobble `src/death-art.js` update | TS «wobble .035W», «goo start/end width», gerçek havuz | OK |
| A8 B3 6 dokunaç, 3×60 ms, ±25° | OK | sampler, `poseRoots`, art spiral | TS «shoulder25 degrees», «actual shoulder local z flail25» | OK |
| A9 B4 çene/24 diş/dil/4 salya/2 göz/iris | OK | `src/death-art.js`, DOM salya/iris | TS görev8 diş/dil/salya assert'leri, «iris diagonal .75» | OK |
| A10 B5 72px/ink4/20 uç/pop/shake/hold/fade | OK (R5 ile harf harf) | overlay, sampler | TS «viewport font», «twenty outer star tips», «pop», «hold120», «fade120linear», R5 | OK |
| A11 alt aralık/easing | OK | config `deathClose` | TS «design recipe», «actual bezier inversion», sınırlar | OK |
| A12 kamera C0, offset/FOV, near+.15, 1.10, .35, 60→56, merkez, resize, dolly dönüşü | OK | `paint` | TS «C1%40/FOV/mouth dolly», 12×3×11 projeksiyon, «17resize», «stale event dolly release0» | OK |
| A13 geçiş 249/250, 80 ms, taze dokunuş, Enter/Space | OK | `skip`, pointer/key handler | TS «tap…», «old pointerup ignored», «keyboard consumed» | OK |
| A14 pause/hidden/pagehide → son sayfa, bekleyen kare/ses 0 | OK | `finish` → `deathCloseCancel` → `audio.js` stopCloser | TS çıkış döngüsü; AU «cancel stops every tracked closer voice» | OK |
| A15 reduced 0/100/220/380/560/800, yalnız opaklık | OK | sampler; 3D parçalar %50'de kesilir (karar, aşağıda) | TS «reduced camera0/shake0/arm0/wobble0», «reduced still shows» | OK |
| A16 diğer 10 neden D1–D5 | OK | `C.gags`, paintOverlay | TS «independent ten-cause D recipe», «every D2…», reduced/skip/hidden | OK |
| A17 istenen assert'ler | OK | — | TS görev7 bloğu | OK |
| A18 her çıkışta havuz 47/0, görünür 0, ses 0, RAF 0, kamera/rig geri | OK | `finish`, `release` | TS «restored()», görev8 «all47 returned», «visibleMeshes0», AU iptal | OK |

## B · Yutma modelleri ve havuz (Görev 8)

| # | Önce | Kod | Kanıt | Sonra |
|---|---|---|---|---|
| B1 47 parça/2 mesh/2032+252/0 MB/≈.300 MB | OK | `src/death-art.js:14`,`:46` | TS «47 parts», «black2032», «colour252», «geometry reserve» | OK |
| B2 parça sayıları, DOM havuzu | OK | `DEATH_ART_PARTS`; overlay | TS «part table» | OK |
| B3 yükleme sonrası tahsis 0 | OK | update yalnız tampon yazar | TS «update allocates nothing», «100 replays reuse the same buffers» | OK |
| B4 tendril/toon/TubeShape yeniden kullanımı | OK (karar) | aynı toon reçetesi + 6 yeni `TubeShape(16,8)`; event'in 4 tüpü alınmadı, outline yok | TS «toon material», CQ ışık/doku yok | OK |
| B5 spiral formülü | OK | update dokunaç döngüsü | görsel + containment testi (formül kodda; ayrı sayısal assert yok, aşağıda not) | OK |
| B6 wobble/ölçek/goo | OK | sampler + goo update | TS «meltY/meltXZ», «goo … width», «wobble» | OK |
| B7 omuz ±25°, 3×60 | OK | `poseRoots` | TS | OK |
| B8 24 prizma, 2×6 göz, dil #c83b68, salya, iris | OK (R4) | art + overlay | TS R4/salya assert'leri; config hex | OK |
| B9 B5 72/4/20/#ffd23a/#fdf7e6 | OK | overlay | TS «design recipe», «twenty outer star tips» | OK |
| B10 prototipe göre farklar | OK (liste) | — | Farklar: koza süper-elips n=8 + .05 m gömme (gerçek köşeleri içine almak için), ağız içi gloss quad 0/1 ile (ayrı parça değil), salya DOM'da (mesh quad'ları çökük), çeneler 3D kutu (prototipte SVG), dil açıklığın %85'iyle sınırlı | OK |
| B11 MenuView ölçüsü, Hulk/Kitty/spider, T0 ölçek, zırh, kollar, koza ölçüsü | OK | closer `begin` box; art koza | TS «every vertex of rig … inside the cocoon at759» (11 rig + zırh × 3 viewport), «Hulk width», «Kitty height», «spider small width» | OK |
| B12 diğer gag parçaları/renk/yarıçap, iade | OK | overlay gag | TS «each D gag part count», recipe | OK |
| B13 assert'ler + bütçe + ek ≤12/15000/1MB | NO ASSERT (ek sınır) | — | TS «added <= 12 calls / 15000 triangles / 0 of 1 MB texture» eklendi; «worst 150/200320/45962574» | OK |

## C · Son sayfa (Görev 9)

| # | Önce | Kod | Kanıt | Sonra |
|---|---|---|---|---|
| C1 390×844 y/h | OK | `ui.css` son sayfa bloğu | UI «390x844 body rows…», tarayıcı ölçümü (ilerleme dosyası) | OK |
| C2 360×740 | OK | aynı | UI «360x740 body rows…», tarayıcı ölçümü | OK |
| C3 844×390 | OK | aynı | UI «844x390 footer…», tarayıcı ölçümü | OK |
| C4 safe alan, gövde kayar, ≥12 px, ikincil 56 | NO ASSERT (safe alan) | `env(safe-area-inset-*)` padding | 56/12 px assert'li; **47/34 inset'le ölçüm yapılmadı** | NO ASSERT |
| C5 36 metin, runCount%3 | OK | `paintLastPage` | UI «cause copy variant runsBefore%3», TS 36 metin | OK |
| C6 her kutu/font/renk assert'li | NO ASSERT | — | Satırlar ve R6 assert'li; alt öğe kutuları (etiket, sözcük, anlatı, mini kapak) yalnız tarayıcıda ölçüldü, otomatik assert yok | NO ASSERT |
| C7 koşu altını / kapak ödülü ayrı | OK | KOŞU ALTINI hücresi, «KAPAK +N ALTIN» satırı | UI özet satırı | OK |
| C8 S0'dan etkin CTA, sayaç/rozet/kapak zamanları, reduced 100 | OK | `openLastPage`, CSS | UI «last page clock», CSS assert'leri | OK |
| C9 hedef önceliği | WRONG (kapak dalı ölüydü: finalize kapak listesi vermiyordu) | `src/album.js` `covers()`, `src/game.js` finalize, `src/run-results.js:88` | UI «album covers reach chooseTarget», «cover target copy», «never stored» | OK |
| C10 albüm/market/menüden mühürlü sayfaya dönüş, çift ödeme 0 | NO ASSERT | `openAlbum` dönüş yeri, `lp-settled` | finalize tekliği assert'li; dönüş akışı ayrıca test edilmedi | NO ASSERT |
| C11 assert listesi | NO ASSERT (çift dokunuş, Enter, safe alan) | `startRun` çift başlatma koruması eklendi (`src/ui.js` startRun) | UI «five fast BİR DAHA! taps start exactly one run», benzersiz ID'ler; Enter-dialog ve safe-alan testi yok | NO ASSERT |
| C12 durumlar prototiple | NO ASSERT | boş/çoklu/fallback/hata/göç metinleri kodda | yalnız boş + fallback metni assert'li | NO ASSERT |

## D · Kapak albümü (Görev 10)

| # | Önce | Kod | Kanıt | Sonra |
|---|---|---|---|---|
| D1 20 kapak reçetesi, img yok | OK | `src/cover-art.js` | UI 20 kapak döngüsü, PC | OK |
| D2 menü tile 177×56/162×56 | NO ASSERT | mevcut 2 kolon grid, `b-album`/`b-daily` | yalnız ≥56 CSS; genişlik ölçülmedi (önizleme sunucusu kapandı) | NO ASSERT |
| D3 grid 177/162, yatay 4×196 + 90×120, 12/16, ≥56 | OK (R1) | `ui.css` albüm bloğu | UI R1 CSS assert'leri, tarayıcı ölçümü | OK |
| D4 detay 350/320, 306×408/276×368, yatay 676/210×280, native dialog | NO ASSERT (dikey ölçüler) | CSS + `openCover`/`closeCover` | UI «detail 350/306x408, 320/276x368, landscape 676/210x280» eklendi; yatay tarayıcıda x84 w676 | OK |
| D5 isim escape, `</text><script>` düğüm üretmez | OK | `cover-art.js` esc | UI kapak döngüsü | OK |
| D6 hook/koşul/ilerleme/ödül, 4300 | OK | config + album | TS görev3/4, UI ilerleme metinleri | OK |
| D7 assert listesi | NO ASSERT (yeniden adlandırma, albüm ücretsiz) | — | 20 aç/kapa, KAHRAMAN, ilerleme metinleri assert'li; ad değişimi ve ücretsizlik ayrı assert'siz | NO ASSERT |
| D8 oyun kapakları = prototip | NO ASSERT | — | PC «game cover = prototype cover» 20×4 kahraman + 20 kilitli eklendi | OK |

## E · Günlük parkur (Görev 11)

| # | Önce | Kod | Kanıt | Sonra |
|---|---|---|---|---|
| E1 album+daily tile yeni satır, 56 | OK | `index.html` menu-tiles | UI sticker CSS | OK |
| E2 panel, bugünün skor/mesafe, 72 px, ad doğrulaması | OK (R9) | `#scr-daily`, `startDaily` | UI «11.4/11» | OK |
| E3 son sayfada gün/yıl + Parkur v1 | OK | `paintLastPage` | UI «daily day + Parkur v1» | OK |
| E4 5 satır | OK | `dailyShareText` | UI «exact five lines», fixture | OK |
| E5 share → clipboard → seçili metin, Abort sessiz | OK | `shareRun` | UI zincir assert'leri | OK |
| E6 gece yarısı | NO ASSERT (yeni gün satırı) | `paintLastPage` | UI «midnight line» eklendi; gün donması TS görev5 | OK |
| E7 assert listesi | OK (güvensiz bağlamda clipboard yokluğu = aynı dal, ayrı test yok) | — | UI zinciri, TS görev5 günlük rekor/#19 | OK |
| E8 günlük ekran prototiple | NO ASSERT | aynı Bugle yapısı | oyun ekranı tarayıcıda karşılaştırılamadı (önizleme sunucusu kapandı) | NO ASSERT |

## R · Yön revizyonu

| # | Kod | Kanıt | Durum |
|---|---|---|---|
| R1 albüm satırları | `ui.css` albüm, prototip CSS | PC + tarayıcı `measureAlbum` (3 viewport), UI R1 CSS | OK |
| R2 koza balonu | `death-closer.js:68`,`:125`,`:223`,`:382` | TS R2 pencere/pop/metin/11×3 ekran içi | OK |
| R3 koza nabzı | sampler, art | TS R3 | OK |
| R4 sırıtış/yalama/kısılma | sampler, art | TS R4 + görev8 projeksiyon | OK |
| R5 harf harf | sampler, overlay | TS R5 | OK |
| R6 GEĞİRK! + burp | `ui.css`, `paintLastPage`, `audio.js` burp | UI R6 CSS/görünürlük, AU burp | OK |
| R7 kahramanın kapakta | `album.js` heroes, `cover-art.js` | UI hero bellek/çizim, PC | OK |
| R8 dört kompozisyon | `cover-art.js` | UI + PC atama | OK |
| R9 Bugle paneli | `#scr-daily`, `bugleHeadline` | UI «11.4/11» | OK |
| R10 diğer kapanışlar | harf harf pop tüm sözcüklerde | TS R5 | OK |

## Sayım

69 madde (A18 + B13 + C12 + D8 + E8 = 59, R1–R10 = 10).
Önce: OK 56, WRONG 1 (C9), MISSING 0, NO ASSERT 12 (B13, C4, C6, C10, C11, C12, D2, D4, D7, D8, E6, E8); R1–R10 hepsi OK.
Sonra: OK 61, WRONG 0, MISSING 0, NO ASSERT 8 — **C4, C6, C10, C11 (Enter/safe alan kısmı), C12, D2, D7, E8**.

Kalanların nedeni: hepsi gerçek tarayıcı/telefon ölçümü veya ekran akışı ister; önizleme sunucusu denetim sırasında kapandı (önizleme paneli de gizliydi), mock DOM layout ölçemez. Kod tarafı mevcut; yalnız otomatik kanıt eksik.

Kararlar (sahip bakmalı): reduced modda opak 3D yutma parçaları %50'de kesilerek görünür (DOM katmanları yumuşak solar); koza n=8 «fıçı» profil + .05 m gömme; ağız içi gloss quad'larla; B5 formül sayısal assert'i yerine gerçek vertex içerme testi.
