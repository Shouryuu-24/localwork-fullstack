import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Masuk ke akunmu untuk menulis catatan lapangan.' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const comment = String(body.comment || '').trim();
    if (!comment) {
      return NextResponse.json({ error: 'Catatan ulasan tidak boleh kosong.' }, { status: 400 });
    }

    const testedWifi = body.testedWifi ? Number(body.testedWifi) : null;
    const workComfort = String(body.workComfort || 'Nyaman untuk fokus').trim();

    const review = await prisma.review.create({
      data: {
        cafeId: id,
        userId: session.userId,
        comment,
        testedWifi,
        workComfort,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true, location: true } },
      },
    });

    if (testedWifi && testedWifi > 0) {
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