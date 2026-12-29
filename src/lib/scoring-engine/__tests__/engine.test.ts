import { describe, expect, it } from 'vitest';
import {
  computeInningsState,
  formatOvers,
  recomputeMatchState,
  validateBowlerSelection,
} from '../engine';
import { createBaseConfig, DEFAULT_PRESETS } from '@/lib/presets/default-presets';
import type { DeliveryEvent, MatchPlayer, MatchRecord } from '@/types/cricket';

function makePlayers(prefix: string, count: number): MatchPlayer[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-p${i + 1}`,
    side: prefix === 'a' ? 'A' : 'B',
    name: `${prefix.toUpperCase()} Player ${i + 1}`,
    jerseyNumber: i + 1,
    isPlayingXI: true,
    isSubstitute: false,
    isCaptain: i === 0,
    isWicketkeeper: i === 1,
  }));
}

function makeMatch(overrides: Partial<MatchRecord> = {}): MatchRecord {
  const config = createBaseConfig({ oversPerInnings: 2, ballsPerOver: 6, playersPerTeam: 4 });
  return {
    id: 'm-1',
    publicId: 'PUB-1',
    name: 'Test Match',
    category: 'friendly',
    ballType: 'leather',
    status: 'live',
    tossWinnerSide: 'A',
    tossDecision: 'bat',
    currentInnings: 1,
    config,
    teams: {
      A: { id: 'ta', side: 'A', name: 'Alpha', shortName: 'ALP', players: makePlayers('a', 4) },
      B: { id: 'tb', side: 'B', name: 'Beta', shortName: 'BET', players: makePlayers('b', 4) },
    },
    deliveries: [],
    events: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeDelivery(partial: Partial<DeliveryEvent>): DeliveryEvent {
  return {
    id: `del-${partial.sequenceNo ?? 1}`,
    idempotencyKey: `idem-${partial.sequenceNo ?? 1}`,
    matchId: 'm-1',
    inningsNumber: 1,
    sequenceNo: 1,
    strikerId: 'a-p1',
    nonStrikerId: 'a-p2',
    bowlerId: 'b-p1',
    runsOffBat: 0,
    extraType: null,
    extraRuns: 0,
    clientTimestamp: new Date().toISOString(),
    ...partial,
  };
}

describe('Scoring Engine', () => {
  it('formats overs correctly for 6-ball and 5-ball overs', () => {
    expect(formatOvers(0, 6)).toBe('0.0');
    expect(formatOvers(5, 6)).toBe('0.5');
    expect(formatOvers(6, 6)).toBe('1.0');
    expect(formatOvers(5, 5)).toBe('1.0');
    expect(formatOvers(7, 5)).toBe('1.2');
  });

  it('rotates strike on odd runs and at end of over, but not on boundaries', () => {
    const match = makeMatch({
      deliveries: [
        makeDelivery({ sequenceNo: 1, strikerId: 'a-p1', nonStrikerId: 'a-p2', runsOffBat: 1 }),
        makeDelivery({ sequenceNo: 2, strikerId: 'a-p2', nonStrikerId: 'a-p1', runsOffBat: 4, isBoundaryFour: true }),
        makeDelivery({ sequenceNo: 3, strikerId: 'a-p2', nonStrikerId: 'a-p1', runsOffBat: 0 }),
        makeDelivery({ sequenceNo: 4, strikerId: 'a-p2', nonStrikerId: 'a-p1', runsOffBat: 2 }),
        makeDelivery({ sequenceNo: 5, strikerId: 'a-p2', nonStrikerId: 'a-p1', runsOffBat: 6, isBoundarySix: true }),
        makeDelivery({ sequenceNo: 6, strikerId: 'a-p2', nonStrikerId: 'a-p1', runsOffBat: 0 }),
      ],
    });

    const state = recomputeMatchState(match);
    const inn = state.innings[1];

    expect(inn.totalRuns).toBe(13);
    expect(inn.oversDisplay).toBe('1.0');
    expect(inn.needsNewBowler).toBe(true);
    // After ball 6, a-p2 was striker; end of over rotates strike back to a-p1
    expect(inn.strikerId).toBe('a-p1');
    expect(inn.nonStrikerId).toBe('a-p2');
    expect(inn.batters['a-p1'].runs).toBe(1);
    expect(inn.batters['a-p2'].runs).toBe(12);
    expect(inn.batters['a-p2'].fours).toBe(1);
    expect(inn.batters['a-p2'].sixes).toBe(1);
  });

  it('handles wides, no-balls, free hits, and byes accurately', () => {
    const match = makeMatch({
      deliveries: [
        makeDelivery({ sequenceNo: 1, extraType: 'wide', extraRuns: 1 }),
        makeDelivery({ sequenceNo: 2, extraType: 'no_ball', extraRuns: 1, runsOffBat: 2 }),
        makeDelivery({ sequenceNo: 3, extraType: 'bye', extraRuns: 1 }),
      ],
    });

    const state = recomputeMatchState(match);
    const inn = state.innings[1];

    expect(inn.totalRuns).toBe(5);
    expect(inn.legalBalls).toBe(1); // Only bye is legal
    expect(inn.extras.wides).toBe(1);
    expect(inn.extras.noBalls).toBe(1);
    expect(inn.extras.byes).toBe(1);
    expect(inn.bowlers['b-p1'].runsConceded).toBe(4); // Bye not charged to bowler
    expect(inn.isFreeHit).toBe(false); // Free hit consumed on ball 3
  });

  it('supports voiding a delivery (undo / correction) and recalculates cleanly', () => {
    const match = makeMatch({
      deliveries: [
        makeDelivery({ sequenceNo: 1, runsOffBat: 4, isBoundaryFour: true }),
        makeDelivery({ sequenceNo: 2, runsOffBat: 6, isBoundarySix: true, isVoided: true, correctionReason: 'Wrong click' }),
      ],
    });

    const state = recomputeMatchState(match);
    const inn = state.innings[1];
    expect(inn.totalRuns).toBe(4);
    expect(inn.legalBalls).toBe(1);
    expect(inn.batters['a-p1'].sixes).toBe(0);
  });

  it('supports The Hundred (5 balls per over) and Box Cricket (last man batting)', () => {
    const boxPreset = DEFAULT_PRESETS.find((p) => p.id === 'preset-box')!;
    const match = makeMatch({
      config: { ...boxPreset.config, playersPerTeam: 3, oversPerInnings: 2, ballsPerOver: 5 },
      teams: {
        A: { id: 'ta', side: 'A', name: 'Box A', shortName: 'BXA', players: makePlayers('a', 3) },
        B: { id: 'tb', side: 'B', name: 'Box B', shortName: 'BXB', players: makePlayers('b', 3) },
      },
      deliveries: [
        makeDelivery({
          sequenceNo: 1,
          strikerId: 'a-p1',
          nonStrikerId: 'a-p2',
          wicket: { dismissalType: 'bowled', dismissedPlayerId: 'a-p1', incomingBatterId: 'a-p3' },
        }),
        makeDelivery({
          sequenceNo: 2,
          strikerId: 'a-p3',
          nonStrikerId: 'a-p2',
          wicket: { dismissalType: 'caught', dismissedPlayerId: 'a-p3', fielderId: 'b-p2' },
        }),
      ],
    });

    const state = recomputeMatchState(match);
    const inn = state.innings[1];
    // With 3 players and lastManBatting=true, 2 wickets down is NOT all out yet!
    expect(inn.totalWickets).toBe(2);
    expect(inn.isCompleted).toBe(false);
  });

  it('calculates second innings chase and match winner', () => {
    const match = makeMatch({
      config: createBaseConfig({ oversPerInnings: 1, ballsPerOver: 2, playersPerTeam: 3 }),
      teams: {
        A: { id: 'ta', side: 'A', name: 'Alpha', shortName: 'ALP', players: makePlayers('a', 3) },
        B: { id: 'tb', side: 'B', name: 'Beta', shortName: 'BET', players: makePlayers('b', 3) },
      },
      deliveries: [
        makeDelivery({ sequenceNo: 1, inningsNumber: 1, strikerId: 'a-p1', nonStrikerId: 'a-p2', bowlerId: 'b-p1', runsOffBat: 4 }),
        makeDelivery({ sequenceNo: 2, inningsNumber: 1, strikerId: 'a-p1', nonStrikerId: 'a-p2', bowlerId: 'b-p1', runsOffBat: 2 }),
        makeDelivery({ sequenceNo: 3, inningsNumber: 2, strikerId: 'b-p1', nonStrikerId: 'b-p2', bowlerId: 'a-p1', runsOffBat: 6, isBoundarySix: true }),
        makeDelivery({ sequenceNo: 4, inningsNumber: 2, strikerId: 'b-p1', nonStrikerId: 'b-p2', bowlerId: 'a-p1', runsOffBat: 1 }),
      ],
    });

    const state = recomputeMatchState(match);
    expect(state.status).toBe('completed');
    expect(state.winnerSide).toBe('B');
    expect(state.resultSummary).toContain('Beta won by');
  });

  it('validates bowler consecutive over and max overs restrictions', () => {
    const config = createBaseConfig({
      ballsPerOver: 6,
      bowling: {
        maxOversPerBowler: 1,
        maxConsecutiveOvers: 1,
        freeHitOnNoBall: true,
        wideCountsAsBall: false,
        noBallCountsAsBall: false,
        reballOnWide: true,
        reballOnNoBall: true,
      },
    });
    const deliveries = Array.from({ length: 6 }, (_, i) =>
      makeDelivery({ sequenceNo: i + 1, bowlerId: 'b-p1', runsOffBat: 0 })
    );
    const inn = computeInningsState(
      1,
      'A',
      'B',
      deliveries,
      config,
      makePlayers('a', 4),
      makePlayers('b', 4),
      null
    );
    const check = validateBowlerSelection(inn, 'b-p1', config);
    expect(check.valid).toBe(false);
    expect(inn.bowlers['b-p1'].maidens).toBe(1);
  });

  it('ends as Match Tied when allowSuperOver is false', () => {
    const config = createBaseConfig({
      oversPerInnings: 1,
      ballsPerOver: 2,
      allowSuperOver: false,
    });
    const match: MatchRecord = {
      id: 'm-tie',
      publicId: 'M-TIE',
      name: 'Tie Match',
      category: 'custom',
      ballType: 'tennis',
      status: 'live',
      currentInnings: 1,
      tossWinnerSide: 'A',
      tossDecision: 'bat',
      config,
      teams: {
        A: { id: 'ta', side: 'A', name: 'Team A', shortName: 'TMA', players: makePlayers('a', 4) },
        B: { id: 'tb', side: 'B', name: 'Team B', shortName: 'TMB', players: makePlayers('b', 4) },
      },
      deliveries: [
        makeDelivery({ inningsNumber: 1, sequenceNo: 1, runsOffBat: 4 }),
        makeDelivery({ inningsNumber: 1, sequenceNo: 2, runsOffBat: 0 }),
        makeDelivery({ inningsNumber: 2, sequenceNo: 3, strikerId: 'b-p1', nonStrikerId: 'b-p2', bowlerId: 'a-p1', runsOffBat: 2 }),
        makeDelivery({ inningsNumber: 2, sequenceNo: 4, strikerId: 'b-p1', nonStrikerId: 'b-p2', bowlerId: 'a-p1', runsOffBat: 2 }),
      ],
      events: [],
      createdAt: '',
      updatedAt: '',
    };
    const st = recomputeMatchState(match);
    expect(st.status).toBe('completed');
    expect(st.resultSummary).toBe('Match Tied');
    expect(st.winnerSide).toBeNull();
  });

  it('triggers Super Over on tie when allowSuperOver is true and resolves winner', () => {
    const config = createBaseConfig({
      oversPerInnings: 1,
      ballsPerOver: 2,
      allowSuperOver: true,
    });
    const baseMatch: MatchRecord = {
      id: 'm-so',
      publicId: 'M-SO',
      name: 'SO Match',
      category: 'custom',
      ballType: 'tennis',
      status: 'live',
      currentInnings: 1,
      tossWinnerSide: 'A',
      tossDecision: 'bat',
      config,
      teams: {
        A: { id: 'ta', side: 'A', name: 'Team A', shortName: 'TMA', players: makePlayers('a', 4) },
        B: { id: 'tb', side: 'B', name: 'Team B', shortName: 'TMB', players: makePlayers('b', 4) },
      },
      deliveries: [
        makeDelivery({ inningsNumber: 1, sequenceNo: 1, runsOffBat: 4 }),
        makeDelivery({ inningsNumber: 1, sequenceNo: 2, runsOffBat: 0 }),
        makeDelivery({ inningsNumber: 2, sequenceNo: 3, strikerId: 'b-p1', nonStrikerId: 'b-p2', bowlerId: 'a-p1', runsOffBat: 2 }),
        makeDelivery({ inningsNumber: 2, sequenceNo: 4, strikerId: 'b-p1', nonStrikerId: 'b-p2', bowlerId: 'a-p1', runsOffBat: 2 }),
      ],
      events: [],
      createdAt: '',
      updatedAt: '',
    };

    const tiedState = recomputeMatchState(baseMatch);
    expect(tiedState.status).toBe('innings_break');
    expect(tiedState.resultSummary).toBe('Match Tied — Super Over!');

    // Super Over: Team B bats 1st (2 wickets = all out in Super Over)
    const withSo: MatchRecord = {
      ...baseMatch,
      deliveries: [
        ...baseMatch.deliveries,
        makeDelivery({
          inningsNumber: 3,
          sequenceNo: 5,
          strikerId: 'b-p1',
          nonStrikerId: 'b-p2',
          bowlerId: 'a-p1',
          runsOffBat: 6,
          isBoundarySix: true,
        }),
        makeDelivery({
          inningsNumber: 3,
          sequenceNo: 6,
          strikerId: 'b-p1',
          nonStrikerId: 'b-p2',
          bowlerId: 'a-p1',
          runsOffBat: 0,
        }),
        makeDelivery({
          inningsNumber: 4,
          sequenceNo: 7,
          strikerId: 'a-p1',
          nonStrikerId: 'a-p2',
          bowlerId: 'b-p1',
          runsOffBat: 4,
          isBoundaryFour: true,
        }),
        makeDelivery({
          inningsNumber: 4,
          sequenceNo: 8,
          strikerId: 'a-p1',
          nonStrikerId: 'a-p2',
          bowlerId: 'b-p1',
          runsOffBat: 4,
          isBoundaryFour: true,
        }),
      ],
    };
    const finalSo = recomputeMatchState(withSo);
    expect(finalSo.innings[3].isSuperOver).toBe(true);
    expect(finalSo.innings[4].targetRuns).toBe(7);
    expect(finalSo.status).toBe('completed');
    expect(finalSo.winnerSide).toBe('A');
    expect(finalSo.resultSummary).toBe('Team A won in Super Over!');
  });

  it('respects custom batting target overrides in config.customTargets', () => {
    const config = createBaseConfig({
      oversPerInnings: 2,
      ballsPerOver: 6,
      customTargets: { 2: 5 },
    });
    const match: MatchRecord = {
      id: 'm-ct',
      publicId: 'M-CT',
      name: 'Custom Target Match',
      category: 'custom',
      ballType: 'tennis',
      status: 'live',
      currentInnings: 1,
      tossWinnerSide: 'A',
      tossDecision: 'bat',
      config,
      teams: {
        A: { id: 'ta', side: 'A', name: 'Team A', shortName: 'TMA', players: makePlayers('a', 4) },
        B: { id: 'tb', side: 'B', name: 'Team B', shortName: 'TMB', players: makePlayers('b', 4) },
      },
      deliveries: [
        ...Array.from({ length: 12 }, (_, i) =>
          makeDelivery({ inningsNumber: 1, sequenceNo: i + 1, runsOffBat: 1 })
        ),
        makeDelivery({
          inningsNumber: 2,
          sequenceNo: 13,
          strikerId: 'b-p1',
          nonStrikerId: 'b-p2',
          bowlerId: 'a-p1',
          runsOffBat: 6,
          isBoundarySix: true,
        }),
      ],
      events: [],
      createdAt: '',
      updatedAt: '',
    };
    const st = recomputeMatchState(match);
    expect(st.innings[2].targetRuns).toBe(5);
    expect(st.status).toBe('completed');
    expect(st.winnerSide).toBe('B');
  });
});
