import { NEIGHBORHOODS, haversineM, type LatLng } from './geo';
import type { Suggestion } from './routing';

type Place = { id: string; en: string; bn: string; lat: number; lng: number };

const BN = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const bnNum = (n: number) => String(n).replace(/\d/g, (d) => BN[Number(d)]);

// Approximate section centres for Mirpur 1-14. Users can drag the pin to fine-tune.
const MIRPUR: [number, number, number][] = [
  [1, 23.7956, 90.3537],
  [2, 23.8042, 90.3633],
  [3, 23.8002, 90.359],
  [4, 23.8027, 90.356],
  [5, 23.811, 90.356],
  [6, 23.8133, 90.3595],
  [7, 23.817, 90.3615],
  [8, 23.82, 90.356],
  [9, 23.811, 90.365],
  [10, 23.8069, 90.3687],
  [11, 23.8189, 90.3659],
  [12, 23.828, 90.364],
  [13, 23.822, 90.382],
  [14, 23.8035, 90.3855],
];

const LANDMARKS: Place[] = [
  { id: 'kawran', en: 'Kawran Bazar', bn: 'কারওয়ান বাজার', lat: 23.7513, lng: 90.3935 },
  { id: 'mohakhali', en: 'Mohakhali', bn: 'মহাখালী', lat: 23.7782, lng: 90.4005 },
  { id: 'jfp', en: 'Jamuna Future Park', bn: 'যমুনা ফিউচার পার্ক', lat: 23.813, lng: 90.424 },
  { id: 'hsia', en: 'Hazrat Shahjalal Airport', bn: 'হযরত শাহজালাল বিমানবন্দর', lat: 23.8433, lng: 90.3978 },
  { id: 'kamalapur', en: 'Kamalapur Railway Station', bn: 'কমলাপুর রেলওয়ে স্টেশন', lat: 23.7326, lng: 90.4261 },
  { id: 'gabtoli', en: 'Gabtoli', bn: 'গাবতলী', lat: 23.7786, lng: 90.3447 },
  { id: 'sadarghat', en: 'Sadarghat', bn: 'সদরঘাট', lat: 23.706, lng: 90.407 },
  { id: 'newmarket', en: 'New Market', bn: 'নিউ মার্কেট', lat: 23.7339, lng: 90.3846 },
  { id: 'du', en: 'Dhaka University', bn: 'ঢাকা বিশ্ববিদ্যালয়', lat: 23.7316, lng: 90.3965 },
  { id: 'lalbagh', en: 'Lalbagh Fort', bn: 'লালবাগ কেল্লা', lat: 23.7188, lng: 90.388 },
  { id: 'ahsan', en: 'Ahsan Manzil', bn: 'আহসান মঞ্জিল', lat: 23.7086, lng: 90.4059 },
  { id: 'sangsad', en: 'Jatiya Sangsad Bhaban', bn: 'জাতীয় সংসদ ভবন', lat: 23.7625, lng: 90.3783 },
  { id: 'baridhara', en: 'Baridhara', bn: 'বারিধারা', lat: 23.804, lng: 90.422 },
  { id: 'khilkhet', en: 'Khilkhet', bn: 'খিলক্ষেত', lat: 23.829, lng: 90.422 },
  { id: 'rampura', en: 'Rampura', bn: 'রামপুরা', lat: 23.761, lng: 90.425 },
  { id: 'gulistan', en: 'Gulistan', bn: 'গুলিস্তান', lat: 23.724, lng: 90.412 },
  { id: 'sciencelab', en: 'Science Lab', bn: 'সায়েন্স ল্যাব', lat: 23.7392, lng: 90.3836 },
  { id: 'bcity', en: 'Bashundhara City', bn: 'বসুন্ধরা সিটি', lat: 23.7512, lng: 90.391 },
];

const PLACES: Place[] = [
  ...NEIGHBORHOODS.map((n) => ({ id: n.id, en: n.en, bn: n.bn, lat: n.lat, lng: n.lng })),
  ...MIRPUR.map(([n, lat, lng]) => ({ id: `mirpur-${n}`, en: `Mirpur ${n}`, bn: `মিরপুর ${bnNum(n)}`, lat, lng })),
  ...LANDMARKS,
];

/** Instant, offline suggestions for major Dhaka areas and landmarks. */
export function localSuggest(q: string, lang: 'bn' | 'en', limit = 6): Suggestion[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const scored: { pl: Place; rank: number }[] = [];
  for (const pl of PLACES) {
    const en = pl.en.toLowerCase();
    let rank = -1;
    if (en === s || pl.bn === q.trim()) rank = 0;
    else if (en.startsWith(s) || pl.bn.startsWith(q.trim())) rank = 1;
    else if (en.includes(s) || pl.bn.includes(q.trim())) rank = 2;
    if (rank >= 0) scored.push({ pl, rank });
  }
  scored.sort((a, b) => a.rank - b.rank || a.pl.en.localeCompare(b.pl.en, undefined, { numeric: true }));
  return scored.slice(0, limit).map(({ pl }) => ({
    id: `local-${pl.id}`,
    label: lang === 'bn' ? pl.bn : pl.en,
    sub: lang === 'bn' ? pl.en : pl.bn,
    p: { lat: pl.lat, lng: pl.lng },
    icon: '📍',
    source: 'local' as const,
  }));
}

export function nearestArea(p: LatLng, lang: 'bn' | 'en'): string {
  let best = NEIGHBORHOODS[0];
  let bd = Infinity;
  for (const n of NEIGHBORHOODS) {
    const d = haversineM(p, { lat: n.lat, lng: n.lng });
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return lang === 'bn' ? best.bn : best.en;
}

/** Quick-pick shortcuts shown when a search box is focused and empty. */
export function popularSuggest(lang: 'bn' | 'en'): Suggestion[] {
  return NEIGHBORHOODS.slice(0, 8).map((n) => ({
    id: `popular-${n.id}`,
    label: lang === 'bn' ? n.bn : n.en,
    sub: lang === 'bn' ? n.en : n.bn,
    icon: '⭐',
    p: { lat: n.lat, lng: n.lng },
    source: 'local' as const,
  }));
}
