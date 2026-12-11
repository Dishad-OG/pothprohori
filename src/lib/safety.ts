import { distanceToPathM, type LatLng } from './geo';
import { HAZARD_META, SEVERITY_FACTOR, type HazardDTO, type HazardType } from './hazards';

export const HAZARD_RADIUS_M = 120;

export type SafetyResult = {
  score: number; // 0-100, higher is safer
  hazardCount: number;
  delayMin: number; // extra minutes expected from hazards on the route
  byType: Partial<Record<HazardType, number>>;
};

export type SafetyLevel = 'safe' | 'caution' | 'risk';

export function safetyLevel(score: number): SafetyLevel {
  if (score >= 75) return 'safe';
  if (score >= 50) return 'caution';
  return 'risk';
}

export function scoreRoute(path: LatLng[], hazards: HazardDTO[]): SafetyResult {
  let penalty = 0;
  let bonus = 0;
  let delayMin = 0;
  let hazardCount = 0;
  const byType: Partial<Record<HazardType, number>> = {};

  for (const h of hazards) {
    if (h.status === 'DISMISSED' || h.status === 'RESOLVED') continue;
    const d = distanceToPathM({ lat: h.lat, lng: h.lng }, path);
    if (d > HAZARD_RADIUS_M) continue;

    const meta = HAZARD_META[h.type];
    const sev = SEVERITY_FACTOR[h.severity ?? 'MEDIUM'] ?? 1;
    const crowd = 1 + Math.min(h.confirmCount - 1, 5) * 0.12;
    const verified = h.status === 'VERIFIED' ? 1.3 : 1;
    const proximity = 1 - d / (HAZARD_RADIUS_M * 1.5);

    delayMin += meta.delayMin * sev;

    if (meta.weight >= 0) {
      penalty += meta.weight * sev * crowd * verified * proximity;
      hazardCount += 1;
      byType[h.type] = (byType[h.type] ?? 0) + 1;
    } else {
      bonus += -meta.weight * proximity;
    }
  }

  const score = Math.round(Math.max(0, Math.min(100, 100 - penalty + Math.min(bonus, 10))));
  return { score, hazardCount, delayMin: Math.round(delayMin), byType };
}

export function scoreColor(score: number): string {
  const l = safetyLevel(score);
  return l === 'safe' ? '#16a34a' : l === 'caution' ? '#d97706' : '#dc2626';
}
