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
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email dan password wajib diisi.' }, { status: 400 });
    }

    const userRecord = await prisma.user.findUnique({ where: { email } });
    if (!userRecord) {
      return NextResponse.json({ error: 'Email atau password salah.' }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, userRecord.password);
    if (!valid) {
      return NextResponse.json({ error: 'Email atau password salah.' }, { status: 401 });
    }

    const { password: _, ...user } = userRecord;
    const token = await signToken({ userId: user.id, email: user.email });
    const res = NextResponse.json({ user });
    res.cookies.set('localwork_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Gagal masuk.' }, { status: 500 });
  }
}

