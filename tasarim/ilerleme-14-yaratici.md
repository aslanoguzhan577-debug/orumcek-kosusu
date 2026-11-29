# 14 Yaratıcı geliştirme — ilerleme (opus-14-yaratici)

Brief: memory/gece-loglari/tarifler-14/o-yaratici-gelistirme.md. Commit yok (yönetici yapar). Sahip isteğiyle temiz bir noktada duraklatıldı (2026-11-29).

## Bitti
- **Hayalet yarışı:** `src/ghost.js` (saf: kaydedici, link kodu, oynatıcı, depo `spidey.ghost.v1`), `src/ghost-race.js` (sahne sistemi), `src/main.js:186-187` bağlı. Tarayıcıda görüldü: link -> günlük sayfa (`#dl-ghost`), hayalet koşuda, ipucu (`#ghost-cue`), son sayfa satırı (`#lp-race`), eski gün ve bozuk link mesajları.
- **KIL PAYI!:** `src/near-miss.js`, `game.mult.style` (`src/game.js` mult + skor satırı + reset), `src/obstacles.js` `o.nm = 0`, `src/fx.js` sözcükler (fiuu/kil/vizz/ustuste/usta/gectin) + `nearMiss`/`ghostPassed` işleyicileri + `s.calm` (azaltılmış hareket), `src/audio.js` `nearMiss`/`ghostPassed` sesleri.
- **UI:** `index.html` `#ghost-cue`, `#dl-ghost`, `#lp-race`, `#share-link`; `src/ui.js` link okuma (`readRaceLink`, `ready` + `hashchange`), paylaşım metnine link (`dailyShareText(result, name, link)`, dosya paylaşımında `text`), önizlemede "YARIŞ LİNKİNİ KOPYALA"; `ui.css` stilleri.
- **Seçim 3 = (b) canlı Bugle panoları — TAMAM ve bağlı:**
  - `src/bugle-live.js` (yeni, saf): `LIVE` satırları (km / ghost / style) + `liveRow`. `src/bugle-logic.js` HEAD ile bayt bayt aynı (test onaylı prototip kopyası olduğunu denetliyor).
  - `src/city.js:30` import; `:621-622` refreshBugle `newsName` + `liveDirty` ise imzayı silip G4'ü yeniden boyar; `:635-649` 512x256 yükleme anı tuvali, `showLive` (en çok `CONFIG.city.liveEvery` 12 s'de bir, `drawBuglePage` + CPU atlasına `drawImage` + `renderer.copyTextureToTexture` ile yalnız G4 dikdörtgeni, 0,5 MB; 8 MB atlas değil); `:651-656` takeBugle sonraki `liveBoards` (3) panoya G4 verir; `:658-661` resetNews; `:662-663` `ghostPassed` ve 5'li kombo (`nearMiss`, koşuda bir kez) dinleyicileri; `:837-838` her km.
  - `src/config.js` `city.liveEvery: 12`, `city.liveBoards: 3`.
  - Tarayıcıda doğrulandı: 1 km'de G4 "<AD> 1 KM'Yİ GEÇTİ: TEHDİT Mİ?"; GPU atlası G4 + iki komşu yuvada CPU atlasıyla 300/300 piksel eşleşti (flipY yerleşimi doğru).
- **Testler:** `tools/test-ghost-nearmiss.mjs` (2067 kontrol: gidiş-dönüş, 30/60 fps, uzun koşu seyreltme, bozuk/düşmanca/eski link, depo varsayılanları, near-miss penceresi/kombo), `tools/test-skills.mjs:3553`'ten çağrılıyor; test-skills içinde 14 canlı Bugle bloğu (km, sıklık sınırı, 3 pano G4, stil bir kez, sonraki yenileme). Değişen eski assert yok; yalnız `newsAtlas` fikstürüne `drawImage` ve sanal bağlama `document/THREE/liveRow/drawBuglePage/events` eklendi.
- Son tam kapı (canlı Bugle'dan önce): test-skills OK, ui-hud 25/25, hero %100, deep-audit geçti, check-quality OK, check-patterns OK (50 s), test-audio OK. Canlı Bugle sonrası test-skills OK 3049171; tam kapı arka planda yeniden koşuyordu (sonuç aşağıda).
- `tasarim/HARITA.md` dosya haritasına ghost.js, ghost-race.js, near-miss.js, bugle-live.js satırları eklendi (31. satırdan sonra).
- Satır sonları: python düzenlemeleri CRLF'e çevirmişti (ui-hud testini bozdu); HEAD'in satır sonları geri yüklendi (değişmeyen satırlar HEAD gibi).

## Ölçümler
- Hayalet: +1 çizim çağrısı, +6960 üçgen (tarayıcı, aynı kare açık/kapalı). Bedel: hayalet görünürken buhar havuzu gizli (`src/city-life.js:185`) -> net 0. Hesaplanan tam sahne sınırı 148 çağrı / 198036 üçgen; hayaletle 148 / ~205k (< 150 / 250k).
- Link: 60 s yoğun oyun 922 karakter; 150 s sentetik koşu 1256 karakter; kodlama 2 ms (tarayıcı) / 14 ms (node, 150 s); çözme ~1 ms.
- Canlı Bugle: 512x256 alt dikdörtgen yükleme, yeni doku/malzeme/çağrı yok.

## Kararlar
- Girdi tekrarı yerine konum izi (dt ve güçler hareketi değiştirir); aynı saatle (state.time) oynatılır, kazanan mesafeyle.
- İzler: mesafe (doğrusal), x ve y (doğrusal/smoothstep/kare-çıkış/kare-giriş), poz (basamak); sığmazsa tolerans x2 (en çok 3 kez), asla kesilmez; son örnek tam ölüm mesafesi.
- Link güvenliği: base64url, Fletcher-16, sürüm, gün, ad (UTF-8 ≤ 48 bayt, `<>` ve kontrol karakterleri atılır, 12 karakter), ≤ 1000 m/s, x/y kelepçe, izler aynı örnekte biter, ≤ 8000 karakter, yalnız textContent.
- Hayalet: yüklemede pişirilmiş ikinci klasik Spider-Man (8 adım + hava + kayma), rim gölgelendirici, önde 4-14 m / arkada 1.5-4 m solar, oyuncuyla aynı yerde %45. Rakip: bugünün arkadaş linki, yoksa bugünkü kendi en uzun koşun.
- KIL PAYI penceresi 0.25 s, örümcek hissi sayılmaz, kombo 2.5 s / en çok 5, mesafe puanı x(1+0.1*kombo); üst HUD değişmedi.

## Durum: Bölüm 14 bitti (2026-11-30)
- Kod yerel commit 9d1e145'te (yönetici). Bu turda yalnız belgeler: `tasarim/HARITA.md` dosya haritası satırlarının satır numaraları düzeltildi + "19 Stage 14 addendum"; `tasarim/YOL-HARITASI.md` "Bölüm 14"; bu dosya.
- Vault: `knowledge/concepts/sunucusuz-hayalet-yarisi.md` (yeni yöntem notu), receipt `spidermanoyun-opus-14-yaratici-hayalet-kilpayi-2026-11-30`. İndeks satırını yönetici ekler.
- Son tam kapı (bu turdaki belge değişikliklerinden sonra): rapordaki son satırlar.

## Sahibin kararı beklenenler
- Arkadaş linki ve kendi hayaletin aynı gün varsa yarış arkadaşla yapılır (seçim düğmesi yok).
- Kazanan mesafeyle belirlenir (çarpan kişisel); skor yarışı istenirse tek satır.
- KIL PAYI ödülü: kombo başına +%10 mesafe puanı, en çok +%50, 2,5 s. Daha az/çok istenirse `CONFIG.nearMiss`.
- Hayaletin çizim çağrısını buhar bulutları öder (hayalet görünürken buhar yok).

## Doğrulanamayan
- Gerçek iPhone, Safari'de dosya + metin birlikte paylaşım ve link açılışı, GPU zamanlaması. Bölme gizliyken tarayıcı yavaş kare verdiği için oyun elle adımlandı (game.update döngüsü); gerçek elle oynanış yapılmadı.
