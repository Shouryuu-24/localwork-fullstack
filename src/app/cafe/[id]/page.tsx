'use client';
import PersonalThemeBackground from '@/components/PersonalThemeBackground';

import PhotoLightbox from '@/components/PhotoLightbox';
import CafeMap from '@/components/CafeMap';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, ArrowUpRight, Check, Copy, Send, Clock, Wifi, Plug,
  Volume2, Armchair, MapPin
} from 'lucide-react';

type ThemeMode = 'light' | 'dark' | 'system';

interface ReviewItem {
  id: string;
  comment: string;
  testedWifi?: number | null;
  workComfort: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatar?: string | null;
    location?: string | null;
  };
}

interface CafeDetail {
  id: string;
  name: string;
  city: string;
  area: string;
  lat?: number | null;
  lng?: number | null;
  wifiSpeedMbps: number;
  wifiProvider: string;
  powerOutlets: string;
  noiseLevel: string;
  seatingType: string;
  hasMushola: boolean;
  is24Hours: boolean;
  hasMeetingRoom: boolean;
  hasSpaciousParking: boolean;
  minDrinkPrice: number;
  openHour: number;
  closeHour: number;
  lastVerified: string;
  addedBy?: { id: string; name: string } | null;
  reviews: ReviewItem[];
}

function getOpenStatus(cafe: { is24Hours: boolean; openHour: number; closeHour: number }) {
  if (cafe.is24Hours) return { isOpen: true, label: '24 Jam' };
  const nowHour = new Date().getHours();
  const isOpen =
    cafe.closeHour > cafe.openHour
      ? nowHour >= cafe.openHour && nowHour < cafe.closeHour
      : nowHour >= cafe.openHour || nowHour < cafe.closeHour;
  const openStr = String(cafe.openHour).padStart(2, '0') + '.00';
  const closeStr = String(cafe.closeHour).padStart(2, '0') + '.00';
  return {
    isOpen,
    label: isOpen ? `Buka s/d ${closeStr}` : `Tutup (Buka ${openStr})`,
  };
}

function useResolvedDark(): boolean {
  const [isDark, setIsDark] = useState(true);
  useEffect(() => {
    const saved = (localStorage.getItem('localwork_theme') as ThemeMode | null) || 'system';
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const compute = () => (saved === 'dark' ? true : saved === 'light' ? false : media.matches);
    setIsDark(compute());
    const onChange = () => setIsDark(compute());
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return isDark;
}

function CafeDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const isDark = useResolvedDark();

  const [cafe, setCafe] = useState<CafeDetail | null>(null);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Form ulasan lapangan
  const [comment, setComment] = useState('');
  const [testedWifi, setTestedWifi] = useState('');
  const [workComfort, setWorkComfort] = useState('Nyaman untuk fokus');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [reviewImage, setReviewImage] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 800;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setReviewImage(canvas.toDataURL('image/jpeg', 0.72));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }
  const [checkInCount, setCheckInCount] = useState(0);
  const [checkInList, setCheckInList] = useState<Array<{ id: string; userName: string; status: string }>>([]);
  const [checkingIn, setCheckingIn] = useState(false);

  async function handleCheckIn(action: 'checkin' | 'checkout' = 'checkin') {
    if (!currentUser) {
      alert('Login dulu untuk melakukan Check-In WFC!');
      return;
    }
    setCheckingIn(true);
    try {
      const res = await fetch(`/api/cafes/${params.id}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, status: 'Sedang WFC di sini' }),
      });
      if (res.ok) {
        const data = await res.json();
        setCheckInCount(data.count || 0);
        setCheckInList(data.checkIns || []);
      }
    } finally {
      setCheckingIn(false);
    }
  }

  useEffect(() => {
    async function load() {
      try {
        const [cafeRes, meRes] = await Promise.all([
          fetch(`/api/cafes/${params.id}`),
          fetch('/api/auth/me'),
        ]);
        const cafeData = await cafeRes.json();
        const meData = await meRes.json();
        if (cafeData.cafe) setCafe(cafeData.cafe);
        const ciRes = await fetch(`/api/cafes/${params.id}/checkin`);
        if (ciRes.ok) {
          const ciData = await ciRes.json();
          setCheckInCount(ciData.count || 0);
          setCheckInList(ciData.checkIns || []);
        }
        if (meData.user) setCurrentUser(meData.user);
      } finally {
        setLoading(false);
      }
    }
    if (params.id) load();
  }, [params.id]);

  function handleCopyMeetingInfo() {
    if (!cafe) return;
    const mapsUrl =
      cafe.lat != null && cafe.lng != null
        ? `https://www.google.com/maps/search/?api=1&query=${cafe.lat},${cafe.lng}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${cafe.name} ${cafe.area} ${cafe.city}`)}`;

    const fasilitas = [
      cafe.hasMeetingRoom ? 'Meeting Room' : null,
      cafe.hasMushola ? 'Mushola' : null,
      cafe.is24Hours ? '24 Jam' : null,
      cafe.hasSpaciousParking ? 'Parkir Luas' : null,
    ].filter(Boolean);

    const summary = [
      `Rekomendasi Lokasi Kerja / Rapat — ${cafe.name}`,
      `Alamat: ${cafe.area}, ${cafe.city}`,
      `WiFi: ${cafe.wifiSpeedMbps} Mbps (${cafe.wifiProvider})`,
      `Colokan: ${cafe.powerOutlets}`,
      fasilitas.length ? `Fasilitas: ${fasilitas.join(', ')}` : null,
      `Google Maps: ${mapsUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) {
      router.push('/login');
      return;
    }
    if (!comment.trim()) return;
    setFormError('');
    setSubmitting(true);

    try {
      const res = await fetch(`/api/cafes/${params.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comment: comment.trim(),
          testedWifi: testedWifi.trim() ? Number(testedWifi) : null,
          workComfort,
          imageUrl: reviewImage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Gagal mengirim catatan.');
        setSubmitting(false);
        return;
      }
      if (cafe && data.review) {
        setCafe({
          ...cafe,
          wifiSpeedMbps: testedWifi.trim() ? Number(testedWifi) : cafe.wifiSpeedMbps,
          lastVerified: testedWifi.trim() ? 'Diverifikasi pengunjung' : cafe.lastVerified,
          reviews: [data.review, ...cafe.reviews],
        });
        setComment('');
        setReviewImage(null);
        setTestedWifi('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const t = {
    page: isDark ? 'bg-[#141311] text-[#F3EFE6]' : 'bg-[#F6F3EC] text-[#1C1917]',
    borderMain: isDark ? 'border-[#F3EFE6]' : 'border-[#1C1917]',
    borderSubtle: isDark ? 'border-[#F3EFE6]/15' : 'border-[#1C1917]/15',
    borderGrid: isDark ? 'border-[#F3EFE6]/20' : 'border-[#1C1917]/20',
    textMuted: isDark ? 'text-[#A8A29E]' : 'text-[#78716C]',
    textSecondary: isDark ? 'text-[#D6D3D1]' : 'text-[#57534E]',
    accentText: isDark ? 'text-[#F59E0B]' : 'text-[#B45309]',
    cardBg: isDark ? 'bg-[#181614]' : 'bg-[#EFECE4]',
    inputBg: isDark ? 'bg-[#22201D] text-[#F3EFE6] border-[#F3EFE6]/25' : 'bg-white text-[#1C1917] border-[#1C1917]/25',
    btnPrimary: isDark
      ? 'border-[#F3EFE6] bg-[#F3EFE6] text-[#141311] hover:bg-[#D97706] hover:border-[#D97706] hover:text-white'
      : 'border-[#1C1917] bg-[#1C1917] text-[#F6F3EC] hover:bg-[#B45309] hover:border-[#B45309]',
    btnOutline: isDark
      ? 'border-[#F3EFE6]/30 text-[#F3EFE6] hover:border-[#F3EFE6]'
      : 'border-[#1C1917]/30 text-[#1C1917] hover:border-[#1C1917]',
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center font-mono text-xs uppercase tracking-widest ${t.page} ${t.textMuted}`}>
        Memuat catatan lapangan...
      </div>
    );
  }

  if (!cafe) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center gap-4 px-5 ${t.page}`}>
        <p className="text-base font-semibold">Lokasi tidak ditemukan.</p>
        <Link href="/" className={`border px-4 py-2 text-xs font-mono uppercase ${t.btnOutline}`}>
          Kembali ke Indeks
        </Link>
      </div>
    );
  }

  const status = getOpenStatus(cafe);
  const mapsUrl =
    cafe.lat != null && cafe.lng != null
      ? `https://www.google.com/maps/search/?api=1&query=${cafe.lat},${cafe.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${cafe.name} ${cafe.area} ${cafe.city}`)}`;

  return (
    <div className={`min-h-screen transition-colors duration-200 ${t.page}`}>
      <PersonalThemeBackground />
      <header className={`border-b ${t.borderSubtle}`}>
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 text-xs font-mono transition-colors ${t.textMuted} hover:${isDark ? 'text-[#F3EFE6]' : 'text-[#1C1917]'}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Indeks</span>
          </Link>
          <Link href="/" className="text-lg font-black tracking-tighter uppercase">
            LocalWork<span className={t.accentText}>.</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 pt-10 pb-20">
        {/* Header Lokasi */}
        <section className={`border-b pb-8 mb-8 ${t.borderMain}`}>
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono mb-3">
            <span className={t.accentText}>{cafe.city.toUpperCase()}</span>
            <span className={t.textMuted}>&bull;</span>
            <span
              className={`border px-2 py-0.5 text-[11px] font-semibold ${
                status.isOpen
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                  : 'border-red-500/40 bg-red-500/10 text-red-400'
              }`}
            >
              {status.label}
            </span>
            <span className={t.textMuted}>&bull; Verifikasi: {cafe.lastVerified}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight mb-2">
            {cafe.name}
          </h1>
          <p className={`text-sm flex items-center gap-1.5 ${t.textSecondary}`}>
            <MapPin className="h-4 w-4 shrink-0" />
            <span>{cafe.area}</span>
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${t.btnPrimary}`}
            >
              <span>Buka di Google Maps</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={handleCopyMeetingInfo}
              className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${t.btnOutline}`}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Info Rapat Tersalin!' : 'Salin Info Rapat Tim'}</span>
            </button>
          </div>
        </section>

        {/* Spesifikasi Teknis */}
        <section className={`grid grid-cols-1 sm:grid-cols-2 border-t border-l mb-10 ${t.borderGrid}`}>
          <div className={`border-r border-b p-5 ${t.borderGrid}`}>
            <span className={`flex items-center gap-1.5 text-[11px] font-mono uppercase mb-1 ${t.textMuted}`}>
              <Wifi className="h-3.5 w-3.5" /> Koneksi Internet
            </span>
            <p className="text-xl font-bold">{cafe.wifiSpeedMbps} Mbps</p>
            <p className={`text-xs mt-0.5 ${t.textSecondary}`}>{cafe.wifiProvider}</p>
          </div>

          <div className={`border-r border-b p-5 ${t.borderGrid}`}>
            <span className={`flex items-center gap-1.5 text-[11px] font-mono uppercase mb-1 ${t.textMuted}`}>
              <Plug className="h-3.5 w-3.5" /> Akses Colokan Listrik
            </span>
            <p className="text-base font-semibold">{cafe.powerOutlets}</p>
            <p className={`text-xs mt-0.5 ${t.textSecondary}`}>
              Min. minuman Rp {cafe.minDrinkPrice.toLocaleString('id-ID')}
            </p>
          </div>

          <div className={`border-r border-b p-5 ${t.borderGrid}`}>
            <span className={`flex items-center gap-1.5 text-[11px] font-mono uppercase mb-1 ${t.textMuted}`}>
              <Volume2 className="h-3.5 w-3.5" /> Tingkat Kebisingan
            </span>
            <p className="text-base font-semibold">{cafe.noiseLevel}</p>
          </div>

          <div className={`border-r border-b p-5 ${t.borderGrid}`}>
            <span className={`flex items-center gap-1.5 text-[11px] font-mono uppercase mb-1 ${t.textMuted}`}>
              <Armchair className="h-3.5 w-3.5" /> Meja & Kursi Kerja
            </span>
            <p className="text-base font-semibold">{cafe.seatingType}</p>
          </div>
        </section>

        {/* Fasilitas & Jam */}
        <section className={`border p-5 mb-12 flex flex-wrap items-center justify-between gap-4 ${t.borderGrid} ${t.cardBg} backdrop-blur-sm`}>
          <div className="flex flex-wrap gap-3 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {cafe.is24Hours
                ? 'Buka 24 Jam'
                : `Jam ${String(cafe.openHour).padStart(2, '0')}.00 - ${String(cafe.closeHour).padStart(2, '0')}.00`}
            </span>
            {cafe.hasMushola && <span>&bull; Mushola</span>}
            {cafe.hasMeetingRoom && <span>&bull; Meeting Room</span>}
            {cafe.hasSpaciousParking && <span>&bull; Parkir Luas</span>}
          </div>
          {cafe.addedBy && (
            <span className={`text-[11px] font-mono ${t.textMuted}`}>
              Ditambahkan oleh {cafe.addedBy.name}
            </span>
          )}
        </section>

        {/* Catatan Lapangan & Review */}
        <section>
          <div className="flex items-baseline justify-between mb-6">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Catatan Pengunjung ({cafe.reviews.length})
            </h2>
            <span className={`text-xs font-mono ${t.textMuted}`}>
              Update kondisi WiFi & suasana nyata
            </span>
          </div>

          <form onSubmit={handleReviewSubmit} className={`border p-5 sm:p-6 mb-8 space-y-4 ${t.borderGrid} ${t.cardBg} backdrop-blur-sm`}>
            <p className="text-xs font-mono uppercase tracking-wider">
              {currentUser ? `Tulis catatan sebagai ${currentUser.name}` : 'Masuk untuk menulis catatan lapangan'}
            </p>

            {formError && (
              <div className="border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                {formError}
              </div>
            )}

            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ceritakan pengalaman kerja atau meeting di sini (misal: AC dingin, sinyal stabil buat Zoom, parkir motor gampang)..."
              className={`w-full border px-3.5 py-2.5 text-sm focus:outline-none ${t.inputBg}`}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block text-[11px] font-mono uppercase mb-1 ${t.textMuted}`}>
                  Hasil Speedtest WiFi (Mbps — Opsional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={testedWifi}
                  onChange={(e) => setTestedWifi(e.target.value)}
                  placeholder="Contoh: 115"
                  className={`w-full border px-3 py-2 text-sm focus:outline-none ${t.inputBg}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-mono uppercase mb-1 ${t.textMuted}`}>
                  Kenyamanan Kerja
                </label>
                <select
                  value={workComfort}
                  onChange={(e) => setWorkComfort(e.target.value)}
                  className={`w-full border px-3 py-2 text-sm focus:outline-none ${t.inputBg}`}
                >
                  <option value="Nyaman untuk fokus">Nyaman untuk fokus</option>
                  <option value="Cocok buat rapat tim">Cocok buat rapat tim</option>
                  <option value="Santai & kasual">Santai & kasual</option>
                  <option value="Cukup ramai di jam makan siang">Cukup ramai di jam makan siang</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${t.btnPrimary}`}
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submitting ? 'Mengirim...' : currentUser ? 'Kirim Catatan' : 'Masuk & Kirim'}</span>
              </button>
            </div>
          </form>

          {cafe.reviews.length === 0 ? (
            <div className={`border p-8 text-center text-xs font-mono ${t.borderSubtle} ${t.textMuted}`}>
              Belum ada catatan pengunjung untuk tempat ini. Jadilah yang pertama berbagi pengalaman.
            </div>
          ) : (
            <div className="space-y-4">
              {cafe.reviews.map((rev) => (
                <article key={rev.id} className={`border p-5 ${t.borderSubtle}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2.5">
                      {rev.user.avatar ? (
                        <img
                          src={rev.user.avatar}
                          alt={rev.user.name}
                          className="h-7 w-7 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                            isDark ? 'bg-[#F3EFE6] text-[#141311]' : 'bg-[#1C1917] text-[#F6F3EC]'
                          }`}
                        >
                          {rev.user.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <p className="text-xs font-semibold">{rev.user.name}</p>
                        <p className={`text-[11px] font-mono ${t.textMuted}`}>
                          {rev.workComfort}
                          {rev.user.location ? ` • ${rev.user.location}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      {rev.testedWifi && (
                        <span className={`border border-[#B45309]/40 bg-[#B45309]/15 px-2 py-0.5 font-semibold ${t.accentText}`}>
                          WiFi {rev.testedWifi} Mbps
                        </span>
                      )}
                      <span className={t.textMuted}>
                        {new Date(rev.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>

                  <p className={`text-sm leading-relaxed ${t.textSecondary}`}>{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
                  <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                🟢 LIVE WORK SESSION ({checkInCount} ORANG SEDANG WFC)
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {checkInList.length > 0
                  ? `Aktif sekarang: ${checkInList.map((c) => c.userName).join(', ')}`
                  : 'Belum ada yang check-in dalam 3 jam terakhir. Jadi yang pertama!'}
              </p>
            </div>
            <button
              type="button"
              disabled={checkingIn}
              onClick={() => handleCheckIn('checkin')}
              className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer disabled:opacity-50"
            >
              {checkingIn ? 'Memproses...' : '💻 Check-In WFC di Sini'}
            </button>
          </div>

          {typeof cafe.lat === 'number' && typeof cafe.lng === 'number' && (
            <div className="mt-6 rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                  📍 Lokasi & Navigasi Lapangan
                </span>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${cafe.lat},${cafe.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition"
                >
                  🧭 Buka Rute di Google Maps
                </a>
              </div>
                            <div className="max-h-56 overflow-hidden rounded-xl border border-zinc-800 [&_.leaflet-container]:!h-52">
                <CafeMap cafes={[cafe as never]} onSelectCafe={() => {}} />
              </div>
            </div>
          )}
        </section>
      </main>
          <PhotoLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
export default function CafeDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center font-mono text-xs uppercase tracking-widest opacity-60">
          Memuat catatan lapangan...
</div>
      }
    >
      <CafeDetailContent />
    </Suspense>
  );
}