'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HAZARD_META, HAZARD_TYPES, type HazardType } from '@/lib/hazards';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { nearestArea } from '@/lib/places';
import { ageParts } from '@/lib/time';
import { useApp } from './AppState';
import { CrossingIcon, FamilyPinIcon, NightIcon, PhoneBagIcon, RainIcon } from './AdvisoryIcons';
import { HazardSticker } from './HazardSticker';
import { LogoFull } from './Logo';

type Stats = {
  active: number;
  verified: number;
  last24h: number;
  byType: { type: HazardType; count: number }[];
  recent: { id: string; type: HazardType; lat: number; lng: number; createdAt: string }[];
};

const ADVISORIES = [
  { n: 1, Icon: PhoneBagIcon, tone: 'text-rose-600 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/50' },
  { n: 2, Icon: NightIcon, tone: 'text-indigo-600 bg-indigo-50 dark:text-indigo-300 dark:bg-indigo-950/50' },
  { n: 3, Icon: RainIcon, tone: 'text-cyan-700 bg-cyan-50 dark:text-cyan-300 dark:bg-cyan-950/50' },
  { n: 4, Icon: FamilyPinIcon, tone: 'text-brand-700 bg-brand-50 dark:text-brand-300 dark:bg-brand-900/40' },
  { n: 5, Icon: CrossingIcon, tone: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/50' },
];

export function Landing() {
  const { t, lang, num } = useI18n();
  const app = useApp();
  const [stats, setStats] = useState<Stats | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch('/api/stats', { cache: 'no-store' });
        if (res.ok && alive) setStats(await res.json());
      } catch {
        /* keep previous numbers */
      }
      if (alive) setNow(Date.now());
    };
    void load();
    const id = window.setInterval(load, 30000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const max = Math.max(1, ...(stats?.byType.map((b) => b.count) ?? [1]));
  const ago = (iso: string) => {
    const a = ageParts(iso, now);
    if (a.unit === 'now') return t('common.justNow');
    const unit = a.unit === 'min' ? t('common.minutes') : a.unit === 'h' ? t('common.hours') : t('common.days');
    return `${num(a.value)} ${unit} ${t('common.ago')}`;
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative bg-gradient-to-b from-brand-50 via-white to-slate-50 dark:from-ink-800 dark:via-ink-900 dark:to-ink-900">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-2 md:py-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-3 py-1 text-xs leading-[1.4] font-bold text-brand-800 dark:bg-brand-900/50 dark:text-brand-200">
              🛡️ {t('app.tagline')}
            </span>
            <h1 className="mt-4 py-1 text-4xl font-extrabold leading-[1.4] tracking-tight md:text-5xl">
              {t('home.heroTitle')}
            </h1>
            <p className="mt-4 max-w-xl py-1 text-lg leading-[1.4] text-slate-600 dark:text-slate-300">{t('home.heroSub')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/map" className="btn-primary !px-6 !py-3 text-base">
                🧭 {t('home.cta.map')}
              </Link>
              <Link href="/report" className="btn-ghost !px-6 !py-3 text-base">
                ⚠️ {t('home.cta.report')}
              </Link>
            </div>
          </div>
          <div className="flex w-full justify-center">
            <LogoFull />
          </div>
        </div>
      </section>

      {/* Quick launch */}
      <section className="mx-auto max-w-6xl px-4 py-8" aria-label={t('home.quick')}>
        <div className="grid gap-4 md:grid-cols-3">
          <Link href="/map" className="card group p-5 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-lg">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-2xl dark:bg-brand-900/50">🧭</div>
            <h2 className="text-lg font-bold">{t('home.card.nav.title')}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t('home.card.nav.desc')}</p>
            <span className="mt-3 inline-block text-sm font-semibold text-brand-700 dark:text-brand-300">{t('home.open')} →</span>
          </Link>
          <Link href="/report" className="card group p-5 transition hover:-translate-y-0.5 hover:border-amber-500 hover:shadow-lg">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-2xl dark:bg-amber-900/40">⚠️</div>
            <h2 className="text-lg font-bold">{t('home.card.report.title')}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t('home.card.report.desc')}</p>
            <span className="mt-3 inline-block text-sm font-semibold text-amber-700 dark:text-amber-300">{t('home.open')} →</span>
          </Link>
          <button
            onClick={app.requestSos}
            className="card group p-5 text-left transition hover:-translate-y-0.5 hover:border-red-500 hover:shadow-lg"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-sm font-extrabold text-red-700 dark:bg-red-900/40 dark:text-red-200">SOS</div>
            <h2 className="text-lg font-bold">{t('home.card.sos.title')}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t('home.card.sos.desc')}</p>
            <span className="mt-3 inline-block text-sm font-semibold text-red-700 dark:text-red-300">{t('home.sosStart')} →</span>
          </button>
        </div>
      </section>

      {/* Live overview */}
      <section className="mx-auto max-w-6xl px-4 pb-8">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold">{t('home.live.title')}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('home.live.sub')}</p>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
            {t('admin.live')}
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="grid grid-cols-3 gap-3 lg:col-span-3">
            {[
              { k: 'active', v: stats?.active },
              { k: 'verified', v: stats?.verified },
              { k: 'last24', v: stats?.last24h },
            ].map((c) => (
              <div key={c.k} className="card p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t(`home.live.${c.k === 'last24' ? 'last24' : c.k}`)}
                </div>
                <div className="mt-1 text-3xl font-extrabold">{c.v === undefined ? '–' : num(c.v)}</div>
              </div>
            ))}
          </div>

          <div className="card p-4 lg:col-span-2">
            <h3 className="mb-3 font-semibold">{t('home.live.byType')}</h3>
            <div className="space-y-2">
              {HAZARD_TYPES.map((ty) => {
                const count = stats?.byType.find((b) => b.type === ty)?.count ?? 0;
                return (
                  <div key={ty} className="flex items-center gap-3">
                    <HazardSticker type={ty} size={32} />
                    <div className="w-36 shrink-0 text-sm font-medium">{t(`hazard.${ty}`)}</div>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-ink-900">
                      <div className="h-full rounded-full transition-all" style={{ width: `${(count / max) * 100}%`, background: HAZARD_META[ty].color }} />
                    </div>
                    <div className="w-8 text-right text-sm font-bold">{num(count)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="mb-3 font-semibold">{t('home.live.recent')}</h3>
            {!stats || stats.recent.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">{t('home.live.none')}</p>
            ) : (
              <ul className="space-y-2.5">
                {stats.recent.map((r) => (
                  <li key={r.id} className="flex items-center gap-3">
                    <HazardSticker type={r.type} size={34} />
                    <div className="min-w-0 text-sm">
                      <div className="truncate font-semibold">{t(`hazard.${r.type}`)}</div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {t('home.live.near', { area: nearestArea(r, lang) })} · {ago(r.createdAt)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/report" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline dark:text-brand-300">
              {t('home.live.viewAll')}
            </Link>
          </div>
        </div>
      </section>

      {/* Advisories */}
      <section className="bg-white py-10 dark:bg-ink-800">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-2xl font-bold md:text-3xl">{t('adv.title')}</h2>
          <p className="mt-1 text-slate-600 dark:text-slate-300">{t('adv.sub')}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ADVISORIES.map(({ n, Icon, tone }) => (
              <article key={n} className="rounded-2xl border border-slate-200 p-5 dark:border-ink-600 dark:bg-ink-900/40">
                <div className={`mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${tone}`}>
                  <Icon />
                </div>
                <h3 className="py-0.5 text-lg font-bold leading-[1.4]">{t(`adv.${n}.title`)}</h3>
                <p className="mt-2 text-sm leading-[1.6] text-slate-600 dark:text-slate-300">{t(`adv.${n}.body`)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-ink-600 dark:text-slate-400">
        <div className="mb-1 font-semibold text-red-600 dark:text-red-400">📞 {t('footer.emergency')}</div>
        {t('footer.rights', { year: 2026 })}
      </footer>
    </div>
  );
}
