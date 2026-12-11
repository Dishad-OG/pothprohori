'use client';

import { useState } from 'react';
import { formatClock, formatDistance, formatDuration } from '@/lib/format';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { ScoredRoute } from '@/lib/routing';
import { safetyLevel, scoreColor } from '@/lib/safety';
import { stepText } from '@/lib/steps';

export function RouteSummary({ route, now, onStart }: { route: ScoredRoute; now: Date; onStart?: () => void }) {
  const { t, lang, num } = useI18n();
  const [showSteps, setShowSteps] = useState(false);

  const arrive = new Date(now.getTime() + route.adjustedS * 1000);
  const lvl = safetyLevel(route.safety.score);
  const color = scoreColor(route.safety.score);

  return (
    <div className="card pointer-events-auto w-full max-w-xl animate-slideup p-4 shadow-2xl" aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('route.travelTime')}
          </div>
          <div className="text-3xl font-extrabold leading-tight text-brand-700 dark:text-brand-300">
            {formatDuration(route.adjustedS, t, num)}
          </div>
          <div className="mt-0.5 text-sm font-semibold">
            🕒 {t('route.arriveBy', { time: formatClock(arrive, lang, num) })}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('route.distance')}
          </div>
          <div className="text-xl font-bold">{formatDistance(route.raw.distanceM, t, num)}</div>
          <span
            className="mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-white"
            style={{ background: color }}
          >
            {lvl === 'safe' ? '🛡️' : lvl === 'caution' ? '⚠️' : '🚨'} {t(`route.${lvl}`)} · {num(route.safety.score)}
          </span>
        </div>
      </div>

      <div className="mt-2 space-y-0.5 text-xs text-slate-500 dark:text-slate-400">
        <p>{t('route.baseTime', { time: formatDuration(route.raw.durationS, t, num) })}</p>
        {route.factor > 1.01 && <p>{t('route.trafficNote', { f: num(route.factor.toFixed(1)) })}</p>}
        {route.safety.delayMin > 0 && <p>{t('route.hazardNote', { n: num(route.safety.delayMin) })}</p>}
        <p>
          {route.safety.hazardCount === 0
            ? t('map.noHazards')
            : `${num(route.safety.hazardCount)} ${t('map.hazardsOnRoute')}`}
        </p>
      </div>

      {onStart && (
        <button
          type="button"
          onClick={onStart}
          className="btn-primary mt-3 w-full !py-3 text-base font-extrabold leading-[1.4]"
        >
          ▶ {t('journey.start')}
        </button>
      )}

      {route.raw.steps.length > 0 && (
        <div className="mt-2">
          <button onClick={() => setShowSteps((v) => !v)} className="text-sm font-semibold text-brand-700 underline dark:text-brand-300">
            {showSteps ? '▾' : '▸'} {t('route.steps')}
          </button>
          {showSteps && (
            <ol className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1 text-sm scrollbar-thin">
              {route.raw.steps.map((s, i) => (
                <li key={i} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-ink-900">
                  <span>{stepText(s, t, num)}</span>
                  {s.distanceM > 0 && (
                    <span className="shrink-0 text-xs text-slate-500">{formatDistance(s.distanceM, t, num)}</span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
