# 11.4 · Yirmi sayılık kapak albümü

**Tasarım; oyun koduna uygulanmadı.** Önerilen20 kapağın tamamı tutuldu, değiştirilmiş kapak0. Mevcut ölçüm kancaları aşağıdadır; yeni bus adapter'ı mevcut state/çizim koşulunu dışarı açar, başarı uydurmaz. Hiçbir kapak karakter/özel yetenek kilitlemez. Ödül tek sefer, toplam **4.300 altın**; başlangıçta hızlı kapaklar100, orta250, uzun500, üçüncü gece1000. İlk1km koşusu #1+#2=200 ek altın: yol haritasının enflasyon notu nedeniyle yeni tekrar ödülü, giriş hediyesi, satın alınabilir kapak yok. Bu değerler ilk1km'de yüzlerce altın getiren mevcut ekonominin fiyat/coin spawn dengesini çözmüş sayılmaz; sahip önce erken100 katmanını değerlendirmeli.

## Ortak çizim reçetesi (prototipte çalışan gerçek tarif)

Vektör koordinatları **300×400**, DOM inline SVG; görsel dosyası/Three texture yok. Rasterize edilecekse aynı koordinatlar ve init'te ayrılmış canvas kullanılır; prototip vektörü doğrudan çizer. Renkler her satırda `zemin / vurgu / üçüncü` sırasındadır. Mürekkep `#0d0d14`, kağıt `#fdf7e6`, kenar6px; köşe radius3; hard shadow dış CSS4px4px. Dış çerçeve x3 y3 w294 h394. İç panel x14 y111 w272 h220, border4, palette zemini. Işınlar merkez150,230'dan16 üçgen, açı i×22.5°, vurgu opacity.16; shader/cephe noktası yok. Işın path'i `M150 230 L120 -10 H180 Z`, her biri merkez150,230 etrafında döner; panelde kırpılır. Kağıt dokusu ortak dış CSS'in düşük kontrastlı çizgileridir; facade üzerinde desen yok.

Masthead x18 y27 «ÖRÜMCEK KOŞUSU», Bangers24; oyuncu x18 y51 «ASLAN SUNAR», Bangers24. Sayı badge x240 y9 w48 h48, cream, ink3, rot5°, #N Bangers28. Başlık bandı x14 y61 w272 h46, vurgu/ink3; title24px baseline77,17 karakterden uzunsa sözcük sınırında en çok19 karakter/satır, ikinci baseline100. Alt slogan baseline349/371 Bangers24. Ödül etiketi x143 y377 w151 h20, −4°, yazı baseline397 Bangers24; satış fiyatı değil ödüldür. Numaralar sabit, #5 GECEYİ GÖREN ADAM; yaratıcı örnekteki #7 bu listede ŞEHİR TURU'dur.

Portre grid kartı177/162px, art4px iç padding ile169/154px çizim alanı: en küçük24px yazı12.32px'e iner. Yatay90×120 ve son sayfanın70px minyatüründe SVG yazıları gizlenir, dışarıda ad/şart/progress/ödül en az12px gösterilir. Büyük dialog aynı tarifi tam yazılı açar. Her çizim çağrısının clipPath kimliği benzersizdir; grid ve detayda aynı issue çakışmaz. Locked kapakta motifin bütün fill/stroke değerleri `#333545`; isim ve slogan ink, zemin `#ded8c5`. Condition/progress bilgisi çizim dışında kalır.

H ortak kahraman silüeti: ink ellipse(150,172,rx34,ry35), path gövde `M127 204 L173 204 L184 265 L169 280 L132 280 L115 258 Z`; kollar round stroke20 `M128 216 L95 250 L77 226` ve `M172 216 L204 239 L224 209`; bacaklar stroke22 `M140 273 L119 315` ve `M163 273 L185 311`. Gözler cream iki üçgen `129,164 147,170 133,180` ve `171,164 153,170 167,180`. Bu karakter kostümü kopyası değil kapağın çizgi roman maskotu. H'nin transform'u satırdaki `translate(dx dy) scale(s)`; dönüşüm merkezi150,230 için translate150,230/scale/translate−150,−230 uygula. Locked ana figürün bütün renkleri #333545 olur, gözler de silüete girer; title/condition/progress metni dışarıda okunur. Silüetin altında «HENÜZ BASILMADI»12px cream/ink plakası.

Ortak sahne öğeleri: ay circle(210,137,r35) üçüncü renk; 5 bina x=25+51i, taban320, w35, yükseklik=50+((i*29)%83), vurgu fill/ink3; her binada2 dik pencere6×10 cream, nokta yok. Yol polygon `135,225 165,225 270,330 30,330`, ink fill, cream çizgiler `150,244→150,319` stroke4 dash12 10. Coin circle r22 vurgu fill ink4, içr14 cream stroke2, ortada Bangers24 «₺» yerine **A** (oyun altını, gerçek para değil). Star10 uçlu, merkez(cx,cy), r28/r13 sırayla, fill vurgu ink3. Art motifleri clipPath iç panelde kırpılır. Prototipte her issue'ya özgü SVG path'leri `11-4-proto.js` içinde aynı tarifle çizilir.

## R7/R8 revizyonu (16.11.2026)

Ana belge R bölümü bağlayıcıdır. Maskot H artık kapağı kazandığın kahramandır (token rengi + tek ayırt edici şekil); kilitli kapak gri jenerik H. İç panel kompozisyonu: **A** 1,5,9,16 · **B** 2,3,4,6,17,18 · **C** 8,12,13,20 · **D** 7,10,11,14,15,19. Hero içermeyen eski motifler (13,15,17,18,20) kompozisyon gereği kahramanı alır: 13 C dev «10.000» + küçük kumbara; 15 D sekiz maske sağ üstte; 17 B vapur sahnesinin önünde kahraman; 18 B ejder ufukta; 20 C dev «GULP!» + üst/alt diş sırası. Başlık bandı tek satır baseline92/font24, iki satır font20 baseline81/101, satır textLength≤260.

## Kapak tablosu

| # / kimlik / başlık | Gerçek hook → kesin şart / ilerleme | Ödül | Palet | Ortak tarif üzerine figür/sahne ve alt slogan |
|---|---|---:|---|---|
| 1 `firstRun` · İLK KOŞU | Finalized `gameover`, cause gerçek ölüm; `runs>=1`. Start/intro skip/pause→menu sayılmaz. 0/1. | 100 | #e0262c / #ffd23a / #bde8ff | H normal; arkada yol, sol yıldız(66,158), sağ konuşma balonu x188 y230 w77 h44 tail209,279; yazı «İLK!»24. Slogan «HER KAHRAMANIN / BİR İLK SAYISI VAR.» |
| 2 `oneKm` · İLK KİLOMETRE | `game.state.distance`, kalıcı max `bestDistanceM>=1000`; koşu içi unlock anında. m/1000. | 100 | #1a3cb0 / #ffd23a / #bde8ff | Yol; H scale.8 dy16; sol kilometre taşı rect30,155,56,106, cream/ink4, «1»46px ve «km»24px. «MAHALLEYİ / ARKADA BIRAKTIN.» |
| 3 `fiveKm` · BEŞ KİLOMETRE | Aynı hook `bestDistanceM>=5000`. km1 ondalık/5km. | 250 | #5d3591 / #ffb85c / #e6d5ff | #2 aynı taş «5»;5 bina; H scale.72 dx45 dy15. «BİR TUR DAHA / DİYE BAŞLADI.» |
| 4 `tenKm` · ON KİLOMETRE | `bestDistanceM>=10000`, tek koşu max. | 500 | #18294e / #ffe082 / #fdf7e6 | Yol; taş «10»38px; H scale.72 dx40 dy18; iki star(210,130),(75,290). «AYAKKABILAR / İKİNCİ CİLT İSTİYOR.» |
| 5 `night` · GECEYİ GÖREN ADAM | `districtAt(d)==='neon' && loopMetre(d)>=3700`, running/nonintro/nonhalted görünür frame; citySight night. Tünel night adı yetmez. 0/1. | 100 | #191c56 / #d3beff / #fff3be | Ay+5 bina+H scale.86 dy16; ay üstüne3 çizgi değil sabit yıldız(67,132,r20/r9). «UYKUSU GELMEDİ. / GECE GELDİ.» |
| 6 `snow` · KARLI GECE | `loopOf(d)===3`, weatherAt(3,s).kind snow, k>0, render weather.count>0; citySight snow ilk gerçek kare. Başlangıç d>16200, ilk görünür flake şart; geçiş16200'de tamk0 sayılmaz. Progress en yüksek görülen tur/3; tamam için kar. | 1000 | #8090c0 / #eef5ff / #b6d5ff | Ay+binalar+H scale.82;9 kar tanesi konumu(34+29i,115+(i*37)%130),3 kesişen çizgi radius7,stroke3. «ÜÇÜNCÜ GECE. / BİR SICAK ÇAY ŞART.» |
| 7 `districts` · ŞEHİR TURU | Actual `districtAt(distance)`, altı whitelist midtown/chinatown/bridge/tunnel/neon/dawn, koşular arası union; districtEnter60m erken olduğundan tek başına sayılmaz. 0..6/6. | 250 | #2c7277 / #ffd23a / #c3ece4 | Altı birbirine bağlı kare: x38+78col,y140+70row,56×48,cream/ink3,1..6; dotted bağ yerine düz ink çizgi; H scale.53 dy65. «HER MAHALLEDE / BİR AYAK İZİN VAR.» |
| 8 `tenX` · ON KAT | Gerçek `state.multiplier>=10` frame, kalıcı maxMultiplier; bugle dahil tepe. Eski missions base>=10 kanıtlı. 0..10/10. | 100 | #e99029 / #fff0a8 / #a42c2c | Koca Bangers «×10» x150 y215 size90 fillcream ink5; H scale.55 dy68. «BÜYÜK PUANIN / BÜYÜK PUNTOSU OLUR.» |
| 9 `cleanVenom` · TEMİZ HAMLE | `eventEnd {kind:'venom',clean:true,hits:0,aborted:false}`, tek temiz event. Abort/reset/start değil. 0/1. | 100 | #14141b / #c4d0ff / #b8283c | H scale.78 dy20; 4 tentacle path başlangıçx25+82i,y327,Qx−25,y220,x+28,y155, ink stroke15 + accent inner4, hero'nun arkasında. «MÜREKKEP SIÇRADI. / ÜSTÜNE GELMEDİ.» |
| 10 `cleanGoblin` · CİN AVCISI | Aynı temiz koşul kind goblin, aborted false. 0/1. | 100 | #347b42 / #ffb642 / #ba94d8 | H scale.8;3 pumpkin circle(54+91i,135+30*(i%2),r22) orange; gövde dikey2 eğri ink3, yaprakrect w6 h12; patlama çizgisi yok. «CİN DÜŞÜNDÜ. / SEN ŞERİT DEĞİŞTİRDİN.» |
| 11 `cleanStart` · SENDELEMEDEN | Start'tan itibaren ilk2000m boyunca gerçek `stumble` sayısı0; `bestCleanStartM` yalnız ilk stumble'a kadar artar, o anda donup bankalanır. İlk100m stumble sonrası temiz2km yetmez. Absorb edilip stumble emit etmeyen olay bozmaz. | 100 | #247b61 / #c9ffb2 / #fdf7e6 | Yol+H; x215 y147 daire r32 cream/ink4 içinde check path195,146 210,163 238,124 stroke8 yeşil. «İKİ KİLOMETRE. / TEK BİR TÖKEZ YOK.» |
| 12 `coins500` · ALTIN AVCISI | `state.coins>=500`, max bestRunCoins; magnet+eventReward dahildir, cover/shop hariç. 0..500. | 100 | #ad6a12 / #ffd23a / #fff0a8 | 7 coin merkez(45+35i,285−(i%3)*38), H scale.7 dy−8; ortada «500»Bangers46 y220 cream/ink3. «ALTINLARIN / PEŞİNDEN KOŞTUĞU ADAM.» |
| 13 `bank10000` · KUMBARA | `earnedCoins>=10000`: finalized run coins toplamı, bonus market/cover/başlangıç hariç. Harcama azaltmaz. | 500 | #bf5e84 / #ffccdf / #ffe082 | Kumbara ellipse150,242 rx86 ry60, accent/ink5, burunellipse229,246 rx20 ry18, dört12×28 bacak, y180 slot50×6ink; coin150,142; «10.000»26 y260. «HARCADIĞIN DA / EMEĞİNE DAHİL.» |
| 14 `set5` · GÖREV USTASI | `missions.level>=5` / missionSet sonrası completedSet=max(prev,level); set numarası5'e **başlamak** bitirmek değildir. 0..5. | 250 | #336e9a / #bde8ff / #ffd23a |5 star centers(64+43i,163+(i%2)*26),radius22/11; H scale.65 dy43; «SET 5»30 y282. «BEŞ SET. / BOLCA ONAY İŞARETİ.» |
| 15 `heroes8` · KAHRAMANLAR TOPLANSIN | Başarılı `specialOn.mode` whitelist hulk/cap/miles/kitty/batman/raimi/ironman/panther, quiet değil; union8. Costume spider/gwen/mcu web ve Iron Spider sayılmaz. 0..8. | 250 | #6846a4 / #ffccdf / #ffd23a |8 mask:2 sıra4 kolon,center(54+64col,165+63row),r22 ink,cream gözler,accent çevre; ortada altta «8 KAHRAMAN»26. «KADRO TAM. / MAHALLE RAHAT.» |
| 16 `armour10` · ZIRHLI | `ironOn` !quiet && game.iron.active && state.ironTime>0, successful distinct activation10; Iron Man SFX quiet emit hariç. 0..10. | 100 | #8e2f32 / #ffd23a / #bde8ff | H; 4 altın kol cubic path x114/186,y218→x42/258,y160→x27/273,y285 stroke9 ink outer14; göğüs circle150,234 r15 third/ink3. «ON KEZ ZIRH. / HÂLÂ PARLIYOR.» |
| 17 `ferry` · VAPUR | `dressFor('bridge',k,loop).portal[0]==='vapur'` k6 veya24; actual visible city segment ve kamera frustum bounds en az1px alan; citySight ferry bir/lap. Uzakta önceden pooled mesh yaratılması sayılmaz. 0/1. | 100 | #2f86cc / #fdf7e6 / #e0262c | Dalga3 path y285/300/315 amp6; tekne hullM40,246 H260 L232,280 H67Z cream/ink4; cabin75,202,145,44;2 baca95/173,y177,w18,h30 red;5 pencere14×17ink. «İSTANBUL'DAN / BİR SELAM GELDİ.» |
| 18 `dragon` · EJDERHA DANSI | `city-dragon.update`: headD=floor(d/6000)*6000+1700+(seed%100), delta[-15,60], district Chinatown, running; head.count>0 ve frustum; citySight dragon. K6 festival varlığı gerekmez, mevcut ejder her turda gösteriliyor. 0/1. | 100 | #a4161a / #f6c445 / #2546a8 | 7 halka centers(52+28i,240+sin(i*.9)*28),r23,alternate gold/red,ink4; head232,210 rx35 ry27,cream diş3 triangle,iki gold horn;5 altın ince bacak. «RİTMİ TUTTUN. / KUYRUĞA BASMADIN.» |
| 19 `daily` · GÜNÜN KAHRAMANI | Mühürlü course.kind daily && gerçek death finalize, finished daily>=1; mesafe alt sınırı yok. Intro terk/menü yok. 0/1. | 100 | #275b8f / #ffd23a / #fdf7e6 | calendarrect53,132,194,155 cream/ink5; üst şeritaccent43;2 halka inkstroke10 x90/210 y125..151; büyük «BUGÜN»34 y229; H scale.45 dy92. «AYNI YOL. / SENİN HİKÂYEN.» |
| 20 `gulp10` · YUTULDUN! | Mühürlü actual gulp cause venom veya venomEvent, accepted close begin başına1, skip de sayılır. Bomb/train sonundaki eski Chaser caught sayılmaz. venomCaught>=10. | 100 | #14141b / #b8283c / #c4d0ff | mouth ellipse150,224 rx112 ry75 ink/outer accent8; üst/alt12 üçgen cream diş, i=0..11,x50+17i,base y173/276,tip y197/252; Bangers «GULP!»50 y241 cream; altta «×10»26. «VENOM'A / SADAKAT KARTI ÇIKAR.» |

## İlerleme, metin, olaylar

Kapak condition metni tablodaki başlığın altında12/16px; örnekler: «Tek koşuda 5 km koş · 3,2 / 5 km», «Tüm mahallelere gir · 4 / 6», «Sekiz özel gücü kullan · 5 / 8», «Venom'a 10 kez yakalan · 3 / 10». Bitince «BASILDI · +250 ALTIN»; ödeme retry'da «BASILDI · ÖDÜL KAYDI BEKLİYOR», tekrar satın alma/tap ödülü yok. #6 «Üçüncü gecede karı gör · 2 / 3 tur», tooltip/alt satır «Kar görünmeden tamamlanmaz.» Scene sight bir koşuda görünürlükte100ms kalınca değil **ilk normal rendered frame**'de sayılır; reduced motion veya düşük kalite weather.count0 ise salt sayısal kar eşiğiyle açılmaz. Bu bir görme kapağıdır. Görünürlük flag'i normal HUD'da yeni yazı göstermez.

Ödül hesap asserts: 13×100 +4×250 +2×500 +1000 =4300; issue unique20, key unique20,1000 yalnız #6, #1/#2 erken toplam200. EventClean flags eventEnd'den, model reset'ten önce sayılır. Ölüm ve animasyon geçme çift sayaç yaratmaz. Tüm save/ödül uzlaştırma, arşiv ve günlük kuralları ana belgededir. Uygulama #17 görünürlük kancasını tek render traversal'ında cached bounds/frustum ile alır; her frame Box3 allocate yok. Gerçek iPhone ekranında özellikle #6 uzun başlık, #15 uzun title ve kilitli gri progress ayrıca onaylanır.

## Completeness kaynak ve ilerleme metni endeksi

Aşağıdaki satırlar kapak tablosundaki hook'un **mevcut kodda yeniden kullanılacağı kesin yer**dir; yeni album/citySight/daily API henüz yoktur. Source line bir uygulama tamamlandı iddiası değildir. p değerleri clamp(0,goal), tamsayılar tr-TR; km tek ondalık, .0 gizlenir. Boolean kapak0/1. Ödül/palet/art ana20 satırla aynıdır.

| # | Dosya:satır reuse | Kesin progress şablonu (kilitliyken de görünür) |
|---|---|---|
| 1 | `src/game.js:144`/`:147` finalize/gameover | `{min(runs,1)} / 1` |
| 2 | `src/game.js:213` distance | `{min(bestDistanceM,1000)} / 1.000 m` |
| 3 | `src/game.js:213` distance | `{bestDistanceM/1000 clamp5, tek ondalık} / 5 km` |
| 4 | `src/game.js:213` distance | `{bestDistanceM/1000 clamp10, tek ondalık} / 10 km` |
| 5 | `src/city-logic.js:55` districtAt, `:63` dayPhaseAt; `src/city.js:714` updateScenery | `{night?1:0} / 1` |
| 6 | `src/city-life.js:237` weatherAt, `:242` weather.count, `:254` visible | `{min(maxSeenLap,3)} / 3 tur` + «Kar görünmeden tamamlanmaz.» |
| 7 | `src/city-logic.js:55` districtAt; `src/city.js:714` normal rendered frame | `{districts.size} / 6` |
| 8 | `src/game.js:224` multiplier, `src/missions.js:108` kalıcı base kanıtı | `{min(maxMultiplier,10)} / 10` |
| 9 | `src/road-events.js:352` eventEnd kind/clean/hits/aborted | `{cleanVenom?1:0} / 1` |
| 10 | `src/road-events.js:352` eventEnd | `{cleanGoblin?1:0} / 1` |
| 11 | `src/obstacles.js:499` stumble, `src/game.js:213` distance | `{bestCleanStartM/1000 clamp2, tek ondalık} / 2 km` |
| 12 | `src/obstacles.js:522` coin, `src/road-events.js:334`/`:337` eventReward | `{min(bestRunCoins,500)} / 500` |
| 13 | `src/game.js:147` gameover coins; mevcut tek ödeme `src/shop.js:250`/`:251` | `{min(earnedCoins,10000)} / 10.000` |
| 14 | `src/missions.js:103` completeSet / `:105` level / `:156` missionSet | `{min(completedSets,5)} / 5` |
| 15 | `src/powerups/hero-specials.js:360`/`:381`/`:399`/`:419`/`:427` specialOn; diğer mode aynı başarılı hook | `{heroes.size} / 8` |
| 16 | `src/powerups/ironspider.js:110` activate / `:120` ironOn | `{min(ironActivations,10)} / 10` |
| 17 | `src/city-logic.js:122` vapur dress, `src/city.js:593` portal pool; render frustum adapter | `{ferry?1:0} / 1` |
| 18 | `src/city-dragon.js:104` headD / `:105` visibility / `:129` head.count | `{dragon?1:0} / 1` |
| 19 | `src/game.js:101` start / `:108` restart / `:147` finish; daily context bu girişe eklenir | `{dailyFinished>0?1:0} / 1` |
| 20 | `src/chaser.js:157` catch / `src/road-events.js:155` venom event; neden mühürleme ana tasarım A | `{min(venomCaught,10)} / 10` |

#2 prototipte1/1km yerine tabloda tam «1.000 / 1.000 m» kullanır. Son sayfa örneği318coin ile #12progress318/500; başka temsili koşudaki3,2km albüm profili örnek kayıttır, son koşuyla aynı profilmiş gibi hesaplanmaz. Kapak adları, reward4300 toplamı ve20 palet değişmedi. Paylaşımın beş satırı, fair record migration, doğrulama ve midnight kuralı ana tasarım D'dedir.
