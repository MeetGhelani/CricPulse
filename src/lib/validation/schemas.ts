import { z } from 'zod';

export const dismissalTypeSchema = z.enum([
  'bowled',
  'caught',
  'lbw',
  'run_out',
  'stumped',
  'hit_wicket',
  'hit_ball_twice',
  'obstructing_field',
  'timed_out',
  'retired_out',
  'retired_hurt',
]);

export const extraTypeSchema = z.enum([
  'wide',
  'no_ball',
  'bye',
  'leg_bye',
  'penalty',
  'custom',
]);

export const doubleTroubleConfigSchema = z.object({
  enabled: z.boolean().default(false),
  mode: z.enum(['ispl_s4', 'batter_challenge', 'custom']).default('ispl_s4'),
  oversPerInnings: z.number().int().min(1).max(5).default(1),
  eligibleOverStart: z.number().int().min(1).default(6),
  eligibleOverEnd: z.number().int().min(1).default(10),
  nominationOver: z.number().int().min(1).nullable().default(5),
  targetRuns: z.number().int().min(1).max(100).default(10),
  successMultiplier: z.number().min(0.1).max(10).default(2.0),
  failureMultiplier: z.number().min(0).max(10).default(0.5),
  bowlerSelectionAuthority: z.enum(['fielding_captain', 'batting_team']).default('fielding_captain'),
  countExtrasTowardTarget: z
    .object({
      wides: z.boolean().default(true),
      noBalls: z.boolean().default(true),
      byes: z.boolean().default(true),
      legByes: z.boolean().default(true),
    })
    .default({ wides: true, noBalls: true, byes: true, legByes: true }),
  countPenaltyRunsTowardTarget: z.boolean().default(false),
  allowChangeAfterNomination: z.boolean().default(false),
  requireOverCompletionBeforeResolution: z.boolean().default(true),
  roundingPolicy: z.enum(['nearest', 'floor', 'ceil', 'exact']).default('nearest'),
  wicketPenalty: z
    .object({
      enabled: z.boolean().default(false),
      runsPerWicket: z.number().int().min(0).max(50).default(5),
      maxPenaltyPerOver: z.number().int().min(0).nullable().default(null),
      applyToEveryQualifyingWicket: z.boolean().default(true),
    })
    .default({
      enabled: false,
      runsPerWicket: 5,
      maxPenaltyPerOver: null,
      applyToEveryQualifyingWicket: true,
    }),
});

export const doubleTroubleNominationSchema = z.object({
  id: z.string().min(1),
  idempotencyKey: z.string().min(1),
  matchId: z.string().min(1),
  inningsNumber: z.number().int().min(1).max(4),
  overNumber: z.number().int().min(1),
  battingSide: z.enum(['A', 'B']),
  bowlingSide: z.enum(['A', 'B']),
  selectedBowlerId: z.string().min(1),
  bowlerSelectionAuthority: z.enum(['fielding_captain', 'batting_team']),
  nominatedAt: z.string(),
  deviceId: z.string().optional(),
  configSnapshot: doubleTroubleConfigSchema,
});

export const matchConfigSchema = z.object({
  formatLabel: z.string().default(''),
  category: z.string().default('friendly'),
  ballType: z.enum(['leather', 'tennis', 'soft_tennis', 'tape_ball', 'rubber', 'custom']).default('leather'),
  playersPerTeam: z.number().int().min(2).max(20).default(11),
  inningsPerTeam: z.number().int().min(1).max(2).default(1),
  oversPerInnings: z.number().int().min(1).max(500).nullable(),
  ballsPerOver: z.number().int().min(1).max(12).default(6),
  inningsDurationMinutes: z.number().int().min(5).max(600).nullable().default(null),
  allowFollowOn: z.boolean().default(false),
  followOnDeficit: z.number().int().min(1).default(200),
  allowDeclaration: z.boolean().default(false),
  allowSuperOver: z.boolean().default(true),
  enabledDismissals: z.array(dismissalTypeSchema).min(1),
  batting: z.object({
    allowRetiredHurt: z.boolean().default(true),
    allowRetiredOut: z.boolean().default(true),
    lastManBatting: z.boolean().default(false),
    allowRunner: z.boolean().default(true),
    allowBatterSubstitution: z.boolean().default(false),
    maxBallsPerBatter: z.number().int().min(1).nullable().default(null),
  }),
  bowling: z.object({
    maxOversPerBowler: z.number().int().min(1).nullable().default(null),
    maxConsecutiveOvers: z.number().int().min(1).nullable().default(1),
    freeHitOnNoBall: z.boolean().default(true),
    wideCountsAsBall: z.boolean().default(false),
    noBallCountsAsBall: z.boolean().default(false),
    reballOnWide: z.boolean().default(true),
    reballOnNoBall: z.boolean().default(true),
  }),
  extras: z.object({
    wideRuns: z.number().int().min(0).max(10).default(1),
    noBallRuns: z.number().int().min(0).max(10).default(1),
    allowByes: z.boolean().default(true),
    allowLegByes: z.boolean().default(true),
    penaltyRuns: z.number().int().min(0).max(20).default(5),
    allowOverthrows: z.boolean().default(true),
    boundaryFourRuns: z.number().int().min(1).max(12).default(4),
    boundarySixRuns: z.number().int().min(1).max(12).default(6),
    allowDeadBall: z.boolean().default(true),
    customExtraLabel: z.string().optional(),
    customExtraRuns: z.number().int().min(0).max(20).optional(),
  }),
  groundRules: z.object({
    oneTipOneHand: z.boolean().default(false),
    directCatchOut: z.boolean().default(true),
    roofContactRule: z.enum(['none', 'dead_ball', 'runs', 'out']).default('none'),
    roofContactRuns: z.number().int().min(0).max(12).default(0),
    sideWallScoring: z.boolean().default(false),
    sideWallRuns: z.number().int().min(0).max(12).default(1),
    restrictedHittingZones: z.array(z.string()).default([]),
    runningBetweenWickets: z.boolean().default(true),
    lastPlayerBatting: z.boolean().default(false),
    customRulesNotes: z.string().default(''),
  }),
  doubleTrouble: doubleTroubleConfigSchema.optional(),
});

export const deliveryInputSchema = z.object({
  id: z.string().min(1),
  idempotencyKey: z.string().min(1),
  matchId: z.string().min(1),
  inningsNumber: z.number().int().min(1).max(4),
  sequenceNo: z.number().int().min(1),
  strikerId: z.string().min(1),
  nonStrikerId: z.string().min(1),
  bowlerId: z.string().min(1),
  runsOffBat: z.number().int().min(0).max(20),
  extraType: extraTypeSchema.nullable(),
  extraRuns: z.number().int().min(0).max(20),
  isBoundaryFour: z.boolean().optional(),
  isBoundarySix: z.boolean().optional(),
  isDeadBall: z.boolean().optional(),
  wicket: z
    .object({
      dismissalType: dismissalTypeSchema,
      dismissedPlayerId: z.string().min(1),
      bowlerId: z.string().optional(),
      fielderId: z.string().optional(),
      additionalRuns: z.number().int().min(0).max(10).optional(),
      isRetiredHurt: z.boolean().optional(),
      incomingBatterId: z.string().optional(),
    })
    .nullable()
    .optional(),
  groundRuleEvent: z.string().nullable().optional(),
  commentary: z.string().optional(),
  isVoided: z.boolean().optional(),
  correctedById: z.string().optional(),
  correctionReason: z.string().optional(),
  clientTimestamp: z.string(),
});

export const createMatchSchema = z.object({
  name: z.string().min(2, 'Match name is required'),
  formatLabel: z.string().optional(),
  category: z.string().default('friendly'),
  description: z.string().optional(),
  venueName: z.string().optional(),
  tournamentId: z.string().optional(),
  scheduledAt: z.string().optional(),
  tossWinnerSide: z.enum(['A', 'B']).default('A'),
  tossDecision: z.enum(['bat', 'bowl']).default('bat'),
  config: matchConfigSchema,
  teamA: z.object({
    teamId: z.string().optional(),
    name: z.string().min(1),
    shortName: z.string().min(1).max(6),
    logoUrl: z.string().optional(),
    players: z.array(
      z.object({
        id: z.string().optional(),
        playerId: z.string().optional(),
        name: z.string().min(1),
        jerseyNumber: z.number().int().nullable().optional(),
        battingStyle: z.string().optional(),
        bowlingStyle: z.string().optional(),
        playingRole: z.string().optional(),
        isPlayingXI: z.boolean().default(true),
        isSubstitute: z.boolean().default(false),
        isCaptain: z.boolean().default(false),
        isWicketkeeper: z.boolean().default(false),
      })
    ).min(2),
  }),
  teamB: z.object({
    teamId: z.string().optional(),
    name: z.string().min(1),
    shortName: z.string().min(1).max(6),
    logoUrl: z.string().optional(),
    players: z.array(
      z.object({
        id: z.string().optional(),
        playerId: z.string().optional(),
        name: z.string().min(1),
        jerseyNumber: z.number().int().nullable().optional(),
        battingStyle: z.string().optional(),
        bowlingStyle: z.string().optional(),
        playingRole: z.string().optional(),
        isPlayingXI: z.boolean().default(true),
        isSubstitute: z.boolean().default(false),
        isCaptain: z.boolean().default(false),
        isWicketkeeper: z.boolean().default(false),
      })
    ).min(2),
  }),
});
