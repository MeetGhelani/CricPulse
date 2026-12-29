import React, { Suspense } from 'react';
import { listMatches, listTournaments } from '@/lib/server/store';
import { StatsClient } from '@/components/StatsClient';

async function StatsContent() {
  const [matches, tournaments] = await Promise.all([listMatches(), listTournaments()]);
  return <StatsClient matches={matches} tournaments={tournaments} />;
}

export default function StatsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading statistics...</div>
      }
    >
      <StatsContent />
    </Suspense>
  );
}
