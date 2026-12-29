'use client';

import React, { useId } from 'react';

interface CricPulseLogoProps {
  showWordmark?: boolean;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function CricPulseLogo({
  showWordmark = true,
  showTagline = false,
  size = 'md',
}: CricPulseLogoProps) {
  const uid = useId().replace(/:/g, '');
  const outerGradId = `cpLogoOuter-${uid}`;
  const innerGradId = `cpLogoInner-${uid}`;

  const iconDim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 128 128"
        aria-hidden="true"
        className={`${iconDim} shrink-0 rounded-lg`}
      >
        <defs>
          <linearGradient id={outerGradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FF6B00" />
            <stop offset="50%" stopColor="#C218FF" />
            <stop offset="100%" stopColor="#6A00FF" />
          </linearGradient>
          <linearGradient id={innerGradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C218FF" />
            <stop offset="100%" stopColor="#6A00FF" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="26" fill="#0B0B1F" />
        <rect
          x="3"
          y="3"
          width="122"
          height="122"
          rx="24"
          fill="none"
          stroke={`url(#${outerGradId})`}
          strokeWidth="3"
          opacity="0.75"
        />
        <path
          d="M 38 98 C 14 78, 16 42, 46 28 C 62 21, 78 24, 92 31 C 74 26, 54 31, 42 46 C 28 63, 30 85, 52 96 C 64 102, 78 102, 92 96 C 76 108, 54 110, 38 98 Z"
          fill={`url(#${outerGradId})`}
        />
        <path
          d="M 46 86 C 30 72, 32 48, 52 38 C 64 32, 76 34, 86 40 C 72 37, 58 42, 50 52 C 41 64, 43 78, 58 86 C 68 91, 78 90, 88 86 C 75 94, 58 95, 46 86 Z"
          fill={`url(#${innerGradId})`}
        />
        <path
          d="M 52 68 Q 68 50 86 40"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
          opacity="0.9"
        />
        <path
          d="M 58 76 Q 74 58 92 48"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
          opacity="0.75"
        />
        <circle cx="94" cy="36" r="14" fill="#FFFFFF" />
        <path
          d="M 85 26 Q 94 36 103 46"
          stroke="#0B0B1F"
          strokeWidth="2"
          strokeDasharray="3 2.5"
          fill="none"
        />
      </svg>

      {showWordmark && (
        <div className="min-w-0">
          <div className={`font-extrabold tracking-tight leading-none ${textSize}`}>
            <span className="text-[var(--cp-text)]">Cric</span>
            <span className="bg-gradient-to-r from-[#FF6B00] via-[#C218FF] to-[#6A00FF] bg-clip-text text-transparent">
              Pulse
            </span>
          </div>
          {showTagline && (
            <div className="text-[9px] font-bold tracking-[0.22em] text-[var(--cp-text-muted)] uppercase mt-1">
              LIVE • SCORE • STATS
            </div>
          )}
        </div>
      )}
    </div>
  );
}
