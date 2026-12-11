import { haversineM, type LatLng } from './geo';

/** Cumulative distance along a polyline, used to project a GPS fix onto the route. */
export type PathProfile = { cum: number[]; total: number };

export function buildProfile(path: LatLng[]): PathProfile {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + haversineM(path[i - 1], path[i]));
  return { cum, total: cum[cum.length - 1] ?? 0 };
}

export type Projection = { along: number; off: number; point: LatLng };

/** Nearest point of the route to `p`: distance travelled along it, and how far `p` is from it. */
export function project(path: LatLng[], prof: PathProfile, p: LatLng): Projection {
  if (path.length === 0) return { along: 0, off: Infinity, point: p };
  if (path.length === 1) return { along: 0, off: haversineM(p, path[0]), point: path[0] };
  const kLat = 111320;
  const kLng = 111320 * Math.cos((p.lat * Math.PI) / 180);
  let best = { d: Infinity, along: 0, point: path[0] };
  for (let i = 0; i < path.length - 1; i++) {
    const ax = (path[i].lng - p.lng) * kLng;
    const ay = (path[i].lat - p.lat) * kLat;
    const bx = (path[i + 1].lng - p.lng) * kLng;
    const by = (path[i + 1].lat - p.lat) * kLat;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : (-ax * dx - ay * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best.d) {
      const seg = prof.cum[i + 1] - prof.cum[i];
      best = {
        d,
        along: prof.cum[i] + t * seg,
        point: {
          lat: path[i].lat + (path[i + 1].lat - path[i].lat) * t,
          lng: path[i].lng + (path[i + 1].lng - path[i].lng) * t,
        },
      };
    }
  }
  return { along: best.along, off: best.d, point: best.point };
}

/** The point `along` metres from the start of the route. */
export function pointAt(path: LatLng[], prof: PathProfile, along: number): LatLng {
  if (path.length === 0) return { lat: 0, lng: 0 };
  if (along <= 0) return path[0];
  if (along >= prof.total) return path[path.length - 1];
  let i = 1;
  while (i < prof.cum.length - 1 && prof.cum[i] < along) i++;
  const seg = prof.cum[i] - prof.cum[i - 1] || 1;
  const t = (along - prof.cum[i - 1]) / seg;
  return {
    lat: path[i - 1].lat + (path[i].lat - path[i - 1].lat) * t,
    lng: path[i - 1].lng + (path[i].lng - path[i - 1].lng) * t,
  };
}

/** The part of the route still ahead of the traveller. */
export function sliceFrom(path: LatLng[], prof: PathProfile, along: number): LatLng[] {
  const head = pointAt(path, prof, along);
  const rest = path.filter((_, i) => prof.cum[i] > along);
  return [head, ...rest];
}

/** Metres advanced per second in Simulate Movement: a full trip takes about three minutes. */
export function simulateSpeed(totalM: number): number {
  return Math.max(25, totalM / 180);
}

/** 00:00:00, with Bangla digits when `num` converts them. */
export function formatStopwatch(totalSec: number, num: (n: number | string) => string = String): string {
  const s = Math.max(0, Math.floor(totalSec));
  const pad = (n: number) => num(String(n).padStart(2, '0'));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export const ARRIVE_RADIUS_M = 30;
export const OFF_ROUTE_M = 150;
