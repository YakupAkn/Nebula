import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { ThemeToggle } from './ThemeToggle';

interface LandingPageProps {
  onStart: () => void;
}

const NAV_LINKS = [
  { href: '#ozellikler', label: 'Özellikler' },
  { href: '#nasil', label: 'Nasıl Çalışır?' },
  { href: '#neden', label: 'Neden Nebula?' },
  { href: '/pricing', label: 'Fiyatlandırma' },
];

export default function LandingPage({ onStart }: LandingPageProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const isDark = !mounted || resolvedTheme !== 'light';

  return (
    <div
      className={`min-h-screen font-sans transition-colors duration-300 ${
        isDark ? 'bg-black text-white' : 'bg-zinc-50 text-zinc-900'
      }`}
    >
      <a
        href="#ana-icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-black"
      >
        İçeriğe geç
      </a>

      {/* Navbar */}
      <nav
        aria-label="Ana menü"
        className={`sticky top-0 z-50 border-b backdrop-blur-md transition-colors ${
          isDark ? 'border-[#222] bg-black/80' : 'border-zinc-200 bg-white/80'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg" aria-label="Nebula ana sayfa">
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 items-center justify-center rounded-2xl text-lg font-black transition-colors ${
                isDark ? 'bg-white text-black' : 'bg-zinc-900 text-white'
              }`}
            >
              N
            </span>
            <span className="text-xl font-bold tracking-tighter sm:text-2xl">Nebula</span>
          </Link>

          {/* Masaüstü menü */}
          <div className="hidden items-center gap-6 md:flex">
            {NAV_LINKS.map((link) =>
              link.href.startsWith('#') ? (
                <a
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-zinc-400 hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-zinc-400 hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {link.label}
                </Link>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle tone={isDark ? 'onDark' : 'surface'} />

            {/* Mobil menü düğmesi */}
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="landing-mobile-menu"
              aria-label={menuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors md:hidden ${
                isDark
                  ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800/70'
                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {menuOpen ? (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobil menü paneli */}
        {menuOpen && (
          <div
            id="landing-mobile-menu"
            className={`border-t md:hidden ${isDark ? 'border-[#222] bg-black' : 'border-zinc-200 bg-white'}`}
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
              {NAV_LINKS.map((link) =>
                link.href.startsWith('#') ? (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isDark ? 'text-zinc-300 hover:bg-zinc-900' : 'text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isDark ? 'text-zinc-300 hover:bg-zinc-900' : 'text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {link.label}
                  </Link>
                )
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Hero */}
      <main id="ana-icerik" className="mx-auto max-w-5xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20">
        <section className="mb-20 text-center sm:mb-24">
          <span
            className={`mb-6 inline-block rounded-full border px-4 py-1.5 text-[11px] font-medium uppercase tracking-widest sm:mb-8 ${
              isDark ? 'border-[#222] text-[#888]' : 'border-zinc-200 text-zinc-500'
            }`}
          >
            Yazılım ve donanım ekipleri için
          </span>

          <h1 className="mx-auto mb-5 max-w-4xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            Projelerinizi ve ekibinizi{' '}
            <span className="text-[#0070f3]">tek panoda</span> yönetin
          </h1>

          <p
            className={`mx-auto max-w-xl text-base leading-relaxed sm:text-lg ${
              isDark ? 'text-[#aaa]' : 'text-zinc-600'
            }`}
          >
            Dağınık tabloları ve uzun toplantıları bırakın. Görevleri sürükleyin, ekibi aynı sayfada
            tutun, ilerlemeyi anında görün.
          </p>

          <div className="mt-9 flex flex-col items-center gap-3 sm:mt-12">
            <button
              type="button"
              onClick={onStart}
              className={`w-full max-w-xs rounded-2xl px-8 py-4 text-base font-semibold transition-all active:scale-[0.98] sm:w-auto sm:text-lg ${
                isDark
                  ? 'bg-white text-black hover:bg-zinc-100'
                  : 'bg-zinc-900 text-white hover:bg-black'
              }`}
            >
              Ücretsiz Başla
            </button>
            <a
              href="#nasil"
              className={`text-sm font-medium underline-offset-4 transition-colors hover:underline ${
                isDark ? 'text-zinc-400 hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Önce nasıl göründüğüne bakın
            </a>
          </div>

          <p className={`mt-4 text-xs ${isDark ? 'text-zinc-500' : 'text-zinc-500'}`}>
            Kredi kartı gerekmez · Dakikalar içinde kurulum
          </p>
        </section>

        {/* Demo / Önizleme */}
        <section id="nasil" className="mb-20 scroll-mt-24 sm:mb-28">
          <div className="mb-8 text-center sm:mb-10">
            <h2 className="text-2xl font-bold sm:text-4xl">Nasıl görünüyor?</h2>
            <p className={`mt-2 text-base sm:text-lg ${isDark ? 'text-[#888]' : 'text-zinc-600'}`}>
              Gerçek uygulamadan alınmış canlı önizleme
            </p>
          </div>

          <div
            className={`overflow-hidden rounded-2xl border p-4 sm:rounded-3xl sm:p-8 ${
              isDark ? 'border-zinc-800 bg-zinc-950' : 'border-zinc-200 bg-white shadow-xl'
            }`}
          >
            <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
              {[
                {
                  dot: 'bg-indigo-500',
                  title: 'Yapılacaklar',
                  count: 4,
                  cards: ["API endpoint'leri oluştur", 'Login sayfası tasarımı', 'Veritabanı şeması'],
                  extra: '',
                },
                {
                  dot: 'bg-amber-500',
                  title: 'Devam Edenler',
                  count: 3,
                  cards: ['Authentication sistemi', 'Sürükle-bırak optimizasyonu'],
                  extra: 'border border-amber-500/30',
                },
                {
                  dot: 'bg-emerald-500',
                  title: 'Tamamlananlar',
                  count: 7,
                  cards: ['Landing page tasarımı', 'Supabase entegrasyonu'],
                  extra: 'line-through',
                },
              ].map((column) => (
                <div
                  key={column.title}
                  className={`rounded-2xl p-4 sm:p-5 ${isDark ? 'bg-zinc-900' : 'bg-zinc-100'}`}
                >
                  <div className="mb-4 flex items-center justify-between sm:mb-6">
                    <div className="flex items-center gap-2">
                      <span aria-hidden="true" className={`h-3 w-3 rounded-full ${column.dot}`} />
                      <span className="text-sm font-semibold">{column.title}</span>
                    </div>
                    <span
                      className={`rounded-md px-2 py-1 text-xs ${
                        isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-white text-zinc-500'
                      }`}
                    >
                      {column.count}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {column.cards.map((title) => (
                      <div
                        key={title}
                        className={`rounded-xl p-3.5 text-sm sm:p-4 ${column.extra} ${
                          isDark ? 'bg-zinc-800' : 'bg-white shadow-sm'
                        } ${column.title === 'Tamamlananlar' ? 'opacity-75' : ''}`}
                      >
                        {title}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <p className={`mt-6 text-center text-xs ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Bu sadece bir önizleme · Gerçek uygulamada sürükle-bırak, gerçek zamanlı güncelleme ve daha fazlası var
            </p>
          </div>
        </section>

        {/* Özellikler */}
        <section id="ozellikler" className="mb-20 scroll-mt-24 sm:mb-28">
          <div className="mb-8 text-center sm:mb-10">
            <h2 className="text-2xl font-bold sm:text-4xl">İhtiyacınız olan her şey</h2>
            <p className={`mt-2 text-base ${isDark ? 'text-[#888]' : 'text-zinc-600'}`}>
              Fazlası değil, tam olarak yeterli.
            </p>
          </div>

          <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
            {[
              { title: 'Kanban panosu', desc: 'Görevleri sürükle-bırak ile taşıyın; durum değişikliklerini anında görün.' },
              { title: 'Ekip senkronizasyonu', desc: 'Tüm ekip aynı veriyi görür; kim ne üzerinde çalışıyor, karışmaz.' },
              { title: 'Net ilerleme', desc: 'Öncelik, son tarih ve atanan kişi tek bakışta görünür.' },
              { title: 'Güvenli yapı', desc: 'Organizasyon bazlı erişim ve rol tabanlı yetkilendirme.' },
            ].map((feature) => (
              <div
                key={feature.title}
                className={`rounded-2xl border p-6 transition-all hover:-translate-y-0.5 sm:rounded-3xl sm:p-8 ${
                  isDark
                    ? 'border-[#222] bg-[#111] hover:border-[#0070f3]/40'
                    : 'border-zinc-200 bg-white shadow-sm hover:border-zinc-300'
                }`}
              >
                <h3 className="mb-2 text-lg font-semibold sm:text-xl">{feature.title}</h3>
                <p className={`text-sm leading-relaxed sm:text-base ${isDark ? 'text-[#aaa]' : 'text-zinc-600'}`}>
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Neden Nebula */}
        <section
          id="neden"
          className={`scroll-mt-24 rounded-2xl border p-6 sm:rounded-3xl sm:p-12 md:p-16 ${
            isDark ? 'border-[#222] bg-[#111]' : 'border-zinc-200 bg-white shadow'
          }`}
        >
          <h2 className="mb-6 text-2xl font-bold sm:mb-8 sm:text-4xl">Neden Nebula?</h2>
          <ul className="max-w-2xl space-y-4 sm:space-y-5">
            {[
              'Geliştirici deneyimi ön planda; sade ve hızlı arayüz',
              'Gerçek zamanlı işbirliği ile toplantıları azaltır',
              'Yazılım ve donanım ekiplerine uygun ortak dil',
              'Kurulum dakikalar sürer, eğitim gerektirmez',
            ].map((text) => (
              <li key={text} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    isDark ? 'border-[#0070f3]' : 'border-zinc-400'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${isDark ? 'bg-[#0070f3]' : 'bg-zinc-700'}`} />
                </span>
                <p className={`text-base sm:text-lg ${isDark ? 'text-[#ccc]' : 'text-zinc-700'}`}>{text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className={`border-t py-10 ${isDark ? 'border-[#222] text-[#888]' : 'border-zinc-200 text-zinc-500'}`}>
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 sm:px-6">
          <nav aria-label="Alt bilgi" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
            <Link href="/nebula" className="transition-colors hover:text-indigo-400">Hakkımızda</Link>
            <Link href="/pricing" className="transition-colors hover:text-indigo-400">Fiyatlandırma</Link>
            <Link href="/kullanim-sartlari" className="transition-colors hover:text-indigo-400">Kullanım Şartları</Link>
            <Link href="/kvkk" className="transition-colors hover:text-indigo-400">KVKK</Link>
          </nav>
          <p className="text-xs">© 2026 Nebula. Tüm hakları saklıdır.</p>
        </div>
      </footer>
    </div>
  );
}
