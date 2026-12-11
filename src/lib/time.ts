/** Returns a short relative age such as "5" + unit key, split so callers can localize. */
export function ageParts(iso: string | Date, now = Date.now()): { value: number; unit: 'now' | 'min' | 'h' | 'd' } {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return { value: 0, unit: 'now' };
  if (min < 60) return { value: min, unit: 'min' };
  const h = Math.floor(min / 60);
  if (h < 48) return { value: h, unit: 'h' };
  return { value: Math.floor(h / 24), unit: 'd' };
}

export function mapsLink(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat},${lng}`;
}
