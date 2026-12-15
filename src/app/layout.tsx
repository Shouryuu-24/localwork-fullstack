import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://localwork-fullstack.vercel.app'),
  title: {
    default: 'LOCALWORK. — Indeks Ruang Kerja & Kafe Indonesia',
    template: '%s | LOCALWORK.',
  },
  description: 'Direktori kafe & ruang kerja di 13 kota Indonesia dengan verifikasi kecepatan WiFi, colokan listrik, suasana terkini (Live Vibe), dan jarak terdekat.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: 'https://localwork-fullstack.vercel.app',
    siteName: 'LOCALWORK.',
    title: 'LOCALWORK. — Indeks Ruang Kerja & Kafe',
    description: 'Cek kecepatan WiFi, ketersediaan colokan, dan suasana kafe real-time sebelum kerja.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LOCALWORK. — Indeks Ruang Kerja & Kafe',
    description: 'Cek kecepatan WiFi, ketersediaan colokan, dan suasana kafe real-time sebelum kerja.',
  },
};

export const viewport = {
  themeColor: '#0a0a0a',
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}<script dangerouslySetInnerHTML={{ __html: "if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {})); }" }} /></body>
    </html>
  );
}
