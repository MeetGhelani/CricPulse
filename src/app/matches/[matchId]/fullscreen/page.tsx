import React, { Suspense } from 'react';
import { getMatchByIdOrPublicId } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { FullscreenClient } from './FullscreenClient';

async function FullscreenLoader({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = await getMatchByIdOrPublicId(matchId);
  const state = match ? recomputeMatchState(match) : null;
  return <FullscreenClient matchId={matchId} initialMatch={match} initialState={state} />;
}

export default function FullscreenScoreboardPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#110F29] text-[#F1F1FA] flex items-center justify-center text-lg">
          Loading scoreboard...
        </div>
      }
    >
      <FullscreenLoader params={params} />
    </Suspense>
  );
}

