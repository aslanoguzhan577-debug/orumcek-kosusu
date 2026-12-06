# Etap 18 · E · Örümcek güçleri (devralan: opus-18-efekt-e, 2026-12-06) — BİTTİ, yönetici kontrolü bekliyor

Temel: `src/powerups/web.js` `SpiderInk` (export) — tüm örümcek güçlerinin çizgileri TEK opak şerit ağında
(kameraya dönük, koyu kenarlı mürekkep şeritleri; 900 segment kapasite, yalnız çizilen aralık yüklenir; 1 çizim çağrısı).
Her sistem `drawInk(ink)` yazar; sahnenin `onBeforeRender`'ı `game.systems`'i dolaşır. `inkColor(hex)` sRGB→lineer bayt.
Isınma: warm-up her şeyi görünür yapıp bir kez çizer (drawRange 18), ilk kullanımda takılma yok.

| Güç | Görünüm (vuruş vuruş) | Kod |
| --- | --- | --- |
| Ağ atışı | Bilekte sarmal belirir, 0,1 s'de ipe açılır, gerilip düzleşir; beyaz çekirdek + mavi iplik; bırakırken incelir | web.js drawInk |
| Ağ Salınışı | Her yayda yeni ip sarmalla fırlar, yay sonunda gevşer; eski ip bilekten bırakılır, S çizerek kırbaçlanıp 0,32 s'de düşer | web.js drawLineTo/old, swing.js:153 |
| Demir Örümcek | Dört altın bacak sırtta katlı başlar, 45 ms arayla açılır, kilit anında taşar (overshoot) ve yerine oturur | models/ironspider.js applyMech/deploy, powerups/ironspider.js:119 |
| Duvar Koşusu | Elinden tuğlaya ileri 15 m ağ halatı fırlar (yapışma yerinde 6 kollu ağ lekesi), halat yaklaşınca yenisi; adımlarda ağ izleri | wall.js _stepPrints/drawInk |
| Örümcek İzi | Drone şeritler arası süzülür ve dönüşe yatar; makarasından şeride turkuaz iplik iner, şeridin bir kenarından öbürüne örer | tracer.js _trace/drawInk |
| Örümcek Yayı | Kalkışta yerden tabanına 6 sarmallı ağ yayı (altın öz) gerilir, 0,2 s sonra bırakır, sönümlü "boing" ile yere döner ve sokakla geri akar; inişte basık yay | spring.js _springFx/drawInk |
| Örümcek Hissi | Başın iki yanında üçer dalgalı çizgi, 12 fps "ikişerli" titrer; tehlike yaklaştıkça uzar, kalınlaşır, kırmızılaşır; kaçışta dışa savrulur | sense.js drawInk (danger, _burst) |
| Mıknatıs | Altınlar kendi taraflarına kıvrılıp göğüste birleşir (iniş noktası/zamanı aynı), arkalarında sivrilen altın kuyruk | magnet.js _at/drawInk |
| Ağ Kuklası | Kukla yumaktan fırlar (squash & stretch, 0,38 s), dört ağ halatıyla yere bağlı; kullanılınca halatlar kopar | decoy.js beforePlayer/drawInk |

Ölçüm (390x844, tarayıcı): mürekkep her durumda +1 çizim çağrısı; altı güç aynı anda en kötü 171 segment ≈ 1026 üçgen; doku 0 bayt.
Testler: tools/test-vfx-e.mjs (21 kontrol). Kontak sayfaları: C:\Users\aslan_8ffewmw\AppData\Local\Temp\orumcek-18-e\*.jpg
Kalan: yok (gerçek iPhone GPU'su ve ses eşlemesi görülmedi).
