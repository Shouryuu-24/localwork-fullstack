import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Login diperlukan untuk akses moderasi.' }, { status: 401 });
    }
    const reports = await prisma.cafeReport.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const cafeIds = Array.from(new Set(reports.map((r) => r.cafeId)));
    const cafes = await prisma.cafe.findMany({
      where: { id: { in: cafeIds } },
      select: { id: true, name: true, city: true },
    });
    const cafeMap = Object.fromEntries(cafes.map((c) => [c.id, c]));
    return NextResponse.json({
      reports: reports.map((r) => ({ ...r, cafe: cafeMap[r.cafeId] || null })),
    });
  } catch (err) {
    console.error('GET /api/admin/reports error:', err);
    return NextResponse.json({ error: 'Gagal memuat laporan.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id, status } = await req.json();
    if (!id || !['RESOLVED', 'DISMISSED', 'OPEN'].includes(status)) {
      return NextResponse.json({ error: 'Parameter tidak valid.' }, { status: 400 });
    }
    const updated = await prisma.cafeReport.update({
      where: { id },
      data: { status },
    });
    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error('PATCH /api/admin/reports error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui status laporan.' }, { status: 500 });
  }
}