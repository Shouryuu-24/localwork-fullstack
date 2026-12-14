'use client';
import TurnstileWidget from '@/components/TurnstileWidget';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

type ThemeMode = 'light' | 'dark' | 'system';

function useResolvedDark(): boolean {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const saved = (localStorage.getItem('localwork_theme') as ThemeMode | null) || 'system';
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const compute = () => {
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return media.matches;
    };

    setIsDark(compute());
    const onChange = () => setIsDark(compute());
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isDark;
}

export default function LoginPage() {
  const router = useRouter();
  const isDark = useResolvedDark();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password , turnstileToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Email atau password tidak sesuai.');
        setSubmitting(false);
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setError('Gagal menghubungi server.');
      setSubmitting(false);
    }
  }

  return (
    <div
      className={`min-h-screen w-full overflow-x-hidden flex flex-col justify-between px-5 py-8 transition-colors duration-200 ${
        isDark ? 'bg-[#141311] text-[#F3EFE6]' : 'bg-[#F6F3EC] text-[#1C1917]'
      }`}
    >
      <header className="mx-auto w-full max-w-md flex items-center justify-between">
        <Link
          href="/"
          className={`inline-flex items-center gap-1.5 text-xs font-mono transition-colors ${
            isDark ? 'text-[#A8A29E] hover:text-[#F3EFE6]' : 'text-[#57534E] hover:text-[#1C1917]'
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Indeks</span>
        </Link>
        <Link href="/" className="text-lg font-black tracking-tighter uppercase">
          LocalWork<span className={isDark ? 'text-[#F59E0B]' : 'text-[#B45309]'}>.</span>
        </Link>
      </header>

      <main className="mx-auto w-full max-w-md my-auto py-10">
        <div
          className={`border p-6 sm:p-8 ${
            isDark
              ? 'border-[#F3EFE6]/20 bg-[#181614]'
              : 'border-[#1C1917]/20 bg-[#EFECE4]'
          }`}
        >
          <p
            className={`text-[11px] font-mono uppercase tracking-widest mb-2 ${
              isDark ? 'text-[#F59E0B]' : 'text-[#B45309]'
            }`}
          >
            Akses Akun
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-1">
            Masuk ke LocalWork
          </h1>
          <p className={`text-xs mb-6 ${isDark ? 'text-[#A8A29E]' : 'text-[#57534E]'}`}>
            Kelola daftar kafe tersimpan dan profil akunmu.
          </p>

          {error && (
            <div className="mb-4 border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-sm">
            <div>
              <label
                className={`block text-xs font-mono uppercase mb-1.5 ${
                  isDark ? 'text-[#D6D3D1]' : 'text-[#44403C]'
                }`}
              >
                Email
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className={`w-full border px-3.5 py-2.5 text-sm focus:outline-none ${
                  isDark
                    ? 'border-[#F3EFE6]/25 bg-[#22201D] text-[#F3EFE6] placeholder:text-[#78716C] focus:border-[#F3EFE6]'
                    : 'border-[#1C1917]/25 bg-white text-[#1C1917] placeholder:text-[#78716C] focus:border-[#1C1917]'
                }`}
              />
            </div>

            <div>
              <label
                className={`block text-xs font-mono uppercase mb-1.5 ${
                  isDark ? 'text-[#D6D3D1]' : 'text-[#44403C]'
                }`}
              >
                Password
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                className={`w-full border px-3.5 py-2.5 text-sm focus:outline-none ${
                  isDark
                    ? 'border-[#F3EFE6]/25 bg-[#22201D] text-[#F3EFE6] placeholder:text-[#78716C] focus:border-[#F3EFE6]'
                    : 'border-[#1C1917]/25 bg-white text-[#1C1917] placeholder:text-[#78716C] focus:border-[#1C1917]'
                }`}
              />
            </div>

            <TurnstileWidget onVerify={setTurnstileToken} />
          <button
              type="submit"
              disabled={submitting}
              className={`w-full border py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60 ${
                isDark
                  ? 'border-[#F3EFE6] bg-[#F3EFE6] text-[#141311] hover:bg-[#D97706] hover:border-[#D97706] hover:text-white'
                  : 'border-[#1C1917] bg-[#1C1917] text-[#F6F3EC] hover:bg-[#B45309] hover:border-[#B45309]'
              }`}
            >
              {submitting ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          <div
            className={`mt-6 pt-5 border-t text-xs flex items-center justify-between ${
              isDark
                ? 'border-[#F3EFE6]/15 text-[#A8A29E]'
                : 'border-[#1C1917]/15 text-[#57534E]'
            }`}
          >
            <span>Belum punya akun?</span>
            <Link
              href="/register"
              className={`font-semibold underline underline-offset-4 ${
                isDark ? 'text-[#F3EFE6] hover:text-[#F59E0B]' : 'text-[#1C1917] hover:text-[#B45309]'
              }`}
            >
              Daftar akun baru
            </Link>
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-[11px] font-mono text-[#78716C]">
        LocalWork &bull; Indeks Ruang Kerja & Kafe
      </footer>
    </div>
  );
}


