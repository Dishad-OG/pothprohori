import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Public, anonymous safety overview for the landing page (no user data). */
export async function GET() {
  const live = { status: { in: ['ACTIVE', 'VERIFIED'] }, expiresAt: { gt: new Date() } };
  const [active, verified, last24h, byType, recent] = await Promise.all([
    prisma.hazardReport.count({ where: live }),
    prisma.hazardReport.count({ where: { ...live, status: 'VERIFIED' } }),
    prisma.hazardReport.count({ where: { createdAt: { gt: new Date(Date.now() - 24 * 3600_000) } } }),
    prisma.hazardReport.groupBy({ by: ['type'], where: live, _count: { _all: true } }),
    prisma.hazardReport.findMany({
      where: live,
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, type: true, lat: true, lng: true, severity: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({
    active,
    verified,
    last24h,
    byType: byType.map((b) => ({ type: b.type, count: b._count._all })),
    recent: recent.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  });
}
