-- Organizasyon → Alt birim (bölüm) → Proje hiyerarşisi
-- UYGULANMADI: Bu dosya yalnızca sürüm kontrolü içindir. Supabase SQL Editor'de
-- veya `supabase db push` ile uygulanmalıdır.
--
-- Kapsam:
--   1) public.divisions tablosu + RLS
--   2) public.projects.division_id kolonu + aynı organizasyon kısıtı
--   3) projects INSERT politikası (organizasyon üyeliği şartı)
--   4) remove_org_member: son sahip koruması
--
-- Not: public.is_org_member / is_org_owner fonksiyonları bu dosyada tanımlanır.
-- Mevcut politikalarda kullanılan public.get_my_organization_ids() dokunulmadan bırakılır.

begin;

-- ---------------------------------------------------------------------------
-- 1) Yardımcı fonksiyonlar (SECURITY DEFINER; RLS özyinelemesini önler)
-- ---------------------------------------------------------------------------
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

create or replace function public.is_org_owner(org_id uuid)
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
      and m.role = 'owner'
  );
$$;

revoke all on function public.is_org_member(uuid) from public, anon;
revoke all on function public.is_org_owner(uuid) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Alt birimler
-- ---------------------------------------------------------------------------
create table if not exists public.divisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint divisions_name_length check (char_length(btrim(name)) between 1 and 100)
);

create unique index if not exists divisions_org_name_key
  on public.divisions (organization_id, lower(btrim(name)));

create index if not exists divisions_org_idx on public.divisions (organization_id);

alter table public.divisions enable row level security;

drop policy if exists "divisions_select_members" on public.divisions;
create policy "divisions_select_members"
  on public.divisions for select to authenticated
  using (public.is_org_member(organization_id));

drop policy if exists "divisions_insert_members" on public.divisions;
create policy "divisions_insert_members"
  on public.divisions for insert to authenticated
  with check (
    public.is_org_member(organization_id)
    and created_by = auth.uid()
  );

drop policy if exists "divisions_update_owners" on public.divisions;
create policy "divisions_update_owners"
  on public.divisions for update to authenticated
  using (public.is_org_owner(organization_id))
  with check (public.is_org_owner(organization_id));

drop policy if exists "divisions_delete_owners" on public.divisions;
create policy "divisions_delete_owners"
  on public.divisions for delete to authenticated
  using (public.is_org_owner(organization_id));

-- ---------------------------------------------------------------------------
-- 3) Proje → alt birim bağı
-- ---------------------------------------------------------------------------
alter table public.projects
  add column if not exists division_id uuid references public.divisions(id) on delete set null;

create index if not exists projects_division_idx on public.projects (division_id);

-- Alt birim, projenin organizasyonuna ait olmalı
create or replace function public.projects_division_same_org()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.division_id is not null then
    if not exists (
      select 1 from public.divisions d
      where d.id = new.division_id
        and d.organization_id = new.organization_id
    ) then
      raise exception 'division_org_mismatch' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists projects_division_same_org_trg on public.projects;
create trigger projects_division_same_org_trg
  before insert or update of division_id, organization_id on public.projects
  for each row execute function public.projects_division_same_org();

-- Proje oluşturma: yalnızca organizasyon üyeleri.
-- Eski (koşulsuz) INSERT politikaları varsa kaldırılmalı. Kontrol:
--   select policyname, cmd, qual, with_check from pg_policies
--   where schemaname = 'public' and tablename = 'projects';
drop policy if exists "projects_insert_own_orgs" on public.projects;
create policy "projects_insert_own_orgs"
  on public.projects for insert to authenticated
  with check (
    public.is_org_member(organization_id)
    and created_by = auth.uid()
  );

drop policy if exists "projects_update_own_orgs" on public.projects;
create policy "projects_update_own_orgs"
  on public.projects for update to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- ---------------------------------------------------------------------------
-- 4) Üye çıkarma: son sahip koruması
-- ---------------------------------------------------------------------------
create or replace function public.remove_org_member(member_row_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  target public.organization_members;
  owner_count int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into target from public.organization_members where id = member_row_id;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if not exists (
    select 1 from public.organization_members m
    where m.organization_id = target.organization_id
      and m.user_id = uid
      and m.role = 'owner'
  ) then
    return jsonb_build_object('status', 'forbidden');
  end if;

  if target.user_id = uid then
    return jsonb_build_object('status', 'cannot_remove_self');
  end if;

  if target.role = 'owner' then
    select count(*) into owner_count
    from public.organization_members m
    where m.organization_id = target.organization_id and m.role = 'owner';

    if owner_count <= 1 then
      return jsonb_build_object('status', 'last_owner');
    end if;
  end if;

  delete from public.project_members pm
  where pm.user_id = target.user_id
    and pm.project_id in (
      select p.id from public.projects p where p.organization_id = target.organization_id
    );

  delete from public.organization_members where id = member_row_id;

  return jsonb_build_object('status', 'removed');
end;
$$;

revoke all on function public.remove_org_member(uuid) from public, anon;
grant execute on function public.remove_org_member(uuid) to authenticated;

commit;
