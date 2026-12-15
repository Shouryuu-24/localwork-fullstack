import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sanitizeText, checkRateLimit } from '@/lib/security';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const reviews = await prisma.review.findMany({
      where: { cafeId: id },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        user: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json({ reviews });
  } catch (err) {
    console.error('GET /api/cafes/[id]/reviews error:', err);
    return NextResponse.json({ error: 'Gagal memuat ulasan' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Masuk ke akunmu untuk menulis catatan lapangan.' }, { status: 401 });
    }

    if (!checkRateLimit(`review:${session.userId}`, 15, 60_000)) {
      return NextResponse.json({ error: 'Terlalu banyak ulasan dalam waktu singkat.' }, { status: 429 });
    }

    const { id } = await context.params;
    const cafeExists = await prisma.cafe.findUnique({ where: { id }, select: { id: true } });
    if (!cafeExists) {
      return NextResponse.json({ error: 'Kafe tidak ditemukan.' }, { status: 404 });
    }

    const body = await req.json();
    const comment = sanitizeText(body.comment, 400);
    if (!comment || comment.length < 3) {
      return NextResponse.json({ error: 'Catatan ulasan minimal 3 karakter.' }, { status: 400 });
    }

    const rawWifi = body.testedWifi ? Number(body.testedWifi) : null;
    const testedWifi = rawWifi !== null && !Number.isNaN(rawWifi) && rawWifi >= 1 && rawWifi <= 10000
      ? Math.round(rawWifi)
      : null;

    const allowedVibes = [
      'Sepi & fokus maksimal',
      'Sedang — nyaman buat kerja',
      'Ramai & hidup (butuh headset)',
      'Penuh — colokan terbatas',
    ];
    const vibeCheck = allowedVibes.includes(body.vibeCheck)
      ? body.vibeCheck
      : sanitizeText(body.vibeCheck || 'Sedang — nyaman buat kerja', 60);

    const review = await prisma.review.create({
      data: {
        cafeId: id,
        userId: session.userId,
        comment,
        testedWifi,
        vibeCheck,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    if (testedWifi) {
      await prisma.cafe.update({
        where: { id },
        data: {
          wifiSpeedMbps: testedWifi,
          lastVerified: 'Diverifikasi pengunjung',
        },
      });
    }

    return NextResponse.json({ review });
  } catch (err) {
    console.error('POST /api/cafes/[id]/reviews error:', err);
    return NextResponse.json({ error: 'Gagal mengirim ulasan' }, { status: 500 });
  }
}