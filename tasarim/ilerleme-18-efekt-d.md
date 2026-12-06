# Aşama 18 · D · Koşu efektleri (opus-18-efekt-d, 2026-12-06) — BİTTİ

Önceki işçi (GPT Astra) plan ve kullanılmayan `ComicMarks` sınıfını bıraktı. Sınıf korundu, genişletildi ve kullanılıyor.

## Yapılan (izleyici ne görür)

| Olay | Görsel | Yer |
| --- | --- | --- |
| Altın | "TING": küçük beyaz parıltı yıldızı açılır ve döner, altın kıvılcım. Arka arkaya altınlar zincir sayar (0.45 s), parıltı biraz büyür, her 10.'da altın halka. | fx.js `on('coin')` |
| Zıplama | İki eldiven (kahraman rengi) ve iki çizme (ikinci renk) mürekkep kenarlı smear şeridi çizer. Noktalar kahramana göre saklanır, mürekkep uzvun hızına bağlı: yan takla renkli tekerlek, ön takla ayakla yay, ağ sıçrayışı kısa uzanma izi. Gövde yükselişi iz bırakmaz. | `Smears`, `startAir`, `follow` |
| İniş | Toz + halka (vardı). Örümcek kahramanlarda (spider, gwen, miles, mcu, raimi) sol avucun değdiği yerde beyaz eldiven izi, darbe çizgileri, kıvılcım; yolla geri kayar. Yalnız 2.3 m üstü düşüşte yolda ince çatlak. | `palmPrint`, `on('land')` |
| Kaymalar | Hareket model spin grubundan okunur. Çömelme-kayak: çizmelerin arkasında lastik izi. Ağ sörfü: güvertede beyaz ağ izleri + çizmelerden beyaz şerit. Göğüs dalışı: yumruklardan şerit + iki yana V toz. | `slideMoves` |
| Şerit değiştirme | Geride kalan tarafta üç hız çizgisi, göğüsten kahraman renginde dünyaya sabit swoosh, ayakta toz. | `on('lane')` |
| Yakın geçiş | Engel tarafında iki emanata çizgi demeti, yanından beyaz fermuar çizgileri. Kombo 2+ altın, 4+ kırmızı darbe yıldızı + halka. Gap da artık işaret alır (kelime yine HOP!). M8 test diliminin dışına taşındı. | `on('nearMiss')` |
| Tökezleme | PAT! + başın çevresinde 1 s dönen üç sarı yıldız. | `on('stumble')`, kare döngüsü |
| Çarpma | Darbe noktasında turuncu-beyaz darbe yıldızı + kırık mürekkep (yakalama kamerasında yine yalnız kıvılcım). | `on('crash')` |
| Hız | Hız aralığının %30'u üstünde yolda iki yanda ekran yönüne çevrilmiş beyaz hız çizgileri (hızla artar; reduced motion'da yok). | kare döngüsü |
| Flaş | Beyaz flaş 1.0 → 0.7, 0.35 s içinde ikinci flaş yok. Kahramanda mercek yıldızı, sonra polaroid fotoğraf dönerek yukarı uçar. | `on('flashBoost')` |
| Bugle | Açılışta 6 sayfa kahramandan patlar ve yerçekimiyle döner. Süre boyunca 0.4–0.7 s'de bir rüzgârdaki sayfa geçer. Bitişte son sayfa düşer. | `on('bugleOn'/'bugleOff')` |

vfxCore: `ComicMarks`'a r/g/b tonu, `grav`, polygonOffset eklendi. `sticker/burst` `follow` anlamı DEĞİŞMEDİ (kahramana göre ofset). Yalnız ilk kare de doğru yere konuyor (önceden ilk kare ofseti dünya konumu sayıyordu). `game.fx` konsol tutamağı ve `game.fx._debug.step(dt)` eklendi.

## Ölçüm
- Yeni çizim çağrısı: en fazla +2 (fx-smears, fx-marks). En yoğun karede ölçülen değer: max hız + zıplama + şerit + kombo4 + flaş + Bugle + altın zinciri, sahne 87 çağrı; benim iki ağım ±1–2.
- Üçgen: smear en fazla 8×11×2 = 176, işaretler en fazla 96×2 = 192.
- Doku: işaret atlası 512×384 RGBA ≈ 0.79 MB (mip ile ~1.05 MB). Yeni ışık yok, oyun sırasında yeni geometri/malzeme/doku yok. compileAsync ve warmUp sahnedeki iki ağı kapsıyor.

## Kontak sayfaları
`C:\Users\aslan_8ffewmw\AppData\Local\Temp\orumcek-18-d\`: d-jumps3, d-gwen-jumps-closeup, d-slides, d-lane-near, d-stumble-bugle, d-flash-bugle, d-speed-busy (.png).

## follow denetimi (koordinatöre bildirildi, düzenlenmedi)
Dünya konumu + follow verip x'i ikiye katlayan çağrılar şunlar:
- repulsor.js:323
- skillBatman.js:581
- skillBlackPanther.js:329
- skillHelloKitty.js:269, 270, 272, 453
- skillIronMan.js:463

hero-specials.js çağrıları zaten doğru ofsetle. fx.js'te follow yok.
