import { sanitizeText } from '@/lib/security';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ user: null });

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true, avatar: true, age: true, location: true, savedIds: true },
    });
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ user: null });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { savedIds, name, location, age, avatar } = await req.json();
    const user = await prisma.user.update({
      where: { id: session.userId },
      data: {
        ...(Array.isArray(savedIds) ? { savedIds } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(location !== undefined ? { location } : {}),
        ...(age !== undefined ? { age: age === '' || age === null ? null : Number(age) } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
      },
      select: { id: true, name: true, email: true, avatar: true, age: true, location: true, savedIds: true },
    });
    return NextResponse.json({ user });
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: 'Gagal memperbarui profil.' }, { status: 500 });
  }
}
