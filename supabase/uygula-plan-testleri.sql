-- Organizasyon abonelik planı + Free/Pro/Business limitleri
-- UYGULANMADI: Bu dosya yalnızca sürüm kontrolü içindir. Supabase SQL Editor'de
-- veya `supabase db push` ile uygulanmalıdır.
--
-- Planlar:
--   FREE     : 3 üye, 2 proje, 100 aktif görev
--   PRO      : 10 üye, 10 proje, sınırsız görev
--   BUSINESS : sınırsız üye/proje/görev
--
-- Plan yalnızca service_role (ödeme sağlayıcı webhook'u / admin) tarafından
-- değiştirilebilir. Authenticated kullanıcılar sadece kendi organizasyonlarının
-- planını okuyabilir; istemci kendini Pro/Business yapamaz.

begin;

-- Bu migration tek başına uygulanabilsin diye üyelik yardımcısı da garantilenir.
-- (20261213090000_divisions_hierarchy.sql ile aynı tanım.)
create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_org_member(uuid) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 1) Abonelik tablosu
-- ---------------------------------------------------------------------------
create table if not exists public.organization_subscriptions (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan text not null default 'FREE' check (plan in ('FREE', 'PRO', 'BUSINESS')),
  billing_cycle text check (billing_cycle in ('monthly', 'yearly')),
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'canceled', 'inactive')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.organization_subscriptions enable row level security;

drop policy if exists "organization_subscriptions_select_members" on public.organization_subscriptions;
create policy "organization_subscriptions_select_members"
  on public.organization_subscriptions for select to authenticated
  using (public.is_org_member(organization_id));

-- Yazma politikası bilinçli olarak yok: yalnızca service_role yazabilir.

-- Mevcut organizasyonlar Free ile başlar
insert into public.organization_subscriptions (organization_id)
select o.id from public.organizations o
on conflict (organization_id) do nothing;

-- Yeni organizasyon oluşturulunca otomatik Free abonelik kaydı
create or replace function public.handle_new_organization_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.organization_subscriptions (organization_id)
  values (new.id)
  on conflict (organization_id) do nothing;
  return new;
end;
$$;

drop trigger if exists organizations_create_subscription_trg on public.organizations;
create trigger organizations_create_subscription_trg
  after insert on public.organizations
  for each row execute function public.handle_new_organization_subscription();

-- ---------------------------------------------------------------------------
-- 2) Etkin plan çözümü (askıya alınmış/iptal abonelik Free'ye düşer)
-- ---------------------------------------------------------------------------
create or replace function public.effective_org_plan(org_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select case when s.status in ('active', 'trialing') then s.plan else 'FREE' end
      from public.organization_subscriptions s
      where s.organization_id = org_id
    ),
    'FREE'
  );
$$;

revoke all on function public.effective_org_plan(uuid) from public, anon;

-- ---------------------------------------------------------------------------
-- 3) Sunucu tarafı limit kontrolleri (istemci atlansa bile geçerli)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_org_member_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  max_members int;
  current_count int;
begin
  max_members := case public.effective_org_plan(new.organization_id)
    when 'FREE' then 3
    when 'PRO' then 10
    else null
  end;

  if max_members is not null then
    select count(*) into current_count
    from public.organization_members
    where organization_id = new.organization_id;

    if current_count >= max_members then
      raise exception 'plan_limit_reached' using errcode = 'P0001', detail = 'member_limit';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_org_member_limit_trg on public.organization_members;
create trigger enforce_org_member_limit_trg
  before insert on public.organization_members
  for each row execute function public.enforce_org_member_limit();

create or replace function public.enforce_project_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  max_projects int;
  current_count int;
begin
  max_projects := case public.effective_org_plan(new.organization_id)
    when 'FREE' then 2
    when 'PRO' then 10
    else null
  end;

  if max_projects is not null then
    select count(*) into current_count
    from public.projects
    where organization_id = new.organization_id;

    if current_count >= max_projects then
      raise exception 'plan_limit_reached' using errcode = 'P0001', detail = 'project_limit';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_project_limit_trg on public.projects;
create trigger enforce_project_limit_trg
  before insert on public.projects
  for each row execute function public.enforce_project_limit();

create or replace function public.enforce_task_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  org_id uuid;
  max_tasks int;
  current_count int;
begin
  select p.organization_id into org_id
  from public.projects p
  where p.id = new.project_id;

  if org_id is null then
    return new;
  end if;

  max_tasks := case public.effective_org_plan(org_id)
    when 'FREE' then 100
    else null
  end;

  if max_tasks is not null then
    select count(*) into current_count
    from public.tasks t
    join public.projects p on p.id = t.project_id
    where p.organization_id = org_id
      and coalesce(t.status, '') <> 'Arşiv';

    if current_count >= max_tasks then
      raise exception 'plan_limit_reached' using errcode = 'P0001', detail = 'task_limit';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_task_limit_trg on public.tasks;
create trigger enforce_task_limit_trg
  before insert on public.tasks
  for each row execute function public.enforce_task_limit();

-- ---------------------------------------------------------------------------
-- 4) E-posta ile üye ekleme RPC'si: limit aşımında JSON durumu döndür
-- ---------------------------------------------------------------------------
create or replace function public.add_org_member_by_email(org_id uuid, member_email text, member_role text default 'member')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  target uuid;
  final_role text := case when member_role = 'owner' then 'owner' else 'member' end;
  max_members int;
  current_count int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.organization_members m
    where m.organization_id = org_id and m.user_id = uid and m.role = 'owner'
  ) then
    return jsonb_build_object('status', 'forbidden');
  end if;

  select au.id into target
  from auth.users au
  where lower(au.email) = lower(trim(member_email))
  limit 1;

  if target is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  if exists (
    select 1 from public.organization_members m
    where m.organization_id = org_id and m.user_id = target
  ) then
    return jsonb_build_object('status', 'already_member');
  end if;

  max_members := case public.effective_org_plan(org_id)
    when 'FREE' then 3
    when 'PRO' then 10
    else null
  end;

  if max_members is not null then
    select count(*) into current_count
    from public.organization_members m
    where m.organization_id = org_id;

    if current_count >= max_members then
      return jsonb_build_object('status', 'limit_reached');
    end if;
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (org_id, target, final_role);

  return jsonb_build_object('status', 'added');
end;
$$;

revoke all on function public.add_org_member_by_email(uuid, text, text) from public, anon;
grant execute on function public.add_org_member_by_email(uuid, text, text) to authenticated;

commit;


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


-- Nebula — Free / Pro / Business test alanları
-- Ön koşul: organization_subscriptions migration'ı uygulanmış olmalı.
-- Her çalıştırmada test alanlarını sıfırdan kurar (sadece bu 3 organizasyonu siler).
-- Sahip: yakupdelilakin@gmail.com (81a47b8d-36e4-4133-b907-56b165acfdc9)

begin;

do $$
declare
  owner_id uuid := '81a47b8d-36e4-4133-b907-56b165acfdc9';
  free_user_1 uuid := 'a57a6da3-549a-4cc8-8f24-57c2fe7360b7';
  free_user_2 uuid := '7e513284-dc7e-4272-8b73-17dc7d0d2a11';
  org_free uuid := 'aaaaaaaa-0000-4000-8000-0000000000f1';
  org_pro uuid := 'aaaaaaaa-0000-4000-8000-0000000000f2';
  org_biz uuid := 'aaaaaaaa-0000-4000-8000-0000000000f3';
  orgs uuid[] := array[org_free, org_pro, org_biz];
  p_free_1 uuid := 'bbbbbbbb-0000-4000-8000-0000000000f1';
  p_free_2 uuid := 'bbbbbbbb-0000-4000-8000-0000000000f2';
  p_pro_1 uuid := 'bbbbbbbb-0000-4000-8000-0000000000c1';
  p_pro_2 uuid := 'bbbbbbbb-0000-4000-8000-0000000000c2';
  p_pro_3 uuid := 'bbbbbbbb-0000-4000-8000-0000000000c3';
  p_biz_1 uuid := 'bbbbbbbb-0000-4000-8000-0000000000d1';
  p_biz_2 uuid := 'bbbbbbbb-0000-4000-8000-0000000000d2';
  p_biz_3 uuid := 'bbbbbbbb-0000-4000-8000-0000000000d3';
  p_biz_4 uuid := 'bbbbbbbb-0000-4000-8000-0000000000d4';
  pids uuid[];
begin
  -- 1) Önceki test alanlarını temizle
  select coalesce(array_agg(id), '{}') into pids from public.projects where organization_id = any(orgs);
  if array_length(pids, 1) is not null then
    delete from public.tasks where project_id = any(pids);
    delete from public.project_members where project_id = any(pids);
    delete from public.project_invites where project_id = any(pids);
  end if;
  delete from public.projects where organization_id = any(orgs);
  delete from public.activity_events where organization_id = any(orgs);
  delete from public.organization_members where organization_id = any(orgs);
  delete from public.organization_subscriptions where organization_id = any(orgs);
  delete from public.organizations where id = any(orgs);

  -- 2) Organizasyonlar (trigger otomatik FREE abonelik açar)
  insert into public.organizations (id, name, created_by) values
    (org_free, 'Nebula Test - Free', owner_id),
    (org_pro,  'Nebula Test - Pro', owner_id),
    (org_biz,  'Nebula Test - Business', owner_id);

  -- 3) Planlar
  update public.organization_subscriptions
    set plan = 'PRO', billing_cycle = 'monthly', status = 'active',
        current_period_end = now() + interval '30 days',
        provider = 'iyzico', provider_ref = 'test_pro_ref',
        last_payment_at = now() - interval '5 days',
        card_brand = 'Visa', card_last4 = '4242',
        billing_name = 'Yakup Delil Akın',
        billing_email = 'yakupdelilakin@gmail.com',
        billing_tax_number = '12345678901',
        billing_address = 'İstanbul, Türkiye',
        updated_at = now()
    where organization_id = org_pro;

  update public.organization_subscriptions
    set plan = 'BUSINESS', billing_cycle = 'yearly', status = 'active',
        current_period_end = now() + interval '365 days',
        provider = 'iyzico', provider_ref = 'test_business_ref',
        last_payment_at = now() - interval '12 days',
        card_brand = 'Mastercard', card_last4 = '5454',
        billing_name = 'Yakup Delil Akın',
        billing_email = 'yakupdelilakin@gmail.com',
        billing_tax_number = '12345678901',
        billing_address = 'İstanbul, Türkiye',
        updated_at = now()
    where organization_id = org_biz;

  -- 4) Üyeler
  -- Free: 3/3 dolu (limit testi), Pro ve Business: 1 üye (yer var)
  insert into public.organization_members (organization_id, user_id, role) values
    (org_free, owner_id, 'owner'),
    (org_free, free_user_1, 'member'),
    (org_free, free_user_2, 'member'),
    (org_pro, owner_id, 'owner'),
    (org_biz, owner_id, 'owner');

  -- 5) Projeler
  -- Free: 2/2 dolu, Pro: 3/10, Business: 4/sınırsız
  insert into public.projects (id, name, organization_id, created_by) values
    (p_free_1, 'Free Test Projesi 1', org_free, owner_id),
    (p_free_2, 'Free Test Projesi 2', org_free, owner_id),
    (p_pro_1, 'Pro Test Projesi 1', org_pro, owner_id),
    (p_pro_2, 'Pro Test Projesi 2', org_pro, owner_id),
    (p_pro_3, 'Pro Test Projesi 3', org_pro, owner_id),
    (p_biz_1, 'Business Test Projesi 1', org_biz, owner_id),
    (p_biz_2, 'Business Test Projesi 2', org_biz, owner_id),
    (p_biz_3, 'Business Test Projesi 3', org_biz, owner_id),
    (p_biz_4, 'Business Test Projesi 4', org_biz, owner_id);

  insert into public.project_members (project_id, user_id) values
    (p_free_1, owner_id), (p_free_2, owner_id),
    (p_pro_1, owner_id), (p_pro_2, owner_id), (p_pro_3, owner_id),
    (p_biz_1, owner_id), (p_biz_2, owner_id), (p_biz_3, owner_id), (p_biz_4, owner_id);

  -- 6) Görevler
  -- Free: 100/100 aktif görev dolu (limit testi), Pro: 20, Business: 30
  insert into public.tasks (title, status, tag, priority, position, project_id)
  select 'Free görev ' || g, 'Yapılacaklar', 'Yazılım', 'Medium', g, p_free_1
  from generate_series(1, 100) as g;

  insert into public.tasks (title, status, tag, priority, position, project_id)
  select 'Pro görev ' || g, 'Yapılacaklar', 'Yazılım', 'Medium', g, p_pro_1
  from generate_series(1, 20) as g;

  insert into public.tasks (title, status, tag, priority, position, project_id)
  select 'Business görev ' || g, 'Yapılacaklar', 'Yazılım', 'Medium', g, p_biz_1
  from generate_series(1, 30) as g;
end $$;

commit;
