# Nebula — Tema, Erişilebilirlik, Hiyerarşi ve Güvenlik Planı

Branch: `feat/theme-a11y-hierarchy`
Kural: Supabase'e **hiçbir yazma** yok. Şema değişiklikleri yalnızca `supabase/migrations/*.sql` dosyası olarak yazılır, uygulanmaz.

## 0. Tespitler (kod incelemesi)

| Konu | Bulgu |
| --- | --- |
| Tema | Yalnızca landing sayfası kendi `localStorage('theme')` değerini yönetiyor; uygulama, giriş, ayarlar, profil hep sabit açık (ve giriş sabit koyu). Tailwind v4'te `dark` variant'ı sınıf tabanlı değil. |
| Erişilebilirlik | Görev kartları `div` + `onClick` (klavye ile açılamıyor), sürükle-bırak yalnızca pointer, modallerde odak tuzağı yok, çoğu form etiketi `htmlFor/id` eşleşmiyor, durum mesajlarında `role="status"/"alert"` yok, `text-slate-400` metinler düşük kontrast, "atla" (skip) bağlantısı yok. |
| Hiyerarşi | Sadece organizasyon → proje var. Alt birim (bölüm) kavramı yok; kullanıcı birden fazla organizasyondaysa yalnızca ilk üyelik seçiliyor (`limit(1)`), organizasyon değiştirme yolu yok. |
| Kullanıcı silme | `remove_org_member` RPC'si var (SECURITY DEFINER, owner kontrolü) ama onay `window.confirm`; "son sahip" koruması yok. İstemcide `service_role` yok (doğru). |
| Güvenlik | `npm audit`: 2 critical, 8 high (Next 16.2.10 kritik advisory'ler, cross-spawn, sharp, postcss…). `StarBackground` üçüncü taraf CDN'den `three.js` yüklüyor (tedarik zinciri riski). Güvenlik başlıkları eksik. Depoda sızmış anahtar **yok** (`.env.local` takip edilmiyor). |
| Landing | Mobilde `select-none` tüm sayfada metin seçimini engelliyor, tek CTA yerine iki eşdeğer buton, "canlı önizleme" iddiası yanlış (statik mockup), başlık hiyerarşisi ve odak yönetimi zayıf. |
| Build | Proje yolu `Şablonlar` (non-ASCII) olduğundan Turbopack panikliyor → doğrulama `npx next build --webpack` ile yapılır. |

## 1. Tema (küçük SVG ikon, tercih hatırlanır)

- `next-themes` (kurulu) ile `ThemeProvider`: `attribute="class"`, `storageKey="nebula-theme"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`.
- `app/globals.css`: `@custom-variant dark (&:where(.dark, .dark *));` + `.dark` için skeleton renkleri, `color-scheme`, `prefers-reduced-motion` genel kuralı.
- `components/ThemeToggle.tsx`: güneş/ay SVG, `aria-label`, `aria-pressed`, 44px dokunma hedefi.
- Toggle yerleşimi: `AppHeader`, dashboard başlığı, `LandingPage`, `SetupTopBar`.
- Koyu tema kapsamı: dashboard, header, kanban kolon/kart, modallar, kurulum ekranları, ayarlar/profil/üyeler, landing. Login zaten koyu tasarımlı.
- Tercih: kullanıcı seçimi `localStorage`'ta; sistem tercihi yoksa `system` izlenir. FOUC'u `next-themes` script'i engeller.

## 2. Erişilebilirlik

- `components/ui/Modal.tsx`: `role="dialog"`, `aria-modal`, başlık bağı, ilk odak, Tab döngüsü, Esc, kapanışta odağı geri verme, gövde kaydırma kilidi. `NewTaskModal`, `TaskModal`, `OrgMembers`, `ConfirmDialog` buna taşınır.
- `components/ui/ConfirmDialog.tsx`: `window.confirm` yerine erişilebilir onay penceresi (silme işlemleri).
- `TaskCard`: kart `role="button"` + `tabIndex=0`, Enter/Space ile açma; ayrıca dnd-kit `KeyboardSensor` + `sortableKeyboardCoordinates`, Türkçe ekran okuyucu duyuruları.
- `Column`: başlık `id`, bölge `aria-labelledby`, görev sayısı metni.
- Formlar: her etiket `htmlFor` + input `id`, `aria-invalid`/`aria-describedby` ile hata bağı; `required` alanlarda görsel ipucu.
- Durum/yükleniyor: `role="status"` + `aria-live="polite"`, hatalarda `role="alert"`.
- Skip link (`#icerik`) + `<main id="icerik">`; görünür odak halkası korunur ve koyu temada da kontrastlı.
- Kontrast: gövde metinleri `slate-400 → slate-600` (koyu temada `slate-300/400`), ikon-only butonlara `aria-label`.

## 3. Organizasyon → Alt birim → Proje

- Migration `supabase/migrations/20261212090000_divisions_hierarchy.sql`:
  - `public.divisions (id, organization_id, name, created_by, created_at)`, isim 1–100 karakter.
  - `public.projects.division_id uuid references divisions(id) on delete set null` (+ index).
  - RLS: bölüm `select/insert/update/delete` yalnızca aynı organizasyon üyeleri; `create_division` yerine doğrudan insert (politika ile).
  - `projects` insert politikası organizasyon üyeliği ile sınırlandırılır (yoksa eklenir).
  - `remove_org_member` güncellenir: son sahip çıkarılamaz, kendi kendini çıkarma reddedilir.
- Uygulama tarafı (şema henüz uygulanmamış olsa da çalışır):
  - `ProjectSetup` yeniden yazılır: organizasyon seçici (çoklu üyelik), bölüm bölüm proje listesi, satır içi "Yeni bölüm" ve "Yeni proje" formları, projeye geçiş.
  - `divisions` tablosu/`division_id` kolonu yoksa (Postgres `42P01`/`42703`) düz proje listesine düşer ve kullanıcıya bilgi verir.
  - Seçilen organizasyon `nebula:last-org` olarak saklanır; `app/page.tsx` önce onu dener, yoksa ilk üyeliğe döner.
  - Hash rotası `#projeler/<orgId>` destekler (geri/ileri tuşu ve paylaşılabilir bağlantı).

## 4. Kullanıcı silme (sunucu tarafı)

- `app/api/org/members/route.ts` → `DELETE /api/org/members?org=<uuid>&member=<uuid>`:
  - `Authorization: Bearer <access_token>` zorunlu; jeton `service_role` istemcisiyle doğrulanır.
  - Çağıran, organizasyonun `owner` üyesi olmalı; hedef aynı organizasyonda olmalı; kendini çıkaramaz; son owner çıkarılamaz.
  - `project_members` + `organization_members` silinir. Servis anahtarı yalnızca sunucuda (`lib/server/supabase-admin.ts`).
- İstemci: `OrgMembers` ve `/members` sayfası bu rotayı kullanır, `ConfirmDialog` ile onay alır, hataları erişilebilir şekilde gösterir.

## 5. Güvenlik

- `next` 16.5.1'e yükseltilir; `npm audit fix` ile critical/high kapatılır. Kalanlar raporlanır.
- `StarBackground`: CDN yerine yerel `three` paketi (dinamik import) → tedarik zinciri riski kalkar.
- `next.config.ts`: `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`, `Cross-Origin-Opener-Policy`.
- RLS taraması: `divisions`, `projects`, `project_members`, `tasks`, `activity_events`, `profiles` politikaları gözden geçirilir, eksikler migration olarak yazılır (uygulanmaz).
- Rapor: `SECURITY.md` (bulgular, etki, çözüm, uygulanması gereken SQL).

## 6. Landing

- Net tek cümlelik başlık + tek ana CTA (`Ücretsiz başla`), ikincil "Giriş yap" bağlantısı.
- Mobil: menü sadeleşir, hero tipografisi küçülür, dokunma hedefleri ≥44px, `select-none` kaldırılır.
- Tema toggle (SVG) + `prefers-reduced-motion` desteği; statik mockup "örnek görünüm" olarak etiketlenir.
- Alt bilgi: KVKK, Kullanım Şartları, Abonelik İptal bağlantıları; `h1` tek, başlık sırası doğru.

## 7. Doğrulama ve commit akışı

Her adım: `npx tsc --noEmit` + `npx next build --webpack` (+ mümkünse `npx eslint .`) → geçince commit.

1. `chore: plan ve notlar`
2. `feat(theme): karanlık/aydınlık tema ve tercih hatırlama`
3. `a11y: odak, etiket, modal ve klavye desteği`
4. `feat(hierarchy): organizasyon → bölüm → proje yönetimi + RLS migration`
5. `feat(members): sunucu taraflı üye çıkarma ve onay penceresi`
6. `fix(security): bağımlılık ve başlık sıkılaştırmaları`
7. `feat(landing): mobil uyumlu, tek CTA'lı açılış sayfası`
8. `docs: güvenlik raporu ve notlar`
