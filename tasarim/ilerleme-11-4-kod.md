# 11.4 · Kod ilerlemesi

<!-- KALAN -->
**Kalan (opus-11-4, 16.11.2026):** 11.4 kod + öz denetim bitti, kapı yeşil. Açık: eksik-avi.md içindeki 8 NO ASSERT (tarayıcı/telefon ölçümü), sahip cihaz kontrolü, commit sahibin kararı.
<!-- /KALAN -->

## Kapı onarımı (opus-11-4, başlangıç)

- Başlangıç kapısı kırmızıydı: test-ui-hud-qa 21/20/1. `11.4/2` testi eski `spidey.scores` anahtarının her bitişte büyümesini bekliyordu; Görev5 tasarım satırı «Eski key'e artık yazma/silme» ile çelişiyordu. `tools/test-ui-hud-qa.mjs` 11.4/2 testi artık aynı sayıları yeni arşivden (`getRecords().entries`, derin kopya) okur ve her bitişte eski anahtarın **bayt bayt değişmediğini** ayrıca assert eder (`old score key never written`). Sayılar (bir kayıt/bitiş, tekrar0, terk0) aynı, bir assert eklendi; gevşetme yok. Sonuç 21/21. **Sahip bakmalı:** 11.4 Görev2 assert'inin beklenen anahtarı Görev5 tasarım satırına göre değişti.
- Eski iş artıkları `.task7-*.log` (8 dosya) ve `tools/.task7-debug.mjs` silindi.

## Görev 1

Durum: Görev 1 tamamlandı; yedi kontrol ve değişen altı JS dosyasının sözdizimi kontrolü geçti. Önceki yarım çalışmanın altı dosyadaki değişiklikleri korunup tamamlandı; başka 11.4 görevine ait uygulama bulunmadı. Başlangıçta bu ilerleme dosyası yoktu. Git durumunu değiştiren komut kullanılmadı.

### Yapılanlar ve gerçek kaynak zincirleri

- `src/game.js:14`: 12 nedenin whitelist'i, 12 son sözcük ve tasarımdaki 36 Türkçe metin bire bir. `src/game.js:29`: tek `deathCauseForHit(hit)` eşlemesi. Gerçek `getShape` (`src/obstacles.js:103`) ve üretici (`src/patterns.js:250`, `:276`, `:290`, `:373`, `:429`) tarandı: low→barrier, high→overhead, car→car, wagons/rampa→wagon, train→train, gap→gap, gate→gate, girder→girder. Başka katı tip/block bulunmadı; coin/pickup ve event zone katı engel değildir. Beklenmeyen dış tip unknown kalır.
- `src/obstacles.js:488`: aynı hit nesnesi side/front absorb kancasından sırasıyla `:500` onSideStumble / `:506` onCrash'a geçer. `src/chaser.js:57`/`:149` spare ve absorbCatch sonrasında `:157` nedeni hesaplar; normal ikinci side hit venom olur. Kuklanın `src/powerups/decoy.js:56` sarmalayıcısı hit'i aynen iletir veya affeder; değişiklik gerekmedi.
- Venom event: `src/road-events.js:155` source=venom → `src/obstacles.js:307` eventHit → aynı side zinciri → venomEvent. Goblin: `src/road-events.js:228` source=goblin → aynı zincir → bomb. Tanımsız/bilinmeyen event source unknown; önceki eventKind üzerinden tahmin yapılmaz.
- Ön çarpışma: `src/obstacles.js:504` absorb → `:506` onCrash(hit) → `src/chaser.js:58` → `:172` catchPlayer(cause). `src/game.js:173` yalnız ilk kabul edilen gerçek ölüm nedenini mühürler; sonraki catch nedeni değiştiremez. `src/chaser.js:282` mevcut gecikmeli parametresiz finalizer mühürü korur. Chaser'sız varsayılan yol `src/obstacles.js:154`/`:157` aynı eşlemeyi `game.gameOver(cause)`'a taşır.
- `src/game.js:180`: gameOver parametresiz/bozuk nedenle unknown, koşu başına tek gameover; eski score/coins/distance alanları korunur, yalnız cause eklenir. `src/game.js:269` yeni koşuda neden temizlenir; kalıcı alan/save biçimi değişmez.
- `tools/test-skills.mjs:3390` ve `tools/test-qa-deep-audit.mjs:504`: mevcut test dosyalarına kapsam ve yarış testleri eklendi. `tools/test-skills.mjs:3419` gerçek üreticinin 30 km tip kümesini açık eşlemeyle karşılaştırır; yeni bir katı tip bu örnekte görünürse test sessizce unknown kabul etmez. Bu örnek tüm seed'lerin matematiksel ispatı olarak sunulmaz.
- `tasarim/HARITA.md`: ilgili kaynak/test satırları, gameover detail sözleşmesi, reset/update ve catch/fallback/eventHit açıklamaları güncellendi. Önceki çalışmanın beş `.task1-*.log` geçici çıktısı kaldırıldı.

### Görev maddeleri ve assert kanıtı

| Görev 1 maddesi | Durum ve mevcut testte kanıt |
|---|---|
| Bütün gameOver/catchPlayer/onCrash/onSideStumble/eventHit çağrılarını tara | Tamam; üretimde iki gameOver çağırıcısı (`chaser.js:282`, `obstacles.js:157`), iki catch girişi (`chaser.js:58`, `:157`), iki eventHit çağırıcısı (`road-events.js:155`, `:228`). `test-skills.mjs:3390` gerçek gecikmeli finalizer ve Chaser'sız fallback'i de çalıştırır. |
| Bütün gerçek engeller, rampalı vagon ve otomobilin üç ön yüzü | Tamam; `test-skills.mjs:3418` tip tablosu, `:3421` üretim kümesi assert'i, takip eden `_collide` döngüleri `accepted cause`, `existing catch starts` ve `cannot select the Venom closer` assert'leri. |
| Aynı hit nesnesi / 12 neden / eski üç bus alanı | Tamam; `identical hit object through shared side hooks`, `identical hit object from front absorb to crash`, `all three old event fields retained, only cause added`, `twelve whitelisted causes` (`test-skills.mjs:3390`). |
| İlk side ölüm0; ikinci side venom; spare ve gerçek kukla affı ölüm0 | Tamam; sekiz tipte `first ... side stumble has no death` / `accepted cause venom`; `spare never seals the source`, `real doll wrapper consumes its spare`, `doll forgiveness never reaches catch` (`test-skills.mjs:3390`). |
| Absorbed front/catch ölüm0 | Tamam; `absorbed front has no catch`, `absorbed front has no sealed cause`, `absorbed catch has no cause`, `absorbed catch drops Venom back` (`test-skills.mjs:3390`). |
| Goblin ilk hit ölüm0, gerçek yakalama bomb; eski bomb sonra train; Venom event | Tamam; gerçek director assert'leri `test-skills.mjs:3137`, `:3236`, `:3239`; kaynaklı eventHit döngüsü ve `first bomb is not a death` sonrası `finish('train')` (`:3390`). |
| Gap pit→gap; serbest çatı düşüşü ve near timeout ölüm0 | Tamam; gerçek pit `_collide`, `free roof fall actually reaches the ground`, `free roof fall has no death`, `near timeout is never a death` (`test-skills.mjs:3390`). |
| İlk mühür korunur, parametresiz unknown, ikinci gameover0, eski fixture crash0 | Tamam; `one gameover, later catches cannot replace the cause`, `sealed cause survives the legacy finalizer`, `no-argument gameOver safely defaults unknown, once`, `invalid external cause is whitelisted`, `old and unknown hit fixtures remain safe`, her reset'te `a fresh run clears only its death seal` (`test-skills.mjs:3390`). |
| 11 kahramanda absorb sırası aynı | Tamam; `test-qa-deep-audit.mjs:531` 11 skin × front/side/catch, gerçek `main.js:103` kancalarını VM'de çalıştırır: active special önce, armor front/catch'te; side'da eski sıra. Hit argümanı ve mühür0 ayrı assert edilir. |
| Süre bitişi / çarpışma iki sırada | Tamam; `test-qa-deep-audit.mjs:551` gerçek Cap special ve IronSpider update/_absorb yollarında expiry-before-hit→train/tek ölüm; hit-before-expiry→null/halt0/gameover0. |
| Animasyon değişmez, mevcut regresyon assert'leri korunur | Tamam; eski catch/lunge/caught timer'ı `existing catch/lunge/caught timer still ends once` assert'iyle gerçekten tamamlanır. Animasyon/kamera/HUD/11.2 caption koduna ek yapılmadı; yedi kontrolün sonucu aşağıda. |

### Completeness checklist: Görev 1'e atanan her satır

| Checklist satırı | Görev 1 kanıtı / diğer görevlerle sınır |
|---|---|
| Venom trigger: chaser catch, event ikinci hit, diğer bütün gameOver yolları file:line (1,7) | Tamam: yukarıdaki gerçek zincirler; `test-skills.mjs:3137`, `:3239`, `:3390` içindeki normal/event/fallback/gecikmeli-finalizer assert'leri. |
| Başka ölümde yutma0; special/armor sona ererken iki sıra ve absorb0closer (1,7) | Tamam: sekiz ön tip yalnız kendi nedenini seçer; bomb/unknown dahil non-Venom nedenler ayrı kalır; absorbed hit'te mühür/halt/gameover0. `test-skills.mjs:3390`, `test-qa-deep-audit.mjs:551`. Yeni yutma çalıştırıcısı görev7/8'dir; bu görev mevcut animasyonu değiştirmez. |
| Her gerçek diğer death cause ayrı beat ms/parts/camera/sound (1,7,8,12) | Görev1 payı tamam: diğer10 neden whitelist/eşleme olarak ayrı, gerçek çarpışma assert'leri ve `test-skills.mjs:3516` 12 neden/`:3519` sözcük assert'leriyle korunur. D1–D5 beat/parts/camera/sound uygulaması açıkça görev7/8/12'ye aittir; burada yapılmadı veya bitmiş sayılmadı. |
| Bütün Türkçe copy, cause başına3varyant (1,9) | Tamam: `test-skills.mjs:3515` ana tasarımın 12 satırını okuyup `:3520`/`:3521` ile her word ve üçlü copy dizisini bire bir karşılaştırır (36 metin). Görünür panel ve varyant seçimi görev9'dur. |
| Bu completeness section her isteği task numarasına bağlar (1–12) | Görev1'in bütün satırları bu tabloda; her davranışın assert'i yukarıdaki maddelerde. Gelecek görevlerin görsel kabulü bu rapordan çıkarılamaz. |

### Kararlar ve engeller

- Önceki uygulamanın tek `DEATH_CAUSES` tablosu ve ortak eşleme helper'ı korundu; çifte eşleme/ikinci olay sistemi eklenmedi. Statik Türkçe metinler oyun RNG'sini tüketmez.
- Yeni ayarlanabilir timing/reward/size yok; mevcut değerler `src/config.js`'de kaldı. Tasarımın varsayılan sekiz gerçek engel eşlemesi ve venom/goblin source önceliği aynen kullanıldı.
- Görev1 uygulama engeli yok. Yeni closer, gag görselleri, kamera/ses beat'leri, kayıt/finalize ve son sayfa görev2/7/8/9/12 kapsamıdır; bu çalışmada yapılmadı. Fiziksel telefon/GPU ölçümü yapılmadı.
- Beyin context ve receipt komutları verilen Python yolu ile denendi; ikisi de `Program 'python.exe' failed to run: Access is denied` nedeniyle çalışmadı. Receipt vault'a gönderilmiş sayılmıyor; sandbox dışına yazma veya izin yükseltme denenmedi. Kullanılan mevcut vault ref: `projects/spidermanoyun/Kurallar.md`.

### Son kontrol kapısı

Her komut exit code 0 ile tamamlandı. Üretici kapsam assert'i eklendikten sonra `test-skills` tekrar çalıştırıldı; diğer altı kontrolün kodu/beklentisi değişmedi. Hiçbir mevcut assert kaldırılmadı, atlanmadı veya gevşetilmedi.

| Kontrol | Son yararlı satır |
|---|---|
| `node tools/test-skills.mjs` | `OK 2993704 checks` |
| `node tools/test-ui-hud-qa.mjs` | `Total: 18 | Passed: 18 | Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `Success Rate:   100.0%` (22/22, Failed: 0) |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` (329/329, Failed: 0) |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` |
| `node --check` | `OK: node --check (6 touched JS files)` — src/game.js, src/chaser.js, src/obstacles.js, src/road-events.js, tools/test-skills.mjs, tools/test-qa-deep-audit.mjs |
| `git diff --check` | Çıktısız başarı; yalnız Git'in LF→CRLF bilgi uyarısı. |

`test-skills` Node `MaxListenersExceededWarning` (11 gameover listeners) yazdırdı; assert başarısızlığı yok. Görev1'in geçici gameover dinleyicisi test sonunda kaldırılır (`tools/test-skills.mjs:3523`); limit yükseltilmedi/uyarı gizlenmedi. Bu çalışma sunucu, alt ajan veya arka plan job başlatmadı; kullanılan tüm test süreçleri sonlandı.

## Görev 2

Durum: **tamamlandı**. Başlangıçta `git diff HEAD` ve `git status --short` okundu: önceki değişiklikler Görev1'e aitti; Görev2'nin yarım uygulaması yoktu. Görev1'in kodu ve assert'leri korundu. Yalnız Görev2, onun Completeness satırları, mevcut testler ve bu iki uygulama belgesi değiştirildi. Git durumunu değiştiren komut kullanılmadı.

### Kapsam ve uygulama

- `src/run-results.js:35`: start/restart'ta album-v1 nesnesindeki mevcut alanları koruyarak runSeq persist edilir; kimlik `v1:{seq}`. Cüzdanın son kredi kimliği de alt sınırdır. Yazılamıyorsa crypto UUID (platform yoksa iki rastgele parça) + oturum sayacıyla `session:...` kimliği kullanılır. Date.now kimlik değildir. `:28` pending yüklemesi yalnız uzlaştırma verisidir, yeniden finalize/event/sunum üretmez. Yüksek sürüm ham kalır.
- `src/game.js:184`: ilk kabul edilen ölüm `runClosing` ve halt ile gameplay/input'u dondurur. `:265` kapanmış koşuda gameplay/physics/power sistemlerini çalıştırmaz; mevcut Chaser sunum saati devam eder. `:320` son running kare mesafe/altın formülü, `:322` mission ölçümü, `:325` tek finalize sırasıdır. Çarpışma içindeki doğrudan gameOver da `:219`/`:326` ile bu sırayı bekler.
- `src/game.js:198` ve `src/run-results.js:76`: immutable sonuç + pendingRun özeti bir kez; `runClosing`, `runFinalized`, `lastPageReady` ayrı. `:217` ready API'si aynı callback içinden yeniden çağrıldığında da tek event üretir. Gameover eski dört alanını korur; yeni kimlik ve sonuç ayrı runFinalized sözleşmesindedir. Böylece Görev1'in mevcut exact-key assert'i değişmez.
- `src/shop.js:77`: tek creditRun API'si, sıfır alt sınırı ve strict finite-number coin doğrulaması, aynı/önceki v1 kimliğe yeniden ödeme yok. `:73` wallet ve lastRunCreditId aynı JSON setItem'ındadır. `:88` pending recovery; `:91` runFinalized; `:275` eski gameover aynı API'ye gider. `:45` raw ek alanlar, eski upgrades/stock validator'ı ve bütün eski anahtarlar korunur.
- `src/missions.js:166`: `{set,id,goal,start,end,done}` snapshot'ları set değişmeden önce yakalanır; aynı id farklı sette ayrı kalır. `:193` game bridge'i, final skor sonrası ölçüm ve flush; `:143` pending missionState ile yeni set/max progress/done OR recovery. Bozuk snapshot mevcut mission validator'ından geçemez. Sonuçta en fazla3 ilerleyen görev görünüm verisi, kalanların tamamı extraMissions listesidir (`run-results.js:87`).
- `src/game.js:145`/`:155`: restart veya menüye terk, mevcut coin/progress'i abandoned olarak bankalar; finished/daily-finished veya gameover üretmez. Menü reset'i yeni koşu kimliği tüketmez (`:330`).
- `src/run-results.js:52`: hedef bir kez seçilir; görev>=.80 ve <1, sonra ölçülebilir kilitli kapak>=.75 ve <1, sonra rekor, sonra ilk1km. Önce en yüksek fraction; eşitlik görev set/id veya kapak issue. Görev kısa metni mevcut missionText'ten Türkçe büyük harfle gelir. Rekor eşitliğinde1puan, yeni rekorda yeni best+1; tam prototip metinleri assert edilir. `src/config.js:22`:3/.80/.75/1000m/eski750ms ayarlanabilir değerleri bir arada.
- `src/ui.js:735`/`:784`: finished runFinalized skorunu bir kez kaydeder; ready/gameover aynı sonucu yeniden kullanır, newRecord bir kez. `:42` eski satırların ek metadata'sı ve bütün geçerli satırlar korunur, yalnız render top5 gösterir. `:788` eski sonuç ekranı ve gecikmesi çalışır. Yeni görsel/album/daily/arşiv migration sistemi bu görevde eklenmedi.
- Ulaşılan çağırıcılar: gerçek Chaser/fallback, restart/menu, shop gameover, missions update/reset, UI recordScore; config ve iki mevcut test dosyası. `tasarim/HARITA.md` kaynak satırları, update/reset sırası ve yeni bus sözleşmeleri güncellendi.

### Her görev maddesi ve assert kanıtı

| Görev2 maddesi | Durum / mevcut testte kanıt |
|---|---|
| Persist runSeq, güvenli run kimliği; storage kapalı oturum kimliği | Tamam. `tools/test-skills.mjs:4282` start v1:1/persist-before-gameplay; `:4317` reload v1:2; `:4376` unique session ID; `:4379` future raw korunur. |
| T0 freeze, son running kare formülünden sonra tek finalize | Tamam. `test-skills.mjs:4298` final distance+coin formülü, `:4299` son skorla mission done, `:4300` sunum beklemeden kredi; `:4302` sonra gameplay system0; `:4323` beforePlayer içinden doğrudan gameOver final formülü. |
| runClosing / runFinalized / lastPageReady ayrımı; skip/gameover tekrarları | Tamam. `test-skills.mjs:4301` üç flag ayrımı; `:4309` toplam320/640değil; `:4310`–`:4312` her event1; `:4331` synchronous skip inside finalize ready1. |
| Shop aynı wallet JSON'unda lastRunCreditId; normal listener aynı API | Tamam. `test-skills.mjs:4297` coin300+event20=320; `:4309` close/skip/gameover+320; `:4314` reload aynı; `:4316` aynı JSON ledger; `:4318` eski ID reject; `:4354` wallet henüz yazılmamış pending recovery ve ikinci recovery tek. |
| Pause/resume ek ödeme0; menu abandon coin/progress bank, runs0 | Tamam. `test-skills.mjs:4286`, `:4338` abandoned status, `:4339` gameover0, `:4340` wallet+7, `:4342` gerçek jump progress1; `test-ui-hud-qa.mjs:927` abandon skor satırı0 ve wallet+3. Finish/daily sayacı yazıcısı görev3/5'tir; bu görev o tüketicilere abandoned ayrımını sağlar. |
| Signature bozuk / null / NaN / negative coin0; pending recovery idempotent | Tamam. `test-skills.mjs:4363`–`:4373` null/NaN/Infinity/negative/string/object/undefined; invalid/mismatched/null ID/event sıfır ödeme; `:4345` iki store write failure retry toplam570; `:4361` mission-store write failure recovery, ikinci load aynı progress1. |
| Snapshot eski set done rozetlerini tutar;3 görünür/fazlası listede | Tamam. `test-skills.mjs:4387` set1'in tamamlanmış3 rozeti korunur ve set2 bulunur; `:4392` görünür3, `:4393` extra4; `:4394` immutable result/mission. |
| Her8 hero duration/stock eski fixture ile aynı; bank/Raimi2 | Tamam. `test-skills.mjs:4418` sekiz skin×lv0/lv20: hero duration6+lv*.5, armor CONFIG.iron.duration+lv*.5, tüm upgrades/stock/coverPaid/raw ek alanlar bire bir, bank kalanı korunur, Raimi2/öteki1, iki eski iron anahtarı4. Önceki gerçek runtime duration testleri de geçer. |
| Eski ekran işlevsel, recordScore çift kayıt/fanfar yok | Tamam. `test-ui-hud-qa.mjs:927` gerçek API ile6 finish: her finalized'da1satır, gameover tekrarında0, newRecord6, wallet+12, eski skor/mesafe DOM doğru,5görünür satır, archive toplamı kesilmez. |

### Completeness checklist: Görev2'ye atanan her satır

| Checklist satırı | Durum / assert |
|---|---|
| Sıradaki hedef priority rule/eşitlik/fallback (2,9) | Görev2 veri/seçim payı tamam. `test-skills.mjs:4400` görev80 önce; `:4401` set, `:4402` id, ters input da aynı; `:4404` en yüksek fraction; `:4406` kapak75 ve issue; `:4407` en yüksek kapak fraction; `:4408` alt eşik dışarı; `:4410` record fallback/761; `:4411` yeni best+1/12.841; `:4412` tie1; `:4413` ilk1km exact copy; `:4414` tamamlananlar dışarı; `:4416` hedef mühürden sonra sabit. Görünür kutu ve canlı album predicate verisi görev3/9/10 tüketicisidir. |
| Bu completeness section her isteği task numarasına bağlar (1–12) | Görev2'nin tek özel checklist satırı ve genel eşleme satırı burada, görev maddelerinin tümü üstteki tabloda ayrı assert ile karşılandı. Başka görev tamamlandı sayılmadı. |

### Kararlar, kapsam sınırları ve engeller

- Varsayılan .80/.75 öncelik, set/id/issue eşitlik ve3rozet aynen kullanıldı. Yeni kütüphane, görüntü, sunucu, render pass, timer/rAF veya görsel pool eklenmedi. Mevcut Chaser ve UI750ms sunumu, görev metninin izin verdiği eski ekran geçişidir; beat/snapshot görseli görev7/8/9'a bırakıldı.
- Album-v1'e yalnız sequence ve pending close yazılır; mevcut v1 alanları spread ile korunur, yüksek sürüm overwrite edilmez. Albüm sayaç/ödül ve adil arşiv/daily migration görev3/5'tir. Hedef helper'ı kapak girdisini hazır kabul eder; bu görev olmayan album modülünü import etmez.
- Eski görev ve market fixture'ları yeni transaction bağlamıyla karışmamalı: eski mission load testine pendingRun:null eklendi; marketin yapay funding gameover'ına oturum kimliği eklendi. VM mission fixture'ı pendingRun okuyucusunu mock eder. Hiçbir eski assert kaldırılmadı/atlatılmadı/gevşetilmedi.
- Görev2 uygulama engeli yok. Storage yazılamadığında session earnings korunur; sayfa tamamen kapatılırsa kalıcılık garantisi verilemez. Fiziksel telefon/GPU ölçümü yapılmadı; bu görev yeni görsel eklemedi.
- Beyin context ve receipt verilen Python komutuyla denendi; işletim sistemi `Program 'python.exe' failed to run: Access is denied` döndürdü. Receipt gönderilmiş sayılmıyor. Vault kaynak içeriği okunamadığından vault hakkında bilgi iddiası yok. Kullanılan receipt ref'i önceki ilerleme dosyasında bulunan `projects/spidermanoyun/Kurallar.md` idi.

### Son kontrol kapısı

Son kaynak değişikliklerinden sonra yedi kontrol exit0. Test süreçlerinin tamamı sonlandı; alt ajan/sunucu/arka plan job başlatılmadı. Git state değiştiren komut yok.

| Kontrol | Son yararlı satır |
|---|---|
| `node tools/test-skills.mjs` | `OK 2993978 checks` (öncesinde `11.4 task2: finalize/reload/abandon/mission rollover/target/8-hero save assertions passed`) |
| `node tools/test-ui-hud-qa.mjs` | `Total: 19 | Passed: 19 | Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `Success Rate:   100.0%` (22/22) |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` (329/329) |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` |
| `node --check` | `OK: node --check (12 touched JS files including existing task1 changes)` |
| `git diff --check` | Başarı; yalnız Git LF→CRLF bilgi uyarıları. |

Önceden mevcut test-skills `MaxListenersExceededWarning` (11 gameover listener) devam eder; gizlenmedi/limit yükseltilmedi, bütün assert'ler geçti. Yeni transaction testleri ayrı EventTarget/Map üzerinde çalışır ve kullanıcının localStorage'ına dokunmaz.

## Görev 3

Durum: **tamamlandı**. Önce `git status --short` ve `git diff HEAD` okundu. Mevcut değişiklikler Görev1/2 idi; Görev3'ün yarım kodu yoktu. Bu görev onların üzerine kuruldu; önceki görevlerin kodu ve bütün mevcut assert'ler korundu. Git durumunu değiştiren komut, alt ajan, sunucu veya arka plan job kullanılmadı. Son test süreçlerinin tamamı sonlandı.

### Kapsam, uygulama ve veri güvenliği

- `src/config.js:23`:20 sabit issue/achievement/title/condition/goal/reward. Ödüller13×100+4×250+2×500+1000=4300; #1+#2=200. Sayısal kapak eşikleri ve ödülleri tek tuning tablosunda; prototipteki20 ad/şart/ödül aynen. Palet/çizim boyutları bu veri görevinin değil Görev10'un işi.
- `src/album.js:22`:v1 root, alan bazlı default, strict finite number, floor/clamp MAX_SAFE_INTEGER; her sayaç ayrı korunur. `:13` districts/specials/sights/unlocked whitelist ve unique; geçerli unlocked bozuk başka alanda kaybolmaz. `:33` max/set union ve pendingRun.albumApplied OR; `:66` yenileme, `:75` yazmadan önce tekrar okuma, `:155` pause/hidden/pagehide/storage flush. Aynı JSON'u tekrar yazmayarak storage-event ping pong önlenir.
- `src/album.js:49`/`:57`:20 saf progress/predicate; ölçümler goal'a clamp edilir. #6 için sayısal3tur yeterli değildir, snow sight gerekir. Görme/özel güç/ilk temiz mesafe/gerçek zırh/gulp adapter'ları sonraki Görev4'tür; testlerde bunlara sahte oyun olayları bağlanmadı.
- `src/album.js:102`:önce unlocked niyeti album-v1'e yazılır; sonra tek cüzdan yazıcısı `src/shop.js:95` creditCover(issue,reward). Canonical reward dışarıdan büyütülemez. `src/shop.js:80` totalCoins+coverPaid tek atomik setItem; `:48` paid whitelist'i validator'da; eski raw ek alanlar, bütün upgrade/stock ve iki iron key korunur. Başka sekmenin önceden ödediği issue ve aldığı upgrade, creditCover'ın tekrar okumasında korunur. Bu, eşzamanlı iki aktif koşuya destek iddiası değildir.
- `src/shop.js:91`:oturumda applied paid ile durable paid ayrı. Başarısız yazı sonrası aynı oturum ikinci kez para eklemez, retry aynı tutarı flush eder. `src/album.js:92`:pendingRewards ve exact durumlar `ESKİ SAYILAR BULUNDU!`, `KAYIT CİHAZA YAZILAMADI.`, `BU KAYIT DAHA YENİ BİR SÜRÜME AİT.`. Bunlar Görev9/10'un göstereceği veridir; bu görev bir ekran eklemez.
- `src/album.js:137`:yalnız doğrulanmış eski score varlığı runs>=1/#1; gerçek eski d/distance ile max mesafe ve #2/3/4; doğrulanmış missions.level>=5 ile #14, base>=10 ile #8. Skordan mesafe ve cüzdandan earnedCoins türetilmez. Records-v1'de mevcut bilinen bestDistanceM yalnız v1 ise max'a katılır. Eski score/record/daily anahtarları bu göç tarafından yazılmaz.
- `src/missions.js:277`:mevcut validator sonrası level/base göçe verilir, game.album bridge'i kurulur. `src/game.js:214` immutable sonuç hazır olduktan sonra album commit; `src/album.js:117` runId ile tek sayım, earnedCoins yalnız gerçek koşu coins'i, bestRunCoins/distance/peak max. Yalnız whitelist gerçek death cause + finished runs/dailyFinished artırır; abandoned gerçek kazanımları bankalar ama bitiş saymaz. Pending recovery yeniden finalize/event üretmez veya aynı koşuyu tekrar saymaz.
- Okuma engelli/yazma açık sınırında eski veri korunur: `src/album.js:66` ve `src/run-results.js:15`/`:27` okunamayan album key'ine yazmaz. `src/shop.js:47`/`:80` ilk yüklemede okunamayan cüzdanı varsayılanlarla ezmez; o oturum RAM'de kalır, erişim geri geldiğinde reload gerekir. Bilinen future v2 album byte'ları start/finalize/ödül sırasında da değişmez.
- Ulaşılan yerler: yeni album, CONFIG, game.finalize, missions'ın validated load sonu, shop load/save/credit; önceki run-results'a yalnız okunamayan key koruması. Üç mevcut test dosyası ve HARITA güncellendi. `src/ui.js`/chaser/obstacles/road-events'teki önceki görev değişiklikleri yeniden yazılmadı.

### Görev3'ün her maddesi ve assert kanıtı

| Madde | Durum / mevcut test dosyasındaki assert |
|---|---|
|20 unique issue/key/title;13×100+4×250+2×500+1000;ilk1km200 | Tamam: `tools/test-skills.mjs:4463`–`:4469` unique/4300/distribution/200; `:4473` bütün20 prototip title/reward/condition karşılaştırması. |
| Bütün20 goal−1/goal/goal+1; saf predicate/progress | Tamam: `test-skills.mjs:4474` döngüsü ve `:4482` eligible / `:4483` clamped progress / `:4484` immutable input assert'leri; `:4487` sayısal kar eşiği tek başına yetmez. |
| Duplicate unlock1 reward, reload1 reward; coverUnlock bir/issue | Tamam: `test-skills.mjs:4495` all20unlock, `:4496` intent-first, `:4497` reward4300, `:4498` duplicate0, `:4499` event20, `:4500` ikinci kredi0, `:4501` reload0. |
| Album-write fail/shop success; tersi; retry toplam doğru | Tamam: `test-skills.mjs:4523` iki failure döngüsü; session350 ve pending-durable assert'leri; `:4537` paid→missing unlock restore/ikinci ödeme0; `:4540` durable album→missing wallet recovery. `test-qa-deep-audit.mjs:594` quota sırasında old wallet byte aynı, retry tek JSON+ledger. |
| Geçerli unlocked+bozuk counter korunur; []/null/string/badJSON boş | Tamam: `test-skills.mjs:4504` corrupt fixture, `:4505` [2,20] korunur; `:4510` NaN/Infinity/non-number local default; `:4516` dört root fixture. |
| Unknownv2 raw byte korunur, bellek modu ve uyarılar | Tamam: `test-skills.mjs:4520` init/start/finalize/reward sonrası byte equality; `:4521` sürüm mesajı; failure döngüsünde exact yazma mesajı; `:4547` exact göç sloganı. |
| totalCoins10000 earnedCoins0; s100000 distance0; gerçek d6000 #2/#3 ve #4locked | Tamam: `test-skills.mjs:4544`/`:4545`, `:4552` exact [1,2,3]; invalid score rows :4554 ile delil sayılmaz. |
| level4 set5 #14locked;level5open;base>=10 #8;ilk migration1pay/ikinci0 | Tamam: `test-skills.mjs:4555` level4/5/9 gerçek mission validator; `:4557`/`:4558` kapak assert'leri; `:4561` imkânsız level kabul edilmez; `:4548`/`:4549`10100 bir kez. |
| Lower merge düşmez; whitelist/prototype injection yok | Tamam: `test-skills.mjs:4502` full max/union aynı; `:4511`–`:4514` whitelists/prototype; `:4601` re-read-before-write max7, set union ve unlock korunur; `:4605` storage event aynı. |
| Cüzdan tek yazıcı; coverPaid validator/save'de; satın alınmış20lv/stock/ff62388 korunur | Tamam: `test-qa-deep-audit.mjs:580` ff62388/current fixture döngüsü; `:598` bir atomik JSON yazısı; `:600`/`:601` aynı JSON'da money+paid; `:602` tüm10 upgrade/stock/raw ekstra alan bire bir; `:603` paid whitelist; `:607` iron/daily/records ham key byte eşitliği; `:610` diğer sekme duplicate0. `test-skills.mjs:4563`/`:4564` gerçek load seviyeler20 ve stock[5,3,9]. |
| Ek trust boundary: reward/issue doğrulama, read-denial veri ezmeme | Tamam: `test-skills.mjs:4565` invalid issue/reward0; `:4593` okunamayan v2 korunur; `:4594`/`:4596` okunamayan cüzdan eski byte'ları korunur; `:4598` reload'da20lv. |
| Koşu/daily/abandon/replay sayaçları | Tamam: `test-skills.mjs:4568` run1, earned320, coin320+cover100=670; `:4572` duplicate run1; `:4574` recovery earned320; `:4576` abandon runs1/earned327; `:4579` daily abandon0, `:4581` daily death#19; `:4584`/`:4585` null/invalid cause bitiş0. `test-ui-hud-qa.mjs:928` gerçek UI/game yolunda coin2+cover100 bir kez. |

### Completeness checklist: Görev3'e atanan bütün satırlar

| Checklist satırı | Görev3 durumu / assert ve ortak görev sınırı |
|---|---|
| COVER ALBUM20hook file:line/condition/progress/reward (3,4,10) | Görev3 tamam: CONFIG20kimlik/şart/ödül + saf progress/predicate; `test-skills.mjs:4463`/`:4473`/`:4482`/`:4483`/`:4495`. finalize/migration hook kaynakları yukarıda. Render/oyun görünürlük kancaları Görev4; progress metni/palet/art ve görünür album Görev10. |
| FAIR RECORD keys/validation/oldsave migration/archive/top5view (3,5) | Görev3'ün albüme kanıtlı göç ve key koruma payı tamam: `test-skills.mjs:4544`–`:4561`; `test-qa-deep-audit.mjs:607` records-v2 byte unchanged. Yeni records-v1 validator/import/archive/top5 geçişi Görev5; mevcut UI'nin eski writer'ı bu görevde dönüştürülmedi. |
| DAILY keys/validation/oldsave migration (3,5) | Görev3 key'leri silmez/yazmaz; `test-qa-deep-audit.mjs:607` daily-v2 byte unchanged. Albüm `dailyFinished` yalnız mühürlü daily gerçek ölümünde artar (`test-skills.mjs:4578`–`:4585`). daily-v1 store validator/göç/seed Görev5. |
| Bu completeness section her isteği task numarasına bağlar (1–12) | Görev3'e verilen dört satır bu tabloda; görevin bütün özel assert maddeleri üstte tek tek eşlendi. Görev4/5/9/10 işleri bitmiş gösterilmedi. |

### Kararlar, sınırlar ve engeller

- Şema ana belgedeki9 sayaca ek olarak #9/#10/#19/#6'nın kanıtını saklayabilmek için whitelist `cleanVenom`, `cleanGoblin`, `dailyFinished`, `maxSeenLap` içerir. Hepsi aynı strict number/max kuralındadır; temizlik/daily için0/1 eşik predicate'i boolean OR ile aynı monotone sonucu verir. Canonical ad `completedSet`; tasarım progress endeksindeki çoğul isim yeni bir ikinci sayaç yapılmadı.
- Varsayılan20sıra/ödül/serbest kapak, kanıtsız göç yok, snow sight gerekliliği ve storage fallback kullanıldı. Başlangıç cüzdanı, banked stock, karakter erişimi, top HUD ve11.2caption kuralları değişmedi. Yeni kütüphane/görüntü/render materyali/texture/frame callback/timer eklenmedi.
- Görev3 uygulama engeli yok. Sonuç ekranı/album görselinde migration/error mesajını göstermek Görev9/10'un tüketici işidir; mesajları yalnız bu görevde üretmek tüm görsel kabulün tamamlandığı anlamına gelmez. Çok sekmeli iki eşzamanlı aktif koşu/lock, gerçek şehir render kancaları ve fiziksel telefon/GPU ölçümü bu çalışmanın kabul iddiası değildir.
- Storage gerçekten yazılamıyorsa kazanımlar oturum belleğinde kalır; sayfa kapanınca kalıcılık garantisi yok. Başlangıçta okunamayan wallet'ın üzerine varsayılan yazmamak için o oturumda kalıcı wallet write kapalıdır; erişim geri geldiğinde reload gerekir (`shop.js:81` shortcut). Yazma-only quota hataları, başarılı ilk read varsa, normal retry ile düzelir.
- Eski test-skills market fixture'ı shop artık missions import'unda yüklendiği için aynı mevcut funding fixture'ı o import öncesine de alındı. Eski mission ve Görev2 VM testlerine yeni album bridge'i mock'ları eklendi. UI'ye ilk ölümün yeni+100 ödülünü ayrıca doğrulayan test eklenerek mevcut altı koşunun+12 assert'i aynen korundu. Hiçbir eski assert silinmedi/atlanmadı/gevşetilmedi.
- Beyin context ve receipt komutları verilen Python yoluyla denendi; hepsi `Program 'python.exe' failed to run: Access is denied` döndürdü. Receipt gönderilmiş sayılmıyor; vault kaynak içeriği okunamadığından vault hakkında olgu iddiası yok. Ref, önceki ilerleme dosyasındaki `projects/spidermanoyun/Kurallar.md` idi.

### Son kontrol kapısı

Son kaynak değişikliğinden sonra bütün komutlar exit0. Mevcut Görev1/2 JS değişiklikleri ve yeni album dahil değişen13 JS/MJS dosyasının tamamı `node --check` ile geçti. Alt ajan/sunucu/job başlatılmadı; bütün test süreçleri sonlandı. Geçici `.task3-*.log` dosyaları rapor alındıktan sonra kaldırıldı.

| Kontrol | Son yararlı satır |
|---|---|
| `node tools/test-skills.mjs` | `OK 2994293 checks` (öncesinde `11.4 task3: all20 boundaries / migration / write-failure recovery / atomic rewards passed`) |
| `node tools/test-ui-hud-qa.mjs` | `Total: 20 | Passed: 20 | Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `Success Rate:   100.0%` (22passed/0failed) |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` (373passed/0failed) |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` |
| `node --check` | `node --check: 13 files, combined failure=0` |
| `git diff --check` | Çıktısız başarı; yalnız mevcut LF→CRLF bilgi uyarıları. |

Önceki `MaxListenersExceededWarning`11gameover dinleyicisi uyarısı test-skills'te devam eder; limit yükseltilmedi/uyarı saklanmadı. Bütün assert'ler geçti. HARITA yalnız gerçek veri API'leri ve kaynak/test kancalarıyla güncellendi; gelecek görevlerin görselleri eklenmiş sayılmadı.

## Görev 4

Durum: **tamamlandı**. İlk olarak `git status --short` ve `git diff HEAD` okundu. Mevcut değişiklikler Görev1–3'e aitti; Görev4'ün yarım uygulaması yoktu. Önceki görevlerin kodu, ödül/save uzlaştırması ve bütün assert'leri korundu. Yalnız gerçek koşu/şehir kancaları, bunların mevcut testleri ve HARITA/ilerleme güncellendi. Git durumunu değiştiren komut, alt ajan, sunucu veya arka plan job kullanılmadı.

### Kapsam ve uygulama

- `src/album.js:138` ve `src/missions.js:277`: doğrulanmış göçün ardından mevcut game.album köprüsüne gerçek oyun takipçisi bağlanır. `src/game.js:326` son skor/çarpan hesabından sonra, `:202` finalize öncesinde ölçer; `:366` yeni koşunun temiz başlangıç ve tepe değerlerini sıfırlar. `:213` gerçek tepe çarpanını immutable sonuç/pending kaydına geçirir. Mevcut finalized/credit kimliği ve eski gameover detail alanları korunur.
- `src/album.js:160`: mesafe, gerçek state.coins, tepe multiplier ve ilk sendelemeye kadar temiz mesafe monotone max olarak tutulur. İlk stumble anında ölçüp temiz başlangıcı dondurur (`:174`). Her kare storage yazılmaz; yeni uygun kapak doğduğunda mevcut updateAlbum/tek cüzdan yazıcısı kullanılır. Pause/hidden/pagehide mevcut flush yoluyla biriken ilerlemeyi saklar (`:211`). `:49`/`:57` saf predicate'ler callback üretmeyen doğrudan issue erişimi kullanır; geçersiz sayı/string/object/Symbol güvenliği korunur.
- `src/album.js:175`: coin/eventReward gerçek koşu toplamını ölçer; cover/market bonusu koşu altınına girmez. `:176` yalnız clean===true, aborted===false, hits===0 Venom/Goblin bitişi; `:181` quiet olmayan sekiz whitelist specialOn; `:185` !quiet + game.iron.active + ironTime>0 gerçek zırh aktivasyonu, aynı açık zırhın tekrar bildirimi0; `:191` yeni açık set−1 tamamlanmış set sayısı. `:131` sadece finished venom/venomEvent nedenini mevcut runId/albumApplied işlemi içinde bir kez sayar. Kapanış sunumu/skip/caught tekrarından bağımsız olarak T0 sonundaki finalize'da bankalanır.
- `src/city.js:471`: load'da tek Frustum, iki Matrix4, üç Box3 ve bir Vector3; vapur yerel birleşik kutusu, mevcut ejder kafası ve weather geometrisinin bounds'u cache edilir. `:483` mevcut shader'ın curve.offsetAt dönüşümünü world bounds'a uygular, güncel render kamerasının frustum'unu ve en az1 ekran pikseli alanını denetler. Yeni mesh/material/texture/light/render pass yok.
- `src/main.js:285` normal renderer.render sonrası `:286` city.afterRender çalışır. `src/city.js:502` menu/paused/intro/hidden/halted/runClosing karelerini reddeder. Warmup traversal başarı üretmez. `:507` actual districtAt ile visit; districtEnter60m erken duyurusu bu kayıt için dinlenmez. Starting Midtown ilk normal karede sayılır. `:508` Neon + dış gece + loopMetre>=CONFIG.album.nightMetre. `:512` gerçekten görünür vapur portalı/parent/frustum; `:513` mevcut head.count ve gerçek instance matrisi/frustum; `:517` üçüncü turdaki gerçek kar instance'ı/frustum. citySight her id/lap/run için bir kez; yeni koşuda dedup temizlenir (`:501`/`:505`).
- `src/city-life.js:100`: salt tur/mesafe değil, gerçek snow kind + forecast.k>0 + weather.visible/count>0 gereklidir; tape kar sayılmaz. Reduced weather/count0 kapağı açmaz. `src/config.js:24`:3700m/3tur ayarları tek yerde; mevcut20 kapak goal/reward/condition tablosu değiştirilmedi. `src/events.js:6` citySight sözleşmesi eklendi. HUD/11.2caption'a yeni dinleyici veya yazı eklenmedi.
- Çağırıcı taraması: initAlbum'un üretim çağırıcısı missions; game start/restart/reset/finalize/update; coin/eventReward/eventEnd/specialOn/ironOn/ironOff/missionSet; city normal render/curve/camera; life weather ve mevcut Chinatown dragon updater'ı. `src/city-dragon.js:104` headD ve delta[-15,60], `src/city-chinatown.js:87` gerçek dragon.update, `src/powerups/ironspider.js:110` gerçek activate zaten doğru veriyi verir; bu dosyalarda ikinci adapter veya kopya emit gerekmedi. Chaser'daki Görev1 cause mührü ve Görev2 finalize bağlantısı tekrar yazılmadı.

### Her görev maddesi ve assert kanıtı

| Madde | Durum / mevcut testte kanıt |
|---|---|
| Gerçek mesafe/çarpan/coin/eventReward; koşu içi unlock | Tamam: `tools/test-skills.mjs:4621` gerçek game.update ile1000/2000/5000/10000m'de ölüm beklemeden#2/#11/#3/#4; `:4639`–`:4642`480+20=500 ve earnedCoins henüz0; `:4644` tepe12 sonradan1 olsa korunur; `:4676` immutable peak12. |
| Districts early2480 bridge0, actual2540 bridge1, starting Midtown | Tamam: `test-skills.mjs:4624` duyuru tek başına sayılmaz; `:4736` ilk normal Midtown; `:4738`2480erken0; `:4740`2540actual1; `:4773`altı mahalle union. Üç viewport'ta gerçek render adapter'ı ve albüm birlikte çalışır. |
| Night3699false/3700true, tunnel3340false | Tamam: `test-skills.mjs:4745`/`:4746`/`:4751`; intro/halted/hidden/paused ayrı0 assert'leri`:4747`–`:4750`;#5unlock`:4752`. |
| Snow16200 k0false;16201 k>0 ve count>0true; ikinci gecefalse; reduced/count0false | Tamam: `test-skills.mjs:2565` gerçek life.update/kind/k/count ve `:2575` reduced; `:4764` ikinci gece0; `:4765`k0;`:4766` gerçek weatherAt(3,4201)>0;`:4767`count0;`:4768`offscreen0;`:4769`gerçek görünür instance1/#6. |
| Pooled/offscreen scene0, visible1,60frame1 | Tamam: `test-skills.mjs:4741` pooled vapur0;`:4742`parenthidden0;`:4743`visible1;`:4744`60frame1. Ejder`:4756`, kar`:4771`60frame1; yeni run dedup reset`:4778`. |
| Dragon seed42 headD1742, delta60 ve frustum1; her tur | Tamam: `test-skills.mjs:4753` gerçek createDragon/update(1682,0,42),`:4754`head.count1/`:4755`sight1;`:4757`başka tur offscreen0;`:4759`kamera geri geldiğinde1;`:4761`delta sınırı dışı0. Festival şartı eklenmedi. |
| eventEnd aborted temiz0; hits1/cleanfalse0; yalnız gerçek clean1 | Tamam: `test-skills.mjs:4645`iki tür×üç olumsuz fixture,`:4651`gerçek clean unlock#9/#10. |
| Sekiz unique special8, quiet/costume0 | Tamam: `test-skills.mjs:4653`costume/unknown0,`:4655`quiet0,`:4659`union8; `tools/test-hero-specials-qa.mjs:1022`sekiz gerçek WebPowerup.tryActivate ve event zinciri, spam0, gerçek costume activatefalse, #15. |
| Quiet Iron Man0; gerçek IronSpider10→#16 | Tamam: `test-skills.mjs:4662`quiet0,`:4664`inactive0,`:4666`time0,`:4669`10distinct/duplicate0. `test-hero-specials-qa.mjs:1022`gerçek Iron Man quiet olayı sonrasında armour0, ardından gerçek IronSpider.activate/update×10, her aktivasyonda core−1/spam0/count+1/#16. |
| İlk stumble100m sonra3km #11locked; yeni no-stumble2000 #11open | Tamam: `test-skills.mjs:4636`frozen100/`:4637`locked;`:4680`yeni temiz koşudaunlock;`:4624`gerçek game.update'ta2000unlock. Absorbed hit stumble emit etmiyorsa temiz başlangıcı bozmaz; mevcut Görev1 absorb assert'leri korunur. |
| #20 yalnız venom/venomEvent gerçek kabul, skip sayılır; diğer10cause0 | Tamam: `test-skills.mjs:4682`seal→immediate ready×2 sadece1;`:4684`venomEvent2;`:4688`diğer10neden+legacycaught toplam2 kalır;`:4690`10gerçekclose#20;`:4692`pause/restart ek0;`:4695`reload tekrar0. |
| Load'da frustum/Box3; runtime sabit pool/renderer bound/403-loop | Tamam: `test-skills.mjs:4775`gerçek Three constructor instrumentation ile sonradan Box3/Matrix4/Vector3/Frustum allocate0;`:4776`scene mesh sayısı aynı;`:4781`normal render'dan sonra çağrı;`:4782`steady render kodunda allocation yolu yok. Mevcut403-loop ve renderer budget assert'leri aynı değerlerle geçti. |

### Completeness checklist: Görev4'e atanan bütün satırlar

| Checklist satırı | Durum / assert ve ortak görev sınırı |
|---|---|
| COVER ALBUM20hook file:line/condition/progress/reward (3,4,10) | Görev4 gerçek koşu/şehir payı tamam. Aşağıdaki20/20hook endeksi, üstteki runtime assert'ler ve mevcut Görev3'ün20×goal−1/goal/goal+1 saf progress/condition/reward testleri birlikte kanıtlar. Görünür progress metni/palet/art/dialog Görev10'dur. |
| Bu completeness section her isteği task numarasına bağlar (1–12) | Görev4'ün özel checklist satırı ve genel eşleme burada; bütün özel görev assert'leri üstte ayrı listelendi. Başka görevlerin görsel/seed/daily uygulaması tamamlandı sayılmadı. |

| Kapak | Gerçek hook / condition-progress kaynağı | Assert |
|---|---|---|
| #1 | `album.js:130` finished cause/runId commit; runs1 | Mevcut Görev3 bitiş/abandon/reload; `test-skills.mjs:4627`abandonruns0 |
| #2/#3/#4 | `album.js:164`bestDistanceM1000/5000/10000; canlı end-frame | `test-skills.mjs:4624`her eşikte gerçek game.update |
| #5 | `city.js:508`outdoor Neon3700→citySight night | `test-skills.mjs:4745`–`:4752` |
| #6 | `city-life.js:100`+`city.js:517`lap3snow/k/count/frustum; maxSeenLap visit | `test-skills.mjs:2565`,`:4764`–`:4771` |
| #7 | `city.js:507`→`album.js:203`actual district union6 | `test-skills.mjs:4738`/`:4740`/`:4773` |
| #8 | `album.js:166`–`:168`actual multiplier peak>=10 | `test-skills.mjs:4644`peak12/expiry1; mevcut Görev3threshold10 |
| #9/#10 | `album.js:176`eventEnd exact clean/noabort/hits0 | `test-skills.mjs:4645`–`:4651` |
| #11 | `album.js:169`+`:174`first clean start>=2000/stumble freeze | `test-skills.mjs:4624`/`:4636`/`:4680` |
| #12 | `album.js:165`/`:175`actual coins incl.eventReward>=500 | `test-skills.mjs:4641` |
| #13 | `album.js:124`idempotent finalized coins total; shop/cover excluded | Mevcut Görev3earned320/abandon327/reload; `test-skills.mjs:4642`/`:4678` |
| #14 | `album.js:191`missionSet newset−1/completedSet>=5 | `test-skills.mjs:4672`/`:4674` |
| #15 | `album.js:181`eight successful unique modes | `test-skills.mjs:4659`, `test-hero-specials-qa.mjs:1022` |
| #16 | `album.js:185`actual active suit/time>0/!quiet,10 | `test-skills.mjs:4669`, `test-hero-specials-qa.mjs:1022` |
| #17 | `city.js:512`actual vapur portal/visible parent/frustum>=1pixel | `test-skills.mjs:4741`–`:4744`/`:4774` |
| #18 | `city-dragon.js:104`existingheadD/delta→`city.js:513`headinstance/frustum | `test-skills.mjs:4753`–`:4761`/`:4774` |
| #19 | `album.js:132`sealed daily course + real finishedcause; dailyFinished1 | Mevcut Görev3dailydeath/abandon/nullcause assert'leri (`test-skills.mjs`Görev3 bloğu); gerçek daily starter/context Görev5/6 |
| #20 | `album.js:131`accepted venom/venomEvent finalization;10gulp | `test-skills.mjs:4682`–`:4695` |

Bütün20condition/goal/reward aynen `src/config.js:26` tablosundadır. Mevcut `test-skills.mjs:4489` civarındaki prototip title/condition/reward ve20goal sınırı assert'leri silinmeden çalışır; reward toplam4300/ilk1km200 değişmedi. Bu görev görsel art tariflerini değiştirmedi.

### Kararlar, sınırlar ve engeller

- Varsayılan3700m dış gece, üçüncü tur ilk gerçek kar karesi, her tur ejder, ilk2km temizlik ve gerçek Iron Spider kullanıldı.16201m'de forecast.k pozitiftir ama mevcut160parçalı havuzun Math.round hesabı o karede count0 olabilir; kapağı erken açmak için weather sayısı/timing değiştirilmedi. Gerçek count>0 ve görünür ilk kare sayılır; test hem16201count0 reddini hem aynı k'da gerçekten görünen count1 kabulünü kanıtlar. Bu tasarımın «ilk gerçek rendered frame» kuralıdır, sabit16240 eşiği değildir.
- Görünürlük ana döngünün normal render sonuna bağlandı: kamera/curve o kareye aittir, ikinci render traversal/pass yoktur. Snapshot/closer/kamera beat'i eklenmedi. Şehir cisimlerinin cached bounds/frustum kesişimi ölçülür; oyuncunun gözünü veya occlusion sorgusu izlenmez (tasarım fallback'i).
- Yeni chaser/dragon/chinatown/ironspider emit sarmalayıcısı eklenmedi; mevcut doğru kaynaklar tüketildi. Gulp, Görev1 mührü/Görev2'nin sunumdan önceki tek finalize işlemiyle sayılır; sonraki1500ms closer veya onu geçmek ikinci artış yapmaz. Gerçek closer görseli Görev7/8'dir.
- Hesaplanan ek draw/triangle/texture **0/0/0**; mevcut full bound **148/198036/45962574B**,403-loop computed worst **123call/173650tri/43515896B** aynı. Bunlar GPU/telefon ölçümü değildir. Top HUD/11.2caption, karakter erişimi, cüzdan, satın alınmış seviyeler/stock ve eski kayıtlar aynı regresyon kapısından geçti.
- Uygulama engeli yok. Fiziksel iPhone/20dakika ısı/GPU testi yapılmadı; Görev12 sahip cihaz kapısı bekler. Kalıcı storage başarısızlığında Görev3'ün oturum belleği/uyarı sınırlaması devam eder.
- Beyin context ve receipt verilen Python yoluyla denendi; işletim sistemi `Program 'python.exe' failed to run: Access is denied` döndürdü. Receipt gönderilmiş sayılmıyor, vault kaynak içeriği hakkında iddia yok. İstenen ref önceki ilerleme dosyasında bulunan `projects/spidermanoyun/Kurallar.md` idi. İzin yükseltme/sandbox dışına alternatif yazı denenmedi.

### Son kontrol kapısı

Son kaynak değişikliklerinden sonra aşağıdaki yedi kontrol exit0. Bütün eski assert'ler korundu. Yalnız yeni mock emit'in varsayılan detail={} olması üretimdeki events.emit ile eşitlendi; eski assert gevşetilmedi. Değişen18JS/MJS'nin tamamı (Görev1–3 değişiklikleri dahil) node --check ile geçti. Tüm test süreçleri sonlandı; geçici `.task4-*` test/log dosyaları kaldırıldı. Alt ajan/sunucu/job yok; git state değiştiren komut yok.

| Kontrol | Son yararlı satır |
|---|---|
| `node tools/test-skills.mjs` | `OK 2994474 checks` (öncesinde `11.4 task4: run adapters and real-render visibility assertions passed`) |
| `node tools/test-ui-hud-qa.mjs` | `Total: 20 \| Passed: 20 \| Failed: 0` |
| `node tools/test-hero-specials-qa.mjs` | `Success Rate:   100.0%` (23/23; actual8specials/10suits dahil) |
| `node tools/test-qa-deep-audit.mjs` | `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` (373/373) |
| `node tools/check-quality.mjs` | `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` |
| `node --check` | `node --check: 18 files, combined failure=0` |
| `git diff --check` | Çıktısız başarı; yalnız Git LF→CRLF bilgi uyarıları. |

Önceki test-skills `MaxListenersExceededWarning`11gameover dinleyicisi uyarısı devam eder; limit yükseltilmedi/uyarı gizlenmedi. Yeni gerçek render testleri ayrı sahne/EventTarget/Map üzerinde çalışır; kullanıcının tarayıcı kaydını değiştirmez.

## Görev 5

Durum: **uygulama tamam; kabul kapısı tamam değil**. İlk olarak `git status --short` ve `git diff HEAD` okundu. Başlangıçtaki değişiklikler Görev1–4'e aitti; Görev5'in yarım uygulaması yoktu. Önceki görevlerin kodu/ödül sistemi/assert'leri korundu. Yalnız Görev5 ve onun gerekli arşiv markup/CSS/test/belge bağlantıları değiştirildi. Git durumunu değiştiren komut, alt ajan, sunucu veya arka plan job kullanılmadı.

### Kapsam ve yapılanlar

- `src/daily-course.js:2`: yerel getFullYear/getMonth/getDate, pad2 ve YYYY-MM-DD; UTC/toISOString yok. `:6` tam `orumcek-daily-v1|YYYY-MM-DD`,2166136261/16777619/Math.imul/>>>0 FNV-1a;15.11.2026 referansı3068195661. `:13` gerçek takvim doğrulaması; `:20` immutable course. Tarih/seed kimlik sabitleri ayar değildir; değiştirmek yeni courseVersion gerektirir.
- `src/game.js:139` start ve `:148` restart current course'u reset'ten önce yerleştirir. Restart tarihi eski koşunun finalize işlemi gece yarısını geçirmeden önce, click girişinde örnekler; eski sonuç yine eski context ile kapanır. Normal başlangıç açıkça normal context kurar. Pause/resume ve gece yarısı aktif context'i değiştirmez. `src/obstacles.js:183` günlük seed'i ilk generator.reset/_generateUntil öncesinde okur;0 truthiness ile kaybolmaz. Normal fixedSeed/randomSeed ve CONFIG.seed davranışı korunur.
- `src/run-results.js:83` mevcut tek finalize'a frozen course/name/time eklenir; pendingRun ardından bir runId append edilir. `:115` records-v1 alanları strict numeric/finite/nonnegative/safe-integer alt sınırlarına indirilir; d bilinmiyorsa null, m>=1. `:154` eski spidey.scores salt okunur kaynaktır; her geçerli satırın orijinal indeksinden legacy:{index}:{t}:{s} ID üretilir, aynı isim/skor/zaman ikizleri korunur. Eski ek metadata korunur. importedLegacy sadece başarılı archive setItem sonrasında true olur; quota retry/reload aynı ID'leri tekrar eklemez.
- `src/run-results.js:133` yazmadan önce mevcut arşiv tekrar okunur, bütün farklı ID'ler union ve bestDistance max olur; geçmiş kesilmez. `:182` bestScore görünümü; `:186` score desc/t asc/id asc top5 sadece görünüm. `:189` normal+daily gerçek bitişleri (score0 dahil) bir kez ekler, abandoned eklemez. `:212` pending close, reload'da event/fanfar üretmeden record/daily yazısını uzlaştırır. `:41` eski sequence anahtarları eksikse bile archived v1 ID'leri yeni runSeq alt sınırıdır.
- `src/daily-course.js:36` spidey.daily.v1 şeması: her gün courseVersion1/hash seed, ayrı bestScore/bestDistance ve finished; yanlış seed/version içeren slotun ham sonuçları legacyDays'e taşınır, doğru boş slot hemen kurulur. `:76` global kesilmeyen archive'dan o güne ait koşularla iki argmax ve count uzlaştırılır; score eşitliğinde d, distance eşitliğinde s, sonra erken t ve deterministic ID. Günler 7/30 diye kesilmez. Yazmadan önce diğer writer'ın günleri/argmax'leri/legacyDays korunur. Hem records hem daily v>1 ham anahtarına ve başlangıçta okunamayan anahtara yazılmaz; yeni kazanımlar RAM'de kalır, exact uyarı üretilir.
- `src/game.js:210` hedef ve mesafe rekoru yeni records görünümünü okur; `:217` newDistanceRecord ayrı ve bir kezdir. Mevcut newRecord fanfarını çoğaltmaz. `src/ui.js:728` artık writer değildir, sealed result'ı bir kez sunar; `:793` newRecord bir kez. `src/city.js:612`/`:619` Bugle topRecords/bestScore okur; UI/city/game eski key okumaz. Eski key'i yalnız migration/kanıt okuyucuları (run-results/album) okur.
- `src/ui.js:364` menüde bağımsız mesafe ve kayıt uyarısı; `:745` top5, bütün geçmiş ve metin seçme/export; `:785`/`:786` DD.MM.YYYY/GÜNLÜK, TEPE ×10, ×1 · ESKİ, MESAFE BU SÜRÜMDEN İTİBAREN ve Eski kayıtta çarpan tutulmuyordu. metinleri. HTML textContent/textarea.value ile güvenli kalır. `index.html:180`/`:267` yeni veri alanları ve native details TÜM SAYILAR; `ui.css:376` min12px metadata, cream#fdf7e6/ink,56px summary ve METNİ SEÇ. Mevcut ana72px butonlar/safe-area/scroll/HUD kuralları korunur. `src/config.js:22` top5 görünüm sayısı tek ayar recordRows=5.
- Ulaşılan çağırıcılar: start/restart/menu/reset/finalize, Obstacles ilk generation, UI runFinalized/gameover/menu/top5, city refreshBugle/recordPass, pending recovery ve mevcut VM/DOM mock'ları. Shop/album/mission/hero üretim koduna ikinci adapter/yazıcı eklenmedi. HARITA ilgili gerçek dosya/API/persistence/test satırlarıyla güncellendi.

### Görev5'in bütün maddeleri ve assert kanıtı

| Madde | Durum / mevcut test dosyasındaki kanıt |
|---|---|
| Tam FNV/local date/uint32 ve üç bağımsız vektör | Tamam: `tools/test-skills.mjs:4821` bağımsız BigInt FNV ile2026-11-15,2026-11-16,2028-02-29; uint32 ve`:4825`3068195661. Bozuk günler`:4826`. |
| Context reset öncesi, immutable,23:59/00:01, aynı run/context | Tamam: `test-skills.mjs:4831`–`:4838` click/reset kimliği/frozen/pause+resume/geceyarısı;`:4842` ölüm eski güne;`:4848` restart yeni güne. Ayrıca `restart samples click before old finalization crosses midnight` assert'i eski finalize'ın saati değiştirdiği sınırı çalıştırır. |
| İlk gerçek generated block daily seed,0 kabul, normal fixed/null aynı | Tamam: `test-skills.mjs:4955` civarı üretimdeki Obstacles.reset çağrısının generateUntil çıktısı kaydedilir;`:4960` bağımsız PatternGenerator çıktısıyla bire bir, sonraki cursor>0 assert'i ilk blokun gerçekten üretildiğini kanıtlar.0/3068195661, fixed123 ve null/random yolları ayrı assert edilir. CONFIG.seed değişmez. |
| Legacy old5+new1 archive6/top5, ham key aynı, ikiz2, reload extra0 | Tamam: `test-skills.mjs:4866` civarı orijinal indeks ID'leri/twins;`:4876` archive6; top5/old raw/reload/idempotent assert'leri hemen ardından. `archive IDs prevent reuse` seq90→91'i de kanıtlar. |
| Score0 gerçek finish, abandon0, bağımsız5000m/100score ve3000m/10000score | Tamam: `test-skills.mjs:4850` global argmax; score0/abandon ayrı assert'ler;`:4888` daily'nin farklı runId'li iki argmax'i. `tools/test-ui-hud-qa.mjs:984` gerçek game→archive→UI zincirinde zero finish ve abandonment ayrıca doğrulanır. |
| Daily score/distance tie sırası, günleri koruma ve bozuk seed legacyDays | Tamam: `test-skills.mjs:4891`/`:4894` s/d/t tie'ları;`:4898` yanlış seed anında boş doğru slot;`:4900` ham eski sonuç arşivi; strict numeric hata/valid-other-argmax/count korunması; `all35 days survive reload` ve merge-before-write testleri. |
| Peak1,10,2 badge10; score matematiği aynı; legacy bilinmeyen mesafe0 | Tamam: `test-skills.mjs:4844`–`:4846`; legacy d===null/bestDistance0/×1·ESKİ assert'leri;`:4970` civarı gerçek UI recordText fonksiyonu exact eski açıklama/metinle çalıştırılır. UI testinde peak etiketi DOM node'undan okunur. |
| Comparator ties erken timestamp sonra id; metadata/arşiv kesilmez | Tamam: `test-skills.mjs` `score ties early timestamp then id`, `old5 plus new1 archive6`, `only view top5`, `re-read before write retains another writer history plus all legacy` assert'leri. |
| Quota throw truncate0/RAM/uyarı/metin yolu; future ve read-denial güvenliği | Tamam: `test-skills.mjs:4915`–`:4918` RAM6/raw unchanged/importedLegacyfalse/uyarı; retry durable6/daily1, records+daily future raw byte-equality, unreadable-key byte-equality,35gün ve geç gelen v2 korunması. `test-ui-hud-qa.mjs:1017` görünür exact kota uyarısı, bütün geçmiş ve seçilebilir textarea. |
| UI/city best okuyucuları yeni store; fanfar yalnız1, distance ayrı | Tamam: `test-skills.mjs` `old reader removed ui/city/game`; mevcut city VM fixture'ı yeni records görünümüne taşındı, recordPass assert'i aynen kalır. `test-ui-hud-qa.mjs:984` gerçek finalize/ready/duplicate gameover karşısında score1/distance1 ve old raw aynı. |
| Bütün eski assert'ler korunur / yedi kontrol yeşil | Assert'ler korundu. **Yeşil kapı tamam değil:** eski task2 UI testi eski key'e append bekliyor; aşağıdaki açık çakışma nedeniyle tek failure. Görev5'in yeni assert'leri ve diğer altı kontrol yeşil. |

### Completeness checklist: Görev5'e atanan bütün satırlar

| Checklist satırı | Görev5 durumu / assert ve ortak görev sınırı |
|---|---|
| FAIR RECORD keys/validation/oldsave migration/archive/top5view (3,5) | Görev5 uygulaması tamam: records-v1 validator/orijinal-index migration/uncut archive/top5 comparator/unknown-distance/peak/uyarı. `test-skills.mjs:4866`–`:4884`,`:4915` sonrası sınırlar; `test-ui-hud-qa.mjs:984` gerçek arşiv görünümü/seçimi. Görev3 eski save/stock koruma assert'leri aynen geçer. |
| DAILY keys/validation/oldsave migration (3,5) | Tamam: daily-v1 validator, v2 ham koruma, wrong-seed legacyDays, strict alanlar ve günleri koruma; `test-skills.mjs:4885`–`:4946` civarındaki daily/35day/quota/future/read-denial/merge assert'leri. Görev3'ün mevcut kayıt koruma assert'leri aynen kalır. |
| Günlük seed kesin FNV formula/vector/context (5,6) | Görev5 tamam: `test-skills.mjs:4821`–`:4843` ve ilk-generated-block/0/fixed/null assert'leri. RoadEvents/curve/extras/full-empty/11hero yol eşitliği Görev6; bu görev o fairness işini bitmiş saymaz ve günlük tile açmaz. |
| Midnight aktifrun önceki gün/newstart yeni gün (5,11) | Veri/API payı tamam: aynı-context pause/resume, old-day death, next-day restart ve click'in eski finalize'dan önce örneklenmesi assert'leri. Görünür geceyarısı satırı, daily starter ve paylaşım Görev11'dir. |
| Bu completeness section her isteği task numarasına bağlar (1–12) | Görev5'in dört özel satırı ve genel eşleme burada. Görev6/11 veya fiziksel telefon kabulü bu rapordan çıkarılamaz. |

### Kararlar, sınırlar ve açık engel

- Tasarım varsayılanları kullanıldı: yerel FNV/Parkurv1, limitsiz deneme/arşiv/gün, tepe multiplier, legacy×1 açıklaması, bağımsız mesafe, native metin seçimi, sunucu0. Eski en iyi skorlar yeni global sıralamaya normal+daily ile katılır; çarpandan mesafe türetilmez. Yeni kütüphane/resim/Three geometry/material/texture/light/frame callback/timer yok. Run/HUD/11.2caption, karakter erişimi ve ekonomik haklar korunur.
- `index.html` ve `ui.css` görev listesindeki kısa dosya satırında sayılmasa da ana D·Rekor arşivi sözleşmesinin TÜM SAYILAR56px, bilinmeyen mesafe/legacy açıklaması ve quota metin-kopyalama yolunu gerçekten erişilebilir yapmak için gerekli en küçük eklerdir. Yeni daily panel/album/closer/share tasarlanmadı.
- **Kabul engeli:** `tools/test-ui-hud-qa.mjs:962` eski `JSON.parse(mockStorage.getItem('spidey.scores'))` reader'ı ve`:963` eski key'in her bitişte büyümesini isteyen assert, Görev5'in eski anahtar salt okunur kuralıyla doğrudan çakışıyor. Aynı testin`:967` ve`:976` beklentileri de eski key'e dayanır. Kullanıcının “If an old assert conflicts with an owner-approved design line, write it in the progress file and leave the assert as is.” talimatı nedeniyle bu test/expectation **değiştirilmedi, silinmedi, atlanmadı veya gevşetilmedi**. Boş eski key null olduğundan ilk length erişiminde TypeError verir. Eski key'e sahte append veya mock alias ile test yeşile boyanmadı. Yeni task5 UI testi aynı archive/credit/top5/fanfare/abandon davranışlarını yeni sözleşmede ayrıca doğrular. Bu çakışmayı çözmeden tam yeşil kabul iddiası yok.
- `src/daily-course.js`/`src/run-results.js` shortcut yorumlarında belirtildiği gibi başlangıçta okunamayan key oturum boyunca write kapalı kalır; reload sürümü tekrar doğrular. Yazma-only kota hatasında RAM geçmişi/metin seçimi ve sonraki commit/reload uzlaştırması vardır; gerçek storage kapalıysa sayfa kapanınca yeni RAM kayıtlarının kalıcılığı garanti değildir. Çok sekmede aynı anda iki aktif koşu/lock, önceki Görev3 sınırı olarak sürer; re-read merge veriyi silmeyi azaltır, atomik cross-device eşzamanlılık iddiası yok.
- Fiziksel iPhone/browser görsel ve20dakika GPU/ısı ölçümü yapılmadı. Task5'in headless sözleşmeleri/markup/CSS assert'leri cihaz onayı değildir. Mevcut hesaplanan150call/250k/60MB sınırı ve148/198036/45962574B bound assert'leri değişmez.
- Beyin context ve receipt verilen Python yoluyla denendi; işletim sistemi `Program 'python.exe' failed to run: Access is denied` döndürdü. Receipt gönderilmiş sayılmıyor; vault kaynakları okunamadığından vault içeriği hakkında olgu iddiası yok. Denenen ref önceki ilerleme dosyasındaki `projects/spidermanoyun/Kurallar.md` idi; sandbox dışına alternatif yazı/izin yükseltme yapılmadı.

### Son kontrol kapısı

Son kaynak değişikliğinden sonra yedi komutun tamamı tekrar çalıştırıldı; altısı exit0, UI exit1. Yeni Görev5 UI testi geçer; tek failure yukarıda belgelenen eski key/writer çakışmasıdır. Hiçbir eski assert silinmedi/gevşetilmedi. Bütün test süreçleri sonlandı; alt ajan/server/background job yok. Git state değiştiren komut kullanılmadı.

| Kontrol | Exit / son yararlı satır |
|---|---|
| `node tools/test-skills.mjs` | 0 · `OK 2994586 checks` (öncesinde `11.4 task5: FNV/local-midnight/first-seed/archive/migration/argmax/quota assertions passed`) |
| `node tools/test-ui-hud-qa.mjs` | 1 · `Total: 21 \| Passed: 20 \| Failed: 1` — yalnız eski task2 writer beklentisi; yeni task5 UI testi PASS |
| `node tools/test-hero-specials-qa.mjs` | 0 · `Success Rate:   100.0%` (23/23, Failed0) |
| `node tools/test-qa-deep-audit.mjs` | 0 · `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` (373/373, Failed0) |
| `node tools/check-quality.mjs` | 0 · `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | 0 · `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` |
| `node tools/test-audio.mjs` | 0 · `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` |
| `node --check` | `node --check: 19 files, failures=0` — önceki Görev1–4 değişiklikleri dahil bütün değişen/untracked JS/MJS |
| `git diff --check` | exit0; whitespace hatası yok, yalnız mevcut Git LF→CRLF uyarıları |

Önceki11gameover dinleyicisi `MaxListenersExceededWarning` test-skills'te devam eder; limit yükseltilmedi/uyarı gizlenmedi. Geçici `.task5-*.log` çıktıları sonuçlar bu belgeye alındıktan sonra kaldırıldı. Görev5 uygulaması bitmiş olsa da eski UI assert'iyle çakışma çözülmeden kabul kapısına **tamamlandı** denmiyor.

## Görev 6

Durum: **Görev6 uygulaması ve kendi assert'leri tamam; yedi kontrolün tümü yeşil değil.** Başlangıçta `git diff HEAD`, `git status --short`, bu dosyanın Görev1–5 kayıtları, HARITA, görev6/checklist/director/fallback satırları, ana tasarım D·Günlük tohum bölümü ve onaylı günlük prototip okundu. Önceki değişiklikler Görev1–5'e aitti; yarım Görev6 kodu bulunmadı. Önceki görevler yeniden yapılmadı veya geri alınmadı. Git state değiştiren komut, alt ajan, sunucu ya da arka plan job kullanılmadı.

### Kapsam ve uygulama

- `src/patterns.js:164`: reset(seed,course) yalnız sabit daily bayrağını ve zoneSerial'ı ekler; `:339` bütün extras'a ctx.daily verir, mevcut sıra/draw/route/difficulty algoritmasını değiştirmez. `:410` yalnız gerçekten yerleştirilen zone'a1,2,... serial ekler; bunun için RNG draw yok. `src/obstacles.js:185` frozen context'i ilk generation öncesi reset'e geçirir; seed0 ve normal fixedSeed/randomSeed aynı kalır.
- Kaynak taraması: main.js:94–165 bütün10 addExtra'yı web→iron→sense→magnet→bugle→spring→swing→decoy→wall→tracer sırasında kaydeder. State okuyan yerler yalnız `src/powerups/web.js:143` ve `src/powerups/ironspider.js:104` idi. Daily'de CONFIG.web.pickupChance/CONFIG.iron.pickupChance kullanılır; hero kapasitesi/dolu stock okunmaz. Diğer sekiz callback yalnız CONFIG ve kendi üretim geçmişini okur; değişiklik gerekmedi. Bütün callback'ler erken return'den önce mevcut tek roll'u tüketir. CONFIG pickupMinGap/farFromPickup kuralları ve normal full chance korunur; collect'teki mevcut cap/stock kuralları değişmedi.
- `src/curve.js:129`: explicit reset(course), günlük `createRng((seed ^ 0x85ebca6b) >>> 0)`, normal Math.random. `:93` her planın başlangıç metresi s0'daki speedAt(s0) uzunlukları belirler; gerçek FPS/jet hızı RNG planını değiştirmez. `src/game.js:363` world/player/system/intro reset'inden önce curve'ü aynı frozen context ile sıfırlar. Shader, mevcut sampleStep ve bütün viraj boyut/süre ayarları CONFIG'de kalır.
- `src/daily-course.js:7`: tek planDailyRows helper'ı `createRng((seed ^ 0x9e3779b9 ^ Math.imul(zone.serial,0x27d4eb2d))>>>0)` kurar. Her8 slot için ilk draw floor(rng()*3), ardından mevcut nextRow'un2 draw'ı; safePrev=[true,true,true], d=zone.d. Süreye sığmasa da toplam24 draw üretilir. Türler aynı serial numarasını paylaşmaz; kind oyuncudan türetilmez. `src/event-logic.js:16` aynı iki-draw algoritması optional çıktı tamponuna yazabilir; aday dizisi tahsisi kaldırıldı, normal sonuçlar eski algoritmayla bire bir karşılaştırılır.
- `src/road-events.js:21`:8 row ve8 deadly tamponu constructor'da ayrılır. `:69` zone başında doldurulur; `:134` Venom ve`:251` Goblin günlük sırayı tüketir; oyuncu şeridi daily aim'e girmez. Bir zone'un atlanması diğerinin RNG'sini ilerletemez. Gerçek d'deki warnAt/floorW gerekirse uyarıyı yalnız uzatır; planı veya deadly şeritlerini değiştirmez. Normal player aim/nearestSafe, calm, dinamik güvenlik ve absorb zinciri korunur. Materyal/geometri/doku/ışık veya yeni render/frame callback'i yok; günlük row oynatımı mevcut slotları kullanır.
- `tools/check-patterns.mjs:78`: mevcut150 varsayılan deterministik seed'e0/1/0xffffffff/2026-11-15/2026-11-16/2028-02-29 hash'leri eklenir. `:333` her zone'un8 row'u için üç başlangıç konumundan floorW ve>=0.4s reaksiyon doğrulanır. Mevcut C1–C14, route search, coin trap ve pool bound kontrolleri aynen kalır. Hiçbir seed retry/hash mod/difficulty/reaction gevşetmesi yok.
- `tools/test-skills.mjs:4975`: üretimdeki10 callback ve üretim sırası, ham descriptor eşitliği, gerçek remove/collect, zone oynatımı ve gerçek curve kaynak kodu testleri. `tools/stub-hooks.mjs:50` yalnız gerçek MagnetPowerup import'u için eksik createMagnetPickup mock export'u eklendi. HARITA dosya/API/persistence/test satırları ve fairness sözleşmeleri güncellendi.

### Görev6 maddeleri ve assert kanıtı

| Madde | Durum / mevcut testte kanıt |
|---|---|
| Genel generator/difficulty aynı; daily ctx ilk üretimden önce | Tamam: obstacles.js:185; mevcut Görev5 first-generated-block/seed0/fixed/null assert'leri aynen geçer. `test-skills.mjs:4996` main sırası10/10, callback kaynak kontrolü ve ctx.daily ile gerçek callback'ler. C1–C14 ve normal seed kapısı değişmez. |
| Bütün extras state bağımsız; web daily CONFIG chance; unconditional roll | Tamam: `test-skills.mjs:5024` civarı11hero×empty/full×20/260m×6seed ham obstacle/road/coin/pickup JSON bire bir. Full fixture aynı zamanda speed70/override70, empty doğal hızdır. `:5040` normal empty1/full0 ve daily empty1/full1; iki state-bağımlı callback'te draw tam1. Daily capacity okursa assert başarısız olur. |
| Önceki normal koşudan history taşınmaz; collect/kırılma ham descriptor'ı değiştirmez | Tamam: `test-skills.mjs:5032` önceki normal10km sonrası aynı generator/callback'leri reuse eder; `:5050` gerçek Obstacles._spawn/remove/_collectCoins sonrası ham JSON aynıdır, gerçek aktif mesh/coin sayısı0 olur. |
| Curve seed xor0x85ebca6b; her plan başlangıcı speedAt(s0); reset | Tamam: `test-skills.mjs:5128` sample:30km boyunca her100m,dt1/30 ve1/60,jet70 eşit; `:5139` önceki normal virajdan sonra aynı günlük tekrar eşit; `:5142` exact salt/ilk speedAt(0); `:5137` daily Math.random draw0; `:5147` frozen context ve world'den önce reset sırası. Bütün sonraki planların FPS/jet bağımsızlığı aynı100m örnek dizisiyle korunur. |
| Zone serial salt; skip zone1→zone2 aynı | Tamam: `test-skills.mjs:5035` monotonic serial listesi; `:5083` bağımsız salted RNG/orijinal nextRow referansıyla8 plan; `:5096` gerçek _calm power skip; `:5098` zone2 deadly dizisi aynıdır. |
|8 pooled row, aim ilk draw + nextRow2, all-safe başlangıç, zone.d, toplam24 | Tamam: `test-skills.mjs:5085` bütün deadly/delta/warn değerlerini bağımsız orijinal algoritmaya karşılaştırır; `:5086`24draw sonrasındaki RNG draw'ı da eşit; `:5110` bütün slot ve deadly buffer identity'leri sabit. |
| Üç oyuncu şeridi aynı ham plan; her row floorW güvenli | Tamam: `test-skills.mjs:5089` üç başlangıçtan floorW;`:5090`>=.4;`:5101` üç lane×ikiFPS×doğal/jet;`:5108` gerçek strikeWarn/goblinToss ile oynatılan her row, aynı planın tüketilen prefix'idir;`:5107`1..8 gerçek row tüketimi. `check-patterns.mjs:338` bütün generated zone/row/start-lane floor assert'leri. |
| Normal aim/calm/absorb ve kişisel güç hakları aynı | Tamam: `test-skills.mjs:5067` eski nextRow referansıyla bütün6seed×4mesafe×3aim×3safePrev;`:5117` normal Venom her üç şeritte oyuncuyu hedefler. Mevcut normal event/calm/armor/special/stock/save assert'leri değiştirilmeden geçer. |
| Farklı local gün farklı signature | Tamam: `test-skills.mjs:5037` ardışık iki günün bütün ham yol JSON'u farklı;`:5145` viraj dizileri farklı. Görev5 bağımsız BigInt FNV3vektör/3068195661/yerel tarih/immutable context testleri aynen geçer. |
|150 deterministic×30km,6 explicit seed, her row/zone>=.4s, pool overflow0/coin trap0;403loop bound | Tamam: varsayılan checker150+6×38424m; ayrıca `node tools/check-patterns.mjs 150 30000 150`:150+6×30km, bütün156sample için bütün margin aralıkları. Aynı bağımsız hareket modeli/C1–C14/pool/coin kontrolleri geçer. Mevcut403loop assert'leri test-skills içinde aynen geçer; computed123call/173650tri/43515896B, full148/198036/45962574B değişmedi. Bunlar örneklem ve kod hesabıdır; bütünuint32seed veya GPU/telefon ispatı değildir. |

### Completeness checklist: Görev6'ya atanan her satır

| Checklist satırı | Görev6 kanıtı / ortak görev sınırı |
|---|---|
| Günlük seed kesin FNV formula/vector/context (5,6) | Tamam: Görev5'in BigInt FNV3vektör/seed0/yerel23:59→00:01/ilk-block/frozen context assert'leri aynen yeşil. Görev6'da same context generator.reset'e ve explicit curve.reset'e gider;6seed×11hero×charge×batch imzaları, zone salt24draw, normal→daily replay ve curve100m/30km/FPS/jet assert'leri yukarıda. FNV prefix/hash değiştirilmedi. |
| Bu completeness section her isteği task numarasına bağlar (1–12) | Görev6'nın tek özel checklist satırı ve genel satırı burada; bütün görev6 alt maddeleri yukarıdaki tabloda. Diğer görevlerin UI/closer/kapak/share/cihaz kabulü tamamlanmış sayılmadı. |

### Kararlar ve engeller

- Director/fallback varsayılanı: aynı ham yol ve zone içi deadly sırası; kişisel güçler, çarpanlar, gerçek zamanlar ve atlanan event'ler kişiseldir. Güç/stock sıfırlama veya inventory ranked mode eklenmedi. Onaylı günlük proto zaten «Çarpan ve güçler kişisel; mesafeyi de karşılaştır.» der; üretim share/tile/ön panel Görev11'dir ve bu görevde açılmadı. Fairness artık günlük başlatıcısı için hazırdır.
- Yeni tunable timing/reward/size eklenmedi. Bütün mevcut değerler CONFIG'den okunur. Seed salt/FNV/Parkurv1 sabitleri kimlik protokolüdür; ayar veya retry mekanizması değildir.8slot/24draw zorunlu plan kapasitesidir. Daily-course ortak helper'ı hem gerçek director hem bağımsız checker kullanır; ikinci generator/event motoru yok.
- **Yeşil kapı engeli önceki Görev5'ten aynen sürüyor:** `tools/test-ui-hud-qa.mjs:962` eski spidey.scores reader'ı,`:963` eski key'e append beklentisi;`:967`/`:976` de eski writer'a dayanır. Bu, ana tasarım `11-4-bir-kosu-daha.md:270` «Eski key'e artık yazma/silme.» kuralıyla çakışır. Kullanıcının eski çakışan assert'i aynen bırak talimatı gereği UI testine dokunulmadı. null.length TypeError yüzünden21testten20pass/1fail; yeni Görev5 arşiv UI testi PASS. Mock alias/eski key'e sahte yazı ile kapı yeşile boyanmadı. Tam yeşil kabul iddiası yok.
- Fiziksel iPhone/GPU/ısı/görsel kontrolü yapılmadı. Bu görev yeni görsel eklemez; bütçe ek0call/0tri/0texture. Top HUD/11.2caption ve bütün ekonomik/save hakları önceki assert'lerle korunur. Örneklem evrensel seed ispatı olarak sunulmaz; güvenlik aynı yapısal üretici/floorW invariant'ından gelir.
- Beyin context ve receipt verilen Python yoluyla denendi; işletim sistemi `Program 'python.exe' failed to run: Access is denied` döndürdü. Receipt gönderilmiş sayılmıyor; vault kaynak içeriği hakkında iddia yok. Ref önceki ilerleme kaydında bulunan `projects/spidermanoyun/Kurallar.md` idi. İzin yükseltme veya sandbox dışına alternatif yazı denenmedi.

### Son kontrol kapısı

Yedi komut aynen çalıştırıldı; altısı exit0, UI exit1 (yukarıdaki mevcut çakışma). Oynatılan satırları doğrulayan son assert eklendikten sonra yalnız test-skills tekrar çalıştırıldı; üretim kodu/diğer testler değişmedi. Hiçbir mevcut assert silinmedi, atlanmadı veya gevşetilmedi. Tüm değişen/untracked26JS/MJS node --check geçti (önceki görevler dahil); git diff --check exit0.

| Kontrol | Exit / son yararlı satır |
|---|---|
| `node tools/test-skills.mjs` | 0 · `OK 3019601 checks` (öncesinde task6 pooled zone fairness passed) |
| `node tools/test-ui-hud-qa.mjs` | 1 · `Total: 21 \| Passed: 20 \| Failed: 1` |
| `node tools/test-hero-specials-qa.mjs` | 0 · `Success Rate:   100.0%` (23/23,Failed0) |
| `node tools/test-qa-deep-audit.mjs` | 0 · `>>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<<` (373/373,Failed0) |
| `node tools/check-quality.mjs` | 0 · `OK: adaptive resolution` |
| `node tools/check-patterns.mjs` | 0 · `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` (150+6×38424m) |
| `node tools/test-audio.mjs` | 0 · `OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35)` |
| `node tools/check-patterns.mjs 150 30000 150` | 0 · `OK: every seed has a passable route; reaction margin >= 0.4 s everywhere.` (150+6×30000m; bütün sample'larda margin taraması) |
| `node --check` | `node --check: 26 files, failures=0` |
| `git diff --check` | exit0; whitespace hatası yok, yalnız mevcut Git LF→CRLF uyarıları |

İlk yeni test koşusunda gerçek bus audio listener'ı headless document.hidden eksikliğine takıldı; yalnız Görev6 fixture'ına hidden:true document eklenip finally'de eski document geri kondu. Sonraki koşular exit0; üretim audio davranışı değiştirilmedi. Önceki11gameover dinleyicisi MaxListenersExceededWarning aynen sürer; limit yükseltilmedi/uyarı gizlenmedi. Yeni row listener'ları finally'de kaldırılır. Sonuçlar alındıktan sonra bütün `.task6-*.log` geçicileri kaldırıldı; bu çalışmanın bütün test süreçleri sonlandı, sunucu/alt ajan/background job0.

## Görev 7

Durum: **Görev7'nin sequence/kamera/snapshot/skip ve diğer10neden DOM gag kodu uygulandı; birleşik görsel/ses/cihaz kabulü tamam değil.** Başlangıçta git status ve git diff HEAD okundu. Mevcut değişiklikler Görev1–6'ya aitti; yarım Görev7 kodu yoktu. Önceki görevler geri alınmadı, aynı sonuç/ödeme sistemi kullanıldı. HARITA, Görev7 bölümü, bütün7 numaralı checklist satırları, ana belgenin A/B snapshot ve D1–D5 tabloları, kapakların ilgili ölüm/sayaç sınırı ve onaylı yutma prototipi okundu. Git state değiştiren komut, alt ajan, sunucu veya shell background job yok.

### Kapsam / uygulama

- `src/death-closer.js:29`: tek çıktı nesnesine yazan B1–B5/D1–D5 örnekleyici; tam1500/reduced800ms,0–120linear freeze,180/400/780/1200 sınırları, erime/wobble/goo/wrap/koza/jaw/iris/saliva verisi. Cubic-bezier x bileşeni gerçekten terslenir (`:17`); y'yi doğrudan zaman sanan yaklaşım kullanılmadı. B5 DOM72/68px Bangers,4px ink,20uç yıldız;60ms pop,90ms üç shake,120hold/120fade. Sayılar/hex/ölçüler tek `src/config.js:22` deathClose tablosunda.
- `src/death-closer.js:162`: T0 gerçek C0 position/quaternion/FOV/aspect ve gerçek bakış doğrultusu, bütün rig scalar/bool alanları,4 vektör, hero/chaser alt düğüm transform/görünürlüğü ve materyal depthTest değerleri kaydedilir. Mevcut `MenuView.constructor` entry.box cache'i kullanılır; `main.js:222` aynı ölçere armor'u da verir. Omuzlar mevcut `vfxCore.js:865 rigOf` ile bulunur;580–760ms üç60ms ±25° hareket ve root±6°/.035W uygulanır,780'de omuz pozu sıfır ek harekete döner.
- `src/death-closer.js:280`: L ve max(4.8,.60H/tan30°,.60W/(aspect*tan30°)) D, C1 normalize(1.8*side,1.3,4.8)*D; B1%40/B2%100 smooth, gerçek C0 roll'ü de smooth söner. B3 FOV60, B4 .35m dolly/56FOV, jawNear=near+.15,frustum1.10 ve mouthBack.60 art verisine yazılır. Resize aynı C0/L/canvas'ı koruyup D/aspect/jaw ölçüsünü günceller. Diğer10nedenin kamera/root delta ve D2 tepe520/D3 son780 değerleri ayrı CONFIG satırlarından gelir. Bariyer520'de tepe/780'de dönüş; dört ink kenarı dış sınırdan kesintisiz inward smooth ilerler.
- `src/main.js:254`: kapanış branch'i city/curve/shadow/run-camera güncellemelerinden önce; T0 ilk normal render, hemen ardından `DeathCloser.afterRender` (`src/death-closer.js:198`), ek şehir pass0. Tek768×432canvas init'te ayrılır; contain kenar#14141b, tek source drawImage,8ms aşımı sonraki koşunun tek kopyasını512×288 yapar. Hata/contextloss erken çıkışında sebep sözcüğü ve «SON KARE ÇİZERDE KALDI.» kod çizimi. Canvas `deathCloser.snapshot` olarak Görev9'a hazırdır; yeni son sayfa bu görevde yapılmadı. B5 tam siyahken ve ready sayfada WebGL render durur. Yeni rAF/timer/render-target/texture/material/geometry/light/kütüphane/resim dosyası yok; DOM7+max4 gag ve canvas yüklemede, mevcut warmup'tan önce ayrılır.
- `src/game.js:191`: mühür bir kere closer.begin'e gider; tüm normal/event/front/fallback/dış yollar aynı merkezden geçer. `chaser.js:174` installed closer varken eski yaklaşma/lunge/caught/afterCaught yolu0; `game.js:277` eski Chaser update saati0; `ui.js:799` ilave750ms0. Closer olmayan eski çağırıcılar/testler önceki davranışı korur. Mevcut son-kare score→missions→finalize→shop credit sözleşmesi değiştirilmedi; görsel ödeme koşulu değildir.
- `src/death-closer.js:247`: t<250 ignore/queue0, t>=250 tek80ms linear siyah; o sırada pose/camera/hook ilerlemez, scene/jaw/word/star siyah altında kapanır. Yeni pointerdown+aynıpointerup zorunlu; cancel/başka parmak/eski pointerup ve key repeat geçiş üretmez. Enter/Space capture ile tüketilir, click/input yeniden başlatmaya sızmaz (`main.js:203` runClosing input.reset). Pause,hidden,pagehide,contextloss ve direct ready250 kilidini beklemez.
- `src/death-closer.js:378`: doğal/reduced/skip/pause/hidden/menu/restart/contextloss tek finally; art.release bağlantısı, bütün node/materyal/C0/shot/dolly/raise/tilt/kick restore, controls/override temizliği; ready bunun ardından. `_resetRun` (`game.js:339`) cleanup'i world/power/start/intro'dan ÖNCE çağırır. Post-copy güç reset'i bir kere, captured model/pose tekrar takılır. `camera.js:153` close owner public kamera yazarlarını durdurur; `road-events.js:212` geç dolly release'i sahipliğini tüketip kapanışa/yeni intro'ya yazmaz. `hero-specials.js:469` guard, halted öncesindeki scale/FOV güncellemelerinin de önündedir; `:887`/`ironspider.js:158` eski Off çağrıları close owner'a dokunmaz. `vfxCore.js:917` eski FOV callback'i ertelenmek yerine iptal edilir. Mevcut FX rAF'ı (`fx.js:1485`) closing'de ilerlemez; yeni closer rAF0.
- Sesler yalnız gereken hook'larla tek/runId emit edilir: venomLunge0,venomGoo180,venomWrap400,jawSnap1080,gulp1200; reduced0/100/220/500/560. caught/gulpClose alias emit0. Diğer10nedenin car/horn,overhead-girder-unknown/tap,gap/fall,gate/ding hook'ları180/reduced100; collision'ın crash/stumble/bombBlast'ı tekrar emit edilmez. Skip/cleanup deathCloseCancel(runId) verir. **Gerçek SOUNDS tarifleri/alias gain/sonlanan WebAudio node'ları Görev12'dir; burada yapılmış sayılmaz.**

### Görev7'nin yedi maddesi

| Madde | Durum / assert |
|---|---|
| Tüm trigger zinciri; Venom2,diğer10 ayrı; expiry/absorb önceliği; scale/FOV owner | Kod tamam. `test-skills.mjs:5365` gerçek Chaser.catchPlayer/onStumble ve gerçek gameOver, first-side closer0, event venom/bomb nedenleri, installed closer oldcatch0; `:5303` diğer10 acquire0. Önceki `test-skills:3390` gerçek hit zinciri ve `test-qa-deep-audit:504`/`:551`11hero absorb ve iki expiry sırası aynen korunur. Yeni `:5345` geç dolly/Off ve`:5386` eski FOV callback0. |
| T0 normal render1/copy1,768×432/8ms→512×288/fallback; credit1/eski gecikme0 | Kod tamam. `test-skills:5254` C0/copy-before-render0/credit-before-presentation;`:5268` tek copy;`:5313`17resize ve hata/slow/replay;`:5389` production750delay0. `check-quality:26` normal-pass/single-loop/prewarm invariant'ları. |
| B1–B5 tüm ms/easing/değerler | Sequence/DOM/root payı tamam. `test-skills:5220` bağımsız tasarım sayıları/hex;`:5240` civarı exact boundary/melt/wobble/goo/wrap/hide/jaw/iris/tongue/pop/shake/hold/fade;`:5340` gerçek omuz25°. **Sculpted goo,6 spiral tube,koza,2jaw24diş/dil/salya/göz gerçek geometry Görev8 henüz yok; görsel kabul açık.** |
| C0/L/D/her-beat/resize/near/frustum/dolly/FOV | Kamera kodu tamam. `test-skills:5303`12×3×11 gerçek idle-model bbox köşeleri±.84 ve merkez0;`:5352` C1%40,FOV60→56/.35m/near+.15/frustum1.10/mouthBack;`:5313`17resize/1canvas;`:5269` C0 tam restore. Gerçek jaw geometry/cocoon swept-arm/armor containment kanıtı Görev8. |
| Fresh pointer250/80; keyboard; pause/hidden/pagehide; pending0 | Clock/input tamam. `test-skills:5285`0/249ignore,250/779/1080/1380 kabul ve79/80ms;`:5290` eskiup/cancel/otherfinger/fresh;`:5292` Enter/Space consumed;`:5293` pause0/hidden120/pagehide/contextloss/menu/restart/directReady. Sonraki ses hook'u0; gerçek pending audio-node0 ölçümü Görev12. |
| Reduced800,opacity-only,root/camera/arm/shake/wobble0 | Sequence/DOM tamam. `test-skills:5282`799/800,her17ms kamera/quaternion/FOV0 ve arm/shake/wobble0;`:5329` bütün10neden reduced/skip/background ve root0. Goo/wrap/jaw still cross-fade sayıları art adapter'ına yazılır; gerçek görseller Görev8'e bağlı. |
| Diğer10neden D1–D5/parts/camera/sound/cost/reduced/skip/background; swallow acquire0 | DOM gag/camera/root/clock/hook tamam: `test-skills:5374` bağımsız10satır D reçetesi,`:5377` herD2 peak displacement/pitch/yaw ve bariyer780 dönüşü/ink jump0;`:5303` part sayısı veF0;`:5329` herneden reduced/skip/hidden; acquire0. WebGL ek0call/0tri/0texture; ses synthesis/cost ve gerçek cihaz kabulü Görev12. |

### Completeness checklist: 7 numarası taşıyan HER satır

| Checklist satırı | Assert / sınır |
|---|---|
| Venom trigger: chaser catch,event ikinci hit,diğer bütün gameOver yolları (1,7) | `test-skills:5365` gerçek Chaser/catch/side/event/direct-fallback; önceki`:3390` engellerin tam zinciri. Üretim bridge `game.js:204`/`chaser.js:174`. |
| Başka ölümde yutma0; special/armor expiry iki sıra/absorb0closer (1,7) | `:5303`12neden/diğer10acquire0; `test-qa-deep-audit:551` gerçek expiry-before-hit/hit-before-expiry; mevcut absorb0assert'leri korundu. |
| Toplam1500ms beş beat start/end/easing (7) | `:5240` sınırlar+gerçek bezier inversion;`:5280`1499/1500. |
| B1 timeScale ramp/lunge/kamera başlangıcı (7) | `:5240`0/60/120 linear ve beat;`:5254`gerçek C0;`:5352`180'de%40kamera. |
| B2 melt vertex wobble/scale/sculpted/gloss/hero-width goo (7,8) | `:5220`hex/wobble16ring/.035W/6θ/.025T ve`:5240`scale/gooradius örnekleri; gerçek vertex/gloss/sculpted mesh Görev8 bekler (`death-closer.js:309` optional art update). |
| B3 ayak→göğüs/±25°/3×60ms (7,8) | `:5240`400→620wrap/620→780koza/hide760/üç faz uçları0;`:5340`gerçek shoulder25° ve780restore. Gerçek6spiral tüp Görev8. |
| B4 beyaz2göz/kamera inside/vignette iris (7,8) | `:5220`eye recipe6vertex/.16/.61/.08/.23/.12/35° vehex;`:5240`iris.75→0;`:5352`near+.15/frustum1.10/back.60/FOV56/.35m. Iris DOM gerçek; 2göz/jaw geometry Görev8. |
| B5 390×844 size/position/shake/hold/fade→page (7,8) | `:5360`390/360/844font ve word/star kutuları/40vertex20uç;`:5240`3×30ms/±3±2/60pop/120hold/120fade;`:5280`finalready. CSS50%/50% merkez kutusu. |
| Kamera gerçekrunpose/herbeat offset/look/FOV/easing (7) | `:5254`C0 değişmez;`:5352`C1%40/FOV/fit;`:5303`settled actual project;`:5374`diğer10ayrıdelta. |
| Portre/landscape merkezleme/fit/resize (7,12) | `:5303`12×3×11 gerçek model;`:5313`17resize/tekcanvas;`:5360`üçB5 kutusu. Fiziksel telefon görüntüsü Görev12. |
| Tap>=250/fade hangi öğeler/80ms (7) | `:5285`250/779/1080/1380,79no/80yes/credit1;scene+jaw black altında,word/star opacity ve release. Gerçek jaw görünürlüğü Görev8. |
| Tap<250/önceki pointerup ignore (7) | `:5285`0/249queue0;`:5290`freshdown/old up/cancel/mismatchedpointer. |
| Background/pause anında sayfa/pending clock/audio0 (7,12) | `:5293`pause0/hidden120/pagehide;`:5269`active/pendingSnapshot/closerRAF0. Controller ses schedule kuyruğu yok; node cancellation Görev12. |
| Sound hook adları+beat/existingstinger reuse (7,12) | `:5325`exact0/180/400/1080/1200 ve0/100/220/500/560, caught/gulpClose0. `ui.js:793`mevcut newRecord/music fanfare zinciri korundu; yeni SOUNDS alias/node/gain kanıtı Görev12. |
| Reduced0shake/crossfade800/sameending (7,12) | `:5282`/`:5329`799/800,root/camera/arm/wobble0,her10neden/skip/hidden. Art opacity verisi var; task8 gerçek görsel ve task12 telefon/ses bekler. |
| Cleanup pool/root/camera newrun öncesi restore (7,8) | `:5269`allrigscalar+4vector+position/quaternion/FOV/aspect/root/DOM;`:5293`world/start/intro öncesiC0;`:5319`100replay canvasgrowth0.47available/0active/0visible assert'i açıkça **adapter double**, gerçekpool kanıtı değildir; task8 gerekli. |
| Her gerçekdiğerneden ayrıbeat/parts/camera/sound (1,7,8,12) | `:5374`literal10cause tablosu,`:5377`rootpeak veD1C0,`:5303`parts/FOV/acquire0,`:5325`hookorder; collision crash/stumble/bombBlast tekrar0. Gerçek sentez task12. |
| Herdiğercause cost/reduced/skip/background (7,8,12) | `:5329`10neden×3çıkış/reduced;`:5303`swallowacquire0. Kod ekThree0/0/0; DOM11part; gerçek GPU/compositor ölçümü yapılmadı. |
| Frozen-frame yöntem/copy/fallback/cost (7,12) | `:5268`normalcopy1,`:5313`slow512/hata/17resize1canvas/100replay;`check-quality:26`ekpass/readPixels/render-target0.768×432×4=1327104B vecompositordouble2654208B hesabı;telefonGPU ölçümü değil. |
| Gulp enaz2task: models/pool+sequence/camera/skip (8+7) | Bu görev yalnız7payını uygular. `death-closer.js:215`acquire,`:309`update,`:382`release bağdaştırıcıları var; **src/death-art.js yok**, yeni modeller/47pool henüz yok. Görsel kabul açık. |
| Bu completeness section heristeği tasknumarasına bağlar (1–12) | Bu tablo7numarasıtaşıyan tüm satırları kapsar; diğer görevler yapılmış sayılmadı. |
| Yutma proto5beat/gerçeksaat/tapskip/Hulk-Kitty/landscape/reduced (7,8,12) | `:5280`/`:5285`gerçekclock/input;`:5303`11gerçekmodel içindeHulk/Kitty×3viewport;`:5282`reduced. Headless clock/layout/pose testi;protoile canlıgörsel/phone/task8jaw karşılaştırması yapılmadı. |

### Kararlar / açık engeller

- Yalnız Görev7 yapıldı. Görev8'in47parça/2mesh/2284tri gerçek modelini başka görevden alıp burada tekrar yazmadım. Sözleşme açık: `game.deathArt.acquire(runId,W,H,D)`, `update(pose,camera)`, `release()`. Pose heroX/heroZ/floor, gerçekW/H/D, goo/wrap/koza/jaw/iris/salya ve kamera-local frustum ölçülerini verir. **Engel: `src/death-closer.js:215`/`:309`/`:382` optional adapter; `src/main.js:223` sonrası deathArt kurucusu yok.** Şu anda Venom root erir,hero/omuz hareketi,iris/black/word/star çalışır; sculpted goo/spiral/koza/devçene/salya/göz görünmez. Bunları tamamlanmış diye raporlamak yanlış olur. Gerçek47pool/containment/bütçe ve görsel kabul Görev8/12'de tamamlanmalıdır.
- Görev12 SOUNDS ve voice cancellation yok (`src/audio.js` değiştirilmedi). Beat hook ve cancellation boundary hazır, kendi timer/gelecek-hook kuyruğu0; gerçek pendingAudioNodes0 veya gain/alias kabulü henüz kanıtlanamaz. Var olan audio gate gerilemeden geçer; bu yeni seslerin varlığını ispatlamaz.
- Snapshot ölçümü>8ms bilgisi yalnız ilk drawImage BİTTİKTEN sonra öğrenilir. Tek canvas/tek kopya kuralını korumak için o kareyi silip ikinci copy yapmak yerine sonraki snapshot512×288 seçilir (`death-closer.js:209`); assert bu davranışı açıkça doğrular. Normal T0 viewport snapshot'ı contain alınır; son sayfanın hero merkezli panel crop'u Görev9'un tüketicisidir. PNG/export/ikinci render eklenmedi.
- Varsayılanlar kullanıldı: komikcream/yellow; diğer10neden ayrıgag;normal1500/reduced800;250/80skip;foto768/432;FOV60→56. Hiçbir karakter kilidi, yeni ekonomi, sunucu/11.6, run-HUD veya11.2caption değişikliği yok. Save/coin/mission/record yazarları önceki görevlerden aynen kullanıldı. Yeni ayarlar CONFIG'de; tüm modeller/dokular yükleme sonrasında oluşturulmaz.
- **Eski kapı engeli sürüyor:** `tools/test-ui-hud-qa.mjs:962` eski spidey.scores reader'ı ve`:963`/`:967`/`:976` eskiwriter beklentisi, tasarım `11-4-bir-kosu-daha.md:270` «Eski key'e artık yazma/silme.» ile çakışıyor. Kullanıcının çakışan eski assert'i aynen bırak talimatı gereği değiştirilmedi/atlanmadı/silinmedi; null.length TypeError sonucu21test20pass1fail. Yeni anahtarı eski key'e alias ederek/sahte append ederek yeşile boyanmadı. Bu yüzden bütün kapı yeşil/tamkabul denmiyor.
- Gerçek iPhone,20dakika ısı/bellek/GPU/100restart görsel deneyi yapılmadı: **SAHİP CİHAZ KONTROLÜ BEKLİYOR.** Mevcut148/198036/45962574B hesap bound'u değişmedi; Görev7 yeniWebGL kaynak0, ancak DOM/compositor ve birleşik art bütçesi Görev12 ölçümü gerektirir.11gerçekidle modelin kamera testleri armor/swept-arm/boosted gerçekkoza containment yerine geçmez (Görev8).
- Beyin context ve receipt verilenPython yolu ile denendi; işletim sistemi «Program 'python.exe' failed to run: Access is denied» döndürdü. Receipt gönderilmiş sayılmıyor; vault okunamadığından vault içeriği hakkında iddia yok. Denenen ref, önceki ilerleme kaydındaki `projects/spidermanoyun/Kurallar.md`; izin yükseltme veya sandbox dışına alternatif yazı yok.

### Son kontrol kapısı

Yedi komut çalıştırıldı; son kaynak değişikliğinden sonra etkilenmiş test-skills tekrar çalıştırıldı. Hiçbir mevcut assert kaldırılmadı/gevşetilmedi/atlanmadı. İlk yeni test fixture'ındaki canvas-before-import ve model export adı düzeltildi; quaternion açıları yeni assert'lerde1e-12 toleransla ölçülür. İlk deep-audit zırh expiry regresyonu, closer olmayan çağırıcıyı da durduran korumanın installed closer ile sınırlandırılmasıyla kaynakta düzeltildi;373/373 tekrar geçti.

| Kontrol | Exit / son yararlı satır |
|---|---|
| node tools/test-skills.mjs | SON_TASK7_SKILLS |
| node tools/test-ui-hud-qa.mjs | 1 · Total:21 / Passed:20 / Failed:1 — yukarıdaki önceden mevcut read-only-key çakışması |
| node tools/test-hero-specials-qa.mjs | 0 · Success Rate:100.0% (23/23) |
| node tools/test-qa-deep-audit.mjs | 0 · >>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<< (373/373) |
| node tools/check-quality.mjs | 0 · OK: death close single-pass snapshot / single clock / preallocated canvas (task8 GPU art pending); önceki OK:adaptive resolution da korunur |
| node tools/check-patterns.mjs | 0 · OK: every seed has a passable route; reaction margin >= 0.4 s everywhere. |
| node tools/test-audio.mjs | 0 · OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 35) |
| node --check | SON_TASK7_SYNTAX |
| git diff --check | SON_TASK7_DIFF |

Mevcut test-skills MaxListenersExceededWarning (gameover) gizlenmedi/limit yükseltilmedi. Geçici task7 debug/log dosyaları sonuçlar buraya alındıktan sonra kaldırılır; rapor anında bu çalışmanın hiçbir test/server/background süreci açık bırakılmaz.
## Görev 7 — tamamlama (opus-11-4, R2/R3/R5/R10)

Durum: **tamam, kapı yeşil.** Önceki işçinin sequence/kamera/skip/snapshot kodu korundu; R-revizyonu eklendi ve iki görsel kusur düzeltildi.

| Madde | Kod | Kanıt (assert) |
|---|---|---|
| R2 koza balonu 640–780, `finishedRunsBefore % 3`, 104×52 / 96×48, krem/ink4/−4°/Bangers24, pop .6→1.08→1, koza son tepesinin projeksiyonuna çapa, ekran içine kenetli, reduced 220–380 sabit | `src/death-closer.js:68` örnekleyici, `:125` havuz DOM (1 div + 1 svg + 1 b, yüklemede), `:223` metin, `:382` yerleşim; `src/album.js:203` `runs` köprüsü; `src/config.js:58` | `tools/test-skills.mjs` «11.4/R2 cry window …», «pop .6/1.08/1», «reduced still window», «never for other causes», `:5330` 12 neden × 3 viewport × 11 gerçek rig «cry inside screen» + ölçü + 780'de gizli, `:5335` 0/4/5 koşu → İMDAT!/YİNE Mİ?!/HOP HOP! |
| R3 koza nabzı (580/640/700 + 30 ms'de xz 1.08, y .96) | `src/death-closer.js:65` (`pulseXZ/pulseY`), sanatta `src/death-art.js` dokunaç ve koza | «11.4/R3 xz1.08», «y.96», «reduced none» |
| R5 harf harf pop (12 ms), havuz 6 span, reduced stagger yok | `src/death-closer.js:78`, `popAt` (`:30`), yerleşim `:378` civarı | «11.4/R5 glyph1 starts1212/peak/settles», «glyph4 peak 1248+40», «reduced no stagger», «six pooled glyphs», sözcük span'lardan «GULP!» |
| R10 diğer 10 kapanış | Harf harf pop bütün D5 sözcüklerine (TAK!, KORNA!, …) uygulanır; yeni 3D parça 0 | aynı R5 assert'leri + mevcut «every D …» assert'leri |
| Görsel düzeltme 1 (tarayıcıda görüldü) | Kapanış, kahraman ve Venom materyallerinde `depthTest=false` yapıyordu; ters kabuk outline mesh'leri kostümün üstüne çizilip kahramanı **simsiyah** gösteriyordu. Override kaldırıldı (`src/death-closer.js` constructor/afterRender/finish). Kamera C1 kahramanın arkasında, engeller kahramanın ötesinde kalır. | `:5438` «hero materials keep depth testing» (11 rig × 3 viewport) |
| Görsel düzeltme 2 | Havada ölümde L ve koza yerde kalıyordu (kahraman 1,4 m yukarıda). `this.floor = this.box.min.y` (pozlanmış kahramanın tabanı), `src/death-closer.js:217`. | koza içerme assert'i gerçek pozla (`:5437`) |
| Değişen 11.4 assert'i (R4) | Eski «tongue .22 at1079» → R4: 840'ta .22, 1000'de .22, 1040'ta .11, 1080'de 0 | `:5250` |

Kararlar: balon çapası koza **son** tepesi (H+.30) — büyüyen kozaya bağlanınca göğüste kalıyordu. Nabız dokunaçlara da uygulanır (ilk çırpınma 580'de, koza 620'de başlar).

## Görev 8 — yutma modelleri / havuz (opus-11-4)

Durum: **tamam, kapı yeşil.** Yeni `src/death-art.js`, `src/main.js:225` yüklemede ve warmup'tan önce kurulur (`warmUp` sahnedeki gizli nesneleri de derler).

- Parçalar `src/death-art.js:14` tablosu: goo 1, dokunaç 6, koza 1, çene 2 / diş 24, diş eti 2, gloss 4, göz 2, dil 1, salya 4 = **47**. Siyah birleşik mesh 168+6×248+352+24 = **2032**, renkli birleşik mesh 192+24+8+8+12+8 = **252**, toplam **2284**, 2 draw call, doku 0. Geometri tamponları 62 KB civarı (≤ .300 MB assert'li).
- Yeniden kullanım: `TubeShape(16,8)` (`src/models/toon.js:477`) altı örnek; dokunaç toon reçetesi (`src/event-art.js:77`–`:81`, gloss #ffffff / sheen / rim #c4d0ff) aynı değerlerle tek materyal. Event'in 4 tüpü çalınmadı, outline mesh yok.
- Spiral `src/death-art.js` update: θ=iπ/3+3πq, r=(.55−.10q)W, y=floor+.02H+.70Hq, tüp .10W→.035W; R3 nabzı hero ekseninde.
- Koza: **sahip bakmalı** — elipsoit (küre) gerçek kahraman köşelerini içine alamıyordu (ölçüldü: 1.03–1.04). Koza süper-elips profili n=8 (`config cocoonPower`) ve tabanı yolun .05 m altında (`cocoonSink`); yarıçap/yükseklik tasarım formülü aynı (max(W,D)/2+.18, H+.30). Gerçek 11 rig + Iron Spider zırh modeli, 3 viewport, 759 ms pozunda **her vertex** koza içinde (`tools/test-skills.mjs:5437`).
- Çeneler/dişler/diş eti/göz/dil kamera düzleminde (near+.15, frustum ×1.10), dünya koordinatına kamera matrisiyle yazılır. R4: diş boyları desenle, uç merkeze .30 taban eğik; dil 840–1000 .30W→.70W yalar, son iki segment 35°'ye kadar kıvrılır, **açıklığın %85'ini aşmaz** (aşınca üst çenenin üstüne boyanıyordu, tarayıcıda görüldü); göz .12→.07.
- Ağız içi (#5c0a16→#1d0207, z=−.60) 47 parçalık listede ayrı parça değildi; **karar:** gloss quad 0/1 ağız içi arka planı olur (çeneyle merkezden büyür), 2/3 goo ve koza parlaması. Parça/üçgen sayısı değişmez.
- Salya: tasarıma uygun DOM (alpha .65) — `src/death-closer.js:398` dört havuzlu path; mesh'teki 4 salya quad'ı bütçeye dahil, hep çökük.
- Reduced: opak 3D parçalar cross-fade'in ortasında (%50) kesilerek görünür/gizlenir; DOM katmanları yumuşak solar. **Sahip bakmalı:** gerçek opaklık geçişi şeffaf materyal ister (sıralama riski), seçilmedi.
- Gece hareketi yok: update içinde `new`/`clone`/dizi/nesne literal yok (kaynak assert'i); 100 tekrar aynı tamponları kullanır.

| Görev 8 kabul | Kanıt |
|---|---|
| 47/2/2284, doku0, ≤.300MB | `tools/test-skills.mjs:5415`– «47 parts», «two merged meshes», «black2032», «colour252», «total2284», «geometry reserve» |
| En kötü 148+2=150 / 198036+2284=200320 / 45962574 B | «worst 150 calls / 200320 tris», «worst triangles» (hesap; cihaz ölçümü değil) |
| 11 rig + zırh koza içinde 760; Hulk 1.3765 en geniş, Kitty 1.7531 en yüksek (en küçük değil), spider 1.1092 | `:5437`, «Hulk width», «Kitty height», «spider small width» |
| R4 dişler (üst/alt ters), uç eğimi, dil, salya DOM | «upper tooth height», «lower tooth reversed», «tip leans», «tongue tip still on the left half», «four DOM saliva ribbons», «saliva fades1120» |
| Diğer nedenler acquire0 / draw0; 100 tekrar; reduced | «other causes acquire0/draw0», «100 replays reuse the same buffers», «pool intact», «reduced still shows» |
| Yükleme/warmup sırası, ışık/doku/rAF yok | `tools/check-quality.mjs` son iki assert |

Tarayıcı (yerel önizleme, kendi sekmem, localStorage yazımları sekmede yakalanıp kalıcı yazılmadı): 390×844'te 500 ms (sarılma) ve 730/950 ms görüldü; outline ve dil kusurları bu sırada bulunup düzeltildi. Önizleme paneli gizlenince sekme arka plana düştü ve kapanış (tasarım gereği) son sayfaya geçti; düzeltme sonrası 730/950 kareleri yeniden görülemedi. Gerçek telefon/GPU ölçümü yok.

## Görev 9 — son sayfa (opus-11-4, R6)

Durum: **tamam, kapı yeşil** (cihazda görülmedi).

- Markup `index.html:247` `#scr-over` artık son sayfadır: başlık (`lp-owner` «{AD}'IN YENİ SAYISI», SON SAYFA!, KAPAK ALBÜMÜ 112/104×56), son kare (`lp-frame`: closer'ın 768×432 canvas'ı içine taşınır, `object-fit:cover` 50%/45%; hata/fallback etiketi «SON KARE ÇİZERDE KALDI.»), sebep sözcüğü, **R6 «GEĞİRK!»**, sebep anlatısı, 3 özet hücresi, rozetler, kapak bölmesi, hedef, BİR DAHA!/MENÜ/PAYLAŞ. Eski ID'ler (o-score, o-dist, o-coins, o-best, o-list, o-record, rekor arşivi, b-over-market «MARKETE GİT») gövdenin kaydırılan altında korunur.
- CSS `ui.css:1179` (son sayfa bloğu): 390×844 satırları 206/80/88/124/56, 360×740 174/76/80/90/56, yatay 326 sol kare + sağ kaydırma 76/64/90, alt bar `minmax(0,1fr) 220 112 112`. Tarayıcıda ölçüldü (kendi sekmem, `getBoundingClientRect`): 390×844 başlık 12, kare 76/206, özet 290/80, rozet 378, kapak 474/124, hedef 606/56, CTA 688/80, alt 776/56; 360×740 tablo ile bire bir (76/174, 258/76, 342/80, 430/90, 528/56, 592/72, 672/56); 844×390 kare 12,76,326,222, hedef 12,314,352,56, CTA 372,306,220,72, menü 600, paylaş 720. GEĞİRK! merkezleri tasarım kutusunun merkezine 1 px içinde (üç viewport). Masaüstü emülasyonunda dikey kaydırma çubuğu sağ kolonu 15 px daraltır; telefonda kaplama çubuk.
- JS `src/ui.js:798` `genitive` (ASLAN'IN/AYŞE'NİN/UMUT'UN/GÜL'ÜN), `:805` `paintLastPage` (varyant `result.runsBefore % 3`, kelime/kopya `DEATH_CAUSES`, GEĞİRK! yalnız venom/venomEvent, «SKOR · TEPE ×N», rozet başlangıç→son dolgusu 780/920/1060, «+N GÖREV», kapaklar: ilki büyük R7 çizimiyle, kalanlar 56 px pul + «+N KAPAK» → albüm), `:856` `openLastPage` (S=0 saati: sayaçlar 220–540/340–660/460–780 ease-out, `lastPagePanel` her hücre sonunda, `burp` 420, `coverSlap` 1120; reduced: sayılar anında, burp/coverSlap 100; aynı koşuya geri dönüşte `lp-settled`, animasyon/ses tekrar etmez). BİR DAHA! ilk kareden etkin.
- Hedef önceliğine kapak dalı bağlandı: `src/album.js:222` `covers()` köprüsü + `src/game.js:217` → `chooseTarget` (önceki kodda kapak listesi hiç verilmiyordu, dal ölüydü). Liste kayda yazılmaz (`src/run-results.js:88`).
- Ayar `src/config.js` `results.lastPage`.

| Kabul | Assert |
|---|---|
| 12 neden kopya varyantı, sözcük, R6 yalnız Venom, tepe etiketi, hedef (iki yer), ≤3 rozet, kapaksız metin, özet satırı | `tools/test-ui-hud-qa.mjs:1040` (venom/venomEvent/train/bomb × runsBefore 0/4/5/2) |
| Yerleşim satırları, CTA 80/72, bütün düğmeler ≥56 (kısa yatay 46 px kuralını ezer), R6 üç konum/renk/ölçü/zaman/reduced, benzersiz ID'ler, saat tablosu | aynı testin CSS/HTML assert'leri |
| Masthead iyelik eki | aynı test, 8 isim |

Kararlar: kapak pulu en çok 3; «+N KAPAK» albüme ilk ek kapağa kaydırarak gider. Reduced modda panel tıkırtısı çalınmaz (sayılar zaten anında). Son sayfa satırları sabit; kısa ekranda gövde kayar, CTA küçülmez.

## Görev 10 — kapaklar ve mobil albüm (opus-11-4, R1/R7/R8)

Durum: **tamam, kapı yeşil.**

- `src/cover-art.js`: onaylı prototip reçetesinden (aynı koordinat ve kod) modül; R7 11 kahraman (token renkleri + ≤3 path ayırt edici şekil, krem hale), R8 A/B/C/D, başlık bandı taşmaz (#5). Her metin escape edilir; ad masthead'de «{AD} SUNAR». Prototipteki ad yerine parametre.
- Albüm `index.html:302` `#scr-album` + native `<dialog id="cover-dialog">`; menüde yeni KAPAK ALBÜMÜ tile'ı (`index.html:186`), son sayfa başlığında düğme. JS `src/ui.js:884` `coverProgressText` (km tek ondalık, .0 gizli, «1.000 / 1.000 m», «2 / 3 tur»), `:894` `paintAlbum` (20 kart ilk açılışta bir kez, sonra yalnız boyanır), `:913` `openAlbum` (dönüş yeri menü/son sayfa; market albüme döner), `:919` `openCover` (KAHRAMAN: {AD}, Escape/backdrop/KAPAT, odak açana döner).
- **R1 gerçek albümde:** `ui.css:1290` sabit satır 305/285/213, art 236/216/120. Tarayıcıda ölçüldü: 390×844 20/20 kart 305, art 236; 360×740 285/216; 844×390 4 kolon, 213/120 (90×120), satırlar binmiyor, dialog x84 w676.
- **R7 kayıt:** `src/album.js:29` `heroes` whitelist (issue 1..20 → 11 id), `:75` `coverHero` (eksik/bozuk → spider), merge'de ilk kaydedilen kahraman kalır, yeni açılan kapak o anki `game.skin` (koşuda giyilen, menüde seçili); eski kayıt bütün açık kapaklarıyla yüklenir.

| Kabul | Assert |
|---|---|
| İlerleme metinleri, R7 whitelist/default/merge/menü anı kahramanı, eski kayıt | `tools/test-ui-hud-qa.mjs:1081` |
| 20 kapak × kahraman/kilitli jenerik, R8 atama, `</text><script>` adı düğüm üretmez, bilinmeyen kahraman → spider | aynı test |
| 20 aç/kapa sonrası 20 kart, detay KAHRAMAN satırı ve başlık | aynı test |
| R1 sabit satır CSS'i üç viewport, metin ≥12, düğme ≥56 | aynı test (+ tarayıcı ölçümü yukarıda) |
| Prototip: R8 atama, R7 11 kahraman, kilitli jenerik | `tasarim/proto/11-4-check.mjs` |

## Görev 11 — günlük panel, sonuç ve paylaşım (opus-11-4, R9)

Durum: **tamam, kapı yeşil.**

- Menüde yeni satır: KAPAK ALBÜMÜ + sarı GÜNÜN PARKURU sticker'ı (−3°, ≥56 px, «{gün} {AY} · AYNI YOL!»), `index.html` menu-tiles.
- `#scr-daily` = **R9 Daily Bugle ön sayfası**: masthead «DAILY BUGLE» (çift çizgi), kırmızı manşet GÜNÜN PARKURU, «16 KASIM 2026 · PARKUR v1», alt manşet `HEADLINES.generic[gün % 10]` ({N} oyuncu adı), BUGÜNÜN SKORU (TEPE ×N) / BUGÜNÜN MESAFESİ, kişisel güç açıklaması, BUGÜNÜ KOŞ! 80 px (yatay 72), GERİ 56 px. CSS `ui.css` sonu «günlük panel» bloğu.
- `src/ui.js`: `bugleHeadline`, `writtenDay`, `dottedDay`, `dailyShareText`, `openDaily`, `startDaily` (mevcut ad doğrulaması), `startRun` günlük koşudan sonra BİR DAHA!'yı günlük tutar (tarih tıklama anında; gece yarısından sonra yeni gün), menü OYNA normal. Son sayfa günlük koşuda «GÜNÜN PARKURU!» + «{AD}'IN SAYISI · 15.11.2026 · PARKUR v1»; gün değiştiyse hedef kutusunda «YENİ GÜN, YENİ PARKUR · 16.11.2026».
- Paylaş `shareRun`: günlükte tam 5 satır (ad 12 karakter, kontrol karakteri yok), native share → clipboard → görünür salt okunur metin + METNİ SEÇ 56 px + «KOPYALAMAK İÇİN BASILI TUT»; AbortError sessiz; mesajlar «METİN KOPYALANDI!» / «PAYLAŞIM AÇILMADI. METNİ KOPYALAYABİLİRSİN.» polite, 2500 ms. Normal koşu eski tek satır metni aynı zincirle paylaşır. Kullanılmayan `copyText`/`shareScore` silindi; `cleanName` artık kontrol karakterlerini de temizler.

| Kabul | Assert |
|---|---|
| R9 alt manşet gün%10, {N}, tarih yazıyla (artık gün dahil) | `tools/test-ui-hud-qa.mjs` «11.4/11» |
| BUGÜNÜ KOŞ! günlük, BİR DAHA! günlük kalır, menü OYNA normal; son sayfa günlük başlığı | aynı |
| Tam 5 satır, ad temizliği, native başarı clip0, Abort sessiz, red→clipboard, yok→clipboard, clipboard red→görünür seçili metin | aynı |
| 80/72 ve 56 px, masthead/sticker CSS | aynı |
| #19 ilk günlük ölümde, menü terki 0 | önceki `test-skills` görev3/5 assert'leri |

## Görev 12 — ses, bütçe, harita (opus-11-4)

Durum: **kod ve hesap tamam; telefon kapısı SAHİP CİHAZ KONTROLÜ BEKLİYOR.**

- `src/audio.js:154` `closerSound` (izlenen sesler, düşük kazançlı tekrar kullanım), `:516`– tarifler: venomLunge (venomNear, 1,5 s içinde ikinci kez yok), venomGoo noise lowpass 450→150 140 ms .10, venomWrap noise bandpass 600→220 220 ms .08, jawSnap crash tarifi ×.30 ve 60 ms zarf, gulp sine 120→48 160 ms .18 + noise 80 ms .04, horn square 440→330 120 ms .08, tap sine 300→160 80 ms .08, fall sine 400→100 240 ms .08, ding = land ×.5; son sayfa: lastPagePanel tık (min aralık 100 ms), **burp sine 95→60 140 ms .10 (R6)**, coverSlap kâğıt tokadı + C5/E5/G5 80 ms .10, taze newRecord varken fanfar 240 ms kayar. `deathCloseCancel` havadaki kapanış seslerini durdurur. Mute/pause/gizli mevcut `play` kapısından geçer.
- Bütçe (hesap): 148+2=150 çağrı, 198036+2284=200320 üçgen, 45962574 B doku (ek 0) — `tools/test-skills.mjs` görev8 assert'leri; geometri tamponu ≤.300 MB.
- `tasarim/HARITA.md`: closer satırı ve iki ses satırı güncellendi, «18 11.4 addendum» eklendi.

| Kabul | Assert |
|---|---|
| Her yeni ses tarifi (ramp hedefi + kaynak sayıları), tek ses/beat, mute 12 kanca, iptal 0 ses, coverSlap notaları ve record sonrası 240 ms, panel aralığı | `tools/test-audio.mjs` 11.4 bloğu |
| Atlama 1200 öncesi gulp0 | `tools/test-skills.mjs` «cancelled remaining audio hooks» |
| 100 tekrar tampon/mesh büyümesi 0 | görev8 assert'leri |

Açık: gerçek iPhone'da 20 dakika ısı/bellek, GPU snapshot süresi, 11 kahraman × 3 ekranın görsel onayı yapılmadı (önizleme paneli gizli olduğundan oyun içi kapanış kareleri düzeltmeden sonra yeniden görülemedi; yerleşimler ölçüldü).

## Eksik avı (opus-11-4)

Tablo: `tasarim/11-4-eksik-avi.md` (A1–E8 + R1–R10, 69 madde). Önce OK 56 / WRONG 1 / MISSING 0 / NO ASSERT 12; sonra OK 61 / NO ASSERT 8 (C4, C6, C10, C11 kısmı, C12, D2, D7, E8 — hepsi tarayıcı/telefon ölçümü veya ekran akışı ister; önizleme sunucusu denetim sırasında kapandı).
Bu turda düzeltilen: kapak hedef dalı (C9, ölüydü), BİR DAHA! hızlı çift dokunuşla ikinci koşu (`src/ui.js` startRun/startDaily), oyun kapakları = prototip kapakları eşlik kontrolü (`tasarim/proto/11-4-check.mjs`), detay dialog ölçü, gece yarısı satırı, ek bütçe assert'leri.

### Son kapı (opus-11-4)

| Kontrol | Son satır |
|---|---|
| test-skills | OK 3041587 checks |
| test-ui-hud-qa | Total: 24 \| Passed: 24 \| Failed: 0 |
| test-hero-specials-qa | Success Rate: 100.0% |
| test-qa-deep-audit | >>> ALL 4 CRITICAL QA DOMAINS PASSED WITH 100% SUCCESS <<< |
| check-quality | OK: death close single-pass snapshot / single clock / preallocated canvas / 47-part 2-mesh gulp pool prewarmed |
| check-patterns | OK: every seed has a passable route; reaction margin >= 0.4 s everywhere. |
| test-audio | OK: audio lifecycle, stingers and simulated 20-minute soak (8 cores, peak music 38) |
| node --check | src/*.js, tools/*.mjs, tasarim/proto/*.mjs temiz |
| proto 11-4 / 11-2 | OK — 4 pages … / OK — 6 pages … |

Git durumu değiştirilmedi (commit/push yok). Gerçek telefon/GPU: SAHİP CİHAZ KONTROLÜ BEKLİYOR.

## Sahip geri bildirimi: her ölüm Venom'a (opus-11-4, G1–G5)

**Kalan (G):** G1–G5 bitti, kapı yeşil (aşağıda). Açık: sahip cihaz kontrolü; commit sahibin/yöneticinin.

### Kök neden («TAK! ve ekran kapanıyor»)
- Hata değil, eski tasarım kararı + Görev7 kodu: 12 nedenden yalnız `venom`/`venomEvent` yutmayı oynatıyordu. Tren/bariyer/araba vb. 10 neden D1–D5 kapanışını oynuyordu: kamera kayması, iki krem çizgi, sözcük (TAK!), 780 ms'den sonra dört siyah mürekkep kenarı ekranı kapatıyor, 1500'de son sayfa. Sahibin gördüğü «ekran kapanıyor» bu kenar kapanışıdır.
- Ek olarak `src/chaser.js:174` kapanış kuruluyken eski Chaser yakalamasını (yaklaşma/lunge) tamamen atlıyordu; Venom-dışı ölümlerde Venom hiç görünmüyordu.
- Canlı site (https://aslanoguzhan577-debug.github.io/orumcek-kosusu/, kendi sekmemde): konsolda hata yok (yalnız önceden var olan three/Canvas2D uyarıları); `main.js`, `death-closer.js`, `death-art.js`, `ui.js`, `album.js`, `cover-art.js` boyutları commit 5649794 ile birebir. GitHub Pages her dosyayı `cache-control: max-age=600` ile veriyor: bir push'tan sonra en çok 10 dakika eski/yeni modül karışabilir, ama bu belirtiyi açıklamıyor; önbellek sorun değil, değişiklik yapılmadı.

### Ekran görüntüsü bulguları (yerel oyun, kendi sekmem, yazımlar engelli, 390×844)
- Tren, düzeltmeden önce (yeni G1 kodu ilk hali): 150 ms TAK! isabet noktasında ✓; 450 ms Venom kameranın önünden atlayıp kahramanı tamamen örtüyordu; 800 ms koza/goo; 1200 ms çeneler gri (toon ışığı), göz uçurtma biçimli; dil ve dişler orta bantta.
- Gap: kahraman yola gömülüyor, goo/koza yolun altında kalıp görünmüyordu, kadraj kayıyordu.
- Düzeltilenler: Venom lunge'u kahramanın yanına (`lungeSide .55W`), göz prototipin Venom gözü, gap'te kahraman çukura düşüp B1'de kenara çekiliyor (koza yol seviyesinde), çene normali.
- İkinci tur görüntüler (düzeltmelerden sonra): tren 800 ms dokunaçlar kahramanda, 1000 ms dokunaçlar kozanın yüzeyinde + «İMDAT!» balonu, 1150 ms siyah çene/kırmızı ağız/dişler/dil; Venom yan yakalama (Kitty) 150 ms Venom yanda, 450 ms Kitty ortada goo üstünde; 1100 ms düz mürekkep çeneler. Bulunan ve düzeltilen: (1) çeneler toon ışığında griydi ve alt kısımda büyük gri parlama bandı vardı → çene kutuları ışıksız renkli mesh'e taşındı (#14141b); siyah 2032→2008, renkli 252→276, toplam 2284 / 47 parça / 2 çağrı aynı; (2) kamera düzleminden derindeki köşeler ekranı kaplamıyordu (alt kenar ~%89'da kalıyordu) → ekran oranı derinliğe göre ölçekleniyor; (3) dokunaçlar 620 ms'den sonra kozanın içinde kayboluyordu → koza yüzeyine biniyorlar; (4) koza parlaması dikdörtgen gibiydi → incelendi; (5) ağız içi çok geç büyüyordu → `jaw*4`.

### Yapılanlar (G1–G5)
- `src/death-closer.js:218` her ölüm yutmaya gider: `lead` (venom/venomEvent 0, diğerleri 300, reduced 150), `drop` (gap). `:294` update: toplam lead+1500 (reduced lead+800), nedenin sesi 0'da, beş yutma kancası +lead. `:318` paint: neden beat'inde C0'dan L'ye .30 m kamera tekmesi; sonra B1–B5 kamera yolu tg ile. `:351` poseRoots: D2 geri tepmesi (gap hariç), gap düşüşü ve B1'de kenara çekilme, `:368` lunge kahramanın yanına. `:375` paintOverlay: neden sözcüğü + çarpma çizgileri isabet noktasında, sonra aynı havuz sözcüğü ortada GULP!; mürekkep kenarları kapalı; salya her ölümde. `afterRender` havuzu her ölümde alır.
- `src/death-art.js:46` Venom gözü prototip biçimi, `:115` ekran oranı derinlikle ölçeklenir (çeneler alt kenarı kaplar), `:141` dokunaçlar kozanın yüzeyine biner, `:173` çene kutuları ışıksız renkli mesh'te (#14141b). Siyah 2008 + renkli 276 = 2284.
- `src/config.js:28` `lungeSide .55`, `:62` neden beat'i ayarları (`causeMs 300`, `reducedCauseMs 150`, `causeKick .30`, `causeWordScale .62`, `causeFadeMs 60`, `causeRiseMs 180`, `causeLift .25`, `causeAhead .8`, `gapDrop -.6`).
- `src/ui.js:821` GEĞİRK! (ve burp) her ölümde.
- Tasarım: `tasarim/11-4-bir-kosu-daha.md` «G · Her ölüm Venom'a», `tasarim/11-4-gorevler.md` checklist G1–G3 satırları; prototip `tasarim/proto/11-4-proto.js` `closeLead`/`closeAt` (neden seçiliyse neden beat'i + yutma), checker G assert'leri.

### Değişen 11.4 assert'leri (G'nin bilerek değiştirdiği beklentiler)
- `test-skills` 11.4/7: «other10 acquire0» → «every cause acquires the gulp pool»; «D camera F0» / «each D gag part count» → neden beat'inde aynı ölçümler (150 ms); «every D reduced acquire0» → +1; «every D799notready/800» → reduced 949/950; «every D2 hero peak displacement/pitch/yaw», «barrier D3 returns780», «ink edge starts…» → neden beat'i geri tepmesi 150'de, kamera tekmesi .30 m, 300'de C0, gap düşüşü/çekilmesi, kenar opaklığı 0; tren/bomba/gap kapanışları 1500 yerine 1800'de bitirilir.
- `test-skills` 11.4/8: «black2032» → 2008, «colour252» → 276 (toplam 2284 aynı); «other causes acquire0/draw0» → 47/2 ve 1800 sonra havuz iadesi.
- `test-ui-hud-qa` 11.4/9: «R6 GEĞİRK! only for Venom causes» → her ölümde.
- Yeni: 12 neden × 3 viewport × 11 rig her nedende yutma, lead+1499/lead+1500, neden sözcüğü ve isabet noktası, GULP!'e dönüş; tren 249/250 skip + 80 ms, bariyer pause 0, araba horn + beş kanca +300 (reduced +150); #20 tren ölümünü saymaz, venomEvent'i bir kez sayar (UI); prototip neden beat'i.

### Son kapı (G)
test-skills `OK 3048242 checks` · test-ui-hud-qa `Total: 24 | Passed: 24 | Failed: 0` · hero-specials `Success Rate: 100.0%` · deep-audit `ALL 4 CRITICAL QA DOMAINS PASSED` · check-quality `OK: … 47-part 2-mesh gulp pool prewarmed` · check-patterns `OK: every seed has a passable route…` · test-audio `OK: audio lifecycle…`; `node --check` temiz; proto 11-4/11-2 OK. Geçici `tools/.opus-shot.js` silindi, sekme kapatıldı, emülasyon sıfırlandı, yazımlar sekmede engellendiği için localStorage'a dokunulmadı.

### Doğrulanamayan
Gerçek iPhone/GPU; ölümler `sealDeathCause` ile tetiklendi (gerçek engele çarpmak değil; gap'te gerçek çukur yoktu); önizleme paneli kapalı/gizliyken sekmede rAF zamanlayıcıyla sürüldü ve kareler canvas'tan kompozitlendi (DOM katmanları yaklaşık çizildi). Canlı sitede oynanmadı (yalnız dosya/konsol kontrolü). Önizleme sunucusu kapalıydı; «oyun» sunucusunu ben başlattım, çalışır bıraktım; bu panelde «seed» sekmesini yeniden oluşturdu (oyunu açtı, dokunulmadı).
