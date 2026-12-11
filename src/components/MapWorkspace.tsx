'use client';

import Link from 'next/link';
import { useTheme } from 'next-themes';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LatLng } from '@/lib/geo';
import { getPosition } from '@/lib/geolocation';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { TravelMode } from '@/lib/map/types';
import {
  baseSeconds,
  bestIndexOf,
  fetchRoutes,
  reverseName,
  routeColor,
  trafficFactor,
  type ScoredRoute,
} from '@/lib/routing';
import { scoreRoute } from '@/lib/safety';
import { useJourney } from '@/lib/useJourney';
import { useHazards } from '@/lib/useHazards';
import { HazardCard } from './HazardCard';
import { JourneyHud } from './JourneyHud';
import { useApp } from './AppState';
import { MapView } from './MapView';
import { RoutePlanner } from './RoutePlanner';
import { RouteSummary } from './RouteSummary';

type Point = { p: LatLng; label: string };

export function MapWorkspace() {
  const { t } = useI18n();
  const app = useApp();
  const { resolvedTheme } = useTheme();
  const { hazards, vote, signedIn } = useHazards();

  const [dark, setDark] = useState(false);
  useEffect(() => setDark(resolvedTheme === 'dark'), [resolvedTheme]);

  const [start, setStart] = useState<Point | null>(null);
  const [dest, setDest] = useState<Point | null>(null);
  const [startText, setStartText] = useState('');
  const [destText, setDestText] = useState('');
  const [mode, setMode] = useState<TravelMode>('driving');
  const [raw, setRaw] = useState<Awaited<ReturnType<typeof fetchRoutes>>>([]);
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState(0);
  const [fitKey, setFitKey] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [panelOpen, setPanelOpen] = useState(true);
  const [choice, setChoice] = useState<{ p: LatLng; nonce: number } | null>(null);
  const [user, setUser] = useState<LatLng | null>(null);
  const [focus, setFocus] = useState<{ p: LatLng; zoom?: number; nonce: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [navRoute, setNavRoute] = useState<ScoredRoute | null>(null);
  const [simulate, setSimulate] = useState(false);
  const [following, setFollowing] = useState(true);
  const navigating = navRoute !== null;

  const hazardsRef = useRef(hazards);
  hazardsRef.current = hazards;
  const startRef = useRef(start);
  startRef.current = start;
  const destRef = useRef(dest);
  destRef.current = dest;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const flyTo = useCallback((p: LatLng, zoom?: number) => setFocus({ p, zoom, nonce: Date.now() }), []);

  // Follow an active SOS on the map.
  useEffect(() => {
    if (app.sosLoc) flyTo(app.sosLoc, 16);
  }, [app.sosLoc, flyTo]);

  const setPoint = useCallback((which: 'start' | 'dest', pt: Point) => {
    if (which === 'start') {
      setStart(pt);
      setStartText(pt.label);
    } else {
      setDest(pt);
      setDestText(pt.label);
    }
  }, []);

  /** A pin placed or dragged on the map: set it instantly, then look up a readable name. */
  const placePin = useCallback(
    async (which: 'start' | 'dest', p: LatLng) => {
      setPoint(which, { p, label: t('map.droppedPin') });
      const name = await reverseName(p);
      const cur = which === 'start' ? startRef.current : destRef.current;
      if (name && cur && cur.p === p) setPoint(which, { p, label: name });
    },
    [setPoint, t],
  );

  const locate = useCallback(
    async (which: 'start' | 'dest') => {
      try {
        app.toast(t('map.locating'));
        const fix = await getPosition(10000);
        const p = { lat: fix.lat, lng: fix.lng };
        setUser(p);
        app.setLastKnown(p);
        setPoint(which, { p, label: t('map.myLocation') });
        flyTo(p, 15);
      } catch {
        app.toast(t('map.locationDenied'));
      }
    },
    [app, flyTo, setPoint, t],
  );

  // Fetch OSRM routes whenever both endpoints are set (search, map click or pin drag).
  const key =
    start && dest
      ? `${mode}|${start.p.lat.toFixed(5)},${start.p.lng.toFixed(5)}|${dest.p.lat.toFixed(5)},${dest.p.lng.toFixed(5)}`
      : '';
  useEffect(() => {
    const s = startRef.current;
    const d = destRef.current;
    if (!key || !s || !d) {
      setRaw([]);
      setErrorKey(null);
      setLoading(false);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    setErrorKey(null);
    const timer = window.setTimeout(async () => {
      try {
        const routes = await fetchRoutes(s.p, d.p, modeRef.current, ac.signal);
        if (ac.signal.aborted) return;
        const nowD = new Date();
        const pre = routes.map((r) => {
          const safety = scoreRoute(r.path, hazardsRef.current);
          return { safety, adjustedS: baseSeconds(r, modeRef.current) * trafficFactor(nowD, modeRef.current) + safety.delayMin * 60 };
        });
        setRaw(routes);
        setSelected(bestIndexOf(pre));
        setFitKey((k) => k + 1);
        if (window.innerWidth < 640) setPanelOpen(false);
      } catch (err) {
        if (ac.signal.aborted) return;
        setRaw([]);
        setErrorKey((err as Error).message === 'NO_ROUTE' ? 'map.noRoute' : 'map.routeFail');
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      ac.abort();
      window.clearTimeout(timer);
    };
  }, [key, retry]);

  const scored: ScoredRoute[] = useMemo(
    () =>
      raw.map((r) => {
        const safety = scoreRoute(r.path, hazards);
        const factor = trafficFactor(now, mode);
        return { raw: r, safety, factor, adjustedS: baseSeconds(r, mode) * factor + safety.delayMin * 60 };
      }),
    [raw, hazards, mode, now],
  );
  const best = useMemo(() => bestIndexOf(scored), [scored]);
  const active = scored[Math.min(selected, scored.length - 1)] ?? null;

  const drawn = useMemo(() => {
    const all = scored.map((s, i) => ({
      path: s.raw.path,
      color: routeColor(i, best, selected),
      selected: i === selected,
    }));
    // During a journey only the chosen road is drawn.
    return navigating ? all.filter((r) => r.selected) : all;
  }, [scored, selected, best, navigating]);

  const journey = useJourney({
    active: navigating,
    path: navRoute?.raw.path ?? [],
    totalS: navRoute?.adjustedS ?? 0,
    simulate,
    hazards,
  });

  const startJourney = () => {
    if (!active) return;
    setChoice(null);
    setSelectedId(null);
    setSimulate(false);
    setFollowing(true);
    setNavRoute(active);
    setPanelOpen(false);
    app.setNavActive(true);
    app.toast(t('journey.started'));
  };

  const endJourney = useCallback(() => {
    setNavRoute(null);
    setSimulate(false);
    setFollowing(true);
    app.setNavActive(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.setNavActive]);

  // Leaving the page always ends navigation.
  useEffect(() => () => app.setNavActive(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Share the live fix with the rest of the app (SOS uses it).
  useEffect(() => {
    if (journey.pos) app.setLastKnown(journey.pos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey.pos]);

  const swap = () => {
    const s = startRef.current;
    const d = destRef.current;
    const st = startText;
    setStart(d);
    setDest(s);
    setStartText(destText);
    setDestText(st);
  };

  const clear = () => {
    setStart(null);
    setDest(null);
    setStartText('');
    setDestText('');
    setRaw([]);
    setErrorKey(null);
    setChoice(null);
  };

  const selectedHazard = useMemo(() => hazards.find((h) => h.id === selectedId) ?? null, [hazards, selectedId]);

  return (
    <div className="relative min-h-[520px] h-[calc(100dvh-6.75rem)] w-full md:h-[calc(100dvh-4rem)]">
      <MapView
        hazards={hazards}
        dark={dark}
        user={navigating ? null : user}
        live={navigating ? journey.pos : null}
        liveFollow={navigating && following}
        locked={navigating}
        onUserPan={() => setFollowing(false)}
        sos={app.sosLoc}
        routes={drawn}
        fitKey={fitKey}
        start={start?.p ?? null}
        dest={dest?.p ?? null}
        focus={focus}
        choice={choice}
        choiceLabels={{ title: t('map.choiceTitle'), start: t('map.setStart'), dest: t('map.setDest') }}
        onMapClick={(p) => {
          if (navigating) return;
          setSelectedId(null);
          setChoice({ p, nonce: Date.now() });
        }}
        onHazardClick={(id) => {
          setChoice(null);
          setSelectedId(id);
        }}
        onEndpointDrag={(which, p) => {
          if (!navigating) void placePin(which, p);
        }}
        onChoose={(p, which) => {
          setChoice(null);
          void placePin(which, p);
        }}
      />

      <div className="pointer-events-none absolute inset-0">
        {!navigating && (
        <RoutePlanner
          open={panelOpen}
          onToggle={setPanelOpen}
          startText={startText}
          destText={destText}
          onStartText={setStartText}
          onDestText={setDestText}
          onPickStart={(s) => {
            setPoint('start', s);
            flyTo(s.p, 14);
          }}
          onPickDest={(s) => {
            setPoint('dest', s);
            flyTo(s.p, 14);
          }}
          onLocate={locate}
          onSwap={swap}
          onClear={clear}
          hasRoute={!!(start || dest)}
          mode={mode}
          onMode={setMode}
          loading={loading}
          errorKey={errorKey}
          onRetry={() => setRetry((n) => n + 1)}
          routes={scored}
          selected={Math.min(selected, Math.max(0, scored.length - 1))}
          best={best}
          onSelect={setSelected}
        />
        )}

        {!navigating && (
        <div className="pointer-events-auto absolute right-3 top-28 z-10 flex flex-col items-end gap-2">
          <button
            onClick={() => void locate(start ? 'dest' : 'start')}
            aria-label={t('map.recenter')}
            title={t('map.recenter')}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white text-lg shadow-lg hover:bg-slate-100 dark:border-ink-600 dark:bg-ink-800 dark:hover:bg-ink-700"
          >
            ◎
          </button>
          <Link
            href="/report"
            className="flex items-center gap-1.5 rounded-full bg-amber-500 px-3.5 py-2 text-sm font-bold text-ink-900 shadow-lg hover:bg-amber-400"
          >
            ⚠️ <span className="hidden sm:inline">{t('hazard.report')}</span>
          </Link>
        </div>
        )}

        <div className="absolute inset-x-0 bottom-[104px] z-20 flex justify-center px-3 sm:bottom-4 sm:pl-24 sm:pr-20">
          {navRoute ? (
            <JourneyHud
              elapsed={journey.elapsed}
              remainingM={journey.remainingM}
              remainingS={journey.remainingS}
              progress={journey.progress}
              arrived={journey.arrived}
              offRoute={journey.offRoute}
              gps={journey.gps}
              safety={journey.safety}
              fallbackScore={navRoute.safety.score}
              hazardAhead={journey.hazardAhead}
              simulate={simulate}
              onSimulate={setSimulate}
              following={following}
              onFollow={() => setFollowing(true)}
              onSos={app.requestSos}
              onEnd={endJourney}
            />
          ) : selectedHazard ? (
            <HazardCard hazard={selectedHazard} signedIn={signedIn} onClose={() => setSelectedId(null)} onVote={vote} />
          ) : active ? (
            <RouteSummary route={active} now={now} onStart={startJourney} />
          ) : null}
        </div>
      </div>
    </div>
  );
}
