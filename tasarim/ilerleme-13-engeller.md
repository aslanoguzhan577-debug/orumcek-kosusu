# 13 Engel adaleti — ilerleme (opus-13-engeller)

Brief: memory/gece-loglari/tarifler-13/o-engel-adaleti.md. Commit yok (yönetici yapar).

## Durum
- [x] Tuzağı yeniden üret: eski üretici 156/156 tohumda tuzak; sahibin durumu seed 918617 d=443.9 (sağ şerit bariyer 443.9, aynı şeritte vagon duvarı 453.1, orta şeritte karşıdan tren 445.2, sol şeritte alçak engel 443.6).
- [x] `src/escape.js` (yeni, saf): `descCells`, `createTrapScan` (`scan`, `mark`, `ok`), `CELL = 0.5`.
- [x] `src/patterns.js`: `_admit` + `_guardScan` (her engel kabulden önce pencere taraması; reddedilen yerleşmez), `reactionAt`, `rampAt`, `_train`, zigzag planı `_zig`; ramp düğmeleri.
- [x] `src/config.js`: `patterns.escapeLook = 1.5`, `patterns.ramp {...}`.
- [x] `tools/check-patterns.mjs`: C15 (kendi işaretleriyle 0.5 m hücre, escape.js taraması, başlangıç orta şerit, LENGTH+200 bilgi, LENGTH'e kadar rapor); sahibin durumu adlı regresyon; ramp testleri (0/500/1500/3000/6000, 500 m öncesi aynı, 3-6 km açık/kapalı); günlük tohumlara 2026-11-29/30 eklendi.
- [x] check-patterns yeşil (27 s; eskiden 8 s).
- [x] T2 sentetik testleri (göz kırpma kaçışı = tuzak, 1.5 s+ açık = adil).
- [x] Tüm kapılar yeşil: test-skills OK 3049160 (77 s), ui-hud 25/25, hero-specials %100, deep-audit geçti, check-quality OK, check-patterns OK (27 s), test-audio OK.
- [x] HARITA güncellendi; vault: adil-sonsuz-kosu-deseni genişletildi, receipt spidermanoyun-opus-13-engeller-engel-adaleti-2026-11-29.

## Kök neden
- check-patterns.mjs yalnızca "başlangıçtan sona en az bir yol var mı" diye bakıyordu (herhangi bir şerit). Oyuncunun girebildiği çıkmaz şeritlere bakmıyordu. Üretici yalnızca "route" şeridini koruyordu; yan şeritlere bariyer/alçak engel -> kısa süre sonra duvar ve yan şeritte tren konabiliyordu. Sahibin durumunda tek kurtuluş, bariyerden 1.3 s önce iki şerit sola geçmekti: eski kontrol bunu "yol var" sayıyordu.

## Kural (escape.js)
- Hücre 0.5 m, oyuncu mesafesine göre (tren yanındayken engel).
- Cömert model (oyuncu ne yapabilir): BLOCK dışı her yerden ilerle; her durumdan (havada, kayarken) laneSwitchTime içinde iki şeritte BLOCK yoksa şerit değiştir.
- Sıkı model (vaat): zıplama/kayma öncesi r s boş şerit; rampa girişi serbest; şerit değişimi kendi şeridi geçiş boyunca temiz, yeni şerit laneSwitchTime boş + min(r,0.5) boş/rampa ağzı.
- T1: çıkmaz şeritte son kaçış anından duvara kadar şerit boş olmalı (çıkmazın önünde zıplama/kayma/rampa yok). Sahibin tuzağı budur.
- T2: son kaçış anından önceki escapeLook (1.5 s) içinde kaçış toplam en az r açık olmalı; oyuncunun o şeritte olamayacağı hücreler açık sayılır.
- r = reactionAt(d): 0.6 s, endless'ta 0.4'e iner (değişmedi). Hız eğrisi değişmedi.

## Koruma (patterns.js `_admit`)
- Pencere: aday - v*(escapeLook+2)-20 m ile bilinen son engel arası; gelecek boş sayılır.
- Aday pencere başına yakın bir hücreyi (escapeLook kadar) mahkûm ediyorsa (aynı pencere adaysız ile kıyas) pencere geriye iki katına çıkar (en çok 512 m, sonra ret).
- Rampa açıkken (c > 0) reddedilen yan engelin yerine öbür tür denenir (duvar <-> geçilebilir).
- Hız: hız/tepki 2 m'de bir hesaplanır (pencereler aynı değerleri görür).

## Rampa (config patterns.ramp)
- c = rampAt(d): 500 m'ye kadar 0, 3000 m'de 1, sonra 1. c = 0 iken hiçbir yeni RNG çekilmez (500 m öncesi aynı; test ediliyor).
- zigzag 0.45 (sonraki blokta rota şerit değiştirir, hedef şerit blok sonuna kadar boşalır), forceSwitch 0.6 (terk edilen şeride duvar), chain 0.6 (rota üstünde ikinci engel), sideFill 0.2, sideSecond 0.8, train 5, pack 0.6.
- 3-6 km, 20 tohum, açık/kapalı: tren 502/374, rota şerit değişimi 488/287, engel 3117/2817.
- Bantlar (40 tohum; eski HEAD -> şimdi): 3-6 km engel/s 1.31 -> 1.39, tren/km 7.9 -> 8.4, tek boş şerit %9.6 -> %10.7, rota değişimi/s 0.11 -> 0.23. 0-500 m aynı (0.61 engel/s).

## Açık
- test-skills 27 s -> 77 s, check-patterns 8 s -> 27 s (koruma 30 km'de ~0.14 s). Daha hızlısı için artımlı tarama gerekir (yapılmadı).
- Bugünkü günlük parkur (2026-11-29) ~530 m'den sonra değişir.
- Güçlendirmelerin hız artışı (boost) tren buluşma noktasını kaydırabilir; modelde yok.
- Tarayıcıda oynanmadı.
