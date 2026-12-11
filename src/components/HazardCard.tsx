'use client';

import type { HazardDTO } from '@/lib/hazards';
import { HAZARD_META } from '@/lib/hazards';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { ageParts } from '@/lib/time';
import { HazardSticker } from './HazardSticker';

type Props = {
  hazard: HazardDTO;
  signedIn: boolean;
  onClose: () => void;
  onVote: (id: string, action: 'confirm' | 'resolve') => void;
};

export function HazardCard({ hazard, signedIn, onClose, onVote }: Props) {
  const { t, num } = useI18n();
  const mine = hazard.myVotes ?? [];
  const age = ageParts(hazard.createdAt);
  const ageText =
    age.unit === 'now'
      ? t('common.justNow')
      : `${num(age.value)} ${age.unit === 'min' ? t('common.minutes') : age.unit === 'h' ? t('common.hours') : t('common.days')} ${t('common.ago')}`;

  return (
    <div className="card pointer-events-auto w-full max-w-md animate-slideup p-4 shadow-xl">
      <div className="flex items-start gap-3">
        <HazardSticker type={hazard.type} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-base font-bold" style={{ color: HAZARD_META[hazard.type].color }}>
              {t(`hazard.${hazard.type}`)}
            </h3>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-ink-600 dark:text-slate-200">
              {t(`sev.${hazard.severity ?? 'MEDIUM'}`)}
            </span>
            {hazard.status === 'VERIFIED' && (
              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                ✓ {t('hazard.verified')}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('hazard.reportedAgo')} {ageText}
          </p>
          {hazard.note && <p className="mt-1 break-words text-sm">{hazard.note}</p>}
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            👍 {num(hazard.confirmCount)} {t('hazard.confirmations')} · ✅ {num(hazard.resolveCount)}{' '}
            {t('hazard.resolves')}
          </p>
        </div>
        <button onClick={onClose} aria-label={t('common.close')} className="btn-ghost !px-2 !py-1">
          ✕
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          disabled={!signedIn || mine.includes('CONFIRM')}
          onClick={() => onVote(hazard.id, 'confirm')}
          className="btn-primary"
        >
          {mine.includes('CONFIRM') ? t('hazard.confirmed') : '👍 ' + t('hazard.confirm')}
        </button>
        <button
          disabled={!signedIn || mine.includes('RESOLVE')}
          onClick={() => onVote(hazard.id, 'resolve')}
          className="btn-ghost"
        >
          {mine.includes('RESOLVE') ? t('hazard.resolvedVoted') : '✅ ' + t('hazard.resolve')}
        </button>
      </div>
      {!signedIn && (
        <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">{t('map.signInToReport')}</p>
      )}
    </div>
  );
}
