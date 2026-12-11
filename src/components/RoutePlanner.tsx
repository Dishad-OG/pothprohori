'use client';

import type { LatLng } from '@/lib/geo';
import { formatDistance, formatDuration } from '@/lib/format';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { TravelMode } from '@/lib/map/types';
import { routeColor, type ScoredRoute } from '@/lib/routing';
import { safetyLevel, scoreColor } from '@/lib/safety';
import { PlaceInput } from './PlaceInput';

type Props = {
  open: boolean;
  onToggle: (v: boolean) => void;
  startText: string;
  destText: string;
  onStartText: (v: string) => void;
  onDestText: (v: string) => void;
  onPickStart: (s: { p: LatLng; label: string }) => void;
  onPickDest: (s: { p: LatLng; label: string }) => void;
  onLocate: (which: 'start' | 'dest') => void;
  onSwap: () => void;
  onClear: () => void;
  hasRoute: boolean;
  mode: TravelMode;
  onMode: (m: TravelMode) => void;
  loading: boolean;
  errorKey: string | null;
  onRetry: () => void;
  routes: ScoredRoute[];
  selected: number;
  best: number;
  onSelect: (i: number) => void;
};

export function RoutePlanner(p: Props) {
  const { t, num } = useI18n();

  if (!p.open) {
    return (
      <button onClick={() => p.onToggle(true)} className="btn-primary pointer-events-auto absolute left-3 top-3 z-20 shadow-lg">
        🧭 {t('map.expand')}
      </button>
    );
  }

  return (
    <section className="card pointer-events-auto absolute left-3 right-3 top-3 z-20 max-h-[calc(100%-1.5rem)] overflow-y-auto p-4 shadow-xl scrollbar-thin sm:right-auto sm:w-[410px]">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-base font-bold">🧭 {t('map.title')}</h1>
        <div className="flex gap-1.5">
          {p.hasRoute && (
            <button onClick={p.onClear} className="btn-ghost !px-2.5 !py-1 text-xs" title={t('map.clear')}>
              ✕ {t('map.clear')}
            </button>
          )}
          <button
            onClick={() => p.onToggle(false)}
            className="btn-ghost !px-2.5 !py-1"
            aria-label={t('map.collapse')}
            title={t('map.collapse')}
          >
            ▴
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <PlaceInput
          id="pi-start"
          badge="A"
          label={t('map.fromLabel')}
          value={p.startText}
          placeholder={t('map.fromPlaceholder')}
          onValue={p.onStartText}
          onPick={p.onPickStart}
          onLocate={() => p.onLocate('start')}
          locateTitle={t('map.useMyLocation')}
        />
        <div className="flex justify-center">
          <button type="button" onClick={p.onSwap} className="btn-ghost !px-3 !py-1 text-xs" aria-label={t('map.swap')} title={t('map.swap')}>
            ⇅
          </button>
        </div>
        <PlaceInput
          id="pi-dest"
          badge="B"
          label={t('map.toLabel')}
          value={p.destText}
          placeholder={t('map.toPlaceholder')}
          onValue={p.onDestText}
          onPick={p.onPickDest}
          onLocate={() => p.onLocate('dest')}
          locateTitle={t('map.useMyLocation')}
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          {(['driving', 'walking'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={p.mode === m}
              onClick={() => p.onMode(m)}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                p.mode === m
                  ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
                  : 'border-slate-300 dark:border-ink-600'
              }`}
            >
              {m === 'driving' ? '🚗 ' + t('map.driving') : '🚶 ' + t('map.walking')}
            </button>
          ))}
        </div>

        {!p.hasRoute && <p className="text-xs text-slate-500 dark:text-slate-400">{t('map.clickHint')}</p>}
        {p.mode === 'walking' && <p className="text-xs text-slate-500 dark:text-slate-400">{t('map.walkNote')}</p>}

        {p.loading && <p className="text-sm font-medium text-brand-700 dark:text-brand-300">{t('map.finding')}</p>}
        {p.errorKey && (
          <div role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
            {t(p.errorKey)}
            {p.errorKey === 'map.routeFail' && (
              <button onClick={p.onRetry} className="ml-2 font-semibold underline">
                {t('common.retry')}
              </button>
            )}
          </div>
        )}
      </div>

      {p.routes.length > 1 && (
        <div className="mt-4">
          <span className="label">{t('map.routesFound')}</span>
          <ul className="space-y-2">
            {p.routes.map((s, i) => {
              const sel = i === p.selected;
              const lvl = safetyLevel(s.safety.score);
              return (
                <li key={i}>
                  <button
                    onClick={() => p.onSelect(i)}
                    aria-pressed={sel}
                    className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      sel
                        ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-ink-600 dark:hover:bg-ink-700'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-10 w-1.5 shrink-0 rounded-full"
                      style={{ background: routeColor(i, p.best, p.selected) }}
                    />
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white"
                      style={{ background: scoreColor(s.safety.score) }}
                    >
                      {num(s.safety.score)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                        {formatDuration(s.raw.durationS, t, num)} · {formatDistance(s.raw.distanceM, t, num)}
                        {i === p.best ? (
                          <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            {t('map.safest')}
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-ink-600 dark:text-slate-200">
                            {t('route.altRoute')}
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {t(`route.${lvl}`)}
                        {s.raw.summary ? ` · ${s.raw.summary}` : ''}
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
