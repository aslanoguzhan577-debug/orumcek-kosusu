# 11.4 · Bir koşu daha

Tarih: 15 Kasım 2026; **yön revizyonu R1–R10 16 Kasım 2026, belgenin sonundaki R bölümü bağlayıcıdır.** Bu belge gelecek uygulamanın sözleşmesidir; oyun kodu değiştirilmedi. Ayrıntılı kapak reçetesi [kapaklar](11-4-kapaklar.md), uygulama sırası [görevler](11-4-gorevler.md), karar kaydı [ilerleme](ilerleme-11-4-tasarim.md).

Her koşu bir çizgi roman sayısı. Yenilgi cezalandıran karanlık menü yerine komik bir son kare, görünen kazanımlar ve erişilebilir tek büyük yeniden başlama düğmesiyle biter. Koşu içi üst HUD, mevcut 11.2 anlatı/rehber davranışı ve kamera viewport'u değişmez. Karakter kilidi, yükseltme kaybı, ücretli tekrar, çevrimiçi sıralama yok.

## Okunan kod ve kapsam

Kaynak: YOL-HARITASI §3.5/§4, HARITA; `game.js`, `chaser.js`, `obstacles.js`, `road-events.js`, `patterns.js`, `curve.js`, `ui.js`, `shop.js`, `missions.js`, `city-logic.js`, `daycycle.js`, `city.js`, `city-dragon.js`, `city-chinatown.js`, `config.js`, `models/venom.js`, `powerups/web.js` ve özel yetenek olayları. Onaylı 11.2 HTML/CSS/JS ve görev/anlatı belgeleri biçim referansıdır. HARITA'daki eski Goblin kapısı notu güncel `RoadEvents.start` ile uyuşmuyor: mevcut kaynak iki türü kabul ediyor. Uygulayıcı canlı kaynağı esas alır.

Gelecekte erişilecek yerler: ölüm üreticileri ve absorb kancaları; game/Chaser kamera sahibi; main tek render döngüsü; ui oyun sonu, menü, market dönüş yolu, paylaşım; shop tek cüzdan yazıcısı; missions set değişimi; şehir gerçek görünürlük; seed/curve/event üreticileri; eski kayıt okuyucuları; mevcut yedi kontrol ve DOM/Three mock'ları. Bu tur bunlara yazmaz. Veri riski: aynı koşuyu iki kez ödemek, çok anahtarlı ödül işleminde altını kaybetmek, eski skorları top-5 keserken silmek. Aşağıdaki idempotent günlük ve arşiv bunları engeller.

## A · Son kareler ve Venom yutması

### Gerçek nedenler: teşhis, isim, öncelik

Üretimde tüm ölüm yolları Chaser'a bağlanıyor. `obstacles._hit('front', o)` → absorb olmazsa `crash` → `onCrash(hit)`; Chaser bu kancayı parametresiz `catchPlayer()` ile değiştiriyor. İkinci affedilmeyen yan sendeleme de `onStumble()` → `catchPlayer()`. `eventHit(x)` bir `type:'event'` yan vuruştur; Venom hamlesi ve Cin bombası buradan geçer. Chaser `caught` beklemesinin sonunda `game.gameOver()` çağırır. Obstacles'ın Chaser'sız varsayılan kancası ikinci gerçek gameOver çağırıcısıdır. Kodda ayrı zaman aşımı, can bitişi, serbest çatıdan düşme ölümü yok; çatıdan yere inmek ölmez. Ray yarığı `part.pit` ön çarpışmasıdır, uçuruma düşen bağımsız fizik sistemi değildir.

Ölüm sebebi yalnızca **absorbe edilmeyen ve yakalamayı gerçekten başlatan** vuruşta mühürlenir. Sonradan yaklaşıp yutan Venom tren sebebini değiştirmez. `onCrash(hit)` ve `onSideStumble(hit)` argümanını koru; eventHit'e `source:'venom'|'goblin'` ekle. `catchPlayer(cause)` önce yakalama tekrarını reddeder, sonra neden/poz/mesafe/skoru mühürler. Dış/debug parametresiz çağrı `unknown`. Zırh, özel güç, kukla ve `spare` öncelikleri aynen kalır. İkinci sıradan yan vuruş, hangi engel olursa olsun `venom`; ön çarpışma ise aşağıdaki eşleme. Etkin bir olay sırasında alakasız tren çarpmasına `bomb` denmez.

| cause | Kaynak ve kesin eşleme | Son kare sözcüğü | Anlatı: sırayla 3 varyant |
|---|---|---|---|
| train | Ön vuruş `o.type==='train'` | TAK! | TRENİN ACİLESİ VARMIŞ. / BİLETİ AYAKTA KESTİK. / BU SEFER RAY KAZANDI. |
| wagon | Ön vuruş `wagons`, rampa önü dahil | TAK! | VAGONDA YER KALMAMIŞ. / ÇATI GÜZELDİ, ÖNÜ DEĞİL. / YÜK BİRAZ AĞIR GELDİ. |
| car | Ön vuruş `car`, kaput/kabin/bagaj ön yüzleri | KORNA! | TAKSİYE BİRAZ YAKIN BİNDİK. / TRAFİKTE KAHRAMAN ÖNCELİĞİ YOK. / KAPUTTA YER AYIRTMIŞIZ. |
| barrier | Ön vuruş `low` | PAT! | BARİYER DE SPOR YAPIYORMUŞ. / AYAKLAR BİR SAYFA GERİDE. / BİR ZIPLAYIŞ EKSİK KALDI. |
| overhead | Ön vuruş `high` | TOK! | TABELAYLA TANIŞTIK. / BOYUMUZ FAZLA GELDİ. / EĞİLMEK DE BİR SÜPER GÜÇ. |
| gap | Ön vuruş `gap`, pit | HOP? | RAYLAR TATİLE ÇIKMIŞ. / BURADA BİR ZEMİN VARDI. / AŞAĞISI SONRAKİ SAYFA. |
| gate | Ön vuruş `gate` | DİNG! | KAPIYI BİRAZ ERKEN ÇALDIK. / SİNYAL: BİR DAHA DENE. / KAPI KAPANDI, SAYI BİTTİ. |
| girder | Ön vuruş `girder` | DONK! | KİRİŞİN ŞAKASI AĞIRMIŞ. / VİNÇ YOL HAKKI İSTEDİ. / ŞERİDİ BİR GEÇ KALDIRDIK. |
| venom | Affedilmeyen ikinci normal yan vuruş | GULP! | VENOM BU SEFER AÇ DEĞİLDİ. / ATIŞTIRMALIK: BİR KAHRAMAN. / MENÜDE YİNE BİZ VARIZ. |
| venomEvent | Yakalamayı başlatan eventHit source venom | ŞLAP! | DOKUNAÇLAR İMZA İSTEDİ. / VENOM HAMLESİNİ YAZDI. / SİYAH MÜREKKEP FAZLA KAÇTI. |
| bomb | Yakalamayı başlatan eventHit source goblin | POF! | CİN ŞAKAYI PATLATTI. / YEŞİL CİN, KÖTÜ ZAMANLAMA. / BALKABAĞI FAZLA PİŞTİ. |
| unknown | Başka tip veya parametresiz dış çağrı | PAT! | BU KARE BİRAZ KARIŞTI. / DEVAMI ÖBÜR SAYIDA. / KAHRAMAN BİR NEFES ALDI. |

Kaynak `getShape`/PatternGenerator'da gerçek katı tipler low/high/car/wagons/train/gap/gate/girder; rampa ayrı tip değil wagons.ramp flag'idir. Böylece 8 engel + normal catch + 2 event catch + unknown =12 neden. Tanınmayan her şey unknown, hata yok. Varyant `finishedRunsBefore % 3`, oyun RNG'sini tüketmez. Bu metin yalnız oyun sonu panelindedir, koşu içi anlatı kutusuna eklenmez.

### Tek bitiş saati

T=0, catchPlayer'ın ilk kabul anıdır; eski yaklaşma + lunge + afterCaught + UI 750 ms bekleme zinciri **yerine** 1500 ms toplam kapanış gelir. Chaser yaklaşması bu sürenin içindedir. `halt`, input kilidi ve player caught override aynı anda uygulanır; normal collision/power ilerlemesi durur. İlk mevcut döngünün sonunda son skor formülü hesaplanır; bu mühürlenmiş sonuç bir daha değişmez. Menüye doğrudan kaçış da bu sonucu bir kere finalize eder. Yeni güç tüketimi yok. T=0'da yalnız kapanış başlar, `gameover` 1500'de veya geçişte **bir** kere. Kapanışın görüntülenmesi kalıcı kazancın koşulu değildir: finalize verisini T=0 sonrası ilk kare sonunda mevcut tek yazıcılara idempotent runId ile teslim et; görsel bittiğinde gameover dinleyicileri aynı runId'yi yeniden ödemez. mission son ilerlemesi son skorla aynı karede ölçülür. Tek commit sonucu run-closed kaydında kalır; reload bekleyen sunumu atlar, kazanımları uzlaştırır.

`pointerup` veya Enter/Space yalnız T>=250 ms olduğunda geçer; T<250 ms dokunuşu yok sayılır, kuyruğa alınmaz. Kapanışı başlatan parmak bırakışı geçiş sayılmaz: T=0'dan sonra başlayan yeni pointerdown şartı. Geçiş görünür sahne/çene/yazı/yıldızı 80 ms linear siyah opacity geçişi altında kapatır, sonra son sayfayı açar; aynı pointer/click yeniden başlatmaya akmaz. Pause, visibilitychange(hidden) ve pagehide, 250 ms kilidinden bağımsız, sonucu bir kere finalize edip doğrudan son sayfaya geçirir; gizliyken animasyon/timer bırakmaz. Menü/restart kaynakları root transform, görünürlük, FOV, dolly/shot, pooled geometriyi temizler. Tek main loop; ikinci rAF yok.

### Venom: beş beat, 1500 ms, tüm 11 kahraman için

Bu bölüm önceki koza storyboard'unun yerine geçer. **venom ve venomEvent aynı beş beat'i oynatır**; olay için ayrı ŞLAP kapanışı yoktur. ŞLAP yalnız son sayfa anlatısıdır. Başka ölümde çene, goo, GULP ve #20 sayacı çalışmaz.

#### Trigger ve yarış sırası — kaynak satırları

| Gerçek giriş | Mevcut zincir (15.11.2026 kaynak anı) | 11.4 kararı |
|---|---|---|
| Chaser ikinci normal yan sendeleme | `src/obstacles.js:494` absorb → `:499` stumble → `:500` onSideStumble → `src/chaser.js:57` onStumble → `:151` spare → `:153` absorbCatch → `:157` catchPlayer | İlk hit yalnız near; affedilmeyen ikinci hit cause=venom, B1–B5. near süresinin bitmesi catch değildir (`src/chaser.js:256`). |
| Venom event ikinci affedilmeyen hit | `src/road-events.js:155` eventHit → `src/obstacles.js:307`/`:309` side hit → yukarıdaki aynı zincir | eventHit'e source=venom taşınır, cause=venomEvent, aynı B1–B5; ilk hit/absorb/spare yutma başlatmaz. |
| Cin event ikinci hit | `src/road-events.js:228` eventHit → aynı side zincir | source=goblin → bomb; Venom sonradan yetişse de GULP yok. |
| Ön engel çarpışması | `src/obstacles.js:504` absorb → `:506` onCrash → `src/chaser.js:58` catchPlayer | Engelin train/wagon/car/barrier/overhead/gap/gate/girder sebebini koru, GULP yok. |
| Catch'in eski bitişi | `src/chaser.js:172` catchPlayer → `:275` caught → `:282` gameOver | Yeni closer tek sahibi; eski lunge/afterCaught gecikmesi ve caught sesi ikinci kez çalışmaz. Doğrudan nedenli Venom catch bu girişten aynı B1–B5'e gider. |
| Chaser'sız fallback / dış çağrı | `src/obstacles.js:154`/`:157` gameOver; `src/game.js:144` tek sonlandırıcı | Hit varsa engel nedeni, parametresiz çağrı unknown. Kaynak taramasında bunlar dışındaki gameOver/catchPlayer çağrısı yok. unknown asla yutma değildir. |

Sıra mevcut absorb önceliğini korur: front `src/main.js:104`, side `:110`, catch `:116`; aktif special önce, yoksa armor (side'da mevcut armor catch aşamasındadır). Armor `_absorb` `src/powerups/ironspider.js:166`, süre bitişi `:127`/`:129`, model değişimi `:157`; special süre bitişi `src/powerups/hero-specials.js:511`/`:513`, deactivate `:885`. Aynı frame'de süre collision'dan önce bittiyse normal modelle gerçek ölüm; collision absorb önce kabul edildiyse **0 closer**, sonra timer bitse de ölüm üretilmez. Freeze kabul edildikten sonra specialOff/ironOff kamera veya modeli değiştiremez: T0 görünen root pozu/ölçeği yakalanır; kapanış kendi görsel pozu üzerinde yürür, gameplay special/armor cleanup'i görüntü kopyalandıktan sonra bir kere sessizce yapılır. Sona eren Hulk scale tween'i dahil normal update kapanış rig'ini yazamaz (`hero-specials.js:469` ve `:473` halted öncesi çalışıyor; yalnız game.halt yeterli değildir). Yeni koşuda normal reset stok/kalıcı hakları korur. Asserts: expiry-before-hit / hit-before-expiry × special/armor; absorb0, death1; pending Off owner=close iken kamera/root değişimi0.

#### B1–B5 kesin saat

T gerçek geçen ms; fizik/ödül/input T0'da kilitlenir. B1 timeScale yalnız donmuş snapshot üzerinde kalan koşu pozu/çevre görsel hızıdır; collision veya skor yeniden ilerlemez. `smooth(t)=t²(3−2t)`, t her alt aralıkta clamp[0,1].

| Beat | Başlangıç–bitiş ms | Görsel / parça / kesin değer | Easing |
|---|---|---|---|
| B1 run freeze | 0–180 | timeScale 1→0 **0–120 ms linear**. Venom T0 pozundan hero arkasına gap0.25 m'ye lunge, root pitch0→−18°. Kamera C0'dan C1'e hareket etmeye başlar; goo/wrap henüz yok. | lunge/kamera smooth |
| B2 erime | 180–400 | Venom scaleY1→.14, XZ1→1.35; 16 halka vertex'inde x/z normaline `.035W*sin(6θ+T*.025)` wobble, 400'de model gizlenir. Basık sculpted sphere goo radius **.25W→1.10W**; kalınlık .08H. Gövde #14141b; gloss **#ffffff**, rim **#c4d0ff**, ink #050509. | scale/radius smooth; wobble sinüs |
| B3 sarılma/çırpınma (+R2 balon, R3 canlı koza) | 400–780 | **6** dokunaç i×60°; q∈[0,1], θ=iπ/3+3πq (1.5 tur), r=(.55−.10q)W, y=floor+.02H+.70Hq. 400–620 büyüme ayak→göğüs; tüp taban/uç yarıçapı .10W/.035W. 620–780 koza .72H→H+.30 m tamamlar; 760'da kahramanı gizle. Kollar yerel omuz z açısı ±25° sinüs, **3 sarsılma ×60 ms**, 580–640/640–700/700–760; dış root yaw±6°, x±.035W. Başlangıç pozu 780'de geri kaydedilmiş değere döner. | wrap smooth; shake sin(2πt/60), faz başı/sonu0 |
| B4 dev çene (+R4 sırıtış/yalama/kısılma) | 780–1200 | **2** üst/alt çene; **24** üçgen prizma diş (12+12), krem #f4f4f6, taban .035 ekran genişliği, boy .10 ekran yüksekliği; 2 diş eti #b8283c. İç ağız #5c0a16→#1d0207; dil **#c83b68**, tek sivri/kavisli şerit, alt çeneden ekran ortasına .22 ekran yüksekliği uzar, 1080'de geri çekilir. **4** saliva ribbon #c4d0ff alpha .65, x=.20/.40/.60/.80 ekran, uzunluk .08→.55 ekran yüksekliği, en3→1 px; 1120'de kopmadan solar. **2 beyaz göz** #f4f4f6, her biri 6 vertex'li eğik badem, x=.16/.61,y=.08,w=.23,h=.12; iç köşe aşağı35°. Çeneler .65→.10 NDC açıklığa 780–1080, sonra0'a 1080–1200. Kamera ağzın içine ilerler, çene near önünde kalır; vignette iris yarıçapı .75→0 ekran diyagonali 1080–1200, siyah opacity0→1. | çene cubic-bezier(.4,0,.2,1); iris/ink linear |
| B5 siyah / GULP! (+R5 harf harf) | 1200–1500 | Tam siyah #050509; **Bangers 72 px** GULP!, 390×844'te merkez(195,422), kutu280×100, krem #fdf7e6 ve **4 px #0d0d14 ink outline**. Arkada **20 uçlu** sarı #ffd23a yıldız, kutu320×180, ink4; yazı scale .78→1.04→1 1200–1260. Yalnız 1200–1290 x±3/y±2 px,30 ms periyot **3 shake**. **1260–1380 120 ms hold**; 1380–1500 yazı/yıldız linear fade1→0; 1500 son sayfa S0. | pop cubic-bezier(.2,1.2,.4,1); fade linear |

B4 sözlü korkutma yerine komik mürekkep kapağıdır; kan/kopma/flash0. B5 boyutu360×740'ta font68/kutu260×96/yıldız296×166/merkez180,370;844×390'ta font72/kutu280×100/yıldız320×180/merkez422,195. Yutma perdesi gerçek oyunda bütün viewport'u kaplar; prototipte bunun ölçekli viewport penceresi ve bütün saatleri gösterilir.

#### Kamera — metre, FOV, iki yön

C0, T0 **gerçek run camera position/quaternion/FOV/look-at/dolly/shot/tilt** kopyasıdır, sabit hayalî başlangıç yok. Kaynak `src/camera.js:198` setShot, `:205` clearShot, `:209` resize ve `:217` portre FOV; eski catch taraf seçimi `src/chaser.js:187` yeniden kullanılır. L=(hero.x,floor+.5H,hero.z). Hero boyutundan fit mesafesi D=max(4.8, .60H/tan(FOV/2), .60W/(aspect*tan(FOV/2))) m; yakın/uzak clipping .1 / mevcut far korunur. C1=L+normalize(1.8*shotSide,1.3,4.8)*D. Böylece baş/ayak ve width için **%20 boşluk** kalır; hero projected center NDC(0,0), sağa sola ofset bakışla telafi edilir.

| Beat | Kamera yolu (metre) / hedef / FOV |
|---|---|
| B1 0–180 | C0→L merkezli C1 yolunun %40'ı smooth; bakış eski target→L aynı oranda, FOV F0→60 aynı oranda. T0 tam eski kamera pozu; baştaki kadraj 180–400'de merkeze oturur. |
| B2 180–400 | %40→%100 C1 smooth; look=L, FOV→60°. D portre390/844=.4621,360/740=.4865 ve yatay844/390=2.1641 için ayrı hesaplanır. |
| B3 400–780 | C1 sabit, look=L, FOV60°; hero model merkezde, pitch/roll0 eklenir. |
| B4 780–1080 | C1→C1+.35*normalize(L−C1) m; look=L, FOV60→56°, cubic-bezier(.4,0,.2,1). Çene plane kamera-local z=−(near+.15)=−.25m, frustum genişlik/yüksekliğinin1.10 katı. 1080–1200 kamera sabit; ağız içi arka plane z=−.60m/renk#1d0207, öndeki çene ekran dışından birleşir: kamera görsel olarak ağız **içindedir**, near clipping dişleri kesmez. |
| B5 1200–1500 | Son poz/FOV56 sabit, DOM siyah perdenin arkasında; sayfa açılmadan render durur. |

Resize'da C0 snapshot değişmez; geçerli aspect'ten D ve jaw plane yeniden mevcut buffer'lara yazılır, L aynı. 11 rig ×3 viewport için project(bounds) x/y∈[−.84,.84] assert; B4'te kamerayı kapatan çene kasıtlı istisna. Kapalı mekânda engel kapanışı örterse hero/closer render layer'ı foreground; şehir yeniden render edilmez.

#### Ölçü — mevcut helper ve kontrol edilmiş uçlar

Mevcut ölçen helper **`MenuView.constructor`, `src/camera.js:50`–`:65`, entry.box**; `computeBoundingBox` `:59`, player-local matrix union `:61`. Aynı cache tekrar kullanılır, per-frame Box3 yaratılmaz. Kaynak skin listesi `src/main.js:76`. 15.11.2026 gerçek Three model idle/update(0) + aynı helper ile ölçülmüş **W×H×D metre**:

| Karakter (skin) | W | H | D |
|---|---:|---:|---:|
| Spider-Man spider | 1.1092 | 1.6116 | .7487 |
| Hello Kitty kitty | 1.1748 | 1.7531 | .7540 |
| Gwen gwen | 1.1092 | 1.6116 | .7495 |
| Miles miles | 1.1092 | 1.6116 | .7487 |
| Raimi raimi | 1.1092 | 1.6116 | .7487 |
| MCU mcu | 1.1092 | 1.6116 | .7487 |
| Iron Man ironman | 1.1092 | 1.6116 | .7487 |
| Black Panther panther | 1.1092 | 1.7031 | .7498 |
| Batman batman | 1.1471 | 1.7362 | .7502 |
| Captain America cap | 1.1404 | 1.6132 | .7487 |
| Hulk hulk | 1.3765 | 1.6802 | .7495 |

Hulk en geniştir; **Kitty en küçük değildir, en yüksektir**. İstenen Hulk/Kitty uç kontrolleri bu gerçek W/H ile yapılır; küçük width uç spider=1.1092 ayrıca assert edilir. Kabul görseli için Kitty'yi yapay küçültmek yerine gerçek kulak kapsamı korunur. Goo radius Hulk1.5142m/Kitty1.2923m; koza radius=max(W,D)/2+.18m → Hulk.8683/Kitty.7674; yükseklik H+.30 →1.9802/2.0531m. T0 root scale özel güçten değişmişse local bbox köşelerini **donmuş mevcut root matrix'iyle** dönüştürüp W/H/D elde et; bu sayılar referans idle tablosudur, boost sırasında sabit boy sanılmaz. Kollar ±25° swept bounds da cache'e katılır; etkin Iron Spider kolları varsa `ironModel` kutusuyla union alınır. Her11 skin/aktif armor için hiçbir vertex koza dışında kalmaz assert.

#### Pool, reuse ve maliyet

Reuse: **`src/event-art.js:76` createTendrils, `:77`–`:81` toonMaterial, `:82` TubeShape(16,8), `:103` tube.set**; temel TubeShape `src/models/toon.js:477`, index `:494` ve tip `:500`. 6 tüpün aynısı load'da kurulup siyah ortak geometriye kopyalanır; mevcut 4 olay tüpü çalınmaz. Mevcut pose şerit hedefler (`event-art.js:93`), sarılma bu geometrinin 16 noktasını yukarıdaki spiral ile doldurur. Gloss#ffffff threshold.972/strength.95, sheen#ffffff threshold.75/strength.06, rim#c4d0ff threshold.8/strength.32 aynı materyaldir. Ayrı outline mesh eklemek yerine siyah silüet kalınlığı geometriye işlenir; event outline `:83` yeni closer'a kopyalanmaz. Renkli parçalar tek MeshBasicMaterial vertexColors; alpha gerektiren saliva DOM'da aynı dört ribbon (geometri bütçesi muhafazakâr şekilde dahil), yeni ışık/gölge/doku0.

| Load'da prebuilt mantıksal parça | Adet | Üçgen | Draw call / doku MB |
|---|---:|---:|---|
| Goo sphere12×8 | 1 | 168 | siyah merged mesh içinde |
| Wrap TubeShape16×8 (15×8×2+8=248/tüp) | 6 | 1488 | aynı siyah mesh |
| Koza sphere16×12 | 1 | 352 | aynı siyah mesh |
| Üst/alt çene deforme kutu | 2 | 24 | aynı siyah mesh |
| Üçgen prizma diş (8/tane) | 24 | 192 | renkli merged mesh |
| Diş eti kutuları | 2 | 24 | aynı renkli mesh |
| Gloss quad | 4 | 8 | aynı renkli mesh |
| Beyaz göz 6-vertex polygon (4/tane) | 2 | 8 | aynı renkli mesh |
| Dil 6 segment şerit | 1 | 12 | aynı renkli mesh |
| Saliva quad (DOM karşılığı da4) | 4 | 8 | aynı renkli mesh; DOM alpha |
| **Toplam** | **47** | **2284** | **2 calls /0 MB** |

Siyah2032 + renkli252 =2284. Init'te47 parça range'i,2 mesh/2 materyal (siyah materyal mevcut referans), Float32Array poz/normal/rest tamponları ve bütün DOM yıldız/yazı/vignette ayrılır; start/update'da new geometry/material/texture/canvas/vector0. Pool kapasitesi1 kapanış, acquire tekrar idempotent. Rezerv geometri/çalışma **.300 MB**. En kötü konservatif mevcut148call/198036tri/45.962574MB +2/2284/0 = **150call/200320tri/45.962574MB**; ek limit12/15000/1MB ve toplam150/250000/60MB sağlanır (hesap, cihaz ölçümü değil). Kullanılmayan event art aynı anda aktif tutulmaz; bu hesap onu bile çıkarmadığı için güvenli üst sınırdır.

#### Ses, reduced motion, skip ve cleanup

| Hook | Beat / T | Tarif / mevcut reuse |
|---|---|---|
| venomLunge | B1 0 | Mevcut `venomNear`, `src/audio.js:496`, son1.5s'de çalındıysa tekrar yok. |
| venomGoo | B2 180 | Yeni noise lowpass450→150Hz,140ms,gain.10; hazır audio node havuzu. |
| venomWrap | B3 400 | Yeni noise bandpass600→220Hz,220ms,gain.08. |
| jawSnap | B4 1080 | Mevcut `crash`, `src/audio.js:491`, gain×.30; çarpışmada zaten çalınmış crash'i tekrar açma, yalnız kısa60ms snap envelope. |
| gulp | B5 1200 | Yeni sine120→48Hz,160ms,gain.18, noise80ms/gain.04; eski `caught` `src/audio.js:500` 1.1s growl+crash **kullanılmaz**, çok uzun/çift crash. Eski gulpClose ismi bunun alias'ı; ikisini emit etme. |

Tek SOUNDS abonesi `src/audio.js:643`; bir hook bir kez/beat/runId, audio.play+emit çift çağrı yok. Mute tümünü kapsar; skip/pause/hidden kalan scheduled node'ları durdurur, geçmiş ses tekrar edilmez. Reduced motion **800 ms**: B1 0–100 sabit run foto; B2 100–220 goo still cross-fade; B3 220–380 wrap still cross-fade; B4 380–560 jaws still cross-fade + siyah; B5 560–800 sabit kelime/yıldız (560–620 fade-in,620–700 hold,700–800 fade-out). Her geçiş opacity linear; kamera/dolly/root/arm/vertex wobble/yazı shake0, aynı son sayfa. Sesler aynı beat başlangıcında0/100/220/380/560, jawSnap500; loudness aynı mute'a uyar. Reduced de tap>=250ms →80ms siyah→son sayfa; önceki tap yok sayılır. Pause/background her anda doğrudan son sayfa, bekleyen frame0.

Cleanup doğal1500/reduced800/skip/pause/hidden/menu/restart/context-loss için tek finally: pool'a47/47 iade; mesh visible=false, DOM veil/word/star/4saliva gizli, tüp/rest buffer sıfır pozu, bütün hero görünürlük/position/quaternion/scale/omuz açıları eskiye, override/controlsLocked temizlenir. C0 camera position/quaternion/FOV/aspect, cameraRig shot/dolly/raise/tilt/kick kaydı geri yüklenir; ardından yeni koşu resize/reset'i gerçek viewport'a uygulanır, owner=run. Eski event dolly release (`src/road-events.js:197`) kapanış/sonraki intro üzerine yazamaz. Asserts: available===47, active===0, visibleMeshes===0, pendingAudio===0, closerRAF===0, owner==='run', camera pose/FOV equals C0 **yeni start/intro'dan önce**; 100 tekrar sonrası geometry/material/texture count ve byte aynı. Finale yalnız bir kez lastPageReady/finalize/credit; eski caught timer0. Pagehide timer tutmaz; geri dönünce doğrudan son sayfa.

### Diğer gerçek nedenler: ortak beş beat cetveli

Her satır kendi **1500 ms** kapanışıdır, yutma parçaları acquire edilmez. D1 0–180 freeze timeScale1→0 0–120linear; D2 180–520 aşağıdaki gag ilk poz→tepe; D3 520–780 gag tepe→son/donuk; D4 780–1200 **4 DOM ink kenarı** inward smooth, 1080–1200 siyah opacity0→1linear; D5 1200–1500 tablodaki sözcük pop60/hold120/fade120, B5 cream/ink/yellow aynı. D2/D3 tüm root/kamera yolları smooth, FOV=C0.FOV sabit, look hero başlangıç bbox merkezi L, roll0. D1 kamera C0, D2 tablodaki Δ'ya geçiş, D3/D4 sabit. Tüm parçalar load'da DOM havuzundadır, koşu başı yaratma0.

| cause | D2/D3 gag; parça sayısı (ortak4kenar+1siyah+1yazı+1yıldız=7 hariç) | Kamera Δ metre (C0'a göre) | Hook / zaman / D5 sözcük | Ek call/tri/texture MB; yeni worst |
|---|---|---|---|---|
| train | 2 krem impact eğrisi,stroke4; hero z+.18m/pitch−.12rad | x+.8*side,y+.25,z0 | crash@0 mevcut `audio.js:491`, tekrar0; TAK! | 0/0/0;148/198036/45.962574 |
| wagon | 2 krem impact eğrisi,stroke4; hero z+.18/pitch−.12 | x+.8*side,y+.25,z0 | crash@0; TAK! | 0/0/0;148/198036/45.962574 |
| car | 3 sarı korna yayı radius12/20/28px; hero z+.12/y+.08/yaw−.10 | x+.6*side,y+.15,z0 | horn@180 yeni square440→330Hz120ms/gain.08; KORNA! | 0/0/0;148/198036/45.962574 |
| barrier | 1 krem PAT balonu96×56; hero pitch0→−.20→0rad, y0→.18→0 | x0,y+.20,z0 | stumble@180 `audio.js:486`, collision'da varsa tekrar0; PAT! | 0/0/0;148/198036/45.962574 |
| overhead | 3 sarı yıldız radius10px baş üstü x−24/0/+24; hero y−.12/pitch.10 | x0,y0,z+.25 | tap@180 yeni sine300→160Hz80ms/gain.08; TOK! | 0/0/0;148/198036/45.962574 |
| gap | 1 krem panel alt çizgisi; hero y0→−1.4/scale1→.55,780'de maskeler | (hero.x,floor+3.2,hero.z+4.8)−C0;look=L, FOV=F0 | fall@180 sine400→100Hz240ms/gain.08; HOP? | 0/0/0;148/198036/45.962574 |
| gate | 3 sarı yıldız overhead ile aynı, hero y−.12/pitch.10 | x0,y0,z+.25 | ding@180 mevcut land `audio.js:345` bombLand alias, gain×.5; DİNG! | 0/0/0;148/198036/45.962574 |
| girder | 2 krem çapraz DONK çizgisi stroke4; hero yaw.15/x−.20*side | x+.4*side,y0,z0 | tap@180 aynı80ms; DONK! | 0/0/0;148/198036/45.962574 |
| bomb | 3 duman lobu #fdf7e6/#aeb3bf/#6a7180 radius16→36px +1 siyah kaş; hero yaw.20→0 | x0,y0,z+.35 | bombBlast@0 mevcut `audio.js:346` crash alias, ikinci crash0; POF! | 0/0/0;148/198036/45.962574 |
| unknown | 1 krem soru balonu96×56; hero sabit | 0,0,0 | tap@180; PAT! | 0/0/0;148/198036/45.962574 |

venomEvent bu tabloda ayrı gag değildir, B1–B5 aynıdır. Her gerçek cause için **reduced800** ortak: D1 0–100 foto; D2 100–220 gag still fade; D3 220–380 final gag still fade; D4 380–560 ink fade; D5 560–800 sözcük fade60/hold80/fade100. Root/kamera/shake/zoom0, ses D2@100 (crash/bomb varsa0), ending aynı. Her satır **skip** T<250 ignored/T>=250 80ms fade→son sayfa; pause/hidden anında son sayfa. Cleanup aynı finally, DOM pool total ortak7+en çok4=11, kullanılmayanlar gizli; 0 yeni Three part. Gag palette cream#fdf7e6/yellow#ffd23a/ink#0d0d14; frozen world yeniden ilerlemez. Prototip cause seçimi tüm10 gag +2 Venom nedeni ve üç anlatı varyantını gösterir.

## B · Son sayfa

### Donmuş kare: yeniden render seçimi

**Render-target yok.** T=0'da dünya/player/kamera/VFX saati dondurulur; main'in bir sonraki normal render'ı bu mühürlenmiş andır, kapanış henüz poz değiştirmez. Aynı JS işi içinde renderer.domElement, yüklemede ayrılmış **768×432** DOM canvas'a drawImage ile sığdırılır (contain, kenarlar `#14141b`). Bu normal pass sonraki sahne render'ının yerine geçer; ikinci şehir pass'ı yok. preserveDrawingBuffer açılmaz, GPU readPixels/dataURL/PNG yok. Kapanış ancak bu kopyadan sonra başlar. DOM VFX fotoğrafa girmez, engel/kahraman görünür. 16:9 karede portre kameranın görüntüsü merkezde; portre kaynaktan panel için center crop yapılıp kahraman x merkezini koruyan kaynak rect seçilir; görünmüyorsa contain. Bu tercihin maliyeti tek senkron canvas kopyası; uygulayıcı iPhone'da ölçer, eşik 8 ms. Aşarsa çözünürlük 512×288'e iner, oyun re-render kalır. Kararma sonrası yeniden render seçilmez çünkü Chaser dünya/kamerayı çoktan kaydırmıştır. WebGL context loss/kopya hatası fallback: sebebe ait kodla çizilmiş kapak benzeri son kare, «SON KARE ÇİZERDE KALDI.» alt etiketi; sonuç ve düğmeler çalışır.

Canvas tek, tekrar kullanılır; yön değişiminde yeni fotoğraf alınmaz. Snapshot sistemindeki bütün nesneler init'te ayrılır. Canvas RAM 1,327,104 B; compositor yedeği dahil **2,654,208 B** rezerv. Oyun WebGL texture artışı0.

### Yerleşim sözleşmesi

Tüm ölçüler border-box, safe alan yokken aşağıdaki koordinatlar. Safe alan varsa x soldan max(12,sl), sağdan max(12,sr), y başlangıca st ve alta sb eklenir; kullanılabilir yükseklikten st+sb çıkar, sayfanın orta gövdesi kayar, CTA büyüklüğü sabit kalır. Font Bangers başlık28/30px, rakam Baloo2 800 26/28px, açıklama14/18px, etiket12/16px. Ink `#0d0d14`3px; krem `#fdf7e6`, kağıt `#ffe9a3`; hard shadow4px 4px; düzensiz panel rotasyonları−1°,+1°,−.5°. CSS paper texture: iki repeating-linear-gradient, alpha .025; nokta yalnız UI panellerinde.

| Alan | 390×844 | 360×740 |
|---|---|---|
| Kenar | x12..378, w366 | x12..348, w336 |
| Başlık + albüm | y12 h56, albüm112×56 | y12 h56, albüm104×56 |
| Son kare | y76 h206 | y76 h174 |
| Sebep anlatısı | kare içinde left10 right10 bottom10, min44, 2 satır20px | aynı; metin18/20px |
| 3 özet hücresi | y290 h80, w116.67 gap8 | y258 h76, w106.67 gap8 |
| İlerleyen rozetler | y378 h88 | y342 h80 |
| Yeni kapak bölmesi | y474 h124 | y430 h90 |
| Sıradaki hedef | y606 h56 | y528 h56 |
| Elastik kağıt boşluğu | y670..688 (18) | 0 |
| BİR DAHA! | y688 h80 | y592 h72 |
| MENÜ + PAYLAŞ | y776 h56, iki eşit kolon/gap8 | y672 h56, iki eşit kolon/gap8 |

360×740 için cover430..520, hedef528..584, CTA592..664, footer672..728, alt12. Elastik boşluk0. 390×844'te footer776..832, alt12. Cover yoksa aynı bölmede «BU SAYI DA ALBÜME GİRDİ.» + albüm ilerlemesi; boş büyük bant bırakma. Açılan birden fazla kapak sayfa yüksekliğini artırmaz: ilk büyük, kalanlar bu bölmenin yatay listesinde; +N KAPAK düğmesi albüme filtreli gider. Kapak sunumu zorunlu bekleme değildir.

844×390 yatay: safe yokken padding12, header x12 y12 w820 h56; içerik y76..298 h222. Sol x12 w326 son kare222; sağ x350 w482 scroll: özet76, gap8, rozet64, gap8, kapak90. Alt bar x12 y306 h72 grid `minmax(0,1fr) 220px 112px 112px`, gap8; sıra hedef352px/CTA220/menu112/share112 (toplam820). Menü ve paylaş56px dikey ortalı, CTA72px. Header albüm112×56. Safe yatay sl/sr azaltır; hedef iki satır, sağ gövde kaydırılır; CTA asla küçülmez. Albüm/modal dönüşü scroll ve sonucu korur. Metin büyütme/klavye gibi durumda içerik scroll; kalıcı eylemler içerik üstünü kapatmaz.

### Son sayfa tüm alt öğeler — kesin kutular

Koordinat `(x,y,w,h)` px, border-box; safe=0. İç metin overflow-wrap:anywhere; Bangers yoksa Impact/system-ui aynı kutuda kalır. Rotasyon/shadow4px kutu hesabını değiştirmez. Düğmeler animasyon beklemez.

| Öğe | 390×844 | 360×740 | 844×390 |
|---|---|---|---|
| Kağıt / siyah açılış maskesi | 0,0,390,844 | 0,0,360,740 | 0,0,844,390 |
| Başlık bölgesi | 12,12,246,56 | 12,12,224,56 | 12,12,700,56 |
| ASLAN'IN YENİ SAYISI | 12,12,246,18 | 12,12,224,18 | 12,12,700,18 |
| SON SAYFA! | 12,30,246,32 | 12,30,224,32 | 12,30,700,32 |
| KAPAK ALBÜMÜ düğmesi | 266,12,112,56 | 244,12,104,56 | 720,12,112,56 |
| Son kare | 12,76,366,206 | 12,76,336,174 | 12,76,326,222 |
| SON KARE etiketi | 23,87,164,20 | 23,87,164,20 | 23,87,164,20 |
| Sebep sözcüğü | 252,89,104,48 | 222,89,104,48 | 212,89,104,48 |
| Sebep anlatısı 2 satır | 25,211,340,58 | 25,179,310,58 | 25,227,300,58 |
| Skor / mesafe / koşu altını | x12/136.667/261.333,y290,w116.667,h80 | x12/126.667/241.333,y258,w106.667,h76 | x350/513.333/676.667,y76,w155.333,h76 |
| Her özet etiketi (kutuya göre) | +3,+12,w−6,16 | +3,+10,w−6,16 | +3,+10,w−6,16 |
| Her özet rakamı (kutuya göre) | +3,+28,w−6,28 | +3,+26,w−6,28 | +3,+26,w−6,28 |
| Rozet paneli | 12,378,366,88 | 12,342,336,80 | 350,160,482,64 |
| BU SAYIDA İLERLEDİN! | 24,388,342,18 | 20,350,320,18 | 362,168,458,18 |
| Rozetler1/2/3 | x24/140.667/257.333,y412,w108.667,h50 | x20/129.333/238.667,y374,w101.333,h40 | x362/517.333/672.667,y190,w147.333,h28 |
| Kapak bölmesi | 12,474,366,124 | 12,430,336,90 | 350,232,482,90 (sağ scroll içinde) |
| Mini kapak | 25,489,70,94 | 25,443,48,64 | 363,245,48,64 |
| Kapak adı | 105,492,260,48 | 83,443,252,44 | 421,245,398,44 |
| KAPAK +100 ALTIN / ALBÜMDE · SAYI #5 | 105,540,260,32 | 83,487,252,32 | 421,289,398,32 |
| YENİ SAYI! sticker | 271,464,104,24 | 241,420,104,24 | 725,222,104,24 |
| Sıradaki hedef | 12,606,366,56 | 12,528,336,56 | 12,314,352,56 |
| BİR DAHA! | 12,688,366,80 | 12,592,336,72 | 372,306,220,72 |
| MENÜ | 12,776,179,56 | 12,672,164,56 | 600,314,112,56 |
| PAYLAŞ | 199,776,179,56 | 184,672,164,56 | 720,314,112,56 |
| Polite sonuç/demo status | absolute1×1 sr-only | aynı | aynı |

Fotoğraf kahramanı ayrı UI öğesi değildir: snapshot'taki bbox merkezi x=.5 panel,y=.45 panel; contain/crop B bölümündedir. Yatay sağ kapak232..322, sağ scroll viewport76..298; alt24px doğal kaydırmayla görünür, CTA üstüne çizilmez. Başka uzun kapak adı aynı48/44px kutuda2satır; +N KAPAK56px aynı bölmenin scroll listesinde. Görev yok/kapak yok/yeni rekor/4 hedef dalı/snapshot fallback prototipte durum seçicileriyle görülebilir.

Eksiksiz durum metinleri: «BU SAYI ISINMAYDI. GÖREVLER SENİ BEKLİYOR.», «BU SAYI DA ALBÜME GİRDİ.», «ALBÜM: {n} / 20 KAPAK», «+{n} KAPAK», «+{n} GÖREV», «SON KARE ÇİZERDE KALDI.», «YENİ REKOR!», «EN UZUN MESAFE!», «MESAFE BU SÜRÜMDEN İTİBAREN», «×1 · ESKİ», «Eski kayıtta çarpan tutulmuyordu.», «ESKİ SAYILAR BULUNDU!», «KAYIT CİHAZA YAZILAMADI.». Cause başına3 anlatı A tablosunda; aynı36 satır prototipte seçilir. Badge fill sıfırdan değil start→final: örnek ALTIN.40→.636, ZIPLA.80→.90, KAY.80→1.

### Dolum ve kapak anı

R6: venom/venomEvent son sayfasında S=420ms «GEĞİRK!» etiketi ve  sesi (kesin değerler R bölümünde).

Zamanlar sayfa açılışı S=0'dan; gecikmeler gameover commit'ini etkilemez. Siyah mask 0–220ms opacity1→0 ease-out, kağıt translateY12→0 aynı süre cubic-bezier(.22,.61,.36,1); son kare0–180 opacity. Skor220–540, mesafe340–660, altın460–780 rakam dolumu ease-out (final değer DOM aria'da baştan, animasyon aria-hidden). Ses `lastPagePanel` her hücre bittiğinde, minGap100ms, sessiz ayarı korunur. Para hücresi **koşu altını**; kapak ödülü ayrı «KAPAK +100 ALTIN» satırı, skora eklenmez.

Görev snapshot'ı start'taki set/id/goal/progress ve koşu boyunca güncellenen progress/done toplamıdır. Set yenilenince tamamlanan eski rozet kaybolmaz. Yalnız ilerleyen görevler, en fazla3 görünür; fazlası «+N GÖREV» ile listede açılır (56px). 780ms, 920ms,1060ms başlangıç, her bir180ms width/ink fill ease-out; değişmeyen görev yoksa «BU SAYI ISINMAYDI. GÖREVLER SENİ BEKLİYOR.» Başlangıç-progress→final; mükerrer task id farklı set ise ayrı kimlik `{set,id}`.

Kapak açılışı 1120–1360ms: sticker−8° scale1.15→1, gölge8→4, easing(.2,1.2,.4,1), `coverSlap` tek sentetik kağıt tokadı + 3 notalı 240ms fanfar (C5 E5 G5; her nota80ms; max gain .10). «YENİ SAYI!», kapak adı, «+{reward} ALTIN · ALBÜMDE». Aynı koşuda çok kapak: kimlik sırasıyla240ms arayla küçük pullar, en çok ilk3 görsel; tümü listede. Sonraki hedef S=0'da final metin, opacity140–300. CTA S=0'dan aktif; giriş animation0–220, tekrar parlamaz/zıplamaz. Menu/share her zaman56px.

Hedef seçimi bir kere finalize'da, değişmez: (1) açık görevin completion fraction>=.80 ve <1 ise en büyük fraction, eşitlik set/id; «SIRADAKİ: {kalan} {kısa eylem}, BİR ROZET DAHA!» (2) ölçülebilir kilitli kapağın fraction>=.75 ise en büyük fraction, eşitlik issue; «SIRADAKİ: {kapak} · {kalan + birim} KALDI.» (3) skor best>0 ise «SIRADAKİ: REKORA {max(1,best−score+1)} PUAN!»; yeni rekorda «SIRADAKİ: {best+1} PUANLIK YENİ SAYI!» (4) ilk boş geçmiş «SIRADAKİ: İLK KİLOMETRE · 1.000 m!» Sonuç/skor bildirimleri polite tek metinle okunur; sayaçlar kare kare okunmaz.

Reduced motion: siyah/kağıt100ms opacity linear, bütün sayılar/rozetler final halinde, sticker scale/rot0; 1120ms beklemeden100ms'de kapak görünür. CTA ve ses kontrolleri aynı. Silüet fallback ve fotoğrafın metinsel açıklaması sebep + kahraman + mesafe.

## C · Kapak albümü

R1 kart ölçüsü, R7 kahraman maskotu ve R8 dört kompozisyon R bölümündedir.

20 kapağın **tamamı tutuldu**; sahne kancaları mevcut. Yeni görünürlük olayları mevcut çizim koşullarına bağlanır, olmayan kar/festival uydurulmaz. Önemli düzeltmeler: #5 dışarıdaki Neon gece3.700m; tünel3.340m bu kapak için yetmez. #6 üçüncü turun ilk görünür kar karesi16.200m sonrasıdır; 3. gece sabit16.240m eşiği sayılmaz. #18 ejder her turda seed'e bağlı mevcut görünürlük penceresinde dans eder; yalnız çift turun festivali şart değildir. #11 ilk2km'nin tamamı sıfır sendeleme; son2km temiz seri başka başarıdır ve burada kullanılmaz. #16 gerçek Iron Spider, Iron Man `quiet ironOn` değil.

Menü: mevcut 2 kolonlu büyük tile grid'e **KAPAK ALBÜMÜ** tile'ı eklenir; yeni grid satırında günlük sticker yanında, 56px minimum, cream/ink/red şeritli kapak ikonu; 390 genişlikte tile177px, 360'ta162px, gap12 ve padding12. Mevcut mission card3 satır görünümü korunur; kısa menü **scroll** olur, minik butonlarla sığdırılmaz. Market sarı coin badge ve sakin cream satırları aynı kalır. Albüm açılması bedava; kilitli kapağa para ödenmez, fiyat etiketi **ödül**dür. Altın harcatmak için yeni zorunlu sink eklenmez: mevcut markete «MARKETE GİT»56px ile bağlanır; uzun hedef ve düşük ödül ekonomiyi şişirmez. Yükseltme fiyatları/coin spawn ayarı 3.5 denge turunun işidir.

Albüm 390×844: margin12, başlık56, alt açıklama40, grid y124..768 h644 scroll, footer y776 h56; grid2 kolon177px, gap12, cover art177×236 (3:4), progress alan64 ve5px ara, kart toplam305; 360×740:2 kolon162px art162×216, progress64 ve5px ara, toplam285, grid y124..664 h540, footer y672. Border/shadow kapsayıcı padding4 nedeniyle çizim için gerçek kart içi169/154px; oran içi uygulanır, kart yüksekliği üst sınırdır. Progress metin12/16, başlık kapakta mobil min12; büyük görünümde18–24. Yatay844×390: header56, grid y76..314 h238,4 kolon196px (820−36)/4, art min-height196px değil **120px**, alt88 ve5px ara; kart toplam213px, dikey scroll; her cover art3:4 korunur, kolonda ortada90×120 thumbnail, condition satırı full196px. Footer330 h48 kullanılmaz, **y322 h56**, grid y76..310 h234. Portre/yatay thumbnail'lar aynı art koordinatlarının ölçeklenmiş versiyonu.

Kart tümü button min56px, `aria-label` ad/koşul/progress/ödül; locked görünüm: ana çizim `#333545` silüet, zemin `#ded8c5`, başlık/şart normal kontrast, kilit ikonu yerine «HENÜZ BASILMADI». Koşul ve gerçek progress her zaman dışarıda okunur; eksi kalan yok; km1 ondalık Türkçe. Albümde earned1..20 issue sırası korunur, yeni filtre opsiyonel değil sonuç dönüşünde yalnız scroll-to-first-new. Detay native dialog:390'da x20 w350, ysafe+20..height−safe−20 scroll; art306×408, ad/progress ve56px KAPAT. 360'ta w320 art276×368. Yatay detay x84 w676, art210×280 sol, bilgi sağ,56px kapat; sığmayan bilgi scroll. backdrop+Escape kapanır, odak geri döner, Tab dialog içindedir, görüntü açılışı180ms opacity + y8 ease-out; reduced100ms opacity. Oyuncu adı mevcut `spidey.name` max12 karakter; boş «ADSIZ», HTML textContent; isim değişince kapak masthead yeniden yazılır, earned geçmiş silinmez. Sayı numarası achievement kimliğidir, koşu sayısı değildir.

Çizim: CSS/inline SVG/canvas DOM, Three dokusu0, resim dosyası0. Prototip **aynı 300×400 vektör reçetesini** kullanır; üretimde DOM/canvas uyarlamasında aynı koordinatlar. Tam reçete [kapaklar](11-4-kapaklar.md). Run sırasında albüm canvas yaratılmaz; metadata flag'leri güncellenir, DOM yalnız menü/son sayfa görünürken çizilir. Sticker/card asset'leri load'da hazır. Kapak havuzu20 DOM kart +1 büyük detay; infinite scroll/sunucu yok.

Ödüller: #1,#2,#5,#8,#9,#10,#11,#12,#16,#17,#18,#19,#20 100; #3,#7,#14,#15 250; #4,#13 500; #6 1000. Toplam **4.300**. İlk1km koşusunda #1+#2=200, binlik yalnız üçüncü gece. Bir koşuda birden fazla şart sağlanırsa bütün hak edilen ödüller verilir; günlük kota/ödül bekletme yok. Mevcut250 başlangıç bakiyesi ve yüzlerce koşu altınına karşı kapaklar yalnız bir kere öder; tekrar coin musluğu olmaz. 3.5 denge turunda önce erken100 katmanına bakılır, mevcut kazanım azaltılmaz. Ödül şansı/tekrar ödülü yok.

### Kayıt ve güvenli uzlaştırma

Yeni `spidey.album.v1`: `{v:1, counters:{runs,earnedCoins,armour,venomCaught,bestRunCoins,bestCleanStartM,bestDistanceM,maxMultiplier,completedSet}, districts:[], specials:[], sights:[], unlocked:[], runSeq:0, pendingRun:null}`. Diziler whitelist unique; counters finite nonnegative safe integer, clamp MAX_SAFE_INTEGER; distance floor(m). unlocked issue1..20; `sights` ferry/dragon/night/snow. `pendingRun` küçük commit özeti: id, score, coins, distance, cause, multiplierPeak, mode/day/seed, mission snapshots, unlock ids. Tek son finalized run bilgisi reload'da ödemeyi uzlaştırır; büyüyen koşu günlüğü burada yok. Geçerli daha yüksek sayaç küçük değerle değiştirilmez; merge max/set union, boolean OR. Bu tek cihaz içindir; çok sekmeli artışlar storage event + re-read-before-write ile max ve runId dedup, eşzamanlı iki aktif koşu desteklenmez, ikinci sekmeye «KOŞU DİĞER SEKMEDE AÇIK» gösterilir. `navigator.locks` varsa koşu lock'u; yoksa timestamp owner lease/visibility odağı ve tek aktif sekme uyarısı, ledger yine duplicate ödülü engeller.

Load: null/array/primitive/badJSON=>boş v1; bozuk alan sadece o alana varsayılan, geçerli unlocked/counters silinmez. Bilinmeyen v>1 ham anahtarı **yazma**, geçici bellek modu ve «BU KAYIT DAHA YENİ BİR SÜRÜME AİT.» Eksik alan default; string sayıları kabul etme; `__proto__`/constructor whitelist dışı. localStorage erişimi try/catch; başarısız yazıda kazanımlar oturum belleğinde kalır, son sayfada «KAYIT CİHAZA YAZILAMADI.» İmkânsız kalıcılık sözü yok.

İlk migration bütün kapakları locked başlatır, yalnız kanıtlanabilen alt sınırları uygular: doğrulanmış eski `spidey.missions.level>=5` #14, mevcut base>=10 #8; mevcut arşivde gerçekten distance alanı varsa max distance #2/3/4; stock HEAD `spidey.scores {n,s,t}` **mesafe ispatlamaz**. Skor/coinScore'dan mesafe çıkarma. Eski bank `totalCoins` kazanılmış toplam değildir (başlangıç250/harcama var): earnedCoins0. Eski skor varlığı bitmiş en az1 koşuya kanıt: runs1 ve #1; yalnız kayıt bulunması bitmiş koşu ispatı sayılmaz. Sahne görülmeleri/özel güçler/zırh/yutulma0, gece için salt mesafe yeterli değil. Kanıtlı unlock'lar ilk menüde «ESKİ SAYILAR BULUNDU!» altında görünür, kredi bir kez; migration tekrar ödemesi yok. Eski anahtarlar aynen bırakılır.

Ödül transaction: mevcut `orumcek_kosusu_save` JSON'una `coverPaid:[issue]` ve `lastRunCreditId` ekle. `shop.creditCover(issue,reward)` tek yetkili; aynı JSON yazısında totalCoins+reward ve coverPaid union **atomik setItem**; ayrı bir key'de paid flag yok. Önce album unlocked niyetini persist et, sonra shop credit, sonra album durumu uzlaştır. Her açılışta unlocked∪shop.coverPaid; unpaid olanı bir kez credit. Album yazısı fail/shop succeed olursa paid kapağı yeniden kanıtlar; album succeed/shop fail olursa sonraki load tekrar dener. Memory'ye applied olarak işaretle, aynı oturum tekrarı yok; başarısız durable write sonrası oturum sonunda retry, başarılı olmadan yeni ödülü saved ilan etme. Shop raw eski veri kopyasını sakla; yeni alanları validator/save whitelist'ine ekle, mevcut upgrades/bankedHeroCharge/jetStarts/flashBoosters ve iron anahtarları korunur. Koşu altını T=0 commit'inde `lastRunCreditId` ile tek kez; gameover eski listener'ı aynı API'ye yönlenir. RunSeq run başında persist edilen id (`v1:{seq}`), Date.now kimlik yerine kullanılmaz; depolama kapalıysa oturum benzersiz in-memory id.

earnedCoins yalnız gerçek koşu bitiş altını (toplanan coin+eventReward); başlangıç, market para iadesi, cover ödülleri ve migration kredisi hariç. Araya menüye terk edilirse o ana kadarki gerçek kazanımlar finalize edilir ama finishRun/dailyRun/#1 koşulu ölümle bitiş gerektirir; pause→menü bitmiş koşu gibi farm edilmez. Mesafe/özel güç/rozet gibi önceden kazanılmış ilerleme terk edilince de bankalanır. Save flush: kazanım olayı sonrası dirty; run commit, pause, visibilitychange/pagehide'da guarded persist. Kapak şartı sağlandığında hemen kalıcılaştır, kapağı göstermek ölümü bekler.

## D · Adil rekor ve günün parkuru

### Rekor arşivi

Mevcut `spidey.scores` dizisi {n,s,t}, top5 kırpılıyor. **Eski key'e artık yazma/silme.** Yeni `spidey.records.v1` `{v:1, bestDistanceM:0, entries:[{id,n,s,t,d:null,m:1,day:null,kind:'normal',legacy:true}], importedLegacy:true}`. `d` bilinmeyen eski mesafede null; `m` badge yeni koşunun **koşu içi tepe multiplier** tam sayısı (skorun ortalaması değildir), metin «TEPE ×10». Değişken çarpanla kazanılmış bir skorun tümünü son çarpanla çarpmış gibi gösterme. Eski kayıtlarda kesin bilinmiyorsa «×1 · ESKİ» kabul varsayımı, açıklama «Eski kayıtta çarpan tutulmuyordu.» Sahip eski x1'leri korur. Geçerli eski tüm satırlar orijinal indekslerinden legacy:{index}:{t}:{s} id ile ithal edilir, aynı isim/skor/zaman ikizleri silinmez. Sadece importedLegacy flag başarılı yeni save sonrası. Raw eski key yedek olarak durur. Migration retry idempotent.

Her finalize append bir kere runId, **entries kırpılmaz**. Top5 bir **görünüm**, score desc/t asc/id asc; sıralamaya yeni normal ve daily skorları dahil, day işaretli. Eski rekor top5 dışına inse arşivde kalır, «TÜM SAYILAR»56px ile erişilir. Storage quota: otomatik geçmiş silmek yok; yeni entry RAM + dışa metin kopyalama yolu ve kayıt uyarısı; ekonomik işlem kaydı için eski skorları silme. bestDistance=max(valid known d), çarpandan bağımsız, sadece kişisel oyun sonu/metre; eksik eski d0 gösterilir «MESAFE BU SÜRÜMDEN İTİBAREN». start/reset mesafeyi sıfırlar, rekoru değil. Score0 bitmiş koşu albüm için sayılır; rekor arşivine de d varsa kaydedilir. Yeni best score > eski best ise mevcut `newRecord` tek, distance ayrı `newDistanceRecord {distance}` (eski havai fişek skor hook'unu çoğaltma).

### Günlük tohum, sınırlar ve eşitlik

Sunucu yok; yerel takvim tarihi, **aynı YYYY-MM-DD etiketini açanlar** aynı course version'da aynı yol/engelleri alır. Farklı saat dilimlerinde farklı yerel günler normaldir. Tarih `getFullYear/getMonth/getDate`, pad2; toISOString UTC kullanılmaz. Hash FNV-1a32 ASCII `orumcek-daily-v1|YYYY-MM-DD`: h=2166136261; her char için h=Math.imul(h ^ charCode,16777619)>>>0; son h seed (0 geçerli). RNG mevcut `createRng(seed)`, yeni kütüphane yok. `CONFIG.seed` global'ini değiştirme; `game.start({course})/restart({course})` run context'ini **_resetRun öncesi** yerleştirir, obstacles.reset bunu ilk üretimde okur. Normal mod mevcut CONFIG.seed/randomSeed. `course={v:1,kind:'daily',day,seed}` run boyunca immutable.

Referans vektör: `orumcek-daily-v1|2026-11-15` → **3068195661** (uint32). Yerel günün biçimi ve prefix tek karakter dahi değişirse v1 paylaşımına aynı parkur denmez.

Üç stream: yol `createRng(seed)`, RoadEvents mevcut seed xor `0x9e3779b9`, curve `createRng((seed ^ 0x85ebca6b)>>>0)`; gündelik curve plan(v) parametresi gerçek hız yerine o plan başlangıç metresindeki `speedAt(s0)` ile üretilir, fixed step d bazlı ve reset'i seed ile açık yapılır. Böylece FPS/jet lookahead virajı değiştirmez. Normal curve Math.random davranışı korunabilir; shared küçük reset/plan API, global Math.random monkeypatch yok. Şehir süsleri gameplay seed'inden draw tüketmez.

Mevcut Venom `nextRow` için aim=player.lane kullanıyor; yalnız stream'i sabitlemek aynı hamleleri vermez. Daily zone başında önceden ayrılmış8 row slotuna plan yazılır: row başına **3 draw**; ilk draw `aim=floor(rng()*3)`, sonraki2 draw mevcut `nextRow(rng,[true,true,true],aim,zone.d)` içinde. Bütün8 slot her zone'da üretilir; süreye sığmayanlar oynatılmaz ama draw sayısı24'tür. `[true,true,true]` warning delta'sını olası üç oyuncu konumunun en kötüsünden hesaplatır; floorW güvenliği azalmaz. Goblin için de aynı daily plan (kind kendi zone salt'ını kullanır); oyuncunun şeridi plan üretimine girmez. Normal mod aim/calm/nearestSafe davranışı aynı kalır. Yalnız kişisel hız nedeniyle gerçek oynatım zamanı ve güç nedeniyle atlanan zone farklı olabilir; statik engel/zone listesi ve zone içindeki ham deadly lane dizisi aynıdır. Bu sınır paylaşımın kişisel güçler cümlesiyle açık edilir.

Günlük hedef **aynı başlangıç yol tanımları ve engel yerleşimleri**; satın alınmış güç/çarpan hakkı korunur. Oyuncu engeli kırabilir/etkin event'i sakin koşul tutmadığı için atlayabilir; sonuç aynı ham engeller demektir, aynı oyun girdisi/başarı demek değildir. Share alt satırı «Çarpan ve güçler kişisel; mesafeyi de karşılaştır.» Önceden var olan güçler yasaklanmaz veya boşaltılmaz. Event **zone** generator eşit; dinamik strike/bomb içeriği oyuncuya bağlı skip/başlama ile RNG drift etmesin diye daily'de `zone.d` tam metre/zone serial salt'ı ile ayrı RNG reset edilir (örn. createRng((seed ^ 0x9e3779b9 ^ Math.imul(zone.serial,0x27d4eb2d))>>>0)); normal aynı kalabilir. Rastgele hamleler zone başında küçük sabit row plan'a alınır; real speed warning/rest uyarlaması güvenliği korur. Hızlar farklıyken zaman çizelgesinin aynı olduğu iddia edilmez.

**Pickup etkisi giderilmeli:** web.js `_placeCartridge` roll'u hep tüketiyor ama full duruma göre chance ve pickupMinGap/lastPickupD değişiyor; bu, sonraki extras/farFromPickup etkileyebilir. Günlük descriptor üretimi bütün extras'ta oyuncu inventory/hero/current power okumadan yapılır: web daily chance mevcut pickupChance, gap config; öteki extras kaynak taraması yapılıp aynı kural. collect'te mevcut limit uygulanır, boşa alınan charge kredi olmaz. Normal modu bozmadan daily context'i ctx'de sabit. Yol/obstacle descriptor imzası 11 kahraman, full/empty charges, jet, farklı FPS/üretim batch'leri için aynı kalmalı; baştan yeni generator yazılmaz. Fairness yol/hareket modeli ve en az0.4s reaksiyon payı aynen korunur; seed beğenilmez diye yeniden hash/retry/difficulty azaltma yok. Her uint32 seed aynı invariant'a tabi, test örneklemi evrensel ispat değildir.

Gün başına sınırsız deneme. `spidey.daily.v1` `{v:1,days:{'YYYY-MM-DD':{courseVersion:1,seed,bestScore:{runId,s,d,m},bestDistance:{runId,s,d,m},finished:0}}}`. İki en iyi ayrı; score eşitlikte daha uzun d, distance eşitlikte daha yüksek s, sonra erken t; top score ve distance farklı koşular olabilir. Tam sayılar doğrulanır; seed tarih hash'ine eşit, yanlış kayıtta sonuçlar silinmeden `legacyDays` arşivine ayrılır; yeni gün slotu yaratılır. Bütün günler korunur, 7/30 gün kırpma yok. Normal kayıtla günlük birbirine karışmaz, eski günlük global rekoru düşüremez. En iyi gösterimi «BUGÜNÜN SKORU / BUGÜNÜN MESAFESİ» etiketli. Kayıt sınırlaması quota'da diğer anahtarlarla aynı.

Midnight: mevcut koşunun day/seed/courseVersion'ı **donuk**; gece00.00 olsa dahi başladığı güne kaydedilir/paylaşılır. Pause/resume tarihi değiştirmez. Menüye dönünce yerel tarih tekrar okunur; BİR DAHA daily koşu yeni güne geçtiyse aynı button metni, üstünde «YENİ GÜN, YENİ PARKUR · 16.11.2026» inline line; tıklama anında yeni tarih, eski güne replay gizli seçeneği yok. Menüden normal OYNA daima normal. Günlük sticker «GÜNÜN PARKURU / 15 KASIM · AYNI YOL!» yellow/ink, rot−3°, min56; çalıştırma72px «BUGÜNÜ KOŞ!» günlük ön panelinde, oyuncu adı validation mevcut. Menü daily tile doğrudan bu paneli açar, normal OYNA davranışı değişmez.

Share native gesture içinde `navigator.share({title:'Örümcek Koşusu · Günün Parkuru',text})`; text tam olarak:

```text
ÖRÜMCEK KOŞUSU · GÜNÜN PARKURU
15.11.2026 · Parkur v1
Aslan: 12.840 puan · 3.720 m · tepe ×10
Aynı yolu koş, sayını yaz!
Çarpan ve güçler kişisel; mesafeyi de karşılaştır.
```

Son **bu koşunun** değerleri; daily best değil. Türkçe binlik nokta, metre integer, tarih DD.MM.YYYY; isim mevcut12 karakter, satır sonları/control temizlenir. URL/image/seed/metin dışı dosya eklenmez. AbortError=>sessiz, başarısız native=>clipboard.writeText dene; clipboard yok/reject=>readonly textarea aynı metin, «METNİ SEÇ»56px select ve «KOPYALAMAK İÇİN BASILI TUT» yardımcı yazı. Başarı «METİN KOPYALANDI!», diğer hata «PAYLAŞIM AÇILMADI. METNİ KOPYALAYABİLİRSİN.» 2500ms polite, skor kaydı etkilenmez. Prototip gerçek share açmaz, metni seçer/kopyalar, açıkça demo der.

## Bütçe: birlikte görünen en kötü nokta

MB ondalık (1,000,000B). Mevcut doğrulanmış hesap bound HARITA/test-skills: **148 call /198.036 üçgen /45.962.574B** doku. Sahip limiti150/250.000/60.000.000B toplam, +60MB serbest ek bütçe değildir.

| Yeni öğe | Ek Three calls | Ek üçgen | Ek WebGL doku MB | Compositor/RAM rezerv MB |
|---|---:|---:|---:|---:|
| Balçık/çene 2 birleşik mesh,47 parça | 2 | 2.284 | 0 | geometri0.300 |
| Diğer closer DOM çizgiler/maske | 0 | 0 | 0 | 0.250 |
| Tek son-kare canvas768×432 + compositor kopyası | 0 | 0 | 0 | 2.654208 |
| Son sayfa/rozetler20 önceden hazır DOM, album20+dialog1 | 0 | 0 | 0 | 2.000 üst sınır rezerv |
| Daily sticker/metin/record list | 0 | 0 | 0 | 0.250 |
| Toplam yeni rezerv | **2** | **2.284** | **0** | **5.454208** (geometri dahil) |
| Aktif şehir + yutma, konservatif eski her şey görünür | **150** | **200.320** | **45.962574** | doku+compositor rezerv **51.116782**; geometri0.300 ayrı |

51.116782=45.962574+5.154208 texture/compositor/UI rezerv; DOM rezerv gerçek texture ölçümü değildir, kabul üst sınırıdır. Son sayfada 3D render durur (background statik), yalnız DOM; gulp ve album aynı anda görünmez. Snapshot anında yalnız normal148 çağrı, ikinci şehir pass yok. No shadow map/dynamic light/material/texture creation during run/per-frame allocation. 150call bound sınırda olduğundan bir ek outline mesh dahi yasak; gerçek GPU/canvas maliyeti cihazda task12'de ölçülmeden bütçe “geçti” denmez. Kod hesabı öneridir, cihaz FPS ölçümü değildir.

## Kayıt anahtarları: toplu uygulama listesi

| Anahtar |11.4 işlemi | Korunan veri / migration |
|---|---|---|
| `spidey.album.v1` | Yeni v1, counter/set union, unlock ve pendingRun | Kanıtlı eski ilerleme ile başlat; paid ledger ile uzlaştır. |
| `spidey.records.v1` | Yeni v1, tüm entry arşivi + bestDistanceM | Eski score satırları bire bir, bilinmeyen d=null,m=1 legacy; top5 yalnız görünüm. |
| `spidey.daily.v1` | Yeni v1, days map, score/distance ayrı best | Her gün korunur, gece yarısı aktif course değişmez; legacyDays yanlış seed/sürüm geçmişini saklar. |
| `orumcek_kosusu_save` | Mevcut nesneye coverPaid/lastRunCreditId eklenir | totalCoins,upgrades,bankedHeroCharge,jetStarts,flashBoosters aynen; eski okuyucu için mevcut şekil korunur. |
| `spidey.scores` | Migration sonrası salt okunur kaynak | Hiç yazma, kesme veya silme; asıl eski5 satır yedek kalır. |
| `spidey.missions` | Mevcut yazıcısı aynı; validated level migration kanıtı | Set/progress/kalıcı çarpan kaybı yok. |
| `spidey.name`, `spidey.skin` | Mevcut UI davranışı aynı | Kapakta ad kullanılır, karakterler açık; format değişmez. |
| `spidey.iron`, `orumcek_kosusu_iron_count` | Mevcut zırh yazıcısı aynı | Stok ve legacy mirror korunur; aktivasyon sayacı ayrı album counter'ıdır. |
| `spidey.gifts`, `spidey.seen.guidance`, `spidey.helpSeen`, `spidey.seen`, ses ayarları |11.4 migration'ı yazmaz |11.2 davranışı ve önceki hediye/rehber talepleri korunur. |

Üç yeni v1 key aynı trust boundary kurallarını uygular: root nesne/v1, finite nonnegative safe integer, whitelist/dedup, null/bozuk alan için yerel default, try/catch; bilinmeyen yüksek sürümü raw koru ve bellekte çalış. Records n12 karakter/control temizliği, t finite nonnegative, m positive integer; invalid entry tek başına ayıklanır, geçerli diğer entry'ler korunur. Daily tarih strict YYYY-MM-DD ve gerçek takvim tarihi (Date round-trip), seed tam hash; sıra dışı ama geçerli eski günler silinmez. Global bestDistance ayrıca album bestDistanceM ile max alır; bir store'daki bilinen ilerleme diğer store'un boşluğunda kaybolmaz.

## Bus sözleşmesi

Mevcut kullanılanlar: start/intro/menu/pause/resume, stumble/crash/caught/gameover, coin/eventReward/eventEnd (clean && !aborted && hits===0), specialOn(mode), ironOn(!quiet ve ironTime>0), missionDone/missionSet, districtEnter (yalnız duyuru; actual visit için yetmez), newRecord. Bunlar yeniden adlandırılmaz, mevcut dinleyiciler korunur.

Ekler: `runClosing {runId,cause,source,position}` bir kez freeze isteği; `runFinalized {runId,result}` bir kez hesap/kalıcılaştırma (son kare sonunda); `lastPageReady {runId}` görsel1500ms/skip sonrası; `coverUnlock {issue,reward,runId}` albüm flag'i yeni olduğunda; `citySight {id:'night'|'snow'|'ferry'|'dragon',lap}` gerçek görünür karede bir kez/lap; `newDistanceRecord {distance,runId}`. gameover detail **ek alanlarla** genişler `{score,coins,distance,cause,runId,multiplierPeak,course}`, eski3 alan aynı. eventHit source dahili argümandır, `crash` detail'a `cause` eklenebilir; `caught` yalnız gerçek venom/venomEvent gulp için (diğer closer'larda eski sesin yanlış GULP tetiklemesi kapatılır, mevcut caught dinleyicileri uyarlanır). Ses hook'ları `venomLunge/venomGoo/venomWrap/jawSnap/gulp/lastPagePanel/coverSlap`; SOUNDS otomatik abonesi nedeniyle aynı anda audio.play+emit çift çağrı yok. Tek bitiş sahibi death-closer; RoadEvents dolly release onu ezmez, close sırasında art temizlenir ama neden silinmez. warmup reset/pause/visibility/restart lifecycle testleri zorunlu.

### Rekor/günlük kaynak ve görünür durum tamamlaması

Rekor `src/ui.js:41` loadScores, `:735` recordScore ve `src/city.js:561` eski ikinci okuyucu birlikte yeni arşiv görünümüne geçer. Hash için mevcut `src/patterns.js:50` createRng kullanılır; seed start/restart `src/game.js:101`/`:108` öncesi sabitlenir; yeni daily fonksiyon bugünkü kaynakta varmış gibi file:line uydurulmaz. Seed formülü yukarıdaki FNV-1a32'dir. Fair record paleti krem#fdf7e6/ink#0d0d14/yellow#ffd23a, yeni rekor red#e0262c; record art tek28px ink konturlu yıldız+TEPE ×N badge, eski kayıtta gri#bdb8ac. Daily art takvim kapağı#19 ile aynı #275b8f/#ffd23a/#fdf7e6, sticker rot−3°, yeni gün etiketi aynı hedef kutusunda14/18px.

Günlük prototipte «TÜM SAYILAR» arşivi yeni+eski satırları, score ve distance'ın farklı en iyi koşularını, «×1 · ESKİ» açıklamasını; durum seçimi kayıt hatası/migration ve gece yarısını gösterir. Midnight demo aktif koşunun15.11.2026 share metnini korur; sonraki start16.11.2026 seçer. Kesin yeni-gün satırı «YENİ GÜN, YENİ PARKUR · 16.11.2026», tarih16'ya dönmeden önceki aktif-sonuç etiketi «BU KOŞU: 15.11.2026». Archive/migration/storage demo fixture'ı kalıcı kayda yazmaz. Albüm prototip durumları «BASILDI · ÖDÜL KAYDI BEKLİYOR», «ESKİ SAYILAR BULUNDU!», «KAYIT CİHAZA YAZILAMADI.» metinlerini gösterir; claim/ödül gerçek yazıcısı yalnız gelecekte task3'tür.

## R · Yön revizyonu (R1–R10) — 16.11.2026, bağlayıcı

Yönetici incelemesi sonrası değişiklikler. Bu bölümdeki değer yukarıdaki eski değerle çelişirse **bu bölüm kazanır**. Tetik mantığı, kayıt biçimi, adil rekor, günlük tohum, son sayfa yerleşimi ve beş beat'lik yutma yapısı (1500 ms, skip 250 ms sonra) aynen kalır. Kod `src/config.js` `deathClose`/`results`/`album` altındaki adlarla aynı sayıları taşır.

| # | Kapsam | Kesin değerler |
|---|---|---|
| R1 | Albüm kartı ölçüsü (hata düzeltmesi) | Kart yüksekliği içerikten hesaplanmaz, satır sabit: 390 portre `grid-auto-rows:305px`, kart 177×305, art 177×236 (padding4 → çizim169×228), 5px ara, bilgi64. 360 portre 285px, art162×216, bilgi64. 844×390 yatay 4 kolon196px, satır213px, art90×120 ortada, bilgi88. Satır arası gap12; kart üst üste binmez: kart[i+kolon].top ≥ kart[i].bottom+12. Kanıt ölçümle: prototipte `stage114Fixture.measureAlbum()` gerçek `getBoundingClientRect`/`offsetHeight` ile her kartı ölçer ve tarayıcıda assert eder; oyunda aynı sabit satır CSS'i + tarayıcı ölçümü. |
| R2 | B3 koza konuşma balonu (yalnız venom/venomEvent) | 640 ms'de açılır, 780'de (çeneler başlarken) **anında** gizlenir. Metin `finishedRunsBefore % 3`: 0 «İMDAT!», 1 «YİNE Mİ?!», 2 «HOP HOP!». Krem #fdf7e6, 4px #0d0d14 kenar, kuyruk koza yönünde (sol-alt), −4°, Bangers24, kutu104×52 (genişlik≤360'ta96×48). Pop 640–700: scale .6→1.08 (ilk40ms) →1 (son20ms), cubic-bezier(.2,1.2,.4,1). Çapa: koza tepesinin dünya noktası (hero.x, floor+H+.30, hero.z) kameradan projekte edilir; balonun sol-alt köşesi bu noktanın 12px sağı / 6px üstü; kutu ekranda [12, w−12]×[12, h−12] içine kenetlenir. 11 karakter × 390×844/360×740/844×390 için kutu ekran içinde assert. Havuz: yüklemede 1 div + 1 svg kuyruk, 3D maliyet0. Reduced: wrap still (220–380) boyunca sabit, pop yok. |
| R3 | B3 canlı koza | 580–640/640–700/700–760 üç çırpınmada u∈[0,1], k=sin(πu): koza **ve** sarılan 6 dokunaç grubu x/z ölçeği 1+.08k, y 1−.04k (hero ekseni etrafında). Yeni parça yok. Reduced: yok. |
| R4 | B4 gerçek Venom sırıtışı | 24 prizma ve üçgen sayısı aynı. Çene başına 12 diş boy çarpanı `1,.62,.86,.5,.92,.7,1,.58,.88,.66,.95,.54` × .10 ekran yüksekliği; üst sıra soldan sağa bu sıra, alt sıra ters. Her diş ucu ekran merkezine doğru taban genişliğinin .30'u kadar eğik. Dil aynı 6 segment şerit: 780–840 alt çeneden .22 ekran yüksekliği uzar, ucu x=.30W'de; **840–1000 yalama**: uç x .30W→.70W smooth, uç y sin(πu)·.04 ekran yüksekliği kavisle yükselir, son iki segment en çok 35° kıvrılır; 1000–1080 smooth geri çekilir (uzunluk0). İki beyaz göz yüksekliği 1000–1080 smooth .12→.07 (kısılma). Toplam 47 parça / 2284 üçgen. |
| R5 | B5 sözcük | Harf harf: harf i (0..) başlangıcı 1200+12·i ms, her harf aynı pop .78→1.04→1, 60ms, cubic-bezier(.2,1.2,.4,1). GULP! = 5 harf (G,U,L,P,!). Aynı kural diğer nedenlerin D5 sözcüğüne de uygulanır (R10). Havuz 6 span (en uzun KORNA!). Shake/hold/fade kapsayıcıda aynı. Reduced: stagger ve pop yok. |
| R6 | Son sayfa GEĞİRK! (yalnız venom/venomEvent) | Sayfa açılışından S=420ms sonra sebep sözcüğünün altına «GEĞİRK!» etiketi: 92×32, +7°, #ffd23a, 3px ink, Bangers20, scale1.3→1 120ms cubic-bezier(.2,1.2,.4,1). Konum (sol,üst): 390×844 (268,143); 360×740 (238,141); 844×390 (228,143). Ses `burp`: sine95→60Hz, 140ms, gain.10, mute'a uyar, S=420 (reduced 100). BİR DAHA! ilk kareden etkin, etiket hiçbir şeyi geciktirmez. Diğer nedenlerde0. Reduced: S=100'de ölçeksiz görünür. |
| R7 | Kapak senin kahramanın | `spidey.album.v1` yeni whitelist alan `heroes:{issue: skin}`; issue 1..20, skin 11 id; eksik/bozuk → spider. Koşuda açılan kapak o koşunun kahramanı; menüde/göçte açılan kapak o andaki seçili kahraman. Maskot o kahraman: renkler 11.2 token renkleri (`ui.css` skin-ico): spider #d3202f, kitty #fff, gwen #fff baş/#ec2f93 gövde, miles #0d0f19, raimi #d3202f, mcu #e23636, ironman #f2b705, panther #2b2d42, batman #1c1c24, cap #1d4ed8, hulk #3f8f2f; + en çok 3 path'lik TEK ayırt edici şekil (aşağıdaki tablo); aksesuar renkleri mevcut kapak paletinden (#e0262c, #6846a4, #bde8ff, #c4d0ff, #fdf7e6). Detayda «KAHRAMAN: {AD}» (11.2 token data-name). Kilitli kapak gri jenerik silüet. Son sayfa mini kapağı aynı çizim. Eski kayıt bütün açık kapaklarıyla yüklenir. |
| R8 | Dört kompozisyon | Masthead, #N rozeti, başlık bandı, slogan, ödül etiketi her kapakta aynı yerde. İç panel 272×220: **A** ışınlar + ortada kahraman (1,5,9,16); **B** geniş sahne, ufuk y286 (ink3 çizgi, altı vurgu %35), ışın yok, kahraman scale.42 dx+70 dy+62 sağ alt üçte birde (2,3,4,6,17,18); **C** paneli dolduran dev sözcük/sayı (Bangers110, ink6, baseline280; uzun sözcük textLength≤256) ve alt kenardan bakan kahraman scale.9 dy+118 (8,12,13,20); **D** çapraz iki renk: `M14 111 L286 331 L14 331Z` üçüncü renk + ink4 çapraz; kahraman sol-alt scale.6 dx−70 dy+45, motif sağ-üst translate(62,−38) scale.6 (7,10,11,14,15,19). Palet/motif/başlık/slogan/hook/şart/ödül aynı. Başlık: tek satır baseline92 font24; iki satır font20 baseline81/101; her satır `textLength≤260` ile bandı asla taşmaz (#5 düzeltmesi). |
| R9 | Günlük panel = Daily Bugle ön sayfası | Küçük masthead «DAILY BUGLE» (11.3 billboard adı), manşet «GÜNÜN PARKURU», tarih yazıyla «16 KASIM 2026» (tr ay adları büyük harf), alt manşet `HEADLINES.generic[gün % 10][1]` ({N} = oyuncu adı, büyük harf); gün = yerel tarih `Date.UTC(y,m,d)/86400000`. Krem kağıt, ink3, masthead altında çift çizgi. 72px BUGÜNÜ KOŞ!, skor/mesafe ve tüm günlük kuralları aynı. |
| R10 | Diğer 10 kapanış | Yalnız havuzlu DOM ile zenginleşir; 1500/250/reduced800 kuralları aynı, yeni 3D parça0. Kararlar ilerleme dosyasında. |

R7 ayırt edici şekiller (300×400 kapak koordinatı, maskot transform'u içinde; her biri ≤3 path, ink3):

| Kahraman | Gövde/baş | Gözler | Ayırt edici şekil |
|---|---|---|---|
| spider | #d3202f | büyük beyaz damla, ink3 | — (renk+göz) |
| raimi | #d3202f | gümüş #c4d0ff yuvarlak mercek, ink4 | — |
| mcu | #e23636 | ince eğik beyaz yarık | — |
| gwen | baş #fff, gövde #ec2f93 | beyaz orta badem | — |
| miles | #0d0f19 + krem hale | keskin beyaz | — |
| kitty | #fff | küçük ink oval | kulaklar (1 path) + kırmızı #e0262c fiyonk (1 path) |
| batman | #1c1c24 | beyaz yarık | sivri kulaklar (1 path) |
| hulk | #3f8f2f | ink küçük | geniş omuz gövde (1 path) + yırtık mor #6846a4 şort (1 path) |
| cap | #1d4ed8 | beyaz | göğüste krem 5 köşe yıldız (1 path) |
| ironman | #f2b705 | beyaz | göğüs ışığı #bde8ff daire (1 path) |
| panther | #2b2d42 | beyaz | yuvarlak kulaklar (1 path) + gümüş #c4d0ff kolye (1 path) |

## G · Her ölüm Venom'a (sahip geri bildirimi, 16.11.2026, bağlayıcı)

Sahip «TAK! deyip ekran kapanıyor, Venom yok» dedi: oyunda Venom her ölümde kovalayandır. Bu bölüm A'daki «yalnız venom/venomEvent yutar» kararının ve D1–D5 diğer-neden kapanışının **yerine** geçer.

| Konu | Kesin değer |
|---|---|
| Sıra | venom/venomEvent: B1–B5 0–1500 ms (değişmedi). Diğer 10 neden: **neden beat'i 0–300 ms**, ardından B1–B5 300–1800 ms (R2–R5 dahil, bütün saatler +300). |
| Neden beat'i | Koşu donar (timeScale 1→0, 0–120 lineer). Neden sözcüğü (TAK!/KORNA!/PAT!/TOK!/HOP?/DİNG!/DONK!/POF!; unknown PAT!) isabet noktasında (hero L + .25H yukarı, .8 m ileri, ekrana projekte, kenardan 72/52 px içeride) mevcut pop eğrisiyle, ölçek .62, son 60 ms'de solar. Nedenin mevcut çarpma çizgileri (C.gags parça sayısı) aynı noktada. Kamera C0'dan L'ye doğru .30 m tekme, sin(πt/300), 300'de C0'a döner. Kahraman D2 satırındaki geri tepme (konum/pitch/yaw) sin(πt/300) ile 150'de tepe, 300'de sıfır. Ses: nedenin mevcut kancası (horn/tap/fall/ding; tren/vagon/bariyer/bomba çarpışma sesi zaten çaldı) 0 ms'de, sonra beş yutma kancası +300. |
| Gap | Kahraman 0–300 ms'de çukura .6 m iner, B1 (300–480) içinde dokunaçlarla çukur kenarına çekilir; yutma yol seviyesinde, kahraman kadrajın ortasında. |
| Venom'un gelişi | B1 lunge'u kahramanın arkasında değil yanında biter (.55W, kamera tarafının tersi): koşu kamerasından kahramanı örtmez. |
| Reduced | Neden sözcüğü 0–150 ms sabit (pop yok), sonra 800 ms yutma cross-fade'i: toplam 950 ms; sarsıntı/kamera hareketi yok. |
| Geçiş | 250 ms'den sonra taze dokunuş → 80 ms siyah → son sayfa; pause/hidden/pagehide hemen son sayfa (neden beat'i dahil). |
| Son sayfa | Gerçek neden ve üç anlatı satırı aynen (tren: «TRENİN ACİLESİ VARMIŞ…»). GEĞİRK! etiketi ve burp sesi **her ölümde**. |
| Kapak #20 | YUTULDUN! yalnız venom/venomEvent'i sayar (değişmedi). |
| Havuz/bütçe | 47 parça, 2 mesh, 2284 üçgen, 150 çağrı / 200.320 üçgen / 45,96 MB aynı. Çeneler ışıksız mesh'e taşındı (koyu gri parlama bandı yüzünden): siyah 2008 + renkli 276. Tek koşu kredisi aynı. |
| Kaldırılan | D2/D3 kahraman yolu, D kamera Δ'ları ve D4 dört mürekkep kenarı artık oynatılmaz (kenarlar havuzda kalır, opaklık 0). |
