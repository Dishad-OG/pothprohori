import type { LatLng } from '../geo';
import type { HazardDTO, HazardType } from '../hazards';

export type TravelMode = 'driving' | 'walking';

export type RawStep = {
  type: string;
  modifier?: string;
  name: string;
  distanceM: number;
  exit?: number;
};

export type RawRoute = {
  path: LatLng[];
  distanceM: number;
  durationS: number; // free-flow duration straight from OSRM
  summary: string;
  steps: RawStep[];
};

export type DrawnRoute = {
  path: LatLng[];
  color: string;
  selected: boolean;
};

export type PlacePoint = { p: LatLng; label: string };

export type ChoiceLabels = { title: string; start: string; dest: string };

export type EngineHandlers = {
  onMapClick: (p: LatLng) => void;
  onHazardClick: (id: string) => void;
  onEndpointDrag: (which: 'start' | 'dest', p: LatLng) => void;
  onChoose: (p: LatLng, which: 'start' | 'dest') => void;
  onUserPan: () => void;
};

export interface MapEngine {
  setHazards(list: HazardDTO[]): void;
  setDark(dark: boolean): void;
  drawRoutes(routes: DrawnRoute[], fitKey: number): void;
  setEndpoints(start: LatLng | null, dest: LatLng | null): void;
  setUser(p: LatLng | null): void;
  /** Live navigation marker; glides to each new fix and, when `follow` is set, keeps it in view. */
  setLive(p: LatLng | null, follow: boolean): void;
  /** Lock the A/B pins against dragging (during a journey). */
  setLocked(locked: boolean): void;
  setSos(p: LatLng | null): void;
  setDraft(p: LatLng | null, type: HazardType | null): void;
  setCrosshair(active: boolean): void;
  panTo(p: LatLng, zoom?: number): void;
  openChoice(p: LatLng, labels: ChoiceLabels): void;
  closeChoice(): void;
  invalidate(): void;
  destroy(): void;
}

export type MapApi = any;
