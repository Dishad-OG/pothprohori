import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { HAZARD_META, isHazardType, isSeverity } from '@/lib/hazards';
import { haversineM, inDhaka } from '@/lib/geo';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  const reports = await prisma.hazardReport.findMany({
    where: { status: { in: ['ACTIVE', 'VERIFIED'] }, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: user ? { votes: { where: { userId: user.id }, select: { kind: true } } } : undefined,
  });

  return NextResponse.json({
    reports: reports.map((r) => ({
      id: r.id,
      type: r.type,
      lat: r.lat,
      lng: r.lng,
      note: r.note,
      severity: r.severity,
      status: r.status,
      confirmCount: r.confirmCount,
      resolveCount: r.resolveCount,
      createdAt: r.createdAt.toISOString(),
      myVotes: 'votes' in r ? (r.votes as { kind: string }[]).map((v) => v.kind) : [],
    })),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const type = body?.type;
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  const note = String(body?.note ?? '').trim().slice(0, 200);
  const severity = isSeverity(body?.severity) ? body.severity : 'MEDIUM';

  if (!isHazardType(type) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  if (!inDhaka({ lat, lng })) return NextResponse.json({ error: 'outside' }, { status: 422 });

  // Rate limit: at most 10 new reports per user per hour.
  const recent = await prisma.hazardReport.count({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3600_000) } },
  });
  if (recent >= 10) return NextResponse.json({ error: 'rate' }, { status: 429 });

  // De-duplicate: same type within 60 m in the last 2 hours becomes a confirmation.
  const nearby = await prisma.hazardReport.findMany({
    where: {
      type,
      status: { in: ['ACTIVE', 'VERIFIED'] },
      expiresAt: { gt: new Date() },
      createdAt: { gt: new Date(Date.now() - 2 * 3600_000) },
    },
  });
  const dupe = nearby.find((r) => haversineM({ lat, lng }, { lat: r.lat, lng: r.lng }) < 60);
  if (dupe) {
    try {
      await prisma.reportVote.create({ data: { reportId: dupe.id, userId: user.id, kind: 'CONFIRM' } });
      await prisma.hazardReport.update({ where: { id: dupe.id }, data: { confirmCount: { increment: 1 } } });
    } catch {
      /* already confirmed by this user */
    }
    return NextResponse.json({ id: dupe.id, duplicate: true });
  }

  const expiresAt = new Date(Date.now() + HAZARD_META[type].ttlHours * 3600_000);
  const report = await prisma.hazardReport.create({
    data: { type, lat, lng, note: note || null, severity, userId: user.id, expiresAt },
  });
  await prisma.reportVote.create({ data: { reportId: report.id, userId: user.id, kind: 'CONFIRM' } });

  return NextResponse.json({ id: report.id, duplicate: false }, { status: 201 });
}
