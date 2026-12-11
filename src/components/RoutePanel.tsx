'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { findNeighborhood, NEIGHBORHOODS, type LatLng } from '@/lib/geo';
import { getPosition } from '@/lib/geolocation';
import type { HazardDTO } from '@/lib/hazards';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { DrawnRoute, MapApi, RawRoute, TravelMode } from '@/lib/map/types';
import { scoreColor, scoreRoute } from '@/lib/safety';

type Props = {
  api: MapApi | null;
  hazards: HazardDTO[];
  onDraw: (routes: DrawnRoute[], ends: { o: LatLng; d: LatLng } | null) => void;
  onUserLocation: (p: LatLng) => void;
};

export function RoutePanel({ api, hazards, onDraw, onUserLocation }: Props) {
  const { t, lang, num } = useI18n();
  const [open, setOpen] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mode, setMode] = useState<TravelMode>('driving');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [raw, setRaw] = useState<RawRoute[]>([]);
  const [ends, setEnds] = useState<{ o: LatLng; d: LatLng } | null>(null);
  const [selected, setSelected] = useState(0);
  const picked = useRef<{ from: { p: LatLng; label: string } | null; to: { p: LatLng; label: string } | null }>({
    from: null,
    to: null,
  });
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  // Google Places autocomplete on both inputs (not available in the OpenStreetMap fallback).
  useEffect(() => {
    if (!api) return;
    const cleanups: Array<(() => void) | null> = [];
    if (fromRef.current)
      cleanups.push(
        api.attachAutocomplete(fromRef.current, (p, label) => {
          picked.current.from = { p, label };
          setFrom(label);
        }),
      );
    if (toRef.current)
      cleanups.push(
        api.attachAutocomplete(toRef.current, (p, label) => {
          picked.current.to = { p, label };
          setTo(label);
        }),
      );
    return () => cleanups.forEach((c) => c?.());
  }, [api]);

  const scored = useMemo(
    () =>
      raw.map((r) => ({
        raw: r,
        safety: scoreRoute(r.path, hazards),
      })),
    [raw, hazards],
  );

  const bestIndex = useMemo(() => {
    if (!scored.length) return 0;
    let best = 0;
    scored.forEach((s, i) => {
      const b = scored[best];
      if (s.safety.score > b.safety.score || (s.safety.score === b.safety.score && s.raw.durationS < b.raw.durationS))
        best = i;
    });
    return best;
  }, [scored]);

  // Pick the safest route whenever a new search completes.
  const searchId = useRef(0);
  const [appliedSearch, setAppliedSearch] = useState(0);
  useEffect(() => {
    if (appliedSearch !== searchId.current || !scored.length) return;
    setSelected(bestIndex);
    setAppliedSearch(-1);
  }, [scored, bestIndex, appliedSearch]);

  useEffect(() => {
    if (!scored.length) {
      onDraw([], null);
      return;
    }
    onDraw(
      scored.map((s, i) => ({
        path: s.raw.path,
        color: scoreColor(s.safety.score),
        selected: i === selected,
      })),
      ends,
    );
  }, [scored, selected, ends]); // eslint-disable-line react-hooks/exhaustive-deps

  const myLabel = t('map.myLocation');

  const useMyLocation = async (target: 'from' | 'to') => {
    setError(null);
    try {
      const p = await getPosition(10000);
      const pt = { lat: p.lat, lng: p.lng };
      picked.current[target] = { p: pt, label: myLabel };
      if (target === 'from') setFrom(myLabel);
      else setTo(myLabel);
      onUserLocation(pt);
    } catch {
      setError(t('map.locationDenied'));
    }
  };

  const resolvePoint = async (text: string, which: 'from' | 'to'): Promise<LatLng | null> => {
    const pk = picked.current[which];
    if (pk && pk.label === text) return pk.p;
    const n = findNeighborhood(text);
    if (n) return { lat: n.lat, lng: n.lng };
    if (!api) return null;
    return api.geocode(/dhaka|ঢাকা/i.test(text) ? text : `${text}, Dhaka`);
  };

  const search = async () => {
    if (!api || !from.trim() || !to.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const [o, d] = await Promise.all([resolvePoint(from, 'from'), resolvePoint(to, 'to')]);
      if (!o || !d) {
        setError(t('map.notFound'));
        return;
      }
      const routes = await api.route(o, d, mode);
      if (!routes.length) {
        setError(t('map.noRoute'));
        return;
      }
      searchId.current += 1;
      setAppliedSearch(searchId.current);
      setEnds({ o, d });
      setRaw(routes);
    } catch {
      setError(t('map.noRoute'));
    } finally {
      setLoading(false);
    }
  };

  const fmtDuration = (s: number) => {
    const m = Math.max(1, Math.round(s / 60));
    if (m < 60) return `${num(m)} ${t('common.minutes')}`;
    return `${num(Math.floor(m / 60))} ${t('common.hours')} ${num(m % 60)} ${t('common.minutes')}`;
  };
  const fmtDistance = (m: number) => `${num((m / 1000).toFixed(1))} ${t('common.km')}`;

  const quick = NEIGHBORHOODS.slice(0, 8);
  const placeName = (n: (typeof NEIGHBORHOODS)[number]) => (lang === 'bn' ? n.bn : n.en);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="btn-primary pointer-events-auto absolute left-3 top-3 z-20 shadow-lg"
      >
        🧭 {t('map.expand')}
      </button>
    );
  }

  return (
    <section className="card pointer-events-auto absolute left-3 right-3 top-3 z-20 max-h-[calc(100%-1.5rem)] overflow-y-auto p-4 shadow-xl scrollbar-thin sm:right-auto sm:w-[390px]">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold">🧭 {t('map.findRoute')}</h2>
        <button onClick={() => setOpen(false)} className="btn-ghost !px-2.5 !py-1" aria-label={t('map.collapse')} title={t('map.collapse')}>
          ▴
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
        className="space-y-2.5"
      >
        <div>
          <label htmlFor="rp-from" className="label">
            {t('map.fromLabel')}
          </label>
          <div className="flex gap-2">
            <input
              id="rp-from"
              ref={fromRef}
              className="input"
              value={from}
              list={api?.kind === 'leaflet' ? 'ph-places' : undefined}
              onChange={(e) => {
                setFrom(e.target.value);
                picked.current.from = null;
              }}
              placeholder={t('map.fromPlaceholder')}
              autoComplete="off"
            />
            <button type="button" onClick={() => void useMyLocation('from')} className="btn-ghost shrink-0 !px-3" title={t('map.useMyLocation')} aria-label={t('map.useMyLocation')}>
              ◎
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="rp-to" className="label">
            {t('map.toLabel')}
          </label>
          <input
            id="rp-to"
            ref={toRef}
            className="input"
            value={to}
            list={api?.kind === 'leaflet' ? 'ph-places' : undefined}
            onChange={(e) => {
              setTo(e.target.value);
              picked.current.to = null;
            }}
            placeholder={t('map.toPlaceholder')}
            autoComplete="off"
          />
        </div>
        <datalist id="ph-places">
          {NEIGHBORHOODS.map((n) => (
            <option key={n.id} value={placeName(n)} />
          ))}
        </datalist>

        <div>
          <span className="label">{t('map.quickPlaces')}</span>
          <div className="flex flex-wrap gap-1.5">
            {quick.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  const name = placeName(n);
                  if (!from.trim()) setFrom(name);
                  else setTo(name);
                }}
                className="rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-ink-600 dark:hover:bg-ink-700"
              >
                {placeName(n)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(['driving', 'walking'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                mode === m
                  ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
                  : 'border-slate-300 dark:border-ink-600'
              }`}
            >
              {m === 'driving' ? '🚗 ' + t('map.driving') : '🚶 ' + t('map.walking')}
            </button>
          ))}
        </div>

        <button type="submit" disabled={loading || !api || !from.trim() || !to.trim()} className="btn-primary w-full">
          {loading ? t('map.finding') : t('map.findRoute')}
        </button>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
            {error}
          </p>
        )}
      </form>

      {scored.length > 0 && (
        <div className="mt-4">
          <span className="label">{t('map.routesFound')}</span>
          <ul className="space-y-2">
            {scored.map((s, i) => {
              const color = scoreColor(s.safety.score);
              const isSel = i === selected;
              return (
                <li key={i}>
                  <button
                    onClick={() => setSelected(i)}
                    aria-pressed={isSel}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                      isSel
                        ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-ink-600 dark:hover:bg-ink-700'
                    }`}
                  >
                    <span
                      className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-full text-white"
                      style={{ background: color }}
                    >
                      <span className="text-base font-extrabold leading-none">{num(s.safety.score)}</span>
                      <span className="text-[9px] uppercase leading-none opacity-90">{t('map.safetyScore')}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                        {fmtDuration(s.raw.durationS)} · {fmtDistance(s.raw.distanceM)}
                        {i === bestIndex && (
                          <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            {t('map.safest')}
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {s.raw.summary ? `${s.raw.summary} · ` : ''}
                        {s.safety.hazardCount === 0
                          ? t('map.noHazards')
                          : `${num(s.safety.hazardCount)} ${t('map.hazardsOnRoute')}`}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
