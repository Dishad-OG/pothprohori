/* eslint-disable @typescript-eslint/no-explicit-any */
import { DHAKA_CENTER, type LatLng } from '../geo';
import { stickerSvg, type HazardDTO, type HazardType } from '../hazards';
import type { ChoiceLabels, DrawnRoute, EngineHandlers, MapEngine } from './types';

// One free, key-less tile source for both themes. Dark mode is a CSS filter on .leaflet-tile-pane (globals.css).
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function createLeafletEngine(
  el: HTMLElement,
  handlers: () => EngineHandlers,
  dark: boolean,
  isCancelled: () => boolean = () => false,
): Promise<MapEngine> {
  const mod: any = await import('leaflet');
  if (isCancelled()) throw new Error('cancelled');
  const L: any = mod.default ?? mod;

  // Next.js/webpack rewrites asset URLs, so Leaflet's default marker icon paths break unless set explicitly.
  try {
    const [icon, icon2x, shadow] = await Promise.all([
      import('leaflet/dist/images/marker-icon.png'),
      import('leaflet/dist/images/marker-icon-2x.png'),
      import('leaflet/dist/images/marker-shadow.png'),
    ]);
    const url = (m: any) => (m.default?.src ?? m.default ?? '') as string;
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({ iconUrl: url(icon), iconRetinaUrl: url(icon2x), shadowUrl: url(shadow) });
  } catch {
    /* custom divIcons are used everywhere, so a missing default icon is not fatal */
  }
  if (isCancelled()) throw new Error('cancelled');

  const map = L.map(el, { center: [DHAKA_CENTER.lat, DHAKA_CENTER.lng], zoom: 12, zoomControl: false });
  L.control.zoom({ position: 'topright' }).addTo(map);

  const tiles = L.tileLayer(OSM_TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);

  const hazardMarkers = new Map<string, { key: string; marker: any }>();
  let routeLines: any[] = [];
  let startMarker: any = null;
  let destMarker: any = null;
  let userLayer: any[] = [];
  let sosMarker: any = null;
  let draftMarker: any = null;
  let popup: any = null;
  let lastFitKey = -1;
  let liveMarker: any = null;
  let liveRing: any = null;
  let liveFrom: LatLng | null = null;
  let liveRaf = 0;
  let locked = false;

  map.on('dragstart', () => handlers().onUserPan());
  map.on('click', (e: any) => {
    handlers().onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
  });

  const endIcon = (label: string, color: string) =>
    L.divIcon({
      className: 'ph-leaflet-icon',
      html: `<div class="ph-end-pin" style="background:${color}">${label}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

  const makeEnd = (which: 'start' | 'dest', p: LatLng) => {
    const m = L.marker([p.lat, p.lng], {
      icon: endIcon(which === 'start' ? 'A' : 'B', which === 'start' ? '#059673' : '#1d4ed8'),
      draggable: !locked,
      zIndexOffset: 800,
    }).addTo(map);
    m.on('dragend', () => {
      const ll = m.getLatLng();
      handlers().onEndpointDrag(which, { lat: ll.lat, lng: ll.lng });
    });
    return m;
  };

  const engine: MapEngine = {
    setHazards(list: HazardDTO[]) {
      const seen = new Set<string>();
      for (const h of list) {
        seen.add(h.id);
        const key = `${h.status}:${h.confirmCount}:${h.resolveCount}`;
        const ex = hazardMarkers.get(h.id);
        if (ex && ex.key === key) continue;
        if (ex) map.removeLayer(ex.marker);
        const icon = L.divIcon({
          className: 'ph-leaflet-icon',
          html: stickerSvg(h.type, 44),
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        });
        const marker = L.marker([h.lat, h.lng], { icon }).addTo(map);
        marker.on('click', (e: any) => {
          L.DomEvent.stopPropagation(e);
          handlers().onHazardClick(h.id);
        });
        hazardMarkers.set(h.id, { key, marker });
      }
      for (const [id, v] of hazardMarkers) {
        if (!seen.has(id)) {
          map.removeLayer(v.marker);
          hazardMarkers.delete(id);
        }
      }
    },

    setDark() {
      /* theme is applied by CSS (.dark .leaflet-tile-pane filter), the tile layer stays the same */
    },

    drawRoutes(routes: DrawnRoute[], fitKey: number) {
      routeLines.forEach((l) => map.removeLayer(l));
      routeLines = [];
      if (!routes.length) {
        lastFitKey = -1;
        return;
      }
      const ordered = [...routes].sort((a, b) => Number(a.selected) - Number(b.selected));
      let bounds: any = null;
      for (const r of ordered) {
        const line = L.polyline(
          r.path.map((p) => [p.lat, p.lng]),
          {
            color: r.color,
            weight: r.selected ? 8 : 5,
            opacity: r.selected ? 0.95 : 0.6,
            dashArray: r.selected ? undefined : '10 8',
            interactive: false,
          },
        ).addTo(map);
        routeLines.push(line);
        if (r.selected) bounds = line.getBounds();
      }
      if (bounds && fitKey !== lastFitKey) {
        lastFitKey = fitKey;
        map.fitBounds(bounds, { padding: [70, 70] });
      }
    },

    setEndpoints(start, dest) {
      if (start) {
        if (!startMarker) startMarker = makeEnd('start', start);
        else startMarker.setLatLng([start.lat, start.lng]);
      } else if (startMarker) {
        map.removeLayer(startMarker);
        startMarker = null;
      }
      if (dest) {
        if (!destMarker) destMarker = makeEnd('dest', dest);
        else destMarker.setLatLng([dest.lat, dest.lng]);
      } else if (destMarker) {
        map.removeLayer(destMarker);
        destMarker = null;
      }
    },

    setUser(p: LatLng | null) {
      userLayer.forEach((l) => map.removeLayer(l));
      userLayer = [];
      if (!p) return;
      userLayer.push(
        L.circle([p.lat, p.lng], { radius: 60, stroke: false, fillColor: '#3b82f6', fillOpacity: 0.18, interactive: false }).addTo(map),
        L.circleMarker([p.lat, p.lng], {
          radius: 8,
          color: '#fff',
          weight: 3,
          fillColor: '#2563eb',
          fillOpacity: 1,
          interactive: false,
        }).addTo(map),
      );
    },

    setLive(p: LatLng | null, follow: boolean) {
      if (!p) {
        cancelAnimationFrame(liveRaf);
        if (liveMarker) map.removeLayer(liveMarker);
        if (liveRing) map.removeLayer(liveRing);
        liveMarker = null;
        liveRing = null;
        liveFrom = null;
        return;
      }
      if (!liveMarker) {
        liveMarker = L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            className: 'ph-leaflet-icon',
            html: '<div class="ph-live"><span></span><i></i></div>',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          }),
          interactive: false,
          keyboard: false,
          zIndexOffset: 1100,
        }).addTo(map);
        liveRing = L.circle([p.lat, p.lng], { radius: 40, stroke: false, fillColor: '#00D2FF', fillOpacity: 0.14, interactive: false }).addTo(map);
        liveFrom = p;
        if (follow) map.setView([p.lat, p.lng], Math.max(map.getZoom(), 16));
        return;
      }
      // Glide from the previous fix to the new one instead of jumping.
      const from = liveFrom ?? p;
      const to = p;
      const t0 = performance.now();
      const DURATION = 900;
      cancelAnimationFrame(liveRaf);
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / DURATION);
        const lat = from.lat + (to.lat - from.lat) * k;
        const lng = from.lng + (to.lng - from.lng) * k;
        liveMarker.setLatLng([lat, lng]);
        liveRing.setLatLng([lat, lng]);
        liveFrom = { lat, lng };
        if (k < 1) liveRaf = requestAnimationFrame(step);
      };
      liveRaf = requestAnimationFrame(step);
      if (follow) map.panTo([to.lat, to.lng], { animate: true, duration: 0.9, easeLinearity: 1 });
    },

    setLocked(value: boolean) {
      locked = value;
      for (const m of [startMarker, destMarker]) {
        if (!m) continue;
        if (value) m.dragging?.disable();
        else m.dragging?.enable();
      }
    },

    setSos(p: LatLng | null) {
      if (sosMarker) map.removeLayer(sosMarker);
      sosMarker = null;
      if (!p) return;
      sosMarker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: 'ph-leaflet-icon',
          html: `<div class="ph-sos-pin"><span></span><span></span><b>SOS</b></div>`,
          iconSize: [56, 56],
          iconAnchor: [28, 28],
        }),
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(map);
    },

    setDraft(p: LatLng | null, type: HazardType | null) {
      if (draftMarker) map.removeLayer(draftMarker);
      draftMarker = null;
      if (!p || !type) return;
      draftMarker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: 'ph-leaflet-icon',
          html: stickerSvg(type, 52),
          iconSize: [52, 52],
          iconAnchor: [26, 26],
        }),
        interactive: false,
        zIndexOffset: 900,
      }).addTo(map);
    },

    setCrosshair(active: boolean) {
      el.style.cursor = active ? 'crosshair' : '';
      el.classList.toggle('ph-crosshair', active);
    },

    panTo(p: LatLng, zoom?: number) {
      map.setView([p.lat, p.lng], zoom ?? map.getZoom());
    },

    openChoice(p: LatLng, labels: ChoiceLabels) {
      if (popup) map.closePopup(popup);
      const wrap = document.createElement('div');
      wrap.className = 'ph-choice';
      wrap.innerHTML =
        `<div class="ph-choice-title">${esc(labels.title)}</div>` +
        `<button type="button" data-w="start" class="ph-choice-btn ph-choice-a"><b>A</b>${esc(labels.start)}</button>` +
        `<button type="button" data-w="dest" class="ph-choice-btn ph-choice-b"><b>B</b>${esc(labels.dest)}</button>`;
      wrap.querySelectorAll('button').forEach((b) =>
        b.addEventListener('click', () => {
          const which = (b as HTMLElement).dataset.w as 'start' | 'dest';
          map.closePopup();
          handlers().onChoose(p, which);
        }),
      );
      popup = L.popup({ closeButton: true, offset: [0, -4], className: 'ph-popup' })
        .setLatLng([p.lat, p.lng])
        .setContent(wrap)
        .openOn(map);
    },

    closeChoice() {
      map.closePopup();
    },

    invalidate() {
      map.invalidateSize();
    },

    destroy() {
      cancelAnimationFrame(liveRaf);
      map.off();
      map.remove();
    },
  };

  // Make sure tiles fill the container however late the layout settles.
  map.whenReady(() => map.invalidateSize());
  [50, 250, 800, 2000].forEach((ms) => setTimeout(() => map.getContainer() && map.invalidateSize(), ms));
  window.addEventListener('load', () => map.invalidateSize(), { once: true });
  return engine;
}
