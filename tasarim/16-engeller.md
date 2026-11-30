# 16 Engeller — tasarım (yalnız engeller; trenler: `16-tren-engel.md`, başka ajan)

Prototip: `tasarim/proto/16-engeller.html` (+ `16-engeller-art.js` kurucular, `16-engeller-kit.js`, `16-engeller-check.mjs`).
Oyun bu aşamada değişmedi.

## Ana fikir
Her engel türü oyunda zaten BİR InstancedMesh (+ bir dış çizgi mesh'i), renkler vertex renginde, hepsi tek toon malzeme
(`src/obstacle-art.js`). Zenginleştirme = o türün **geometrisini** değiştirmek. Yeni mesh, malzeme, doku yok:
**+0 çizim çağrısı, +0 doku belleği** (0.5 MB payın hiç kullanılmadı). Çarpışma kutuları `src/obstacles.js`'te, görselden bağımsız;
bu aşama onlara dokunmaz, `escape.js` / `check-patterns.mjs` modeli değişmez.

## Okunurluk dili (STİL ne olursa olsun sabit)
| Eylem | Renk (değişmez) | Biçim (renk körü için) | İŞARET B/C eki |
|---|---|---|---|
| ZIPLA (bariyer, ray boşluğu) | kırmızı/beyaz | alçak yatay bant, bacaklar açık | beyaz **yukarı ok** plakada; boşlukta beyaz yer okları (C: 3 sıra) |
| KAY (tabela, sinyal kapısı) | sarı/siyah + altta kırmızı/beyaz kenar | havada pano, altı boş | siyah kare üstünde beyaz **aşağı ok**; kapı kepenginde sarı aşağı oklar |
| ŞERİT DEĞİŞTİR (araba, kiriş) | araba gövde rengi / kiriş turuncu-siyah | dolu, yere değen kütle | kiriş yan bantları turuncu (A'da sarı) |
| Açık şerit (kiriş) | yeşil yer okları | — | (oyundaki gibi) |
İŞARET C ayrıca eylem kenarına ince açık krem şerit (#fff6c8) koyar: geceleri kenarı en çok okunan çizgi yapar; yanıp sönme yok.
Kural: süs **silüeti bulandırmaz**. Kayma boşluğunda (pano altı, 0.12 m – O.high.bottom) hiçbir parça yok; bariyer en fazla
O.height + 0.15 m; kapı kepengi alt kenarı yerinde. Hepsi `16-engeller-check.mjs` ile 9 kombinasyonda kanıtlı.

## Tür tür tasarım
- **Alçak bariyer (low):** düz direk yerine A-biçimli testere tezgahı bacakları (iki eğik çubuk) + ayak; kırmızı/beyaz plaka
  üstünde koyu kapak çıtası; plaka uçlarında 2'şer altıgen somun (gerçek şekil, nokta deseni değil); altında küçük asılı
  "KAPALI" levhası (koyu plaka + beyaz çizgi). B: ahşap bacak + ayakta kum torbası.
- **Tabela (high):** direkler üstünde amber uyarı lambası kutusu, direklerde 2'şer somun, pano üstünde çerçeve dudağı;
  İŞARET B/C: ortada siyah kare + beyaz aşağı ok.
- **Araba (carDetail; gövde oyundaki gibi örnek renkli):** jant göbekleri, kapı derzi, yan aynalar, plaka. Gövdeye dokunulmadı.
- **Rampa (ramp):** yan bordürler, koyu basamak çıtaları, ön dudakta sarı/siyah 4 parça şerit, arka destek ayakları.
  B: daha sıcak gri-kahve kama.
- **Ray boşluğu uçları (gapEnds):** direk ayağında beton blok, direk tepesinde lamba, kırık beton bordür, kıvrık raylar (oyundaki);
  yer okları İŞARET B/C'de beyaz (zıpla rengi).
- **Sinyal kapısı (gateFrame + gateShutter):** direklerde 3'er perçin, beton ayaklar, köşe takviye levhaları (45° kare),
  sinyal lambalarına güneşlik, kirişte MTA tarzı levha (stile göre plaka rengi + beyaz çizgi); kepenkte yan boru ve üst ray;
  İŞARET B/C: kepenk oklarının yerine sarı aşağı oklar.
- **Kiriş (girderBeam):** kafes düğümlerinde cıvatalı takviye levhaları (4 düğüm × 2 somun), kanca bloğu; B'de pas tonları.
- Dokunulmayanlar: gapHole, gapPatch, girderJib, girderPad, girderGo (düz ya da uzak), coin, wagon/carBody (tren ajanı / gövde).

## STİL seçenekleri (malzeme takımı; eylem renkleri hepsinde aynı)
| | Çerçeve | Çerçeve 2 | Somun | Beton/ayak | Levha | Lamba |
|---|---|---|---|---|---|---|
| A Boyalı çelik | #3a3d45 | #2a2d34 | #9aa1ad | #5b616c | #2a2d34 | #ffd36b |
| B Şantiye (ahşap/pas/beton) | #8a5a33 | #5e3b20 | #b36a3a | #9a968c | #6e3a22 | #ffb04a |
| C MTA (mavi çelik, mine levha) | #3c4d66 | #26334a | #c8ced8 | #6f7682 | #1f4fa8 | #fff0b0 |
"ŞU AN" düğmesi oyundaki geometriyi geri koyar (yan yana karşılaştırma).

## Gece
Malzeme ortak: gece parlaklığı oyunun `CONFIG.city.obstacleGlow` (0.18) yoluyla gelir, değişmedi. Lamba kutuları açık renkli
vertex rengi olduğu için gece en açık kalan noktalar; İŞARET C krem şeridi kenarları geceleri öne çıkarır. Yeni ışık, emisif doku yok.

## Bütçe
| | Önce | Sonra | Not |
|---|---|---|---|
| Çizim çağrısı | aynı | **+0** | aynı InstancedMesh'ler, yalnız geometri |
| Doku belleği | — | **+0 MB** | atlas yok, vertex rengi |
| Üçgen (her türden 1 örnek + dış çizgi) | — | 4 180 (en kötü B/C) | tür başına: low 444, high 444, carDetail 288, ramp 184, gapEnds 852, gateFrame 588, gateShutter 540, girderBeam 840 |
| En kötü an tahmini | — | +~10 bin üçgen | ör. 6 bariyer + 6 tabela + 6 araba + 2 rampa + 1 sıra engel; 250 bin sınırın çok altında |
Tarayıcıda (masaüstü Chrome, 375×812 öykünme) koşu sırasında 79 çağrı / 96 bin üçgen okundu. iPhone'da ölçülmedi.

## Kesin kararlar
1. Engeller atlas/doku kullanmaz; detay geometri + vertex rengi (stage 15'in "tek malzeme" kuralının engel karşılığı).
2. Eylem renkleri stilden bağımsız sabit; stil yalnız çerçeve/malzeme.
3. Somun/perçin yalnız gerçek eklemlerde, parça başına en çok birkaç tane; ızgara/nokta deseni yok.
4. Çarpışma, boyut, şerit, zamanlama değişmez; kayma boşluğu ve bariyer yüksekliği testle korunur.
5. Seçim sahipte: STİL A/B/C, İŞARET A/B/C. Önerim: **STİL C + İŞARET B** (MTA ruhu, oklar okunurluğu artırır, C'nin krem şeridi gerekirse sonra).

## Kodlama görev listesi (sahip seçince)
1. `src/obstacle-art.js`: `buildLow/High/CarDetail/Ramp/GapEnds/GateFrame/GateShutter/GirderBeam` gövdelerini seçilen stil+işaretle
   `16-engeller-art.js`'teki karşılıklarıyla değiştir; `bolt` ve `chevron` yardımcılarını ShapeBuilder'a ekle. Stil sabit (config'e seçenek koyma).
2. `tools/test-skills.mjs` obstacle-art okumalarına bak (dosyayı metin olarak okuyor, satır 2877): bozulan bir beklenti varsa sahibe sor, assert zayıflatma.
3. `16-engeller-check.mjs`'teki kayma boşluğu / bariyer yüksekliği kontrollerini oyun kurucularına karşı da çalıştır.
4. Kapı testleri + telefonda bakış (gün/gece, hız 3 km).
