# Kurucu Üye Kampanyası

İlk 50 kayıtlı kullanıcıya kalıcı **Kurucu Üye** rozetleri ve sahibi oldukları organizasyonlar için **1 yıl ücretsiz Pro** verilir.

## Uygulama

1. Önce `20261215120000_organization_subscriptions.sql` ve `20261215130000_subscription_billing_details.sql` uygulanmış olmalıdır.
2. `supabase/migrations/20261230120000_founder_members.sql` dosyasını Supabase SQL Editor'de çalıştır.

Migration şunları yapar:

- `profiles` tablosuna `founder_number` (1–50, tekil), `founder_since`, `founder_welcome_seen` ekler.
- Mevcut kayıtlı kullanıcıları `auth.users.created_at` sırasına göre `#1`'den başlayarak numaralandırır.
- Yeni profillere atomik olarak sıradaki kurucu numarasını atar; 50 dolunca vermez.
- Kurucunun **sahibi olduğu** organizasyonlara 1 yıllık ücretsiz Pro tanımlar (`founder_grant`, `founder_grant_ends_at`). Davet edildiği başka organizasyonlar etkilenmez.
- Süre dolunca `effective_org_plan` organizasyonu otomatik Free'ye döndürür.
- `founder_quota` tablosu + Realtime + `get_founder_quota()` RPC'si ile ana sayfadaki canlı kontenjan sayacını besler.

## Arayüz

- `components/FounderBadge.tsx`: **Kurucu Üye** ve **#N Kurucu Üye** rozetleri.
- `components/FounderQuotaCounter.tsx`: ana sayfada canlı “X kişilik yer kaldı” sayacı.
- `components/WelcomeOnboarding.tsx`: kurucuya otomatik tebrik mesajı (“#X numaralı Kurucu Üye olarak 1 Yıllık Pro üyelik kazandın”).
- `app/profile/page.tsx`: profil sayfasında iki rozet ve kurucu üyelik notu.
- `app/plan/page.tsx`: kurucu hediyesi Pro planını “1 Yıl Ücretsiz” olarak gösterir.

## Doğrulama SQL'i (uyguladıktan sonra)

```sql
select count(*) filter (where founder_number is not null) as kurucu_sayisi,
       min(founder_number) as ilk, max(founder_number) as son
from public.profiles;

select * from public.founder_quota;
select public.get_founder_quota();

select organization_id, plan, founder_grant, founder_grant_ends_at
from public.organization_subscriptions
where founder_grant = true;
```
