# İlerleme 16 tren + engel (opus-16-tren-engel)

Başlangıç 09:27 (İstanbul), durdurma 10:00. Süre çok kısa: önce tasarım belgesi, sonra en küçük çalışan prototip.

## Yapıldı
- Brief okundu; 15-binalar.html / kit / check incelendi. Engeller `src/obstacle-art.js`: her tür BİR InstancedMesh, renk vertex renginde, tek toon malzeme. Yani zenginleştirme = aynı mesh'in geometrisini değiştirmek: +0 çizim çağrısı, +0 doku belleği.

## Sırada
1. tasarim/16-tren-engel.md (tasarım + bütçe + kararlar + görev listesi)
2. tasarim/proto/16-tren-engel-art.js (yeni geometri kurucuları), 16-tren-engel-kit.js (mesh.geometry takası), 16-tren-engel.html, 16-tren-engel-check.mjs
3. Kapı testleri

## 09:35 güncelleme
- KAPSAM DEĞİŞTİ (yönetici): bu ajan yalnız TRENLER. Engeller başka ajanda (16-engeller.*). src/obstacle-art.js'ye dokunulmaz.
- Yazıldı: tasarim/proto/16-tren-engel-art.js (buildCar A/B/C, trainMaterial: bölge = uv.x, aCar örnek niteliği), 16-tren-engel-kit.js (wagon InstancedMesh geometri+malzeme takası, _addObstacle/art.begin/art.add sarmalayıcıları), 16-tren-engel.html. node --check temiz.
- Sırada: tarayıcıda bakış (sunucu kapalıydı), 16-tren-engel-check.mjs, 16-tren-engel.md, kapı testleri.

## 09:44 güncelleme
- tasarim/16-tren-engel.md yazıldı (tasarım, bütçe, kesin kararlar, kod görevleri). Kaburgalar 3 uzun çubuğa indirildi: araba 948 üçgen (kabuk dahil), en kötü an +30 720 → ~235 600.
- 16-tren-engel-check.mjs OK. Kapı testlerinin hepsi yeşil (test-skills OK 3132741, ui-hud 25/25, hero-specials, deep-audit, quality, patterns, audio).
- Prototipe VİTRİN düğmesi eklendi (donmuş sahnede sıradaki trene 3/4 önden kamera). Tarayıcıda A AKŞAM vitrin görüldü: C:\Users\aslan_8ffewmw\AppData\Local\Temp\orumcek-16-tren-engel\tren-A-aksam-vitrin.jpg
- Kalan: B/C ve gece + karşıdan gelen tren ekran görüntüsü, vault kaydı, rapor.

## Son durum (rapor verildi)
- Teslimler diskte: tasarim/16-tren-engel.md, proto/16-tren-engel.html, -art.js, -kit.js, -check.mjs. Kapı testleri yeşil, check OK.
- Vault: not knowledge/concepts/instancedmesh-ornek-basi-gorunum.md, receipt spidermanoyun-opus-16-tren-engel-trenler-2026-11-30.
- Halef için: B/C ve karşıdan gelen trenin gece görüntüsünü vitrinle çek (koşu >500 m sonra), sonra sahibe A/B/C sor.

## Son durum (rapor verildi)
- Diskteki teslimler: tasarim/16-tren-engel.md, proto/16-tren-engel.html, -art.js, -kit.js, -check.mjs. Kapı testleri yeşil, check OK.
- Vault: not knowledge/concepts/instancedmesh-ornek-basi-gorunum.md, receipt spidermanoyun-opus-16-tren-engel-trenler-2026-11-30.
- Halef için: B/C'yi ve karşıdan gelen trenin gece görüntüsünü vitrinle çek (koşu >500 m sonra), sonra sahibe A/B/C'yi sor.
