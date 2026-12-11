import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const RESOLVE_THRESHOLD = 3;

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? '');
  const report = await prisma.hazardReport.findUnique({ where: { id: params.id } });
  if (!report) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  // Moderation actions: admin only.
  if (action === 'verify' || action === 'dismiss') {
    if (user.role !== 'ADMIN') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const updated = await prisma.hazardReport.update({
      where: { id: report.id },
      data: { status: action === 'verify' ? 'VERIFIED' : 'DISMISSED' },
    });
    return NextResponse.json({ report: updated });
  }

  // Community actions.
  if (action === 'confirm' || action === 'resolve') {
    const kind = action === 'confirm' ? 'CONFIRM' : 'RESOLVE';
    try {
      await prisma.reportVote.create({ data: { reportId: report.id, userId: user.id, kind } });
    } catch {
      return NextResponse.json({ error: 'already_voted' }, { status: 409 });
    }
    const updated = await prisma.hazardReport.update({
      where: { id: report.id },
      data:
        kind === 'CONFIRM' ? { confirmCount: { increment: 1 } } : { resolveCount: { increment: 1 } },
    });
    if (
      updated.status !== 'VERIFIED' &&
      updated.resolveCount >= RESOLVE_THRESHOLD &&
      updated.resolveCount > updated.confirmCount
    ) {
      await prisma.hazardReport.update({ where: { id: report.id }, data: { status: 'RESOLVED' } });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'invalid' }, { status: 400 });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  await prisma.hazardReport.deleteMany({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
