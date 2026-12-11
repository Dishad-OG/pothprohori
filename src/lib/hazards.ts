export const HAZARD_TYPES = ['SNATCHER', 'POLICE', 'WATERLOGGING', 'BROKEN_ROAD', 'ENCROACHMENT'] as const;
export type HazardType = (typeof HAZARD_TYPES)[number];

export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type Severity = (typeof SEVERITIES)[number];
export const SEVERITY_FACTOR: Record<Severity, number> = { LOW: 0.7, MEDIUM: 1, HIGH: 1.4 };

export type HazardDTO = {
  id: string;
  type: HazardType;
  lat: number;
  lng: number;
  note: string | null;
  severity: Severity;
  status: string;
  confirmCount: number;
  resolveCount: number;
  createdAt: string;
  myVotes?: string[];
};

export const HAZARD_META: Record<
  HazardType,
  { color: string; weight: number; delayMin: number; ttlHours: number }
> = {
  SNATCHER: { color: '#ef4444', weight: 25, delayMin: 0, ttlHours: 12 },
  POLICE: { color: '#3b82f6', weight: -6, delayMin: 2, ttlHours: 8 },
  WATERLOGGING: { color: '#06b6d4', weight: 15, delayMin: 5, ttlHours: 24 },
  BROKEN_ROAD: { color: '#f97316', weight: 10, delayMin: 2, ttlHours: 72 },
  ENCROACHMENT: { color: '#a855f7', weight: 6, delayMin: 1, ttlHours: 72 },
};

export function isHazardType(v: unknown): v is HazardType {
  return typeof v === 'string' && (HAZARD_TYPES as readonly string[]).includes(v);
}

export function isSeverity(v: unknown): v is Severity {
  return typeof v === 'string' && (SEVERITIES as readonly string[]).includes(v);
}

const glyphs: Record<HazardType, string> = {
  // hooded figure with alert mark
  SNATCHER: `
    <path d="M32 16c-6 0-10 4.5-10 10 0 3 1.3 5.4 3.2 7.2C20.6 35.6 17 40 17 46h30c0-6-3.6-10.4-8.2-12.8C40.7 31.4 42 29 42 26c0-5.500-4-10-10-10z" fill="#fff"/>
    <ellipse cx="32" cy="28" rx="5.5" ry="4.5" fill="#7f1d1d"/>
    <rect x="30.8" y="8" width="2.4" height="6" rx="1.2" fill="#fff"/>`,
  // shield with star
  POLICE: `
    <path d="M32 12l15 5v11c0 9.500-6.200 16.400-15 20-8.800-3.600-15-10.500-15-20V17z" fill="#fff"/>
    <path d="M32 21l2.700 5.500 6 .9-4.400 4.200 1 6-5.300-2.900-5.300 2.900 1-6-4.400-4.200 6-.9z" fill="#1d4ed8"/>`,
  // droplet with waves
  WATERLOGGING: `
    <path d="M32 11c5.500 8 10 12.800 10 18a10 10 0 0 1-20 0c0-5.200 4.500-10 10-18z" fill="#fff"/>
    <path d="M14 46c4 0 4-3 8-3s4 3 8 3 4-3 8-3 4 3 8 3 4-3 8-3" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  // road with crack
  BROKEN_ROAD: `
    <path d="M20 50L27 14h10l7 36z" fill="#fff"/>
    <path d="M32 18l-3 8 5 3-4 8 4 3-2 8" stroke="#c2410c" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
  // stall on footpath
  ENCROACHMENT: `
    <path d="M14 26l4-9h28l4 9z" fill="#fff"/>
    <rect x="17" y="26" width="30" height="3" fill="#fff" opacity=".7"/>
    <rect x="19" y="29" width="3" height="16" fill="#fff"/><rect x="42" y="29" width="3" height="16" fill="#fff"/>
    <rect x="12" y="45" width="40" height="5" rx="2" fill="#fff"/>`,
};

/**
 * Animated SVG sticker as a string, so the same artwork is used in the React UI
 * and Leaflet divIcons. Animation classes live in globals.css.
 */
export function stickerSvg(type: HazardType, size = 48): string {
  const c = HAZARD_META[type].color;
  return `<svg class="ph-sticker" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle class="ph-ring" cx="32" cy="32" r="22" fill="none" stroke="${c}" stroke-width="3"/>
    <circle class="ph-ring ph-ring-2" cx="32" cy="32" r="22" fill="none" stroke="${c}" stroke-width="2"/>
    <g class="ph-bounce">
      <circle class="ph-glow" cx="32" cy="32" r="24" fill="${c}"/>
      <circle cx="32" cy="32" r="24" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
      ${glyphs[type]}
    </g>
  </svg>`;
}
