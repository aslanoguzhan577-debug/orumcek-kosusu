# 11.2 — Kod ilerlemesi

## Sahip kararı 2026-11-14: mobil menü ve market

Sahip: "menü PC oyunu gibi, düğmeler minik" ve "market cüzdan alanı kötü, ortası boş". Yalnız menü ve market; koşu içi HUD, alt aksiyon düğmeleri, caption, karakter seçimi, 11 jeton, dört sayfalık çizgi roman ve SARF/YÜKSELTME ayrımı değişmedi. Commit yok.

Menü:

- Sıra: logo + köşe ses düğmeleri, 3D kahraman bandı, görev kartı, sonra ad/en iyi skor, OYNA ve karolar. OYNA böylece alt yarıda: `index.html:165,168,170,174`.
- OYNA tam genişlik (en çok 420px), 76px yükseklik, 46px Bangers; `.btn` stili aynen (ink çerçeve, sert gölge, basış): `ui.css:178`.
- KARAKTER / MARKET / NASIL OYNANIR? 2 kolonlu ızgarada 60px yüksek karolar, 22px Bangers, mevcut ikonlar 30px (`#i-spider`, `coin-ico`, `#i-arrow`): `index.html:181`, `ui.css:179-185`.
- Ses: MÜZİK/EFEKT 52×52 sarı `.btn` köşe düğmeleri (portrede sağ üst, yatayda kahraman kolonunun altı). Metin `paintToggle` ile aynen yazılır, görsel olarak text-indent ile gizli (ekran okuyucu okur); kapalıyken krem zemin + kırmızı çizgi. İkonlar CSS içinde kodla çizilmiş SVG: `ui.css:186-193,205`. `ui.js` ses kodu değişmedi.
- Görev kartı görünümü aynen; yalnız 200px min-height kaldırıldı (içeriği kadar, ~173px): `ui.css:200`.
- Yatay: kahraman 140px+ / kart 296-340px / görevler 256px yan yana: `ui.css:204-210`.
- Ölçüm (tarayıcı, kaydırma yok): 360×740 OYNA üst 500px, kart alt 728; 390×844 safe-area 47/34 simülasyonunda da kaydırma yok; 740×360 ve 844×390 (47px yan safe-area dahil) kaydırma yok, karo etiketleri taşmıyor.

Market:

- Başlık + cüzdan tek satırda: MARKET 40px Bangers, sarı dolgu, 6px ink kontur, sert gölge (artık koyu üstüne koyu değil); cüzdan sarı rozet, 3px ink, 4px sert gölge, 32px coin, tutar 28px Bangers, küçük "CÜZDAN" etiketi: `index.html:209`, `ui.css:924-932`. 12.345.678 tutarında bile rozet 360 içinde kalıyor (ölçüldü).
- Durum metni (Alındı! vb.) başlıktan ayrı 16px satırda, krem yazı + ink gölge: `index.html:210`, `ui.css:961`.
- Satırlar: 60px yuvarlak comic rozet içinde ikon, 22px Bangers başlık, YÜKSELTME'de "Sv. n/max" 14px + kalan genişliği dolduran 5 parçalı 12px seviye çubuğu, değer değişimi 14px krem çip, sağda 82×52 fiyat düğmesi: `ui.css:943-960`; çubuk/çip sınıfları `src/ui.js:289-290`. SARF aynı tarif; satırlar paneli doldurmak için eşit büyür (SARF 4 satır boşluksuz).
- Yatay: sekmeler başlığın yanında, satırlar iki kolon; SARF 2×2 kaydırmasız: `ui.css:962-971`.
- Satın alma/banka/seviye/kayıt mantığı değişmedi; sekme etiketleri 22px kaldı.

Testler:

- Eski küçük boyutları sabitleyen assert yoktu; hiçbiri değişmedi. Yeni assert: 360×740'ta başlık+cüzdan rozeti genişliği (Bangers 0.5em muhafazakâr) 328px başlık içine sığar, başlık satırı rozeti taşır, sarı rozet/parlak başlık, OYNA ≥72px: `tools/test-ui-hud-qa.mjs:641`.
- `tools/test-skills.mjs:3205-3218` eski görev7/8 aritmetiği (132px kahraman, 88/96 satır) sadece sabit sayı hesabıdır, CSS okumaz; tarif gereği dokunulmadı, artık tarihsel.

| Komut | Son satır |
|---|---|
| node tools/test-skills.mjs | OK 1695460 checks |
| node tools/test-ui-hud-qa.mjs | Total: 17 \| Passed: 17 \| Failed: 0 |
| node tools/test-hero-specials-qa.mjs | Success Rate: 100.0% |
| node tools/test-qa-deep-audit.mjs | >>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<< |
| node tools/check-quality.mjs | OK: adaptive resolution |
| node tools/check-patterns.mjs | OK: every seed has a passable route; reaction margin >= 0.4 s everywhere. |
| node tools/test-audio.mjs | OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36) |

node --check: src/ui.js, tools/test-ui-hud-qa.mjs. Görsel kontrol kendi sekmede 360×740, 390×844, 740×360 (+844×390): menü, market SARF ve YÜKSELTME. localStorage önce alındı, sonra birebir geri yüklendi; sekme kapatıldı. Gerçek telefon kontrolü yapılmadı.

---

## Sahip kararı 2026-11-14: üst HUD eski haline

Bu bölüm önceki görev 4/6/12 HUD ve caption kararlarının yerine geçer. Diğer commit edilmemiş 11.2 kodu korundu. Yalnız bu proje dizininde çalışıldı; commit, git state değişikliği, alt ajan veya sunucu yok.

Geri alınanlar:

- 196/100px (dar ekranda 234px) bant, safe ölçüm öğesi, H−band kamera ve yol scissor'u kaldırıldı. Koşu/pause/intro tam pencere; yalnız görev9 menü portresi kendi ölçülü viewport'unu kullanır: `src/main.js:200,214,264,275`. Bant için değişen parçacık ölçeği HEAD ile birebir: `src/fx.js:1558`.
- HEAD üst markup'ı skor/coin/çarpan/pause, üst kartuş/çekirdek göstergeleri, zırh/yetenek süre çubuğu ve sekiz güç çubuğuyla geri geldi: `index.html:71,78,93,98`; HEAD CSS değerleri `ui.css:367`; canlı güncelleme `src/ui.js:855,869,995`. Alt düğmelerle çakışan yalnız üst web/iron ID'leri -top eki aldı. x1 yine gizli, Bugle çarpanı altın, sayı formatı HEAD'dir. Ring row, h-more/+N, bant arka planı, h-event/tag ve ayrılmış başlık kaldırıldı.
- Caption yalnız şerit, zıplama, kayma, kostüm ağ zip'i, zırh çift dokunma, ilk yetenek dokunuşu ve flaş/jet uygunluk dersleri: `src/ui.js:410,483`; sekiz ID ve doğrulanan kayıt `src/ui-onboarding.js:84,98,111,214`. Gösterilen ders `spidey.seen.guidance[id]=1` olarak kaydolur; kısa/yarım koşudan, ikinci koşudan ve reload'dan sonra tekrar etmez. Eski katalog seen değerleri yeni dersleri bastırmaz; eksik/bozuk alan boş başlar, diğer kayıt anahtarları korunur. Yazma engelliyse sayfa içi dedup sürer.
- Pickup/süre/çarpan/hero special/empty/gift/görev/set/flaş/bölge/gelecek olay caption çağrıları kaldırıldı. HEAD'de olmayan bildirim gösterilmez; missionDone/missionSet/flashBoost için HEAD hudFlash metni, görünümü ve 1900ms kuyruğu geri geldi; DOM düğümü başta bir kez hazırlanır: `src/ui.js:523,525,541`, `ui.css:1126`. District/row/event bus hook'ları kurulu ve sessizdir: `src/ui.js:514`. Önceki rowPass kimlik engeli artık HUD çıktısına uygulanmaz; emitter değiştirilmedi.

Korunanlar:

- Görev4/5 alt flaş/jet/zırh/yetenek düğmeleri; ready pulse, empty shake+ŞARJ YOK, AĞDA, gerçek aktif saatler, hediye sticker/strip ve pause güç listesi: `index.html:139`, `ui.css:700`, `src/ui.js:205,681,686,995`. Dock ekran altı/safe-area'ya bağlı; görünümü değişmedi.
- Comic caption görünümü/animasyonları/reduced motion: `index.html:132`, `ui.css:771`. Rehberlik dışında kalıcı yer ayırmaz. Yeni ışık, kütüphane veya pickup başına DOM yok.

Tek birebir HEAD engeli / erişilebilirlik önceliği:

- HEAD üst web key-hint 11px (`ui.css:593`) ile bu isteğin “labels ≥12px” koşulu aynı anda sağlanamıyor. Yalnız bu etiket 12px override aldı (`ui.css:1121`); diğer HEAD değerleri aynen alındı. Üst küçük düğmelerin görünmeyen dokunma alanı 44px (`ui.css:1119`). Bu tek font birebirliği maddesi hariç uygulama engeli yok.

Testler:

- Eski bant/ring/+N/caption-for-everything kabulü yeni kararla değiştirildi; diğer beceri, hediye, market, menü, comic, kahraman/fizik ve ses assert'leri korundu. HEAD markup/CSS, canlı barlar, tam-frame ve HEAD parçacık ölçeği: `tools/test-ui-hud-qa.mjs:381`; rehberlik sekiz ID/ikinci koşu, sessiz diğer tetikler ve HEAD toast'lar: `tools/test-ui-hud-qa.mjs:479`; gerçek district/future hook'lar: `tools/test-ui-hud-qa.mjs:809`. Invalid/legacy/blocked storage ve reload: `tools/test-skills.mjs:3282`.
- Son kontrol kapısı (tümü EXIT0):

| Komut | Son anlamlı satır |
|---|---|
| node tools/test-skills.mjs | OK 1695460 checks |
| node tools/test-ui-hud-qa.mjs | Total: 16 · Passed: 16 · Failed: 0 |
| node tools/test-hero-specials-qa.mjs | Success Rate: 100.0% |
| node tools/test-qa-deep-audit.mjs | >>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<< |
| node tools/check-quality.mjs | OK: adaptive resolution |
| node tools/check-patterns.mjs | OK: every seed has a passable route; reaction margin >= 0.4 s everywhere. |
| node tools/test-audio.mjs | OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36) |

Syntax: src/main.js, src/fx.js, src/ui.js, src/hud-layout.js, src/ui-onboarding.js, tools/test-ui-hud-qa.mjs, tools/test-skills.mjs için node --check. Gerçek tarayıcı/telefon görsel kabulü bu oturumda yapılmadı; DOM ve simülasyon QA'sı pixel kabulü değildir. Önceden var olan MaxListenersExceededWarning sürer.

Beyin context/receipt komutları denendi; belirtilen Python çalıştırıcısı “Access is denied” ile engellendi. Receipt başarılı kaydedildi iddiası yok; proje/vault dosyaları dışarı kopyalanmadı. Commit yok.

---

## Koşu 4 — görev 10, 11, 12 (sırayla)

**Görev 1–11 DONE (kod). Görev12'nin uygulanabilir kod ve assert'leri DONE; kesin rowPass eşlemesi aşağıdaki tek bağımlılık engeliyle NOT DONE. Telefon/görsel kabulü NOT DONE. Bu koşuda 12 ötesine geçilmedi.** Başlangıç kontrol kapısı 7/7 EXIT0, onarım gerektirmedi. Görev 10 → gate → kayıt, 11 → gate → kayıt, 12 → gate → kayıt sırası korundu. Aşağıdaki Koşu 4 ankrajları son dosyalardır; Koşu 1–3 tarihsel kayıtları olduğu gibi korunur.

Dokunulanlar: index.html, ui.css, src/ui.js, src/ui-onboarding.js, tools/test-skills.mjs, tools/test-ui-hud-qa.mjs, bu ilerleme dosyası ve HARITA.md. Oyun/sahne/shop/model/mission/save mantığına, bağımlılıklara ve11.5 sistemlerine ek değişiklik yok. Önceki koşuların commit edilmemiş değişiklikleri korundu. Kardeş dizinler okunmadı/değiştirilmedi; state değiştiren git komutu, commit, alt ajan, arka plan işi, sunucu veya scratch dosyası yok.

### Görev 10 — DONE (kod)

Her madde / assert:
- scr-skin mevcut ID'ler korunarak character-layout/hero-stage/character-sheet oldu;332px sheet,24 başlık/218grid/44TAMAM,4×3/68hücre/44yüz — DONE `index.html:196`, `ui.css:680`, `ui.css:687`.
- On bir benzersiz skin ID, tam Türkçe sahne adları/yetenek ribbon/açıklamalar/token adları; yalnız spider/gwen/mcu costume=true, hiçbir lock/disabled yok;12.hücre dekoratif aria-hidden THWIP — DONE `index.html:196`; assert DONE `tools/test-skills.mjs:3263`.
- Gerçek portre önceden hazırlanmış3D model; ikonlar mevcut HERO_ICON ve #i-spider,44daire içinde; indirilen resim/stand-in yüz yok — DONE `src/ui.js:241`, `src/ui.js:181`, `ui.css:695`.
- Seçim hemen spidey.skin yazar ve mevcut game.setSkin çağırır; TAMAM/üst geri yalnız menüye döner; son seçim kalır — DONE `src/ui.js:737`, `src/ui.js:735`; assert DONE `tools/test-ui-hud-qa.mjs:767`.
- aria-pressed/tek seçili onay,180ms pop; odak jetonda; ad+ribbon tek polite/atomic bölgede — DONE `src/ui.js:228`, `index.html:196`, `ui.css:169`; assert DONE `tools/test-ui-hud-qa.mjs:767`.
- Kostüm etiketleri ortak ağ, sekiz kahraman gerçek gift claim'e göre ilk hediye ya da doldur strip'i; seçim/bankada hediye transferi yok — DONE `src/ui.js:237`; assert DONE `tools/test-ui-hud-qa.mjs:767`.
- 360:336−6−24=306,71.25>=44,4×71.25+3×7=306;3×68+2×7=218;6+24+24+16+218+44=332;490:424→93.25;740yatay:360/338/230 ve(230−12)/3>=60 — DONE `tools/test-skills.mjs:3263`.
- Yatay360sheet/12gap, dar yatay52vw;280/320başlık44/sheet352; kısa ekran/azusable yükseklikte kaydırma, safe inset yalnız sahneden — DONE `ui.css:710`, `ui.css:715`, `ui.css:719`, `ui.css:723`.
- UI QA gerçek HTML token fixture'ı ve yeni safe-window ölçümü; önceki11-model/rapid-select/20-cycle restore testleri korunur — DONE `tools/test-ui-hud-qa.mjs:105`, `tools/test-ui-hud-qa.mjs:738`, `tools/test-ui-hud-qa.mjs:682`.

Prototip görsel ayrıntı envanteri:
- Krem sheet,9px kâğıt noktaları,ink3/radius20-20-12-12/sert4gölge/padding12/gap8;22/24başlık+12/14altmetin — DONE `ui.css:685`, `ui.css:693`, `ui.css:701`.
- Yüz44/ink3/round/sert2gölge/30%15%ışık lekesi, mevcut11renk/kostüm gradienti; etiket12/12 iki satır; seçilide kırmızı3+sarı3/onay18/ink2/sağ−1üst−2 — DONE `ui.css:689`, `ui.css:690`, `ui.css:735`.
- Üst18/20 KARAKTER SEÇ ve44 geri; isim32–44/.95/white/ink2/sert3/bottom104; ribbon ink/white17-19/body13-16/−1°/sert kırmızı3; not12/15krem+ink2 — DONE `ui.css:683`, `ui.css:684`, `ui.css:700`, `ui.css:702`.
- THWIP20/−10°kırmızı;180ms cubic-bezier(.2,1.4,.4,1)1→1.14→1; reduced-motion100ms opacity — DONE `ui.css:707`, `ui.css:170`, `ui.css:173`.
- Gerçek sahne burst radial/conic/şeffaf boşluk/.25/multiply/ölçülen disk; POF24/120×80/altı krem ink2 daire44-32-38-26-34-30/240ms ease-out .4→1.2 ve opacity1→0; hızlı seçim eski animasyonu sıfırlar — DONE `ui.css:157`, `ui.css:161`, `ui.css:171`, `src/ui.js:745`.
- TAMAM/geri mevcut .btn ink4/radius14/sertgölge/basış; ekranın mevcut fade girişi — DONE `ui.css:38`, `ui.css:697`, `ui.css:708`.
- Prototip toy/bitmiş CSS yüzler/temsili çizim notu/HEDİYE demo düğmesi — NOT DONE: yalnız onay maketi; üretimde taşınmaması isteniyor, gerçek model/ikon/claim kullanılır (`src/ui.js:241`).
- Telefon11seçenek birden/isim-şerit/44pxparmak/baş-kulak-pelerin-çizme/menü dönüş/rotasyon — NOT DONE: gerçek telefon veya tarayıcı görüntü kabulü yok; sayısal geometri pixel kabulü değildir.

### Görev 11 — DONE (kod)

Her madde / assert:
- Dört sabit comic-page/dört dot; yalnız seçili hidden=false/inert=false, her açılış0; otomatik ilerleme yok — DONE `index.html:228`, `src/ui.js:657`, `src/ui.js:661`; assert DONE `tools/test-skills.mjs:3280`, `tools/test-ui-hud-qa.mjs:798`.
- Sayfa1 kontrol4panel/gutter/bubble/not/TUŞLAR; sayfa2 tüm8güç+kartuş/çekirdek+halka/sarfdetails; sayfa3 üçörnekrozet/formül/coin/geçici-kalıcı ayrımı; sayfa4 özelkahramanhediyesi/75altın/kostüm/çift dokun — DONE `index.html:229`; ikon/kopya assert DONE `tools/test-skills.mjs:3280`.
- OYNA doğrudan başlar; helpThenStart kaldırıldı. Üst Kapat seen yazmaz; ANLADIM! yalnız finalde mevcut helpSeen='1' bir kez (storage başarısızlığında da in-page) yazar; özgün ekrana döner/koşu başlatmaz; yeni pause girişi yok — DONE `src/ui.js:644`, `src/ui.js:673`, `src/ui.js:679`, `src/ui.js:683`; assert DONE `tools/test-ui-hud-qa.mjs:798`.
- Index0..3 clamp;39/40px yok41pxbaskın yatay tek adım;çoğunlukla dikey yok;pointercancel/ikinci pointer iptal; sayfa üzerinde pan-y/capture,canvas untouched — DONE `src/ui-onboarding.js:13`, `src/ui.js:697`; pure+entegrasyon assert DONE `tools/test-skills.mjs:3280`, `tools/test-ui-hud-qa.mjs:798`.
- Ok/geri/ileri/dot aynı işlev;44dokunma/aria-current/counter;explicit navigation başlık focus; keyboard capture yardım oklarını geçirir,trap yok — DONE `src/ui.js:661`, `src/ui.js:805`, `ui.css:247`; assert DONE `tools/test-ui-hud-qa.mjs:798`.
- Portre44/flexpage/44/44+8gap/safe12;424içpanel; yatay112rail+4kontrol soldan sağa/iki diğer panel kolon;320/280tek kolon/scroll; büyükmetinde panel doğalboyu ve sayfa scroll — DONE `ui.css:242`, `ui.css:250`, `ui.css:262`, `ui.css:301`.
- Mevcut SVG control simgeleri ve power canvases bir defa init'te; yeni image/kütüphane yok — DONE `src/ui.js:659`; assert DONE `tools/test-skills.mjs:3280`.

Prototip görsel ayrıntı envanteri:
- Paper cream/ink3/radius4/sert4gölge/padding10;28/30Bangers/13-16kicker;8beyazgutter/2×2 ve2stack — DONE `ui.css:243`, `ui.css:244`, `ui.css:260`.
- Panel ink3/radius3/9pxhalftone/beyaz,#bde8ff,#ffe9a3,#ffd0e6;22/24heading16/19body;dar19/20heading28motion24ikon — DONE `ui.css:244`, `ui.css:263`, `ui.css:289`.
- Bubble kalın15/18,white/ink2/radius16/kuyruk8×8/bottom−6/skew20°,kesilmeyen overflow ve6pxpay — DONE `ui.css:244`, `ui.css:264`.
- Kırmızı motion40/.9/sert sarı2/−7°;3lane/minikhero/zıplama yayı+iki hızizi/lowblock/highbar/duck/webroof+tekrar↑/tek slot — DONE `ui.css:245`, `ui.css:276`, `ui.css:278`, `ui.css:282`, `index.html:229`.
- Üç sarı ink2/radius9rozet+18sayı;×2 32/.9/sert sarı3/−7°/100m→200puan+coin+tam Manşet notu — DONE `ui.css:246`, `ui.css:273`, `index.html:229`.
- HEDİYE sticker sarı/ink2/sert2/−5°,Miles dolupill+halka/boşgri+kartuştan75coin/bubble — DONE `ui.css:154`, `ui.css:285`, `index.html:229`.
- Dört44dot/iç12ink2/krem/seçilidekırmızıscale1.2;16Bangerscounter;GERİ/İLERİ/ANLADIM/44Kapat mevcutbtn — DONE `ui.css:247`, `ui.css:265`, `ui.css:266`.
- TUŞLAR/KOŞU BAŞI SARFLARI kapalıdetails/min44; yatay left-rail scroll popover;160ms translateX12→0/opacity ease-out;reduced-motion100msfade — DONE `ui.css:246`, `ui.css:250`, `ui.css:288`, `ui.css:306`, `src/ui.js:676`.
- Prototip power SVG stand-in ve 'temsili çizim'notu — NOT DONE: üretimde mevcut kod ikonları kullanılır; maket notu oyuncu akışına taşınmaz (`src/ui.js:659`).
- Telefon her sayfayı10sn anlama/360ve740yatay/tümcopy+tail/gutter/8gücüokuma/kostümehediyeyok/büyükmetindeANLADIM erişimi — NOT DONE: gerçek cihaz/tarayıcı kabulü yok. Yerel Playwright/Puppeteer bulunmadı; bağımlılık kurulmadı.

### Görev 12 — uygulanabilir maddeler DONE; tek engel aşağıda

Her madde / assert:
- rowWarn/eventStart/eventReward/eventEnd/eventBonusOff opsiyonel bus bağları; gap/gate/girder/venom/goblinID ve spidey.seen korunur; yeni11.5sistem/import/state zorunluluğu yok — DONE `src/ui.js:573`, `src/ui.js:581`, `src/ui.js:582`, `src/ui.js:588`, `src/ui.js:597`.
- Sahibin override'ı:5district SATIRI AÇIK ve gerçek districtEnter{id,lap}'e bağlı; gerçek emitter createAnnouncer/city.update, polling/sahteolay/yeni gün-gececaption yok — DONE `src/ui.js:563`, `src/city-logic.js:142`, `src/city.js:752`; gerçek emitter entegrasyon assert DONE `tools/test-ui-hud-qa.mjs:946`.
- District aynıid/lap tekrar0,ikinci laptekrar0,eski/malformedlap0,seen encounter0; bölge değişince aktif/pending eski metin düşer; dawn yalnız eskisini invalid eder;reset sonraki koşuda unseen yeniden uygun — DONE `src/ui.js:563`; assert DONE `tools/test-ui-hud-qa.mjs:946`, `tools/test-skills.mjs:3297`.
- Goblin bus tekenqueue/fallback running+!intro/eventKindgiriş/eventTime>0 tek; ikisi birlikte1/null-absent0/intro-paused0;sinaylsizseenunset — DONE `src/ui.js:525`, `src/ui.js:535`; assert DONE `tools/test-ui-hud-qa.mjs:850`.
- 11.5venom-only gate korunur;hiçbir hazardspawn/director/gate bypass yok;Venom/Goblin caption bağlı ama gerçek sinyal olmadan dormant — DONE `src/road-events.js:44`; assert DONE `tools/test-skills.mjs:3297`.
- Row type yalnızgap/gate/girder,openmetadata korunur; newest safety/context/deadline2400ms aktif/pending için;legacy{gap:1} dersi bastırır ama title görünür — DONE `src/ui.js:573`, `src/ui-onboarding.js:170`, `src/ui-onboarding.js:196`; assert DONE `tools/test-ui-hud-qa.mjs:919`, `tools/test-skills.mjs:3297`.
- Ayrılmış y100/22 ve yatay x12/y60/144×36 tekbaşlık;eventStartanında Venom/Goblintitle+saniye,roweventbaşlığını örtmez,eventEnd/aborthide — DONE `index.html:135`, `src/ui.js:508`, `ui.css:232`; assert DONE `tools/test-ui-hud-qa.mjs:850`.
- eventReward yalnızgerçekpayload/metin,KUSURSUZ/ATLATTIN/+coins/+mult12sn/sharedshell;tekraryok,abortreward0/latepayloadyok;UI wallet/score yazmaz — DONE `src/ui.js:582`, `src/ui.js:588`; assert DONE `tools/test-ui-hud-qa.mjs:850`.
- h-eventring/tag eventBonusTime okur,eventTime değil;6/12halka,OLAY+3·12,toplam×12 state'tenbirkez;bonusOffstateokur,skorbozulmaz;eksikfields0 — DONE `src/ui.js:1003`, `src/ui.js:1070`, `index.html:122`; assert DONE `tools/test-ui-hud-qa.mjs:850`.
- Tekh-caption/ev-captionalias;tekreservedtitle/mission-event-rewardaynıscheduler;CSS/transforms,noframeDOM/yeniışık/material/textureyok — DONE `index.html:136`, `tools/test-skills.mjs:3297`, `src/ui.js:508`.
- Tüm7gate+4JSsyntax — DONE `tools/test-skills.mjs:3324`, `tools/test-ui-hud-qa.mjs:986`; kesin sonuçlar aşağıda.
- Telefon5dk freshstorage+eskisave,8+güç,empty-ready-active,set,bothsounds,returnmarket/rapidrotate — NOT DONE: gerçek cihaz yok; sonraki11.5sahibinin3.5kmgerçek eventrun'ı da bu koşuda yapılmadı. Sentetik UI testi integrated11.5oyun testi olarak sunulmaz.

Görev12 görsel ayrıntıları:
- Mevcut caption ink3/sert3/−1°,redtab4°/entry220-hold2500-exit160-gap120/reducedmotion korunur;district YENİ BÖLGE!,reward ANLATICI — DONE `src/ui.js:455`, `src/ui.js:473`, `ui.css:484`.
- Ayrılmış warning22/inkbg#14141b/white/red2/.5°/17-20;Goblin#6a2fa0/#d7ff5a;landscape144×36/font16-16;başlık lane üzerine inmez — DONE `ui.css:232`, `ui.css:233`, `ui.css:240`.
- BombDOMcircle+fuse,cityblocks/windows,lanterninkribs/tassel,signals3color;bridgeexistingweb/neonexistingbolt,bonus/fallbackexistingspider,rewardbugle — DONE `src/ui.js:434`, `ui.css:234`, `ui.css:236`, `ui.css:237`, `ui.css:239`, `src/ui.js:586`.

### Engel / atlanan tek bağımlılık maddesi

- **NOT DONE: aynı rowPass ile kesin erken invalidation.** Gerçek rowWarn yalnız{type,open,position}, rowPass yalnız{type,position} taşır (`src/obstacles.js:346`, `src/obstacles.js:350`); rowPass ayrıca grup hit aldıysa yayımlanmaz. Aynı tip peş peşe satırı bu payload ile güvenilir eşlemek mümkün değil. Tür tahminiyle yanlış satırı düşürmek yerine yalnız bu erkeneşleme atlandı; zorunlu2400msdeadline+newestcontexttamuygulandı (`src/ui.js:580`). Risk: uyarı gerçek geçişten sonra en çok deadline'a kadar görünür kalabilir.11.5emitter row identity sağladığında bağlanmalı. Oyun sistemini bu aşamada değiştirmedik.

### Kendi kararlarım

1. Ribbon verisi prototipin data-name/data-ability/data-description niteliklerinden alınır; ikinci tablo eklenmedi. (`index.html:196`).
2. Kostümlerde mevcut #i-spider, özel kahramanlarda HERO_ICON ve skin-ico paleti kullanılır; ışık lekesi mevcut renk ve gradientin üzerinde kalır. (`src/ui.js:241`, `ui.css:735`).
3. b-skin-close TAMAM olarak korundu; üstte b-skin-back eklendi. Jeton click dinleyicisi blur sarmalayıcısını kullanmaz; odak jetonda kalır. (`src/ui.js:735`, `src/ui.js:737`).
4. Karakter tarifinin açık white17/19 ribbon,18/20 başlık,12/14 alt metin,sağ−1/üst−2 onay ve altı daireli puff .4→1.2 değerleri farklı prototip fixture değerlerinden öncelikli tutuldu. (`ui.css:702`, `ui.css:700`, `ui.css:171`).
5. Yardımda448 dış genişlik−24 padding=424 iç panel kullanılır. Panel radius3,halftone9,bubble radius16 açık tasarım değerleridir. (`ui.css:242`, `ui.css:263`).
6. İki küçük clamp/swipe fonksiyonu mevcut ui-onboarding modülünde paylaşılır; pointer ve ekran durumu UI içinde kalır. (`src/ui-onboarding.js:13`, `src/ui.js:657`).
7. Pointer capture sayfa dışında bırakmayı da yakalar; summary/button/link üzerinde atlanır ki disclosure tıklaması çalışsın. (`src/ui.js:697`).
8. Tasarımın mini lane/arc/bar/slot çizimleri prototip motion alanının yüksekliği büyütülmeden CSS ve3px ink ile tamamlandı; bağlayıcı Manşet notunun tam metni kullanıldı. (`ui.css:276`, `index.html:229`).
9. Gerçek emitter lap değerini1 tabanlı verir. Eski ve bozuk lap reddedilir; dawn önceki bölgeyi invalid eder fakat altıncı caption eklenmez. (`src/city-logic.js:14`, `src/ui.js:563`).
10. Task4 h-event halkası vardı fakat ayrılmış başlığın DOM düğümü yoktu; tek h-event-warning y100 track içine eklendi, ikinci caption veya queue açılmadı. (`index.html:135`).
11. Olay başlığı payload süresini kullanır; state kind uyuşursa gerçek eventTime ile güncellenir. Metin yalnız saniye değişince kurulur; bonus kendi saatini kullanır. (`src/ui.js:508`, `src/ui.js:1003`).
12. Markup içinde tanımsız i-spark başvuruları mevcut i-spider ile değiştirildi; reward mevcut bugle ikonunu kullanır. Yeni asset yok. 

### Kontrol kapıları — başlangıç ve her görev sonrası

Hepsi EXIT0. Sıra her görevde kullanıcının verdiği7komuttur;JSsyntax eklenir. Son anlamlı satırlar:

| Komut | Başlangıç | Görev10 | Görev11 | Görev12 SON |
|---|---|---|---|---|
| node tools/test-skills.mjs | OK1695134 | OK1695148 | OK1695174 | OK 1695188 checks |
| node tools/test-ui-hud-qa.mjs | 13/13 | 14/14 | 15/15 | Total: 18 · Passed: 18 · Failed: 0 |
| node tools/test-hero-specials-qa.mjs |22/22|22/22|22/22| Success Rate: 100.0% |
| node tools/test-qa-deep-audit.mjs |119/119|119/119|119/119| >>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<< |
| node tools/check-quality.mjs |OK|OK|OK| OK: adaptive resolution |
| node tools/check-patterns.mjs |OK|OK|OK| OK: every seed has a passable route; reaction margin >= 0.4 s everywhere. |
| node tools/test-audio.mjs |OK|OK|OK| OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36) |

Syntax: görev10: src/ui.js, tools/test-skills.mjs, tools/test-ui-hud-qa.mjs; görev11/12 ayrıca src/ui-onboarding.js — hepsi EXIT0. Önceden var olan MaxListenersExceededWarning sürüyor; test başarısızlığı değil. Zorunlu testler taşınmadı veya zayıflatılmadı. git diff --check finalde EXIT0; satır sonu uyarıları dışında sorun yok.

### Sonraki kodlayıcı / insan kabulü

- 12'nin ötesine geçilmedi. Görev10/11 kodu ve12'nin uygulanabilir maddeleri bitti; row identity engeli yukarıda. Mevcut kayıtlar ve satın alınan ilerleme korunur.
- Gerçek telefonda360×740,490×805,740×360:11 jeton, tüm kahraman ve şeritler; dört comic sayfası,kuyruklar,details,dot/ok/swipe/ikinci parmak,reduced motion ve büyük metin incelenmeli. Taze ve eski kayıtla5dk koşu;8+ güç,set,ses,market dönüşü ve hızlı rotasyon kontrol edilmeli.
- 11.5 Venom-only gate ve hazard wiring etkinleştirilmedi. Goblin/Venom testleri sentetik bus/state UI regresyonudur.11.3 bölge bağı gerçek createAnnouncer ile test edildi.
- Beyin receipt başlangıçta ve görev sonlarında denendi; belirtilen Python Access is denied ile çalıştırılamadı. Başarılı receipt iddiası yok; proje dosyaları dışarı kopyalanmadı.

- --

## Koşu 3 — görev 7, 8, 9

**Görev 1–9 DONE (kod). Sıradaki görev10; bu oturum10–12'ye dokunmadı.** Görev7→gate→kayıt, görev8→gate→kayıt, görev9→gate→kayıt sırası izlendi. Önceki görev1–6 kayıtları aşağıda tarihsel olarak korunmuştur; buradaki satır ankrajları bu oturumun SON hâline aittir. Telefon/görüntü kabulü aşağıda NOT DONE olarak ayrıdır.

Değişiklikten önce kontrol kapısı7/7 EXIT0; düzeltilecek başlangıç hatası yoktu. Git durumu değiştiren komut, kardeş klasör erişimi, alt ajan, arka plan işi veya artık scratch dosyası yok. Çalışan komut/süreç bırakılmadı. Yeni bağımlılık/görsel dosyası yok.

Dokunulanlar: `index.html`, `ui.css`, `src/ui.js`, `src/main.js`, `src/camera.js`, `tools/test-skills.mjs`, `tools/test-ui-hud-qa.mjs`, bu dosya ve `tasarim/HARITA.md`. Görev/shop/save/hero oyun mantığı değiştirilmedi.

### Görev 7 — DONE

- Portre64/hero132 (360×740),197 (490×805)/296/200; gap8/dış12, yatay140+12+296+12+256 — DONE `index.html:169`, `ui.css:146`, `ui.css:148`, `ui.css:190`; hesap assert DONE `tools/test-skills.mjs:3245`.
- Ad14+2+44=60, yardım tam genişlik44/tek satır, OYNA48, karakter/market44, tek ses satırı44 — DONE `index.html:172`, `ui.css:174`, `ui.css:180`; hesap assert DONE `tools/test-skills.mjs:3247`.
- Orijinal paintMissions tamamen korundu; üç ms-row/ms-txt/ms-n/ms-now/ms-goal, büyük Bangers, yıldız sayılar ve TAMAM!; başlık GÖREVLER · SET n · xN; yalnız padding6/10, gap4/6 daraltıldı — DONE `src/ui.js:374`, `ui.css:186`, `ui.css:659`; DOM assert DONE `tools/test-ui-hud-qa.mjs:554`.
- Çökertme/özet/dialog/yeni görev tıklaması yok, görev tanım/kayıt göçü yok; orijinal ID tekilliği ve .btn stilleri korundu — DONE `src/ui.js:374`, `ui.css:38`, `index.html:186`; assert DONE `tools/test-skills.mjs:3252`.
- OYNA boş ad0/geçerli ad1, helpSeen bağımsız; focus/blur ve klavye kaydırma fallback — DONE `src/ui.js:147`, `src/ui.js:553`, `ui.css:188`; assert DONE `tools/test-ui-hud-qa.mjs:568`.
- Normal200px görev kartı, uzun değer/büyük metinde doğal büyüme; dar ekran minimum220 ve kaydırma — DONE `ui.css:148`, `ui.css:199`. Görev9'a kadar kahraman penceresi mevcut sahneydi; şimdi gerçek ölçülmüş menü önizlemesidir — DONE `src/main.js:221`.

Prototip görsel ayrıntı envanteri:
- Kapak iki satır36/.9 Bangers, krem/sarı, ink3/sert4-4 gölge, −3°/harf2; yatay28/dar32 — DONE `ui.css:149`, `ui.css:191`, `ui.css:201`.
- Sarı sticker ink2/sert2-2/−5°/12px, MAHALLE SENİ BEKLİYOR! — DONE `ui.css:154`, `index.html:171`.
- Kâğıt krem/halftone9px/ink3/radius16/sert4-4, input beyaz/ink2/radius6/18, best14/18/ses16 — DONE `ui.css:67`, `ui.css:174`, `ui.css:180`.
- Orijinal yıldız: ink hull + sarı gradyan, sayı ink1.4/kırmızı, −7°→−4°/scale1.05/3.6s ease-in-out; kırmızı çizik/çift konturlu TAMAM! — DONE `ui.css:669`, `ui.css:683`, `ui.css:688`, `ui.css:700`.
- .btn ink4/radius14/0-6 sert gölge/tilt/basış .06s; ekran .18s giriş; reduced motion kapalı — DONE `ui.css:38`, `ui.css:83`, `ui.css:517`, `ui.css:707`.
- Burst radial/conic/şeffaf aralıklar port edildi; görev9 gerçek sahne tarifi .25/multiply/ölçülen disk ile son hâli — DONE `ui.css:153`, `ui.css:157`, `src/ui.js:192`.
- Prototip toy/scene/road/standin-note — NOT DONE: yalnız onay maketi, belgede oyuna taşınmaması isteniyor; gerçek modeller kullanıldı (`src/main.js:75`).
- Telefon: üç görevi doğrudan okuma, uzun hedef, klavye aç/kapat, yatay ve büyük metin — NOT DONE: gerçek cihaz/tarayıcı görüntü kontrolü yok.

### Görev 8 — DONE

- İki sticker tablist/panel/aria, açılış SARF/iki scroll0, sekmede scroll0, yalnız seçili panel görünür — DONE `index.html:219`, `src/ui.js:235`, `src/ui.js:248`; assert DONE `tools/test-ui-hud-qa.mjs:591`, `tools/test-ui-hud-qa.mjs:639`.
- Dört sarf/on yükseltme, yalnız sunum adları kısaldı;88/96px,36/minmax/76 kolonları ve166px metin hesabı — DONE `src/ui.js:269`, `ui.css:597`; assert DONE `tools/test-skills.mjs:3258`.
- Beş pip, kesin Sv. n/max; lv0/1/20 oranı, süre/bonus→sonraki, Türkçe virgül/en çok2 ondalık — DONE `src/ui.js:333`, `ui.css:608`; assert DONE `tools/test-ui-hud-qa.mjs:614`.
- marketReturn/fiyat formülleri/cap validation/purchase fonksiyonları korundu; false/yetersiz/dolu harcamaz — DONE `src/ui.js:237`, `src/ui.js:294`, `src/ui.js:345`, `src/shop.js:102`; assert DONE `tools/test-ui-hud-qa.mjs:603`, `tools/test-ui-hud-qa.mjs:629`, `tools/test-ui-hud-qa.mjs:659`.
- Banka/cap ve gift sonrası kalan stok, kostüm Ağ Şarjı, Stok: bank · Bu koşuya en çok cap — DONE `src/ui.js:323`; assert DONE `tools/test-ui-hud-qa.mjs:645`; gerçek hediye transferi görev3 assert'leri korunur.
- Açılış stok/hediye vermez; tekrar çizim Upgrade/scroll/focus korur; tek callback,20 yeniden çizim, close→open sıfırlama — DONE `src/ui.js:269`, `src/ui.js:309`; assert DONE `tools/test-ui-hud-qa.mjs:591`.
- DOLU/EN ÜST, Altın yetmiyor/Tamamı sende!, başarı Alındı! ve false Şimdi alınamadı. Tekrar dene.; cüzdan eşzamanlı — DONE `src/ui.js:296`, `src/ui.js:312`, `src/ui.js:345`; assert DONE `tools/test-ui-hud-qa.mjs:603`.
- ArrowLeft/Right sekme+odak, capture tuş yakalayıcısından geçiş, satın alma focus korunur (max olunca sekmeye) — DONE `src/ui.js:258`, `src/ui.js:300`, `src/ui.js:668`; assert DONE `tools/test-ui-hud-qa.mjs:609`.
- Süre yükseltmesi açık: görev1 onarımları önceki kayıtta doğrulanmış; seviye silinmedi — DONE `src/ui.js:337`, `src/shop.js:99`.

Prototip görsel ayrıntı envanteri:
- MARKET36/38 + açıklama tooltip, cüzdan32/Baloo18/beyaz8/radius10/kod coin22 — DONE `index.html:217`, `ui.css:583`.
- Portre44/32/44/panel/44 gap8 safe12/max424 içerik; yatay max640/44-44-panel-44, başlık ve kapat panel dışında — DONE `ui.css:582`, `ui.css:614`, `index.html:227`.
- Sekmeler44/Bangers22/ink3/±2°/sert3 gölge/sarı seçili/ink4 altçizgi/.btn basış — DONE `ui.css:587`.
- Panel krem/ink3/radius12/padding8/kırmızı scrollbar; beyaz satır ink2/radius8/padding8/gap8 — DONE `ui.css:595`, `ui.css:597`.
- İkon32, isim18/19 normal kelime sarma, body13/16, fiyat20/76×44/coin16, disabled #d5d5d9/#555/gölgesiz — DONE `ui.css:599`, `ui.css:605`.
- Pip6/ink1/kırmızı/gap3; satın alma200ms cubic-bezier(.2,1.4,.4,1) pop; canlı durum12/14 — DONE `ui.css:608`, `src/ui.js:297`.
- Dar satırlar116/132/fiyat64, isim18 korunur; reduced motion100ms opacity/transform yok — DONE `ui.css:621`, `ui.css:626`.
- Prototip örnek durum düğmesi/notu ve temsili ikonlar — NOT DONE: yalnız maket, gerçek shop ve mevcut kod ikonları kullanılır (`src/ui.js:277`).
- Telefon: dört sarf birden, on yükseltme panel scroll, uzun isim, sabit başlık/sekme/kapat, cüzdan/odak — NOT DONE: cihaz/tarayıcı görüntü kontrolü yok.

### Görev 9 — DONE (izin verilen seçim fallback'i ile)

- Tek view sahibi mevcut main döngüsünde; game.setMenuView(menu/skin/null,rect), showScreen/resize/ready bağlantısı — DONE `src/main.js:219`, `src/main.js:221`, `src/ui.js:155`, `src/ui.js:169`, `src/ui.js:208`.
- Menü gerçek DOM bandı, yatay logo altındaki alan; seçim mevcut stack üst boşluğu yeterliyse ölçülür,44px altındaysa güvenle önizleme atlanır — DONE `src/ui.js:169`; assert DONE `tools/test-ui-hud-qa.mjs:720`.
- Idle state, root0/quaternion identity/scale korunur; normal root yerleştirme ve auto chase atlanır; chaser/obstacle instance/pickup/yardımcı Iron Man/gölgeler gizlenip eski görünürlük geri yüklenir; world+skyline korunur — DONE `src/camera.js:68`, `src/main.js:233`, `src/main.js:248`.
- On bir modelin görünür mesh bounds'u yükleme sırasında cache; hidden subtree dışarıda, her seçimde root ölçeğiyle transform, bbox centerY ve yaw envelope; FOV35, mesafe max(h/2tan,w/2tan/aspect)×1.18, cameraY h×.06 — DONE `src/camera.js:24`, `src/camera.js:51`, `src/camera.js:109`.
- Seçim.22rad/s, menü.08, önden −.18 bias;180ms ease-out position/look, reduced motion spin0/anında fit — DONE `src/camera.js:103`, `src/camera.js:124`.
- Root position/quaternion/scale/visibility ve model root transformları geri; seçilen skin kalır; FOV/aspect/viewport restore, scissor off, resize/snap introdan ÖNCE; HUD bandı intro bitince geri — DONE `src/camera.js:135`, `src/main.js:221`, `src/ui.js:546`, `src/main.js:250`.
- Aynı renderer/canvas/scene, tek render/loop; CSS piksel GL rect left,H-top-height; tam gök temizliği; yeni ışık/texture/material/model/select allocation yok — DONE `src/main.js:242`, `src/main.js:274`, `src/main.js:294`.
- Assert11 sayısal muhafazakâr boyutlarda en uzun/geniş yaw sınırı, hidden effect dışlama, enter→exit root/model quaternion/scale/FOV/visibility — DONE `tools/test-ui-hud-qa.mjs:664`.
- Assert rapid select yalnız1 visible, gizli modeller dönmez,20 çevrim nesne sayısı sabit, chase shot kapalı ve360/544 aspect — DONE `tools/test-ui-hud-qa.mjs:708`.
- Assert menu/help/market geçişi gift/bank vermez, başlangıç önce restore, intro tam/run HUD viewport — DONE `tools/test-ui-hud-qa.mjs:591`, `tools/test-ui-hud-qa.mjs:720`.

Görev9 görsel ayrıntıları:
- Gerçek mevcut3D modeller (hiçbir toy/portrait yerine geçmez), pointer-events none burst radial sarı/conic beyaz/şeffaf aralık/.25/multiply/min(w×1.05,h×.95) — DONE `src/main.js:75`, `ui.css:153`, `ui.css:157`, `src/ui.js:192`.
- Tek önceden yaratılmış120×80 POF!24 Bangers; altı krem/ink2 daire44/32/38/26/34/30;240ms ease-out scale.4→1.2/opacity1→0 — DONE `index.html:167`, `ui.css:158`.
- Hızlı tıklamada önceki puff iptal/aynı düğüm; kart pop180ms cubic-bezier(.2,1.4,.4,1)/1.14; reduced motion100ms opacity — DONE `src/ui.js:605`, `ui.css:169`, `ui.css:171`.
- Güvenli seçim alanında dim kaldırılır; boşluk yoksa mevcut ekran tutulur — DONE `src/ui.js:185`, `ui.css:168`.
- Tam karakter sahnesi/ribbon/11 yuvarlak token/sheet — NOT DONE: görev10 kapsamı, mevcut index.html:195 stack üstünde ayrılmış sahne yok; görev9'un açık fallback'i uygulanır (`src/ui.js:178`).
- Telefon oyun/resize,11 baş/çizme/pelerin/kulak, önden giriş, hızlı tap tekpuff, pause/restart/rotation shot sızıntısı ve görüntü/performance — NOT DONE: gerçek telefon/tarayıcı gözlemi yok. Sayısal geometri testleri pixel kabulü değildir; mesafeler tasarım formülü olarak kaldı.

### Kendi kararlarım

1. Menü kartı prototip .paper gibi3px kenar/6px padding:278+6+12=296; düğmelerin .btn kenarı4 değişmedi (`ui.css:174`).
2. Kontrol/görev satırlarında minmax(296/200,max-content): uzun kayıt/büyük metin kesilmeden büyüyüp kayar; yatay satır en az296 (`ui.css:148`, `ui.css:190`).
3. Best kayıt adı aynı18px satırda doğal sarılır: kayıt adını gizlemeden normal296 kapak (`ui.css:183`).
4. Market satırları bir kere yaratılır, ardından yerinde güncellenir: focus/scroll ve tek dinleyici korunur (`src/ui.js:269`).
5. Fiyat altındaki13/16 durum metni, level/süre satırlarını silmeden yetersiz/dolu durumunu gösterir (`ui.css:602`).
6. Dar market isim18px: prototip16 verse de bağlayıcı yerleşim metni18 altını yasaklar (`ui.css:601`).
7. Tab altçizgi4px/gölge3: bağlayıcı metin prototip3px çizgiden öncelikli (`ui.css:589`).
8. Capture tuş yakalayıcı sekme oklarını hedefe geçirir; onButton callback sonucunu döndürür, lazily imported market testte beklenir (`src/ui.js:587`, `src/ui.js:668`).
9. Modeller kaynağa göre−Z'ye bakar (src/models/spiderman.js:9): +Z kamera için temelπ dönüşüne tasarımın−.18 bias'ı eklenir (`src/camera.js:104`).
10. Kamera ease-out için kübik1−(1−t)^3 seçildi: prototipte kamera eğrisi yok, tasarım180ms/ease-out der (`src/camera.js:129`).
11. Altı puff dairesi120×80 içine taşmadan dağıtıldı: konumlar verilmedi, belirtilen çaplar aynen korundu (`ui.css:161`).
12. Help/market null çağrısı önizlemeyi tamamen bırakır ve spin durur: tasarımın null için izin verdiği seçenek, ek kamera belleği gerekmez (`src/main.js:223`).
13. Seçim üst boşluğunda min44px, mevcut ekranın ölçülen stack genişliği/safeTop kullanılır; yetersizse task10 beklenir (`src/ui.js:178`).

### Her kontrol kapısının sonucu

Hepsi başlangıçta ve her görev sonunda ayrı ayrı7/7 EXIT0.

| Komut | Görev7 sonu | Görev8 sonu | Görev9 son anlamlı satır |
|---|---|---|---|
| node tools/test-skills.mjs | OK1695131 | OK1695134 | OK 1695134 checks |
| node tools/test-ui-hud-qa.mjs | 7/7 | 11/11 | Total: 13 · Passed: 13 · Failed: 0 |
| node tools/test-hero-specials-qa.mjs | 22/22 | 22/22 | Success Rate: 100.0% |
| node tools/test-qa-deep-audit.mjs | 119/119 | 119/119 | >>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<< |
| node tools/check-quality.mjs | OK | OK | OK: adaptive resolution |
| node tools/check-patterns.mjs | OK | OK | OK: every seed has a passable route; reaction margin >= 0.4 s everywhere. |
| node tools/test-audio.mjs | OK | OK | OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36) |

node --check görev7/8: src/ui.js, tools/test-skills.mjs, tools/test-ui-hud-qa.mjs; görev9 ayrıca src/main.js ve src/camera.js — hepsi EXIT0. Önceden de bulunan test-skills MaxListenersExceededWarning sürüyor; test başarısızlığı değil. Gerçek browser/telefon kontrolü yapılmadı, dolayısıyla görsel kabul beyanı yok.

### Sonraki kodlayıcı

- Görev10 seçim sheet'ini değiştirince `src/ui.js:178` eski `.stack` ölçümünü yeni hero safe-window rect'ine çevirmeli. Şu an güvenli boşluk yoksa seçim3D preview atlanır; menü3D preview tamdır.
- Kamera yalnız main sahibi; MenuView math/snapshot camera.js içinde. `game.setMenuView(null)` introdan önce bırakılmalı. Yeni render loop açılmamalı (`src/main.js:221`, `src/ui.js:546`).
- Market düğümlerini yeniden yaratma: mevcut14 satır tab/scroll/focus/dinleyiciyi korur (`src/ui.js:269`).
- Görev10–12, dört sayfalı comic ve district/future-event adaptörleri yapılmadı; önceki scheduler/HUD korunuyor. Yardım hâlâ eski isteğe bağlı kart.
- Gerçek telefonda360×740,490×805,740×360: görev kartı/klavye, market uzun ad+scroll+focus,11 modelin kulak/pelerin/çizme sınırları, giriş/çıkış/rotate/pause/restart ve240ms puff incelenmeli. Mesafeler henüz gözle retune edilmedi.
- Beyin context/receipt komutları birkaç anlamlı aşamada denendi; belirtilen Python programını ortam `Access is denied` ile çalıştırmadı. Başarılı receipt gönderildiği iddia edilmiyor; hiçbir proje dosyası dışarı kopyalanmadı.

---

Koşu 1 (önceki kodlayıcı): görev 1, 2, 3. Koşu 2 (opus-11-2-g4-6): görev 4, 5, 6 (sırayla, tek tek). Görev 6'dan ötesi yok.

Durum: **Görev 1–3 DONE** (koşu 1), **Görev 4, 5, 6 DONE** (koşu 2; her görevden sonra gate yeşil). Sıradaki: görev 7 (menü kapağı).

## Check gate — koşu 2, görev 6 sonrası (hepsi EXIT=0)

| Komut | Son satır |
|---|---|
| `node tools/test-skills.mjs` | `OK 1695120 checks` |
| `node tools/test-ui-hud-qa.mjs` | `Total: 6 \| Passed: 6 \| Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `Success Rate:   100.0%` (22/22) |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36)` |

`node --check` geçti: `src/ui.js`, `src/ui-onboarding.js`, `src/main.js`, `src/fx.js`, `src/hud-layout.js`, `tools/test-ui-hud-qa.mjs`, `tools/test-skills.mjs`.
Tarayıcı duman testi (kendi sekmem, localStorage boştu → geri boşaltıldı, sekme ve sunucu kapatıldı): 1024×768 / 360×740 / 740×360'ta bant 196/196/100, kamera aspect = W/(H−bant) birebir, menüde tam kare (0.486), hediye altyazısı intro sonrası, Miles özel altyazısı, boş düğme damgası + `charge.empty` kuyruğu, pause listesi; konsol hatası yok. Gerçek telefonda DEĞİL.

## Dokunulan dosyalar (koşu 2)

`index.html`, `ui.css`, `src/ui.js`, `src/main.js`, `src/fx.js` (nokta ölçeği), `src/ui-onboarding.js`, **yeni** `src/hud-layout.js`, `tools/test-skills.mjs`, `tools/test-ui-hud-qa.mjs`, `tasarim/HARITA.md` (HUD/UI/olay/tarif satırları). `src/camera.js` DEĞİŞMEDİ: `resize(w,h)` zaten genişlik/yükseklik alıyor, main.js yalnız `(W, H−bant)` veriyor.

---

## Görev 4 — HUD band, timer row, action homes · DONE

Eski aksiyonlar ve sayaçlar yeni evlerine taşındı, viewport aynı görevde değişti (eski/yeni ev çakışması yok).

### Madde listesi
- Band 196+safeTop portre / 100+safeTop yatay — DONE `ui.css:269` (196), `ui.css:662` (100), `src/hud-layout.js:9-13`; ≤340 ve <740 yatay 234 — DONE `ui.css:693,702`, `hud-layout.js:11`.
- safeTop ölçümü — DONE `index.html:66` `#hud-safe`, `ui.css:266`, `src/main.js:199,205`.
- Kapasite min(8, floor((rowWidth+8)/40)); jeton 32 / boşluk 8 — DONE `hud-layout.js:22-26`, `ui.css:297-301`; satır genişliği ölçümü `src/ui.js:173-174`.
- Sabit sıra + tek +N jetonu, 1500 ms döngü, pause dondurur, reduced motion sabit — DONE `src/ui.js:871-899` (`paintPowers`), `hud-layout.js:38-39`.
- Aksiyon yükseklikleri 64/52, sütunlar 60 60 56 112 (≤340: 44 44 44 minmax(0,112)), gizli düğme kendi sütununu korur — DONE `ui.css:311-321,679,689`.
- `h-event` ayrılmış/gizli, eventBonusTime>0 olunca halka; olay alanları yoksa 0 — DONE `index.html:122-126`, `src/ui.js:112-121,990`.
- Repulsor PNG `<img>` → mevcut çizim ikon — DONE `index.html:146-148`, `src/ui.js:130-131` (`drawPowerIcon('ironSpider')`).
- Dikey göstergeler yalnız halkalar 8 sayacı tükettikten sonra kaldırıldı — DONE `ui.css` pgauge kuralları silindi; halka `src/ui.js:858-869`.
- Eski web pill davranışı görev 5'e kadar korundu — DONE (görev 4 commit'siz ara hâl; görev 5 değiştirdi).
- game.score/multiplier değişmedi — DONE (game.js'e dokunulmadı; rozet `st.multiplier` okur `src/ui.js:916`).
- Viewport: canvas tam ekran, WebGL viewport/scissor alt-sol `(0,0,W,H−bant)`, önce tam kare gökyüzü temizliği — DONE `src/main.js:248-261`; kamera `resize(W, H−bant)` `src/main.js:211`.
- Intro tam kare, intro→koşu tek resize, pause bant, over kartı/menü/market/yardım tam kare — DONE `src/ui.js:168-171` (`runFramed`), `src/main.js:226-227`.
- Rozet: taban ×1 görünür, Bugle ×2 etiketi, `OLAY +{n} · {ceil}` etiketi — DONE `src/ui.js:913-924`, `hud-layout.js:42-43`, `ui.css:291-292`.
- Skor 22/24, ≥8 hane 18px, ≥1e9 `1,2 Mr` + tam skor aria — DONE `src/ui.js:902-910`, `hud-layout.js:46-47`, `ui.css:285`.
- UI QA mock güncellendi (yeni ID'ler, `setAttribute`) — DONE `tools/test-ui-hud-qa.mjs:56-57,70-77`.

### Assert'ler (hepsi `tools/test-skills.mjs` görev 4 bloğu `:3081-3142`, DOM entegrasyonu `tools/test-ui-hud-qa.mjs:344-373`)
- `8*32+7*8===312`, `312<=360-32`, `9*32+8*8>328` — DONE `test-skills.mjs:3084-3086`.
- 360'ta 8/9/12 → +0/+2/+5, 7 görünür + jeton — DONE `:3088-3094`.
- 320 kapasite 7, 9 aktif ⇒ 6+3; 280 kapasite 6, 9 aktif ⇒ 5+4 — DONE `:3095-3096`.
- Süreler bitince sabit sıra korunur — DONE `:3099-3105`.
- Gizli ikon 1500 ms döngü, pause döngüyü dondurur — DONE `:3107-3113`.
- Yenileme/dolum max kesri >1 yapamaz; t<=0 gizler — DONE `:3115-3119`.
- 360×740⇒544, 490×805⇒609, 740×360⇒260; safeTop24 −24; yükseklik asla <=0 (tam kare yedeği) — DONE `:3121-3133`.
- `(2+0+1+3)*2===12`, etiket state çarpanı (iki kez hesaplanmaz), olay etiketi 3/bonusTime — DONE `:3134-3139`; DOM `test-ui-hud-qa.mjs:364-366`.
- DOM: 8 aktif jetonsuz, 9 aktif → son iki jeton içinde, h-event gizli kalır — DONE `test-ui-hud-qa.mjs:350-372`.

### Telefon (insan) — YAPILMADI (gerçek cihaz yok; file:line yok = doğrulanmadı)
8 güç + flaş/jet/çekirdek/yetenek birlikte; kontroller çakışmıyor; şerit/kahraman bant altına geçmiyor; iki kez döndürme aspect'i geri getiriyor; intro→koşu tek resize; siyah kenar yok; kaydırma tam canvas; yüksek hızda dış şeritteki kahraman rafın arkasında mı (kamera çerçevesi gerekirse ayarlanmadı).

---

## Görev 5 — Truthful ability and zırh states · DONE

### Madde listesi
- Mevcut `#h-web` ID'leri korunarak yeniden düzen (sticker, r18 saat, glyph=`h-web-slots`, etiket=`h-web-lbl`, sayaç=`h-web-hint` aria-live, damga) — DONE `index.html:153-161`.
- 112×64 / 52 yetenek, 56×64 / 52 çekirdek — DONE `ui.css:311-315,336,679` (+ `.btn` border 4).
- Saf eşleme yeniden kullanıldı (`pillState/pillView/pillTap`) — DONE `src/ui-onboarding.js:21-56`; çizim `src/ui.js:926-958` (girdiler değişmedikçe yeniden hesap yok).
- Düğme başına tek aktif halka; iki halka çalıştıktan sonra `h-ironbar` kaldırıldı — DONE `index.html:149-152,155` (saatler), `ui.css:359-364`, `src/ui.js:959,986-988`; ironbar markup/CSS/JS silindi.
- Hazır halkası 1300 ms ease-in-out 1→1.06→1 — DONE `ui.css:350-351`.
- Boş sarsıntı 180 ms, açık 0 %/100 % uç noktaları — DONE `ui.css:367-368`, `src/ui.js:699-704`.
- Hediye sticker'ı 4000 ms oynanabilir süre, dokunma hedefi değil — DONE `ui.css:370-372`, `src/ui.js:961-971`.
- Kullanılmış şeridi + kostüm satırı render — DONE `index.html:163`, `ui.css:373`, `src/ui.js:961-973`.
- Kostüm AĞDA, tam halka, sahte saniye yok — DONE `src/ui-onboarding.js:43-45`, `ui.css:363`.
- SVG r18 / C113.097 gerçek remaining/max — DONE `src/ui.js:93,106-109,959`.
- Reduced motion: giriş/çıkış 100 ms opaklık, dönüşüm yok (hazır nabzı kapalı) — DONE `ui.css:376-379`.
- Bloke metin krem + 2px ink kontur — DONE `ui.css:357`. Her etiket ≥12px — DONE (`small` 12, damga 15, etiket 16-17, sticker 13).
- Boş dokunuş kuyruk öğesi gönderir, düğmeyi asla devre dışı bırakmaz — DONE `src/ui.js:694-704` (görev 6'da `charge.empty`).
- Kahraman renkleri / beyaz-ink halka — DONE `ui.css:336-348,356-357`.

### Assert'ler
- active+0⇒active; kilitli+1⇒blocked; kilitsiz0⇒empty; kilitsiz1⇒ready — DONE `test-skills.mjs:3147-3152`.
- 8 kahraman modu, 3 kostüm, cap 1/2/3 — DONE `test-skills.mjs:3153-3185`; DOM `test-ui-hud-qa.mjs:178-241`.
- Aktif kostüm zip AĞDA, sahte saniye yok — DONE `test-skills.mjs:3178-3180`, `test-ui-hud-qa.mjs:235-238`.
- Reddedilen aktivasyon şarjı korur — DONE `test-ui-hud-qa.mjs:216,223`.
- Boş dokunuş use/spend çağıramaz — DONE `test-skills.mjs:3186-3188`.
- Halkalar gerçek saati okur, zırh halkası eşzamanlı — DONE `test-ui-hud-qa.mjs:243-304`.
- Hediye 4000 ms, pause tüketmez, kullanınca kalkar, şerit metinleri — DONE `test-ui-hud-qa.mjs:375-430`.

### Telefon (insan) — YAPILMADI
Gri damga okunur mu; boş dokunuş görünür tepki; aktif sıfır ŞARJ YOK demiyor (birim testte DONE, cihazda değil); dokunma ≥44; masaüstüne özgü gizli kontrol yok; reduced motion sessiz.

---

## Görev 6 — One caption shell on all current triggers · DONE

### Madde listesi
- `#h-caption` tek kabuk (`ev-caption` aynı öğenin takma sınıfı), sekme, ikon (mevcut 96px canvas / hero emoji-SVG / `#i-arrow`/`#i-web`/`#i-camera`), başlık+cümle — DONE `index.html:134-139`, `src/ui.js:466-545`.
- hudFlash adaptöre dönüştü; paralel `flashes` kuyruğu / setTimeout zinciri yok, DOM her pickup'ta yaratılmıyor — DONE eski `hudFlash` + `.ms-toast/.ms-banner` silindi; `src/ui.js:599-608`.
- Zamanlama 220/2500/160/120 ms — DONE `src/ui-onboarding.js:11-12` (`TIMING`), `src/ui.js:532-538`, `ui.css:399-402`.
- Görev/flaş duyuruları ilk dersten sonra aynı kabukta (ANLATICI) — DONE `src/ui.js:496-500,599-608`.
- Mevcut tüm tetikleyiciler: lane (intro sonrası ilk HUD karesi), jump, slide, web, double/iron, pause, pickup web/iron, 8 güç, iron, flash/jet uygunluğu (birleşik), 8 special, charge.empty, gift, mission.first/set, mult.first2 — DONE `src/ui.js:547-608,703`.
- Oyun durdurma / simülasyon hızı yok — DONE (yalnız enqueue + DOM).
- Kabuk CSS: kâğıt #ffe9a3, ink 3, gölge 3/3, rotate(−1deg), kırmızı sekme, giriş/çıkış, yatay döndürmesiz, ≥440 18px, ≤340 ve <740 yatay 92px — DONE `ui.css:382-409,675-677,695,709`.
- Biten efekt aktifmiş gibi anlatılmaz (aktif öğe bağlamı düşerse kalkar) — DONE `src/ui-onboarding.js:193-194`.

### Assert'ler
- Görev 2 scheduler testleri (değişmedi) + görev 6 eklemeleri: zamanlama, birleşik id'ler, 7 sn süre aşımı, biten special, set tekrar — DONE `test-skills.mjs:3191-3243`.
- pickup.web/iron doğru tür — DONE `test-ui-hud-qa.mjs:450-457`.
- quiet ironOn zırhı öğretmez — DONE `test-ui-hud-qa.mjs:460-465`.
- specialOn sekiz modu süzer — DONE `test-ui-hud-qa.mjs:468-480`.
- Uygunluk false→true bir kez, 7 sn'de süresi dolar — DONE `test-ui-hud-qa.mjs:483-500`, `test-skills.mjs:3212-3218`.
- Hediye intro bitince, intro üstünde değil — DONE `test-ui-hud-qa.mjs:503-512`.
- gameover görülmemişi yazmadan temizler — DONE `test-ui-hud-qa.mjs:513-516`.
- Sonraki koşuda bayat görev duyurusu yok — DONE `test-ui-hud-qa.mjs:519-523`.

### Telefon (insan) — YAPILMADI
İki öğe sırala, hold'da pause/resume, eşik öncesi çarp, eşik sonrası yenile; 360'ta en uzun dolum/hediye satırı; altyazı skorların altında, yolda değil; kısa Iron Man ipucu efekt bitmeden geliyor mu.

---

## Görsel ayrıntı kontrol listesi (prototip `11-2-hud.html`, `11-2-anlati-kutusu.html`, `11-2-proto.css`)

- Bant gradyanı #8fd0ff→#bde8ff + %12 halftone nokta 9px — DONE `ui.css:269-273`.
- Bant alt çizgisi 2px #0c1a4a33 — DONE `ui.css:272`.
- Skor hücreleri krem, ink 3, radius 10, sert gölge 2/2 — DONE `ui.css:278-281`.
- SKOR etiketi Bangers 12/14, rakam Baloo 800 22/24 tabular — DONE `ui.css:283-284`.
- Bugle `×2` sarı etiket sağ üst, olay etiketi alt orta — DONE `ui.css:291-292`.
- Pause `.btn` krem 44×44, mevcut çift çubuk ikon (ink) — DONE `ui.css:293-294`.
- Halka: ink 3 zemin + sarı yay, round cap, −90° — DONE `ui.css:299-301`; ikon 16px −4px — DONE `:302`; 12/14 etiket yarı saydam krem — DONE `:305`.
- ≤%20 kırmızı yay + sabit `!` (yanıp sönmez) — DONE `ui.css:306-308`.
- +N jetonu: gizli gücün ikonu + yayı + `+N` — DONE `index.html:127-132`, `src/ui.js:880-898`.
- Dock: flaş sarı, jet #b8edff, zırh #ffc378, `.btn` kenar/gölge/eğim — DONE `ui.css:315-321`.
- Flaş/jet mevcut parıltı nabızları (oyunun eski efekti, .btn gölgesine uyarlandı) — DONE `ui.css:319-320,324-331`.
- Yetenek: hero renkleri, hazır dış halka nabzı, boş gri + gri glyph + eğik kırmızı damga, aktif mavi + r18 saat, bloke gri + krem/ink kontur — DONE `ui.css:336-364`.
- Boş sarsıntı keyframes — DONE `ui.css:367-368`.
- Sticker: sarı, ink 2, gölge 2/2, −5° eğim, Bangers; giriş pop `token-pop` .18s cubic-bezier(.2,1.4,.4,1) — DONE `ui.css:370-372`.
- Kullanılmış şeridi 12/15 krem ink 2 — DONE `ui.css:373`.
- Altyazı: kâğıt #ffe9a3, ink 3, gölge 3/3, −1°, radius 2; ikon 30, grid 30px+1fr gap 7, başlık 19/19, cümle 17/19 .15px — DONE `ui.css:382-396`.
- Kırmızı sekme 12/14, ink 2, +4°, sağ 8 / üst −14 — DONE `ui.css:397`.
- Giriş 220 ms translateY(−8) scale(.92)→1.035@70%→1, cubic-bezier(.2,1.4,.4,1); çıkış 160 ms translateX(−14)+opacity 0 ease-in — DONE `ui.css:399-402`.
- Reduced motion: 100 ms opaklık giriş/çıkış, nabız/sarsıntı yok — DONE `ui.css:376-379,406-409`.
- Yatay: band 100, skor/coin/mult konumları, güçler x180, olay etiketi, altyazı x180/sağ64/üst44/52 döndürmesiz, dock 52 — DONE `ui.css:661-687`.
- Olay uyarı şeridi (`VENOM HAMLESİ! · 8 sn`) — NOT DONE: görev 12'nin işi (eventStart başlığı); alan bantta ayrılmış (y100–122) ama öğe yok.
- Prototip `.btn action-dock` (dock kabına kırmızı .btn paneli) — NOT DONE bilerek: yerleşim hesabıyla çelişiyor (bkz. Kendi kararlarım 3).
- Prototip demo tepsisi, `run-hero/.toy/.road/hazard-lane` — NOT DONE: fixture-only (yerleşim belgesi "kopyalama" diyor).

---

## Kendi kararlarım (koşu 2)

1. **Bant yüksekliği JS'te saf fonksiyon** (`hud-layout.js:9-13`): CSS medya sorgularını aynalar; safeTop yalnız `#hud-safe` env() ölçüsünden okunur. Sebep: test edilebilir ve main.js'in DOM ölçmeye bağlı kalmaması (HUD gizliyken yükseklik 0).
2. **`powerPlan` kapasitesi `Math.max(2, …)`** (`hud-layout.js:23`): prototip değeri; çok dar satırda `capacity−1` negatife düşmesin.
3. **Dock kabına `.btn` uygulanmadı** (`index.html:142`): prototipte `class="btn action-dock"` kırmızı tilt paneli + 12/22 padding verir, 360'ta 284px içeride 312px sütun sığmaz — yerleşim belgesinin "inner336−296=48, gaps16" hesabıyla çelişir. Düğmeler `.btn` stilini korur.
4. **Aktif yetenek dolgusu mavi** (`ui.css:356`): prototip `.ability.active{background:blue}`; metindeki "selected colour" UI'ın seçim mavisi sayıldı. Saat zemini metne göre koyu dolguda beyaz (`--ring`).
5. **Bloke sayaç `BİRAZDAN · c / cap`** (`ui-onboarding.js:46`): metin "retain count" diyor, prototip yalnız `BİRAZDAN`; metin kazandı.
6. **Hazır sayaç `c / cap · DOKUN` (dokunmatik) / `· E` (masaüstü)** (`ui-onboarding.js:50`): prototip + mevcut `coarse` ipucu kuralı.
7. **Kullanılmış şeridi/kostüm satırı = koşu başında 4000 ms, yalnız düğme boşken** (`src/ui.js:961-973`): HUD prototipinde yer var (`bottom:80+sb`) ama tetik tanımı yok; hediye sticker'ıyla aynı pencere seçildi.
8. **Zırh ipucu "çift dokun" metni kaldırıldı** (`index.html:149-152`): 56px dock düğmesinde yer yok, prototipte yok; çift dokunuş dersi altyazıda (`control.double`).
9. **Olay jetonu halkalı** (`index.html:122-126`): prototip fixture'ında halka yok; "bonus gauge follows eventBonusTime" için halka eklendi, ikon prototipten `#i-spark` (inline SVG, görüntü dosyası değil).
10. **Flaş/jet eski parıltı nabızları korundu** (`ui.css:319-331`): mevcut oyun efekti; "efekt düşürme" kuralı.
11. **HUD `tabindex="-1"` korundu**: oyun sırasında Space/Enter bir HUD düğmesine tıklamasın diye mevcut desen; düğmeler programatik odaklanabilir ve hiç `disabled` olmaz.
12. **`fx.js` nokta ölçeği viewport yüksekliğiyle** (`src/fx.js:1560`): bant varken canvas yüksekliği parçacıkları ~%36 büyütürdü; değişikliğin çağıranı.
13. **Tekrar kimlikleri** `mission.again`, `mission.setAgain`, `flash.again` (`src/ui.js:599-608`): katalogda firstTime olmayan dinamik metinler (koşu 1 kararı 12); set tekrarı da tekrar toast'ını bastırır (`ui-onboarding.js:158`).
14. **Birleşik flaş+jet altyazısı için `also` alanı** (`ui-onboarding.js:140`): koşu 1 kararı 13'te ertelenen birleştirme; iki id'yi hold sonrası işaretler.
15. **Aktif öğenin bağlamı düşerse anında kalkar** (`ui-onboarding.js:193-194`): "never explain an effect as active after it ended"; çıkış animasyonu yok (güvenlik önceliğindeki gibi anında gizleme).
16. **`charge.empty` sekmesi** İLK KEZ! yalnız sayfa başına ilk gösterimde, sonra ŞARJ LAZIM! (`src/ui.js:496-500`): bellekte bayrak; seen'e yazılmaz (firstTime değil).
17. **Ok ikonları kırmızı** (`ui.css:391-393`): sarı kâğıtta sarı ok kaybolur; yardım kartı çiplerindeki yön sınıfları (`r`, `d`) yeniden kullanıldı.
18. **Altyazı/sticker saatleri tek kare en fazla 100 ms** (`src/ui.js:968,1056`), +N döngüsü 50 ms: sekme dönüşünde uzun kare pencereyi yemesin.
19. **`ironman-icon.png` dosyası silinmedi**: yalnız referansı kaldırıldı; dosya silme istenmedi.

## Sonraki kodlayıcının bilmesi gerekenler

- **Bant/viewport sözleşmesi**: `src/hud-layout.js` `bandHeight` ile `ui.css` HUD kırılımları (`ui.css:660-711`) aynı medya mantığını taşır; birini değiştiren ikisini birlikte değiştirmeli. main.js çerçeveyi `runFramed(now)` (ui.js) ile her karede kontrol eder, yalnız değiştiğinde `resize()` çağırır.
- **Görev 9 (karakter kamerası)**: menü/seçim şu an tam kare; `runFramed` false iken `view.y=0`. Kendi viewport'unu kuracaksa `main.js:248-261` render dalını genişletmeli.
- **Görev 12**: `narrator` (`ui.js:469`) ve `on()` adaptör deseni (`ui.js:568-608`) hazır; rowWarn/eventStart/district için aynı `say()` kullanılmalı. Olay başlık şeridi için bantta y100–122 ayrılmış, öğe yok. `#h-event` halkası zaten `eventBonusTime` okur.
- **Görev 10/7 için**: `#h-gift-used` HUD şeridi; karakter sahnesindeki kendi şeridi (`11-2-karakter.html`) görev 10'un işi.
- **QA mock**: `tools/test-ui-hud-qa.mjs` `MockNode.querySelector` artık seçici başına kararlı alt düğüm döndürür (`:35-40`); yeni DOM okuyan test aynı seçiciyi kullanmalı. `narrator` ui.js'ten export edilir (test + konsol).
- **Kuyruk zamanı**: `narrator.update` dt'si ms ve 100 ms ile kırpılı; intro/pause/halted/gizli sayfa saati ilerletmez.

---

# Koşu 1 kaydı (görev 1–3, önceki kodlayıcı; değiştirilmedi)

## Check gate — görev 3 sonrası (koşu 1) bu oturum yeniden koşuldu (hepsi EXIT=0)

| Komut | Son anlamlı satır |
|---|---|
| `node tools/test-skills.mjs` | `OK 1694855 checks` |
| `node tools/test-ui-hud-qa.mjs` | `Total: 3 \| Passed: 3 \| Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `Total Tests Run: 22 / Passed: 22 / Failed: 0 / Success Rate: 100.0%` |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 36)` |

`node --check` dokunulan tüm JS dosyalarında geçti (görev 1: 12 dosya; görev 2: `src/ui-onboarding.js`, `src/ui-onboarding-copy.js`, `tools/test-skills.mjs`; görev 3: `src/ui-onboarding.js`, `src/shop.js`, `tools/test-skills.mjs`).
Not: test-skills.log'da `MaxListenersExceededWarning` (cache-busted shop import'ları her biri bir
gameover listener ekliyor) zararsız test artefaktı; EXIT=0. Kaynak kod değişikliği değil.

---

## Görev 1 — Advertised hero durations are real · DONE

### Dokunulan kaynak dosyalar (implementation, file:line)

- `src/powerups/web.js:21` `getUpgradeBonus` import.
- `src/powerups/web.js:109` `const dur = cfg ? cfg.duration + getUpgradeBonus('heroSpecial') : undefined;` — etkin süre delegasyona taşınıyor.
- `src/powerups/web.js:115,117` raimi: `activate(skin,dur)` + `webCharges = skills.raimi.charges` (raimi kendi charge sayacını yönetir).
- `src/powerups/web.js:123-124` diğer kahramanlar: `if (!activate(skin,dur)) return false; game.state.webCharges--;` — **decrement başarıdan SONRA** (reject'te 0 tüketim). Eski raw-JSON try/parse bloğu kaldırıldı.
- `src/powerups/hero-specials.js:30` `SLINGSHOT_BASE_DURATION` import; `:306` raimi cfg `duration: SLINGSHOT_BASE_DURATION`.
- `src/powerups/hero-specials.js:417` `skills.raimi.activate(dur)`; `:425` `skills.ironman.activate(dur)`; `:432` `skills.panther.activate(dur)`. (kitty/batman zaten dur alıyordu.)
- `src/powerups/hero-specials.js:497-498` raimi ring mirror: `timeRemaining = s.timeRemaining; maxTime = s.maxTime;`; `:500` `if (!s.active) deactivate(false)` — iniş otoritesi koruyor.
- `src/powerups/hero-specials.js:505-506` ironman/panther mirror `timeRemaining`; `:486,491` batman/kitty mirror.
- `src/powerups/hero-specials.js:511-515` hulk/cap/miles inline countdown `Math.max(0, remaining-dt)`, `<=0`'da deactivate.
- `src/powerups/skillIronMan.js:201` `activate(duration)`; `:206` `Number.isFinite(duration)&&duration>0 ? duration : DURATION`; `:208-209` `maxTime=timeRemaining=dur`. (LOCK/SHOOT zamanları sabit.)
- `src/powerups/skillBlackPanther.js:34` `DURATION=5.5`; `:116` `activate(duration)`; `:123` aynı doğrulama; `:125-126` `maxTime=timeRemaining=dur`.
- `src/powerups/skillSpiderman2002.js:36` `export const SLINGSHOT_BASE_DURATION = 2.6;` (ölçülmüş faz toplamı).
- `src/powerups/skillSpiderman2002.js:205-206` `get maxTime(){return base+coastBonus;}` / `get timeRemaining(){return active?Math.max(0,base+coastBonus-elapsed):0;}`.
- `src/powerups/skillSpiderman2002.js:208,222` `activate(total)`: `coastBonus = Number.isFinite(total)&&total>base ? total-base : 0; coastLeft=coastBonus; elapsed=0;`.
- `src/powerups/skillSpiderman2002.js:259` coast hover: `if (coastLeft>0 && p.vy<=0 && !p.grounded){ coastLeft=Math.max(0,coastLeft-dt); p.vy=0; p.gravityScale = coastLeft>0?0:FLIGHT_GRAVITY_SCALE; if(coastLeft>0) return; }` — satın alınan saniye yalnız iniş alçalmasında hover. anticipation (0.30) ve `LAUNCH_VY=20` değişmedi.
- `src/powerups/ironspider.js:33` `getUpgradeBonus` import; `:117` `const dur = I.duration + getUpgradeBonus('ironSpider');` (12+.5×level korunuyor). Eski raw-JSON bloğu kaldırıldı.
- `src/shop.js:97-100` `getUpgradeBonus(key)` doğrulanmış `data.upgrades[key]` okur; `:54-59` `load()` her leveli `Number.isInteger && 0..maxLevel` ile doğrular (sınır doğrulaması, raw JSON'a güven yok).

### Assert kapsamı — her madde DONE(file:line)

Spec görev 1 assert'leri:

- **8 kahraman lv0/1/20 → base / base+.5 / base+10** — DONE `tools/test-hero-specials-qa.mjs:874` (4B.2), `HERO_BASE:820`, `checkHeroDuration:826`. Saf shop matematiği de `tools/test-skills.mjs:2672-2681`.
- **Raimi base = doğrulanmış faz toplamı** — DONE `tools/test-hero-specials-qa.mjs:853` (4B.1, gerçek arc simülasyonu `SLINGSHOT_BASE_DURATION` ölçer).
- **Iron Spider 12 / 12.5 / 22** — DONE `tools/test-hero-specials-qa.mjs:949` (4B.5 runtime); saf matematik `tools/test-skills.mjs:2678-2680,2707-2709`.
- **Orijinal süre ötesi ama uzatılmış son öncesi: active true; yeni son ötesi: false** — DONE `tools/test-hero-specials-qa.mjs:886` (4B.3, lv20); raimi coast varyantı `:908` (4B.4).
- **Parent ring clock == delegated clock (dt içinde)** — DONE `tools/test-hero-specials-qa.mjs:886` (4B.3 mirror) ve `:908` (4B.4 raimi ring mirror).
- **Geçersiz level -1/NaN/1000 doğrulanmış 0..20'yi aşmaz** — DONE `tools/test-skills.mjs:2683-2693` (`[-1,'NaN',1000,21]`→0, bonus 0, süre base).
- **Blocked activation 0 tüketir, başarı tam 1** — DONE `tools/test-hero-specials-qa.mjs:970` (4B.6).
- **Kartuş doğru cap doldurur: kahraman 1 / Raimi 2 / kostüm 3** — DONE `tools/test-hero-specials-qa.mjs:1007` (4B.7).
- **Root decrement reject'ten önceyse başarıdan sonraya taşı (aynı shared path)** — DONE kaynak `src/powerups/web.js:123-124`; test `tools/test-hero-specials-qa.mjs:970` (4B.6).
- **maxLevel 20 cap + satın alma cap'te durur** — DONE `tools/test-skills.mjs:2668-2669,2695-2709`.

Spec görev 1 prose gereksinimleri:

- Iron Spider 12+.5×level korunuyor — DONE `ironspider.js:117` + 4B.5.
- Etkin süre delegasyona geçiyor — DONE `web.js:109` → `hero-specials.js:417,425,432`.
- Tek charge maliyeti korunuyor — DONE `web.js:124` + 4B.6.
- Ring için gerçek remaining/max — DONE `hero-specials.js:497-498,505` + 4B.3/4B.4.
- Raimi ekstra süre yalnız flight/coast — DONE `skillSpiderman2002.js:259` (anticipation/launch sabit) + 4B.4.
- Level max20 clamp, NaN/negative/malformed reddi shop doğrulamasıyla tutarlı — DONE `shop.js:54-59` + test-skills:2683-2693.
- Raw JSON yeni trust boundary değil — DONE `web.js`/`ironspider.js` eski raw-JSON blokları kaldırıldı, `getUpgradeBonus` doğrulanmış veriyi okuyor.
- Raimi sabitleri implementasyon öncesi incelendi — DONE `skillSpiderman2002.js:29-36` (MAX_CHARGES 2, ANTICIPATION_TIME 0.30, LAUNCH_VY 20.0, FLIGHT_GRAVITY_SCALE 0.58, base 2.6).

### Phone (human) — bu koşuda ÇALIŞTIRILMADI (cihaz/tarayıcı yok)

Spec'in telefon maddeleri node'da koşulamaz; insan incelemesi bekliyor:
- Iron Man hold temiz bitiyor; Panther donmuyor; Raimi gerçekten daha uzun coast edip güvenle iniyor.
- lv1 satın al, yalnız label değil gerçek süre değişimini doğrula.
Bu maddeler DONE işaretlenmedi (file:line yok = yapılmadı). Kod tarafı simülasyonla yeşil (4B.3/4B.4/4B.5).

---

## Kendi kararlarım

1. **driveClock fixed-dt** (`tools/test-hero-specials-qa.mjs:845`): adaptive `dt=remaining` yerine gerçek loop gibi sabit `DT=1/60`. Sebep: adaptive dt (0,1e-9] float tozu bırakıyor, kaynağın `timeRemaining<=0` deactivate'i tetiklenmiyor, hulk active kalıyordu (4B.3 fail). Sabit dt son adımda overshoot edip `Math.max(0,…)` ile tam 0'a clamp'liyor. Bu harness doğruluk düzeltmesi, zayıflatma değil — tüm assert'ler değişmedi.
2. **Raimi base = ölçülmüş 2.6 s** (`skillSpiderman2002.js:35-36`), eski label 3.0 değil. Sadık node simülasyonu (156 frame @60fps: anticipation 0.30 + flight vy20/gscale .58 + cushioned landing) ile doğrulandı; sabit export edilip ring'e mirror'landı (4B.1).
3. **Raimi satın alınan saniye = yalnız coast hover** (`skillSpiderman2002.js:222,259`): iniş alçalmasında `gravityScale=0`, bitince `.58`; anticipation/launch force sabit. Owner kararı + spec.
4. **Delegated `activate(dur)` doğrulaması** (`skillIronMan.js:206`, `skillBlackPanther.js:123`): `Number.isFinite(duration)&&duration>0 ? duration : DURATION` — en yakın mevcut kod deseni; dur geçilmezse/geçersizse base'e düşer, eski çağıranlar çalışmaya devam eder.
5. **Parent raimi mirror maxTime'ı da re-sync eder** (`hero-specials.js:497-498`): raimi.maxTime=base+coastBonus ancak activate sonrası bilinir; iniş otoritesi (`deactivate(false)` yalnız `!s.active`, :500). Diğer delegated modlar yalnız remaining mirror'lar (parent maxTime zaten `_start`'ta dur'a eşit).
6. **Batman QA distance→time** (`tools/test-qa-deep-audit.mjs` §1, `tools/test-ui-hud-qa.mjs` ironbar): gerçek shipped Batman time-based (`skillBatman.js:146 maxTime=BATMAN_GLIDE_TIME`, `:288 elapsed+=dt`, `:326-328 remaining/progress`). Eski test `startDistance/maxDistance 800m/distanceRemaining` (kaynakta yok) kullanıyordu; gerçek clock'a (`advanceTo` beforePlayer+update) çevrildi. Eşit güç: train 2.88m/barrier 0.8m clearance, progress 0.5@4s/0.25@6s, expiry@8s, grace>=1.5 korundu.
7. **Panther QA root.visible→active/charge/fade** (`tools/test-qa-deep-audit.mjs` §2): gerçek Panther API `active/charge/fade/timeRemaining` (`skillBlackPanther.js:93-94,134-135,290-291`); `root.visible` otoritesi yok. "charged/live" = `active && charge>0 && fade===1`, deactivation = `!active && timeRemaining===0`. Eşit güç.
8. **Raimi QA lean -0.6→-0.35** (`tools/test-qa-deep-audit.mjs` §3): gerçek kaynak `rotation.x=-0.35` (`skillSpiderman2002.js:225,241,314`). Eski -0.6 assert'i yanlış API'ydı.
9. **Mock player.model.root + gerçek PerspectiveCamera + paylaşımlı canvas mock** (`tools/test-qa-deep-audit.mjs`, `tools/test-ui-hud-qa.mjs`, yeni `tools/mock-canvas.mjs`): gerçek skill `player.model.root` okuyor; cameraRig.camera stub yerine gerçek `THREE.PerspectiveCamera`; iki suite'in kopya canvas mock'u tek `mock-canvas.mjs`'e çıkarıldı. Davranış değişikliği yok, harness'ı gerçek API'ye hizalama.
10. **pill/tab predicate'leri ertelendi** (`src/ui-onboarding.js:14`): görev 2 metni "gift eligibility/pill/tab predicates only where needed by following tasks" diyor. Bu koşuda yalnız görev 3 `giftEligible`'ı tüketiyor; pill (görev 5) ve tab (görev 8) bu koşunun dışında, eklenmedi. En küçük değişim.
11. **"ordinary" 4-cap = priority===3 && firstTime** (`src/ui-onboarding.js:94`): control.*/pickup.*/power.*/mult.first2. gift/availability/special (2), safety (0), refill (1), mission (4), district (5) exempt. Spec "ordinary controls 3" + "safety/refill exempt" çerçevesi; test grup 15 gift/safety/refill'in cap dışı olduğunu assert ediyor.
12. **Dinamik repeat copy katalogda değil** (`src/ui-onboarding-copy.js:8`): narration tablosunun 49 first-time/repeat ID'si katalogda. `GÖREV TAMAM!` (tekrar missionDone), `KUSURSUZ!/ATLATTIN!` reward, `ÇEK BAKALIM!` flash repeat, `KOŞU BAŞI FIRSATI!` combined stock — narration "no first-time ID"/adapter-driven diyor; görev 6/12'de `enqueue({id,text,…})` açık text ile gelir. Listelenmeyen ID uydurulmadı.
13. **Combined flash+jet stock coalescing ertelendi** (`src/ui-onboarding.js:99`): görev 2 assert listesi yalnız `mult.first2` coalescing istiyor (implement edildi). İki availability ID'sini tek caption'da birleştirme görev 6/12 availability adapter'ının işi; şimdi listelenmeyen coalescing kurulmadı.
14. **Tab label'ları shell'e ait** (`src/ui-onboarding.js`): `İLK KEZ!/ANLATICI/YENİ BÖLGE!/ŞARJ LAZIM!` render kararı (görev 6); pure modül yalnız priority/firstTime/state açığa çıkarır, DOM/label üretmez. Spec "No DOM" gereği.
15. **`applyStartGrants` export edildi** (`src/shop.js:220`): start-listener gövdesi saf bir fonksiyona çıkarılıp export edildi ki her assert TEK kontrollü `?t3=N` shop instance'ında koşsun. Sebep: paylaşımlı bus'ta görev 1'in cache-busted shop import'larından gelen çok sayıda 'start' listener'ı var; testte 'start' emit etmek çoklu grant verirdi (Raimi cap2 birden fazla hediye alırdı). Listener (`:242-247`) hâlâ gerçek bus'ta; test gövdeyi doğrudan çağırır, 'start' emit ETMEZ. Test zayıflatma değil, izolasyon.
16. **Gift sonucu `game.state.heroGift`** (`src/shop.js:221,227`): her start'ta `null`'lanır, grant'te skin'e eşitlenir. `game.js`/`web.js` DEĞİŞMEDİ — Raimi charge'ı `tryActivate`'te lazy sync ediyor (`web.js:111-119`), yani start'ta `webCharges` set etmek yeterli. Spec "grant result/API if needed" → mevcut state alanı yeterli, yeni API gerekmedi.
17. **Cap literal `3` kostüm için** (`src/shop.js:222`): `skin==='raimi'?2:(GIFT_SKINS.includes(skin)?1:3)`. `3` = `CONFIG.web.maxCharges` (`config.js:219`); en yakın mevcut kod deseni (eski start listener ve `buyHeroCharge` aynı literal'i kullanıyor). `GIFT_SKINS` ui-onboarding'den reuse edildi (ayrı liste uydurulmadı).
18. **`readGifts` `readSeen`'i mirror'lar** (`src/ui-onboarding.js:31-41`): aynı guarded shape (getItem/JSON.parse try; null/array/primitive/invalid⇒`{}`; tüm own key'ler korunur) + null-storage toleransı (`storage && storage.getItem`, node'da localStorage yok). `spidey.gifts` `spidey.seen`'den AYRI key; sound/mission/name key'lerine dokunulmadı.
19. **`claimGift` try/catch** (`src/shop.js:214-217`): `giftClaims[skin]=1` önce in-memory, sonra `setItem` try/catch. Blocked write'ta in-page dedup yaşar (spec "in-page repeat doesn't duplicate"); corrupt/blocked read `readGifts`'te boş döner, crash yok.
20. **`buyHeroCharge` DOKUNULMADI** (`src/shop.js:147-166`): kendi ayrı HERO_SKINS listesi ve cap'li bank biriktirmesi var; görev 3 yalnız start-transfer'i değiştiriyor. Satın-alma QA'sı (test-ui-hud-qa "1 charge heroes / 2 Raimi / 3 Classic") hâlâ PASS — bırakmak güvenli.
21. **Test (11) gerçek pause/resume/menu emit eder** (`tools/test-skills.mjs:3057-3078`): gift'in yalnız start'ta clear olduğunu kanıtlamak için geçici `window`/`document` stub'ı altında gerçek bus emit'leri (`emit('pause');emit('resume');emit('menu')`). Sebep: test-audio finally'de `document`'i siliyor, `audio.resumeContext()` `document.hidden` okuyor (`audio.js:114-116`); stub olmadan 'menu'/'resume' throw ederdi. Stub finally'de geri alınır; 'start' EMIT EDİLMEZ (karar 15).

---

## Sonraki kodlayıcının bilmesi gerekenler

- **shop.js ESM singleton**: ilk transitive import'ta (web.js üzerinden) bir kez yüklenir, `data=load()` import anında bir kez okunur (`shop.js:65`). `tryActivate`'in yükseltilmiş bonusu görmesi için coin'leri import'TAN ÖNCE seed et, ORİJİNAL singleton'da satın al. `await import('../src/shop.js')` web.js'in bağlandığı AYNI instance'ı döner. Cache-busted `?t1=tag`/`?t3=N` import'ları YENİ instance yaratır (test-skills'te kontrollü load()/giftClaims doğrulaması için; her biri gameover listener ekler → zararsız uyarı).
- **Loop sırası**: world.update → her system.beforePlayer(dt) → player.update(dt) [gravity] → her system.update(dt). Mock player'ın update()'i YOK; fizik simülasyonunda gravity beforePlayer ile update arasına elle enjekte edilmeli. driveClock bu sırayı kullanır.
- **Görev 3 DONE**: start listener artık `applyStartGrants`'i çağırıyor (`src/shop.js:242-247`); gift transfer'den önce, bank-preserving transfer (`take=min(max-cur,bank)`, yalnız `take` çıkar, `:231-239`). Gameover listener `:249-252`. Gift sonucu `state.heroGift` (görev 5/6 render edecek, sticker 4000ms — görev 6). `spidey.gifts` claim'leri `spidey.seen`'den ayrı; ikisi de unknown key'leri korur.
- **HARITA.md güncellendi**: görev 1 olgusal satırları (Raimi süre 431 + not 435; bulgular 662-663; kapanış notu 671; envanter 60-61; Raimi anchor 64) görev 1'de; görev 3'te save-reader satırı 561 (start transfer 237 / gameover 251, load 43, getUpgradeBonus 99) ve bulgu satırı 664 (artık bank-preserving transfer + per-hero first-run gift, `shop.js:66,214-247; ui-onboarding.js:8,15-17,31-41`) güncellendi.
- **Floating-point**: base 2.6/2.2/5.5 tam binary değil; süre eşitliği assert'leri `assertClose` (epsilon) kullanır, strict `===` değil.

---

## Görev 2 — Pure onboarding state and copy · DONE

### Dokunulan kaynak dosyalar (implementation, file:line)

- **YENİ `src/ui-onboarding.js`** (161 satır) — pure scheduler, DOM/bus/game import yok.
  - `:5` yalnız `CATALOGUE` import; `:7` `SEEN_KEY='spidey.seen'`; `:8` `GIFT_SKINS` (8 kahraman).
  - `:10-11` sabit kurallar: ENTRY220/HOLD2500/EXIT160/GAP120; SEEN_MS1000/ROW_MS2400/REFILL_MS6000/MAX_PENDING8/MAX_ORDINARY4. Configurable priority system YOK.
  - `:14-16` `giftEligible(skin,claimed)` — görev 3 tüketir; yalnız 8 kahraman, `claimed[skin]===1` değilse.
  - `:18-28` `readSeen` guarded: getItem/JSON.parse try; null/array/primitive/invalid⇒`{}`; tüm own key'ler korunur (unknown 11.3/11.5 yazımda yaşar).
  - `:42` `eligible` = visible&&running&&!intro&&!halted; `:43` `isSeen` whitelist (`CATALOGUE[id]` && `seen[id]===1`).
  - `:45-52` `writeSeen` guarded (setItem throw⇒in-memory korunur), `markSeen` seenIds'yi 1 yapar.
  - `:53-57` `valid` (expires+context); `:58-65` `selectNext` FIFO (priority sonra seq); `:66-70` `requeueActive` (safety olmayan, context tutan aktif geri kuyruğa).
  - `:72-132` `enqueue`: seen/active/pending dedup, quiet/specialActive control reddi, rowWarn passed reddi, refill 6000ms throttle, ordinary 4-cap, mult.first2 coalesce, mission.set supersede, safety preempt, cap8 worst/newest drop.
  - `:134-151` `update(dt,state)`: freeze'da clock/elapsed +0 ve seenHold reset; hold-window overlap ile seen eşiği (entry hariç); slot sonu (entry+HOLD+EXIT+GAP) selectNext.
  - `:153-159` `reset` pending/active/clock/ordinary/lastRefill sıfırlar (seen korunur).
- **YENİ `src/ui-onboarding-copy.js`** (52 satır) — `:8-52` `CATALOGUE` 49 ID, narration tablosunun exact Türkçe copy'si (harfi harfine doğrulandı). priority: safety0/refill1/gift+availability+special2/power+control3/mission4/district5. gap/gate/girder `rowWarn:true`. charge.empty `firstTime:false`.
- `tools/test-skills.mjs:2712-2911` — görev 2 assert bloğu (17 grup + gift eligibility). Modül yalnız burada import ediliyor; game kodu değişmedi.

### Assert kapsamı — her madde DONE(file:line)

Spec görev 2 assert'leri (hepsi `tools/test-skills.mjs`):

1. **invalid JSON/array/null/string⇒empty seen** — DONE `:2721-2727` (`'{bad json'`,`'[1,2]'`,`'null'`,`'"str"'`,`'123'`,`''`,absent).
2. **{gap:1,otherStage:1} unknown key yazımda korunur, yalnız whitelist qualify** — DONE `:2729-2739`.
3. **gap:0/'1' not seen** — DONE `:2741-2744` (0,'1',2,null,false).
4. **setItem throws⇒no throw + in-memory dedup** — DONE `:2746-2751`.
5. **duplicate active/pending ID gives one** — DONE `:2753-2760`.
6. **A/B same priority FIFO** — DONE `:2762-2768`.
7. **9th pending cap8, worst/newest drop; safety never lost** — DONE `:2770-2781`.
8. **safety preempts flavour; stale/passed/expired row never replays** — DONE `:2783-2801`.
9. **non-visible/paused/intro/halted dt adds0 (+seenHold reset)** — DONE `:2803-2818`.
10. **hold999ms not seen/1000ms seen (after220ms entry); interrupted eligible** — DONE `:2820-2832`.
11. **one active only** — DONE `:2834-2840`.
12. **Bugle first2 coalesces, marks both IDs only after hold** — DONE `:2842-2854`.
13. **MissionSet same frame wins over missionDone; no lost first-mission ID** — DONE `:2856-2868`.
14. **quiet launch produces no control lesson** — DONE `:2870-2874`.
15. **max4 ordinary/run; safety/refill/gift exempt; budget resets per run** — DONE `:2876-2885`.
16. **refill6000ms throttle** — DONE `:2887-2894`.
17. **gift/availability/special priority2; ordinary controls3** — DONE `:2896-2903` (+catalogue 49 count).
- **gift eligibility predicate (görev 3)** — DONE `:2905-2910` (8 skin, unclaimed true/claimed false, costume false, per-skin independent).

Spec görev 2 prose gereksinimleri:

- guarded seen storage + small queue — DONE `ui-onboarding.js:18-28,45-52,72-132`.
- gift eligibility predicate (following tasks) — DONE `ui-onboarding.js:14-16`; pill/tab ertelendi (karar 10).
- catalogue ayrı dosya — DONE `ui-onboarding-copy.js:8-52`.
- No DOM / no new generic event bus — DONE `ui-onboarding.js` yalnız CATALOGUE import, DOM/bus yok.
- No framework / configurable priority system; fixed rules — DONE sabitler `:10-11`, priority katalogda.
- Module imported only by tests; game unchanged — DONE tek import `test-skills.mjs:2715-2716`; `git status` game src'de görev 2 değişikliği yok.

### Phone (human) — bu koşuda ÇALIŞTIRILMADI (görev 2 pure logic, DOM yok)

Görev 2'nin telefon maddesi yok (shell görev 6). Pure scheduler node'da yeşil; caption render/telefon görev 6'da.

---

## Görev 3 — First-run gifts without losing paid stock · DONE

### Dokunulan kaynak dosyalar (implementation, file:line)

- `src/ui-onboarding.js:8` `export const GIFT_KEY = 'spidey.gifts';` (seen'den ayrı key).
- `src/ui-onboarding.js:9` `GIFT_SKINS` (8 kahraman: hulk/cap/miles/kitty/batman/raimi/ironman/panther) — görev 2'den reuse.
- `src/ui-onboarding.js:15-17` `giftEligible(skin,claimed)` — yalnız 8 kahraman, `claimed[skin]===1` değilse (görev 2'den reuse, değişmedi).
- `src/ui-onboarding.js:31-41` **YENİ** `readGifts(storage)` — `readSeen` guarded shape + null-storage toleransı; invalid/null/array/primitive⇒`{}`, tüm own key'ler korunur.
- `src/shop.js:6` `import { giftEligible, readGifts, GIFT_KEY, GIFT_SKINS } from './ui-onboarding.js';`
- `src/shop.js:66` `const giftClaims = readGifts(typeof localStorage !== 'undefined' ? localStorage : null);` (import anında bir kez).
- `src/shop.js:214-217` **YENİ** `claimGift(skin)` — in-memory `giftClaims[skin]=1`, sonra `setItem` try/catch (blocked write'ta in-page dedup yaşar).
- `src/shop.js:219-240` **YENİ** `export function applyStartGrants(state, skin)` — `state.heroGift=null` (:221); cap `raimi?2:hero?1:3` (:222); gift eligible&&cur<max ise +1 + heroGift=skin + claim (:223-230); SONRA bank transfer `take=min(max-cur,bank)`, yalnız take'i çıkar + save (:231-239).
- `src/shop.js:242-247` start listener artık `applyStartGrants(window.game.state, window.game.skin||'spider')` + `ironCount` çağırıyor (eski tüm-bank-silen listener değiştirildi).
- `src/shop.js:249-252` gameover listener (değişmedi, satır kaydı).
- `tools/test-skills.mjs:2913-3079` — görev 3 assert bloğu (readGifts + 11 numaralı grup). `applyStartGrants` TEK kontrollü `?t3=N` instance'ında koşar; 'start' emit edilmez (karar 15).
- **`src/powerups/web.js` DEĞİŞMEDİ** — Raimi charge'ı `tryActivate`'te lazy sync (`web.js:111-119`); start'ta `webCharges` set etmek yeterli, yeni grant API gerekmedi (karar 16).
- **`src/ui.js` / `game.js` DEĞİŞMEDİ** — grant yalnız shop'ta, UI'da yok; `state.heroGift` her start'ta set/clear.

### Assert kapsamı — her madde DONE(file:line)

Spec görev 3 prose gereksinimleri (`11-2-gorevler.md:23`):

- **src/shop.js start listener** — DONE `shop.js:242-247`.
- **web.js grant result/API if needed** — DONE (gerekmedi): `state.heroGift` (`shop.js:221,227`) + Raimi lazy sync `web.js:111-119`; karar 16.
- **pure module** — DONE `ui-onboarding.js:8,15-17,31-41`.
- **tests** — DONE `test-skills.mjs:2913-3079`.
- **No grant in UI** — DONE grant yalnız `shop.js:220-240`; `ui.js` değişmedi.
- **Key `spidey.gifts`** — DONE `ui-onboarding.js:8`.
- **eight whitelisted heroes** — DONE `ui-onboarding.js:9,15-17`.
- **one per first start after reset** — DONE `shop.js:223-229` + `claimGift:214-217`; test (1) `:2932-2948`.
- **gift before bank transfer** — DONE `shop.js:223-230` (gift) → `:231-239` (bank); test (3) `:2963-2970`.
- **bank decrement by amount actually transferred** — DONE `shop.js:233,236` (`take=min`, `bank-=take`); test (3)/(4) `:2969,2982`.
- **Keep old saves and sound/mission/name keys** — DONE `readGifts` unknown key korur `ui-onboarding.js:38-40`; ayrı key `spidey.gifts`; save shape değişmedi; test `:2929`.
- **Gift result cleared every start** — DONE `shop.js:221`; test (1) `:2946`, (11) `:3076`.
- **announcement registered now, render task6** — DONE sonuç `state.heroGift` `shop.js:227` (task6 okuyacak); render bu koşuda yok (karar 16).

Spec görev 3 assert'leri (`11-2-gorevler.md:25`, hepsi `tools/test-skills.mjs`):

- **all8 heroes first start +1 / next 0** — DONE (1) `:2936-2947`.
- **start→restart 0** — DONE (1) ikinci loop `:2942-2947` (restart=claimed).
- **pause/resume 0** — DONE (11) `:3067-3068`.
- **menu selection 0** — DONE (11) `:3067-3068` (`emit('menu')`).
- **per-skin independent** — DONE (1) `:2936-2941` (aynı save'te her skin gift) + (9) `:3030-3041`.
- **costumes 0 and don't get claimed** — DONE (2) `:2950-2961` (`store.get(GIFT_KEY)===undefined`).
- **Raimi first bank2 ⇒ charges2 / bank1** — DONE (3) `:2963-2970`.
- **Hulk first bank1 ⇒ charges1 / bank1** — DONE (4) `:2974-2978`.
- **next Hulk bank1 ⇒ charges1 / bank0** — DONE (4) `:2979-2983`.
- **Corrupt/blocked gift storage doesn't crash** — DONE (7) corrupt `:3005-3011` + (8) blocked `:3013-3028` + readGifts invalid `:2928`.
- **in-page repeat doesn't duplicate** — DONE (8) `:3022-3024`.
- **Reload saved claims grants 0** — DONE (9) `:3030-3037`.
- **Intro skip/abandon does not refund** — DONE (10) `:3043-3055`.
- **Paid stock preserved for existing saves above current hero cap** — DONE (5) `:2986-2993` (costume save bank3 → hulk cap1, bank3 korunur).

### Phone (human) — bu koşuda ÇALIŞTIRILMADI (cihaz/tarayıcı yok)

Spec'in telefon maddeleri node'da koşulamaz; insan incelemesi bekliyor (DONE işaretlenmedi, file:line yok):
- Fresh Miles hazır, sonraki run boş — mantık test (1)/(9)'da yeşil; gerçek cihaz bekliyor.
- Kitty'ye geçince kendi gift'i — mantık test (1) per-skin independent'ta yeşil; cihaz bekliyor.
- İlk run'dan önce satın alma banked purchase'ı korur — mantık test (5)'te yeşil; cihaz bekliyor.
- Resume'da duplicate sticker yok — charge/result dedup test (11)'de yeşil; **sticker render görev 6** (bu koşuda implement edilmedi).

## Kontrol düzeltmeleri 2026-11-14

- **BLOCKER** — `src/missions.js:121`: kayıtlı üç farklı/bilinen görev kendi hedefleriyle doğrulanır; açık set yeni karıştırmadan bağımsız korunur, mevcut sayısal doğrulamalar sürer. `tools/test-skills.mjs:3783`: ff62388 seti (`decoy 1/1 done`, `sense 3/4`, `swing 1/2`) yükleme → pause ile persist → reload boyunca aynen korunur; bozuk/tekrarlı kimlik, hedef ve ilerleme reddi de assert edilir.
- **MAJOR** — `src/ui-onboarding.js:126`: boş kuyruk erken döner, dolu kuyruk yerinde sıkıştırılır; sıralama ve güvenlik predicate'leri yeniden kullanılır (`:16`, `:218`). `tools/test-skills.mjs:3264` kuyruk kimliğini; `:3770` tükenmiş rehberde 600 frame boyunca aynı diziyi, sıfır `filter` çağrısını ve boş aktif durumu doğrular.
- **MINOR** — `src/ui-onboarding-copy.js:13`: çift dokunma metni önce hazır kahraman gücünü, aksi halde çekirdekle zırhı anlatır. `tools/test-skills.mjs:3177` ikisini ve önceliği assert eder. Eylem yönlendirmesi değişmedi.

Yedi kontrol kapısı ve dokunulan dört JS dosyasında `node --check` geçti; skills sonucu `OK 1696554 checks`. Mevcut assert silinmedi/zayıflatılmadı. Skills harness'ının mevcut `MaxListenersExceededWarning` uyarısı sürüyor. Canlı tarayıcı/telefon ölçümü yapılmadı; HUD ve rehberin save başına bir kez gösterilme davranışı değişmedi.
