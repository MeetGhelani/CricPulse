import React, { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/AppShell';
import { ThemeProvider } from '@/components/ThemeProvider';
import { THEME_OPTIONS, THEME_STORAGE_KEY } from '@/lib/theme/themes';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'CricPulse — Cricket Match Scoring & Management Platform',
  description:
    'Configurable cricket scoring engine, live realtime scoreboards, offline-resilient PWA, and tournament management.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#2563EB',
  width: 'device-width',
  initialScale: 1,
};

const themeInitScript = `
(function(){
  try {
    var themes = ${JSON.stringify(THEME_OPTIONS.map((t) => ({ id: t.id, mode: t.mode, vars: t.vars })))};
    var pref = localStorage.getItem('${THEME_STORAGE_KEY}') || 'classic-sport';
    var id = pref === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight-arena' : 'classic-sport') : pref;
    var found = themes.find(function(t){ return t.id === id; }) || themes[0];
    var root = document.documentElement;
    root.setAttribute('data-theme', found.id);
    root.setAttribute('data-mode', found.mode);
    Object.keys(found.vars).forEach(function(k){ root.style.setProperty(k, found.vars[k]); });
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full">
        <ThemeProvider>
          <Suspense fallback={<div className="min-h-screen bg-[var(--cp-bg)]" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
