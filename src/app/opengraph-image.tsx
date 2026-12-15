import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'LOCALWORK. — Indeks Ruang Kerja & Kafe';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0a0a0a',
          padding: '64px',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              backgroundColor: '#f59e0b',
              color: '#0a0a0a',
              fontWeight: 900,
              fontSize: '28px',
              padding: '10px 18px',
              borderRadius: '14px',
            }}
          >
            LW.
          </div>
          <span style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.5px' }}>
            LOCALWORK.
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ fontSize: '20px', color: '#f59e0b', fontWeight: 700, letterSpacing: '3px' }}>
            INDEKS RUANG KERJA & KAFE • 13 KOTA INDONESIA
          </div>
          <div style={{ fontSize: '60px', fontWeight: 900, lineHeight: 1.1, letterSpacing: '-2px' }}>
            Cek WiFi, Colokan & Live Vibe Sebelum Berangkat.
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '22px', color: '#a1a1aa' }}>
          <span>Speedtest Terverifikasi • Suasana Real-Time • Bookmark Tersinkron</span>
          <span style={{ color: '#ffffff', fontWeight: 700 }}>localwork-fullstack.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}