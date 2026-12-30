# Abonelik ve Plan Limitleri

## Planlar

| Plan | Üye | Proje | Aktif görev | Aktivite geçmişi |
|---|---|---|---|---|
| Free | 3 | 2 | 100 | 7 gün |
| Pro | 10 | 10 | Sınırsız | 90 gün |
| Business | Sınırsız | Sınırsız | Sınırsız | Sınırsız |

Limitler hem arayüzde hem veritabanı trigger'larında uygulanır. İstemci kısıtlaması atlansa bile insert engellenir.

## Kurulum

1. `supabase/migrations/20261215120000_organization_subscriptions.sql` ve `supabase/migrations/20261215130000_subscription_billing_details.sql` dosyalarını sırayla Supabase SQL Editor'de çalıştır veya `supabase db push` kullan (veya tek dosya: `supabase/uygula-plan-testleri.sql`).
2. Mevcut organizasyonlar otomatik olarak `FREE` planına alınır.
3. Yeni organizasyonlar oluşturulunca `organization_subscriptions` kaydı trigger ile otomatik açılır.

## Plan değiştirme (ödeme altyapısı bağlanana kadar)

`organization_subscriptions` tablosuna yalnızca `service_role` yazabilir. Supabase Dashboard > SQL Editor:

```sql
-- Pro'ya geçir
update public.organization_subscriptions
set plan = 'PRO',
    billing_cycle = 'monthly',
    status = 'active',
    current_period_end = now() + interval '30 days',
    updated_at = now()
where organization_id = '<ORGANIZASYON_UUID>';

-- Free'ye düşür
update public.organization_subscriptions
set plan = 'FREE',
    billing_cycle = null,
    status = 'active',
    current_period_end = null,
    updated_at = now()
where organization_id = '<ORGANIZASYON_UUID>';
```

`status` değeri `active` veya `trialing` değilse organizasyon otomatik olarak Free limitlerine döner.

## Test alanları (Free / Pro / Business)

Tek seferde uygulanacak birleşik dosya: `supabase/uygula-plan-testleri.sql`

Supabase Dashboard > SQL Editor'de bu dosyanın tamamını çalıştır. İçinde migration + üç test organizasyonu vardır:

| Organizasyon | Plan | Üye | Proje | Aktif görev |
|---|---|---|---|---|
| Nebula Test - Free | FREE | 3/3 (dolu) | 2/2 (dolu) | 100/100 (dolu) |
| Nebula Test - Pro | PRO | 1/10 | 3/10 | 20 |
| Nebula Test - Business | BUSINESS | 1/sınırsız | 4/sınırsız | 30 |

- Üç test alanının sahibi `yakupdelilakin@gmail.com` hesabıdır; uygulamada organizasyon değiştirici menüsünden geçiş yapılır.
- Free test alanındaki iki yardımcı üye `test-free-1@nebula.test` ve `test-free-2@nebula.test` hesaplarıdır (şifre `NebulaTest123!`).
- Script her çalıştırıldığında sadece bu üç test organizasyonunu sıfırdan kurar.
- Ayrı seed dosyası: `supabase/test-datasets/plan-test-alanlari.sql`

## Planım sayfası

`/plan` sayfası (üst menüde "Planım") şunları gösterir:

- Mevcut plan, durum (aktif / deneme / gecikmiş / iptal), başlangıç ve yenilenme tarihi, kalan gün
- Proje / üye / aktif görev kullanım çubukları
- iyzico ödeme bilgileri: kayıtlı kart (marka + son 4 hane), son ve sonraki ödeme, fatura adı/e-posta/vergi no/adres
- Free planda ödeme alanı kilitli bilgi notu gösterir; Pro/Business'ta kart ve fatura bilgileri görünür

Ödeme/fatura alanları `20261215130000_subscription_billing_details.sql` migration'ı ile eklenir. Kart güncelleme ve fatura düzenleme butonları iyzico entegrasyonu bağlanana kadar bilgilendirme gösterir.

## Ödeme sağlayıcısı bağlanınca

- iyzico/Paddle webhook'u `service_role` ile bu tabloyu güncellemeli.
- Webhook imzası doğrulanmalı; istemciden plan yazımına asla izin verilmemeli.
- Başarılı ödeme sonrası `plan`, `billing_cycle`, `status`, `current_period_end` alanları güncellenmeli.
