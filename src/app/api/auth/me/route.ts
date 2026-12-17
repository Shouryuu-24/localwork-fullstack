import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { sanitizeText } from '@/lib/security';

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

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Format request tidak valid.' }, { status: 400 });
    }

    const updateData: {
      savedIds?: string[];
      name?: string;
      location?: string | null;
      age?: number | null;
    } = {};

    if (Array.isArray(body.savedIds)) {
      const filtered: string[] = body.savedIds
        .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0 && id.length <= 100)
        .map((id: string) => id.trim());
      updateData.savedIds = Array.from(new Set<string>(filtered)).slice(0, 200);
    }

    if (body.name !== undefined) {
      const name = sanitizeText(body.name, 80);
      if (name.length < 2) {
        return NextResponse.json({ error: 'Nama minimal 2 karakter.' }, { status: 400 });
      }
      updateData.name = name;
    }

    if (body.location !== undefined) {
      const location = sanitizeText(body.location, 100);
      updateData.location = location || null;
    }

    if (body.age !== undefined) {
      if (body.age === null || body.age === '') {
        updateData.age = null;
      } else {
        const parsedAge = Number(body.age);
        if (!Number.isInteger(parsedAge) || parsedAge < 13 || parsedAge > 120) {
          return NextResponse.json({ error: 'Usia tidak valid.' }, { status: 400 });
        }
        updateData.age = parsedAge;
      }
    }

    const user = await prisma.user.update({
      where: { id: session.userId },
      data: updateData,
      select: { id: true, name: true, email: true, avatar: true, age: true, location: true, savedIds: true },
    });
    return NextResponse.json({ user });
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: 'Gagal memperbarui profil.' }, { status: 500 });
  }
}
