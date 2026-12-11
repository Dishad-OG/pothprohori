import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_CONTACTS = 5;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const contacts = await prisma.emergencyContact.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'asc' },
  });
  return NextResponse.json({ contacts, max: MAX_CONTACTS });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? '').trim().slice(0, 80);
  const relationship = String(body?.relationship ?? '').trim().slice(0, 40);
  const phone = String(body?.phone ?? '').replace(/[\s-]/g, '').slice(0, 20);
  const emailRaw = String(body?.email ?? '').trim().toLowerCase().slice(0, 120);

  if (!name || !relationship) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  if (!/^(\+?88)?0?1[3-9]\d{8}$|^\+?\d{8,15}$/.test(phone)) {
    return NextResponse.json({ error: 'phone' }, { status: 400 });
  }
  if (emailRaw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }

  const count = await prisma.emergencyContact.count({ where: { userId: user.id } });
  if (count >= MAX_CONTACTS) return NextResponse.json({ error: 'limit' }, { status: 409 });

  const contact = await prisma.emergencyContact.create({
    data: { userId: user.id, name, relationship, phone, email: emailRaw || null },
  });
  return NextResponse.json({ contact }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  await prisma.emergencyContact.deleteMany({ where: { id, userId: user.id } });
  return NextResponse.json({ ok: true });
}
