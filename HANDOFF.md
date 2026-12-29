# Upkept — Handoff (25 Aralık 2026)

Yeni bir oturumda bu dosyayı okuyup buradan devam et.

## Proje
- Nuxt 3 hibrit: pazarlama sayfaları prerender, `/app/**` SPA. iOS için Capacitor 6, yerel veri SQLite, senkron Cloudflare Pages + D1 (tüm belge LWW).
- Site `main` branch'inden Cloudflare Pages'e deploy ediliyor.
- Çalışma kopyası: worktree `.claude/worktrees/ui-ux-color-palette-f49f75`, branch `feat/upkept-plus` (güncel `origin/main`'den açıldı).
- PR #3 merge edildi; 2.0.x işi `feat/upkept-plus` branch'inde.

## Kullanıcı kuralları (özet, tam metin `~/.claude/CLAUDE.md`)
- Yanıtlar her zaman Türkçe, kısa ve teknik.
- Commit, push, merge, PR ve deploy yalnızca kullanıcının işi. Sorma, çalıştırma.
- Kod tanımlayıcıları İngilizce. Türkçe yalnızca `lang/` dosyalarında. Yorum yazma.
- Süreçleri isimle öldürme (`pkill`/`killall` yasak), stdin bekleyen komut çalıştırma, DB sıfırlama yok.
- `~/Desktop/upkept` içinde özel anahtarlar var, okuma.

## Bu sürümde ne var: 2.0.2 (build 19), Upkept Plus
`main`'e merge edildi (28a7cc0), site yayında ve kontrol edildi. Uygulama incelemede.

**Plus'ın açtığı özellikler (yalnızca iOS)**
- Apple Sağlık ile otomatik tamamlama: adım, egzersiz, aktif enerji, su, uyku ve farkındalık. Sağlık yalnızca okunuyor, sadece uygulama açılınca uygulanıyor.
- Aylık/yıllık özet kartı ve paylaşım.
- 4 ek renk (rose, plum, forest, amber) ve 3 alternatif ikon (Light, Night, Mono).
- Diğer her şey ücretsiz, alışkanlık sınırı yok.

**Ürünler**
- `com.erenbekman.upkept.plus.annual`: otomatik yenilenen, 1 yıl, $19.99, 1 hafta ücretsiz deneme.
- `com.erenbekman.upkept.plus.lifetime`: Non-Consumable, $39.99.
- Aile Paylaşımı kapalı.

**Ana dosyalar**
- iOS eklentileri: `ios/App/App/UpkeptStorePlugin.swift` (StoreKit 2: products, purchase, restore, status, setIcon, share; `plusChanged` olayı), `ios/App/App/UpkeptHealthPlugin.swift`.
- Eklentiler `MainViewController.swift` içinde kaydediliyor. Swift dosyaları `project.pbxproj`'a elle eklendi.
- StoreKit test dosyası: `ios/App/App/Upkept.storekit`. Paylaşılan scheme: `ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme`. Scheme'deki StoreKit yolu doğrulanmadı: Xcode Run'da fiyat ASC sandbox'tan gelmiş gibi göründü.
- JS tarafı: `composables/usePlus.ts`, `composables/useHealth.ts`, `components/SummaryCard.vue`, `pages/app/plus.vue`. Değişen dosyalar: `HabitForm.vue`, `useHabits.ts`, `useStats.ts`, `useTheme.ts`, `db/schema.ts` (health_metric kolonu), `settings.vue`, `progress.vue`, `layouts/default.vue`, `lang/*.ts`.
- Health açıklamaları:
  - `Info.plist`: `NSHealthShareUsageDescription` ve `NSHealthUpdateUsageDescription`, İngilizce.
  - Yerelleştirme: `ios/App/App/en.lproj/InfoPlist.strings`, `tr.lproj/InfoPlist.strings`.
  - `NSHealthUpdateUsageDescription` yükleme hatası sonrası eklendi; yalnızca okuyan bir uygulamada da zorunlu.
- Entitlement: `App.entitlements` içinde healthkit.

**Doğrulananlar**
- `npm test`: 79 geçti, 0 kaldı (UTC, New York ve İstanbul saat dilimlerinde).
- `npm run generate` başarılı.
- Güncel arşiv: `~/Library/Developer/Xcode/Archives/2026-12-25/Upkept 2.1 (20).xcarchive` (App Store Connect'e yüklendi). İncelemedeki: `~/Library/Developer/Xcode/Archives/2026-12-24/Upkept 2.0.2 (19).xcarchive`. 2.0.1 (17) TestFlight'ta çalıştı (fiyatlar ve satın alma dahil) ama sürüm sayfasında seçilemedi. 2.0.1 (18) reddedildi: Apple 2.0.1'i onaylanmış sayıyor. Kod üçünde de aynı. Sonraki arşiv numarası 21.
- Eski arşiv: `~/Library/Developer/Xcode/Archives/2026-12-14/Upkept 2.0 (15).xcarchive`. Health anahtarlarıyla birlikte App Store Connect'e yüklendi. 12 Aralık tarihli arşivde `NSHealthUpdateUsageDescription` eksik, kullanma.
- Simülatörde Xcode Run: Plus ekranı "Yıllık $19.99 / yıl" gösterdi.

**Doğrulanmayanlar**
- TestFlight'ta fiyatlar ve satın alma çalıştı (kullanıcı denedi). Geri yükleme ve iptal teyit edilmedi.
- Gerçek iPhone'da Sağlık hiç denenmedi.

## 18-23 Aralık düzeltmeleri (2.0.1 build 17'de var, 2.0 build 15'te yok)
App Store Connect'e yüklenen 2.0 (15) bu düzeltmelerden önce alındı. Kullanıcıya 2.0.2 (19) ile ulaşacak.
- Arayüz: Ayarlar, Plus sayfası ve senkron kodu taşma/padding düzeltmeleri.
- Hatırlatma anahtarı hiç açılmıyordu. Sebep: Capacitor eklentisi async fonksiyondan döndürülünce `.then` çağrısı hiç bitmiyor. `useReminder.ts` artık eklentiyi doğrudan import ediyor; bu kalıbı tekrar kullanma.
- Senkron: kod bağlama her zaman buluttaki kopyayı indiriyor (`useSync.link`), önce onay istiyor, bulunamayan kodu bildiriyor. Gönderim sırasında yapılan değişiklik yeniden gönderiliyor.
- Yedek: içe aktarma tek işlemde (`useDb.replaceAll`), hata olursa eski veri kalıyor. iOS'ta dışa aktarma paylaşım penceresiyle.
- Eski sürümden gelen senkron verisi Sağlık bağlantısını silmiyor.
- Gün değişince sayfa kendini yeniliyor; tarih hesapları yerel güne göre (`localDay`).
- Plus: satın alma sonrası hemen açılıyor, deneme hakkı bitene "ücretsiz" yazmıyor.
- Tarayıcıda (sahte senkron sunucusu ve taklit native modla) doğrulandı. Hatırlatma ve yedek dışa aktarma iOS simülatöründe de denendi. Gerçek cihazda denenmedi.
- Dil: yeni kurulum cihaz diliyle açılıyor (Türkçe cihaz Türkçe, diğerleri İngilizce). Mevcut kullanıcıların dili değişmiyor. Seçim `plugins/sqlite.client.ts` içinde, veritabanı ilk kez doldurulurken yapılıyor. İki durum da simülatörde denendi.

## Build komutları
```bash
npm run generate
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx cap sync ios
cd ios/App && xcodebuild archive -workspace App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath "$HOME/Library/Developer/Xcode/Archives/$(date +%F)/Upkept <sürüm> (<build>).xcarchive" -allowProvisioningUpdates
```
- Yeni build gerekirse önce `project.pbxproj` içindeki `CURRENT_PROJECT_VERSION` değerini artır (4 satır). Apple bir sürümü onayladıysa `MARKETING_VERSION` da artmalı.
- Xcode Cloud kullanılmıyor (ci_scripts yok, Pods gitignore'da). Arşiv yerelden alınıyor, Organizer'dan kullanıcı yüklüyor.

## App Store Connect durumu
- Abonelik grubu `Upkept Plus` oluşturuldu.
- Yıllık ürün oluşturuldu: $19.99 peşin, 1 haftalık ücretsiz deneme eklendi. Multiseat kapalı, yalnızca App Store'da satılıyor.
- "Monthly with 12-Month Commitment" planı bir ara açıldı. **Remove Monthly Billing** ile kaldırılıp kaldırılmadığı teyit edilmedi; kontrol et. Uygulama bu planı desteklemiyor.
- Ömür boyu ürün oluşturuldu. İki ürün de incelemeye gönderildi; kullanıcı ekran görüntüsünü ve review notunu eklediğini söyledi.
- Review ekran görüntüsü: `/private/tmp/claude-501/s/244025271828/scratchpad/upkept-plus-review.png` (geçici klasör, silinebilir).
- 24 Aralık: 2.0.2 (19), `Upkept Plus` grubu, Yearly ve Lifetime tek gönderimde incelemeye gönderildi. App Store'da 2.0 yayında; Plus fiyatları ürünler onaylanınca görünür.

## Kalan işler
1. İnceleme sonucunu takip et; ret gelirse Apple'ın mesajına göre ilerle.
2. Description'a Kullanım Koşulları linki eklenmiş mi kontrol et:
   - TR: `Kullanım Koşulları: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`
   - EN: `Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`
   - Kural 3.1.2 bunu zorunlu tutuyor.
3. App Privacy: Health ham verisi cihazdan çıkmıyor, Health & Fitness türünü eklemeye gerek yok. Mevcut cevapların senkron verisini kapsadığını kontrol et.
4. 2.1 (20) yüklendi. TestFlight'ta dene, 2.1 sayfasında build 20'yi seç ve incelemeye gönder.
5. TestFlight'ta geri yükleme ve iptali, gerçek iPhone'da Sağlık bağlantısını dene.
6. Onaydan sonra: landing sayfasına Plus bölümü, App Store açıklamasına Plus satırı (istenmedi, önerildi).

## Hazır metinler
**What's New (EN)**
```
Introducing Upkept Plus

• Apple Health: link a habit to steps, exercise, sleep, water, mindful minutes or active energy, and it's marked done automatically when you reach your goal.
• Monthly and yearly summaries you can share.
• 4 new colours and 3 alternate app icons.

Everything you use today stays free, with no habit limit. Plus is available as a yearly subscription with a free week to try, or as a one-time purchase.
```
**What's New (TR)**
```
Upkept Plus geldi

• Apple Sağlık: Bir alışkanlığı adım, egzersiz, uyku, su, farkındalık dakikası ya da aktif enerjiye bağla; hedefine ulaşınca kendiliğinden tamamlanır.
• Paylaşabileceğin aylık ve yıllık özetler.
• 4 yeni renk ve 3 farklı uygulama ikonu.

Bugün kullandığın her şey ücretsiz kalıyor, alışkanlık sınırı yok. Plus, bir hafta ücretsiz denemeli yıllık abonelik ya da tek seferlik satın alma olarak sunuluyor.
```
**Review Notes**
```
Upkept Plus is in Settings > Upkept Plus. It unlocks Apple Health auto-complete (link a habit in the habit editor), monthly/yearly summary cards, extra colours and alternate app icons. All other features stay free.
```

## Diğer notlar
- Simülatörler:
  - iPhone 17 Pro: `CCA47C65-DBFA-468F-926F-9A8276EFE1DC` (iOS 26.5)
  - iPad Pro 13-inch M5: `4F1212B6-9214-4391-9CC3-17D17E8C6C19`
- Xcode'a computer-use ile yalnızca tıklama izni var. Hedef menüsü için tam ekran kontrolü gerekti.
- `npx nuxi typecheck` çalışmıyor (vue-tsc kurulu değil).
- Gözlem: yeni kurulumda gün sayacı "Gün 146, 23 Temmuz'dan beri" gösterdi. Başlangıç tarihi varsayılanı incelenmedi.

## 2.1 çalışması (25 Aralık)
Sürüm 2.1, build 20: 2.1 ve 2.2 işi tek sürümde çıkıyor. 2.0.2 incelemesi bitmeden gönderme.
- Süreklilik artık yalnızca yapılan ve kısmen yapılan günleri sayıyor. İşaretlenmemiş bugün hiçbir orana girmiyor. Kullanıcıların geçmiş yüzdeleri düşebilir.
- En zor gün en az 2 örnek, 3 farklı gün ve belirgin fark ister (`hardestWeekday`). "Planını hafiflet" o günü seçilen alışkanlıkların planından çıkarır (`withoutWeekday`).
- Bugün: `+` tek dokunuşla işaretler, sayılan alışkanlıkta bir adım ekler. Sabah rakamda son 30 günün soluk izi görünür. Açık satırda alışkanlığın adı kalır.
- Alışkanlık sayfasının büyük rakamı toplam yapılan gün; seri ikincil.
- Pencere açıkken yerel sekme çubuğu gizlenir (`chrome_hidden`).

## 2.2 çalışması: Dönüş (25 Aralık)
Prototip: https://claude.ai/artifact/CsZ9gmphcQVhPwVcujyrQA (özel). 2.1 ile aynı çalışma kopyasında.
- Mantık `composables/useReturns.ts`: planlı bir günde hiçbir alışkanlık yapılmadıysa ara, sonraki ilk yapılan gün dönüş sayılır. Dinlenme ve plansız gün ara sayılmaz.
- Dönüşler `app_meta` içindeki `returns` anahtarında saklanır; plan değişikliği eski izleri silmez. Açılıştaki yazma `useDb.cacheMeta` ile yapılır: `run` kullanma, senkron zaman damgasını ilerletip buluttaki yeni veriyi ezdirir.
- Çizim `composables/useSeams.ts` + `FillNumber.vue` (`seams`, `crack`, `sealing`).
- Yeni kolon `habits.small_step` (`db/schema.ts` ALTERS, yalnızca ekleme). Yedek ve senkron listesine eklendi; eski sürümden gelen veri bu alanı silmez.
- Ekranlar: Bugün'de dönüş paneli, `/app/returns` geçmişi, alışkanlık formunda "Küçük adım".
- Bildirim düğmeleri: `useReminder.applyAction`, dinleyici `layouts/default.vue` içinde.

## Sadeleştirme (25 Aralık, 2.1 (20) içinde)
- Ayarlar kısa bir listeye indi. Alt sayfalar: `/app/settings/appearance`, `/reasons`, `/data` (senkron ve yedek). Ortak kabuk `components/SubPage.vue`.
- Alışkanlık formu satır satır açılıyor (`components/FormRow.vue`). Renk, küçük adım, günün zamanı ve Apple Sağlık "Diğer seçenekler" altında. Form hem yeni alışkanlıkta hem düzenlemede kullanılıyor.

## 2.2 (21) çalışması: yazılabilir sayılar (28 Aralık)
- `components/AmountInput.vue`: hedef, Bugün satırı ve gün sayfasındaki sayı yazılabiliyor. Yazılan değer alan dışına dokununca, Enter'da ve bileşen kapanırken kaydedilir. Kayıt `click` anında yapılır; `pointerdown`'da yapılırsa açılan dönüş kartı ekranı kaydırıp dokunuşu boşa düşürüyor.
- `useGoal.ts`: `parseAmount` (`10.000` ve `2,5` kabul eder), `stepAmount` (hedefin üstünden atlamaz), `stepGoal`. En fazla 999999, iki ondalık.
- Gün sayfası kaydı önce ekrana yazar; hızlı art arda dokunuşlar kaybolmaz. Hedefi tamamlamak için ✓ düğmesi eklendi.
- Karşılama ekranında hatırlatma saati seçilebiliyor.
- Bugün satırı dokunmatik Chrome'da açılır açılmaz kapanıyordu: açan dokunuşun `click`'i yeni çıkan başlığa düşüyordu. `swallowClick` bu ilk `click`'i yutar.

## Widget yenilemesi (29 Aralık)
- Seri alevi ve eski logo işareti kalktı. Küçük, orta ve büyük widget'ta rakamda çatlak ve altın izler var; büyük boyda kaç kez geri dönüldüğü yazıyor. Kilit ekranı boyları değişmedi.
- `useSeams.ts` içindeki çizim `UpkeptWidget.swift` içindeki `seamLines` ile aynı olmalı. Birini değiştirirsen diğerini de değiştir, yoksa widget ile uygulama farklı çizer.
- Uygulama widget'a bugünden önceki dönüşleri ve ara uzunluğunu yollar (`returnsBefore`). Sonraki günleri widget kendi hesaplar, uygulama açılmasa da çatlak çıkar.
- Tekil metinler: `t()` çağrısında `n` 1 ise ve dilde `<anahtar>One` varsa o kullanılır.
- 29 Aralık tarihli `Upkept 2.2 (21).xcarchive` bu değişiklikleri içermiyor, yükleme.

## Dönüş kartı (29 Aralık)
- `ReturnCard.vue` kartı gösterir, `useReturnCard.ts` 1080x1920 PNG çizer. Paylaşım `navigator.share` ile yapılır; desteklemeyen tarayıcıda dosya iner. Native eklenti yok.
- Kartta alışkanlık adı yok. Rakam o günkü yüzdeyi değil, etkin alışkanlıkların renklerini eşit bantlarla gösterir. Gün sayacı kapalıysa rakam dönüş sayısıdır.
- Save Image için `Info.plist` ve `InfoPlist.strings` içinde `NSPhotoLibraryAddUsageDescription` var; silinirse uygulama kaydederken kapanır.
- Rakam ölçüsü ve altın kalınlığı `useSeams.ts` içinde (`numberSize`, `goldWidth`), `FillNumber.vue` ile ortak.
- Simülatörde bir kez WebKit süreci dönüş animasyonu sırasında çöktü (JavaScriptCore, `setAttribute`) ve ekran beyaz kaldı. Dalga yolu artık `join` ile kuruluyor; sonraki dönüşlerde tekrarlanmadı. Gerçek iPhone'da izle.

## Haftaya bakış (29 Aralık)
- `WeekCard.vue` Bugün ekranında pazar 18:00'den pazartesi gece yarısına kadar çıkar; kapatılınca o hafta bir daha çıkmaz (`week_review_closed`). Hesap `useWeek.ts` içinde. Ücretsiz.
- Hiç kayıt yoksa ya da haftada 3'ten az planlı gün varsa çıkmaz. Zor gün, yalnızca tek ve belirgin bir gün varsa yazılır.
- Akşam hatırlatması 18:00 ve sonrasındaysa pazar günü metni haftaya bakmayı da söyler.
