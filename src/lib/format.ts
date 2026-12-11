import type { Lang } from './i18n/dictionary';

type T = (key: string, vars?: Record<string, string | number>) => string;
type Num = (n: number | string) => string;

/** "28 mins" / "২৮ মিনিট", "1 hr 15 mins" / "১ ঘণ্টা ১৫ মিনিট". */
export function formatDuration(sec: number, t: T, num: Num): string {
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 60) return `${num(m)} ${t(m === 1 ? 'dur.min' : 'dur.mins')}`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  const hs = `${num(h)} ${t(h === 1 ? 'dur.hr' : 'dur.hrs')}`;
  return r ? `${hs} ${num(r)} ${t(r === 1 ? 'dur.min' : 'dur.mins')}` : hs;
}

export function formatDistance(meters: number, t: T, num: Num): string {
  if (meters < 1000) return `${num(Math.max(10, Math.round(meters / 10) * 10))} ${t('common.m')}`;
  return `${num((meters / 1000).toFixed(1))} ${t('common.km')}`;
}

/** Bangladesh clock time: "5:15 PM" / "বিকাল ৫:১৫ মিনিটে". */
export function formatClock(date: Date, lang: Lang, num: Num): string {
  const bd = new Date(date.getTime() + 6 * 3600_000);
  const H = bd.getUTCHours();
  const M = bd.getUTCMinutes();
  const h12 = H % 12 || 12;
  const mm = String(M).padStart(2, '0');
  if (lang === 'en') return `${h12}:${mm} ${H < 12 ? 'AM' : 'PM'}`;
  const period = H < 4 ? 'রাত' : H < 6 ? 'ভোর' : H < 12 ? 'সকাল' : H < 15 ? 'দুপুর' : H < 18 ? 'বিকাল' : H < 20 ? 'সন্ধ্যা' : 'রাত';
  return `${period} ${num(h12)}:${num(mm)} মিনিটে`;
}
