import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { signToken, getAuthCookieOptions } from '@/lib/auth';
import { checkRateLimit, getClientIp, verifyTurnstileToken } from '@/lib/security';

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit('login:' + ip, 10, 5 * 60_000)) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Format request tidak valid.' }, { status: 400 });
    }

    const isHuman = await verifyTurnstileToken(body.turnstileToken, ip);
    if (!isHuman) {
      return NextResponse.json(
        { error: 'Silakan selesaikan verifikasi keamanan terlebih dahulu.' },
        { status: 400 }
      );
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password || email.length > 254 || password.length > 128) {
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

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      avatar: userRecord.avatar,
      age: userRecord.age,
      location: userRecord.location,
      savedIds: userRecord.savedIds,
    };

    const token = await signToken({ userId: user.id, email: user.email });
    const res = NextResponse.json({ user });
    res.cookies.set('localwork_token', token, getAuthCookieOptions());
    return res;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Gagal masuk.' }, { status: 500 });
  }
}
