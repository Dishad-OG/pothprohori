'use client';

import { formatDistance } from '@/lib/format';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatStopwatch } from '@/lib/journey';
import { safetyLevel, scoreColor, type SafetyResult } from '@/lib/safety';
import type { GpsState } from '@/lib/useJourney';
import type { HazardType } from '@/lib/hazards';

type Props = {
  elapsed: number;
  remainingM: number;
  remainingS: number;
  progress: number;
  arrived: boolean;
  offRoute: boolean;
  gps: GpsState;
  safety: SafetyResult | null;
  fallbackScore: number;
  hazardAhead: { type: HazardType; distM: number } | null;
  simulate: boolean;
  onSimulate: (v: boolean) => void;
  following: boolean;
  onFollow: () => void;
  onSos: () => void;
  onEnd: () => void;
};

export function JourneyHud(p: Props) {
  const { t, num } = useI18n();
  const score = p.safety ? p.safety.score : p.fallbackScore;
  const lvl = safetyLevel(score);
  const color = scoreColor(score);
  const minutes = p.arrived ? 0 : Math.max(1, Math.ceil(p.remainingS / 60));

  const gpsMsg =
    p.gps === 'denied'
      ? t('journey.gpsDenied')
      : p.gps === 'unavailable'
        ? t('journey.gpsUnavailable')
        : p.gps === 'waiting'
          ? t('journey.gpsWaiting')
          : null;

  return (
    <div
      className="card pointer-events-auto w-full max-w-xl animate-slideup p-3 shadow-2xl sm:p-4"
      role="region"
      aria-label={t('journey.navigating')}
    >
      {/* Stopwatch, ETA, distance */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('journey.elapsed')}
          </div>
          <div className="text-xl font-extrabold tabular-nums leading-[1.4] sm:text-2xl" aria-live="off">
            {formatStopwatch(p.elapsed, num)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('journey.eta')}
          </div>
          <div className="text-xl font-extrabold leading-[1.4] text-brand-700 dark:text-brand-300 sm:text-2xl">
            {num(minutes)} <span className="text-sm font-bold">{t('journey.minUnit')}</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('journey.remaining')}
          </div>
          <div className="text-xl font-extrabold leading-[1.4] sm:text-2xl">{formatDistance(p.remainingM, t, num)}</div>
        </div>
      </div>

      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-ink-700"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p.progress * 100)}
      >
        <div className="h-full rounded-full bg-brand-600 transition-all duration-700" style={{ width: `${p.progress * 100}%` }} />
      </div>

      {/* Status chips */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold leading-[1.4] text-white"
          style={{ background: color }}
        >
          {lvl === 'safe' ? '🛡️' : lvl === 'caution' ? '⚠️' : '🚨'} {t('journey.safetyNow')}: {t(`route.${lvl}`)} · {num(score)}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold leading-[1.4] dark:bg-ink-700">
          <span
            className={`h-2 w-2 rounded-full ${p.gps === 'live' || p.gps === 'simulated' ? 'bg-[#00D2FF]' : 'bg-amber-500'}`}
            aria-hidden="true"
          />
          {p.gps === 'simulated' ? t('journey.simulating') : p.gps === 'live' ? t('journey.gpsLive') : t('journey.gpsWaiting')}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={p.simulate}
          onClick={() => p.onSimulate(!p.simulate)}
          className={`rounded-full border px-2.5 py-1 text-xs font-semibold leading-[1.4] ${
            p.simulate
              ? 'border-[#00D2FF] bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200'
              : 'border-slate-300 text-slate-600 dark:border-ink-600 dark:text-slate-300'
          }`}
        >
          ▶ {t('journey.simulate')}
        </button>
        {!p.following && (
          <button
            type="button"
            onClick={p.onFollow}
            className="rounded-full border border-slate-300 px-2.5 py-1 text-xs font-semibold leading-[1.4] dark:border-ink-600"
          >
            ◎ {t('journey.recenter')}
          </button>
        )}
      </div>

      {p.hazardAhead && !p.arrived && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold leading-[1.4] text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          ⚠️{' '}
          {t('journey.hazardAhead', {
            name: t(`hazard.${p.hazardAhead.type}`),
            d: formatDistance(p.hazardAhead.distM, t, num),
          })}
        </p>
      )}
      {p.offRoute && !p.arrived && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold leading-[1.4] text-red-700 dark:bg-red-950 dark:text-red-200">
          {t('journey.offRoute')}
        </p>
      )}
      {gpsMsg && p.gps !== 'waiting' && (
        <p role="alert" className="mt-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs leading-[1.4] dark:bg-ink-700">
          {gpsMsg}
        </p>
      )}
      {p.arrived && (
        <p role="status" className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm font-bold leading-[1.4] text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">
          ✅ {t('journey.arrived')}
        </p>
      )}

      <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
        <button
          type="button"
          onClick={p.onSos}
          className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-extrabold text-white shadow hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
        >
          🆘 {t('journey.sosBtn')}
        </button>
        <button type="button" onClick={p.onEnd} className="btn-ghost !py-2.5 font-bold leading-[1.4]">
          ■ {t('journey.end')}
        </button>
      </div>
    </div>
  );
}
