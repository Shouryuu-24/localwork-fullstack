'use client';

import React, { useEffect, useState } from 'react';

interface Props {
  userName?: string | null;
  accentClass: string;
}

export function AnimatedHeroHeading({ userName, accentClass }: Props) {
  const defaultHeadline = 'Kafe untuk kerja fokus dan rapat, urut sesuai jarak.';
  const welcomeHeadline = userName ? 'Selamat datang, ' + userName + '.' : '';

  const [mode, setMode] = useState<'welcome' | 'default'>(userName ? 'welcome' : 'default');
  const [typedCount, setTypedCount] = useState(0);
  const [revealWords, setRevealWords] = useState(false);

  useEffect(() => {
    if (userName) {
      setMode('welcome');
      setTypedCount(0);
    } else {
      setMode('default');
      setRevealWords(false);
      const t = setTimeout(() => setRevealWords(true), 60);
      return () => clearTimeout(t);
    }
  }, [userName]);

  useEffect(() => {
    if (!userName || mode !== 'welcome') return;
    if (typedCount < welcomeHeadline.length) {
      const delay = typedCount === 0 ? 180 : 65;
      const timer = setTimeout(() => setTypedCount((c) => c + 1), delay);
      return () => clearTimeout(timer);
    }
    const hold = setTimeout(() => {
      setRevealWords(false);
      setMode('default');
    }, 2800);
    return () => clearTimeout(hold);
  }, [userName, mode, typedCount, welcomeHeadline.length]);

  useEffect(() => {
    if (mode !== 'default') return;
    const enter = setTimeout(() => setRevealWords(true), 60);
    if (!userName) return () => clearTimeout(enter);
    const back = setTimeout(() => {
      setTypedCount(0);
      setMode('welcome');
    }, 4500);
    return () => {
      clearTimeout(enter);
      clearTimeout(back);
    };
  }, [mode, userName]);

  if (userName && mode === 'welcome') {
    const visible = welcomeHeadline.slice(0, typedCount);
    const prefixLen = 'Selamat datang, '.length;
    return (
      <h1
        aria-label={welcomeHeadline}
        className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.15] min-h-[3.5rem] sm:min-h-[6.9rem]"
      >
        {visible.split('').map((ch, idx) => (
          <span key={idx} className={idx >= prefixLen ? accentClass : undefined}>
            {ch}
          </span>
        ))}
        <span
          aria-hidden="true"
          className={'inline-block w-[3px] h-[0.9em] ml-1 align-middle animate-pulse bg-current ' + accentClass}
        />
      </h1>
    );
  }

  return (
    <h1
      aria-label={defaultHeadline}
      className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.15] min-h-[3.5rem] sm:min-h-[6.9rem]"
    >
      {defaultHeadline.split(' ').map((word, idx) => (
        <span key={idx} className="inline-block overflow-hidden align-bottom mr-[0.28em] pb-1">
          <span
            style={{ transitionDelay: idx * 75 + 'ms' }}
            className={
              'inline-block transition-all duration-500 ease-out ' +
              (revealWords ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0')
            }
          >
            {word}
          </span>
        </span>
      ))}
    </h1>
  );
}