import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

async function checkAdminAccess() {
  const session = await getSessionUser();
  if (!session) return { ok: false, status: 401, error: 'Login diperlukan untuk akses moderasi.' };
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) return { ok: false, status: 401, error: 'Akun tidak ditemukan.' };
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail && user.email.toLowerCase() !== adminEmail) {
    return { ok: false, status: 403, error: 'Akses ditolak: khusus akun Administrator.' };
  }
  return { ok: true, user };
}

export async function GET() {
  try {
    const auth = await checkAdminAccess();
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    const reports = await prisma.cafeReport.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
    const cafeIds = Array.from(new Set(reports.map((r) => r.cafeId)));
    const cafes = await prisma.cafe.findMany({ where: { id: { in: cafeIds } }, select: { id: true, name: true, city: true, lastVerified: true } });
    const cafeMap = Object.fromEntries(cafes.map((c) => [c.id, c]));
    return NextResponse.json({ reports: reports.map((r) => ({ ...r, cafe: cafeMap[r.cafeId] || null })) });
  } catch (err) {
    console.error('GET /api/admin/reports error:', err);
    return NextResponse.json({ error: 'Gagal memuat laporan.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await checkAdminAccess();
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    const { id, status } = await req.json();
    if (!id || !['RESOLVED', 'DISMISSED', 'OPEN'].includes(status)) {
      return NextResponse.json({ error: 'Parameter tidak valid.' }, { status: 400 });
    }
    const updated = await prisma.cafeReport.update({ where: { id }, data: { status } });
    if (status === 'RESOLVED') {
      await prisma.cafe.updateMany({ where: { id: updated.cafeId }, data: { lastVerified: 'Terverifikasi Admin' } });
    }
    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error('PATCH /api/admin/reports error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui status laporan.' }, { status: 500 });
  }
}
