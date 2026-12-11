import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { deliver, type DispatchTarget } from '@/lib/notify';

export const dynamic = 'force-dynamic';

const MAX_SNAPSHOT_CHARS = 700_000; // ~500 KB of base64

function serialize(i: {
  id: string;
  status: string;
  lat: number;
  lng: number;
  startedAt: Date;
  resolvedAt: Date | null;
  dispatches: { id: string; contactName: string; channel: string; target: string; status: string }[];
}) {
  return {
    id: i.id,
    status: i.status,
    lat: i.lat,
    lng: i.lng,
    startedAt: i.startedAt.toISOString(),
    resolvedAt: i.resolvedAt?.toISOString() ?? null,
    dispatches: i.dispatches,
  };
}

/** Current active incident for the signed-in user (used to restore SOS state after a reload). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const incident = await prisma.sosIncident.findFirst({
    where: { userId: user.id, status: 'ACTIVE' },
    orderBy: { startedAt: 'desc' },
    include: { dispatches: true },
  });
  return NextResponse.json({ incident: incident ? serialize(incident) : null });
}

/** Trigger an SOS. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  const accuracy = body?.accuracy != null ? Number(body.accuracy) : null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }

  const existing = await prisma.sosIncident.findFirst({
    where: { userId: user.id, status: 'ACTIVE' },
    include: { dispatches: true },
  });
  if (existing) return NextResponse.json({ incident: serialize(existing) });

  const incident = await prisma.sosIncident.create({
    data: { userId: user.id, lat, lng, accuracy: Number.isFinite(accuracy) ? accuracy : null },
  });

  const contacts = await prisma.emergencyContact.findMany({ where: { userId: user.id } });
  const targets: DispatchTarget[] = [];
  for (const c of contacts) {
    targets.push({ contactName: c.name, channel: 'SMS', target: c.phone });
    if (c.email) targets.push({ contactName: c.name, channel: 'EMAIL', target: c.email });
  }

  const userName = user.name || user.email || 'A PothProhori user';
  const results = await Promise.all(
    targets.map(async (t) => ({ t, status: await deliver(t, { userName, lat, lng, incidentId: incident.id }) })),
  );
  if (results.length) {
    await prisma.sosDispatch.createMany({
      data: results.map(({ t, status }) => ({
        incidentId: incident.id,
        contactName: t.contactName,
        channel: t.channel,
        target: t.target,
        status,
      })),
    });
  }

  const full = await prisma.sosIncident.findUniqueOrThrow({
    where: { id: incident.id },
    include: { dispatches: true },
  });
  return NextResponse.json({ incident: serialize(full) }, { status: 201 });
}

/** Update location or resolve ("I am safe") with the camera verification snapshot. */
export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const incident = await prisma.sosIncident.findFirst({
    where: { id: String(body?.id ?? ''), userId: user.id, status: 'ACTIVE' },
  });
  if (!incident) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  if (body?.action === 'location') {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: 'invalid' }, { status: 400 });
    }
    await prisma.sosIncident.update({ where: { id: incident.id }, data: { lat, lng } });
    return NextResponse.json({ ok: true });
  }

  if (body?.action === 'resolve') {
    let snapshot: string | null = null;
    if (typeof body.snapshot === 'string' && body.snapshot.startsWith('data:image/jpeg;base64,')) {
      if (body.snapshot.length > MAX_SNAPSHOT_CHARS) {
        return NextResponse.json({ error: 'too_large' }, { status: 413 });
      }
      snapshot = body.snapshot;
    }
    const updated = await prisma.sosIncident.update({
      where: { id: incident.id },
      data: {
        status: 'RESOLVED',
        resolvedAt: new Date(),
        snapshot,
        cameraVerified: snapshot !== null,
      },
      include: { dispatches: true },
    });
    return NextResponse.json({ incident: serialize(updated) });
  }

  return NextResponse.json({ error: 'invalid' }, { status: 400 });
}
