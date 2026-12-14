import { checkRateLimit, getClientIp, sanitizeText } from '@/lib/security';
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
  const ip = getClientIp(req);
  if (!checkRateLimit('cafes:' + ip, 8, 60_000)) {
    return NextResponse.json({ error: 'Terlalu banyak permintaan. Tunggu sebentar.' }, { status: 429 });
  }
  try {
    const session = await getSessionUser();
    const body = await req.json();
    const rawImageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    const validImageUrl =
      rawImageUrl.startsWith('https://') ||
      rawImageUrl.startsWith('http://') ||
      (rawImageUrl.startsWith('data:image/') && rawImageUrl.length < 450000)
        ? rawImageUrl
        : null;

    const cafe = await prisma.cafe.create({
      data: {
        name: String(body.name || '').trim(),
        city: String(body.city || 'Jakarta').trim(),
        area: String(body.area || '').trim(),
        lat: body.lat != null && body.lat !== '' ? Number(body.lat) : null,
        lng: body.lng != null && body.lng !== '' ? Number(body.lng) : null,
        wifiSpeedMbps: Number(body.wifiSpeedMbps) || 50,
        wifiProvider: String(body.wifiProvider || 'Fiber Optic').trim(),
        powerOutlets: String(body.powerOutlets || 'Banyak di area indoor').trim(),
        noiseLevel: String(body.noiseLevel || 'Tenang â€” fokus kerja').trim(),
        seatingType: String(body.seatingType || 'Meja kerja & kursi kayu').trim(),
        hasMushola: Boolean(body.hasMushola),
        is24Hours: Boolean(body.is24Hours),
        hasMeetingRoom: Boolean(body.hasMeetingRoom),
        hasSpaciousParking: Boolean(body.hasSpaciousParking),
        minDrinkPrice: Number(body.minDrinkPrice) || 25000,
        openHour: body.is24Hours ? 0 : (Number(body.openHour) || 8),
        closeHour: body.is24Hours ? 24 : (Number(body.closeHour) || 22),
        lastVerified: 'Baru saja',
        addedById: session?.userId || null,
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


