'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LatLng } from '@/lib/geo';
import type { HazardDTO, HazardType } from '@/lib/hazards';
import { createLeafletEngine } from '@/lib/map/leaflet';
import type { ChoiceLabels, DrawnRoute, MapEngine } from '@/lib/map/types';

type Props = {
  hazards: HazardDTO[];
  dark: boolean;
  user?: LatLng | null;
  sos?: LatLng | null;
  live?: LatLng | null;
  liveFollow?: boolean;
  locked?: boolean;
  routes?: DrawnRoute[];
  fitKey?: number;
  start?: LatLng | null;
  dest?: LatLng | null;
  draft?: { p: LatLng; type: HazardType } | null;
  crosshair?: boolean;
  focus?: { p: LatLng; zoom?: number; nonce: number } | null;
  choice?: { p: LatLng; nonce: number } | null;
  choiceLabels?: ChoiceLabels;
  onMapClick?: (p: LatLng) => void;
  onHazardClick?: (id: string) => void;
  onEndpointDrag?: (which: 'start' | 'dest', p: LatLng) => void;
  onChoose?: (p: LatLng, which: 'start' | 'dest') => void;
  onUserPan?: () => void;
};

/** Leaflet map on free OpenStreetMap tiles (dark mode via a CSS filter). No API key, no watermark. */
export function MapView(props: Props) {
  const [version, setVersion] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MapEngine | null>(null);
  const latest = useRef(props);
  latest.current = props;

  const handlers = useCallback(
    () => ({
      onMapClick: (p: LatLng) => latest.current.onMapClick?.(p),
      onHazardClick: (id: string) => latest.current.onHazardClick?.(id),
      onEndpointDrag: (w: 'start' | 'dest', p: LatLng) => latest.current.onEndpointDrag?.(w, p),
      onChoose: (p: LatLng, w: 'start' | 'dest') => latest.current.onChoose?.(p, w),
      onUserPan: () => latest.current.onUserPan?.(),
    }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const el = containerRef.current;
    if (!el) return;
    createLeafletEngine(el, handlers, latest.current.dark, () => cancelled)
      .then((engine) => {
        if (cancelled) {
          engine.destroy();
          return;
        }
        engineRef.current = engine;
        setVersion((v) => v + 1);
      })
      .catch(() => {
        /* cancelled before the map was created */
      });
    const ro = new ResizeObserver(() => engineRef.current?.invalidate());
    ro.observe(el);
    return () => {
      cancelled = true;
      ro.disconnect();
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, [handlers]);

  const e = () => engineRef.current;
  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => void e()?.setHazards(props.hazards), [version, props.hazards]);
  useEffect(() => void e()?.setDark(props.dark), [version, props.dark]);
  useEffect(() => void e()?.setUser(props.user ?? null), [version, props.user]);
  useEffect(() => void e()?.setSos(props.sos ?? null), [version, props.sos]);
  useEffect(() => void e()?.setLive(props.live ?? null, !!props.liveFollow), [version, props.live, props.liveFollow]);
  useEffect(() => void e()?.setLocked(!!props.locked), [version, props.locked, props.start, props.dest]);
  useEffect(() => void e()?.drawRoutes(props.routes ?? [], props.fitKey ?? 0), [version, props.routes, props.fitKey]);
  useEffect(() => void e()?.setEndpoints(props.start ?? null, props.dest ?? null), [version, props.start, props.dest]);
  useEffect(() => void e()?.setDraft(props.draft?.p ?? null, props.draft?.type ?? null), [version, props.draft]);
  useEffect(() => void e()?.setCrosshair(!!props.crosshair), [version, props.crosshair]);
  useEffect(() => {
    if (props.focus) e()?.panTo(props.focus.p, props.focus.zoom);
  }, [version, props.focus]);
  useEffect(() => {
    if (props.choice && latest.current.choiceLabels) e()?.openChoice(props.choice.p, latest.current.choiceLabels);
    else e()?.closeChoice();
  }, [version, props.choice]);
  /* eslint-enable react-hooks/exhaustive-deps */

  return <div ref={containerRef} className="absolute inset-0 bg-slate-200 dark:bg-ink-900" />;
}
