# 16 Trenler: New York metro vagonu, hareketli ve park halinde, gün / akşam / gece

Kapsam (yönetici, 2026-11-30): bu belge yalnız TRENLER. Engeller ayrı: `tasarim/16-engeller.md`.
Prototip: `tasarim/proto/16-tren-engel.html` (+ `16-tren-engel-art.js` tarif, `16-tren-engel-kit.js` takas, `16-tren-engel-check.mjs`).
Oyun bu aşamada DEĞİŞMEDİ (src/, tools/, index.html dokunulmadı; kontrol dosyası bunu git ile denetler).

## 1 Bugün ve sonra, tek paragraf

Bugün her vagon aynı: gümüş kutu, mavi şerit, dört pencere, iki kapı; hareketli tren ile park halindeki vagon birebir aynı görünüyor. Sonra: her vagon bir New York metro arabası (boji ve tekerler, akü kutuları, kuplör, ön yüzde kabin camı + uç kapı + hedef tabelası + kare hat rozeti + iki far + iki işaret lambası, yan yüzde siyah pencere bandı, çift kapılar ortada ayrık, tavanda iki klima ünitesi ve kablo kanalı). Gövde rengi ve hat rengi araba başına seçilir (komşu iki araba aynı gövdede olmaz). **Karşıdan gelen tren**: farlar yanar, işaret lambaları ve hedef tabelası sıcak turuncu parlar, yani "tehlike, geliyor" ilk bakışta okunur; **park halindeki vagon** sönük, sakin. Gece pencereler içeriden sıcak sarı yanar. Hepsi mevcut TEK `wagon` InstancedMesh'inde: +0 çizim çağrısı, +0 doku belleği.

## 2 Tren tipleri (A / B / C = sahibin seçimi)

| Seçim | Ad | Gövde (aCar.x → BODY) | Uçlar | Yan | Not |
|---|---|---|---|---|---|
| **A** | R160 paslanmaz | #c9d0d9, #b7bfca, #d6dbe2 sırayla (komşu farklı ton) | gövde renginde | 3 uzun yatay kaburga (#eef1f5), hat şeridi, siyah pencere bandı | modern NYC, sakin; tasarımcının seçimi |
| **B** | Redbird kırmızı | #b9352c (hepsi) | siyah #1e2128 | kaburga yok, hat şeridi | eski 7 hattı havası, çizgi roman kırmızısı Spider-Man ile uyumlu, en ucuz geometri |
| **C** | Karışık hat | 4 gövde dönerek (çelik, parlak çelik, kırmızı, koyu çelik); karşıdan gelen trende yalnız iki çelik ton | gövde renginde | A gibi | en çok çeşit; park vagonlarında kırmızı arada bir |

Hat rengi (aCar.y → LINE, tren başına bir hat; rozet + şerit): A/C/E #2850ad mavi, 4/5/6 #00933c yeşil, B/D/F #ff6319 turuncu, 7 #b933ad mor, 1/2/3 #ee352e kırmızı, N/Q/R #fccc0a sarı.

Sabit renkler: mürekkep #1c1f26, boji #2b2e35, tekerlek #4a4f58, akü kutusu #3a3e46, kapı #8f98a5, cam #263347, tavan #dfe4ea, klima #a3abb6, kanal #8b939e, etek çizgisi ve tampon #5a616c / #5b616c, far #fff3c4, işaret lambası #ff9a2e, hedef tabelası zemini #2a1d10.

## 3 Bölgeler ve gece (shader)

Her kutunun uv.x'i bir BÖLGE taşır; malzeme yalnız vagonlar için toon malzemenin bir kopyası (`customProgramCacheKey 'train16'`, +1 program, +0 çağrı):

| Bölge | Ne | Gündüz | Hareketli | Gece (uNight 0 / 0.5 / 1) |
|---|---|---|---|---|
| 0 | sabit renk | vertex rengi | aynı | aynı |
| 1 | gövde boyası | x uBody[aCar.x] | aynı | aynı |
| 2 | hat şeridi + rozet | x uLine[aCar.y] | aynı | aynı |
| 3 | yan pencere, kabin camı, kapı camı | koyu cam | aynı | + sıcak iç ışık (1, .78, .45) x 0.55 |
| 4 | farlar | sönük krem | + (1, .95, .75) x 1.1 | + 0.25 (park) |
| 5 | hedef tabelası, işaret lambaları | koyu | + turuncu (1, .6, .2) x 0.8 | + 0.5 |

Okunabilirlik kuralı: tehlike = ön yüzde yanan iki beyaz far + turuncu tabela (renk körü için: renk değil PARLAKLIK farkı + konum farkı, farlar altta, tabela üstte). Park vagonu farsız. Silüet çarpışma kutusuyla aynı (genişlik 2.05, yükseklik 2.88, boy 9; süs en fazla 5.5 cm dışarı, tavan klimaları 16 cm yukarı, kuplörler 0.5 m'lik boşluğa 0.2 m). Nokta / yarım ton yok: hiç daire yok, kaburgalar uzun çubuk, perçin yok (kontrol `Circle|Cylinder|Sphere|arc(` yasaklar).

Gece görünümü: gövde sahnenin ışığıyla kararır (oyunun kendi gün döngüsü), pencereler sıcak yanar, hareketli trenin farları iki parlak dikdörtgen. Göz alıcı / yanıp sönen hiçbir şey yok.

Düşünülüp atılanlar: önde yerde ışık lekesi (saydam düzlem = +1 çağrı, yasak), yolcu silüetleri (camı kutularla bölmek üçgen pahalı; gece sıcak cam yetiyor; istenirse sonraki aşama), paslanma lekeleri (doku = bellek; etek çizgisi + koyu alt şasi yeter).

## 4 Nasıl ucuz kurulur

- Bir geometri, bir InstancedMesh (`kinds.wagon`, kapasite 64) ve onun dış çizgi kabuğu: bugünkü iki çağrı aynen kalır.
- Araba başına `aCar = (gövde, hat, hareket, 0)` bir `InstancedBufferAttribute` (64 x 4 float = 1 KB). `obstacles.js` arabaları sırayla çizdiğinden (`_draw`: active → visuals), oyun kodunda `art.add('wagon', x, y, z, colorIndex)` çağrısına araba sırası + tren tohumu + hız verilir; prototip bunu sarmalayıcıyla yapar (kod görevi 2).
- Doku yok: 0 B (bütçe payım 0.5 MB, kullanılmadı).

## 5 Bütçe

| | Bugün | Sonra | Ölçüldü mü |
|---|---|---|---|
| Çizim çağrısı | wagon + kabuğu = 2 | **2 (+0)** | prototipte çağrı sayısı ekranda (85 çağrı, aynı kare ÖNCE/SONRA karşılaştırması yapılmadı) |
| Üçgen / araba (kabuk dahil) | 468 (hesap: 36 kutu + 3 kabuk) | A 948, B 876, C 948 (kontrol dosyası sayar) → +480 | node'da sayıldı |
| En kötü an | 204 922 (15 sonrası, ölüm sanatı dahil) | kapasite 64 dolu sayılırsa +480 x 64 = **+30 720 → 235 642 < 250 000** | hesap; engel ajanının eklediği bu hesaba dahil değil, ikisi birlikte 250 000'i aşarsa vagon kapasitesi gerçek tepe sayısına (desenlerden ölçülecek) indirilmeli |
| Doku belleği | ~58.9 MB | **+0 B** | |
| Program | — | +1 (vagon malzemesi kopyası) | ısınmada derlenmeli (görev 4) |

## 6 Kesin kararlar

1. Trenler tamamen geometri + vertex rengi + bölge shader'ı: doku yok, resim yok, nokta yok.
2. Tek `wagon` InstancedMesh kalır; çeşit araba başına `aCar` niteliğinden gelir. +0 çizim çağrısı.
3. Hareketli / park ayrımı yalnız ışıkla (far, tabela, işaret lambası); çarpışma, boy, şerit, zamanlama aynı. `escape.js` ve `check-patterns.mjs` modeline dokunulmaz.
4. Komşu iki araba aynı gövde tonunda olmaz (bir trende hat rengi tek).
5. Gece pencereleri sıcak, sabit (yanıp sönme yok).
6. Varsayılan A (R160 paslanmaz) sahip seçene kadar.

## 7 Kod görevleri (sonraki aşama, sırayla)

1. `src/obstacle-art.js`: `buildWagon` yerine `16-tren-engel-art.js` içindeki `buildCar(style)` (bölge uv.x'te). `ShapeBuilder.box` bir `zone` seçeneği alır (uv'yi doldurur) — yeni sınıf değil, mevcut olanın küçük genişlemesi. Not: engel ajanı da bu dosyaya dokunacak; birleştirmeyi yönetici sıralasın.
2. `wagon` türüne `aCar` `InstancedBufferAttribute` ve `trainMaterial` (toon kopyası + `onBeforeCompile`); `add('wagon', ...)` araba sırası / tren tohumu / hareket bilgisini alır: `obstacles.js` `_addObstacle` treni tohumlar, `_draw` `vis.car` ve `o.speed > 0` geçirir (prototipteki sarmalayıcıların oyun içi hali).
3. `uNight`: gün döngüsünün mevcut gece karışımına (`phase.nightBlend` / `uWinOn`) bağlanır, yeni saat yok.
4. Isınma: yeni program yükleyicinin arkasında derlensin.
5. CONFIG: `obstacles.wagon.style = 'A'` (sahibin seçimi).
6. Testler: `test-skills` içinde araba başına üçgen tavanı (<= 1000 kabuk dahil), en kötü an bütçesi, bölgelerin 0-5 olduğu, komşu farklı gövde, hiç daire olmadığı; mevcut assert'ler aynen kalır.
7. HARITA.md: obstacle-art satırı ve bütçe satırı.
8. Telefon: sahibin gözü, gece farlarının parlaklığı, iPhone 11'de fps.

## 8 Prototip

`tasarim/proto/16-tren-engel.html`: gerçek oyun çerçevede (tüm localStorage / sessionStorage yazmaları bellekte kalır), izleme kipinde çarpışmasız koşu. ÖNCE / SONRA (bugünkü vagon / yeni), GÜN / AKŞAM / GECE, TREN A / B / C, DUR / DEVAM, **VİTRİN** (sahne durur, kamera 60 m içindeki sıradaki trene önden 3/4 açıyla bakar; her basış sonraki trene geçer, DEVAM bitirir), GİZLE / AYAR. Bilgi satırı çağrı ve üçgen sayısını gösterir.

Not: vitrin yoldaki gerçek trenlere bakar. Koşunun başında karşıdan gelen tren çıkmadı; hareketli treni görmek için biraz koşup sonra basmak gerekir.

## 9 Doğrulanmayanlar / riskler

- Tarayıcıda (masaüstü bölme) prototip yüklendi, konsol hatasız. A AKŞAM vitrinde görüldü: paslanmaz gövde, sarı N/Q/R şeridi, 3 kaburga, siyah pencere bandı, çift kapılar, kare rozet, işaret lambaları (`C:\Users\aslan_8ffewmw\AppData\Local\Temp\orumcek-16-tren-engel\tren-A-aksam-vitrin.jpg`). Gece pencereleri daha eski bir yüklemede görüldü (`tren-A-gece-yan-eski-kaburga.jpg`; kaburgalar o sürümde dikeydi). B ile C'nin yakın görüntüsü ve karşıdan gelen trenin yanan farları GÖRÜLMEDİ. Sahne dururken aCar sıfırda kalıyordu; düzeltildi ama düzeltmeden sonra yeniden bakılmadı.
- iPhone'da ölçüm yok.
- Engel ajanının üçgen eklemesiyle toplam en kötü an birlikte hesaplanmalı.
