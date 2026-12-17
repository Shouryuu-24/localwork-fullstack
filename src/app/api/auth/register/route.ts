import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { signToken, getAuthCookieOptions } from '@/lib/auth';
import { checkRateLimit, getClientIp, sanitizeText, verifyTurnstileToken } from '@/lib/security';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit('register:' + ip, 5, 10 * 60_000)) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan pendaftaran. Coba lagi beberapa menit lagi.' },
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

    const name = sanitizeText(body.name, 80);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const location = body.location !== undefined ? sanitizeText(body.location, 100) : null;

    let age: number | null = null;
    if (body.age !== undefined && body.age !== null && body.age !== '') {
      const parsedAge = Number(body.age);
      if (!Number.isInteger(parsedAge) || parsedAge < 13 || parsedAge > 120) {
        return NextResponse.json({ error: 'Usia tidak valid.' }, { status: 400 });
      }
      age = parsedAge;
    }

    if (name.length < 2) {
      return NextResponse.json({ error: 'Nama minimal 2 karakter.' }, { status: 400 });
    }
    if (!EMAIL_RE.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Format email tidak valid.' }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: 'Password harus antara 8 hingga 128 karakter.' }, { status: 400 });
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
        age,
        location: location || null,
      },
      select: { id: true, name: true, email: true, avatar: true, age: true, location: true, savedIds: true },
    });

    const token = await signToken({ userId: user.id, email: user.email });
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set('localwork_token', token, getAuthCookieOptions());
    return res;
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Gagal mendaftarkan akun.' }, { status: 500 });
  }
}
