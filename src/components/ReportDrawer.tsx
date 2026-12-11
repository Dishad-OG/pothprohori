'use client';

import { useState } from 'react';
import { HAZARD_TYPES, type HazardType } from '@/lib/hazards';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { HazardSticker } from './HazardSticker';

type Props = {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  /** mode "gps" posts immediately at the user's position; "map" asks the map for a tap. */
  onChoose: (type: HazardType, mode: 'gps' | 'map', note: string) => void;
};

export function ReportDrawer({ open, busy, onClose, onChoose }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<'gps' | 'map'>('gps');
  const [note, setNote] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t('hazard.title')}>
      <button aria-label={t('common.close')} className="absolute inset-0 animate-fadein bg-black/50" onClick={onClose} />
      <div className="card relative z-10 w-full max-w-lg animate-slideup rounded-b-none p-5 sm:rounded-b-2xl">
        <div className="mb-1 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{t('hazard.title')}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('hazard.subtitle')}</p>
          </div>
          <button onClick={onClose} className="btn-ghost !px-2.5 !py-1.5" aria-label={t('common.close')}>
            ✕
          </button>
        </div>

        <div className="mt-3">
          <span className="label">{t('hazard.where')}</span>
          <div className="grid grid-cols-2 gap-2">
            {(['gps', 'map'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  mode === m
                    ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
                    : 'border-slate-300 hover:bg-slate-100 dark:border-ink-600 dark:hover:bg-ink-700'
                }`}
              >
                {m === 'gps' ? '📍 ' + t('hazard.atMyGps') : '🗺️ ' + t('hazard.pickOnMap')}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3">
          <label className="label" htmlFor="hz-note">
            {t('hazard.noteLabel')}
          </label>
          <input
            id="hz-note"
            className="input"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('hazard.notePlaceholder')}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {HAZARD_TYPES.map((type) => (
            <button
              key={type}
              disabled={busy}
              onClick={() => {
                onChoose(type, mode, note.trim());
                setNote('');
              }}
              className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 p-2 text-center transition hover:border-brand-500 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50 dark:border-ink-600 dark:hover:bg-ink-700"
            >
              <HazardSticker type={type} size={58} />
              <span className="text-[12px] font-semibold leading-tight">{t(`hazard.${type}`)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
