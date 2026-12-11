'use client';

import Link from 'next/link';
import { useTheme } from 'next-themes';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { inDhaka, type LatLng } from '@/lib/geo';
import { getPosition } from '@/lib/geolocation';
import { HAZARD_META, HAZARD_TYPES, SEVERITIES, type HazardType, type Severity } from '@/lib/hazards';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { nearestArea } from '@/lib/places';
import { ageParts } from '@/lib/time';
import { useHazards } from '@/lib/useHazards';
import { useApp } from './AppState';
import { HazardCard } from './HazardCard';
import { HazardSticker } from './HazardSticker';
import { MapView } from './MapView';

export function ReportWorkspace() {
  const { t, lang, num } = useI18n();
  const app = useApp();
  const { resolvedTheme } = useTheme();
  const { hazards, reload, vote, signedIn } = useHazards();

  const [dark, setDark] = useState(false);
  useEffect(() => setDark(resolvedTheme === 'dark'), [resolvedTheme]);

  const [type, setType] = useState<HazardType | null>(null);
  const [severity, setSeverity] = useState<Severity>('MEDIUM');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState<LatLng | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<HazardType | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ p: LatLng; zoom?: number; nonce: number } | null>(null);
  const [user, setUser] = useState<LatLng | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const flyTo = useCallback((p: LatLng, zoom?: number) => setFocus({ p, zoom, nonce: Date.now() }), []);

  const useGps = async () => {
    try {
      const fix = await getPosition(10000);
      const p = { lat: fix.lat, lng: fix.lng };
      setUser(p);
      app.setLastKnown(p);
      setPin(p);
      flyTo(p, 16);
    } catch {
      app.toast(t('map.locationDenied'));
    }
  };

  const submit = async () => {
    if (!signedIn) return;
    if (!type) return app.toast(t('report.pickType'));
    if (!pin) return app.toast(t('report.needPin'));
    if (!inDhaka(pin)) return app.toast(t('hazard.outsideDhaka'));
    setBusy(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, lat: pin.lat, lng: pin.lng, severity, note: note.trim() }),
      });
      if (res.status === 422) return app.toast(t('hazard.outsideDhaka'));
      if (res.status === 429) return app.toast(t('hazard.rate'));
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      app.toast(data.duplicate ? t('hazard.duplicate') : t('hazard.posted'));
      setPin(null);
      setNote('');
      setType(null);
      setSeverity('MEDIUM');
      await reload();
    } catch {
      app.toast(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const feed = useMemo(
    () =>
      hazards
        .filter((h) => filter === 'ALL' || h.type === filter)
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [hazards, filter],
  );
  const selectedHazard = hazards.find((h) => h.id === selectedId) ?? null;

  const ago = (iso: string) => {
    const a = ageParts(iso, now);
    if (a.unit === 'now') return t('common.justNow');
    const unit = a.unit === 'min' ? t('common.minutes') : a.unit === 'h' ? t('common.hours') : t('common.days');
    return `${num(a.value)} ${unit} ${t('common.ago')}`;
  };

  return (
    <div className="flex min-h-full flex-col lg:h-[calc(100dvh-4rem)] lg:flex-row lg:overflow-hidden">
      {/* Map */}
      <div className="relative min-h-[520px] h-[70vh] w-full shrink-0 lg:order-2 lg:h-full lg:flex-1">
        <MapView
          hazards={hazards}
          dark={dark}
          user={user}
          sos={app.sosLoc}
          draft={pin && type ? { p: pin, type } : null}
          crosshair
          focus={focus}
          onMapClick={(p) => {
            setSelectedId(null);
            setPin(p);
          }}
          onHazardClick={setSelectedId}
        />
        {pin && !type && (
          <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-xl bg-ink-800 px-3 py-1.5 text-sm font-medium text-white shadow-lg">
            📍 {t('report.pinned')}
          </div>
        )}
        {selectedHazard && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
            <HazardCard hazard={selectedHazard} signedIn={signedIn} onClose={() => setSelectedId(null)} onVote={vote} />
          </div>
        )}
      </div>

      {/* Form + feed */}
      <div className="w-full shrink-0 space-y-5 p-4 lg:order-1 lg:h-full lg:w-[440px] lg:overflow-y-auto scrollbar-thin">
        <div>
          <h1 className="text-2xl font-bold">⚠️ {t('report.title')}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('report.subtitle')}</p>
        </div>

        {!signedIn && (
          <div className="card flex items-center justify-between gap-3 p-3 text-sm">
            <span>{t('report.signInNote')}</span>
            <Link href="/login?callbackUrl=/report" className="btn-primary shrink-0 !px-3 !py-1.5">
              {t('nav.signIn')}
            </Link>
          </div>
        )}

        <section className="card space-y-4 p-4">
          <div>
            <span className="label">{t('report.step1')}</span>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5">
              {HAZARD_TYPES.map((ty) => (
                <button
                  key={ty}
                  type="button"
                  aria-pressed={type === ty}
                  onClick={() => setType(ty)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-2 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    type === ty
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-ink-600 dark:hover:bg-ink-700'
                  }`}
                >
                  <HazardSticker type={ty} size={54} />
                  <span className="text-[12px] font-semibold leading-tight">{t(`hazard.${ty}`)}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label">{t('report.step2')}</span>
            <p className="mb-2 text-sm text-slate-600 dark:text-slate-300">
              {pin ? `📍 ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)} · ${t('report.pinned')}` : t('report.tapMap')}
            </p>
            <button type="button" onClick={() => void useGps()} className="btn-ghost w-full">
              ◎ {t('report.useGps')}
            </button>
          </div>

          <div>
            <span className="label">{t('report.step3')}</span>
            <div className="grid grid-cols-3 gap-2">
              {SEVERITIES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={severity === s}
                  onClick={() => setSeverity(s)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                    severity === s
                      ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
                      : 'border-slate-300 dark:border-ink-600'
                  }`}
                >
                  {t(`sev.${s}`)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="rp-note" className="label">
              {t('report.step4')}
            </label>
            <input
              id="rp-note"
              className="input"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('hazard.notePlaceholder')}
            />
          </div>

          <button onClick={() => void submit()} disabled={busy || !signedIn} className="btn-primary w-full !py-3 text-base">
            {busy ? t('common.loading') : `📌 ${t('report.submit')}`}
          </button>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-bold">{t('report.feed')}</h2>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
              {t('admin.live')}
            </span>
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(['ALL', ...HAZARD_TYPES] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  filter === f
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-300 hover:bg-slate-100 dark:border-ink-600 dark:hover:bg-ink-700'
                }`}
              >
                {f === 'ALL' ? t('report.all') : t(`hazard.${f}`)}
              </button>
            ))}
          </div>

          {feed.length === 0 ? (
            <p className="card p-4 text-sm text-slate-500 dark:text-slate-400">{t('report.feedEmpty')}</p>
          ) : (
            <ul className="space-y-2.5">
              {feed.map((h) => {
                const mine = h.myVotes ?? [];
                return (
                  <li key={h.id} className="card p-3">
                    <div className="flex items-start gap-3">
                      <HazardSticker type={h.type} size={46} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold" style={{ color: HAZARD_META[h.type].color }}>
                            {t(`hazard.${h.type}`)}
                          </span>
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold dark:bg-ink-600">
                            {t(`sev.${h.severity}`)}
                          </span>
                          {h.status === 'VERIFIED' && (
                            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                              ✓ {t('hazard.verified')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t('home.live.near', { area: nearestArea(h, lang) })} · {ago(h.createdAt)}
                        </p>
                        {h.note && <p className="mt-1 break-words text-sm">{h.note}</p>}
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          👍 {num(h.confirmCount)} · ✅ {num(h.resolveCount)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <button
                        disabled={!signedIn || mine.includes('CONFIRM')}
                        onClick={() => void vote(h.id, 'confirm')}
                        className="btn-primary !px-2 !py-1.5 text-xs"
                      >
                        {mine.includes('CONFIRM') ? t('hazard.confirmed') : '👍 ' + t('hazard.confirm')}
                      </button>
                      <button
                        disabled={!signedIn || mine.includes('RESOLVE')}
                        onClick={() => void vote(h.id, 'resolve')}
                        className="btn-ghost !px-2 !py-1.5 text-xs"
                      >
                        {mine.includes('RESOLVE') ? t('hazard.resolvedVoted') : '✅ ' + t('hazard.resolve')}
                      </button>
                      <button
                        onClick={() => {
                          setSelectedId(h.id);
                          flyTo({ lat: h.lat, lng: h.lng }, 16);
                        }}
                        className="btn-ghost !px-2 !py-1.5 text-xs"
                      >
                        🗺️ {t('report.showOnMap')}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
