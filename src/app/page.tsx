'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandLogo } from '@/components/BrandLogo';
import { AnimatedHeroHeading } from '@/components/AnimatedHeroHeading';
import {
  Search, Plus, Bookmark, ArrowUpRight, X, LogOut, Check,
  Navigation, Camera, Trash2, MapPin, ZoomIn, ZoomOut, Crop, Move,
  Sun, Moon, Monitor, Copy, Pencil, MessageSquare
} from 'lucide-react';

type ThemeMode = 'light' | 'dark' | 'system';

interface Cafe {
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
  addedById?: string | null;
  addedBy?: { id: string; name: string } | null;
  _count?: { reviews: number };
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar?: string | null;
  age?: number | null;
  location?: string | null;
  savedIds: string[];
}

function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(km: number): string {
  if (km < 1) return Math.round(km * 1000) + ' m';
  return km.toFixed(1) + ' km';
}

function getOpenStatus(
  cafe: { is24Hours?: boolean; openHour?: number; closeHour?: number },
  currentHour?: number
) {
  if (cafe.is24Hours) return { isOpen: true, label: '24 Jam' };
  const open = cafe.openHour ?? 8;
  const close = cafe.closeHour ?? 22;
  const nowHour = currentHour ?? new Date().getHours();
  const isOpen =
    close < open
      ? nowHour >= open || nowHour < close
      : nowHour >= open && nowHour < close;
  const openStr = String(open).padStart(2, '0') + '.00';
  const closeStr = String(close).padStart(2, '0') + '.00';
  return {
    isOpen,
    label: (isOpen ? 'Buka' : 'Tutup') + ' • ' + openStr + ' - ' + closeStr,
  };
}

const EMPTY_CAFE_FORM = {
  name: '',
  city: 'Jakarta',
  area: '',
  lat: '',
  lng: '',
  wifiSpeedMbps: 80,
  wifiProvider: 'Biznet Fiber',
  powerOutlets: 'Banyak di area indoor',
  noiseLevel: 'Tenang â€” fokus kerja',
  seatingType: 'Meja kerja & kursi kayu',
  minDrinkPrice: 28000,
  openHour: 8,
  closeHour: 22,
  hasMushola: false,
  is24Hours: false,
  hasMeetingRoom: false,
  hasSpaciousParking: false,
};

export default function LocalWorkPage() {
  const router = useRouter();
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Theme states
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);

  // Filter & Geolocation states
  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('Semua');
  const [onlySaved, setOnlySaved] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [sortByNearest, setSortByNearest] = useState(false);
  const [locating, setLocating] = useState(false);
  const [filters, setFilters] = useState({
    openNow: false,
    fastWifi: false,
    budgetFriendly: false,
    hasMushola: false,
    is24Hours: false,
    hasMeetingRoom: false,
    hasSpaciousParking: false,
  });

  // Profile modal states
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState<{
    name: string;
    age: string;
    location: string;
    avatar: string | null;
  }>({ name: '', age: '', location: '', avatar: null });
  const [profileSaving, setProfileSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Image Cropper & Zoom states
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const [cropNaturalSize, setCropNaturalSize] = useState<{ w: number; h: number }>({ w: 1, h: 1 });

  // Add / Edit cafe modal states
  const [showCafeModal, setShowCafeModal] = useState(false);
  const [editingCafeId, setEditingCafeId] = useState<string | null>(null);
  const [gettingCafeGps, setGettingCafeGps] = useState(false);
  const [cafeForm, setCafeForm] = useState(EMPTY_CAFE_FORM);

  useEffect(() => {
    const savedTheme = localStorage.getItem('localwork_theme') as ThemeMode | null;
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
      setThemeMode(savedTheme);
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(media.matches);
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  function changeTheme(mode: ThemeMode) {
    setThemeMode(mode);
    localStorage.setItem('localwork_theme', mode);
  }

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark);

  useEffect(() => {
    async function initData() {
      try {
        const [cafesRes, meRes] = await Promise.all([
          fetch('/api/cafes', { cache: 'no-store' }),
          fetch('/api/auth/me', { cache: 'no-store' }),
        ]);
        const cafesData = await cafesRes.json();
        const meData = await meRes.json();
        if (cafesData.cafes) setCafes(cafesData.cafes);
        if (meData.user) setUser(meData.user);
      } catch (err) {
        console.error('Gagal memuat data:', err);
      } finally {
        setLoading(false);
      }
    }
    initData();

    async function refreshCafesOnly() {
      try {
        const res = await fetch('/api/cafes', { cache: 'no-store' });
        const data = await res.json();
        if (data.cafes) setCafes(data.cafes);
      } catch {}
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshCafesOnly();
    };

    window.addEventListener('focus', refreshCafesOnly);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', refreshCafesOnly);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  function handleToggleNearest() {
    if (sortByNearest) {
      setSortByNearest(false);
      return;
    }
    if (userCoords) {
      setSortByNearest(true);
      setSelectedCity('Semua');
      return;
    }
    if (!navigator.geolocation) {
      alert('Browser kamu tidak mendukung deteksi lokasi GPS.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortByNearest(true);
        setSelectedCity('Semua');
        setLocating(false);
      },
      () => {
        setLocating(false);
        alert('Izin lokasi ditolak. Aktifkan izin lokasi di browser untuk memakai fitur Terdekat Saya.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleFillCurrentGpsForCafe() {
    if (!navigator.geolocation) return;
    setGettingCafeGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCafeForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
        }));
        setGettingCafeGps(false);
      },
      () => {
        setGettingCafeGps(false);
        alert('Gagal mengambil titik GPS saat ini.');
      }
    );
  }

  function handleCopyMeetingInfo(cafe: Cafe) {
    const mapsUrl =
      cafe.lat != null && cafe.lng != null
        ? 'https://www.google.com/maps/search/?api=1&query=' + cafe.lat + ',' + cafe.lng
        : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(cafe.name + ' ' + cafe.area + ' ' + cafe.city);

    const fasilitas = [
      cafe.hasMeetingRoom ? 'Meeting Room' : null,
      cafe.hasMushola ? 'Mushola' : null,
      cafe.is24Hours ? '24 Jam' : null,
      cafe.hasSpaciousParking ? 'Parkir Luas' : null,
    ].filter(Boolean);

    const summary = [
      'Rekomendasi Lokasi Kerja / Rapat â€” ' + cafe.name,
      'Alamat: ' + cafe.area + ', ' + cafe.city,
      'WiFi: ' + cafe.wifiSpeedMbps + ' Mbps (' + cafe.wifiProvider + ')',
      'Colokan: ' + cafe.powerOutlets,
      fasilitas.length ? 'Fasilitas: ' + fasilitas.join(', ') : null,
      'Google Maps: ' + mapsUrl,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(summary);
    setCopiedId(cafe.id);
    setTimeout(() => setCopiedId(null), 2200);
  }

  function openAddCafeModal() {
    setEditingCafeId(null);
    setCafeForm(EMPTY_CAFE_FORM);
    setShowCafeModal(true);
  }

  function openEditCafeModal(cafe: Cafe) {
    setEditingCafeId(cafe.id);
    setCafeForm({
      name: cafe.name,
      city: cafe.city,
      area: cafe.area,
      lat: cafe.lat != null ? String(cafe.lat) : '',
      lng: cafe.lng != null ? String(cafe.lng) : '',
      wifiSpeedMbps: cafe.wifiSpeedMbps,
      wifiProvider: cafe.wifiProvider,
      powerOutlets: cafe.powerOutlets,
      noiseLevel: cafe.noiseLevel,
      seatingType: cafe.seatingType,
      minDrinkPrice: cafe.minDrinkPrice,
      openHour: cafe.openHour ?? 8,
      closeHour: cafe.closeHour ?? 22,
      hasMushola: cafe.hasMushola,
      is24Hours: cafe.is24Hours,
      hasMeetingRoom: cafe.hasMeetingRoom,
      hasSpaciousParking: cafe.hasSpaciousParking,
    });
    setShowCafeModal(true);
  }

  async function handleDeleteCafe(cafe: Cafe) {
    if (!confirm('Hapus lokasi "' + cafe.name + '" dari indeks?')) return;
    const res = await fetch('/api/cafes/' + cafe.id, { method: 'DELETE' });
    if (res.ok) {
      setCafes((prev) => prev.filter((c) => c.id !== cafe.id));
    }
  }

  const processedCafes = useMemo(() => {
    const withMeta = cafes.map((c) => {
      const distanceKm =
        userCoords && c.lat != null && c.lng != null
          ? getDistanceKm(userCoords.lat, userCoords.lng, c.lat, c.lng)
          : null;
      const openStatus = getOpenStatus(c);
      return { ...c, distanceKm, openStatus };
    });

    const filtered = withMeta.filter((c) => {
      const matchSearch =
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.area.toLowerCase().includes(search.toLowerCase()) ||
        c.city.toLowerCase().includes(search.toLowerCase());
      const matchCity = selectedCity === 'Semua' || c.city === selectedCity;
      const matchSaved = !onlySaved || (user?.savedIds?.includes(c.id) ?? false);
      const matchOpenNow = !filters.openNow || c.openStatus.isOpen;
      const matchFastWifi = !filters.fastWifi || c.wifiSpeedMbps >= 100;
      const matchBudget = !filters.budgetFriendly || c.minDrinkPrice <= 25000;
      const matchMushola = !filters.hasMushola || c.hasMushola;
      const match24 = !filters.is24Hours || c.is24Hours;
      const matchMeeting = !filters.hasMeetingRoom || c.hasMeetingRoom;
      const matchParking = !filters.hasSpaciousParking || c.hasSpaciousParking;
      return (
        matchSearch &&
        matchCity &&
        matchSaved &&
        matchOpenNow &&
        matchFastWifi &&
        matchBudget &&
        matchMushola &&
        match24 &&
        matchMeeting &&
        matchParking
      );
    });

    if (sortByNearest && userCoords) {
      return [...filtered].sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    return filtered;
  }, [cafes, search, selectedCity, onlySaved, filters, user, userCoords, sortByNearest]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setOnlySaved(false);
    router.refresh();
  }

  function openProfileModal() {
    if (!user) return;
    setProfileForm({
      name: user.name || '',
      age: user.age != null ? String(user.age) : '',
      location: user.location || '',
      avatar: user.avatar || null,
    });
    setCropSrc(null);
    setShowProfileModal(true);
  }

  function startCropWithImage(src: string) {
    const img = new Image();
    img.onload = () => {
      setCropNaturalSize({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
      cropImgRef.current = img;
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
      setCropSrc(src);
    };
    img.src = src;
  }

  function handleAvatarFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      if (result) startCropWithImage(result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleCropPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingCrop(true);
    dragStartRef.current = { x: e.clientX - cropOffset.x, y: e.clientY - cropOffset.y };
  }

  function handleCropPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDraggingCrop) return;
    setCropOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  }

  function handleCropPointerUp() {
    setIsDraggingCrop(false);
  }

  function applyCroppedImage() {
    if (!cropImgRef.current) return;
    const img = cropImgRef.current;
    const previewBoxSize = 220;
    const outputSize = 300;

    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const baseScale = Math.max(previewBoxSize / cropNaturalSize.w, previewBoxSize / cropNaturalSize.h);
    const totalScale = baseScale * cropZoom;
    const ratio = outputSize / previewBoxSize;

    const drawW = cropNaturalSize.w * totalScale * ratio;
    const drawH = cropNaturalSize.h * totalScale * ratio;
    const drawX = (outputSize - drawW) / 2 + cropOffset.x * ratio;
    const drawY = (outputSize - drawH) / 2 + cropOffset.y * ratio;

    ctx.fillStyle = isDark ? '#141311' : '#F6F3EC';
    ctx.fillRect(0, 0, outputSize, outputSize);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const croppedBase64 = canvas.toDataURL('image/jpeg', 0.85);
    setProfileForm((prev) => ({ ...prev, avatar: croppedBase64 }));
    setCropSrc(null);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !profileForm.name.trim()) return;
    setProfileSaving(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileForm.name.trim(),
          age: profileForm.age.trim() === '' ? null : Number(profileForm.age),
          location: profileForm.location.trim() || null,
          avatar: profileForm.avatar,
        }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
        setShowProfileModal(false);
      }
    } finally {
      setProfileSaving(false);
    }
  }

  async function toggleSaveCafe(cafeId: string) {
    if (!user) {
      router.push('/login');
      return;
    }
    const exists = user.savedIds.includes(cafeId);
    const updatedIds = exists
      ? user.savedIds.filter((id) => id !== cafeId)
      : [...user.savedIds, cafeId];

    setUser({ ...user, savedIds: updatedIds });
    await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ savedIds: updatedIds }),
    });
  }

  async function handleSaveCafeForm(e: React.FormEvent) {
    e.preventDefault();
    const endpoint = editingCafeId ? '/api/cafes/' + editingCafeId : '/api/cafes';
    const method = editingCafeId ? 'PATCH' : 'POST';

    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...cafeForm,
        lat: cafeForm.lat ? Number(cafeForm.lat) : null,
        lng: cafeForm.lng ? Number(cafeForm.lng) : null,
      }),
    });
    const data = await res.json();
    if (res.ok && data.cafe) {
      if (editingCafeId) {
        setCafes((prev) => prev.map((c) => (c.id === editingCafeId ? data.cafe : c)));
      } else {
        setCafes((prev) => [data.cafe, ...prev]);
      }
      setShowCafeModal(false);
      setEditingCafeId(null);
      setCafeForm(EMPTY_CAFE_FORM);
    }
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const cropBoxSize = 220;
  const cropBaseScale = Math.max(cropBoxSize / cropNaturalSize.w, cropBoxSize / cropNaturalSize.h);
  const cropRenderW = cropNaturalSize.w * cropBaseScale * cropZoom;
  const cropRenderH = cropNaturalSize.h * cropBaseScale * cropZoom;

  const t = {
    page: isDark
      ? 'bg-[#141311] text-[#F3EFE6] selection:bg-[#D97706] selection:text-[#141311]'
      : 'bg-[#F6F3EC] text-[#1C1917] selection:bg-[#1C1917] selection:text-[#F6F3EC]',
    header: isDark
      ? 'border-[#F3EFE6]/15 bg-[#141311]/95'
      : 'border-[#1C1917]/15 bg-[#F6F3EC]/95',
    borderMain: isDark ? 'border-[#F3EFE6]' : 'border-[#1C1917]',
    borderSubtle: isDark ? 'border-[#F3EFE6]/15' : 'border-[#1C1917]/15',
    borderGrid: isDark ? 'border-[#F3EFE6]/15' : 'border-[#1C1917]/20',
    borderInput: isDark ? 'border-[#F3EFE6]/30 focus:border-[#F3EFE6]' : 'border-[#1C1917]/30 focus:border-[#1C1917]',
    textMuted: isDark ? 'text-[#A8A29E]' : 'text-[#78716C]',
    textSecondary: isDark ? 'text-[#D6D3D1]' : 'text-[#57534E]',
    accentText: isDark ? 'text-[#F59E0B]' : 'text-[#B45309]',
    btnPrimary: isDark
      ? 'border-[#F3EFE6] bg-[#F3EFE6] text-[#141311] hover:bg-[#D97706] hover:border-[#D97706] hover:text-white'
      : 'border-[#1C1917] bg-[#1C1917] text-[#F6F3EC] hover:bg-[#B45309] hover:border-[#B45309]',
    btnOutline: isDark
      ? 'border-[#F3EFE6]/30 text-[#F3EFE6] hover:border-[#F3EFE6]'
      : 'border-[#1C1917]/30 text-[#1C1917] hover:border-[#1C1917]',
    card: isDark
      ? 'bg-[#181614] hover:bg-[#211E1B]'
      : 'bg-[#F6F3EC] hover:bg-[#EFECE4]',
    modalBg: isDark
      ? 'border-[#F3EFE6]/40 bg-[#181614] text-[#F3EFE6]'
      : 'border-[#1C1917] bg-[#F6F3EC] text-[#1C1917]',
    inputBg: isDark ? 'bg-[#22201D] text-[#F3EFE6]' : 'bg-white text-[#1C1917]',
    chipInactive: isDark
      ? 'border-[#F3EFE6]/20 bg-transparent text-[#D6D3D1] hover:border-[#F3EFE6]'
      : 'border-[#1C1917]/20 bg-transparent text-[#44403C] hover:border-[#1C1917]',
  };

  return (
    <div className={'min-h-screen overflow-x-hidden transition-colors duration-200 ' + t.page}>
      {/* Top Bar */}
      <header className={'border-b sticky top-0 z-30 backdrop-blur-sm transition-colors duration-200 ' + t.header}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-3 sm:gap-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Beranda LocalWork">
              <BrandLogo accentClass={t.accentText} size="md" />
            </Link>
            <span className={'hidden md:inline-block text-xs border-l pl-3 ' + t.textMuted + ' ' + t.borderSubtle}>
              Indeks Ruang Kerja & Kafe â€” ID
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 text-sm shrink-0">
            {/* Theme Switcher: 1 tombol di HP, 3 tombol di desktop */}
          <button
            type="button"
            onClick={() => {
              const next: ThemeMode = themeMode === 'light' ? 'dark' : themeMode === 'dark' ? 'system' : 'light';
              changeTheme(next);
            }}
            aria-label="Ganti Mode Tampilan"
            title="Ganti tema (Terang / Gelap / Sistem)"
            className={'sm:hidden inline-flex items-center justify-center border p-1.5 transition-colors cursor-pointer ' + t.borderGrid + ' ' + (isDark ? 'bg-[#1C1A17]' : 'bg-white/60')}
          >
            {themeMode === 'light' ? <Sun className="h-3.5 w-3.5" /> : themeMode === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
          </button>

          <div
            role="group"
            aria-label="Mode Tampilan"
            className={'hidden sm:inline-flex items-center border p-0.5 ' + t.borderGrid + ' ' + (isDark ? 'bg-[#1C1A17]' : 'bg-white/60')}
          >
            {[
              { mode: 'light' as ThemeMode, label: 'Terang', icon: Sun },
              { mode: 'dark' as ThemeMode, label: 'Gelap', icon: Moon },
              { mode: 'system' as ThemeMode, label: 'Sistem', icon: Monitor },
            ].map(({ mode, label, icon: Icon }) => {
              const active = themeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => changeTheme(mode)}
                  aria-label={'Mode ' + label}
                  className={
                    'inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ' +
                    (active ? t.btnPrimary : t.textMuted + ' hover:opacity-80')
                  }
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

            <button
              type="button"
              onClick={openAddCafeModal}
              className={'inline-flex items-center gap-1 border px-2 py-1.5 sm:gap-1.5 sm:px-3 text-xs font-medium transition-colors cursor-pointer ' + t.btnPrimary}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kirim Lokasi</span>
              <span className="sm:hidden">Lokasi</span>
            </button>

            {user ? (
              <div className={'flex items-center gap-1.5 sm:gap-2 border pl-1.5 pr-2 sm:pl-2 sm:pr-2.5 py-1 ' + t.borderGrid + ' ' + (isDark ? 'bg-[#1C1A17]' : 'bg-white/70')}>
                <button
                  type="button"
                  onClick={openProfileModal}
                  title="Edit Profil"
                  className="flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className={'h-6 w-6 rounded-full object-cover border ' + t.borderGrid}
                    />
                  ) : (
                    <span className={'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ' + (isDark ? 'bg-[#F3EFE6] text-[#141311]' : 'bg-[#1C1917] text-[#F6F3EC]')}>
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar"
                  className={'ml-1 pl-1.5 border-l ' + t.borderSubtle + ' ' + t.textMuted + ' hover:text-red-500 cursor-pointer'}
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => router.push('/login')}
                  className={'border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ' + t.btnOutline}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/register')}
                  className={'hidden sm:inline-block border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ' + t.btnOutline}
                >
                  Daftar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pt-10 pb-20">
        {/* Editorial Header */}
        <section className={'border-b pb-8 mb-8 ' + t.borderMain}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8">
              <p className={'text-xs font-mono uppercase tracking-widest mb-3 ' + t.accentText}>
                Catatan Lapangan &bull; {cafes.length} Lokasi Terdata
              </p>
              <AnimatedHeroHeading userName={user?.name} accentClass={t.accentText} />
            </div>
            <div className="lg:col-span-4 lg:text-right">
              <p className={'text-sm leading-relaxed ' + t.textSecondary}>
                Cek WiFi, colokan, dan fasilitasâ€”urut dari lokasi terdekatmu.
              </p>
            </div>
          </div>

          {/* Search & City Bar */}
          <div className={'mt-8 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pt-6 border-t ' + t.borderSubtle}>
            <div className="relative flex-1 max-w-md">
              <Search className={'absolute left-0 top-2.5 h-4 w-4 ' + t.textMuted} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama tempat atau kawasan..."
                className={'w-full bg-transparent border-b pl-6 pr-3 py-2 text-sm placeholder:text-[#78716C] focus:outline-none ' + t.borderInput}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleNearest}
                disabled={locating}
                className={
                  'inline-flex items-center gap-1 border px-2 py-1.5 sm:gap-1.5 sm:px-3 text-xs font-medium transition-colors cursor-pointer mr-1 ' +
                  (sortByNearest ? 'border-[#B45309] bg-[#B45309] text-white' : t.btnOutline)
                }
              >
                <Navigation className="h-3 w-3" />
                <span>{locating ? 'Mendeteksi...' : sortByNearest ? 'Terdekat Aktif' : 'Terdekat Saya'}</span>
              </button>

              {['Semua', 'Jakarta', 'Bandung', 'Yogyakarta'].map((city) => {
                const active = selectedCity === city && !sortByNearest;
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => {
                      setSelectedCity(city);
                      setSortByNearest(false);
                    }}
                    className={
                      'px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ' +
                      (active
                        ? isDark
                          ? 'bg-[#F3EFE6] text-[#141311]'
                          : 'bg-[#1C1917] text-[#F6F3EC]'
                        : t.textSecondary)
                    }
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={'text-xs font-mono uppercase mr-1 ' + t.textMuted}>
              Kriteria{activeFilterCount > 0 ? ' (' + activeFilterCount + ')' : ''}:
            </span>
            {[
              { key: 'openNow', label: 'Buka Sekarang' },
              { key: 'fastWifi', label: 'WiFi >= 100 Mbps' },
              { key: 'budgetFriendly', label: 'Hemat <= Rp 25rb' },
              { key: 'hasMushola', label: 'Mushola' },
              { key: 'is24Hours', label: '24 Jam' },
              { key: 'hasMeetingRoom', label: 'Ruang Meeting' },
              { key: 'hasSpaciousParking', label: 'Parkir Luas' },
            ].map(({ key, label }) => {
              const active = filters[key as keyof typeof filters];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, [key]: !prev[key as keyof typeof filters] }))
                  }
                  className={
                    'inline-flex items-center gap-1.5 border px-3 py-1 text-xs transition-colors cursor-pointer ' +
                    (active ? 'border-[#B45309] bg-[#B45309] text-white font-medium' : t.chipInactive)
                  }
                >
                  {active && <Check className="h-3 w-3" />}
                  {label}
                </button>
              );
            })}
          </div>

          {user && (
            <button
              type="button"
              onClick={() => setOnlySaved(!onlySaved)}
              className={
                'inline-flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ' +
                (onlySaved
                  ? isDark
                    ? 'border-[#F3EFE6] bg-[#F3EFE6] text-[#141311]'
                    : 'border-[#1C1917] bg-[#1C1917] text-[#F6F3EC]'
                  : t.chipInactive)
              }
            >
              <Bookmark className="h-3 w-3" />
              <span>Daftar Simpan ({user.savedIds.filter((id) => cafes.some((c) => c.id === id)).length})</span>
            </button>
          )}
        </section>

        {/* Directory Grid */}
        {loading ? (
          <div className={'py-20 text-center font-mono text-xs uppercase tracking-widest ' + t.textMuted}>
            Memuat indeks lokasi...
          </div>
        ) : processedCafes.length === 0 ? (
          <div className={'border p-12 text-center ' + t.borderGrid}>
            <p className="font-medium">Belum ada lokasi yang sesuai kriteria.</p>
            <p className={'text-xs mt-1 ' + t.textMuted}>
              Reset filter pencarian atau tambahkan tempat baru ke indeks.
            </p>
          </div>
        ) : (
          <div className={'grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-l ' + t.borderGrid}>
            {processedCafes.map((cafe, index) => {
              const isSaved = user?.savedIds?.includes(cafe.id) ?? false;
              const isOwner = Boolean(user && cafe.addedById && user.id === cafe.addedById);
              const num = String(index + 1).padStart(2, '0');
              const reviewCount = cafe._count?.reviews ?? 0;

              return (
                <article
                  key={cafe.id}
                  className={'group flex flex-col justify-between border-r border-b p-6 sm:p-7 transition-colors ' + t.borderGrid + ' ' + t.card}
                >
                  <div>
                    <div className={'flex flex-wrap items-center justify-between gap-2 text-xs font-mono mb-4 ' + t.textMuted}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span>
                          NO. {num} &mdash; {cafe.city.toUpperCase()}
                        </span>
                        <span
                          className={
                            'border px-2 py-0.5 text-[10px] font-semibold ' +
                            (cafe.openStatus.isOpen
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                              : 'border-red-500/40 bg-red-500/10 text-red-400')
                          }
                        >
                          {cafe.openStatus.label}
                        </span>
                        {cafe.distanceKm !== null && (
                          <span className={'border border-[#B45309]/40 bg-[#B45309]/15 px-2 py-0.5 text-[11px] font-semibold ' + t.accentText}>
                            {formatDistance(cafe.distanceKm)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditCafeModal(cafe)}
                              title="Edit lokasi"
                              className={'inline-flex items-center gap-1 text-xs cursor-pointer ' + t.textMuted + ' hover:text-amber-500'}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCafe(cafe)}
                              title="Hapus lokasi"
                              className={'inline-flex items-center gap-1 text-xs cursor-pointer ' + t.textMuted + ' hover:text-red-500'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSaveCafe(cafe.id)}
                          className={
                            'inline-flex items-center gap-1 text-xs transition-colors cursor-pointer ' +
                            (isSaved ? t.accentText + ' font-semibold' : t.textMuted)
                          }
                        >
                          <Bookmark className={'h-3.5 w-3.5 ' + (isSaved ? 'fill-current' : '')} />
                          <span>{isSaved ? 'Tersimpan' : 'Simpan'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="mb-5">
                      <Link href={'/cafe/' + cafe.id}>
                        <h2 className={'text-xl sm:text-2xl font-bold tracking-tight transition-colors ' + (isDark ? 'group-hover:text-[#F59E0B]' : 'group-hover:text-[#B45309]')}>
                          {cafe.name}
                        </h2>
                      </Link>
                      <p className={'text-sm mt-1 ' + t.textSecondary}>{cafe.area}</p>
                    </div>

                    <div className={'grid grid-cols-2 gap-4 border-y py-3.5 mb-5 ' + t.borderSubtle}>
                      <div>
                        <span className={'block text-[11px] font-mono uppercase ' + t.textMuted}>
                          Koneksi WiFi
                        </span>
                        <span className="text-base font-bold tabular-nums">
                          {cafe.wifiSpeedMbps} Mbps
                        </span>
                        <span className={'block text-xs ' + t.textSecondary}>{cafe.wifiProvider}</span>
                      </div>
                      <div>
                        <span className={'block text-[11px] font-mono uppercase ' + t.textMuted}>
                          Kelistrikan
                        </span>
                        <span className="text-sm font-semibold block mt-0.5">
                          {cafe.powerOutlets}
                        </span>
                      </div>
                    </div>

                    <dl className="space-y-1.5 text-xs mb-5">
                      <div className="flex justify-between gap-4">
                        <dt className={t.textMuted}>Suasana</dt>
                        <dd className="font-medium text-right">{cafe.noiseLevel}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className={t.textMuted}>Kursi & Meja</dt>
                        <dd className="font-medium text-right">{cafe.seatingType}</dd>
                      </div>
                    </dl>

                    <div className={'flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono mb-6 ' + t.textSecondary}>
                      {cafe.hasMushola && <span>+ Mushola</span>}
                      {cafe.is24Hours && <span>+ 24 Jam</span>}
                      {cafe.hasMeetingRoom && <span>+ Meeting Room</span>}
                      {cafe.hasSpaciousParking && <span>+ Parkir Luas</span>}
                    </div>
                  </div>

                  <div className={'flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-xs ' + t.borderSubtle}>
                    <span className={t.textSecondary}>
                      Mulai <strong className={'font-semibold ' + (isDark ? 'text-[#F3EFE6]' : 'text-[#1C1917]')}>Rp {cafe.minDrinkPrice.toLocaleString('id-ID')}</strong>
                    </span>

                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleCopyMeetingInfo(cafe)}
                        className={'inline-flex items-center gap-1 cursor-pointer ' + t.textMuted + ' hover:' + (isDark ? 'text-[#F3EFE6]' : 'text-[#1C1917]')}
                        title="Salin ringkasan untuk grup tim"
                      >
                        {copiedId === cafe.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedId === cafe.id ? 'Tersalin' : 'Salin Info'}</span>
                      </button>

                      <Link
                        href={'/cafe/' + cafe.id}
                        className={'underline underline-offset-4 inline-flex items-center gap-1 ' + (isDark ? 'hover:text-[#F59E0B]' : 'hover:text-[#B45309]')}
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>Catatan ({reviewCount})</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal Edit Profil + Crop & Zoom */}
      {showProfileModal && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className={'w-full max-w-md border p-6 sm:p-7 my-8 ' + t.modalBg}>
            <div className={'flex items-center justify-between border-b pb-3 mb-5 ' + t.borderSubtle}>
              <h3 className="text-base font-bold uppercase tracking-tight">
                {cropSrc ? 'Pangkas & Perbesar Foto' : 'Profil Pengguna'}
              </h3>
              <button
                type="button"
                onClick={() => (cropSrc ? setCropSrc(null) : setShowProfileModal(false))}
                className={t.textMuted + ' cursor-pointer'}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {cropSrc ? (
              <div className="space-y-4">
                <p className={'text-xs flex items-center gap-1.5 ' + t.textSecondary}>
                  <Move className={'h-3.5 w-3.5 ' + t.accentText} />
                  <span>Geser foto untuk mengatur posisi dan atur pembesaran di bawah.</span>
                </p>

                <div className="flex justify-center py-2">
                  <div
                    onPointerDown={handleCropPointerDown}
                    onPointerMove={handleCropPointerMove}
                    onPointerUp={handleCropPointerUp}
                    onPointerLeave={handleCropPointerUp}
                    onWheel={(e) => {
                      e.preventDefault();
                      const delta = e.deltaY < 0 ? 0.1 : -0.1;
                      setCropZoom((z) => Math.min(3, Math.max(1, Number((z + delta).toFixed(2)))));
                    }}
                    style={{ width: cropBoxSize, height: cropBoxSize }}
                    className={'relative overflow-hidden rounded-full border-2 cursor-grab active:cursor-grabbing select-none touch-none shadow-inner ' + t.borderMain + ' ' + (isDark ? 'bg-[#262320]' : 'bg-[#E7E2D8]')}
                  >
                    <img
                      src={cropSrc}
                      alt="Pratinjau pangkas"
                      draggable={false}
                      style={{
                        width: cropRenderW,
                        height: cropRenderH,
                        left: (cropBoxSize - cropRenderW) / 2 + cropOffset.x,
                        top: (cropBoxSize - cropRenderH) / 2 + cropOffset.y,
                      }}
                      className="absolute max-w-none pointer-events-none"
                    />
                    <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/40" />
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className={'flex items-center justify-between text-[11px] font-mono ' + t.textSecondary}>
                    <span>PERBESAR (ZOOM)</span>
                    <span>{cropZoom.toFixed(1)}x</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCropZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
                      className={'border p-1.5 cursor-pointer ' + t.btnOutline}
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={cropZoom}
                      onChange={(e) => setCropZoom(Number(e.target.value))}
                      className="w-full accent-[#B45309] cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => setCropZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                      className={'border p-1.5 cursor-pointer ' + t.btnOutline}
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className={'pt-2 flex items-center justify-between gap-2 border-t ' + t.borderSubtle}>
                  <button
                    type="button"
                    onClick={() => {
                      setCropZoom(1);
                      setCropOffset({ x: 0, y: 0 });
                    }}
                    className={'text-xs underline cursor-pointer ' + t.textMuted}
                  >
                    Reset Posisi
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCropSrc(null)}
                      className={'border px-3.5 py-2 text-xs font-medium cursor-pointer ' + t.btnOutline}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={applyCroppedImage}
                      className={'inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ' + t.btnPrimary}
                    >
                      <Crop className="h-3.5 w-3.5" />
                      <span>Terapkan Potongan</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-4 text-sm">
                <div className={'flex items-center gap-4 pb-4 border-b ' + t.borderSubtle}>
                  <div className="relative shrink-0">
                    {profileForm.avatar ? (
                      <img
                        src={profileForm.avatar}
                        alt={profileForm.name}
                        className={'h-16 w-16 rounded-full object-cover border ' + t.borderMain}
                      />
                    ) : (
                      <div className={'flex h-16 w-16 items-center justify-center rounded-full text-xl font-bold ' + (isDark ? 'bg-[#F3EFE6] text-[#141311]' : 'bg-[#1C1917] text-[#F6F3EC]')}>
                        {(profileForm.name || user.name).charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileSelect}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={'inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ' + t.btnOutline}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Ganti Foto</span>
                      </button>
                      {profileForm.avatar && (
                        <>
                          <button
                            type="button"
                            onClick={() => startCropWithImage(profileForm.avatar!)}
                            className={'inline-flex items-center gap-1 border px-2.5 py-1 text-xs font-medium cursor-pointer ' + t.btnOutline}
                          >
                            <Crop className="h-3 w-3" />
                            <span>Pangkas</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setProfileForm((prev) => ({ ...prev, avatar: null }))}
                            className="inline-flex items-center gap-1 border border-red-500/40 px-2 py-1 text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                    <p className={'text-[11px] ' + t.textMuted}>{user.email}</p>
                  </div>
                </div>

                <div>
                  <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Nama Lengkap *</label>
                  <input
                    required
                    type="text"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className={'w-full border px-3 py-2 text-sm focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Umur</label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      placeholder="23"
                      value={profileForm.age}
                      onChange={(e) => setProfileForm({ ...profileForm, age: e.target.value })}
                      className={'w-full border px-3 py-2 text-sm focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Tempat Tinggal</label>
                    <input
                      type="text"
                      placeholder="Contoh: Pasar Rebo, Jakarta Timur"
                      value={profileForm.location}
                      onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                      className={'w-full border px-3 py-2 text-sm focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(false)}
                    className={'border px-4 py-2 text-xs font-medium cursor-pointer ' + t.btnOutline}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className={'border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ' + t.btnPrimary}
                  >
                    {profileSaving ? 'Menyimpan...' : 'Simpan Profil'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Lokasi */}
      {showCafeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className={'w-full max-w-lg border p-6 sm:p-7 my-8 ' + t.modalBg}>
            <div className={'flex items-center justify-between border-b pb-3 mb-5 ' + t.borderSubtle}>
              <h3 className="text-base font-bold uppercase tracking-tight">
                {editingCafeId ? 'Edit Data Lokasi' : 'Tambah Data Lokasi'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCafeModal(false);
                  setEditingCafeId(null);
                }}
                className={t.textMuted + ' cursor-pointer'}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCafeForm} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Nama Kafe *</label>
                  <input
                    required
                    type="text"
                    value={cafeForm.name}
                    onChange={(e) => setCafeForm({ ...cafeForm, name: e.target.value })}
                    className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  />
                </div>
                <div>
                  <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Kota *</label>
                  <select
                    value={cafeForm.city}
                    onChange={(e) => setCafeForm({ ...cafeForm, city: e.target.value })}
                    className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  >
                    <option value="Jakarta">Jakarta</option>
                    <option value="Bandung">Bandung</option>
                    <option value="Yogyakarta">Yogyakarta</option>
                    <option value="Surabaya">Surabaya</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Kawasan / Alamat *</label>
                <input
                  required
                  type="text"
                  placeholder="Kemang Raya, Jakarta Selatan"
                  value={cafeForm.area}
                  onChange={(e) => setCafeForm({ ...cafeForm, area: e.target.value })}
                  className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                />
              </div>

              <div className={'border p-3 ' + t.borderSubtle + ' ' + (isDark ? 'bg-[#1F1D1A]' : 'bg-white/60')}>
                <div className="flex items-center justify-between mb-2">
                  <span className={'text-[11px] font-mono uppercase flex items-center gap-1 ' + t.textSecondary}>
                    <MapPin className="h-3 w-3" /> Koordinat GPS (Agar muncul di Terdekat)
                  </span>
                  <button
                    type="button"
                    onClick={handleFillCurrentGpsForCafe}
                    disabled={gettingCafeGps}
                    className={'text-[11px] font-semibold underline cursor-pointer ' + t.accentText}
                  >
                    {gettingCafeGps ? 'Mengambil GPS...' : 'Gunakan Lokasi Saya Saat Ini'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Latitude (-6.2383)"
                    value={cafeForm.lat}
                    onChange={(e) => setCafeForm({ ...cafeForm, lat: e.target.value })}
                    className={'w-full border px-2.5 py-1.5 text-xs focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  />
                  <input
                    type="text"
                    placeholder="Longitude (106.8115)"
                    value={cafeForm.lng}
                    onChange={(e) => setCafeForm({ ...cafeForm, lng: e.target.value })}
                    className={'w-full border px-2.5 py-1.5 text-xs focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Speed WiFi (Mbps)</label>
                  <input
                    type="number"
                    value={cafeForm.wifiSpeedMbps}
                    onChange={(e) => setCafeForm({ ...cafeForm, wifiSpeedMbps: Number(e.target.value) })}
                    className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  />
                </div>
                <div>
                  <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Min. Minuman (Rp)</label>
                  <input
                    type="number"
                    value={cafeForm.minDrinkPrice}
                    onChange={(e) => setCafeForm({ ...cafeForm, minDrinkPrice: Number(e.target.value) })}
                    className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  />
                </div>
              </div>

              {!cafeForm.is24Hours && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Jam Buka (0-23)</label>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={cafeForm.openHour}
                      onChange={(e) => setCafeForm({ ...cafeForm, openHour: Number(e.target.value) })}
                      className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                    />
                  </div>
                  <div>
                    <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>Jam Tutup (1-24)</label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={cafeForm.closeHour}
                      onChange={(e) => setCafeForm({ ...cafeForm, closeHour: Number(e.target.value) })}
                      className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                {[
                  { key: 'hasMushola', label: 'Mushola' },
                  { key: 'is24Hours', label: 'Buka 24 Jam' },
                  { key: 'hasMeetingRoom', label: 'Ruang Meeting' },
                  { key: 'hasSpaciousParking', label: 'Parkir Luas' },
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cafeForm[key as keyof typeof cafeForm] as boolean}
                      onChange={(e) => setCafeForm({ ...cafeForm, [key]: e.target.checked })}
                      className="accent-[#B45309]"
                    />
                    {label}
                  </label>
                ))}
              </div>

              <button
                type="submit"
                className={'w-full border py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors mt-3 cursor-pointer ' + t.btnPrimary}
              >
                {editingCafeId ? 'Simpan Perubahan' : 'Simpan ke Indeks'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

