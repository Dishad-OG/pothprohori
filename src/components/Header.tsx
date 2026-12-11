'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { LogoIcon } from './Logo';

export function Header() {
  const { t, lang, setLang } = useI18n();
  const { data: session, status } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const dark = mounted && resolvedTheme === 'dark';
  const isAdmin = session?.user?.role === 'ADMIN';

  const links: { href: string; label: string }[] = [
    { href: '/', label: t('nav.home') },
    { href: '/map', label: t('nav.map') },
    { href: '/report', label: t('nav.report') },
    ...(session ? [{ href: '/profile', label: t('nav.contacts') }] : []),
    ...(isAdmin ? [{ href: '/admin', label: t('nav.admin') }] : []),
  ];
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const linkClass = (href: string) =>
    `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
      isActive(href)
        ? 'bg-brand-100 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200'
        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-ink-700'
    }`;

  return (
    <>
      <header className="z-30 flex h-16 shrink-0 items-center gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur dark:border-ink-600 dark:bg-ink-800/90 sm:px-5">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg py-2" aria-label={`${t('app.name')} – ${t('app.tagline')}`}>
          <LogoIcon size={48} />
          <div className="min-w-0 leading-tight">
            <div className="text-xl font-extrabold tracking-tight">{t('app.name')}</div>
            <div className="mt-0.5 hidden whitespace-nowrap text-[12px] font-medium text-brand-700 dark:text-brand-300 sm:block">{t('app.tagline')}</div>
          </div>
        </Link>

        <nav className="ml-3 hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(l.href)} aria-current={isActive(l.href) ? 'page' : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <div
            role="group"
            aria-label={t('nav.language')}
            className="flex overflow-hidden rounded-xl border border-slate-300 text-sm font-semibold dark:border-ink-600"
          >
            {(['bn', 'en'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`px-2.5 py-1.5 transition ${
                  lang === l
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-ink-800 dark:text-slate-200 dark:hover:bg-ink-700'
                }`}
              >
                {l === 'bn' ? 'বাংলা' : 'EN'}
              </button>
            ))}
          </div>

          <button
            onClick={() => setTheme(dark ? 'light' : 'dark')}
            aria-label={dark ? t('theme.light') : t('theme.dark')}
            title={dark ? t('theme.light') : t('theme.dark')}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-ink-600 dark:bg-ink-800 dark:text-slate-200 dark:hover:bg-ink-700"
          >
            {dark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
            )}
          </button>

          {status === 'authenticated' ? (
            <button onClick={() => signOut({ callbackUrl: '/' })} className="btn-ghost !px-3 !py-1.5">
              {t('nav.signOut')}
            </button>
          ) : status === 'unauthenticated' ? (
            <Link href="/login" className="btn-primary !px-3 !py-1.5">
              {t('nav.signIn')}
            </Link>
          ) : null}
        </div>
      </header>

      {/* Mobile nav */}
      <nav
        aria-label="Main mobile"
        className="z-20 flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-1 dark:border-ink-600 dark:bg-ink-800 md:hidden"
      >
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={linkClass(l.href)} aria-current={isActive(l.href) ? 'page' : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
