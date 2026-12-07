# İlerleme 19 — Ağ Kuklası (görünür koza + yem sahnesi)

Ajan: opus-19-ag-kuklasi · 2026-12-07 · tarif: memory/gece-loglari/tarifler-19/o-ag-kuklasi.md

## Yapılanlar (dosya:satır yaklaşık)
- `src/powerups/decoy.js` baştan: çekilen koza (spin → tow → left), `_bait` (onFrontHit + absorbCatch
  ZİNCİRİ), `_baitStep` vuruş saati, `_poseVenom`, `_holdCocoon`, `_resume` + `_rampStep`, `drawInk`
  (ip, sarılan ipek, ipek kırpıntıları, kafada dönen 2 örümcek, Venom'un "?"'i).
- `src/config.js` decoy: tow / bait (hitStop 0.07, shotIn .3, venomIn .35, bite 1.0, fake 1.85,
  out 2.4, resume 2.75, calm ×0.75) / shot / clearTime 2 / grace 0.9 / rampFrom .45 / rampTime .8.
- `src/chaser.js` update: `mode === 'bait'` iken kendi işini bırakır (decoy clipPose ile oynatır).
- `src/models/venom.js`: 'chomp' (iki ısırık + köpek gibi sallama; model `.shake` yayınlar), 'huh'.
- `src/models/spiderman.js`: 'dazed' (oturur, kafa döner), 'dazedUp' (çömelip kalkar, kafa sallar).
- `src/pickup-art.js`: createDecoyDummy (kutu kukla) silindi → createDecoyCocoon (pickup kozası, ~1 m).
- `src/fx.js`: WORDS.ham "HAM!" (+1 512x384 tuval = 0.79 MB); decoyUse (GÜM!, toz, temizlenen
  engellere ipek bulutu, yıldızlar = mevcut dizzy işaretleri), decoyBite, decoyFake, decoyPoof;
  headY oturunca 0.3 m aşağı.
- `src/audio.js` SOUNDS: decoyUse (bonk), decoyBite (ham), decoyFake (womp womp).
- `tools/stub-hooks.mjs`: createDecoyCocoon stub. `tools/test-decoy.mjs` yeni (51 kontrol).
- `tools/test-skills.mjs`: decoy bloğu ve 11.4/1 doll satırı yeni kurala çevrildi.

## Kararlar
- Affedilen: tüm ön çarpmalar, ray boşluğu (boşluk yamanır), Venom'un yakalayacağı tökezleme.
- Yan tökezleme sarmalayıcısı kaldırıldı: düz tökezleme Venom'u çağırır, koza koşuyu bitirecek
  vuruşu bekler (eski: ilk tökezleme sessizce affedilip güç bitiyordu → yem sahnesi kaçardı).
- Dünya `game.halted` ile durur (yakalama mekanizması); tracer/duvar/salınış/yol olayı halt'ta
  kendini bitirir (mevcut davranış) — not edildi.
- Yol: (hız+engel hızı)×2 s içindeki her şey + arkada 14 m'ye kadar (boşluk hariç) silinir;
  ön çekimde önünü kapatmasın diye 7 m içindeki şerit paraları sessizce sayılır.
- Kamera: cameraRig.setShot/clearShot anlık kesme + 3 karelik çizgi roman paneli; azaltılmışta düz kesme.

## Ölçümler (tarayıcı, 390x844, renderer.info)
- Sahne (bu an): 80 çağrı / 89k üçgen; koza çekilirken 89 / 99k; yem sahnesi tepe 102 / 104k (1.0 s,
  Venom dahil). Venom 23 çağrı (normal yakın kovalamada da var: 103 çağrı); koza 5 çağrı ~1.5k
  üçgen; mürekkep ortak tek çağrı. Yeni doku: HAM! tuvali 512x384x4 = 786 432 B. Yeni ışık/geçiş yok.

## Kontak föyleri (C:\Users\aslan_8ffewmw\AppData\Local\Temp\orumcek-19-kukla\)
- 19-tow-portrait.jpg, 19-tow-landscape.jpg, 19-bait-portrait.jpg, 19-bait-landscape.jpg,
  19-bait-closeup-portrait.jpg

## Kapı (hepsi yeşil, 2026-12-07)
test-decoy 52, test-skills 3135764, ui-hud 25/25, hero-specials 100 %, deep-audit OK, check-quality,
check-patterns, test-audio, check-transit, test-camera, vfx a-e.

## Düzeltme 2026-12-07 (yönetici: kamera geçişleri)
- Sorun: setShot karışımının ortasında kare ya yalnız raylar (0.50 s, dik aşağı) ya da dev kahraman
  kafası (2.55 s) — telefonda hata gibi.
- Seçim: süpürme yerine çizgi roman kesmesi. Giriş ve çıkış anında `setShot(..., true)` /
  `clearShot()+shotBlend=0` ve `decoyCut {calm}` olayı; fx.js 3 kare mürekkep mavisi panel
  (impactFrame bg 0x2a3f66, kahraman panelin önünde; beyaz flaş yok). Azaltılmış hareket: düz kesme,
  panel yok. shotIn 0.3 → 0.4 (GÜM! 0.36 sn'de söner, ön çekimde dev yazı kalmaz).
- Föyler: 19-cuts-portrait.jpg, 19-cuts-landscape.jpg (kare kare, 1/60), 19-bait-portrait.jpg ve
  19-bait-landscape.jpg yeniden (gerçek zamanlı adımlama: panel telefondaki gibi söner).
- test-decoy 54 kontrol (kesme anlık, iki decoyCut, azaltılmışta calm); tüm kapı yeşil.

## Kalan / doğrulanamayan
- Gerçek iPhone'da görülmedi; ses yalnız kodda (tarayıcıda duyulmadı); azaltılmış hareket yalnız
  testle (görsel föy yok). (Kamera süpürmesi kesmeyle değiştirildi, bkz. düzeltme.)
