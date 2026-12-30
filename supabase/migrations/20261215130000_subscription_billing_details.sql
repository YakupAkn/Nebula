-- Abonelik ödeme / fatura detayları (iyzico entegrasyonu için hazır alanlar)
-- Yalnızca service_role yazar; üyeler mevcut SELECT politikasıyla okuyabilir.

begin;

alter table public.organization_subscriptions
  add column if not exists provider text default 'iyzico',
  add column if not exists provider_ref text,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists last_payment_at timestamptz,
  add column if not exists card_brand text,
  add column if not exists card_last4 text,
  add column if not exists billing_name text,
  add column if not exists billing_email text,
  add column if not exists billing_tax_number text,
  add column if not exists billing_address text;

commit;
