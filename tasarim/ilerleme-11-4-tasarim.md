# 11.4 tasarım ilerlemesi

15 Kasım 2026 · Codex · **Tasarım bitti, sahip onayı bekliyor.** Bu kayıt tasarım teslimini gösterir; oyun uygulamasının tamamlandığı anlamına gelmez.

## Completeness pass · 15 Kasım 2026 · session d7b6fbc3a8b04a554aa08ad8

Bu oturum yalnız `11-4-*.md`, dört `proto/11-4-*.html`, mevcut ortak `11-4-proto.js/css` ve bu ilerleme dosyasına yazdı. Oyun koduna, diğer tasarımlara, `11-4-check.mjs` dosyasına veya git durumuna yazmadı; git komutu/subagent/server/background job başlatmadı. Aşağıdaki yeni sözleşme önceki turdaki 700ms/40parça/1344tri ve pause-clock kararlarının yerine geçer. Oyun uygulaması hâlâ gelecekteki12 görevdir.

### Eksik olup eklenenler

- Venom catch/event ikinci hit/fallback ve diğer ölüm yollarının kesin `file:line` endeksi; special/armor aynı-frame expiry sırası ve kapanış rig'ini yazan eski update'lerin bloke edilmesi.
- İsimli B1–B5, gerçek timeScale ramp, ayrı lunge/erime, ölçüyle ölçeklenen goo,6spiral,±25°arm/3×60ms mücadele;2jaw/24prizma diş/2göz/dil/4salya/vignette ve bütün hex/ms/easing/boyutlar.
- Gerçek run camera C0, her beat metre/look/FOV, portre/yatay fit formülü;11 gerçek idle bbox ölçümü ve mevcut MenuView helper'ı. Özel güç ölçeği/armor kolları için union kuralı.
- 250ms dokunuş kilidi/80ms siyah geçiş; pause/arka plan/pagehide doğrudan son sayfa;800ms reduced cross-fade;ses hook'ları ve bütün çıkışlarda pool/camera/rig cleanup assert'leri.
- Her diğer10cause için ayrı1500ms beat/gag/parts/camera/sound/cost/reduced/skip sözleşmesi; venomEvent ayrı kısa gag yerine aynı tam yutma.
- Son sayfanın bütün alt kutuları üç ekran için x/y/w/h, badge start→end fill,36Türkçe anlatı,4hedef dalı,empty/multi/fallback/error/migration durumları ve ek kapak pulları.
-20kapak için kaynak-satır/progress-template endeksi;adil rekor ve günlük görsel durumları,midnight eski sonuç/yeni start ayrımı;task7 sequence/camera/skip ve task8 models/pool ayrı;dosyanın sonunda48satırlı Completeness checklist.

### Bilerek değişen kararlar ve gerekçe

| Karar | Son değer / neden daha iyi |
|---|---|
| Önceki erimeyle başlayan tempo | B1 0–180 lunge+freeze, B2 180–400 goo, B3 400–780 wrap, B4 780–1200 jaw, B5 1200–1500 word. İstenen beş hareket birbirinden okunur; toplam bekleme artmaz. |
| Venom event ayrı ŞLAP gag'i | Aynı B1–B5; ŞLAP son sayfa sözcüğü olarak kalır. Her Venom yakalaması eksiksiz yutma gösterir, ikinci bakım akışı yok. |
|40parça/1344tri | **47parça/2284tri/2call**. Eksik2göz+1dil+4salya eklendi;6dokunaç mevcut16×8TubeShape ile248tri/tane, önceki8×6yaklaşım yerine gerçek geometry reuse. Artış940tri, toplam200320 hâlâ250000altında; üçüncü mesh yok. |
|700ms reduced / pause-hidden saati durdurma | **800ms**, yalnız still cross-fade;pause/hidden hemen son sayfa. Sahibin açık kuralı; geri dönünce tekrar bekletmez. |
| Her yeni tap geçsin | **T<250ms ignored;T>=250ms80msfade**. Ölümü başlatan parmak bırakışı skip değildir; erken tap kuyruğu yok. |
| Hulk en büyük / Kitty en küçük varsayımı | Gerçek ölçüm HulkW1.3765m (en geniş),KittyH1.7531m (en yüksek),minimumWspider1.1092m. Kitty'yi yapay küçültmek yerine kulak kapsamı korunur;ikisi de zorunlu kontrol,spider ilave minimum-width assert. Bu kaynakla uyuşmayan tek varsayım bilinçli düzeltilmiştir. |
| Kapak #1 İLK16px/#2 km18px | İkisi24px;162px kartta12.32px okunabilirliğini korur. Art koordinatları,diğer milestone hero transform'ları ve kontur kalınlıkları proto ile eşleştirildi;ödül/palet/şart değişmedi. |
| Prototip tıkla-replay ve sabit sonuç | Gerçek1500/800ms finite clock,>=250skip,80fade,Hulk/Kitty,landscape,motion,cause/copy ve pause/hidden kontrolleri;sonunda aynı son sayfa. Replay ayrı düğmede. |

### Son beat tablosu

| Beat | ms | Ana hareket |
|---|---|---|
| B1 | 0–180 | Run freeze(timeScale1→0 ilk120ms),Venom lunge,kamera başlar |
| B2 | 180–400 | Wobble/scale ile erime,goo radius.25W→1.10W |
| B3 | 400–780 |6spiral ayak→göğüs,koza,3×60ms±25°arm struggle |
| B4 | 780–1200 |2jaw/24teeth/2eyes/tongue/4saliva,kamera içeri,iris kapanır |
| B5 | 1200–1500 | Siyah,GULP72px+4pxink+20uç yıldız,pop60/shake90/hold120/fade120→son sayfa |

Reduced sınırları0/100/220/380/560/800ms. Normal toplam1500ms,reduced800ms;skip kabulünden sonra80ms,background/pause bekleme0.

### Son maliyet

| Ölçü | Ek / kapanış | Konservatif yeni worst | Limit |
|---|---:|---:|---:|
| Draw calls |2 |150 |150 (ek hedef<=12) |
| Üçgen |2284 |200320 |250000 (ek hedef<=15000) |
| WebGL texture MB (ondalık) |0 |45.962574 |60 (ek hedef<=1) |
| Geometri/çalışma rezerv MB |.300 |Mevcut üstüne.300 |Ayrı RAM rezervi |
| UI/canvas/compositor rezerv MB |5.154208 |Doku+UI51.116782 |60 texture sınırının cihaz karşılığı henüz ölçülmedi |

Geometri dahil yeni toplam rezerv5.454208MB;doku+UI+ek geometri51.416782MB. Bu bütün renderer RAM'inin ölçümü değildir. Diğer closer'lar0call/0tri/0texture ekler,konservatif148/198036/45.962574MB; snapshot normal tek148callframe'den kopya,ikinci render yok.

### Bu oturumun doğrulaması

- Gerçek Three model constructor'ları ve `MenuView.constructor` ile11idle bbox ölçüldü;canvas mock yalnız model texture init'i içindir. Değerler ana tasarım tablosunda. Gerçek ekranda animasyon/armor union ölçülmüş sayılmaz.
- `node --check tasarim/proto/11-4-proto.js`: geçti.
- Mevcut11-4checker **dosyaya yazmadan bellekte** çalıştırıldı: eski `now<1200` sınırı `now<2600`,eski static1344/199380 hesabı2284/200320 olarak uyarlandı. Dört sayfa markup/link/UTF-8,CSS denge,20coverrecipe,53eski handler kontrolü,11.2shared runtime geçti. Diskteki eski checker hâlâ1200ms'lik varsayım taşır;doğrudan çalıştırılması yeni1500msautoplay'i tamamlanmamış sayabilir. İzin verilen dosya kapsamı dışında olduğu için değiştirilmedi.
- Aynı DOM mock'a bellekte ek assert'ler: B1–B5 tüm başlangıç/bitiş sınırları;249ignored/250accepted/79msnotyet/80msdone;1499/1500ve799/800;pause/hidden;Hulk→Kitty→Hulk gerçekW;pagehide pendingRAF0;12neden×3copy;10last-page state;album pending/error/migration;midnight next-start16/active-share15. Hepsi geçti. Ses/gerçekstorage/oyun çalıştırılmadı.
- UTF-8 bozuk sözcük taraması,FNVreferans3068195661,47parça/2284tri/150call/200320toplam aritmetik assert'leri geçti.
- `node tasarim/proto/11-2-check.mjs`: geçti;altı eski prototip değiştirilmedi.
- Tarayıcı envanteri `browser access host unavailable`;sekme veya server açılmadı. Native kişisel Edge sekmelerine dokunulmadı. Gerçek screenshot/font/layout/iPhone safe alanları/snapshot8ms/GPU/ısı görülmedi. SVG prototip2D temsilidir,3D/cost ölçümünün yerine geçmez. Bütün finite Node komutları bitti;bu oturumdan arka plan işi yok.

### Açık kalanlar

Tasarımda sayısız/kararsız bırakılmış gulp parçası yok. Uygulamaya kalan ölçümler:11rig'in aktif özel güç/armor/sweptarms kapsamı;gerçek portre/yatay font ve safe-area render;768×432copy8ms;150callbudget cihaz/GPU/20dakika ısı. Kitty'nin en küçük olmadığı kaynakla çözüldü. Günlük seed/migration/fairness mevcut belgelerde sözleşme,oyun uygulaması veya canlı save testi değildir.

### Bu oturumun Beyin receipt'i

VerilenPython ilecontext ve receipt denendi;ikisi de işlem başlamadan Windows **Access is denied** verdi. Session `d7b6fbc3a8b04a554aa08ad8`,event-id `spidermanoyun-114-completeness-20261115-01`;**gönderilemedi**. Context okunamadığı için vault kaynağına dair iddia/ref uydurulmadı veya proje dosyası vault'a kopyalanmadı. Yetki yükseltme denenmedi.

## Önceki tasarım turunun kaydı

- YOL-HARITASI §3.5/§4, HARITA,11.2 görev/anlatı belgeleri ve onaylı HTML/CSS/JS örnekleri okundu. Kod yalnız ölüm, event, ekonomi, şehir görünürlüğü, save ve seed kararları için incelendi. `getShape` ve PatternGenerator tür listesi dahil bütün gerçek ölüm yolları tarandı: araba dahil12 neden,36 Türkçe kısa anlatı.
- [Ana tasarım](11-4-bir-kosu-daha.md):1500ms yutma ve diğer kapanışlar, son kare kopyası, mobil son sayfa, albüm, kayıt/migration, rekor arşivi, günlük parkur, bus ve bütçe.
- [Kapak kataloğu](11-4-kapaklar.md):20 kapağın tamamı korundu. Her biri için gerçek hook, şart, ilerleme, ödül, hex palet ve300×400 kod çizimi verildi. Toplam ödül4300 altın, bir defalık.
- [Görev listesi](11-4-gorevler.md):12 sıralı uygulama görevi; dosyalar, sayılar, copy, mevcut testlere eklenecek asserts, yedi komutlu kontrol kapısı, Director decisions ve Default sütunlu fallback tablosu.
- Dört prototip: [yutma](proto/11-4-yutma.html), [son sayfa](proto/11-4-son-sayfa.html), [albüm](proto/11-4-album.html), [günlük](proto/11-4-gunluk.html). Eski11-2-proto.css/js linklenir; kopyalanmadı veya değiştirilmedi. Yeni ortak11-4 CSS/JS,20 gerçek çizim reçetesi ve küçük checker yalnız tasarim/proto altındadır. Görsel dosyası, yeni kütüphane ve oyun import'u yok.
- Albümde7 açık,13 kilitli örnek var. Bütün20 motif çiziliyor, kilitli olanlar silüet; detay native dialog ile açılır. Daily prototipi gerçek paylaşım penceresi açmaz, kopyalama/seçme fallback'ini gösterir. Örnek tarih sabittir.
- YOL-HARITASI'nda yalnız durum tablosunun11.4 satırları güncellendi. Main dalında src/,index.html,ui.css,tools/ değişmedi. Commit veya git state değişikliği yapılmadı; subagent, sunucu veya arka plan işi başlatılmadı.

## Kendi kararlarım ve gerekçeleri

Ürün sahibinin değiştirebileceği tercihler görev belgesinin Director decisions tablosunda da tek tek listelidir. Burada seçimlerin gerekçesi tutulur.

| Karar | Gerekçe |
|---|---|
| Ölüm nedenini ilk gerçek öldürücü vuruşta mühürlemek | Chaser bugün hit parametresini kaybediyor ve tüm ön çarpışmaları aynı catch akışına sokuyor. Sonradan gelen Venom tren sebebini değiştirmemeli. |
| Araba için ayrı KORNA kapanışı | carShape kaput/kabin/bagaj çarpışmasını gerçekten içeriyor; araba bilinmeyen sebep veya tren olarak etiketlenmemeli. |
| Bombayı/event vuruşunu source ile taşımak | eventHit bir yan sendeleme; tek başına ölüm değil. Affedilen darbeye ölüm animasyonu oynatılmamalı. |
| Yutmayı yalnız venom/venomEvent için saymak | Eski Chaser her ölümde caught üretebiliyor. Tren/bomba #20 sayacını yanlış artırmamalı. |
|1500ms toplam kapanış ve700ms reduced motion | Eski yaklaşma/lunge/afterCaught/750ms UI beklemesinin üstüne ek bekleme koymadan yeniden koşmaya geçmek. |
|40 parça,2 birleşik mesh,1344 üçgen | Mevcut148 çağrının üstünde yalnız2 çağrı boşluk var; ayrı tüp ve outline mesh'leri bu bütçeyi aşar. |
|11 modelin bounds'unu yüklemede saklamak | Pelerin, kulak ve ek kolları kapsarken her rig için ayrı animasyon yazmamak. |
| Normal ölüm render'ından768×432 canvas kopyası | İkinci şehir pass'ı çizim maliyetini ikiye katlar. Aynı işte drawImage kopyası yeni WebGL dokusu gerektirmez.8ms üstünde512×288 fallback'i var. |
| Safe alan + sabit büyük eylemler + orta gövde scroll | Kısa ve yatay ekranlarda okunabilir metin ve72/56px hedefleri korumak. |
| Görev80%→kapak75%→rekor hedef sırası | Bitmek üzere olan somut işi önce göstererek tekrar koşmaya yakın bir gerekçe vermek. |
| Kapak anını1120ms'de göstermek, CTA'yı baştan açmak | Rozetlerden sonra kısa bir kutlama; görsel seyretmek yeniden başlamanın şartı değil. |
|20 kapağı korumak | Hepsi mevcut state/event veya gerçek sahne görünürlüğünden ölçülebiliyor. Yeni citySight adapter'ı gerekir; yeni sahne icat edilmez. |
| Geceyi3700m Neon, karı üçüncü turdaki gerçek görünür kare saymak | Tünelin night etiketi3340m'de; bölge duyurusu60m erken;16200m'de kar yoğunluğu0. Bunlar tek başına “gördün” kanıtı değil. |
| Ejderha için festival şartı koymamak | city-dragon mevcut seed penceresinde her turda dans ediyor. Çift tur festival süsü farklı bir koşul. |
| Temiz2km'yi koşunun ilk2km'si olarak almak | Sendeleme sonrası temiz seri yerine bir koşunun başlangıcından temiz başarıyı anlatmak. Bu tercih sahibi tarafından değiştirilebilir. |
| Zırhta yalnız gerçek Iron Spider aktivasyonunu saymak | Iron Man aynı ses olayını quiet olarak üretiyor; ses kancası başarı sayacını şişirmemeli. |
| Ödülleri13×100+4×250+2×500+1000=4300 yapmak | Erken ekonomi zaten hızlı. İlk1km200 ek altın, yüksek ödül uzun hedefe; tekrar ödülü0. Her kapak yine altın verir. |
| Albümü ücretsiz tutup markete bağlamak | Yeni zorunlu coin sink, karakter kilidi veya kapak satın alma sistemi icat etmemek. |
| Ödül paid ledger'ını cüzdan JSON'una eklemek | Coin artışı ve paid bayrağı tek atomik yazıda olmalı. İki anahtar arasında kesinti altın kaybı veya çift ödeme yaratmamalı. |
| Eski skor puanından mesafe çıkarmamak | Skor coin ve değişken çarpan içeriyor. Kanıt yoksa eski mesafe null; eski rekor olduğu gibi korunur. |
| Rekor arşivini kesmemek, top5'i görünüm yapmak | Sahip eski rekorların silinmesini yasakladı. Eski spidey.scores anahtarı da salt okunur kalır. |
| Çarpan rozetinde tepe değeri kullanmak | Koşu sırasında çarpan değişiyor; son değer skorun tamamını açıklamaz. Legacy x1 varsayımı açıkça etiketlenir. |
| Yerel tarih + FNV-1a32 + Parkurv1 | Sunucusuz, aynı tarih etiketini açanlar aynı tohumda buluşur; saat dilimi farkı saklanmaz. |
| Curve için ayrı RNG ve mesafe temelli plan | Bugünkü curve Math.random ve gerçek hız kullanıyor. Yalnız obstacle seed'ini sabitlemek aynı yolu vermiyor. |
| Günlük extras'ı inventory'den bağımsız üretmek | Web cartridge full/empty şansı ve lastPickupD sonraki descriptor'ları etkileyebilir. Aynı ham yol için state bağımlılığı kaldırılmalı. |
| Event için zone bazında alt tohum | Bir zone kişisel güç nedeniyle atlanınca sonraki zone'un rastgele dizisi kaymamalı. Güvenlik ve calm kuralı korunur. |
| Daily hamle aim'ini oyuncu şeridinden ayırmak | Kaynak nextRow bugün player.lane'e nişan alıyor. Daily'de8 slot/24 draw sabit plan, üç konumun en kötü delta'sından warning ile aynı lane dizisi ve güvenlik birlikte korunur. |
| Günlükte kazanılmış güç ve seviyeleri açık tutmak | Sahip kazanılmış hakların korunmasını istedi. Aynı yolun eşit inventory anlamına gelmediği paylaşım metninde açıklanır. |
| Gece yarısında aktif koşunun gününü değiştirmemek | Koşunun rotası ve kayıt günü ortasında değişmez; yeni start tıklaması yeni tarihi alır. |
| Beş satır text share, native→clipboard→select | Sunucu veya görsel dosya üretmeden telefonda karşılaştırma; paylaşımı iptal etmek sessiz kalır. |
| Thumbnail'da okunamayacak yazıları gizlemek | Portrede art yazısı en az12.32px.90px yatay ve70px minyatürde yazılar dış bilgi alanına taşınır; büyütülmüş kapakta tamamı görünür. |
| Her kapakta ayrı palet ve tek tanınır motif | Renk ve sahne seçimleri kapak kataloğunda satır satırdır; her biri başarının görülen nesnesini veya sayısını kapağa taşır. Ortak masthead, oyuncu adı ve fiyat köşesi albümü bir seri gibi birleştirir. |
| Yeni dependency-free DOM mock checker | Tarayıcı host'u ulaşılamadı. Mevcut11.2 kontrolü gibi tekrar çalıştırılabilir kontrol yapılır; ekran/GPU doğrulaması diye sunulmaz. |

## Açık sorular ve uygulamaya kalanlar

1. Sahip önce GULP temposu, son sayfa/album görünümü, erken100 altın katmanı ve günlükte kişisel güçlerin açık kalması kararına bakmalı.
2. iPhone11 safe alanları, gerçek font metrikleri, snapshot8ms eşiği, GPU/bellek ve20 dakika ısınma görülmedi.150 çağrı sınırında üçüncü yeni mesh için yer yok.
3.3D kozanın bütün11 rig'i örtmesi task8'de gerçek ekranda ölçülmeli;2D storyboard bunu kanıtlamaz.
4. Task6 bütün addExtra callback'lerini taramalı. Daily descriptor eşitliği ve fairness geçmeden tile açılmaz. Örneklem testi bütün uint32 tohumlar için evrensel ispat sayılmaz.
5. Kalıcı depolama engelliyse oturum belleği ve uyarı kullanılır; eski kayıt silinmez. Gerçekte saklanamayan verinin kalıcılığı vaat edilmez.
6. Telefon görsel onayı sahibin adımıdır. Tarayıcı host'u kullanılamadığı için kişisel sekmelere dokunulmadı; preview server veya arka plan işi bırakılmadı.

## Doğrulama kaydı

- `node tasarim/proto/11-4-check.mjs`: **GEÇTİ.** Dört sayfa markup/link/UTF-8,20 çizim tarifi,55 etkileşim, eski ve yeni gerçek JS'in aynı DOM mock'unda çalışması; console assert/error yok. Storage/network/game import yok. Son kare/call/triangle/layout aritmetiği ve12 görev/yedi komut varlığı denetlendi.
- `node tasarim/proto/11-2-check.mjs`: **GEÇTİ.** Eski altı prototipin statik kontrolleri korunuyor.
- `git diff --name-only`: yalnız izlenen `tasarim/YOL-HARITASI.md`; yeni dosyalar da yalnız tasarim/ altında. `git branch --show-current`: main. State değiştiren git komutu çalıştırılmadı.
- Tarayıcı envanteri: **browser access host unavailable**. Gerçek browser console, font/görünüş ve iPhone/GPU ölçümü yapılmadı. DOM mock bu ölçümlerin yerine geçmez.
- Yedi oyun gate'i bu turda çalıştırılmadı; oyun koduna müdahale yok. Görev belgesinde sonraki uygulayıcının her görev sonrası kapısı olarak yazıldı.

## Beyin receipt

Session `4fe2b80a6ea40532987b7263`. Verilen Python ile context lookup ve tasarım sonucu receipt gönderimi denendi. İkisinde de Windows **Access is denied** hatasıyla Python başlatılamadı. Receipt event-id: `spidermanoyun-114-design-20261115-review`. **Gönderilemedi**; başarılı kayıt olarak sunulmaz. Yükseltme politikası never olduğundan tekrar izin istenmedi veya kısıt aşılmadı. Vault'a proje dosyası/transcript kopyalanmadı.

## Prototipleri açma

Bilgisayarda HTML dosyasını çift tıkla; build veya module server gerekmez. Telefonda mevcut izinli host üzerinden `tasarim/proto/11-4-yutma.html`, `11-4-son-sayfa.html`, `11-4-album.html`, `11-4-gunluk.html` yollarını aç. Yeni sunucu/publish başlatılmadı. Aktarılırsa11-4 HTML/CSS/JS yanında mevcut11-2-proto.css/js ve../../ui.css aynı dizin yapısında bulunmalı. Font interneti yoksa fallback kullanılır. Yatay önizleme844px geniştir; dar telefonda yana kaydır veya telefonu çevir. Her sayfada hareket azaltma düğmesi vardır.

Son kontrol eki:24dişin tamamı,portre84.4px/yatay39px tooth-height projeksiyonu,beş beat sınırı,reduced çene pozu sabitliği ve pagehide0RAF yeniden geçti;dört sayfanın statik/runtime kontrolü veJS syntax exit0. Bu ekten sonra prototip kodu değiştirilmedi. PowerShell `Get-Job` envanteri ScheduledJobs dizini için erişim reddi verdi;başka oturumların işleri hakkında sonuç çıkarılmadı. Bu oturum job/server/sekme yaratmadı;çalıştırdığı Node komutlarının hepsi sona erdi.

## Yön revizyonu (R1–R10) — 16.11.2026, opus-11-4

Kesin değerler ana belgenin sonundaki **R bölümü**ndedir (`11-4-bir-kosu-daha.md`), görev ve checklist satırları `11-4-gorevler.md`'de, kapak kompozisyon ataması `11-4-kapaklar.md` «R7/R8 revizyonu»nda. Prototip dosyaları: `proto/11-4-proto.js`, `11-4-proto.css`, dört HTML, checker `11-4-check.mjs`.

### Ne değişti

- **R1 (hata):** albüm kartları 390×844'te 177×56 ölçülüyordu. Sebep tarayıcıda ölçüldü: `<button>` flex kartın yüksekliği grid `auto` satırında, yüzdelik genişlikli 3:4 art'ın katkısı çözülemeden `min-height:56px`'e düşüyordu, art taşıp komşuya biniyordu. Düzeltme: satır yüksekliği sabit (305/285/213), art yüksekliği sabit (236/216/120). Tarayıcıda gerçek ölçüm (`stage114Fixture.measureAlbum()`, `offsetHeight`/`getBoundingClientRect`): 390×844 20/20 kart 305, art 177×236; 360×740 20/20 kart 285, art 162×216; 844×390 20/20 kart 213, art 90×120, satırlar üst üste binmiyor. Node mock'u layout ölçemez, fonksiyon orada açıkça atlanır.
- **R2:** koza balonu prototipte (640–780, «İMDAT!/YİNE Mİ?!/HOP HOP!» Metin seçicisiyle = finishedRunsBefore%3), kuyruk kozaya, −4°, pop .6→1.08→1. Tarayıcıda 390×844 / 740 ms kutu (207,241,104,52), koza tepesinin sağ üstü.
- **R3:** koza ve 6 dokunaç aynı transform ile nabız atar.
- **R4:** dişler çarpan dizisiyle tırtıklı ve merkeze eğik; dil 840–1000 sol→sağ yalar, 1080'de çekilir; gözler 1000–1080 kısılır.
- **R5:** GULP! harf harf 12 ms arayla pop; diğer sözcükler de (havuz 6 span).
- **R6:** «GEĞİRK!» son karede yalnız iki Venom nedeninde, S=420ms. Prototipte konum çerçevenin 3px kenarı düşülerek verildi (kutu merkezleri tarayıcıda 1px içinde).
- **R7/R8:** kapak maskotu kazanılan kahraman; 4 kompozisyon. Tarayıcıda 20 kapak × farklı kahramanlarla gözle kontrol edildi (#5 başlık artık bandın ortasında, #13 dev «10.000» + bakan Kitty, #15 çapraz bölünmüş + Batman, #18 ufuk + küçük Panther).
- **R9:** günlük panel Daily Bugle sayfası: masthead, kırmızı GÜNÜN PARKURU, «15 KASIM 2026 · PARKUR v1», alt manşet (15.11 → gün 20772 → generic[2]). Gece yarısı düğmesi 16 KASIM / generic[3]'e geçer. BUGÜNÜ KOŞ! 72px üstü korunur.

### Kendi kararlarım (neden)

1. **R1 sabit satır** — yükseklik içerikten türetilince fontsuz/gecikmeli yüklemede yine çökebilir; sabit satır tasarımın zaten verdiği kart toplamıdır («kart yüksekliği üst sınırdır»).
2. **R2 çapa = koza son tepesi (H+.30), büyüyen koza değil** — büyüyen kozaya bağlı balon göğüste kalıyor ve kahramanı örtüyordu (tarayıcıda görüldü).
3. **R3 nabız dokunaçlara da** — ilk çırpınma (580–640) koza 620'de başladığı için yalnız koza nabzı ilk sarsılmada görünmezdi.
4. **R5 kuralı bütün kapanış sözcüklerine** (R10) — tek seri hissi; havuz en uzun sözcük KORNA! için 6 span.
5. **R7 krem «sticker» hale her kahramanda** — Miles/Batman/Panther koyu kapaklarda (#9, #20) kayboluyordu; hale ayırt edici şekil sayılmaz, kontur.
6. **R7 aksesuar renkleri** token'da yok (Kitty fiyonku, Hulk şortu, Iron Man ışığı, Panther kolyesi); yeni palet icat etmemek için mevcut kapak/oyun paletinden alındı: #e0262c, #6846a4, #bde8ff, #c4d0ff.
7. **R8 eskiden kahramansız motifler (13,15,17,18,20)** kompozisyon gereği kahraman alır; 20'de diş sırası üst kenara taşındı ki alttan bakan kahramanla çakışmasın; 12'de altınlar üst sıraya.
8. **R8 B ufkunda zemin** vurgu rengi %35 — yeni renk değil, mevcut vurgunun tonu.
9. **R9 gün numarası** `Date.UTC(y,m,d)/86400000` — saat dilimi/yaz saatinden bağımsız tam sayı; yerel tarih getter'larıyla kurulur.

### Kontrol

`node tasarim/proto/11-4-check.mjs` → «OK — 4 pages, 20 recipes, 53 interactions…»; checker'a R2 balon penceresi (639/640/700/779/780), R5 beş harf, R7 11 kahraman + kilitli jenerik, R8 20 kapak kompozisyon ataması eklendi. `node tasarim/proto/11-2-check.mjs` → «OK — 6 pages…». Tarayıcı (yerel önizleme, kendi sekmem): dört sayfa 390×844'te; albüm 360×740 ve 844×390'da ölçüldü. Gerçek telefon görülmedi.
