import { checkRateLimit, getClientIp, sanitizeText, verifyTurnstileToken } from '@/lib/security';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { signToken } from '@/lib/auth';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit('auth:' + ip, 10, 60_000)) {
    return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi 1 menit lagi.' }, { status: 429 });
  }
  try {
    const { name, email, password, age, location } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Nama, email, dan password wajib diisi.' }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Email sudah terdaftar.' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        age: age ? Number(age) : null,
        location: location || null,
      },
      select: { id: true, name: true, email: true, avatar: true, age: true, location: true, savedIds: true },
    });

    const token = await signToken({ userId: user.id, email: user.email });
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set('localwork_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Gagal mendaftarkan akun.' }, { status: 500 });
  }
}

