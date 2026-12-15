import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { ALLOWED_CITIES, sanitizeText, sanitizeImageUrl, checkRateLimit } from '@/lib/security';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cafe = await prisma.cafe.findUnique({
      where: { id },
      include: {
        addedBy: { select: { id: true, name: true } },
        reviews: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!cafe) {
      return NextResponse.json({ error: 'Lokasi tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ cafe });
  } catch (err) {
    console.error('GET /api/cafes/[id] error:', err);
    return NextResponse.json({ error: 'Gagal memuat detail lokasi.' }, { status: 500 });
  }
}
export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!checkRateLimit(`edit-cafe:${session.userId}`, 20, 60_000)) {
      return NextResponse.json({ error: 'Terlalu banyak permintaan.' }, { status: 429 });
    }

    const { id } = await context.params;
    const existing = await prisma.cafe.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Lokasi tidak ditemukan.' }, { status: 404 });
    }

    if (!existing.addedById || existing.addedById !== session.userId) {
      return NextResponse.json({ error: 'Kamu hanya bisa mengedit lokasi yang kamu kirim sendiri.' }, { status: 403 });
    }

    const body = await req.json();
    const nextCity = body.city ? sanitizeText(body.city, 40) : existing.city;
    if (!ALLOWED_CITIES.includes(nextCity as (typeof ALLOWED_CITIES)[number])) {
      return NextResponse.json({ error: 'Kota tidak valid.' }, { status: 400 });
    }

    const nextImageUrl = body.imageUrl !== undefined
      ? (body.imageUrl ? sanitizeImageUrl(body.imageUrl) : null)
      : existing.imageUrl;

    const updated = await prisma.cafe.update({
      where: { id },
      data: {
        name: sanitizeText(body.name, 100) || existing.name,
        city: nextCity,
        area: sanitizeText(body.area, 100) || existing.area,
        imageUrl: nextImageUrl,
        lat: body.lat !== undefined ? (body.lat !== null && body.lat !== '' ? Number(body.lat) : null) : existing.lat,
        lng: body.lng !== undefined ? (body.lng !== null && body.lng !== '' ? Number(body.lng) : null) : existing.lng,
        wifiSpeedMbps: body.wifiSpeedMbps !== undefined ? Math.min(Math.max(Number(body.wifiSpeedMbps) || 50, 1), 10000) : existing.wifiSpeedMbps,
        wifiProvider: sanitizeText(body.wifiProvider, 60) || existing.wifiProvider,
        powerOutlets: sanitizeText(body.powerOutlets, 80) || existing.powerOutlets,
        noiseLevel: sanitizeText(body.noiseLevel, 80) || existing.noiseLevel,
        seatingType: sanitizeText(body.seatingType, 80) || existing.seatingType,
        hasMushola: body.hasMushola !== undefined ? Boolean(body.hasMushola) : existing.hasMushola,
        is24Hours: body.is24Hours !== undefined ? Boolean(body.is24Hours) : existing.is24Hours,
        hasMeetingRoom: body.hasMeetingRoom !== undefined ? Boolean(body.hasMeetingRoom) : existing.hasMeetingRoom,
        hasSpaciousParking: body.hasSpaciousParking !== undefined ? Boolean(body.hasSpaciousParking) : existing.hasSpaciousParking,
        minDrinkPrice: body.minDrinkPrice !== undefined ? Math.min(Math.max(Number(body.minDrinkPrice) || 0, 0), 1000000) : existing.minDrinkPrice,
        openHour: body.is24Hours ? 0 : (body.openHour !== undefined ? Math.min(Math.max(Math.floor(Number(body.openHour)), 0), 23) : existing.openHour),
        closeHour: body.is24Hours ? 24 : (body.closeHour !== undefined ? Math.min(Math.max(Math.floor(Number(body.closeHour)), 0), 24) : existing.closeHour),
      },
      include: {
        addedBy: { select: { id: true, name: true } },
        _count: { select: { reviews: true } },
      },
    });

    return NextResponse.json({ cafe: updated });
  } catch (err) {
    console.error('PUT /api/cafes/[id] error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui lokasi' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.cafe.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Lokasi tidak ditemukan.' }, { status: 404 });
    }

    if (!existing.addedById || existing.addedById !== session.userId) {
      return NextResponse.json({ error: 'Kamu hanya bisa menghapus lokasi yang kamu kirim sendiri.' }, { status: 403 });
    }

    await prisma.cafe.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/cafes/[id] error:', err);
    return NextResponse.json({ error: 'Gagal menghapus lokasi' }, { status: 500 });
  }
}