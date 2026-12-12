# Nebula Güvenlik Raporu

Son güncelleme: 13 Aralık 2026

Bu rapor, bağımlılık güvenliği, RLS (satır düzeyi güvenlik), anahtar sızıntısı ve
HTTP güvenlik başlıkları başlıklarını kapsar.

---

## 1. Bağımlılıklar (`npm audit`)

### Önce

| Önem | Adet |
| --- | --- |
| Kritik | 2 |
| Yüksek | 8 |
| Orta | 9 |
| Toplam | 19 |

Başlıca bulgular: `next` (16.2.10), `cross-spawn`, `sharp`, `postcss`, `nanoid`,
`brace-expansion`, `js-yaml`, `source-map-js`, `zod`.

### Yapılanlar

- `next` **16.2.10 → 16.5.1** (semver-major değil) ve `eslint-config-next` aynı sürüme çekildi.
- `npm audit fix` ile majorsüz düzeltmeler uygulandı.

### Sonra

| Önem | Adet |
| --- | --- |
| Kritik | 0 |
| Yüksek | 0 |
| Orta | 2 (yalnızca `nodemon` → `minimatch`) |
| Toplam | 2 |

Kalan iki orta bulgu **geliştirme bağımlılığıdır** (`nodemon`, üretim paketine girmez).
`npm audit fix --force` bunları `nodemon@3.1.11`'e düşürerek çözer; ancak bu geriye
dönük bir sürüm indirmesi olduğu için otomatik uygulanmadı. Öneri: `nodemon`
kullanılmıyorsa `devDependencies`'ten kaldırın; kullanılıyorsa `nodemon@3.1.11`'e
sabitleyin ya da bir sonraki sürümü bekleyin.

---

## 2. Açığa çıkmış anahtarlar

- Depoda izlenen dosyalarda gizli anahtar / özel anahtar **bulunmadı**.
- `.env.local` git tarafından izlenmiyor (`.gitignore` kapsamında).
- `SUPABASE_SERVICE_ROLE_KEY` yalnızca `lib/server/supabase-admin.ts` içinde, sunucu
  tarafında okunuyor. Hiçbir istemci bileşeni bu modülü import etmiyor ve
  `NEXT_PUBLIC_` önekli service_role değişkeni yok.
- Yeni `DELETE /api/org/members` uç noktası da service_role istemcisini yalnızca
  sunucuda kullanıyor; jetonu `Authorization: Bearer` ile doğruluyor.

**Yapılması gereken:** Service role anahtarı bir noktada paylaşıldıysa/commit
geçmişine girdiyse Supabase panelinden **döndürün (rotate)**. Git geçmişi taraması
için `gitleaks` veya `trufflehog` çalıştırın.

---

## 3. RLS ve yetkilendirme

Mevcut durum:

- `20261111095550_lockdown_tenancy_rls.sql` ile `organizations`, `organization_members`,
  `projects`, `project_members` için `get_my_organization_ids()` tabanlı seçim
  politikaları var.
- `projects` üzerinde **koşulsuz INSERT** politikası riski: yeni migration
  (`20261213090000_divisions_hierarchy.sql`) bunu `is_org_member(organization_id)` ve
  `created_by = auth.uid()` ile sıkılaştırıyor.
- `remove_org_member` RPC'si owner kontrolü yapıyordu; **son sahip** ve **kendini
  çıkarma** koruması yoktu. Yeni migration bunları ekliyor.
- Yeni `public.divisions` tablosu RLS etkin: seçim/ekleme üyeler, güncelleme/silme
  yalnızca sahipler.
- `project_invites` politikaları organizasyon üyeliğine bağlı (mevcut).

### Uygulanması gereken SQL

Bu depo Supabase'e **yazmadı**. Aşağıdaki dosyalar sırayla uygulanmalıdır:

1. `supabase/migrations/20261213090000_divisions_hierarchy.sql`

Uygulandıktan sonra doğrulama:

```sql
-- RLS herkese açık tablolarda açık mı?
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

-- projects üzerinde beklenmedik INSERT politikası var mı?
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'projects';

-- Fonksiyon yetkileri
select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name in ('is_org_member', 'is_org_owner', 'remove_org_member');
```

Ek öneri: `organization_members` üzerinde doğrudan DELETE politikası varsa,
`remove_org_member` RPC'si tek yol olacak şekilde kaldırılmalı ki son-sahip koruması
atlanamasın.

---

## 4. HTTP güvenlik başlıkları (`next.config.ts`)

Eklenenler:

- `Strict-Transport-Security` (2 yıl, alt alan adları, preload)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` (kamera/mikrofon/konum/ödeme kapalı)
- `X-DNS-Prefetch-Control: on`
- `poweredByHeader: false` (sürüm parmak izi kaldırıldı)

### Bilinen eksik: CSP

Next.js inline stil/script kullandığından katı bir Content-Security-Policy nonce
gerektirir. Nonce altyapısı kurulmadan eklenen CSP uygulamayı bozar. Öneri:

1. `next.config.ts` içinde `headers()` ile `Content-Security-Policy-Report-Only`
   başlığı ekleyip ihlalleri izleyin.
2. `middleware.ts` ile istek başına nonce üretip `script-src 'nonce-...'` tanımlayın.
3. `report-only` temizlendikten sonra zorunlu (`enforce`) moda geçin.

CDN bağımlılığı kaldırıldı: `components/StarBackground.tsx` artık three.js'i
`cdnjs.cloudflare.com` yerine yerel `three` paketinden dinamik olarak yüklüyor. Bu,
tedarik zinciri riskini ve gelecekteki CSP `script-src` kısıtlarını kolaylaştırır.

---

## 5. Uygulama düzeyi notlar

- Üye silme yalnızca sunucu API'si üzerinden; istemci tarafında `window.confirm`
  yerine erişilebilir `ConfirmDialog` kullanılıyor.
- API, çağıranın owner olduğunu, hedefin aynı organizasyonda olduğunu, kendini
  çıkarmadığını ve son sahip olmadığını doğruluyor.
- Form hataları `role="alert"`, yükleniyor durumları `role="status"` ile bildiriliyor.
- Kalan geliştirme bağımlılığı dışında bilinen kritik/yüksek açık yok.
