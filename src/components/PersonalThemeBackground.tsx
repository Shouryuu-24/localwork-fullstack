'use client';

import { useEffect, useState } from 'react';

type PersonalTheme = 'default' | 'sakura' | 'cyber' | 'sunset';

export default function PersonalThemeBackground() {
  const [personalTheme, setPersonalTheme] = useState<PersonalTheme>('default');
  const [personalWallpaper, setPersonalWallpaper] = useState<string>('');
  const [isLight, setIsLight] = useState<boolean>(false);

  useEffect(() => {
    const checkThemeMode = () => {
      try {
        const html = document.documentElement;
        if (html.classList.contains('dark')) {
          setIsLight(false);
        } else if (html.classList.contains('light')) {
          setIsLight(true);
        } else {
          const saved = localStorage.getItem('theme') || localStorage.getItem('localwork_theme');
          if (saved === 'light') setIsLight(true);
          else if (saved === 'dark') setIsLight(false);
          else setIsLight(!window.matchMedia('(prefers-color-scheme: dark)').matches);
        }
      } catch {
        setIsLight(false);
      }
    };

    checkThemeMode();
    const observer = new MutationObserver(checkThemeMode);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const userId = data?.user?.id || data?.id;
        if (!userId || !active) return;
        const raw = localStorage.getItem(`localwork_personal_theme_${userId}`);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const valid: PersonalTheme = ['default', 'sakura', 'cyber', 'sunset'].includes(parsed?.theme)
          ? parsed.theme
          : 'default';
        const wpRaw = typeof parsed?.wallpaper === 'string' ? parsed.wallpaper.trim() : '';
        const isSafe = wpRaw.startsWith('data:image/') || new RegExp('^https?://', 'i').test(wpRaw);
        if (active) {
          setPersonalTheme(valid);
          setPersonalWallpaper(isSafe ? wpRaw : '');
        }
      } catch {
        // ignore errors
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  if (personalTheme === 'default' && !personalWallpaper) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {personalWallpaper && (
        <div
          className={`absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-300 ${
            isLight ? 'opacity-50 contrast-105 saturate-110' : 'opacity-30'
          }`}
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
  );
}
