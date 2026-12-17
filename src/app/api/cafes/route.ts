import { ALLOWED_CITIES, sanitizeText, sanitizeImageUrl, checkRateLimit, getClientIp } from '@/lib/security';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

const INITIAL_CAFES = [
  {
    name: 'Kopi Kalyan Cikajang',
    city: 'Jakarta',
    area: 'Senopati, Jakarta Selatan',
    lat: -6.2383,
    lng: 106.8115,
    wifiSpeedMbps: 120,
    wifiProvider: 'Biznet Dedicated',
    powerOutlets: 'Banyak di setiap meja',
    noiseLevel: 'Tenang â€” fokus kerja',
    seatingType: 'Meja kerja kayu & kursi ergonomis',
    hasMushola: true,
    is24Hours: false,
    hasMeetingRoom: true,
    hasSpaciousParking: true,
    minDrinkPrice: 32000,
    openHour: 7,
    closeHour: 22,
    lastVerified: 'Hari ini',
  },
  {
    name: 'Tanamera Coffee Ahmad Dahlan',
    city: 'Jakarta',
    area: 'Kebayoran Baru, Jakarta Selatan',
    lat: -6.2442,
    lng: 106.7944,
    wifiSpeedMbps: 85,
    wifiProvider: 'CBN Fiber',
    powerOutlets: 'Tersedia di dinding',
    noiseLevel: 'Sedang â€” diskusi ringan',
    seatingType: 'Meja panjang komunal',
    hasMushola: true,
    is24Hours: false,
    hasMeetingRoom: false,
    hasSpaciousParking: false,
    minDrinkPrice: 35000,
    openHour: 7,
    closeHour: 21,
    lastVerified: '2 hari lalu',
  },
  {
    name: 'Kopi Toko Djawa Braga',
    city: 'Bandung',
    area: 'Braga, Sumur Bandung',
    lat: -6.9175,
    lng: 107.6093,
    wifiSpeedMbps: 95,
    wifiProvider: 'Biznet Home',
    powerOutlets: 'Cukup di lantai 2',
    noiseLevel: 'Sedang (Vibe klasik produktif)',
    seatingType: 'Meja Kayu & Balkon',
    hasMushola: false,
    is24Hours: false,
    hasMeetingRoom: false,
    hasSpaciousParking: false,
    minDrinkPrice: 24000,
    openHour: 8,
    closeHour: 22,
    lastVerified: '3 hari lalu',
  },
  {
    name: 'Ekologi Desk & Coffee',
    city: 'Yogyakarta',
    area: 'Condongcatur, Sleman',
    lat: -7.7569,
    lng: 110.3963,
    wifiSpeedMbps: 150,
    wifiProvider: 'Iconnet + Biznet Backup',
    powerOutlets: 'Melimpah di setiap sudut',
    noiseLevel: 'Sangat Tenang (Coworking Zone)',
    seatingType: 'Meja Kerja & Beanbag',
    hasMushola: true,
    is24Hours: true,
    hasMeetingRoom: true,
    hasSpaciousParking: true,
    minDrinkPrice: 20000,
    openHour: 0,
    closeHour: 24,
    lastVerified: 'Hari ini',
  },
];

export async function GET() {
  try {
    // Memaksa Next.js 16 (cacheComponents) menjalankan GET ini secara dinamis tanpa cache statis
    await cookies();

    const count = await prisma.cafe.count();
    if (count === 0) {
      await prisma.cafe.createMany({ data: INITIAL_CAFES });
    }

    const reviewCount = await prisma.review.count();
    if (reviewCount === 0) {
      const firstUser = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
      const existingCafes = await prisma.cafe.findMany({ take: 4, orderBy: { createdAt: 'asc' } });
      if (firstUser && existingCafes.length > 0) {
        const sampleNotes = [
          {
            comment: 'WiFi kencang dan stabil buat Zoom meeting berjam-jam. Colokan ada di hampir setiap meja kayu.',
            testedWifi: existingCafes[0].wifiSpeedMbps,
            workComfort: 'Cocok buat rapat tim',
          },
          {
            comment: 'Suasana tenang di pagi sampai sore hari, meja komunalnya luas untuk buka laptop dan dokumen.',
            testedWifi: existingCafes[1]?.wifiSpeedMbps ?? 85,
            workComfort: 'Nyaman untuk fokus',
          },
          {
            comment: 'Lantai 2 cukup kondusif buat kerja santai, kopi enak dan harga masih bersahabat.',
            testedWifi: existingCafes[2]?.wifiSpeedMbps ?? 95,
            workComfort: 'Santai & kasual',
          },
        ];

        for (let i = 0; i < Math.min(existingCafes.length, sampleNotes.length); i++) {
          await prisma.review.create({
            data: {
              cafeId: existingCafes[i].id,
              userId: firstUser.id,
              comment: sampleNotes[i].comment,
              testedWifi: sampleNotes[i].testedWifi,
              workComfort: sampleNotes[i].workComfort,
            },
          });
        }
      }
    }

    const cafes = await prisma.cafe.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        addedBy: { select: { id: true, name: true } },
        _count: { select: { reviews: true } },
      },
    });

    const seenKeys = new Set<string>();
    const uniqueCafes = [];
    const duplicateIds: string[] = [];

    for (const c of cafes) {
      const key = `${c.name.trim().toLowerCase()}::${c.city.trim().toLowerCase()}`;
      if (seenKeys.has(key)) {
        duplicateIds.push(c.id);
      } else {
        seenKeys.add(key);
        uniqueCafes.push(c);
      }
    }

    if (duplicateIds.length > 0) {
      await prisma.cafe.deleteMany({
        where: { id: { in: duplicateIds } },
      });
    }

    return NextResponse.json(
      { cafes: uniqueCafes },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/cafes error:', err);
    return NextResponse.json({ error: 'Gagal memuat data kafe' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Silakan login terlebih dahulu untuk menambah lokasi.' }, { status: 401 });
    }

    if (!checkRateLimit(`create-cafe:${session.userId}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Terlalu banyak permintaan. Coba lagi dalam 1 menit.' }, { status: 429 });
    }

    const body = await req.json();
    const name = sanitizeText(body.name, 100);
    const city = sanitizeText(body.city, 40);
    const area = sanitizeText(body.area, 100);

    if (!name || name.length < 2) {
      return NextResponse.json({ error: 'Nama tempat minimal 2 karakter.' }, { status: 400 });
    }
    if (!ALLOWED_CITIES.includes(city as (typeof ALLOWED_CITIES)[number])) {
      return NextResponse.json({ error: 'Kota tidak valid. Pilih salah satu dari 13 kota yang tersedia.' }, { status: 400 });
    }
    if (!area || area.length < 2) {
      return NextResponse.json({ error: 'Kawasan/alamat wajib diisi.' }, { status: 400 });
    }

    const wifiSpeedMbps = Math.min(Math.max(Number(body.wifiSpeedMbps) || 50, 1), 10000);
    const minDrinkPrice = Math.min(Math.max(Number(body.minDrinkPrice) || 25000, 0), 1000000);
    const openHour = Math.min(Math.max(Math.floor(Number(body.openHour) || 8), 0), 23);
    const closeHour = Math.min(Math.max(Math.floor(Number(body.closeHour) || 22), 0), 24);
    const lat = body.lat !== undefined && body.lat !== null && body.lat !== '' ? (body.lat === '' || body.lat === null || body.lat === undefined ? null : Number(body.lat)) : null;
    const lng = body.lng !== undefined && body.lng !== null && body.lng !== '' ? (body.lng === '' || body.lng === null || body.lng === undefined ? null : Number(body.lng)) : null;

    if (lat !== null && (Number.isNaN(lat) || lat < -90 || lat > 90)) {
      return NextResponse.json({ error: 'Koordinat latitude tidak valid.' }, { status: 400 });
    }
    if (lng !== null && (Number.isNaN(lng) || lng < -180 || lng > 180)) {
      return NextResponse.json({ error: 'Koordinat longitude tidak valid.' }, { status: 400 });
    }

    const cafe = await prisma.cafe.create({
      data: {
        name,
        city,
        area,
        imageUrl: sanitizeImageUrl(body.imageUrl),
        lat,
        lng,
        wifiSpeedMbps,
        wifiProvider: sanitizeText(body.wifiProvider || 'Fiber Optic', 60),
        powerOutlets: sanitizeText(body.powerOutlets || 'Banyak di area indoor', 80),
        noiseLevel: sanitizeText(body.noiseLevel || 'Tenang — fokus kerja', 80),
        seatingType: sanitizeText(body.seatingType || 'Meja kerja & kursi kayu', 80),
        hasMushola: Boolean(body.hasMushola),
        is24Hours: Boolean(body.is24Hours),
        hasMeetingRoom: Boolean(body.hasMeetingRoom),
        hasSpaciousParking: Boolean(body.hasSpaciousParking),
        minDrinkPrice,
        openHour: body.is24Hours ? 0 : openHour,
        closeHour: body.is24Hours ? 24 : closeHour,
        lastVerified: 'Baru saja',
        addedById: session.userId,
      },
      include: {
        addedBy: { select: { id: true, name: true } },
        _count: { select: { reviews: true } },
      },
    });

    return NextResponse.json({ cafe });
  } catch (err) {
    console.error('POST /api/cafes error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan lokasi' }, { status: 500 });
  }
}
