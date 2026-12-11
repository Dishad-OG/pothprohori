# পথপ্রহরী · PothProhori

Public safety and smart navigation for Dhaka: safety-scored routes, live community hazard
stickers, one-tap SOS with camera safety verification, and an admin command portal.

Stack: Next.js 14 (App Router) · NextAuth · Prisma + SQLite · Tailwind · next-themes ·
Leaflet on OpenStreetMap tiles with OSRM routing.

## Run it

```bash
npm install
npm run db:setup      # prisma db push (adds hazard severity) + creates the admin account
npm run dev           # http://localhost:3000
```

Production: `npm run build && npm start`.

Environment lives in `.env.local` (Next.js) and `.env` (Prisma CLI / seed). Change
`NEXTAUTH_SECRET` and `ADMIN_PASSWORD` before deploying, and add your production origin to the
Google OAuth redirect URIs (`<origin>/api/auth/callback/google`).

## Admin portal

`/admin` is reachable only with `role === "ADMIN"` (checked in middleware, the page and every
admin API). `npm run db:setup` creates the admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`
(defaults in `.env`). Sign in at `/login?callbackUrl=/admin`.

## SOS delivery

SOS creates an incident, logs and records one dispatch per contact (SMS to the phone, email if
given), and shows one-tap WhatsApp/SMS buttons per contact containing the live link
`https://maps.google.com/?q=LAT,LNG`. Messages are handed to the gateway at `SOS_WEBHOOK_URL` (JSON POST with
`channel`, `to`, `message`, `lat`, `lng`). With no gateway configured, dispatches stay
**Queued** and are never shown as sent. Connect your SMS/email provider behind that URL.

## Pages

`/` landing (hero, live Dhaka overview, quick actions, everyday safety advisories) ·
`/map` safe navigation · `/report` report hazards + live community feed · `/profile` trusted
contacts · `/admin` command portal.

## Maps and routing

- Leaflet on free OpenStreetMap tiles (`tile.openstreetmap.org`); dark mode is a CSS filter. No API key, no watermark.
- Routes come from the public OSRM server (`router.project-osrm.org`) with alternatives and
  turn-by-turn steps. Search uses the built-in Dhaka area list (incl. Mirpur 1-14) plus
  OpenStreetMap Nominatim biased to Dhaka. Tap the map or drag the A/B pins to change endpoints.
- Shown travel time = OSRM time x a Dhaka congestion factor for the current hour + minutes added
  for hazards on the route. The OSRM demo server only has a car profile, so walking time is
  estimated from road distance (4.8 km/h). For heavy production traffic, self-host OSRM/Nominatim
  or use a commercial provider; the public servers have usage limits.
- Route safety = 100 minus weighted penalties for hazard pins within 120 m of the route
  (severity, confirmations and admin verification raise the weight; police presence adds a bonus).

## Notes

- SOS snapshots are stored in SQLite as JPEG data URLs; move to object storage at scale.
- Camera and GPS require HTTPS in production (localhost is fine for development).
