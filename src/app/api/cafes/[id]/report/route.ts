import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit, sanitizeText } from "@/lib/security";

const ALLOWED_REASONS = [
  "Tutup Permanen / Sementara",
  "Kecepatan WiFi Berubah",
  "Jam Buka Tidak Sesuai",
  "Harga / Fasilitas Berubah",
];

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Login dulu untuk mengirim laporan." }, { status: 401 });
    }

    const rate = checkRateLimit(`report:${user.userId}`, 5, 60_000);
    if (!rate) {
      return NextResponse.json({ error: "Terlalu banyak laporan, coba lagi nanti." }, { status: 429 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const reason = sanitizeText(body?.reason, 80);
    const details = sanitizeText(body?.details, 300);

    if (!ALLOWED_REASONS.includes(reason)) {
      return NextResponse.json({ error: "Kategori laporan tidak valid." }, { status: 400 });
    }

    const cafe = await prisma.cafe.findUnique({ where: { id }, select: { id: true } });
    if (!cafe) {
      return NextResponse.json({ error: "Kafe tidak ditemukan." }, { status: 404 });
    }

    await prisma.cafeReport.create({
      data: {
        cafeId: id,
        userId: user.userId,
        reason,
        details,
      },
    });

    return NextResponse.json({ ok: true, message: "Laporan diterima untuk verifikasi komunitas." });
  } catch {
    return NextResponse.json({ error: "Gagal mengirim laporan." }, { status: 500 });
  }
}