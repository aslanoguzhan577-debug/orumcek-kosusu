# İlerleme 15 · binalar kodu (opus-15-kod)

Durum: TAMAM, yönetici kontrolü bekliyor (2026-11-30). Commit yok. Seçimler varsayılan A/A/A (sahip telefonda seçmedi).

## Taban (değişiklikten önce)
- Tüm kontroller çıkış 0 (test-skills 3 049 171 kontrol).
- Eski 12 varyant: çapa/bina parmak izi sha256 `4d400480522b0a78c656186748a0c7fc172aa1d8563474259d96fe8f0c43fe9c`
  (anchors, mirroredAnchors, buildings{side,front,zA,zB,base}); üçgen ort 2680 / en çok 3430.

## Yapılanlar (tasarım §10 sırasıyla)
1. `src/city-tex.js`: eski drawMidtownAtlas/Glow ve yalnız onların kullandığı yardımcılar (midWall, midFrame, glassBase, glare, catShape, personShape, webPoster, MID_KINDS, midCell, midGlowCell, WARM) silindi. 15 boyacıları değişmeden `:58-618` "MIDTOWN FACADES (stage 15)" bölümünde (PALETTES A/B/C, CROWNS, LIGHTS, SHAPE, ROLES, chooseType, choosePalette, pen, 5 tip, paintAtlas, paintGlow, packMask). Yeni: `paintFacadePixels(opts, canvas, scale)` `:594` (texScale için g.scale), `roleRows()` `:607`. FRAG_* + `facadeHook2` `:928-998`. Kullanılmayan TYPE_NAME alınmadı.
2. `src/city.js` dokular: `:628` iki DataTexture (sRGB, mip, LinearMipmapLinear, `textures` listesinde -> warm-up yükler; anizotropi eski döngüden). Skyline malzemelerden önce kuruluyor (cam onun uTop/uHorizon'unu okur). `:673` U15 (uWinOn paylaşılan U'dan), midtown = facadeHook2, chinatown/neon = facadeHook. API `facadeUniforms`; `export { buildVariant }` (prototip için, test diliminin dışında).
3. `src/city.js` geometri: Facade aBld + v0 `:98`; addSolid/addShop yerine addFront `:179` / roofAndInk / shopRng (eski dükkân rng çağrıları) / extras `:220`; makeBuilding `:343` ctx ile, layoutSide ctx.prev her taraf başında sıfır, arka duvar tipli; buildVariant(index, opts = CONFIG.city.facade) `:490`. Binalar `type`, `pal` taşır. STY.cellW silindi (kullanılmıyor).
   - Kit'ten fark: G için floors = upper + 1 korundu (gövde v = 1'den başlar; upper olsaydı en üst iki kat taç olurdu, hücre testi bunu yakalar).
   - Parmak izi aynı; üçgen ort 2760 / en çok 3712 (taç A); taç B en kötü 3784.
4. `src/config.js:594` `city.facade = { pal: 'A', crown: 'A', light: 'A' }` (tek satırda değişir; 3 palet de src'de).
5. `tools/test-skills.mjs` (12 varyant bloğunun hemen ardından "15" bloğu): parmak izi; 9 RENK x TAÇ'ta çapa/ayak izi aynı; komşu kuralı gerçek sokaklarda + 5000 rastgele sokak; hücre seçimi (FRAG_MAP'in JS aynası, 621 dörtgen, her bay/kat); üçgen <= 3430 + 400 (en kötü taç B 3784); doku +6 990 507 B; Midtown hook uniform/varying assertleri; 27 seçenekte daire/elips >= 6 px. Bütçe: facade15 üçgen (+4602) ve bayt stageTextureBytes / triangleBound / 403-tur yürüyüşüne eklendi.
6. Isınma: kod değişmedi. warmup.js zaten her facades malzemesini variants[0].facade ile derliyor ve city.textures'ı initTexture ile yüklüyor. Tarayıcıda program sayısı yüklemede 65, koşu başlayınca ve Chinatown/Neon/Dawn/gece'de 65 kaldı (yeni derleme yok).
7. HARITA.md: city-tex / city / config satırları, test-skills bütçe satırı, §20 ek.
8. Prototip: `15-binalar-tex.js` silindi; kit src'den içe aktarır (buildVariant, paintFacadePixels, LIGHTS, facadeUniforms); RENK/TAÇ oyunun DataTexture'larına yeniden boyar + varyantları yeniden kurar; ÖNCE/SONRA kaldırıldı (eski boyacılar yok). `15-binalar-check.mjs` src/city-tex.js'i denetler; "src değişmedi" assert'i "prototip kopya tutmaz, src'den alır" ile değişti.
9. Ek düzeltme: `src/city-chinatown.js:59` cephe pankartları 0.1 -> 0.4 m dışarıda (D/L dükkân çıkıntısı 0.34 m, 4.4-4.8 m yükseklikte pankartı (3.8-6.0 m) kesiyordu; hesapla bulundu, sokak seviyesi kameradan görünmüyor).

## Değişen eski assertler
- test-skills `node-safe painter` listesi: drawMidtownAtlas/Glow -> paintAtlas, paintGlow, paintFacadePixels, facadeHook2.
- test-skills B1 paylaşılan facade: "uniform yalnız uWinOn" ve "outgoingLight = yok" artık Chinatown/Neon için; Midtown'da 15 assertleri (sheen bilerek outgoingLight yazar). Bağlam skyline/LIGHTS/roleRows/facadeHook2 aldı.
- test-skills B1 arc testi: drawMidtown* yok (silindi); 15 boyacıları daha sıkı (>= 6 px, elips dahil).
- 15-binalar-check: "src/, index.html, css, tools değişmedi" (git status) -> prototip kopya tutmaz.

## Ölçümler (masaüstü Chromium, gizli pano: fps anlamsız)
- Kare: Midtown gün 87 çağrı / 95 258 üçgen; Chinatown 122 / 143 894; Neon gece 120 / 115 082; Dawn 90 / 98 392; prototip gece 93 / 98 572, akşam 108 / 106 716. Program 65 sabit.
- Hesaplanan tam sınır (test-skills): 148 çağrı / 202 638 üçgen / 52 953 081 B (önce 148 / 198 036 / 45 962 574); ölüm sanatıyla 150 / 204 922.
- Doğrudan sayım (city.textures, mip dahil): 56 448 340 B (önce aynı sayımla ~49 457 834). Test muhasebesi daha düşük taban kullanıyor; tavana yakın, rapora yazıldı.
- Boyama: paintFacadePixels 71 ms masaüstü (yükleme ekranı arkasında); prototipte seçenek değişimi 46-67 ms.
- Kayıtlar: anlık görüntü alındı, sayfada Storage yazmaları bellekte tutuldu, sonda localStorage farkı yok.

## Ekran görüntüleri
`C:\Users\aslan_8ffewmw\AppData\Local\Temp\orumcek-15-kod\` 01-09 (Midtown gün yatay/dikey, Chinatown dikey, Neon gece dikey, Dawn yatay, Midtown gece yatay + yakın, akşam dikey, prototip RENK B IŞIK B).

## Kalan
- Sahibin telefonda A/B/C seçimi (config tek satır); gerçek iPhone ölçümü (fps, textureGrad maliyeti, 2048 atlas yükleme süresi).
- Chinatown hücre takımı (tasarımda isteğe bağlı sonraki aşama).
