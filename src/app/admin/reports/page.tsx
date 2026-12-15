'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

interface ReportItem {
  id: string;
  cafeId: string;
  reason: string;
  details: string;
  status: string;
  createdAt: string;
  cafe: { id: string; name: string; city: string } | null;
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadReports() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/reports');
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memuat laporan.');
      } else {
        setReports(data.reports || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  async function updateStatus(id: string, status: string) {
    const res = await fetch('/api/admin/reports', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-amber-400">
              LOCALWORK. MODERATION DESK
            </p>
            <h1 className="mt-1 text-2xl font-bold">Dashboard Moderasi Laporan Komunitas</h1>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs hover:border-amber-400 transition"
          >
            ← Kembali ke Indeks
          </Link>
        </div>

        {loading && <p className="text-sm text-zinc-400">Memuat antrean laporan...</p>}
        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {!loading && !error && reports.length === 0 && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-sm text-zinc-400">
            Belum ada laporan perubahan data dari komunitas. Semua lokasi terverifikasi aman!
          </div>
        )}

        <div className="space-y-4">
          {reports.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={
                      'rounded-full px-2.5 py-0.5 text-[11px] font-mono uppercase ' +
                      (r.status === 'OPEN'
                        ? 'bg-amber-500/20 text-amber-300'
                        : r.status === 'RESOLVED'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-zinc-800 text-zinc-400')
                    }
                  >
                    {r.status}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {new Date(r.createdAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold">
                  {r.cafe ? (
                    <Link href={`/cafe/${r.cafe.id}`} className="hover:text-amber-400 underline">
                      {r.cafe.name} ({r.cafe.city})
                    </Link>
                  ) : (
                    'Lokasi Terhapus'
                  )}
                </h2>
                <p className="mt-1 text-sm text-amber-300/90">Kategori: {r.reason}</p>
                {r.details && <p className="mt-1 text-xs text-zinc-400">{r.details}</p>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateStatus(r.id, 'RESOLVED')}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                >
                  ✓ Selesai
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus(r.id, 'DISMISSED')}
                  className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs hover:border-zinc-500 cursor-pointer"
                >
                  Abaikan
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}