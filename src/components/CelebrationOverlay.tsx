'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { DeliveryEvent } from '@/types/cricket';
import { playFourSound, playSixSound, playWicketSound } from '@/lib/audio/sound-engine';

type Occasion = 'four' | 'six' | 'wicket';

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

const OCCASION_META: Record<
  Occasion,
  { label: string; sub: string; bg: string; border: string; colors: string[]; duration: number }
> = {
  four: {
    label: 'FOUR!',
    sub: 'Boundary',
    bg: '#FF6B00',
    border: '#FFFFFF',
    colors: ['#FF6B00', '#C218FF', '#FFFFFF', '#FBBF24'],
    duration: 1800,
  },
  six: {
    label: 'SIX!',
    sub: 'Maximum',
    bg: '#6A00FF',
    border: '#C218FF',
    colors: ['#6A00FF', '#C218FF', '#FF6B00', '#FFFFFF'],
    duration: 2400,
  },
  wicket: {
    label: 'WICKET!',
    sub: 'Out',
    bg: '#DC2626',
    border: '#FF6B00',
    colors: ['#DC2626', '#FF6B00', '#FBBF24', '#FFFFFF'],
    duration: 2100,
  },
};

export function CelebrationOverlay({ deliveries }: { deliveries: DeliveryEvent[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);
  const lastSeqRef = useRef<number>(0);

  const [banner, setBanner] = useState<Occasion | null>(null);

  const runParticles = (occasion: Occasion) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);

    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const meta = OCCASION_META[occasion];
    const particles: Particle[] = [];

    const spawnBurst = (ox: number, oy: number, count: number, angleMin: number, angleMax: number, speedMax: number) => {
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
          gravity: occasion === 'wicket' ? 0.22 : 0.18,
          shape: Math.random() > 0.35 ? 'rect' : 'circle',
        });
      }
    };

    if (occasion === 'four') {
      spawnBurst(0, h * 0.72, 42, -Math.PI * 0.42, -Math.PI * 0.1, 11);
      spawnBurst(w, h * 0.72, 42, -Math.PI * 0.9, -Math.PI * 0.58, 11);
    } else if (occasion === 'six') {
      spawnBurst(w * 0.15, h, 55, -Math.PI * 0.65, -Math.PI * 0.28, 14);
      spawnBurst(w * 0.85, h, 55, -Math.PI * 0.72, -Math.PI * 0.35, 14);
      spawnBurst(w * 0.5, h * 0.35, 45, 0, Math.PI * 2, 9);
    } else {
      spawnBurst(w * 0.5, h * 0.18, 70, 0, Math.PI * 2, 10);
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
    setBanner(occasion);
    timerRef.current = setTimeout(() => {
      setBanner(null);
    }, meta.duration);
  };

  useEffect(() => {
    const active = deliveries
      .filter((d) => !d.isVoided && !d.isDeadBall)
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

    lastSeqRef.current = latest.sequenceNo;

    let occasion: Occasion | null = null;
    if (latest.wicket && !latest.wicket.isRetiredHurt && latest.wicket.dismissalType !== 'retired_hurt') {
      occasion = 'wicket';
    } else if (latest.isBoundarySix) {
      occasion = 'six';
    } else if (latest.isBoundaryFour) {
      occasion = 'four';
    }

    if (!occasion) return;

    if (occasion === 'six') playSixSound();
    else if (occasion === 'four') playFourSound();
    else playWicketSound();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) {
      runParticles(occasion);
    }
  }, [deliveries]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const meta = banner ? OCCASION_META[banner] : null;

  return (
    <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {meta && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 px-6 py-3 rounded-2xl shadow-2xl border-2 text-white text-center animate-bounce"
          style={{ backgroundColor: meta.bg, borderColor: meta.border }}
        >
          <div className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
            {meta.label}
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest opacity-90 mt-1">
            {meta.sub}
          </div>
        </div>
      )}
    </div>
  );
}
