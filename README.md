# 🕷️ Örümcek Koşusu (Spider Run) — 3D Endless Runner

Three.js ile yapılmış, üç şeritli bir sonsuz koşu oyunu. Trenlerden ve bariyerlerden kaç, altınları topla, Venom'a yakalanmadan görev setlerini bitir. Kod düz ES modülleridir; derleme adımı yoktur.

---

## 🎮 Koşu ve Kontroller (Controls)

Menüde adını yaz, 11 karakterden birini seç ve **OYNA**'ya bas. Başlangıç klibi dokunarak geçilebilir. Koştukça hız artar; alçak engellerden zıpla, üst bariyerlerin altından kay, trenlerden şerit değiştirerek kaç veya rampayla çatılarına çık. Ray yarığı zıplama, sinyal kapısı kayma, vinç kirişi açık şeride geçme ister. Havada aşağı kaydırmak hızlı iniştir.

Skor, çarpanla biriken mesafe puanına toplanan her altın için **10 puan** eklenerek hesaplanır. Altınlar oyun sonunda market cüzdanına aktarılır. Yan çarpma Venom'u yaklaştırır; yakınken bir hata daha yakalanmana yol açabilir.

| İşlem | Klavye | Dokunmatik / Mobil |
|---|---|---|
| **Şerit değiştir** | `A` / `D`, `←` / `→` | Sola / sağa kaydır |
| **Zıpla** | `W`, `↑` | Yukarı kaydır |
| **Kay / havada hızlı in** | `S`, `↓` | Aşağı kaydır |
| **Özel yetenek / ağ** | `E`, `Q`, `F` | Alttaki yetenek düğmesi; havada yeniden yukarı kaydırma da yeteneği/ağı dener |
| **Dolu kahraman gücü, yoksa Iron Spider** | `Space` | Oyun alanına çift dokun |
| **Doğrudan zırh** | — | **ZIRH** düğmesi |
| **Flaş Fotoğraf** | `C` | **FLAŞ** düğmesi |
| **Jet Başlangıcı** | — | **JET** düğmesi |
| **Duraklat / devam** | `P`, `Esc` | Sağ üstteki **II**, ardından devam düğmesi |

Çift dokunma/Space, özel gücü olan bir kahramanda dolu şarjı önce kullanır; diğer durumda zırhı dener. Zırh düğmesi doğrudan zırhı açar. Yetenek düğmesi şarj sayısını, aktifken kalan süre halkasını gösterir; boşken **ŞARJ YOK**, başka bir güç engelliyorsa **BİRAZDAN** görünür.

Kaynak: [input.js](src/input.js), [player.js](src/player.js), [main.js](src/main.js), [game.js](src/game.js), [ui-onboarding.js](src/ui-onboarding.js).

---

## 🌟 11 Karakter ve 8 Kahraman Özel Yetenek Sistemi

**Spider-Man (klasik), Spider-Gwen ve Spider-Man MCU** ortak ağ atışını kullanır; kapasiteleri **3 şarjdır**. Ağ, havada çatıya çekilme veya yükseğe çıkıp süzülme sağlar. Diğer sekiz karakterin yeteneği ağın yerini alır. Yoldaki kartuş seçili karakterin şarjını kapasitesine kadar doldurur.

Aşağıdaki süreler **yükseltmesiz taban değerlerdir**. Marketin **Özel Kahraman Gücü** yükseltmesi sekiz yeteneğin tamamına seviye başına **+0,5 saniye**, en fazla 20 seviyede **+10 saniye** ekler. Raimi'de ek süre süzülme evresine gider; gerilme ve fırlatma değişmez, gerçek iniş yeteneği bitirir.

### 1. 👊 Hulk — "Hulk Smash"

- **Süre & Şarj:** 6 saniye; en fazla 1 şarj. Tam yükseltmeyle 16 saniye.
- **Mekanik:** Yeşil gama darbeleriyle yakınındaki engelleri parçalayarak koşar. Sendeleme bağışıklığı vardır; darbeyi kırarak karşılar. Süresi dolunca 0,5 saniye koruma verir.

### 2. 🛡️ Kaptan Amerika — "Shield Surfing"

- **Süre & Şarj:** 8 saniye; en fazla 1 şarj. Tam yükseltmeyle 18 saniye.
- **Mekanik:** Kalkan üzerinde kayar; çukurlardan geçebilir. Tren ve yüksek engeller için zıplama/şerit değişimi gerekir.
- **Çarpışma Emilimi:** Darbede kalkan gonguyla engeli temizler, yetenek biter ve 1,5 saniye koruma verir. Normal süre bitişindeki kalkan inişi yalnız çukur geçişine özel koruma sağlar.

### 3. ⚡ Miles Morales — "Venom Bio-Electricity"

- **Süre & Şarj:** 7 saniye; en fazla 1 şarj. Tam yükseltmeyle 17 saniye.
- **Mekanik:** Altın/turuncu biyoelektrik izleri ve **+10 m/s** hız takviyesi.
- **Çarpışma Emilimi:** Elektrik patlaması yakın engelleri temizler, yeteneği bitirir ve 1,5 saniye koruma verir.

### 4. 💖 Hello Kitty — "Uçan Kalp Yükselişi (Flying Heart Rise)"

- **Süre & Şarj:** 8 saniye; en fazla 1 şarj. Tam yükseltmeyle 18 saniye.
- **Mekanik:** Kanatlı pembe kalple **3,6 m** irtifada süzülür; kalp parçacıkları ve ışıltılar bırakır. Bitişte 1,5 saniye iniş koruması vardır.

### 5. 🦇 Batman — "Gece Pelerini Süzülüşü"

- **Süre & Şarj:** **8 saniye**, en fazla 1 şarj. Tam yükseltmeyle 18 saniye.
- **Uçuş:** İlk **0,8 saniyede 3,6 m** irtifaya yükselir, son **1 saniyede** iner. Bitişte 1,5 saniye koruma verir; darbe süzülüşü erken bitirebilir.
- **Pelerin:** 48×12 bölümlü yarasa kanadı pelerin **0,26 saniyede** açılır; rüzgârla dalgalanır. Bat-Signal, yarasa sürüsü ve kanat ucu izleri uçuşa eşlik eder.

### 6. 🕸️ Spider-Man 2002 (Raimi) — "Mancınık Ağ Zıplaması (Slingshot Web Jump)"

- **Kullanım Hakkı:** Kapasite **2 şarj**, her atışta 1 şarj.
- **Gerilim & Fırlama:** **0,30 saniye** çift ağ gerilimi, ardından **20 m/s** dikey fırlama, yerçekimi ×0,58 ve **+18 m/s** ileri hız takviyesi.
- **Süre:** Taban süre 60 FPS'de ölçülen **2,6 saniyelik** gerilim/uçuş/iniş toplamıdır. Yükseltme ek süreyi havadaki süzülmeye ekler; inişte ağ minderi ve 1,5 saniye koruma gelir.

### 7. 💥 Iron Man — "Ark Reaktörü Unibeam Patlaması"

- **Süre & Şarj:** 2,2 saniye; en fazla 1 şarj. Tam yükseltmeyle 12,2 saniye.
- **Mekanik:** İlk **0,3 saniye** hedef kilidi, ardından göğüsten çıkan katmanlı ışın kendi şeridinde **200 m** ilerideki engelleri temizler. Bitişte 1,5 saniye koruma verir.
- **Jet Başlangıcı** marketten alınan, bütün karakterlerin kullanabildiği ayrı bir sarftır.

### 8. 🟣 Black Panther — "Vibranyum Kinetik Şok Dalgası"

- **Süre & Şarj:** 5,5 saniye; en fazla 1 şarj. Tam yükseltmeyle 15,5 saniye.
- **Mekanik:** **+14 m/s** hız, açılışta **16 m** içindeki engelleri temizleyen mor şok halkası ve devamında yakın engelleri kıran kinetik koruma. Kıyafette mor enerji çizgileri, arkada ardıl görüntüler oluşur. Darbeyi engeli parçalayarak ve 1,5 saniye korumayla karşılar.

Kaynak: [hero-specials.js](src/powerups/hero-specials.js), [web.js](src/powerups/web.js), [skillHelloKitty.js](src/powerups/skillHelloKitty.js), [skillBatman.js](src/powerups/skillBatman.js), [skillSpiderman2002.js](src/powerups/skillSpiderman2002.js), [skillIronMan.js](src/powerups/skillIronMan.js), [skillBlackPanther.js](src/powerups/skillBlackPanther.js).

---

## 🦾 Evrensel Iron Spider ve Yoldaki Güçler

**Iron Spider** her karakterde kullanılabilir: bir çekirdek harcar, dört altın koluyla ölümcül çarpmalardan kurtarır. Taban süresi **12 saniye**, zırh yükseltmesiyle en fazla **22 saniye**; çekirdek kapasitesi **5**. Yoldan çekirdek toplayabilir veya marketten alabilirsin.

Yerdeki güçleri üstlerinden geçerek alırsın. Süreli güçler otomatik başlar; üst HUD'da ikonları ve kalan süre çubukları görünür.

| Güç | Taban süre | Etki |
|---|---:|---|
| **Örümcek Hissi** | 5 sn | Yaklaşan tehlikeye karşı uygun kaçış hareketini otomatik seçer |
| **Mıknatıs** | 5 sn | Yakındaki altınları üzerine çeker |
| **Bugle Manşeti** | 10 sn | Mesafe puanı çarpanına geçici ×2 uygular |
| **Örümcek Yayı** | 10 sn | Zıplama yüksekliği ×2,2 |
| **Ağ Salınışı** | 8 sn | Binalar arasında yüksekte salınır, havadaki altın sırasını toplar |
| **Ağ Kuklası** | 20 sn | Bir yan sendelemeyi affeder, Venom'u kuklayla oyalar |
| **Duvar Koşusu** | 6 sn | Yol kenarında duvara çıkar; altın sırası oluşturur |
| **Örümcek İzi** | 10 sn | Dronun gösterdiği şeritte kaldıkça her 3 saniyede +1, en fazla +3 geçici çarpan |
| **Ağ kartuşu** | Şarj | Seçili karakterin ağ/yetenek şarjını doldurur |
| **Zırh çekirdeği** | Stok | Iron Spider kullanım hakkı ekler |

Kaynak: [config.js](src/config.js), [ironspider.js](src/powerups/ironspider.js), [powerups/](src/powerups/).

---

## 🛒 Market — SARF / YÜKSELTME

Market menüden, duraklatmadan veya oyun sonundan açılır. **SARF** ve **YÜKSELTME** sekmeleri ayrıdır; her açılış SARF'tan başlar. Yeni kayıtta cüzdanda **250 altın** vardır. Alımlar, yükseltmeler ve çekirdek stoku tarayıcıda saklanır.

| SARF | Fiyat | Kullanım / kapasite |
|---|---:|---|
| **Zırh Çekirdeği** | 100 altın | +1 kullanım; en fazla 5 |
| **Kahraman Şarjı / Ağ** | 75 altın | +1 şarj; kahraman 1, Raimi 2, klasik kostümler 3 kapasite |
| **Iron Man Jet Başlangıcı** | 400 altın | İlk 7 saniyede JET'e bas; koşu başına bir kez. 2.000 m hedefine uçurur; zaten 2.000 m'yi geçtiysen mevcut mesafeye 2.000 m ekler. Stok en fazla 3 |
| **Flaş Fotoğraf** | 300 altın | İlk 7 saniyede en fazla üç kullanım: koşu çarpanının flaş katkısı sırasıyla +5, +6, +7 olur; katkılar üst üste toplanmaz. Stok en fazla 9 |

Koşu dışında alınan şarj başlangıçta seçili karaktere aktarılır; kapasiteye sığmayan banka şarjı korunur. Özel gücü olan sekiz kahramanın her biri ilk koşusunda bir kez **1 hediye şarj** alır. Üç klasik kostüm bu hediyeyi almaz.

| YÜKSELTME | Seviye başına ek süre | Azami seviye | Tam yükseltilmiş süre |
|---|---:|---:|---:|
| Mıknatıs | +0,2 sn | 25 | 10 sn |
| Örümcek Hissi | +0,2 sn | 25 | 10 sn |
| Iron Spider Zırhı | +0,5 sn | 20 | 22 sn |
| Özel Kahraman Gücü | +0,5 sn | 20 | Kahramanın tabanı +10 sn |
| Bugle Manşeti | +0,25 sn | 12 | 13 sn |
| Örümcek Yayı | +0,3 sn | 20 | 16 sn |
| Ağ Salınışı | +0,25 sn | 16 | 12 sn |
| Ağ Kuklası | +0,5 sn | 20 | 30 sn |
| Duvar Koşusu | +0,2 sn | 15 | 9 sn |
| Örümcek İzi | +0,25 sn | 20 | 15 sn |

Yükseltme fiyatları seviyeye göre artar. Satırdaki seviye ve süre, satın alımdan hemen sonra güncellenir.

Kaynak: [shop.js](src/shop.js), [flash.js](src/powerups/flash.js), [repulsor.js](src/powerups/repulsor.js), [ui.js](src/ui.js).

---

## 🎯 Görevler ve Kalıcı Çarpan

Her sette **3 görev** bulunur: altın toplama, zıplama, kayma, ağ/güç kullanımı, skor ve hatasız mesafe gibi hedefler. 11.5 ile ray yarığı, sinyal kapısı, vinç kirişi, Venom hamlesi, Goblin bombası ve baskını hasarsız bitirme görevleri de vardır.

Üçünü tamamlamak yeni seti açar ve kalıcı taban çarpanını **+1** yükseltir; üst sınır **×30**. Genel ilerleme koşular arasında saklanır; **tek koşuda** yazan tamamlanmamış görevler yeni koşuda sıfırlanır. Flaş ve Örümcek İzi katkıları koşuya özeldir; Bugle'ın ×2 etkisi sürelidir.

Kaynak: [missions.js](src/missions.js), [game.js](src/game.js).

---

## 🌆 Şehir Bölgeleri, Gün / Gece ve Daily Bugle (11.3)

Şehir **6.000 m** döngüyle değişir; ışık, gökyüzü ve sis mesafeyle birlikte geçiş yapar.

| Mesafe | Bölge | Günün evresi |
|---|---|---|
| 0–1.500 m | Midtown | Gündüz |
| 1.500–2.540 m | Chinatown | Altın saat |
| 2.540–3.340 m | Köprü | Gün batımı |
| 3.340–3.700 m | Tünel | Gece |
| 3.700–5.200 m | Neon Meydan | Gece |
| 5.200–6.000 m | Şafak / Midtown'a dönüş | Şafak |

Chinatown'da fırça vuruşlarıyla çizilmiş Çince tabelalar, fenerler, flamalar ve korkuluk dışında dans eden ejderha vardır. Kuşlar, buhar, zeplin ve rekorda kutlama şehri hareketlendirir. İlk tur açık, ikinci turun gece bölümü yağmurlu/festivalli, üçüncü turunki karlıdır; sonraki turlarda hava tohumla belirlenir, çift turlarda festival süsleri açılır.

**Daily Bugle panoları** oyuncunun adını, seçili kahramanı, çarpanı ve rekor durumunu manşete taşır. Rekora yaklaşma, rekoru geçme, sendeleme, gece ve yeni tur için ayrı gazete başlıkları bulunur. Bunlar yol kenarı/çatı panolarıdır; toplanan **Bugle Manşeti** gücü ayrı bir sistemdir.

Kaynak: [config.js](src/config.js), [city-logic.js](src/city-logic.js), [city.js](src/city.js), [city-life.js](src/city-life.js), [city-dragon.js](src/city-dragon.js), [bugle-logic.js](src/bugle-logic.js).

---

## 🎃 Yol Sürprizleri — Venom Hamlesi ve Goblin Baskını (11.5)

Etkinlik bölgeleri **1.200 m'den itibaren** üretilir. Neon Meydan'da **Yeşil Cin / Goblin**, diğer uygun açık bölgelerde **Venom** gelir; tünelde etkinlik bölgesi kurulmaz. Uçuş veya başka bir özel güç gibi giriş engelleri varsa o geçiş atlanabilir.

- **Venom Hamlesi:** 10 saniyelik avda işaretlenen şeritlere uzuvlarıyla vurur; yaklaşır, hamle yapar ve geri çekilir. Başlangıçtaki kamera yükselmesi tehlikeli şeritleri gösterir.
- **Goblin Baskını:** 10 saniye boyunca planörüyle uçup bombalar atar. Bombalar uçuş yayıyla yere gelir; işaretli şeritte patlar.
- **Kaçış:** Uyarıları izleyip güvenli şeride geç. Normal zıplama tek başına hamle/patlama yüksekliğini aşmaz. Örümcek Hissi uygun şeride otomatik kaçabilir.
- **Ödül:** Hasarsız bitiriş **12 saniye +3**, darbe alarak hayatta kalış **12 saniye +1** çarpan katkısı verir. Kaçınılan satırlar altın kazandırır; hasarsız bitirişte Venom için 25, Goblin için 30 ek altın vardır.

Kaynak: [road-events.js](src/road-events.js), [event-logic.js](src/event-logic.js), [event-art.js](src/event-art.js), [patterns.js](src/patterns.js).

---

## 📖 İlk Koşu Rehberi ve Cep Çizgi Romanı (11.2)

**OYNA** ad kontrolünden sonra doğrudan başlatır. İlk hareketler ve eldeki güçler için kısa rehber kartları görünür; gösterilen dersler kaydedilir. Flaş/jet dersi yalnız sarf eldeyse ve ilk 7 saniyelik kullanım penceresi içindeyse gösterilir. Kahramanın ilk hediyesi **HEDİYE ŞARJ!** etiketiyle belirtilir.

Menüdeki yardım düğmesi isteğe bağlı **4 sayfalık Cep Çizgi Romanı**nı açar:

1. **RAYLAR SENİN!** — şerit, zıplama, kayma ve ağ.
2. **YOLDAN KAP!** — yol güçleri ve koşu başı sarfları.
3. **ÜÇ ROZET, DAHA ÇOK PUAN!** — görev seti ve çarpan.
4. **GÜCÜNÜ GÖSTER!** — kahraman şarjı ve hediye.

Sayfaları kaydırma, noktalar veya ileri/geri düğmeleriyle gezebilirsin. Son sayfadaki **ANLADIM** okundu kaydını yazar; üstten kapatmak bu kaydı yazmaz.

Kaynak: [index.html](index.html), [ui-onboarding.js](src/ui-onboarding.js), [ui.js](src/ui.js).

---

## 🎵 Müzik ve Ses (11.1)

Müzik ve efektler **Web Audio ile koddan üretilir**. Menü müziği ve koşu müziği ayrıdır; koşuda doğal hıza göre tempo/katmanlar değişir. Venom yaklaştığında veya yol etkinliği başladığında gerilim katmanı açılır; güç, görev, set ve rekor için kısa müzik vurguları vardır. Altın serilerinin sesi basamak basamak yükselir.

Menüde **MÜZİK** ve **EFEKT** ayrı ayrı açılıp kapatılır ve seçimler saklanır. Ses ilk kullanıcı etkileşimiyle açılır; sekme gizlenince askıya alınır. `audio-test.html` ses deneme sayfasıdır.

Kaynak: [audio.js](src/audio.js), [audio-logic.js](src/audio-logic.js), [music.js](src/music.js).

---

## 🚀 Yerelde Çalıştırma

Proje kökünde Python 3 ile:

```bash
python tools/serve.py
```

Tarayıcıda **http://localhost:5173** adresini aç. Sunucu önbelleği kapatır. Oyun için npm/derleme adımı yoktur; Three.js import haritasıyla CDN'den, yazı tipleri Google Fonts'tan yüklenir, bu kaynaklar için internet bağlantısı gerekir. `viewer.html` model inceleme sayfasıdır.

---

## 🧪 Test ve Kalite Güvencesi (QA)

Node.js ile proje kökünden çalıştır:

```bash
node tools/test-skills.mjs
node tools/test-ui-hud-qa.mjs
node tools/test-hero-specials-qa.mjs
node tools/test-qa-deep-audit.mjs
node tools/check-quality.mjs
node tools/check-patterns.mjs
node tools/test-audio.mjs
```

JS sözdizimi denetimi dosya başına yapılır; örneğin:

```bash
node --check tools/test-skills.mjs
node --check tools/test-ui-hud-qa.mjs
```

Testler güçleri, görevleri, yol adaletini, şehir bütçesini, HUD/market akışını ve ses yaşam döngüsünü başsız ortamda denetler. Ejderha bağlantı/şerit sınırları ve Batman pelerininin açılışı gerçek Three.js geometrisiyle ölçülür. HUD geometrisi CSS'den hesaplanır; gerçek telefonda görsel ve dokunmatik kontrolün yerini tutmaz. Geometri kullanan Node testleri mevcut yerel `three` modülünü kullanır; yeni bağımlılık veya derleme aracı gerekmez.

Kod haritası: [tasarim/HARITA.md](tasarim/HARITA.md). Bu geçişin ölçümleri ve son kontrol sonuçları: [ilerleme-temizlik.md](tasarim/ilerleme-temizlik.md).
