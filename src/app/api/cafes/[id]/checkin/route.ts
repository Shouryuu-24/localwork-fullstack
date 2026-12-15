import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sanitizeText } from '@/lib/security';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const now = new Date();
    const active = await prisma.cafeCheckIn.findMany({
      where: { cafeId: id, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ count: active.length, checkIns: active });
  } catch (err) {
    console.error('GET checkin error:', err);
    return NextResponse.json({ count: 0, checkIns: [] });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Login dulu untuk Check-In WFC.' }, { status: 401 });
    }
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const statusText = sanitizeText(body.status || 'Sedang WFC di sini', 80);

    const dbUser = await prisma.user.findUnique({ where: { id: session.userId } });
    const userName = dbUser?.name || 'Kontributor';
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 3 * 60 * 60 * 1000);

    await prisma.cafeCheckIn.deleteMany({
      where: { cafeId: id, userId: session.userId },
    });

    if (body.action !== 'checkout') {
      await prisma.cafeCheckIn.create({
        data: {
          cafeId: id,
          userId: session.userId,
          userName,
          status: statusText,
          expiresAt,
        },
      });
    }

    const active = await prisma.cafeCheckIn.findMany({
      where: { cafeId: id, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ count: active.length, checkIns: active });
  } catch (err) {
    console.error('POST checkin error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui status Check-In.' }, { status: 500 });
  }
}