# Bölüm 12 · Astra · 29 Kasım 2026

Üç iş tamamlandı. Başlangıç noktası yöneticinin yerel `e766a83` kaydıydı. O kaydın üstündeki yüz düzeltmesi, dosya paylaşımı, testler ve harita çalışma ağacında.

## 1. Venom’un yutması

- İlk 844×390 tren karesinde 1125 ms’de ağzın ortasında yaklaşık 160×74 px bordo bir dikdörtgen görünüyordu. İki astar yüzeyi artık baştan sona ekranı kaplıyor. Çeneler girerken yalnız astarın opaklığı artıyor. Dişler kavisli dudakları izliyor, dil açıklığın içinde kıvrılıyor. `src/death-art.js:185`, `src/death-art.js:208`, `src/death-closer.js:427`.
- Son turda gözleri modelin 26 köşeli dış çizgisinden çizip yüksekliği, genişliği ve aralığı aynı yüz ölçüsüne bağladım. Yatayda basıklık kalktı. Dikeyde gözleri sırıtışa yaklaştırdım. Üst parıltılar gözlerin üstünde kalıyor. İki ayar `src/config.js:38`, model çevresi `src/models/venom.js:82`, yerleşim `src/death-art.js:233`.
- Chrome’da depolama yazımları yükleme öncesinde kapalı ayrı profilde 390×844 ve 844×390 oynandı. Her yönde Spider-Man ve Hulk trenle çarpıştı ve ayrı bir koşuda Venom’a yakalandı. Sekiz koşunun sekizi doğru nedenle ve beş vuruşla bitti. Yakalanan karelerde tepe 107 çizim çağrısı ve 119.256 üçgendi. Havuz 47 parça, iki çizim, 2.284 üçgen, sıfır ek doku. Bütçe testi mevcut en kötü sahneyle 150 çağrı ve 200.320 üçgeni doğruluyor.
- Her birleşimde yutmanın 825, 850, 930 ve 1040 ms kareleri alındı (tren çarpmasından sonra +300 ms). 1125–1150 ms’de astar ekran kenarlarına ulaşıyor. Yeni projeksiyon testi iki gözün piksel oranını üç ekran ölçüsünde denetliyor. `tools/test-skills.mjs:5464`, `tools/test-skills.mjs:5479`.

## 2. Daily Bugle paylaşımı

- Son sayfadaki PAYLAŞ, biten koşunun kahramanını, manşetini, puanını, mesafesini ve günlük parkurun tarihini 960×1200 PNG’ye basıyor. Aynı dokunuş içinde dosya paylaşımı çağrılıyor. Dosya desteği yoksa veya File kurucusu hata verirse basılı tutma ve indirme için aynı PNG açılıyor. İptal sessiz. PNG üretilemezse mevcut metin paylaşım yolu çalışıyor. `src/share-card.js:9`, `src/share-card.js:81`, `src/cover-art.js:64`, `src/ui.js:1036`, `index.html:305`, `ui.css:1378`.
- Gerçek Chrome dokunuşunda ölçüm alıcısı kullanıcı etkinliği sürerken bir image/png dosyası aldı. Tarayıcı dosyayı 960×1200 olarak çözdü (185.816 bayt). Baskıda Hulk, 12.840 puan, 3.720 m ve 29.11.2026 vardı. Görsel ve indirme bağlantısı aynı PNG’yi taşıdı. Her iki yönde indirme ve kapatma düğmeleri 56 px ve ekranın içindeydi. Kapatınca görsel bırakıldı ve odak PAYLAŞ’a döndü.
- Yeni assert’ler çift dokunuşta tek açık paylaşımı, sayfadan ayrıldıktan sonra gelen hatayı, File ve canShare hatalarında doğru adla indirilebilir resmi doğruluyor. Önceki dosya baytı, tarih, kahraman, iptal ve metin testleri de geçti. `tools/test-ui-hud-qa.mjs:1194`, `tools/test-ui-hud-qa.mjs:1266`.

## 3. Telefonda ses düğmeleri

Menüdeki müzik ve efekt düğmelerini seçtim. İkisi de 52 px idi. Artık ikisi de 56×56 px ve mevcut yerlerinde başparmakla daha kolay hedefleniyor. İki yönde tarayıcı ölçüsü ve merkez noktası dokunma testi geçti. `index.html:168`, `ui.css:187`, `tools/test-ui-hud-qa.mjs:1275`.

## Son kontroller

| Komut | Son anlamlı satır |
|---|---|
| test-skills | OK 3049164 checks |
| test-ui-hud-qa | Total: 25 &#124; Passed: 25 &#124; Failed: 0 |
| test-hero-specials-qa | Success Rate: 100.0% (23/23) |
| test-qa-deep-audit | >>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<< (373/373) |
| check-quality | OK: death close single-pass snapshot / single clock / preallocated canvas / 47-part 2-mesh gulp pool prewarmed |
| check-patterns | OK: every seed has a passable route; reaction margin >= 0.4 s everywhere. |
| test-audio | OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 38) |
| node --check | Bölüm 12’de değişen dokuz JS/MJS dosyasının tamamı çıkış 0 |

Kontrol noktasında altı köşeli göz beklentisi, modelin gerçek 26 köşeli gözüne güncellenmişti. Son tur yalnız yeni assert’ler ekledi. Geçici kanıtlar `%TEMP%/orumcek-12-review/gulp-son-tur.png`, `final-daily-card.png`, `final-preview-390.png` ve `final-preview-844.png`. Test profili ve sunucu kapatıldı.

Gerçek iPhone Safari paylaşım sayfası, Fotoğraflar’a basılı tutarak kayıt ve cihaz GPU’su için fiziksel telefon kontrolü bekliyor. Açık tasarım kararı yok.
