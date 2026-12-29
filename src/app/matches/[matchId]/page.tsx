import React, { Suspense } from 'react';
import { getMatchByIdOrPublicId } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { PublicMatchClient } from './PublicMatchClient';

async function MatchLoader({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = await getMatchByIdOrPublicId(matchId);
  const state = match ? recomputeMatchState(match) : null;
  return <PublicMatchClient matchId={matchId} initialMatch={match} initialState={state} />;
}

export default function PublicMatchPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading live scoreboard...</div>
      }
    >
      <MatchLoader params={params} />
    </Suspense>
  );
}

