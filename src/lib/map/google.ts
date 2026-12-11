/* eslint-disable @typescript-eslint/no-explicit-any */
import { DHAKA_CENTER, type LatLng } from '../geo';
import { stickerSvg, type HazardDTO } from '../hazards';
import type { DrawnRoute, EngineHandlers, MapEngine, RawRoute, TravelMode } from './types';

const DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#1a2336' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1220' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9fb0cc' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#d4dcec' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#8fa3c4' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#173a33' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2b3a57' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#18233b' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#b4c2dc' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3a4f7a' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#22304d' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0c1a33' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#5d7299' }] },
];

export function createGoogleEngine(
  el: HTMLElement,
  handlers: () => EngineHandlers,
  dark: boolean,
): MapEngine {
  const g = (window as any).google;

  const map = new g.maps.Map(el, {
    center: DHAKA_CENTER,
    zoom: 12,
    disableDefaultUI: true,
    zoomControl: true,
    fullscreenControl: false,
    gestureHandling: 'greedy',
    clickableIcons: false,
    styles: dark ? DARK_STYLE : [],
  });

  // Overlay that renders raw HTML (our animated SVG stickers) at a lat/lng.
  class HtmlOverlay extends g.maps.OverlayView {
    pos: any;
    html: string;
    size: number;
    onClick: () => void;
    div: HTMLDivElement | null = null;
    constructor(pos: LatLng, html: string, size: number, onClick: () => void) {
      super();
      this.pos = new g.maps.LatLng(pos.lat, pos.lng);
      this.html = html;
      this.size = size;
      this.onClick = onClick;
    }
    onAdd() {
      const div = document.createElement('div');
      div.style.position = 'absolute';
      div.style.cursor = 'pointer';
      div.style.width = `${this.size}px`;
      div.style.height = `${this.size}px`;
      div.innerHTML = this.html;
      div.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onClick();
      });
      this.div = div;
      this.getPanes().overlayMouseTarget.appendChild(div);
    }
    draw() {
      if (!this.div) return;
      const p = this.getProjection()?.fromLatLngToDivPixel(this.pos);
      if (!p) return;
      this.div.style.left = `${p.x - this.size / 2}px`;
      this.div.style.top = `${p.y - this.size / 2}px`;
    }
    onRemove() {
      this.div?.remove();
      this.div = null;
    }
  }

  const trafficLayer = new g.maps.TrafficLayer();
  trafficLayer.setMap(map);

  const hazardOverlays = new Map<string, { key: string; overlay: any }>();
  let routeLines: any[] = [];
  let endMarkers: any[] = [];
  let userMarker: any = null;
  let userHalo: any = null;
  let sosOverlay: any = null;
  let picking = false;
  const directions = new g.maps.DirectionsService();
  let geocoder: any = null;

  map.addListener('click', (e: any) => {
    if (!picking || !e.latLng) return;
    handlers().onMapClick({ lat: e.latLng.lat(), lng: e.latLng.lng() });
  });

  const engine: MapEngine = {
    kind: 'google',

    setHazards(list: HazardDTO[]) {
      const seen = new Set<string>();
      for (const h of list) {
        seen.add(h.id);
        const key = `${h.status}:${h.confirmCount}:${h.resolveCount}`;
        const existing = hazardOverlays.get(h.id);
        if (existing && existing.key === key) continue;
        if (existing) existing.overlay.setMap(null);
        const ov = new HtmlOverlay({ lat: h.lat, lng: h.lng }, stickerSvg(h.type, 44), 44, () =>
          handlers().onHazardClick(h.id),
        );
        ov.setMap(map);
        hazardOverlays.set(h.id, { key, overlay: ov });
      }
      for (const [id, v] of hazardOverlays) {
        if (!seen.has(id)) {
          v.overlay.setMap(null);
          hazardOverlays.delete(id);
        }
      }
    },

    setDark(d: boolean) {
      map.setOptions({ styles: d ? DARK_STYLE : [] });
    },

    setTraffic(on: boolean) {
      trafficLayer.setMap(on ? map : null);
    },

    drawRoutes(routes: DrawnRoute[], ends) {
      routeLines.forEach((l) => l.setMap(null));
      endMarkers.forEach((m) => m.setMap(null));
      routeLines = [];
      endMarkers = [];
      if (!routes.length) return;
      const bounds = new g.maps.LatLngBounds();
      const ordered = [...routes].sort((a, b) => Number(a.selected) - Number(b.selected));
      for (const r of ordered) {
        const line = new g.maps.Polyline({
          path: r.path,
          strokeColor: r.selected ? r.color : '#94a3b8',
          strokeOpacity: r.selected ? 0.95 : 0.55,
          strokeWeight: r.selected ? 7 : 5,
          zIndex: r.selected ? 10 : 5,
          map,
        });
        routeLines.push(line);
        if (r.selected) r.path.forEach((p) => bounds.extend(p));
      }
      if (ends) {
        const mk = (p: LatLng, label: string, color: string) =>
          new g.maps.Marker({
            position: p,
            map,
            label: { text: label, color: '#fff', fontWeight: '700' },
            icon: {
              path: g.maps.SymbolPath.CIRCLE,
              scale: 13,
              fillColor: color,
              fillOpacity: 1,
              strokeColor: '#fff',
              strokeWeight: 3,
            },
            zIndex: 20,
          });
        endMarkers = [mk(ends.o, 'A', '#059673'), mk(ends.d, 'B', '#1d4ed8')];
      }
      if (!bounds.isEmpty()) map.fitBounds(bounds, 72);
    },

    setUser(p: LatLng | null) {
      userMarker?.setMap(null);
      userHalo?.setMap(null);
      userMarker = userHalo = null;
      if (!p) return;
      userHalo = new g.maps.Circle({
        center: p,
        radius: 60,
        strokeOpacity: 0,
        fillColor: '#3b82f6',
        fillOpacity: 0.18,
        map,
      });
      userMarker = new g.maps.Marker({
        position: p,
        map,
        icon: {
          path: g.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: '#2563eb',
          fillOpacity: 1,
          strokeColor: '#fff',
          strokeWeight: 3,
        },
        zIndex: 30,
      });
    },

    setSos(p: LatLng | null) {
      sosOverlay?.setMap(null);
      sosOverlay = null;
      if (!p) return;
      sosOverlay = new HtmlOverlay(
        p,
        `<div class="ph-sos-pin"><span></span><span></span><b>SOS</b></div>`,
        56,
        () => {},
      );
      sosOverlay.setMap(map);
    },

    setPick(active: boolean) {
      picking = active;
      map.setOptions({ draggableCursor: active ? 'crosshair' : null });
    },

    panTo(p: LatLng, zoom?: number) {
      map.panTo(p);
      if (zoom) map.setZoom(zoom);
    },

    route(o: LatLng, d: LatLng, mode: TravelMode) {
      return new Promise<RawRoute[]>((resolve, reject) => {
        const req: any = {
          origin: o,
          destination: d,
          travelMode: mode === 'walking' ? g.maps.TravelMode.WALKING : g.maps.TravelMode.DRIVING,
          provideRouteAlternatives: true,
        };
        if (mode === 'driving') {
          req.drivingOptions = { departureTime: new Date(), trafficModel: 'bestguess' };
        }
        directions.route(req, (res: any, status: string) => {
          if (status !== 'OK' || !res?.routes?.length) {
            reject(new Error(status || 'NO_ROUTE'));
            return;
          }
          resolve(
            res.routes.map((r: any) => {
              const leg = r.legs[0];
              return {
                path: r.overview_path.map((p: any) => ({ lat: p.lat(), lng: p.lng() })),
                distanceM: leg.distance?.value ?? 0,
                durationS: (leg.duration_in_traffic ?? leg.duration)?.value ?? 0,
                summary: r.summary || '',
              } as RawRoute;
            }),
          );
        });
      });
    },

    geocode(q: string) {
      return new Promise<LatLng | null>((resolve) => {
        geocoder = geocoder || new g.maps.Geocoder();
        geocoder.geocode(
          {
            address: q,
            region: 'BD',
            bounds: { south: 23.55, west: 90.2, north: 24.1, east: 90.6 },
          },
          (res: any, status: string) => {
            if (status === 'OK' && res?.[0]) {
              const l = res[0].geometry.location;
              resolve({ lat: l.lat(), lng: l.lng() });
            } else resolve(null);
          },
        );
      });
    },

    attachAutocomplete(input, onPick) {
      if (!g.maps.places?.Autocomplete) return null;
      const ac = new g.maps.places.Autocomplete(input, {
        componentRestrictions: { country: 'bd' },
        bounds: { south: 23.55, west: 90.2, north: 24.1, east: 90.6 },
        strictBounds: false,
        fields: ['geometry', 'name', 'formatted_address'],
      });
      const l = ac.addListener('place_changed', () => {
        const pl = ac.getPlace();
        const loc = pl?.geometry?.location;
        if (loc) onPick({ lat: loc.lat(), lng: loc.lng() }, pl.name || pl.formatted_address || '');
      });
      return () => {
        g.maps.event.removeListener(l);
        g.maps.event.clearInstanceListeners(input);
        document.querySelectorAll('.pac-container').forEach((n) => n.remove());
      };
    },

    destroy() {
      hazardOverlays.forEach((v) => v.overlay.setMap(null));
      hazardOverlays.clear();
      routeLines.forEach((l) => l.setMap(null));
      endMarkers.forEach((m) => m.setMap(null));
      userMarker?.setMap(null);
      userHalo?.setMap(null);
      sosOverlay?.setMap(null);
      trafficLayer.setMap(null);
      g.maps.event.clearInstanceListeners(map);
    },
  };

  return engine;
}
