# İlerleme 15 · binalar (opus-15-binalar)

Durum: TAMAM, yönetici kontrolü bekliyor (2026-11-30). Oyun kodu (src/) değişmedi; her şey tasarim/ altında.

## Yapılanlar
- `tasarim/proto/15-binalar-tex.js`: 5 tip (B brownstone, W walk-up, D deco, L loft, G cam) x rol (gövde/bant/dükkan/kapı/taç) = 32 hücre, 2048x1024 gündüz + 1024x512 gece atlası; renk + sınıf maskesi tek kodla iki geçiş (`pen`). Paletler A/B/C, taç A/B/C, ışık A/B/C. `chooseType` / `choosePalette` sokak ritmi.
- `tasarim/proto/15-binalar-kit.js`: city.js buildVariant'ın AYNI rng sırasıyla kopyası (Bugle çapaları, yükseklikler aynı) + ikinci rng ile tip/palet/kapı; `Facade2` (aBld özelliği), `extras` (dükkan saçağı, stoop, deco payeleri + kademeler, loft sütunları, kornişler), `FRAG_*` gölgelendirici parçaları, `bake`, `install`/`assign`/`setOpt`/`stats`.
- `tasarim/proto/15-binalar.html`: oyun srcdoc iframe'de, Storage yazmaları bellekte; ÖNCE/SONRA, GÜN/AKŞAM/GECE, RENK/TAÇ/IŞIK A-B-C, DUR, GİZLE.
- Hata bulundu ve düzeltildi: gece pencerelerinde piksel kumlanması (enterpolasyonlu tohumun hash'i) -> tamsayı tohum + flat varying.

## Ölçümler (masaüstü Chromium, gizli pano; fps geçersiz)
- Aynı kare önce/sonra: 83/83 çağrı (+0), 91204 -> 92894 üçgen. Tünel aralığı karesi 76/76, 87276 -> 87950.
- Varyant başına üçgen: eski ort 2680 / en çok 3430; yeni taç A 2760/3712, B 2824/3784, C 2584/3452. En kötü +354 x 13 bölüm = +4602.
- Doku: yeni 11.18 MB + 2.80 MB, eski midtown 5.59 + 1.40 -> net +6.99 MB. Boyama (bake) ~44 ms masaüstü, seçenek değişimi ~200 ms.

## Ekran görüntüleri
C:\Users\aslan_8ffewmw\AppData\Local\Temp\orumcek-15-binalar\ (00-11)

- `tasarim/proto/15-binalar-check.mjs`: OK (32 hücre x 27 seçenek, 6 px'ten küçük daire yok, komşu kuralı 20000 sokak, depolama koruması, tek fetch, src/ dokunulmamış).
- `tasarim/15-binalar.md`: tasarım, bütçe, Kesin kararlar, kodlama görev listesi.
- Kapı: test-skills, test-ui-hud-qa, test-hero-specials-qa, test-qa-deep-audit, check-quality, check-patterns, test-audio hepsi çıkış 0.

## Kalan
- Sahibin telefonda A/B/C seçimi; gerçek iPhone ölçümü; sonra 15-binalar.md §10 kodlama görevleri.
