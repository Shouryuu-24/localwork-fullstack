'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import CafeMap from '@/components/CafeMap';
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
  imageUrl?: string | null;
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

const CAFE_COVER_IMAGES = [
  'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1600093463592-8e36ae95ef56?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80',
];

function getCafeCover(name: string, index: number): string {
  let hash = index;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return CAFE_COVER_IMAGES[hash % CAFE_COVER_IMAGES.length];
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
  area: '', imageUrl: '',
  lat: '',
  lng: '',
  wifiSpeedMbps: 80,
  wifiProvider: 'Biznet Fiber',
  powerOutlets: 'Banyak di area indoor',
  noiseLevel: 'Tenang — fokus kerja',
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
    const handleCafeImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 900;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          setCafeForm((prev) => ({ ...prev, imageUrl: compressed }));
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      alert('Format file tidak didukung. Hanya gambar JPG, PNG, atau WEBP yang diperbolehkan.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran gambar maksimal 2 MB.');
      return;
    }
    reader.readAsDataURL(file);
  };
const [currentHour, setCurrentHour] = useState<number | undefined>(undefined);
  useEffect(() => { setCurrentHour(new Date().getHours()); const timer = setInterval(() => setCurrentHour(new Date().getHours()), 30000); return () => clearInterval(timer); }, []);
  const router = useRouter();
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [detailCafe, setDetailCafe] = useState<Cafe | null>(null);
  const [showMoreCities, setShowMoreCities] = useState(false);
  const [cafeReviews, setCafeReviews] = useState<Array<{ id: string; comment: string; testedWifi: number | null; vibeCheck: string; upvotedBy?: string[]; createdAt: string; user: { id: string; name: string } }>>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewVibe, setReviewVibe] = useState('Sedang — nyaman buat kerja');
  const [reviewWifi, setReviewWifi] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
    const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);
  const [showMapView, setShowMapView] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Kecepatan WiFi Berubah');
  const [reportDetails, setReportDetails] = useState('');
  const [reportStatus, setReportStatus] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  async function handleUpvoteReview(reviewId: string) {
    if (!user || user.id === 'guest') {
      alert('Login dulu untuk mengonfirmasi keakuratan ulasan.');
      return;
    }
    const res = await fetch('/api/reviews/' + reviewId + '/upvote', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setCafeReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, upvotedBy: data.upvotedBy } : r))
      );
    }
  }

  async function handleSendReport(cafeId: string) {
    if (!user || user.id === 'guest') {
      alert('Login dulu untuk mengirim laporan pembaruan data.');
      return;
    }
    setSubmittingReport(true);
    setReportStatus('');
    try {
      const res = await fetch('/api/cafes/' + cafeId + '/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      const data = await res.json();
      if (res.ok) {
        setReportStatus(data.message || 'Laporan terkirim!');
        setReportDetails('');
      } else {
        setReportStatus(data.error || 'Gagal mengirim laporan.');
      }
    } finally {
      setSubmittingReport(false);
    }
  }

  useEffect(() => {
    if (!detailCafe) {
      setCafeReviews([]);
      setReviewFeedback(null);
      return;
    }
    let cancelled = false;
    setLoadingReviews(true);
    fetch('/api/cafes/' + detailCafe.id + '/reviews')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.reviews)) setCafeReviews(data.reviews);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    return () => { cancelled = true; };
  }, [detailCafe]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailCafe || !reviewComment.trim()) return;
    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      const res = await fetch('/api/cafes/' + detailCafe.id + '/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comment: reviewComment.trim(),
          vibeCheck: reviewVibe,
          testedWifi: reviewWifi ? Number(reviewWifi) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewFeedback(data.error || 'Gagal mengirim ulasan.');
      } else if (data.review) {
        setCafeReviews((prev) => [data.review, ...prev]);
        setReviewComment('');
        setReviewWifi('');
        setReviewFeedback('Catatan lapangan berhasil ditambahkan!');
      }
    } catch {
      setReviewFeedback('Terjadi kesalahan jaringan.');
    } finally {
      setSubmittingReview(false);
    }
  };
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Theme states
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');

  const [personalTheme, setPersonalTheme] = useState<'default' | 'sakura' | 'cyber' | 'sunset'>('default');
  const [personalWallpaper, setPersonalWallpaper] = useState<string>('');

  const personalThemeKey = user?.id ? `localwork_personal_theme_${user.id}` : null;

  useEffect(() => {
    if (!personalThemeKey) {
      setPersonalTheme('default');
      setPersonalWallpaper('');
      return;
    }
    try {
      const raw = localStorage.getItem(personalThemeKey);
      if (!raw) {
        setPersonalTheme('default');
        setPersonalWallpaper('');
        return;
      }
      const parsed = JSON.parse(raw);
      const valid = ['default', 'sakura', 'cyber', 'sunset'].includes(parsed?.theme) ? parsed.theme : 'default';
      const wp = typeof parsed?.wallpaper === 'string' && (parsed.wallpaper.trim().startsWith('data:image/') || new RegExp('^https?://', 'i').test(parsed.wallpaper.trim())) ? parsed.wallpaper.trim() : '';
      setPersonalTheme(valid);
      setPersonalWallpaper(wp);
    } catch {
      setPersonalTheme('default');
      setPersonalWallpaper('');
    }
  }, [personalThemeKey]);

  const updatePersonalTheme = (nextTheme: 'default' | 'sakura' | 'cyber' | 'sunset', nextWallpaper: string) => {
    setPersonalTheme(nextTheme);
    setPersonalWallpaper(nextWallpaper);
    if (!personalThemeKey) return;
    try {
      const safeWp = (nextWallpaper.trim().startsWith('data:image/') || new RegExp('^https?://', 'i').test(nextWallpaper.trim())) ? nextWallpaper.trim() : '';
      localStorage.setItem(personalThemeKey, JSON.stringify({ theme: nextTheme, wallpaper: safeWp }));
    } catch {
      // ignore storage quota errors
    }
  };

  const handlePersonalWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1600;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/webp', 0.82);
        updatePersonalTheme(personalTheme, dataUrl);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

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
      'Rekomendasi Lokasi Kerja / Rapat — ' + cafe.name,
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
      area: cafe.area, imageUrl: cafe.imageUrl ?? '',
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
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      alert('Format file tidak didukung. Hanya gambar JPG, PNG, atau WEBP yang diperbolehkan.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran gambar maksimal 2 MB.');
      return;
    }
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
      {user && (personalTheme !== 'default' || personalWallpaper) && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          {personalWallpaper && (personalWallpaper.startsWith('data:image/') || new RegExp('^https?://', 'i').test(personalWallpaper)) && (
            <div
              className={`absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-300 ${themeMode === 'light' ? 'opacity-50 contrast-105 saturate-110' : 'opacity-30'}`}
              style={{ backgroundImage: `url("${personalWallpaper.replace(/"/g, '%22')}")` }}
            />
          )}
          {personalTheme === 'sakura' && (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(244,114,182,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(192,132,252,0.18),transparent_55%)]" />
          )}
          {personalTheme === 'cyber' && (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(34,211,238,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(232,121,249,0.20),transparent_55%)]" />
          )}
          {personalTheme === 'sunset' && (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(251,146,60,0.24),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(244,63,94,0.20),transparent_55%)]" />
          )}
        </div>
      )}
      {/* Top Bar */}
      <header className={'border-b sticky top-0 z-30 backdrop-blur-sm transition-colors duration-200 ' + t.header}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-3 sm:gap-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Beranda LocalWork">
              <BrandLogo accentClass={t.accentText} size="md" />
            </Link>
            <span className={'hidden md:inline-block text-xs border-l pl-3 ' + t.textMuted + ' ' + t.borderSubtle}>
              Indeks Ruang Kerja & Kafe — ID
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
                Cek WiFi, colokan, dan fasilitas — urut dari lokasi terdekatmu.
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
                const active = !sortByNearest && selectedCity === city;
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => {
                      setSelectedCity(city);
                      setSortByNearest(false);
                      setShowMoreCities(false);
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
              <div className="relative">
                {(() => {
                  const extraCities = ['Surabaya', 'Malang', 'Semarang', 'Denpasar', 'Medan', 'Makassar', 'Tangerang', 'Bekasi', 'Depok', 'Bogor'];
                  const isExtraActive = !sortByNearest && extraCities.includes(selectedCity);
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowMoreCities((prev) => !prev)}
                        className={
                          'px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer border ' +
                          t.borderSubtle + ' ' +
                          (isExtraActive
                            ? isDark
                              ? 'bg-[#F3EFE6] text-[#141311]'
                              : 'bg-[#1C1917] text-[#F6F3EC]'
                            : t.textSecondary)
                        }
                      >
                        {isExtraActive ? selectedCity + ' ▾' : 'Kota Lainnya ▾'}
                      </button>
                      {showMoreCities && (
                        <div
                          className={
                            'absolute left-0 sm:left-auto sm:right-0 mt-2 z-40 w-60 max-w-[calc(100vw-2rem)] rounded-xl border p-2 shadow-xl grid grid-cols-2 gap-1 ' +
                            t.borderSubtle + ' ' +
                            (isDark ? 'bg-[#141311]' : 'bg-[#F6F3EC]')
                          }
                        >
                          {extraCities.map((city) => {
                            const active = !sortByNearest && selectedCity === city;
                            return (
                              <button
                                key={city}
                                type="button"
                                onClick={() => {
                                  setSelectedCity(city);
                                  setSortByNearest(false);
                                  setShowMoreCities(false);
                                }}
                                className={
                                  'px-2.5 py-1.5 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer ' +
                                  (active
                                    ? isDark
                                      ? 'bg-[#F3EFE6] text-[#141311]'
                                      : 'bg-[#1C1917] text-[#F6F3EC]'
                                    : t.textSecondary + ' hover:opacity-80')
                                }
                              >
                                {city}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {processedCafes.map((cafe, index) => {
                const isSaved = user?.savedIds?.includes(cafe.id) ?? false;
                const isOwner = Boolean(user && cafe.addedById && user.id === cafe.addedById);
                const reviewCount = cafe._count?.reviews ?? 0;
                const status = getOpenStatus(cafe, currentHour);
                const coverUrl = cafe.imageUrl && cafe.imageUrl.trim() ? cafe.imageUrl : getCafeCover(cafe.name, index);

                return (
                  <article
                    key={cafe.id}
                    className={
                      'group flex flex-col justify-between rounded-2xl border overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 ' +
                      t.borderGrid +
                      ' ' +
                      t.card
                    }
                  >
                    <div>
                      {/* Cover Foto Ala Laptop Friendly + Badge Melayang */}
                      <div className="relative h-44 w-full overflow-hidden bg-stone-200 dark:bg-stone-800">
                        <Link href={'/cafe/' + cafe.id} className="block h-full w-full">
                          <img
                            src={coverUrl}
                            alt={cafe.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </Link>

                        {/* Badge Status Buka/Tutup Real-Time */}
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span
                            className={
                              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur-md shadow-sm ' +
                              (status.isOpen
                                ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/30'
                                : 'bg-rose-950/80 text-rose-200 border border-rose-500/30')
                            }
                          >
                            <span
                              className={
                                'h-1.5 w-1.5 rounded-full ' +
                                (status.isOpen ? 'bg-emerald-400' : 'bg-rose-400')
                              }
                            />
                            {status.label}
                          </span>
                        </div>

                        {/* Tombol Simpan Melayang */}
                        <button
                          type="button"
                          onClick={() => toggleSaveCafe(cafe.id)}
                          title={isSaved ? 'Hapus dari Daftar Simpan' : 'Simpan lokasi'}
                          className={
                            'absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium backdrop-blur-md shadow-sm transition cursor-pointer ' +
                            (isSaved
                              ? 'bg-amber-600 text-white'
                              : 'bg-white/90 text-stone-800 hover:bg-white')
                          }
                        >
                          <Bookmark className={'h-3.5 w-3.5 ' + (isSaved ? 'fill-current' : '')} />
                          <span>{isSaved ? 'Tersimpan' : 'Simpan'}</span>
                        </button>

                        {/* Label Kota di Kiri Bawah Foto */}
                        <span className="absolute bottom-2.5 left-3 rounded-md bg-black/65 px-2 py-0.5 text-[11px] font-mono uppercase tracking-wider text-white backdrop-blur-sm">
                          {cafe.city}
                        </span>
                      </div>

                      {/* Konten Utama Kartu */}
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Link href={'/cafe/' + cafe.id}>
                              <h2
                                className={
                                  'text-lg font-bold leading-snug tracking-tight transition-colors ' +
                                  (isDark ? 'group-hover:text-[#F59E0B]' : 'group-hover:text-[#B45309]')
                                }
                              >
                                {cafe.name}
                              </h2>
                            </Link>
                            <p className={'text-xs mt-1 ' + t.textSecondary}>{cafe.area} {typeof cafe.distanceKm === 'number' && <span className="ml-1.5 inline-flex items-center rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">📍 {cafe.distanceKm.toFixed(1)} km</span>}</p>
                          </div>

                          {isOwner && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditCafeModal(cafe)}
                                title="Edit lokasi"
                                className={'p-1 rounded cursor-pointer ' + t.textMuted + ' hover:text-amber-500'}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCafe(cafe)}
                                title="Hapus lokasi"
                                className={'p-1 rounded cursor-pointer ' + t.textMuted + ' hover:text-red-500'}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                                        <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailCafe(cafe)}
                    className={'rounded-lg border px-2.5 py-1 text-[11px] font-mono font-medium transition cursor-pointer ' + t.borderSubtle + ' ' + t.textMuted + ' hover:border-emerald-500/60 hover:text-emerald-500'}
                  >
                    Detail &amp; Google Maps
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${cafe.lat},${cafe.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition"
                  >
                    Rute Maps ↗
                  </a>
                </div>

                {/* Metrik Kerja Ringkas (WiFi & Listrik) */}
                        <div className={'grid grid-cols-2 gap-2.5 my-4 p-3 rounded-xl border ' + t.borderSubtle}>
                          <div>
                            <span className={'block text-[10px] font-mono uppercase ' + t.textMuted}>
                              WiFi
                            </span>
                            <span className="text-sm font-bold tabular-nums">
                              {cafe.wifiSpeedMbps} Mbps
                            </span>
                            <span className={'block text-[11px] truncate ' + t.textSecondary}>
                              {cafe.wifiProvider}
                            </span>
                          </div>
                          <div>
                            <span className={'block text-[10px] font-mono uppercase ' + t.textMuted}>
                              Colokan
                            </span>
                            <span className="text-sm font-semibold block truncate">
                              {cafe.powerOutlets}
                            </span>
                            <span className={'block text-[11px] truncate ' + t.textSecondary}>
                              {cafe.noiseLevel}
                            </span>
                          </div>
                        </div>

                        {/* Pill Fasilitas */}
                        <div className="flex flex-wrap gap-1.5 min-h-[24px]">
                          {!cafe.hasMushola && !cafe.is24Hours && !cafe.hasMeetingRoom && !cafe.hasSpaciousParking && (
                            <span className={'rounded-full border px-2 py-0.5 text-[11px] ' + t.borderSubtle + ' ' + t.textMuted}>
                              Standar Kerja
                            </span>
                          )}
                          {cafe.hasMushola && (
                            <span className={'rounded-full border px-2 py-0.5 text-[11px] ' + t.borderSubtle + ' ' + t.textSecondary}>
                              Mushola
                            </span>
                          )}
                          {cafe.is24Hours && (
                            <span className={'rounded-full border px-2 py-0.5 text-[11px] ' + t.borderSubtle + ' ' + t.textSecondary}>
                              24 Jam
                            </span>
                          )}
                          {cafe.hasMeetingRoom && (
                            <span className={'rounded-full border px-2 py-0.5 text-[11px] ' + t.borderSubtle + ' ' + t.textSecondary}>
                              Meeting Room
                            </span>
                          )}
                          {cafe.hasSpaciousParking && (
                            <span className={'rounded-full border px-2 py-0.5 text-[11px] ' + t.borderSubtle + ' ' + t.textSecondary}>
                              Parkir Luas
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer Harga & Catatan */}
                    <div className={'px-5 py-3.5 border-t flex items-center justify-between text-xs ' + t.borderSubtle}>
                      <div>
                        <span className={t.textMuted}>Mulai </span>
                        <span className="font-semibold">
                          Rp {Number(cafe.minDrinkPrice ?? 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <Link
                        href={'/cafe/' + cafe.id}
                        className="inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:text-amber-600"
                      >
                        Catatan ({reviewCount}) ↗
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
        )}
            {/* Modal Detail Kafe */}
      {detailCafe && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setDetailCafe(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <span className="inline-block rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
                  {detailCafe.city} {detailCafe.area ? `• ${detailCafe.area}` : ''}
                </span>
                <h3 className="text-xl font-bold tracking-tight">{detailCafe.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailCafe(null)}
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-xs font-mono hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            {detailCafe.imageUrl && (
              <div className="mb-4 h-56 w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
                <img
                  src={detailCafe.imageUrl || '/default-cafe.svg'}
                  alt={detailCafe.name}
                  className="h-full w-full object-cover"
                 onError={(e) => { e.currentTarget.src = '/default-cafe.svg'; }} />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                <div className="text-zinc-500 font-mono mb-0.5">KECEPATAN WIFI</div>
                <div className="text-sm font-bold">
                  {detailCafe.wifiSpeedMbps} Mbps {detailCafe.wifiProvider ? `(${detailCafe.wifiProvider})` : ''}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                <div className="text-zinc-500 font-mono mb-0.5">MIN. MINUMAN</div>
                <div className="text-sm font-bold">Mulai Rp {Number(detailCafe.minDrinkPrice).toLocaleString('id-ID')}</div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                <div className="text-zinc-500 font-mono mb-0.5">JAM OPERASIONAL</div>
                <div className="text-sm font-bold">
                  {detailCafe.is24Hours
                    ? 'Buka 24 Jam'
                    : `${String(detailCafe.openHour).padStart(2, '0')}:00 - ${String(detailCafe.closeHour).padStart(2, '0')}:00 WIB`}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                <div className="text-zinc-500 font-mono mb-0.5">COLOKAN &amp; SUASANA</div>
                <div className="text-xs font-bold">
                  {detailCafe.powerOutlets} • {detailCafe.noiseLevel}
                </div>
              </div>
            </div>

            <div className="mb-5">
              <div className="text-xs text-zinc-500 font-mono mb-2">FASILITAS &amp; KONDISI KERJA</div>
              <div className="flex flex-wrap gap-1.5">
                {detailCafe.seatingType && (
                  <span className="rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1 text-xs font-medium">
                    Kursi: {detailCafe.seatingType}
                  </span>
                )}
                {detailCafe.hasMushola && (
                  <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Mushola
                  </span>
                )}
                {detailCafe.hasMeetingRoom && (
                  <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Ruang Meeting
                  </span>
                )}
                {detailCafe.hasSpaciousParking && (
                  <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Parkir Luas
                  </span>
                )}
                {detailCafe.is24Hours && (
                  <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    24 Jam
                  </span>
                )}
              </div>
            </div>

                            {/* Laporan Pembaruan Data Komunitas */}
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                  Laporkan Perubahan Data / Tutup
                </span>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="border border-zinc-300 dark:border-zinc-700 bg-transparent px-2.5 py-1.5 text-xs rounded"
                  >
                    <option value="Kecepatan WiFi Berubah" className="bg-zinc-900 text-white">Kecepatan WiFi Berubah</option>
                    <option value="Jam Buka Tidak Sesuai" className="bg-zinc-900 text-white">Jam Buka Tidak Sesuai</option>
                    <option value="Harga / Fasilitas Berubah" className="bg-zinc-900 text-white">Harga / Fasilitas Berubah</option>
                    <option value="Tutup Permanen / Sementara" className="bg-zinc-900 text-white">Tutup Permanen / Sementara</option>
                  </select>
                  <input
                    type="text"
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Keterangan singkat (opsional)..."
                    className="flex-1 border border-zinc-300 dark:border-zinc-700 bg-transparent px-2.5 py-1.5 text-xs rounded"
                  />
                  <button
                    type="button"
                    disabled={submittingReport}
                    onClick={() => detailCafe && handleSendReport(detailCafe.id)}
                    className="border border-zinc-600 px-3 py-1.5 text-xs font-medium hover:border-amber-500 hover:text-amber-400 transition-colors cursor-pointer"
                  >
                    {submittingReport ? 'Mengirim...' : 'Laporkan'}
                  </button>
                </div>
                {reportStatus && <p className="text-[11px] text-amber-400">{reportStatus}</p>}
              </div>

              {/* Live Vibe & Catatan Pengunjung */}
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Live Vibe & Catatan Pengunjung ({cafeReviews.length})
                  </h4>
                  {cafeReviews[0] && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      Terbaru: {cafeReviews[0].vibeCheck}
                    </span>
                  )}
                </div>

                <form onSubmit={handleSubmitReview} className="space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 bg-zinc-50/60 dark:bg-zinc-900/60">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={reviewVibe}
                      onChange={(e) => setReviewVibe(e.target.value)}
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="Sepi & fokus maksimal">Sepi & fokus maksimal</option>
                      <option value="Sedang — nyaman buat kerja">Sedang — nyaman buat kerja</option>
                      <option value="Ramai & hidup (butuh headset)">Ramai & hidup (butuh headset)</option>
                      <option value="Penuh — colokan terbatas">Penuh — colokan terbatas</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      placeholder="Speedtest WiFi Mbps (opsional)"
                      value={reviewWifi}
                      onChange={(e) => setReviewWifi(e.target.value)}
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={350}
                      placeholder="Tulis kondisi colokan, AC, atau suasana kerja sekarang..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview || !reviewComment.trim()}
                      className="rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      {submittingReview ? 'Kirim...' : 'Kirim'}
                    </button>
                  </div>
                  {reviewFeedback && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">{reviewFeedback}</p>
                  )}
                </form>

                <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                  {loadingReviews ? (
                    <p className="text-xs text-zinc-500">Memuat catatan lapangan...</p>
                  ) : cafeReviews.length === 0 ? (
                    <p className="text-xs text-zinc-500">Belum ada laporan pengunjung. Jadilah yang pertama update suasana tempat ini!</p>
                  ) : (
                    cafeReviews.map((rev) => (
                      <div key={rev.id} className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">{rev.user?.name || 'Pengunjung'}</span>
                          <span className="text-[11px] text-zinc-500">
                            {rev.vibeCheck}{rev.testedWifi ? ' • WiFi ' + rev.testedWifi + ' Mbps' : ''}
                          </span>
                        </div>
                                            <p className="text-zinc-700 dark:text-zinc-300">{rev.comment}</p>
                    <div className="mt-1.5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleUpvoteReview(rev.id)}
                        className={'inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer ' + (user && rev.upvotedBy?.includes(user.id) ? 'border-amber-500/60 bg-amber-500/15 text-amber-400 font-semibold' : 'border-zinc-700 text-zinc-400 hover:text-zinc-200')}
                      >
                        ▲ Akurat! ({rev.upvotedBy?.length || 0})
                      </button>
                    </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${detailCafe.lat ?? ''},${detailCafe.lng ?? ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
              >
                Buka Rute di Google Maps
              </a>
              <button
                type="button"
                onClick={() => {
                  const mapsLink = detailCafe.lat && detailCafe.lng
                    ? `https://www.google.com/maps/search/?api=1&query=${detailCafe.lat},${detailCafe.lng}`
                    : window.location.href;
                  const text = `Yuk kerja/meeting di ${detailCafe.name} (${detailCafe.city})! WiFi ${detailCafe.wifiSpeedMbps} Mbps, mulai Rp ${Number(detailCafe.minDrinkPrice).toLocaleString('id-ID')}. Lokasi: ${mapsLink}`;
                  navigator.clipboard?.writeText(text);
                  setCopiedId(detailCafe.id);
                  setTimeout(() => setCopiedId(null), 2500);
                }}
                className="flex items-center justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2.5 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                {copiedId === detailCafe.id ? 'Info & Maps Tersalin!' : 'Salin Info untuk Tim'}
              </button>
            </div>
          </div>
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
                      onChange={handleAvatarFileSelect}
                      className="hidden"
                     accept="image/jpeg,image/png,image/webp" />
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

                {(() => {
                  const addedCount = 0;
                  const savedCount = Array.isArray(onlySaved) ? onlySaved.length : 0;
                  const totalXp = addedCount * 30 + savedCount * 10;
                  const level =
                    totalXp >= 150 ? 'Legend' :
                    totalXp >= 80 ? 'Scout Pro' :
                    totalXp >= 30 ? 'Local Scout' : 'Pemula';
                  const nextXp =
                    totalXp >= 150 ? 200 :
                    totalXp >= 80 ? 150 :
                    totalXp >= 30 ? 80 : 30;
                  const progressPct = Math.min(100, Math.round((totalXp / nextXp) * 100));
                  const badges = [
                    ...(addedCount >= 1 ? ['📍 Penemu Lokasi'] : []),
                    ...(addedCount >= 3 ? ['🧭 Kontributor Aktif'] : []),
                    ...(savedCount >= 1 ? ['🔖 Kolektor Spot'] : []),
                    ...(savedCount >= 5 ? ['⭐ Kurator Favorit'] : []),
                    ...(totalXp >= 80 ? ['🔥 Scout Pro'] : []),
                  ];
                  return (
                    <div className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                      
                <div className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                      TEMA PERSONAL (KHUSUS AKUN INI)
                    </span>
                    <span className="text-[10px] text-zinc-500">Tidak memengaruhi user lain</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {([
                      { id: 'default', label: 'Standar' },
                      { id: 'sakura', label: '🌸 Sakura' },
                      { id: 'cyber', label: '⚡ Cyber' },
                      { id: 'sunset', label: '🌅 Sunset' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updatePersonalTheme(opt.id, personalWallpaper)}
                        className={`rounded border px-2 py-1.5 text-[11px] font-medium transition ${
                          personalTheme === opt.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                            : 'border-zinc-700 bg-zinc-800/70 text-zinc-300 hover:border-zinc-500'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2.5">
                    <input
                      type="url"
                      value={personalWallpaper}
                      onChange={(e) => updatePersonalTheme(personalTheme, e.target.value)}
                      placeholder="Link wallpaper anime opsional (https://...)"
                      className="w-full rounded border border-zinc-700 bg-zinc-950/80 px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center rounded border border-zinc-700 bg-zinc-800/80 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-amber-400 transition">
                        📁 Pilih dari Komputer
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handlePersonalWallpaperUpload}
                        />
                      </label>
                      {personalWallpaper && (
                        <button
                          type="button"
                          onClick={() => updatePersonalTheme(personalTheme, '')}
                          className="inline-flex items-center rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-medium text-red-300 hover:bg-red-500/20 transition"
                        >
                          Hapus Wallpaper
                        </button>
                      )}
                      <span className="text-[10px] text-zinc-500">
                        {personalWallpaper.startsWith('data:image/')
                          ? 'Wallpaper lokal aktif'
                          : 'PNG, JPG, WebP'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                          PROGRES LEVEL
                        </span>
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-400">
                          {level} • {totalXp} XP
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                          style={{ width: progressPct + '%' }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-500">
                        <span>{addedCount} lokasi • {savedCount} tersimpan</span>
                        <span>{totalXp}/{nextXp} XP ke level berikutnya</span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {badges.length > 0 ? (
                          badges.map((b) => (
                            <span
                              key={b}
                              className="inline-flex items-center rounded border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-[10px] font-medium text-zinc-200"
                            >
                              {b}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-zinc-500">
                            Simpan atau tambahkan lokasi untuk membuka achievement pertamamu.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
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
        <div className="py-4 fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className={'max-h-[90vh] overflow-y-auto w-full max-w-lg border p-6 sm:p-7 my-8 ' + t.modalBg}>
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
                    <option value="Malang">Malang</option>
                    <option value="Semarang">Semarang</option>
                    <option value="Denpasar">Denpasar</option>
                    <option value="Medan">Medan</option>
                    <option value="Makassar">Makassar</option>
                    <option value="Tangerang">Tangerang</option>
                    <option value="Bekasi">Bekasi</option>
                    <option value="Depok">Depok</option>
                    <option value="Bogor">Bogor</option>
                    <option value="Surabaya">Surabaya</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>
                  FOTO TEMPAT (UPLOAD ATAU LINK URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label
                    className={
                      'inline-flex items-center justify-center border px-3 py-2 text-xs font-mono uppercase cursor-pointer shrink-0 transition ' +
                      t.borderInput +
                      ' ' +
                      t.inputBg +
                      ' hover:opacity-80'
                    }
                  >
                    Pilih Foto
                    <input
                      type="file"
                      onChange={handleCafeImageUpload}
                      className="hidden"
                     accept="image/jpeg,image/png,image/webp" />
                  </label>
                  <input
                    type="text"
                    placeholder="Atau tempel link foto (https://...)"
                    value={cafeForm.imageUrl.startsWith('data:image/') ? '' : cafeForm.imageUrl}
                    onChange={(e) => setCafeForm({ ...cafeForm, imageUrl: e.target.value })}
                    className={'w-full border px-3 py-2 text-xs focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                  />
                </div>
                {cafeForm.imageUrl && (
                  <div className="mt-2 relative h-28 w-full overflow-hidden rounded-lg border border-stone-600/40">
                    <img
                      src={cafeForm.imageUrl || '/default-cafe.svg'}
                      alt="Preview lokasi"
                      className="h-full w-full object-cover"
                     onError={(e) => { e.currentTarget.src = '/default-cafe.svg'; }} />
                    <button
                      type="button"
                      onClick={() => setCafeForm({ ...cafeForm, imageUrl: '' })}
                      className="absolute top-1.5 right-1.5 rounded bg-black/75 px-2 py-0.5 text-[10px] font-mono text-white cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className={'block text-xs font-mono uppercase mb-1 ' + t.textSecondary}>
                  KAWASAN / ALAMAT *</label>
                <input
                  required
                  type="text"
                  placeholder="Kemang Raya, Jakarta Selatan"
                  value={cafeForm.area}
                  onChange={(e) => setCafeForm({ ...cafeForm, area: e.target.value })}
                  className={'w-full border px-3 py-2 focus:outline-none ' + t.borderInput + ' ' + t.inputBg}
                />
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-zinc-300">Lokasi Terdekat (Opsional)</p>
                  <p className="text-[11px] text-zinc-500">Boleh dikosongkan — tetap bisa disimpan tanpa koordinat GPS.</p>
                </div>
                <button
                  type="button"
                  onClick={handleFillCurrentGpsForCafe}
                  className="rounded-md border border-amber-500/50 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-400 hover:bg-amber-500/20 transition cursor-pointer"
                >
                  {gettingCafeGps ? 'Mengambil GPS...' : 'Gunakan Lokasi Saya'}
                </button>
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

              <div className="flex items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => {
                  setShowCafeModal(false);
                  setEditingCafeId(null);
                }}
                  className="flex-1 border border-zinc-700 py-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-300 hover:bg-zinc-800/70 transition-colors cursor-pointer"
                >
                  Batal
                </button>
              <button
                type="submit"
                className={'flex-[2] border py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ' + t.btnPrimary}
              >
                {editingCafeId ? 'Simpan Perubahan' : 'Simpan ke Indeks'}
              </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {isProfileOpen && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-zinc-100 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">Profil Kontributor</div>
                <h3 className="text-xl font-bold mt-0.5">{user.name}</h3>
                <p className="text-xs text-zinc-400">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
                <div className="text-2xl font-bold text-amber-400">
                  {cafes.filter((c) => c.addedById === user.id).length}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Lokasi Ditambahkan</div>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
                <div className="text-2xl font-bold text-emerald-400">
                  {user.savedIds.filter((id) => cafes.some((c) => c.id === id)).length}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Lokasi Disimpan</div>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
                <div className="text-sm font-bold text-white pt-1.5">
                  {cafes.filter((c) => c.addedById === user.id).length >= 3 ? 'Scout Pro' : 'Local Scout'}
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">Badge Aktif</div>
              </div>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Kafe Kontribusimu</div>
              {cafes.filter((c) => c.addedById === user.id).length === 0 ? (
                <p className="text-xs text-zinc-500">Belum ada lokasi yang kamu tambahkan. Klik "+ Kirim Lokasi" untuk mulai berkontribusi!</p>
              ) : (
                cafes
                  .filter((c) => c.addedById === user.id)
                  .map((c) => (
                    <div
                      key={c.id}
                      onClick={() => {
                        setIsProfileOpen(false);
                        setDetailCafe(c);
                      }}
                      className="flex items-center justify-between rounded-lg border border-zinc-800 px-3 py-2 text-xs hover:border-amber-500/50 cursor-pointer"
                    >
                      <span className="font-medium text-zinc-200">{c.name}</span>
                      <span className="text-zinc-400">{c.city} • {(c as unknown as { wifi?: number; wifiSpeed?: number }).wifiSpeed ?? (c as unknown as { wifi?: number }).wifi ?? '-'} Mbps</span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
