import { describe, expect, it } from 'vitest';
import { recomputeMatchState } from '../engine';
import {
  applyRoundingPolicy,
  validateDoubleTroubleNomination,
} from '../double-trouble';
import {
  createBaseConfig,
  createDefaultDoubleTroubleConfig,
} from '@/lib/presets/default-presets';
import type {
  DeliveryEvent,
  DoubleTroubleConfig,
  DoubleTroubleNomination,
  MatchPlayer,
  MatchRecord,
} from '@/types/cricket';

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

function makeDelivery(partial: Partial<DeliveryEvent>): DeliveryEvent {
  return {
    id: `del-${partial.sequenceNo ?? 1}`,
    idempotencyKey: `idem-${partial.sequenceNo ?? 1}`,
    matchId: 'm-dt',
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

function makeMatch(
  dtOverrides: Partial<DoubleTroubleConfig> = {},
  deliveries: DeliveryEvent[] = [],
  nominations: DoubleTroubleNomination[] = []
): MatchRecord {
  const dt = createDefaultDoubleTroubleConfig({
    enabled: true,
    eligibleOverStart: 1,
    eligibleOverEnd: 2,
    nominationOver: 1,
    ...dtOverrides,
  });
  const config = createBaseConfig({
    oversPerInnings: 2,
    ballsPerOver: 6,
    playersPerTeam: 6,
    doubleTrouble: dt,
  });

  return {
    id: 'm-dt',
    publicId: 'PUB-DT',
    name: 'DT Match',
    category: 'turf',
    ballType: 'tennis',
    status: 'live',
    tossWinnerSide: 'A',
    tossDecision: 'bat',
    currentInnings: 1,
    config,
    teams: {
      A: { id: 'ta', side: 'A', name: 'Alpha', shortName: 'ALP', players: makePlayers('a', 6) },
      B: { id: 'tb', side: 'B', name: 'Beta', shortName: 'BET', players: makePlayers('b', 6) },
    },
    deliveries,
    events: [],
    doubleTroubleNominations: nominations,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function makeNomination(
  overNumber: number,
  dtConfig: DoubleTroubleConfig
): DoubleTroubleNomination {
  return {
    id: `nom-${overNumber}`,
    idempotencyKey: `idem-nom-${overNumber}`,
    matchId: 'm-dt',
    inningsNumber: 1,
    overNumber,
    battingSide: 'A',
    bowlingSide: 'B',
    selectedBowlerId: 'b-p1',
    bowlerSelectionAuthority: dtConfig.bowlerSelectionAuthority,
    nominatedAt: new Date().toISOString(),
    configSnapshot: dtConfig,
  };
}

describe('Double Trouble Over with Wicket Penalty', () => {
  it('leaves existing scoring unchanged when disabled', () => {
    const deliveries = Array.from({ length: 6 }, (_, i) =>
      makeDelivery({ sequenceNo: i + 1, runsOffBat: 2 })
    );
    const match = makeMatch({ enabled: false }, deliveries, []);
    const state = recomputeMatchState(match);
    expect(state.innings[1].totalRuns).toBe(12);
    expect(state.innings[1].doubleTroubleAdjustment).toBe(0);
  });

  it('calculates successful Double Trouble Over with 1 wicket penalty (14 * 2 - 5 = 23)', () => {
    // 14 runs in over 1 + 1 wicket
    const deliveries = [
      makeDelivery({ sequenceNo: 1, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({ sequenceNo: 2, runsOffBat: 6, isBoundarySix: true }),
      makeDelivery({ sequenceNo: 3, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({
        sequenceNo: 4,
        runsOffBat: 0,
        wicket: { dismissalType: 'bowled', dismissedPlayerId: 'a-p1', incomingBatterId: 'a-p3' },
      }),
      makeDelivery({ sequenceNo: 5, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 6, runsOffBat: 0 }),
    ];
    const dt = createDefaultDoubleTroubleConfig({
      enabled: true,
      eligibleOverStart: 1,
      eligibleOverEnd: 2,
      targetRuns: 10,
      wicketPenalty: {
        enabled: true,
        runsPerWicket: 5,
        maxPenaltyPerOver: null,
        applyToEveryQualifyingWicket: true,
      },
    });
    const match = makeMatch(dt, deliveries, [makeNomination(1, dt)]);
    const state = recomputeMatchState(match);
    const inn = state.innings[1];

    expect(inn.doubleTrouble?.[0].rawRuns).toBe(14);
    expect(inn.doubleTrouble?.[0].targetAchieved).toBe(true);
    expect(inn.doubleTrouble?.[0].finalContribution).toBe(23);
    expect(inn.doubleTrouble?.[0].scoreAdjustment).toBe(9);
    expect(inn.totalRuns).toBe(23); // No double-counting!
  });

  it('calculates failed Double Trouble Over with negative final contribution (8 * 0.5 - 5 = -1)', () => {
    const deliveries = [
      makeDelivery({ sequenceNo: 1, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({ sequenceNo: 2, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({
        sequenceNo: 3,
        runsOffBat: 0,
        wicket: { dismissalType: 'caught', dismissedPlayerId: 'a-p1', incomingBatterId: 'a-p3' },
      }),
      makeDelivery({ sequenceNo: 4, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 5, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 6, runsOffBat: 0 }),
    ];
    const dt = createDefaultDoubleTroubleConfig({
      enabled: true,
      eligibleOverStart: 1,
      eligibleOverEnd: 2,
      targetRuns: 10,
      wicketPenalty: {
        enabled: true,
        runsPerWicket: 5,
        maxPenaltyPerOver: null,
        applyToEveryQualifyingWicket: true,
      },
    });
    const match = makeMatch(dt, deliveries, [makeNomination(1, dt)]);
    const state = recomputeMatchState(match);
    expect(state.innings[1].doubleTrouble?.[0].finalContribution).toBe(-1);
    expect(state.innings[1].totalRuns).toBe(-1);
  });

  it('applies multiple wicket penalties (14 * 2 - 10 = 18) and respects wicketPenalty disabled', () => {
    const deliveries = [
      makeDelivery({ sequenceNo: 1, runsOffBat: 6, isBoundarySix: true }),
      makeDelivery({ sequenceNo: 2, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({ sequenceNo: 3, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({
        sequenceNo: 4,
        wicket: { dismissalType: 'bowled', dismissedPlayerId: 'a-p1', incomingBatterId: 'a-p3' },
      }),
      makeDelivery({
        sequenceNo: 5,
        wicket: { dismissalType: 'lbw', dismissedPlayerId: 'a-p3', incomingBatterId: 'a-p4' },
      }),
      makeDelivery({ sequenceNo: 6, runsOffBat: 0 }),
    ];

    const dtOn = createDefaultDoubleTroubleConfig({
      enabled: true,
      eligibleOverStart: 1,
      eligibleOverEnd: 2,
      wicketPenalty: { enabled: true, runsPerWicket: 5, maxPenaltyPerOver: null, applyToEveryQualifyingWicket: true },
    });
    const stateOn = recomputeMatchState(makeMatch(dtOn, deliveries, [makeNomination(1, dtOn)]));
    expect(stateOn.innings[1].totalRuns).toBe(18);

    const dtOff = createDefaultDoubleTroubleConfig({
      enabled: true,
      eligibleOverStart: 1,
      eligibleOverEnd: 2,
      wicketPenalty: { enabled: false, runsPerWicket: 5, maxPenaltyPerOver: null, applyToEveryQualifyingWicket: true },
    });
    const stateOff = recomputeMatchState(makeMatch(dtOff, deliveries, [makeNomination(1, dtOff)]));
    expect(stateOff.innings[1].totalRuns).toBe(28);
  });

  it('does not trigger wicket penalty on retired_hurt', () => {
    const deliveries = [
      makeDelivery({ sequenceNo: 1, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({ sequenceNo: 2, runsOffBat: 6, isBoundarySix: true }),
      makeDelivery({
        sequenceNo: 3,
        wicket: { dismissalType: 'retired_hurt', dismissedPlayerId: 'a-p1', isRetiredHurt: true, incomingBatterId: 'a-p3' },
      }),
      makeDelivery({ sequenceNo: 4, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 5, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 6, runsOffBat: 0 }),
    ];
    const dt = createDefaultDoubleTroubleConfig({
      enabled: true,
      eligibleOverStart: 1,
      eligibleOverEnd: 2,
      wicketPenalty: { enabled: true, runsPerWicket: 5, maxPenaltyPerOver: null, applyToEveryQualifyingWicket: true },
    });
    const state = recomputeMatchState(makeMatch(dt, deliveries, [makeNomination(1, dt)]));
    expect(state.innings[1].doubleTrouble?.[0].qualifyingWickets).toBe(0);
    expect(state.innings[1].doubleTrouble?.[0].wicketPenalty).toBe(0);
    expect(state.innings[1].totalRuns).toBe(20);
  });

  it('recalculates target, multiplier, and penalty when a wicket/delivery is voided (undo)', () => {
    const deliveries = [
      makeDelivery({ sequenceNo: 1, runsOffBat: 6, isBoundarySix: true }),
      makeDelivery({ sequenceNo: 2, runsOffBat: 4, isBoundaryFour: true }),
      makeDelivery({
        sequenceNo: 3,
        isVoided: true,
        correctionReason: 'Undo wicket',
        wicket: { dismissalType: 'bowled', dismissedPlayerId: 'a-p1', incomingBatterId: 'a-p3' },
      }),
      makeDelivery({ sequenceNo: 4, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 5, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 6, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 7, runsOffBat: 0 }),
    ];
    const dt = createDefaultDoubleTroubleConfig({
      enabled: true,
      eligibleOverStart: 1,
      eligibleOverEnd: 2,
      wicketPenalty: { enabled: true, runsPerWicket: 5, maxPenaltyPerOver: null, applyToEveryQualifyingWicket: true },
    });
    const state = recomputeMatchState(makeMatch(dt, deliveries, [makeNomination(1, dt)]));
    expect(state.innings[1].doubleTrouble?.[0].qualifyingWickets).toBe(0);
    expect(state.innings[1].totalRuns).toBe(20);
  });

  it('respects extras target policy and fractional rounding policies', () => {
    expect(applyRoundingPolicy(3.5, 'nearest')).toBe(4);
    expect(applyRoundingPolicy(3.5, 'floor')).toBe(3);
    expect(applyRoundingPolicy(3.5, 'ceil')).toBe(4);
    expect(applyRoundingPolicy(3.5, 'exact')).toBe(3.5);

    const deliveries = [
      makeDelivery({ sequenceNo: 1, runsOffBat: 6, isBoundarySix: true }),
      makeDelivery({ sequenceNo: 2, extraType: 'wide', extraRuns: 4 }), // 4 wides
      makeDelivery({ sequenceNo: 3, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 4, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 5, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 6, runsOffBat: 0 }),
      makeDelivery({ sequenceNo: 7, runsOffBat: 0 }),
    ];
    const dtNoWides = createDefaultDoubleTroubleConfig({
      enabled: true,
      eligibleOverStart: 1,
      eligibleOverEnd: 2,
      targetRuns: 10,
      countExtrasTowardTarget: { wides: false, noBalls: true, byes: true, legByes: true },
      roundingPolicy: 'floor',
    });
    const state = recomputeMatchState(makeMatch(dtNoWides, deliveries, [makeNomination(1, dtNoWides)]));
    // Target runs = 6 (wides excluded) < 10 -> failed! Raw = 10 -> 10 * 0.5 = 5
    expect(state.innings[1].doubleTrouble?.[0].targetCountingRuns).toBe(6);
    expect(state.innings[1].doubleTrouble?.[0].targetAchieved).toBe(false);
    expect(state.innings[1].totalRuns).toBe(5);
  });

  it('validates nomination eligibility and prevents duplicate nominations', () => {
    const dt = createDefaultDoubleTroubleConfig({
      enabled: true,
      oversPerInnings: 1,
      eligibleOverStart: 6,
      eligibleOverEnd: 10,
    });
    const cfg = createBaseConfig({ doubleTrouble: dt });
    const badRange = validateDoubleTroubleNomination(
      { inningsNumber: 1, overNumber: 3, selectedBowlerId: 'b-p1' },
      [],
      cfg,
      0
    );
    expect(badRange.valid).toBe(false);

    const existing = [makeNomination(6, dt)];
    const dup = validateDoubleTroubleNomination(
      { inningsNumber: 1, overNumber: 6, selectedBowlerId: 'b-p1' },
      existing,
      cfg,
      0
    );
    expect(dup.valid).toBe(false);
  });
});
