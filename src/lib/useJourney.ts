'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { distanceToPathM, haversineM, type LatLng } from './geo';
import type { HazardDTO, HazardType } from './hazards';
import {
  ARRIVE_RADIUS_M,
  OFF_ROUTE_M,
  buildProfile,
  pointAt,
  project,
  simulateSpeed,
  sliceFrom,
} from './journey';
import { HAZARD_RADIUS_M, scoreRoute } from './safety';

export type GpsState = 'waiting' | 'live' | 'denied' | 'unavailable' | 'simulated';

type Input = {
  active: boolean;
  path: LatLng[];
  totalS: number; // traffic- and hazard-adjusted trip time for the whole route
  simulate: boolean;
  hazards: HazardDTO[];
};

export function useJourney({ active, path, totalS, simulate, hazards }: Input) {
  const prof = useMemo(() => buildProfile(path), [path]);
  const [pos, setPos] = useState<LatLng | null>(null);
  const [gps, setGps] = useState<GpsState>('waiting');
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const arrivedRef = useRef(false);
  const alongRef = useRef(0);

  const proj = useMemo(() => (pos ? project(path, prof, pos) : null), [pos, path, prof]);
  const along = proj?.along ?? 0;
  alongRef.current = along;
  const remainingM = Math.max(0, prof.total - along);
  const arrived = active && !!proj && (remainingM <= ARRIVE_RADIUS_M || (pos && haversineM(pos, path[path.length - 1]) <= ARRIVE_RADIUS_M));
  arrivedRef.current = !!arrived;

  // Reset everything when a journey starts or ends.
  useEffect(() => {
    setPos(null);
    setElapsed(0);
    setGps(simulate ? 'simulated' : 'waiting');
    arrivedRef.current = false;
    if (active) startedAt.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Stopwatch: counts up every second until arrival.
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (!arrivedRef.current) setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  // Real GPS.
  useEffect(() => {
    if (!active || simulate) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGps('unavailable');
      return;
    }
    setGps('waiting');
    const id = navigator.geolocation.watchPosition(
      (g) => {
        setGps('live');
        setPos({ lat: g.coords.latitude, lng: g.coords.longitude });
      },
      (err) => setGps(err.code === 1 ? 'denied' : err.code === 2 ? 'unavailable' : 'waiting'),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [active, simulate]);

  // Simulated movement along the route (desktop testing).
  useEffect(() => {
    if (!active || !simulate || path.length < 2) return;
    setGps('simulated');
    let d = alongRef.current;
    setPos(pointAt(path, prof, d));
    const speed = simulateSpeed(prof.total);
    const id = window.setInterval(() => {
      if (arrivedRef.current) return;
      d = Math.min(prof.total, d + speed);
      setPos(pointAt(path, prof, d));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active, simulate, path, prof]);

  const remainingS = prof.total > 0 ? (totalS * remainingM) / prof.total : totalS;
  const progress = prof.total > 0 ? Math.min(1, along / prof.total) : 0;
  const offRoute = !!proj && proj.off > OFF_ROUTE_M && gps === 'live';

  // Safety of the road still ahead, refreshed every ~100 m rather than on every fix.
  const bucket = Math.floor(along / 100);
  const ahead = useMemo(
    () => (active ? sliceFrom(path, prof, bucket * 100) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, path, prof, bucket],
  );
  const safety = useMemo(() => (ahead.length > 1 ? scoreRoute(ahead, hazards) : null), [ahead, hazards]);

  const hazardAhead = useMemo((): { type: HazardType; distM: number } | null => {
    if (!pos || ahead.length < 2) return null;
    let best: { type: HazardType; distM: number } | null = null;
    for (const h of hazards) {
      if (h.status === 'DISMISSED' || h.status === 'RESOLVED' || h.type === 'POLICE') continue;
      const hp = { lat: h.lat, lng: h.lng };
      if (distanceToPathM(hp, ahead) > HAZARD_RADIUS_M) continue;
      const d = haversineM(pos, hp);
      if (d <= 500 && (!best || d < best.distM)) best = { type: h.type, distM: d };
    }
    return best;
  }, [pos, ahead, hazards]);

  return { pos, gps, elapsed, remainingM, remainingS, progress, arrived: !!arrived, offRoute, safety, hazardAhead };
}
