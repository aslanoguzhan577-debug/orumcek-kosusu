# Aşama 18 — efekt ajanı C (Iron Man Unibeam, Black Panther Vibranyum Şok, Repulsor)

Dosyalar: src/powerups/skillIronMan.js, src/powerups/skillBlackPanther.js, src/powerups/repulsor.js,
src/models/ironman.js ve src/models/panther.js (yalnız poz/ekstra). Test: tools/test-vfx-c.mjs.
Bütçe (2026-12-06 güncel): en yoğun karede kahraman becerileri +25 çizim çağrısı, ~2 MB canvas doku.

## Plan (vuruş vuruş)
### Iron Man Unibeam (2.2 s; LOCK 0.3 / SHOOT 0.14 sabit)
1. Şarj 0-0.3 s: göğse yakınsayan ışık çizgileri (tek InstancedMesh shader, CPU yok), reaktör
   çekirdek parıltısı büyür, zırh kenar ışığı (rim uniform) camgöbeği-beyaza döner, gözler ve
   reaktör emissive yükselir, poz: göğüs öne, kollar geri (ironman.js extras.pose ağırlığı).
   HUD retikülleri tek InstancedMesh'e (6 sprite = 6 çağrı yerine 1).
2. Ateş: donma, panel, BWOOM, geri tepme (kamera + poz), ağız halkası.
3. Işın: beyaz çekirdek + camgöbeği kılıf + dalgalı dış parıltı (additive kabuk), halka darbeleri.
4. Engeller: turuncu ısınma parıltısı -> erimiş cüruf parçaları + koyu duman.
5. Zemin: erimiş iz şeridi (tek mesh), ışın bitince dünya ile kayar, soğur.
6. Son: ışın incelir, sırt menfezlerinden buhar.
### Black Panther
1. Emilim: mor enerji çizgileri, çömelme pozu (panther.js extras.pose), rim mor.
2. Bırakma: kristal şok halkası + kırılan parçalar, zemin rün halkası, kristal enkaz.
3. Kalıcı kinetik bariyer: vuruşta parıldayan/dalgalanan kabuk.
### Repulsor
Avuç patlamaları + bot iticileri, şok elmasları, ısı titreşimi sprite, temiz hız izi.

## Yapılanlar
- Iron Man (skillIronMan.js): yakınsayan çizgiler (createStreaks, dışa aktarılır), reaktör parıltısı,
  içe çöken halka, zırh rim/emissive parlaması (_suit), tek InstancedMesh retikül (6 sprite -> 1 çağrı),
  dalgalı additive ışın kabuğu, süper ısınma havuzu (_heat/_updateHeat), erimiş güverte şeridi
  (SCORCH_*), cüruf + duman, sırt menfezlerinden buhar (_after). ironman.js: unibeamPose (root.userData.fx).
- Panther (skillBlackPanther.js): 0.16 s kıvrılma (RELEASE) + içe akan mor çizgiler, kristal kümeleri
  (ToonPool, engel yerinde, duvar gelince kırılır), ön yay kristal şok duvarı (WALL_*), Wakanda rün
  halkası (drawRunes), kinetik kabuk (SHELL_*, vuruş yönünden dalga). panther.js: kineticPose.
- Repulsor (repulsor.js): alevlerde şok elmasları, 8'li billboard (nozul parıltısı + ısı titreşimi),
  çift avuç patlaması (_palmBlast), bot hız izleri (TRAIL_*).

## Ölçümler (390x844, DPR 2; tarayıcıda adım adım render)
- Iron Man: önce 73-76 -> tepe 92 çağrı (+16-19, ateş anı), üçgen ~+18k.
- Panther: önce 68-72 -> tepe 87-98 (+19-26; 10 çağrı eski çizgi katmanı dahil); kabuk şok duvarı
  sırasında gizli (-1), kahramanın 3 m yakınındaki engellere kristal yok (x-ray kırmızısını önler).
- Repulsor: kendi eklediğim +2 çağrı (8'li billboard + iz); sahne tepe 107-134 (Venom yakın, Chinatown).
- Doku: yeni yalnız rün halkası 256x256 (~0.26 MB); retikül eski 128x128'in yerine; glow önbellekten.
- Kontakt sayfaları: C:/Users/aslan_8ffewmw/AppData/Local/Temp/orumcek-18-c/
  ironman-v1.jpg, ironman-v2-crop.jpg, panther-v1.jpg, panther-hero-crop.jpg, panther-final.jpg,
  repulsor-v1.jpg, repulsor-crop.jpg, repulsor-final.jpg (base-ironman.jpg = önceki hal).
- Not: adım adım çekimde çizgi-roman paneli uzun kalıyor (35 ms gerçek zaman kapısı); gerçek
  zamanlı beklemeyle doğrulandı, panel 2 karede kapanıyor.

## Testler
- tools/test-vfx-c.mjs: OK 44 kontrol. Kapı testlerinin hepsi yeşil (2026-12-06). Eski assert değişmedi.

## Notlar
- vfxCore sticker/burst `follow`: konum = verilen mutlak konum + follow.position -> yan şeritte x iki kat
  (D'nin dosyası; raporda belirtildi). Kendi halka/halftone çağrılarımda follow kaldırıldı.

## Kalan
- Bitti; vault kaydı ve rapor. Doğrulanamayan: gerçek iPhone GPU, ses senkronu.
