'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { DeliveryEvent } from '@/types/cricket';
import { playFourSound, playSixSound, playWicketSound } from '@/lib/audio/sound-engine';

type Occasion =
  | 'four'
  | 'six'
  | 'wicket'
  | 'wide'
  | 'no_ball'
  | 'bye'
  | 'leg_bye'
  | 'dead_ball';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  rotation: number;
  vr: number;
  gravity: number;
  shape: 'rect' | 'circle';
}

// Module-level guard so a delivery can never celebrate twice even across remounts
const celebratedDeliveryKeys = new Set<string>();

const OCCASION_META: Record<
  Occasion,
  {
    numeral: string;
    title: string;
    subtitle: string;
    primary: string;
    secondary: string;
    glow: string;
    colors: string[];
    duration: number;
    hasParticles: boolean;
  }
> = {
  four: {
    numeral: '4',
    title: 'FOUR',
    subtitle: 'BOUNDARY',
    primary: '#FF6B00',
    secondary: '#FBBF24',
    glow: 'radial-gradient(circle at center, rgba(17,15,41,0.72) 0%, rgba(11,11,31,0.86) 70%)',
    colors: ['#FF6B00', '#FBBF24', '#FFFFFF', '#C218FF'],
    duration: 1650,
    hasParticles: true,
  },
  six: {
    numeral: '6',
    title: 'SIX!',
    subtitle: 'MAXIMUM',
    primary: '#6A00FF',
    secondary: '#C218FF',
    glow: 'radial-gradient(circle at center, rgba(17,15,41,0.75) 0%, rgba(11,11,31,0.88) 70%)',
    colors: ['#6A00FF', '#C218FF', '#FF6B00', '#FFFFFF'],
    duration: 1850,
    hasParticles: true,
  },
  wicket: {
    numeral: 'OUT',
    title: 'WICKET!',
    subtitle: 'BOWLED / DISMISSED',
    primary: '#DC2626',
    secondary: '#FF6B00',
    glow: 'radial-gradient(circle at center, rgba(24,10,16,0.76) 0%, rgba(11,11,31,0.88) 72%)',
    colors: ['#DC2626', '#FF6B00', '#FBBF24', '#FFFFFF'],
    duration: 1800,
    hasParticles: true,
  },
  wide: {
    numeral: 'WD',
    title: 'WIDE BALL',
    subtitle: 'EXTRA RUN + RE-BOWL',
    primary: '#D97706',
    secondary: '#FBBF24',
    glow: 'radial-gradient(circle at center, rgba(17,15,41,0.58) 0%, rgba(11,11,31,0.74) 72%)',
    colors: ['#FBBF24', '#FFFFFF'],
    duration: 1200,
    hasParticles: false,
  },
  no_ball: {
    numeral: 'NB',
    title: 'NO BALL!',
    subtitle: 'OVERSTEP / ILLEGAL DELIVERY',
    primary: '#EA580C',
    secondary: '#F97316',
    glow: 'radial-gradient(circle at center, rgba(24,12,12,0.62) 0%, rgba(11,11,31,0.78) 72%)',
    colors: ['#FF6B00', '#FBBF24', '#FFFFFF'],
    duration: 1400,
    hasParticles: false,
  },
  bye: {
    numeral: 'B',
    title: 'BYE',
    subtitle: 'EXTRAS',
    primary: '#0284C7',
    secondary: '#38BDF8',
    glow: 'radial-gradient(circle at center, rgba(15,23,42,0.58) 0%, rgba(11,11,31,0.74) 72%)',
    colors: ['#38BDF8', '#FFFFFF'],
    duration: 1150,
    hasParticles: false,
  },
  leg_bye: {
    numeral: 'LB',
    title: 'LEG BYE',
    subtitle: 'EXTRAS',
    primary: '#4F46E5',
    secondary: '#818CF8',
    glow: 'radial-gradient(circle at center, rgba(15,23,42,0.58) 0%, rgba(11,11,31,0.74) 72%)',
    colors: ['#818CF8', '#FFFFFF'],
    duration: 1150,
    hasParticles: false,
  },
  dead_ball: {
    numeral: 'DEAD',
    title: 'DEAD BALL',
    subtitle: 'NO COUNT • RE-BOWL',
    primary: '#475569',
    secondary: '#94A3B8',
    glow: 'radial-gradient(circle at center, rgba(15,23,42,0.58) 0%, rgba(11,11,31,0.74) 72%)',
    colors: ['#94A3B8', '#FFFFFF'],
    duration: 1150,
    hasParticles: false,
  },
};

function WicketStumpsGraphic() {
  return (
    <svg
      viewBox="0 0 120 96"
      className="w-20 h-16 sm:w-28 sm:h-22 mx-auto drop-shadow-[0_8px_24px_rgba(220,38,38,0.6)]"
      aria-hidden="true"
    >
      <rect x="33" y="28" width="7" height="62" rx="3" fill="#F8FAFC" transform="rotate(-7 36 90)" />
      <rect x="56.5" y="24" width="7" height="66" rx="3" fill="#FFFFFF" />
      <rect x="80" y="28" width="7" height="62" rx="3" fill="#F8FAFC" transform="rotate(8 83 90)" />
      <rect x="36" y="18" width="20" height="5" rx="2.5" fill="#FBBF24" className="cp-bail-left" />
      <rect x="64" y="18" width="20" height="5" rx="2.5" fill="#FF6B00" className="cp-bail-right" />
    </svg>
  );
}

export function CelebrationOverlay({
  deliveries,
  freeHitEnabled = false,
}: {
  deliveries: DeliveryEvent[];
  freeHitEnabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);
  const lastSeqRef = useRef<number>(0);

  const [banner, setBanner] = useState<{ occasion: Occasion; key: number } | null>(null);

  const runParticles = (occasion: Occasion) => {
    const meta = OCCASION_META[occasion];
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);

    const canvas = canvasRef.current;
    if (canvas && meta.hasParticles) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = (canvas.width = window.innerWidth);
        const h = (canvas.height = window.innerHeight);
        const particles: Particle[] = [];

        const spawnBurst = (
          ox: number,
          oy: number,
          count: number,
          angleMin: number,
          angleMax: number,
          speedMax: number
        ) => {
          for (let i = 0; i < count; i++) {
            const angle = angleMin + Math.random() * (angleMax - angleMin);
            const speed = 4 + Math.random() * speedMax;
            particles.push({
              x: ox,
              y: oy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 5 + Math.random() * 6,
              color: meta.colors[Math.floor(Math.random() * meta.colors.length)],
              alpha: 1,
              rotation: Math.random() * Math.PI * 2,
              vr: (Math.random() - 0.5) * 0.25,
              gravity: occasion === 'wicket' ? 0.22 : 0.16,
              shape: Math.random() > 0.35 ? 'rect' : 'circle',
            });
          }
        };

        if (occasion === 'four') {
          spawnBurst(0, h * 0.65, 45, -Math.PI * 0.42, -Math.PI * 0.08, 12);
          spawnBurst(w, h * 0.65, 45, -Math.PI * 0.92, -Math.PI * 0.58, 12);
        } else if (occasion === 'six') {
          spawnBurst(w * 0.16, h, 55, -Math.PI * 0.65, -Math.PI * 0.28, 15);
          spawnBurst(w * 0.84, h, 55, -Math.PI * 0.72, -Math.PI * 0.35, 15);
          spawnBurst(w * 0.5, h * 0.45, 50, 0, Math.PI * 2, 10);
        } else {
          spawnBurst(w * 0.5, h * 0.35, 72, 0, Math.PI * 2, 11);
        }

        const step = () => {
          ctx.clearRect(0, 0, w, h);
          let alive = 0;

          for (const p of particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.gravity;
            p.vx *= 0.985;
            p.rotation += p.vr;
            p.alpha -= 0.011;
            if (p.alpha <= 0) continue;
            alive++;

            ctx.save();
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            if (p.shape === 'rect') {
              ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
            } else {
              ctx.beginPath();
              ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          if (alive > 0) {
            rafRef.current = requestAnimationFrame(step);
          } else {
            ctx.clearRect(0, 0, w, h);
            rafRef.current = null;
          }
        };

        rafRef.current = requestAnimationFrame(step);
      }
    } else if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }

    setBanner({ occasion, key: Date.now() });
    timerRef.current = setTimeout(() => {
      setBanner(null);
    }, meta.duration);
  };

  useEffect(() => {
    const active = deliveries
      .filter((d) => !d.isVoided)
      .sort((a, b) => a.sequenceNo - b.sequenceNo);
    const latest = active.at(-1);

    if (!initializedRef.current) {
      initializedRef.current = true;
      lastSeqRef.current = latest?.sequenceNo ?? 0;
      return;
    }

    if (!latest || latest.sequenceNo <= lastSeqRef.current) {
      if (latest && latest.sequenceNo < lastSeqRef.current) {
        lastSeqRef.current = latest.sequenceNo;
      }
      return;
    }

    const deliveryKey = `${latest.matchId}:${latest.idempotencyKey || latest.id}`;
    if (celebratedDeliveryKeys.has(deliveryKey)) {
      lastSeqRef.current = latest.sequenceNo;
      return;
    }
    celebratedDeliveryKeys.add(deliveryKey);
    if (celebratedDeliveryKeys.size > 500) {
      const first = celebratedDeliveryKeys.values().next().value;
      if (first) celebratedDeliveryKeys.delete(first);
    }

    lastSeqRef.current = latest.sequenceNo;

    let occasion: Occasion | null = null;
    if (
      latest.wicket &&
      !latest.wicket.isRetiredHurt &&
      latest.wicket.dismissalType !== 'retired_hurt'
    ) {
      occasion = 'wicket';
    } else if (latest.isDeadBall) {
      occasion = 'dead_ball';
    } else if (latest.extraType === 'no_ball') {
      occasion = 'no_ball';
    } else if (latest.extraType === 'wide') {
      occasion = 'wide';
    } else if (latest.isBoundarySix) {
      occasion = 'six';
    } else if (latest.isBoundaryFour) {
      occasion = 'four';
    } else if (latest.extraType === 'bye') {
      occasion = 'bye';
    } else if (latest.extraType === 'leg_bye') {
      occasion = 'leg_bye';
    }

    if (!occasion) return;

    if (occasion === 'six') playSixSound();
    else if (occasion === 'four') playFourSound();
    else if (occasion === 'wicket') playWicketSound();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) {
      runParticles(occasion);
    } else {
      const meta = OCCASION_META[occasion];
      setBanner({ occasion, key: Date.now() });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setBanner(null), meta.duration);
    }
  }, [deliveries]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const meta = banner ? OCCASION_META[banner.occasion] : null;
  const subtitleText =
    banner?.occasion === 'no_ball' && freeHitEnabled
      ? 'FREE HIT NEXT BALL!'
      : meta?.subtitle;

  return (
    <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
      {banner && meta && (
        <div
          key={`bg-${banner.key}`}
          className="absolute inset-0 cp-stinger-backdrop flex items-center justify-center px-4"
          style={{ background: meta.glow }}
        >
          <div
            className="cp-light-sweep absolute inset-y-0 w-1/3 pointer-events-none"
            style={{
              background: `linear-gradient(90deg, transparent, ${meta.secondary}55, transparent)`,
            }}
          />

          <div
            className="cp-ring-pulse absolute w-52 h-52 sm:w-80 sm:h-80 rounded-full border-4"
            style={{ borderColor: meta.secondary }}
          />

          <div className="cp-stinger-zoom relative z-10 text-center max-w-xl w-full flex flex-col items-center">
            {banner.occasion === 'wicket' ? (
              <WicketStumpsGraphic />
            ) : (
              <div
                className="font-black italic leading-[1.05] tracking-tighter select-none px-8 py-2 overflow-visible"
                style={{
                  fontSize:
                    meta.numeral.length > 2
                      ? 'clamp(4rem, 14vw, 8.5rem)'
                      : 'clamp(6rem, 20vw, 12.5rem)',
                  backgroundImage: `linear-gradient(180deg, #FFFFFF 20%, ${meta.secondary} 68%, ${meta.primary} 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: `drop-shadow(0 10px 30px ${meta.primary})`,
                }}
              >
                {meta.numeral}
              </div>
            )}

            <div
              className="cp-ribbon-slide mt-1 sm:mt-2 px-6 sm:px-10 py-2.5 sm:py-3.5 rounded-xl border-2 shadow-2xl inline-flex flex-col items-center"
              style={{
                background: `linear-gradient(135deg, ${meta.primary}, ${meta.secondary})`,
                borderColor: '#FFFFFF',
                boxShadow: `0 14px 40px -6px ${meta.primary}`,
              }}
            >
              <span className="text-2xl sm:text-5xl font-black italic tracking-wider text-white uppercase leading-none">
                {meta.title}
              </span>
              <span className="text-[10px] sm:text-xs font-extrabold tracking-[0.28em] text-white/95 uppercase mt-1">
                {subtitleText}
              </span>
            </div>
          </div>
        </div>
      )}

      <canvas ref={canvasRef} className="relative z-20 w-full h-full block" />
    </div>
  );
}
