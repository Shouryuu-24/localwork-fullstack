'use client';

import React from 'react';

interface BrandLogoProps {
  accentClass?: string;
  size?: 'sm' | 'md';
}

export function BrandLogo({ accentClass = 'text-[#F59E0B]', size = 'md' }: BrandLogoProps) {
  const iconSize = size === 'sm' ? 'h-5 w-6' : 'h-6 w-7';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        viewBox="0 0 64 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconSize + ' shrink-0'}
        aria-hidden="true"
      >
        {/* Huruf L tegas */}
        <path
          d="M5 10V41H22"
          stroke="currentColor"
          strokeWidth="5.2"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Huruf W menyatu */}
        <path
          d="M17 17L25.5 41L34.5 23L43.5 41L53.5 14"
          stroke="currentColor"
          strokeWidth="5.2"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Pin lokasi di bagian atas W */}
        <path
          d="M34.5 3C29.5 3 25.5 6.8 25.5 11.6C25.5 17.5 34.5 25 34.5 25C34.5 25 43.5 17.5 43.5 11.6C43.5 6.8 39.5 3 34.5 3Z"
          fill="currentColor"
          className={accentClass}
        />
        <circle cx="34.5" cy="11.5" r="3.2" fill="#141311" />
      </svg>

      <span className={textSize + ' font-black tracking-tighter uppercase leading-none'}>
        LocalWork<span className={accentClass}>.</span>
      </span>
    </span>
  );
}