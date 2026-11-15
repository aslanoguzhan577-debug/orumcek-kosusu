# Temizlik geçişi — 2026-11-15

İşler kullanıcı sırasıyla yürütülür. `11-4-*` tasarım dosyalarına dokunulmaz; commit veya git durumunu değiştiren komut yoktur.

## 1. Eski test ölçüleri — tamam

- `tools/test-skills.mjs:3937`: görev 7/8 ölçüleri artık `ui.css` kurallarından okunuyor. OYNA ≥72, menü kutuları ≥56, market ikon rozeti ≥56 ve fiyat düğmesi ≥48 px; isim satırı, önizleme alanı, yatay sütunlar, okunabilir metin ve sarf/kaydırılan yükseltme listesi kontrolleri korunuyor. Panelin yüksekliği, kenarları ve boşlukları da CSS'den okunuyor.
- Önce: 132 px kahraman alanı ve 88/96 px market satırları sabit aritmetiği kendi kendisini doğruluyordu; güncel CSS'yi ölçmüyordu.
- Kontrol: `node tools/test-skills.mjs` → `OK 2979406 checks`.
- Kendi kararım: içeriğe göre büyüyen menüde eski sabit kahraman yüksekliği yerine CSS'deki minimum önizleme satırını denetledim.

## 2. HUD geometrisi — tamam

- `tools/test-ui-hud-qa.mjs:665`: CSS ve etkin medya kurallarından hesaplanan 844×390 / 740×360 / 390×844 / 360×740 geometri testi. Yatayda yanlar 47 px, dikeyde üst/alt 47/34 px. Dört düğme açık; sekiz güç süresi, skor/altın/çarpan, üst güçler ve zırh çubuğu için en dolu yerleşim kullanılır; dönüşler de kutulara katılır.
- Önce: bu dört ekranı birlikte koruyan geometri assert'i yoktu. Yeni örtüşme assert'i mevcut CSS ile geçti; CSS değişmedi.
- Kendi kararım: mevcut CSS-okuma yaklaşımını kullandım; tarayıcı motoru eklemedim. Üst skor satırını tam genişlikli muhafazakâr zarflarla ölçtüm. İlk test denemesinde eklediğim safe-area içinde döndürülmüş boyanın da kalması şartı 0,54 px yüzünden başarısızdı; bu istenmeyen ek şartı ekran içinde kalma olarak düzelttim. Örtüşme şartları değişmedi.
- Kontrol: `node tools/test-ui-hud-qa.mjs` → `Total: 18 | Passed: 18 | Failed: 0`.

## 3. Chinatown ejderhası — a/b tamam; c için kaynak sınırı

- `tools/test-skills.mjs:27`: gerçek Three.js geometrisi, üretim ejderha kodu ve matrislerle 12 eşit dans fazı × iki taraf ölçülür. Çene/kafa, bütün halka zinciri ve kuyruk bağlantıları ≤0,02 m; birleşmiş kafa/yele, çene/sakal ve yelpazenin iç parçaları da kafatasından başlayan temas grafiğiyle denetlenir. Dış çizgiler ve sopalar dahil bütün ejderha CONFIG/laneX koridorunun dışındadır.
- Önce: gerçek parça kutuları için süre boyunca bağlanırlık kontrolü yoktu. Eklenen test üretim koduyla geçti: en büyük kutu aralığı 0,0114 m. Yerleşim/animasyon düzeltmesi gerekmiyor.
- Üçgenler: kafa+çene 1.996 (tasarım 3b tavanı ≤3.000), bütün model 2.468; dış çizgilerle 4.792. Her üç sayı assert edilir.
- Kendi kararım: tasarım kesin bir toplam vermiyor; 3b yalnız üst sınır veriyor. Kesin eşitlikleri mevcut kabul edilmiş tarifin gerçek geometri toplamına bağladım; 3.000'i yanlışlıkla hedef eşitlik yapmadım. K9 duvar ejderhası 3e kararıyla iptal, geri eklenmedi. Ortak x(z) viraj dönüşümü hem koridoru hem dekoru büktüğü için koridor testi yol koordinatlarında.
- **3c ENGEL — `tasarim/11-3-chinatown-ek.md:76`:** tasarım bütün dans ejderhası için kesin üçgen sayısı belirtmiyor; yalnız kafa için ≤3.000 tavanı var. `:99`'daki 3.652 kaldırılan duvar sürümüyle ilgili tarihçe. Bu yüzden “tasarımın kesin toplamına eşit” iddiası kurulamaz; mevcut tarifin 2.468/4.792 toplamına eşitlik ve tasarımın kafa tavanı test edildi. Onaylı kesin toplam sonradan belirlenirse eşitliğin kaynağı buna taşınmalı.
- Kontrol: `node tools/test-skills.mjs` → `OK 2980682 checks`.

## 4. Batman pelerini — tamam

- `tools/test-skills.mjs:95`: gerçek Batman modeli ve BatmanSkill üzerinden 0–0,26 saniyelik açılışta uçlar dahil 20 örnek; toplam 12.740 pelerin tepesinin dünya konumu %10 küçültülmüş gövde ve iki omuz kutusunun dışında.
- Önce: açılışın gövde/omuz kesişimi assert edilmiyordu. Yeni test mevcut model/animasyonla geçti; pivot/offset/eğri veya zamanlama değişmedi.
- Kendi kararım: modelin omuz gruplarındaki üst kol mesh'lerini ayrı ayrı ölçtüm; yalnız gövdeye geri dönüş gerekmedi. Normal pelerin gövdeye birleşik olduğundan gövde kutusunu yalnız birleştirmeden önceki gövde köşelerinden çıkardım; aksi hâlde pelerini beden sayan yanlış pozitif oluşurdu. Dış çizgi kabukları beden hacmine katılmadı.
- Kontrol: `node tools/test-skills.mjs` → `OK 2993423 checks`.

## 5. README — tamam

- `README.md:1`: Türkçe, emoji başlıkları ve sekiz ayrı kahraman bölümü korunarak güncel rehber yazıldı. Koşu/kontroller; 11 karakter; sekiz güç ve taban/tam yükseltilmiş süreleri; yol güçleri; SARF/YÜKSELTME; görevler; 6.000 m bölge/gün döngüsü ve Bugle; Venom/Goblin; rehber/4 sayfa çizgi roman; müzik/efekt; 5173 sunucusu ve yedi test komutu yer alıyor.
- Önce: Batman 800 m, pelerin 24×12, Black Panther kubbesi, Space'in yalnız zırh olması, olmayan assets/vfx ağacı, AAA ve %100 hatasız iddiaları vardı. Kod karşılıklarıyla düzeltildi.
- Kaynaklar her bölümün sonunda bağlı; sayılar `shop.js`, `config.js`, ilgili güç modülleri, `main.js`, `missions.js`, `city-logic.js`, `bugle-logic.js`, `road-events.js`, `ui*.js` ve `audio*.js`/`music.js` üzerinden okundu.
- Kendi kararım: Flaş +5/+6/+7'nin toplanmadığını ve jetin koşunun başından 2.000 m hedefini açıkça anlattım; market metnindeki kaba “2000 m uçuş” ifadesini aynen tekrarlamadım. Çalıştırılmamış telefon kontrolü veya hatasızlık iddiası yok.
- `tasarim/HARITA.md:113`: test, README ve ilerleme satırları güncellendi; eski “11.5 otomatik entegrasyon kapalı” cümlesi gerçek giriş koduna göre düzeltildi. `11-4-*` ve diğer çalışmanın `YOL-HARITASI.md` değişikliği korunuyor.

## Son kontrol kapısı — yeşil

Beş maddenin ardından aşağıdaki komutlar sırayla çalıştırıldı; hepsi çıkış kodu 0 verdi. Son faydalı çıktı satırları:

| Komut | Son faydalı satır |
|---|---|
| `node tools/test-skills.mjs` | `OK 2993423 checks` |
| `node tools/test-ui-hud-qa.mjs` | `Total: 18 \| Passed: 18 \| Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `Success Rate:   100.0%` (22/22) |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` (119/119) |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` |
| `node --check tools/test-skills.mjs` | Çıktı yok; exit 0 |
| `node --check tools/test-ui-hud-qa.mjs` | Çıktı yok; exit 0 |

Son test-skills ölçümü: ejderha en büyük bağlantı aralığı **0,0114 m**; pelerin **20 örnek /12.740 tepe kontrolü**. İlk aktivasyonun t=0 pozu da ölçülür. Ejderhanın koridor kutularında shader dış çizgi kalınlığı da muhafazakâr olarak hesaba katılır.

`test-skills` eski `MaxListenersExceededWarning` uyarısını hâlâ yazıyor (11 gameover dinleyicisi); çıkış 0 ve bütün assert'ler geçti. Uyarıyı susturmak veya dinleyici sınırını yükseltmek bu geçişe eklenmedi.

Gerçek telefon/tarayıcı çizimi ve dokunma denenmedi; HUD kontrolü CSS hesaplaması, model kontrolleri başsız Three.js ölçümüdür. 12/20 örnek talep edilen sonlu örneklemeyi doğrular; sürekli zamanın matematiksel ispatı değildir. Sunucu, arka plan işi veya alt ajan başlatılmadı; test süreçlerinin tamamı bitti. Commit yok; git komutları yalnız okuma/diff içindi.

## Kayıt altyapısı

- Beyin context komutunun belirtilen Python yürütücüsü erişim reddi verdi. Kaynak okunamadığından kasadaki içerik hakkında iddia yok.
- Receipt gönderimi `cleanup-item1-20261115` ve `cleanup-gate-20261115-final` olay kimlikleriyle denendi; ikisinde de Python başlamadan `Access is denied` / exit 1 alındı. Receipt kaydedildiği iddia edilmiyor. İzin politikası nedeniyle yükseltme/izin istemi yapılmadı; yerel ilerleme kaydı burada mevcut.
