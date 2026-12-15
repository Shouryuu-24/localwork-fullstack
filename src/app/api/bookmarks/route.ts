import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ savedIds: [] });
    }
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { savedIds: true },
    });
    return NextResponse.json({ savedIds: user?.savedIds ?? [] });
  } catch (err) {
    console.error('GET /api/bookmarks error:', err);
    return NextResponse.json({ savedIds: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Login untuk menyinkronkan bookmark ke akun.' }, { status: 401 });
    }

    const body = await req.json();
    const cafeId = typeof body.cafeId === 'string' ? body.cafeId.trim() : '';
    if (!cafeId) {
      return NextResponse.json({ error: 'ID kafe tidak valid.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { savedIds: true },
    });

    const current = user?.savedIds ?? [];
    const exists = current.includes(cafeId);
    const updatedIds = exists
      ? current.filter((id) => id !== cafeId)
      : [...current, cafeId];

    await prisma.user.update({
      where: { id: session.userId },
      data: { savedIds: updatedIds },
    });

    return NextResponse.json({ savedIds: updatedIds, bookmarked: !exists });
  } catch (err) {
    console.error('POST /api/bookmarks error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan bookmark' }, { status: 500 });
  }
}