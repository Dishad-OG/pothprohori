'use client';

import { useCallback, useEffect, useState } from 'react';
import { HAZARD_META, HAZARD_TYPES, type HazardType } from '@/lib/hazards';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { ageParts, mapsLink } from '@/lib/time';
import { HazardSticker } from './HazardSticker';

type Overview = {
  generatedAt: string;
  kpis: {
    users: number;
    contacts: number;
    activeSos: number;
    resolvedSos24h: number;
    activeReports: number;
    verifiedReports: number;
  };
  byType: { type: string; count: number }[];
  activeSos: {
    id: string;
    lat: number;
    lng: number;
    startedAt: string;
    updatedAt: string;
    user: { name: string | null; email: string | null };
    contacts: { id: string; name: string; relationship: string; phone: string; email: string | null }[];
    dispatches: { id: string; contactName: string; channel: string; status: string }[];
  }[];
  recentSos: {
    id: string;
    lat: number;
    lng: number;
    startedAt: string;
    resolvedAt: string | null;
    cameraVerified: boolean;
    snapshot: string | null;
    user: { name: string | null; email: string | null };
  }[];
  reports: {
    id: string;
    type: HazardType;
    lat: number;
    lng: number;
    note: string | null;
    status: string;
    confirmCount: number;
    resolveCount: number;
    createdAt: string;
  }[];
};

export function AdminDashboard() {
  const { t, num } = useI18n();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [zoomed, setZoomed] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(load, 8000);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(id);
      window.clearInterval(tick);
    };
  }, [load]);

  const moderate = async (id: string, action: 'verify' | 'dismiss' | 'remove') => {
    if (action === 'remove') {
      if (!window.confirm(t('admin.confirmRemove'))) return;
      await fetch(`/api/reports/${id}`, { method: 'DELETE' });
    } else {
      await fetch(`/api/reports/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
    }
    await load();
  };

  const ago = (iso: string) => {
    const a = ageParts(iso, now);
    if (a.unit === 'now') return t('common.justNow');
    const unit = a.unit === 'min' ? t('common.minutes') : a.unit === 'h' ? t('common.hours') : t('common.days');
    return `${num(a.value)} ${unit} ${t('common.ago')}`;
  };

  const elapsed = (iso: string) => {
    const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
    return `${num(String(Math.floor(s / 60)).padStart(2, '0'))}:${num(String(s % 60).padStart(2, '0'))}`;
  };

  if (!data) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        {error ? (
          <button onClick={load} className="btn-primary">
            {t('common.retry')}
          </button>
        ) : (
          t('common.loading')
        )}
      </div>
    );
  }

  const k = data.kpis;
  const maxType = Math.max(1, ...data.byType.map((b) => b.count));

  const kpis: { key: string; value: number; alert?: boolean }[] = [
    { key: 'activeSos', value: k.activeSos, alert: k.activeSos > 0 },
    { key: 'activeReports', value: k.activeReports },
    { key: 'verified', value: k.verifiedReports },
    { key: 'resolvedSos', value: k.resolvedSos24h },
    { key: 'users', value: k.users },
    { key: 'contacts', value: k.contacts },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{t('admin.title')}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('admin.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
          </span>
          {t('admin.live')} · {t('admin.updated')} {ago(data.generatedAt)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((c) => (
          <div
            key={c.key}
            className={`card p-4 ${c.alert ? '!border-red-500 !bg-red-50 dark:!bg-red-950/40' : ''}`}
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t(`admin.kpi.${c.key}`)}
            </div>
            <div className={`mt-1 text-3xl font-extrabold ${c.alert ? 'text-red-600' : ''}`}>{num(c.value)}</div>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-2 text-lg font-bold">{t('admin.activeSos')}</h2>
        {data.activeSos.length === 0 ? (
          <div className="card p-4 text-sm text-slate-500 dark:text-slate-400">{t('admin.noActiveSos')}</div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.activeSos.map((s) => (
              <div key={s.id} className="card border-red-500 bg-red-50 p-4 dark:bg-red-950/40">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-lg font-bold">{s.user.name || s.user.email}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-300">{s.user.email}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-xl font-bold text-red-600">{elapsed(s.startedAt)}</div>
                    <div className="text-xs text-slate-500">
                      {t('admin.started')} {ago(s.startedAt)}
                    </div>
                  </div>
                </div>
                <a
                  href={mapsLink(s.lat, s.lng)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block font-mono text-sm text-brand-700 underline dark:text-brand-300"
                >
                  📍 {s.lat.toFixed(5)}, {s.lng.toFixed(5)} · {t('common.openMap')}
                </a>
                <div className="mt-3">
                  <div className="label">{t('admin.contactsOf')}</div>
                  {s.contacts.length === 0 ? (
                    <p className="text-sm text-slate-500">{t('admin.noContacts')}</p>
                  ) : (
                    <ul className="space-y-1 text-sm">
                      {s.contacts.map((c) => (
                        <li key={c.id}>
                          <b>{c.name}</b> ({c.relationship}) ·{' '}
                          <a className="underline" href={`tel:${c.phone}`}>
                            {c.phone}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {s.dispatches.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.dispatches.map((d) => (
                      <span key={d.id} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold dark:bg-ink-700">
                        {d.contactName} · {t(`sos.channel.${d.channel}`)} · {t(`sos.status.${d.status}`)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{t('admin.recentSos')}</h2>
        {data.recentSos.length === 0 ? (
          <div className="card p-4 text-sm text-slate-500 dark:text-slate-400">{t('admin.noRecentSos')}</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.recentSos.map((s) => (
              <div key={s.id} className="card overflow-hidden">
                {s.snapshot ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={s.snapshot}
                    alt={s.user.name || s.user.email || ''}
                    onClick={() => setZoomed(s.snapshot)}
                    className="aspect-[4/3] w-full cursor-zoom-in object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-xs text-slate-500 dark:bg-ink-900">
                    {t('admin.cameraSkipped')}
                  </div>
                )}
                <div className="space-y-0.5 p-3 text-sm">
                  <div className="truncate font-semibold">{s.user.name || s.user.email}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {t('admin.closed')} {s.resolvedAt ? ago(s.resolvedAt) : ''}
                  </div>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      s.cameraVerified
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                    }`}
                  >
                    {s.cameraVerified ? '✓ ' + t('admin.cameraVerified') : t('admin.cameraSkipped')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-3 text-lg font-bold">{t('admin.hazardsByType')}</h2>
        <div className="space-y-2">
          {HAZARD_TYPES.map((type) => {
            const count = data.byType.find((b) => b.type === type)?.count ?? 0;
            return (
              <div key={type} className="flex items-center gap-3">
                <HazardSticker type={type} size={34} />
                <div className="w-40 shrink-0 text-sm font-medium">{t(`hazard.${type}`)}</div>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-ink-900">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(count / maxType) * 100}%`, background: HAZARD_META[type].color }}
                  />
                </div>
                <div className="w-8 text-right text-sm font-bold">{num(count)}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">{t('admin.moderation')}</h2>
        <div className="card overflow-x-auto scrollbar-thin">
          {data.reports.length === 0 ? (
            <p className="p-4 text-sm text-slate-500 dark:text-slate-400">{t('admin.noReports')}</p>
          ) : (
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-ink-600 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2">{t('admin.col.type')}</th>
                  <th className="px-3 py-2">{t('admin.col.location')}</th>
                  <th className="px-3 py-2">{t('admin.col.votes')}</th>
                  <th className="px-3 py-2">{t('admin.col.status')}</th>
                  <th className="px-3 py-2">{t('admin.col.age')}</th>
                  <th className="px-3 py-2">{t('admin.col.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-ink-600">
                {data.reports.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <HazardSticker type={r.type} size={30} />
                        <div>
                          <div className="font-semibold">{t(`hazard.${r.type}`)}</div>
                          {r.note && <div className="max-w-[220px] truncate text-xs text-slate-500">{r.note}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <a className="font-mono text-xs underline" href={mapsLink(r.lat, r.lng)} target="_blank" rel="noreferrer">
                        {r.lat.toFixed(4)}, {r.lng.toFixed(4)}
                      </a>
                    </td>
                    <td className="px-3 py-2">
                      {num(r.confirmCount)} / {num(r.resolveCount)}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          r.status === 'VERIFIED'
                            ? 'bg-brand-100 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200'
                            : r.status === 'ACTIVE'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200'
                              : 'bg-slate-200 text-slate-700 dark:bg-ink-600 dark:text-slate-200'
                        }`}
                      >
                        {t(`admin.status.${r.status}`)}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-500">{ago(r.createdAt)}</td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1.5">
                        <button
                          disabled={r.status === 'VERIFIED'}
                          onClick={() => moderate(r.id, 'verify')}
                          className="btn-ghost !px-2.5 !py-1 text-xs"
                        >
                          ✓ {t('admin.verify')}
                        </button>
                        <button
                          disabled={r.status === 'DISMISSED'}
                          onClick={() => moderate(r.id, 'dismiss')}
                          className="btn-ghost !px-2.5 !py-1 text-xs"
                        >
                          {t('admin.dismiss')}
                        </button>
                        <button onClick={() => moderate(r.id, 'remove')} className="btn-danger !px-2.5 !py-1 text-xs">
                          {t('admin.remove')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {zoomed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4" onClick={() => setZoomed(null)} role="dialog" aria-modal="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoomed} alt="" className="max-h-full max-w-full rounded-xl" />
        </div>
      )}
    </div>
  );
}
