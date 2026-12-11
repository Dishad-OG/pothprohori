import type { RawStep } from './map/types';

type T = (key: string, vars?: Record<string, string | number>) => string;

const MODIFIER_KEY: Record<string, string> = {
  left: 'step.left',
  right: 'step.right',
  'slight left': 'step.slightLeft',
  'slight right': 'step.slightRight',
  'sharp left': 'step.sharpLeft',
  'sharp right': 'step.sharpRight',
  uturn: 'step.uturn',
};

export function stepText(s: RawStep, t: T, num: (n: number | string) => string): string {
  const road = s.name || t('step.road');
  if (s.type === 'depart') return t('step.depart', { road });
  if (s.type === 'arrive') return t('step.arrive');
  if (s.type === 'roundabout' || s.type === 'rotary' || s.type === 'exit roundabout' || s.type === 'exit rotary') {
    return t('step.roundabout', { n: num(s.exit ?? 1), road });
  }
  const key = s.modifier ? MODIFIER_KEY[s.modifier] : undefined;
  return t(key ?? 'step.continue', { road });
}
