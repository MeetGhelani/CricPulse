import React, { Suspense } from 'react';
import { getMatchByIdOrPublicId } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { ScorerClient } from './ScorerClient';

async function ScorerLoader({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = await getMatchByIdOrPublicId(matchId);
  const state = match ? recomputeMatchState(match) : null;
  return <ScorerClient matchId={matchId} initialMatch={match} initialState={state} />;
}

export default function LiveScorerPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex items-center justify-center">
          Loading...
        </div>
      }
    >
      <ScorerLoader params={params} />
    </Suspense>
  );
}

