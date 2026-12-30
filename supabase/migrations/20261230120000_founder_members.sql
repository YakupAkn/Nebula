-- Kurucu üye kampanyası: ilk 50 kayıtlı kullanıcı
-- UYGULANMADI: Supabase SQL Editor'de veya `supabase db push` ile uygulanmalıdır.
--
-- Ön koşul: 20261215120000_organization_subscriptions.sql ve
-- 20261215130000_subscription_billing_details.sql uygulanmış olmalıdır.
--
-- Kapsam:
--   1) profiles: founder_number (1-50), founder_since, founder_welcome_seen
--   2) Mevcut kayıtlı kullanıcıların kayıt sırasına göre #1'den numaralandırılması
--   3) Yeni profillere otomatik kurucu numarası atanması (50 kişi sınırı)
--   4) Kurucunun sahibi olduğu organizasyonlara 1 yıllık ücretsiz Pro
--   5) Herkese açık kurucu kontenjanı sayacı (founder_quota + Realtime)
--   6) get_founder_quota() RPC'si

begin;

-- ---------------------------------------------------------------------------
-- 1) Abonelik tablosuna kurucu hediyesi alanları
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

alter table public.organization_subscriptions
  add column if not exists founder_grant boolean not null default false,
  add column if not exists founder_grant_ends_at timestamptz;

-- Kurucu hediyesinin süresi dolunca etkin plan otomatik Free'ye döner.
create or replace function public.effective_org_plan(org_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select case
        when s.status not in ('active', 'trialing') then 'FREE'
        when s.founder_grant
          and s.founder_grant_ends_at is not null
          and s.founder_grant_ends_at <= now() then 'FREE'
        else s.plan
      end
      from public.organization_subscriptions s
      where s.organization_id = org_id
    ),
    'FREE'
  );
$$;

revoke all on function public.effective_org_plan(uuid) from public, anon;

-- ---------------------------------------------------------------------------
-- 2) Profil alanları
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists founder_number integer,
  add column if not exists founder_since timestamptz,
  add column if not exists founder_welcome_seen boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_founder_number_range'
  ) then
    alter table public.profiles
      add constraint profiles_founder_number_range
      check (founder_number is null or (founder_number between 1 and 50));
  end if;
end;
$$;

create unique index if not exists profiles_founder_number_key
  on public.profiles (founder_number)
  where founder_number is not null;

-- Kullanıcılar kurucu alanlarını istemciden değiştiremez.
revoke update (founder_number, founder_since, founder_welcome_seen)
  on public.profiles from anon, authenticated;
grant update (founder_welcome_seen) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Kontenjan tablosu (anon/auth yalnızca okur, Realtime ile dinler)
-- ---------------------------------------------------------------------------
create table if not exists public.founder_quota (
  id smallint primary key default 1 check (id = 1),
  total_slots integer not null default 50 check (total_slots > 0),
  claimed_count integer not null default 0 check (claimed_count >= 0)
);

insert into public.founder_quota (id, total_slots, claimed_count)
values (1, 50, 0)
on conflict (id) do nothing;

alter table public.founder_quota enable row level security;
alter table public.founder_quota replica identity full;

drop policy if exists "founder_quota_select_all" on public.founder_quota;
create policy "founder_quota_select_all"
  on public.founder_quota for select to anon, authenticated
  using (true);

revoke all on table public.founder_quota from anon, authenticated;
grant select on table public.founder_quota to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'founder_quota'
     ) then
    alter publication supabase_realtime add table public.founder_quota;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Eksik profilleri tamamla ve mevcut kullanıcıları sırayla numaralandır
-- ---------------------------------------------------------------------------
insert into public.profiles (id, full_name)
select
  u.id,
  coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), '')
  )
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

lock table public.profiles in share row exclusive mode;

with existing as (
  select coalesce(max(founder_number), 0) as max_no
  from public.profiles
),
ranked as (
  select
    p.id,
    e.max_no,
    row_number() over (
      order by u.created_at asc nulls last, p.created_at asc nulls last, p.id
    ) as rn
  from public.profiles p
  join auth.users u on u.id = p.id
  cross join existing e
  where p.founder_number is null
)
update public.profiles p
set
  founder_number = (r.max_no + r.rn)::integer,
  founder_since = now()
from ranked r
where p.id = r.id
  and (r.max_no + r.rn) <= 50;

update public.founder_quota
set claimed_count = (
  select count(*) from public.profiles where founder_number is not null
)
where id = 1;

-- ---------------------------------------------------------------------------
-- 5) Yeni profillere atomik kurucu numarası ata
-- ---------------------------------------------------------------------------
create or replace function public.assign_founder_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  next_no integer;
begin
  if new.founder_number is not null then
    if new.founder_number < 1 or new.founder_number > 50 then
      new.founder_number := null;
    else
      if new.founder_since is null then
        new.founder_since := now();
      end if;
      return new;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('nebula_founder_slots'));

  select coalesce(max(founder_number), 0) + 1
  into next_no
  from public.profiles
  where founder_number is not null;

  if next_no <= 50 then
    new.founder_number := next_no;
    new.founder_since := now();
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_assign_founder_number_trg on public.profiles;
create trigger profiles_assign_founder_number_trg
  before insert on public.profiles
  for each row execute function public.assign_founder_number();

create or replace function public.sync_founder_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.founder_quota
  set claimed_count = (
    select count(*) from public.profiles where founder_number is not null
  )
  where id = 1;
  return null;
end;
$$;

drop trigger if exists profiles_sync_founder_quota_trg on public.profiles;
create trigger profiles_sync_founder_quota_trg
  after insert or update of founder_number or delete on public.profiles
  for each row execute function public.sync_founder_quota();

-- ---------------------------------------------------------------------------
-- 6) Kurucunun sahibi olduğu organizasyonlara 1 yıllık ücretsiz Pro
-- ---------------------------------------------------------------------------
create or replace function public.grant_founder_pro_for_user(target_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  since timestamptz;
  ends_at timestamptz;
begin
  select p.founder_since
  into since
  from public.profiles p
  where p.id = target_user
    and p.founder_number is not null;

  if since is null then
    return;
  end if;

  ends_at := since + interval '1 year';
  if ends_at <= now() then
    return;
  end if;

  insert into public.organization_subscriptions (
    organization_id,
    plan,
    billing_cycle,
    status,
    current_period_end,
    founder_grant,
    founder_grant_ends_at,
    updated_at
  )
  select
    o.id,
    'PRO',
    null,
    'active',
    ends_at,
    true,
    ends_at,
    now()
  from public.organizations o
  join public.organization_members om
    on om.organization_id = o.id
   and om.user_id = target_user
   and om.role = 'owner'
  on conflict (organization_id) do update
  set
    plan = 'PRO',
    billing_cycle = null,
    status = 'active',
    current_period_end = excluded.current_period_end,
    founder_grant = true,
    founder_grant_ends_at = excluded.founder_grant_ends_at,
    updated_at = now()
  where public.organization_subscriptions.plan = 'FREE'
     or public.organization_subscriptions.founder_grant = true;
end;
$$;

revoke all on function public.grant_founder_pro_for_user(uuid) from public, anon, authenticated;

create or replace function public.on_founder_assigned()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.founder_number is not null then
    perform public.grant_founder_pro_for_user(new.id);
  end if;
  return null;
end;
$$;

drop trigger if exists profiles_founder_grant_trg on public.profiles;
create trigger profiles_founder_grant_trg
  after insert or update of founder_number on public.profiles
  for each row execute function public.on_founder_assigned();

create or replace function public.on_org_owner_founder_grant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'owner' then
    perform public.grant_founder_pro_for_user(new.user_id);
  end if;
  return new;
end;
$$;

drop trigger if exists organization_members_founder_grant_trg on public.organization_members;
create trigger organization_members_founder_grant_trg
  after insert or update of role, user_id on public.organization_members
  for each row execute function public.on_org_owner_founder_grant();

-- Mevcut kurucuların organizasyonlarına hediyeyi uygula
select public.grant_founder_pro_for_user(p.id)
from public.profiles p
where p.founder_number is not null;

-- ---------------------------------------------------------------------------
-- 7) Herkese açık kontenjan RPC'si (yalnızca toplu sayıları döner)
-- ---------------------------------------------------------------------------
create or replace function public.get_founder_quota()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total', q.total_slots,
    'claimed', q.claimed_count,
    'remaining', greatest(0, q.total_slots - q.claimed_count),
    'full', q.claimed_count >= q.total_slots
  )
  from public.founder_quota q
  where q.id = 1;
$$;

revoke all on function public.get_founder_quota() from public;
grant execute on function public.get_founder_quota() to anon, authenticated;

commit;
