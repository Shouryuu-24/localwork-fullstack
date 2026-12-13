import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await cookies();
    const { id } = await context.params;
    const cafe = await prisma.cafe.findUnique({
      where: { id },
      include: {
        addedBy: { select: { id: true, name: true } },
        reviews: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { id: true, name: true, avatar: true, location: true } },
          },
        },
      },
    });

    if (!cafe) {
      return NextResponse.json({ error: 'Kafe tidak ditemukan' }, { status: 404 });
    }
    return NextResponse.json({ cafe });
  } catch (err) {
    console.error('GET /api/cafes/[id] error:', err);
    return NextResponse.json({ error: 'Gagal memuat detail kafe' }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu' }, { status: 401 });
    }

    await cookies();
    const { id } = await context.params;
    const existing = await prisma.cafe.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Kafe tidak ditemukan' }, { status: 404 });
    }
    if (existing.addedById !== session.userId) {
      return NextResponse.json({ error: 'Kamu hanya bisa mengedit lokasi yang kamu kirim sendiri' }, { status: 403 });
    }

    const body = await req.json();
    const updated = await prisma.cafe.update({
      where: { id },
      data: {
        name: String(body.name ?? existing.name).trim(),
        city: String(body.city ?? existing.city).trim(),
        area: String(body.area ?? existing.area).trim(),
        lat: body.lat !== undefined ? (body.lat === '' || body.lat === null ? null : Number(body.lat)) : existing.lat,
        lng: body.lng !== undefined ? (body.lng === '' || body.lng === null ? null : Number(body.lng)) : existing.lng,
        wifiSpeedMbps: body.wifiSpeedMbps !== undefined ? Number(body.wifiSpeedMbps) : existing.wifiSpeedMbps,
        wifiProvider: String(body.wifiProvider ?? existing.wifiProvider).trim(),
        powerOutlets: String(body.powerOutlets ?? existing.powerOutlets).trim(),
        noiseLevel: String(body.noiseLevel ?? existing.noiseLevel).trim(),
        seatingType: String(body.seatingType ?? existing.seatingType).trim(),
        hasMushola: body.hasMushola !== undefined ? Boolean(body.hasMushola) : existing.hasMushola,
        is24Hours: body.is24Hours !== undefined ? Boolean(body.is24Hours) : existing.is24Hours,
        hasMeetingRoom: body.hasMeetingRoom !== undefined ? Boolean(body.hasMeetingRoom) : existing.hasMeetingRoom,
        hasSpaciousParking: body.hasSpaciousParking !== undefined ? Boolean(body.hasSpaciousParking) : existing.hasSpaciousParking,
        minDrinkPrice: body.minDrinkPrice !== undefined ? Number(body.minDrinkPrice) : existing.minDrinkPrice,
        openHour: body.is24Hours ? 0 : (body.openHour !== undefined ? Number(body.openHour) : existing.openHour),
        closeHour: body.is24Hours ? 24 : (body.closeHour !== undefined ? Number(body.closeHour) : existing.closeHour),
        lastVerified: 'Diperbarui baru saja',
      },
      include: {
        addedBy: { select: { id: true, name: true } },
        _count: { select: { reviews: true } },
      },
    });

    return NextResponse.json({ cafe: updated });
  } catch (err) {
    console.error('PATCH /api/cafes/[id] error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui data lokasi' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu' }, { status: 401 });
    }

    await cookies();
    const { id } = await context.params;
    const existing = await prisma.cafe.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Kafe tidak ditemukan' }, { status: 404 });
    }
    if (existing.addedById !== session.userId) {
      return NextResponse.json({ error: 'Kamu hanya bisa menghapus lokasi yang kamu kirim sendiri' }, { status: 403 });
    }

    await prisma.cafe.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/cafes/[id] error:', err);
    return NextResponse.json({ error: 'Gagal menghapus lokasi' }, { status: 500 });
  }
}