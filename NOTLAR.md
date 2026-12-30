# Notlar

## Ortam / araç kısıtları

- Proje yolu `C:\Users\yakup\Şablonlar\nebula` (Türkçe karakter içeriyor). `next build` Turbopack ile
  `start byte index 1 is not a char boundary` hatasıyla panikliyor. Doğrulama **`npx next build --webpack`** ile yapılıyor.
  Turbopack hatası uygulama kodundan bağımsız; yol ASCII olan bir dizine taşınırsa Turbopack de çalışır.
- `npm run lint` (`next lint`) bu Next sürümünde kaldırılmış olabilir; lint yerine `npx tsc --noEmit` + build kullanılıyor.

## Supabase

- Talimat gereği Supabase'e hiçbir yazma yapılmadı (MCP read-only, CLI/migration uygulanmadı).
- Yeni şema `supabase/migrations/` altında SQL olarak duruyor; **kullanıcı tarafından uygulanmalı**.

## Kararlar

- Tema: `next-themes` (zaten bağımlılıkta), `storageKey: "nebula-theme"`, varsayılan `system`.
  Eski landing sayfasının `localStorage("theme")` değeri geriye dönük okunur.
- Renk sistemi: `globals.css` içinde semantik tokenlar (`surface`, `line`, `ink`, `brand`, `success`, `warn`, `danger`).
  Açık tema değerleri mevcut slate/indigo tonlarıyla aynı seçildi → tasarım dili korunur, koyu temada otomatik eşleşir.
- Giriş (Login) ekranı bilinçli olarak her iki temada koyu tasarım; oraya tema anahtarı konmadı (tasarım bozulmasın).
- Sürükle-bırak: `PointerSensor` korunur, ek olarak `KeyboardSensor` + `sortableKeyboardCoordinates` eklendi.
  Kartlar **Enter** ile açılır; **Space** klavye sürüklemesini başlatır (dnd-kit ile çakışmasın diye).
- Alt birim (bölüm) tablosu uygulanmamışsa arayüz düz proje listesine düşer (42P01/42703 yakalanır).
- Organizasyon seçimi: adres `#projeler/<orgId>` → `nebula:last-org` → ilk üyelik sırası. Birden
  fazla organizasyonda proje ekranının sağ üstünde seçim kutusu çıkar.
- Üye çıkarma: istemci RPC yerine `DELETE /api/org/members` çağırır. Service role yalnızca sunucuda;
  owner + son-sahip + kendini-çıkarma kontrolleri hem API'de hem SQL fonksiyonunda.
- Landing sayfası artık `next-themes` kullanıyor; kendi localStorage mantığı kaldırıldı.
- three.js CDN yerine yerel paketten dinamik import ediliyor (`StarBackground`).
- Ayarlar > Tema: dört seçenek — Sistem ("bu tema" = cihaz görünümü), Aydınlık, Karanlık ve
  Eski tema. Eski tema, değişiklik öncesi açık/indigo paleti `globals.css` içindeki `.legacy`
  sınıfıyla geri getirir; `next-themes` `themes` listesine eklendi. Seçim `nebula-theme` anahtarında.
- Arşivleme: yeni migration yerine mevcut şemadaki `status` alanı kullanılıyor (`status = "Arşiv"`).
  Pano yalnızca üç kolonu çizdiği için arşivlenen görev görünmez olur, kayıt silinmez.
  Ayrı bir "Arşiv" görünümü/geri alma ekranı henüz yok.
- Görev sürüklerken ekranın solunda arşiv, sağında çöp hedefi belirir (`TaskActionZones`).
  Hedefin üzerine gelince kutu içe doğru kayar ve büyür. Çöpe bırakma `ConfirmDialog` ile onay ister.
- Landing'deki "Nasıl görünüyor?" bölümü gerçek `@dnd-kit` kanbanına dönüştü (`LandingKanban`).
  Yerel state kullanır, veri kaydetmez; "Demoyu sıfırla" ile başlangıç durumuna döner.
  Klavye sürüklemede ok tuşları kartı komşu kolonun ortasına taşır.

## Test edilemeyenler

- Supabase'e yazılmadığı için `divisions` tablosu, RLS politikaları ve yeni
  `remove_org_member` fonksiyonu **gerçek veritabanında çalıştırılmadı**. Uygulandıktan sonra
  `SECURITY.md` içindeki doğrulama sorguları çalıştırılmalı.
- Turbopack, proje yolundaki `Ş` yüzünden panikliyor; yalnızca webpack build doğrulandı.
- `npm audit` kalan 2 orta bulgu `nodemon` (dev bağımlılığı) kaynaklı; `--force` geri sürüm
  indireceği için uygulanmadı.
- Tarayıcıda gerçek ekran okuyucu / klavye turu ve mobil cihaz testi yapılmadı; kod düzeyinde
  `role`, `aria-*`, odak tuzağı ve responsive sınıflar eklendi.
- Oturum açılmadığı için `/settings` ve pano ekranındaki arşiv/çöp hedefleri **canlı test edilemedi**;
  bu bileşenler yalnızca tip kontrolü + build ile doğrulandı. Tema seçicisi geçici bir önizleme
  rotasında dört seçenek için denenip (sınıf ve `localStorage` doğru) rota silindi.
- Landing kanbanı tarayıcıda fare ve klavye ile sürükleme, kolon değişimi ve demo sıfırlama
  açısından test edildi (açık ve koyu temada).


