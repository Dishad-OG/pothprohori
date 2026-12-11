import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const since = new Date(Date.now() - 24 * 3600_000);

  const [users, contacts, activeSos, resolvedSos24h, activeReports, verifiedReports, byType, activeList, recentList, reports] =
    await Promise.all([
      prisma.user.count(),
      prisma.emergencyContact.count(),
      prisma.sosIncident.count({ where: { status: 'ACTIVE' } }),
      prisma.sosIncident.count({ where: { status: 'RESOLVED', resolvedAt: { gt: since } } }),
      prisma.hazardReport.count({
        where: { status: { in: ['ACTIVE', 'VERIFIED'] }, expiresAt: { gt: new Date() } },
      }),
      prisma.hazardReport.count({ where: { status: 'VERIFIED', expiresAt: { gt: new Date() } } }),
      prisma.hazardReport.groupBy({
        by: ['type'],
        where: { status: { in: ['ACTIVE', 'VERIFIED'] }, expiresAt: { gt: new Date() } },
        _count: { _all: true },
      }),
      prisma.sosIncident.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { startedAt: 'desc' },
        include: {
          dispatches: true,
          user: { select: { name: true, email: true, contacts: true } },
        },
      }),
      prisma.sosIncident.findMany({
        where: { status: 'RESOLVED' },
        orderBy: { resolvedAt: 'desc' },
        take: 8,
        include: { user: { select: { name: true, email: true } } },
      }),
      prisma.hazardReport.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    kpis: { users, contacts, activeSos, resolvedSos24h, activeReports, verifiedReports },
    byType: byType.map((b) => ({ type: b.type, count: b._count._all })),
    activeSos: activeList.map((i) => ({
      id: i.id,
      lat: i.lat,
      lng: i.lng,
      startedAt: i.startedAt.toISOString(),
      updatedAt: i.updatedAt.toISOString(),
      user: { name: i.user.name, email: i.user.email },
      contacts: i.user.contacts.map((c) => ({
        id: c.id,
        name: c.name,
        relationship: c.relationship,
        phone: c.phone,
        email: c.email,
      })),
      dispatches: i.dispatches,
    })),
    recentSos: recentList.map((i) => ({
      id: i.id,
      lat: i.lat,
      lng: i.lng,
      startedAt: i.startedAt.toISOString(),
      resolvedAt: i.resolvedAt?.toISOString() ?? null,
      cameraVerified: i.cameraVerified,
      snapshot: i.snapshot,
      user: { name: i.user.name, email: i.user.email },
    })),
    reports: reports.map((r) => ({
      id: r.id,
      type: r.type,
      lat: r.lat,
      lng: r.lng,
      note: r.note,
      status: r.status,
      confirmCount: r.confirmCount,
      resolveCount: r.resolveCount,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}
