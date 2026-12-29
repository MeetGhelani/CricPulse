import React, { Suspense } from 'react';
import { getMatchByIdOrPublicId } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { ScorecardClient } from './ScorecardClient';

async function ScorecardLoader({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = await getMatchByIdOrPublicId(matchId);
  const state = match ? recomputeMatchState(match) : null;
  return <ScorecardClient matchId={matchId} initialMatch={match} initialState={state} />;
}

export default function ScorecardPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading scorecard...</div>}
    >
      <ScorecardLoader params={params} />
    </Suspense>
  );
}
