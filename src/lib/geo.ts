export type LatLng = { lat: number; lng: number };

export const DHAKA_CENTER: LatLng = { lat: 23.8103, lng: 90.4125 };

export const DHAKA_BOUNDS = { minLat: 23.55, maxLat: 24.1, minLng: 90.2, maxLng: 90.6 };

export function inDhaka(p: LatLng): boolean {
  return (
    p.lat >= DHAKA_BOUNDS.minLat &&
    p.lat <= DHAKA_BOUNDS.maxLat &&
    p.lng >= DHAKA_BOUNDS.minLng &&
    p.lng <= DHAKA_BOUNDS.maxLng
  );
}

export type Neighborhood = { id: string; en: string; bn: string; lat: number; lng: number };

export const NEIGHBORHOODS: Neighborhood[] = [
  { id: 'mirpur', en: 'Mirpur', bn: 'মিরপুর', lat: 23.8223, lng: 90.3654 },
  { id: 'dhanmondi', en: 'Dhanmondi', bn: 'ধানমন্ডি', lat: 23.7461, lng: 90.3742 },
  { id: 'uttara', en: 'Uttara', bn: 'উত্তরা', lat: 23.8759, lng: 90.3795 },
  { id: 'gulshan', en: 'Gulshan', bn: 'গুলশান', lat: 23.7925, lng: 90.4078 },
  { id: 'banani', en: 'Banani', bn: 'বনানী', lat: 23.7937, lng: 90.4066 },
  { id: 'farmgate', en: 'Farmgate', bn: 'ফার্মগেট', lat: 23.7561, lng: 90.3872 },
  { id: 'motijheel', en: 'Motijheel', bn: 'মতিঝিল', lat: 23.733, lng: 90.4172 },
  { id: 'purbachal', en: 'Purbachal', bn: 'পূর্বাচল', lat: 23.8397, lng: 90.5212 },
  { id: 'mohammadpur', en: 'Mohammadpur', bn: 'মোহাম্মদপুর', lat: 23.7662, lng: 90.3589 },
  { id: 'bashundhara', en: 'Bashundhara R/A', bn: 'বসুন্ধরা আবাসিক', lat: 23.8193, lng: 90.4526 },
  { id: 'badda', en: 'Badda', bn: 'বাড্ডা', lat: 23.7806, lng: 90.4262 },
  { id: 'tejgaon', en: 'Tejgaon', bn: 'তেজগাঁও', lat: 23.7587, lng: 90.392 },
  { id: 'malibagh', en: 'Malibagh', bn: 'মালিবাগ', lat: 23.7498, lng: 90.4128 },
  { id: 'shahbagh', en: 'Shahbagh', bn: 'শাহবাগ', lat: 23.7389, lng: 90.3958 },
  { id: 'oldDhaka', en: 'Old Dhaka', bn: 'পুরান ঢাকা', lat: 23.7104, lng: 90.4074 },
  { id: 'jatrabari', en: 'Jatrabari', bn: 'যাত্রাবাড়ী', lat: 23.7102, lng: 90.4349 },
  { id: 'airport', en: 'Airport', bn: 'বিমানবন্দর', lat: 23.8513, lng: 90.4084 },
  { id: 'khilgaon', en: 'Khilgaon', bn: 'খিলগাঁও', lat: 23.7508, lng: 90.4275 },
];

export function findNeighborhood(q: string): Neighborhood | null {
  const s = q.trim().toLowerCase();
  if (!s) return null;
  return (
    NEIGHBORHOODS.find((n) => n.en.toLowerCase() === s || n.bn === q.trim()) ||
    NEIGHBORHOODS.find((n) => n.en.toLowerCase().startsWith(s) || n.bn.startsWith(q.trim())) ||
    null
  );
}

export function haversineM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Shortest distance in metres from point p to the polyline `path`. */
export function distanceToPathM(p: LatLng, path: LatLng[]): number {
  if (path.length === 0) return Infinity;
  const kLat = 111320;
  const kLng = 111320 * Math.cos((p.lat * Math.PI) / 180);
  const px = 0;
  const py = 0;
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const ax = (path[i].lng - p.lng) * kLng;
    const ay = (path[i].lat - p.lat) * kLat;
    const bx = (path[i + 1].lng - p.lng) * kLng;
    const by = (path[i + 1].lat - p.lat) * kLat;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const d = Math.hypot(px - cx, py - cy);
    if (d < best) best = d;
  }
  if (path.length === 1) best = haversineM(p, path[0]);
  return best;
}
