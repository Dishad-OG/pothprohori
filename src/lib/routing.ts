import type { LatLng } from './geo';
import type { RawRoute, TravelMode } from './map/types';
import type { SafetyResult } from './safety';

const OSRM_BASE = 'https://router.project-osrm.org/route/v1';

export type ScoredRoute = {
  raw: RawRoute;
  safety: SafetyResult;
  factor: number; // congestion multiplier applied to free-flow time
  adjustedS: number; // seconds, incl. congestion and hazard delays
};

const WALK_MAX_MPS = 2.2; // ~8 km/h; anything faster is not a walking time

/**
 * Real road routing from the public OSRM server: /driving/ or /foot/ with alternatives, full
 * GeoJSON geometry and turn-by-turn steps. The public demo instance runs a single (car) profile and
 * ignores the profile name, so a "foot" duration that implies a driving speed is replaced with a
 * walking estimate (4.8 km/h) computed from the real road distance.
 */
export async function fetchRoutes(o: LatLng, d: LatLng, mode: TravelMode, signal?: AbortSignal): Promise<RawRoute[]> {
  const profile = mode === 'walking' ? 'foot' : 'driving';
  const url =
    `${OSRM_BASE}/${profile}/${o.lng},${o.lat};${d.lng},${d.lat}` +
    `?overview=full&geometries=geojson&alternatives=true&steps=true`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`osrm ${res.status}`);
  const data = await res.json();
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error('NO_ROUTE');

  return data.routes.map((r: any): RawRoute => {
    const legSteps: any[] = (r.legs ?? []).flatMap((l: any) => l.steps ?? []);
    const steps = legSteps.map((s) => ({
      type: s.maneuver?.type ?? 'turn',
      modifier: s.maneuver?.modifier,
      name: s.name ?? '',
      distanceM: s.distance ?? 0,
      exit: s.maneuver?.exit,
    }));
    const names: string[] = [];
    for (const s of legSteps) {
      if (s.name && !names.includes(s.name) && (s.distance ?? 0) > 400) names.push(s.name);
      if (names.length === 2) break;
    }
    let durationS: number = r.duration;
    if (mode === 'walking' && (!durationS || r.distance / durationS > WALK_MAX_MPS)) {
      durationS = (r.distance / 1000 / 4.8) * 3600;
    }
    return {
      path: r.geometry.coordinates.map((c: number[]) => ({ lat: c[1], lng: c[0] })),
      distanceM: r.distance,
      durationS,
      summary: names.join(' → '),
      steps,
    };
  });
}

/** Base (free-flow) travel time for the route, already specific to the travel mode. */
export function baseSeconds(r: RawRoute, _mode?: TravelMode): number {
  return r.durationS;
}

/**
 * Dhaka congestion multiplier on free-flow driving time, by Bangladesh local time
 * (morning 8-11 and evening 16-21 are the heaviest; Fridays are much lighter).
 */
export function trafficFactor(date: Date, mode: TravelMode): number {
  if (mode === 'walking') return 1;
  const bd = new Date(date.getTime() + 6 * 3600_000);
  const h = bd.getUTCHours() + bd.getUTCMinutes() / 60;
  let f = 1.25;
  if (h >= 8 && h < 11) f = 1.9;
  else if (h >= 11 && h < 16) f = 1.5;
  else if (h >= 16 && h < 21) f = 2.1;
  else if (h >= 21 && h < 23) f = 1.35;
  else if (h < 6) f = 1.1;
  if (bd.getUTCDay() === 5) f = 1 + (f - 1) * 0.55;
  return f;
}

/** Safest route wins; ties go to the faster one. */
export function bestIndexOf(list: { safety: { score: number }; adjustedS: number }[]): number {
  let best = 0;
  list.forEach((s, i) => {
    const b = list[best];
    if (s.safety.score > b.safety.score || (s.safety.score === b.safety.score && s.adjustedS < b.adjustedS)) best = i;
  });
  return best;
}

export type Suggestion = {
  id: string;
  label: string;
  sub?: string;
  icon?: string;
  p: LatLng;
  source: 'local' | 'osm';
};

const ICONS: Record<string, string> = {
  university: '🎓', college: '🎓', school: '🏫', kindergarten: '🏫',
  hospital: '🏥', clinic: '🏥', doctors: '🏥', pharmacy: '💊',
  marketplace: '🛍️', mall: '🛍️', supermarket: '🛍️', department_store: '🛍️',
  place_of_worship: '🕌', mosque: '🕌',
  bus_station: '🚌', bus_stop: '🚌', station: '🚉', railway: '🚉', aerodrome: '✈️', terminal: '✈️',
  restaurant: '🍽️', cafe: '☕', bank: '🏦', police: '👮', park: '🌳',
};

function iconFor(r: any): string {
  if (ICONS[r.type]) return ICONS[r.type];
  if (ICONS[r.addresstype]) return ICONS[r.addresstype];
  if (r.category === 'highway') return '🛣️';
  if (r.category === 'railway') return '🚉';
  if (r.category === 'aeroway') return '✈️';
  if (r.category === 'shop') return '🛍️';
  if (r.category === 'place') return '🏘️';
  return '📍';
}

/** Turns a Nominatim result into a primary place name plus area/district details. */
function toSuggestion(r: any): Suggestion {
  const a = r.address ?? {};
  const parts = String(r.display_name ?? '').split(',').map((x: string) => x.trim()).filter(Boolean);
  const primary: string = r.name || a.road || parts[0] || '';
  const detail = [
    a.road,
    a.neighbourhood,
    a.suburb,
    a.city_district,
    a.city || a.town || a.village || a.municipality,
    a.county || a.state_district,
    a.state,
  ]
    .filter((x: unknown): x is string => typeof x === 'string' && x !== primary)
    .filter((x, i, arr) => arr.indexOf(x) === i)
    .slice(0, 3);
  return {
    id: `osm-${r.place_id}`,
    label: primary,
    sub: (detail.length ? detail : parts.slice(1, 3)).join(', '),
    icon: iconFor(r),
    p: { lat: parseFloat(r.lat), lng: parseFloat(r.lon) },
    source: 'osm',
  };
}

/** Nominatim geocoding for all of Bangladesh, names in Bengali where OSM has them, otherwise English. Throws on failure. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const url =
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}` +
    `&countrycodes=bd&limit=8&addressdetails=1&accept-language=bn,en`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const data = (await res.json()) as any[];
  const seen = new Set<string>();
  return data
    .map(toSuggestion)
    .filter((s) => s.label && Number.isFinite(s.p.lat) && Number.isFinite(s.p.lng))
    .filter((s) => {
      const k = `${s.label}|${s.sub}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

export async function reverseName(p: LatLng): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&zoom=18&lat=${p.lat}&lon=${p.lng}&accept-language=bn,en`,
    );
    if (!res.ok) return null;
    const d = await res.json();
    const name = d?.name || d?.address?.road || String(d?.display_name ?? '').split(',')[0];
    return name || null;
  } catch {
    return null;
  }
}

/** Safest route in emerald, the currently selected alternative in amber, the rest in slate. */
export const ROUTE_COLOR = { best: '#10B981', alt: '#F59E0B', other: '#64748B' } as const;
export function routeColor(index: number, best: number, selected: number): string {
  if (index === best) return ROUTE_COLOR.best;
  return index === selected ? ROUTE_COLOR.alt : ROUTE_COLOR.other;
}
