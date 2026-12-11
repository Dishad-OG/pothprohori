import { mapsLink } from './time';

/** Bilingual SOS text containing the live Google Maps link (https://maps.google.com/?q=LAT,LNG). */
export function sosMessage(name: string, lat: number, lng: number): string {
  const link = mapsLink(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
  return (
    `জরুরি! ${name} বিপদে আছেন। তাঁর লাইভ অবস্থান: ${link}\n` +
    `EMERGENCY: ${name} needs help. Live location: ${link}\n` +
    `— পথপ্রহরী / PothProhori`
  );
}

/** Normalises a Bangladeshi number to international digits for wa.me links. */
export function intlPhone(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.startsWith('880')) return d;
  if (d.startsWith('0')) return `88${d}`;
  if (d.length === 10 && d.startsWith('1')) return `880${d}`;
  return d;
}

export const whatsappLink = (phone: string, text: string) =>
  `https://wa.me/${intlPhone(phone)}?text=${encodeURIComponent(text)}`;

export const smsLink = (phone: string, text: string) => `sms:${phone}?body=${encodeURIComponent(text)}`;
