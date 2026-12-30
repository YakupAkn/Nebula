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
