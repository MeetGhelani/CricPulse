// ============================================================================
// CRICKET MATCH SCORING & MANAGEMENT PLATFORM — CORE TYPES
// Pure TypeScript types (zero React/UI dependencies)
// ============================================================================

import type { TvDisplayPrefs } from '@/lib/tv-display-prefs';

export type DismissalType =
  | 'bowled'
  | 'caught'
  | 'lbw'
  | 'run_out'
  | 'stumped'
  | 'hit_wicket'
  | 'hit_ball_twice'
  | 'obstructing_field'
  | 'timed_out'
  | 'retired_out'
  | 'retired_hurt';

export type ExtraType = 'wide' | 'no_ball' | 'bye' | 'leg_bye' | 'penalty' | 'custom';

export type BallType = 'leather' | 'tennis' | 'soft_tennis' | 'tape_ball' | 'rubber' | 'custom';

export type MatchStatus = 'scheduled' | 'live' | 'innings_break' | 'completed' | 'abandoned';

export type TeamSide = 'A' | 'B';

export interface GroundRulesConfig {
  oneTipOneHand: boolean;
  directCatchOut: boolean;
  roofContactRule: 'none' | 'dead_ball' | 'runs' | 'out';
  roofContactRuns: number;
  sideWallScoring: boolean;
  sideWallRuns: number;
  restrictedHittingZones: string[];
  runningBetweenWickets: boolean;
  lastPlayerBatting: boolean;
  customRulesNotes: string;
}

export interface BattingRulesConfig {
  allowRetiredHurt: boolean;
  allowRetiredOut: boolean;
  lastManBatting: boolean;
  allowRunner: boolean;
  allowBatterSubstitution: boolean;
  maxBallsPerBatter: number | null; // null = unlimited
}

export interface BowlingRulesConfig {
  maxOversPerBowler: number | null; // null = unlimited
  maxConsecutiveOvers: number | null;
  freeHitOnNoBall: boolean;
  wideCountsAsBall: boolean;
  noBallCountsAsBall: boolean;
  reballOnWide: boolean;
  reballOnNoBall: boolean;
}

export interface ExtrasConfig {
  wideRuns: number;
  noBallRuns: number;
  allowByes: boolean;
  allowLegByes: boolean;
  penaltyRuns: number;
  allowOverthrows: boolean;
  boundaryFourRuns: number;
  boundarySixRuns: number;
  allowDeadBall: boolean;
  customExtraLabel?: string;
  customExtraRuns?: number;
}

export interface DoubleTroubleExtrasPolicy {
  wides: boolean;
  noBalls: boolean;
  byes: boolean;
  legByes: boolean;
}

export interface WicketPenaltyConfig {
  enabled: boolean;
  runsPerWicket: number;
  maxPenaltyPerOver: number | null;
  applyToEveryQualifyingWicket: boolean;
}

export interface DoubleTroubleConfig {
  enabled: boolean;
  mode: 'ispl_s4' | 'batter_challenge' | 'custom';
  oversPerInnings: number;
  eligibleOverStart: number;
  eligibleOverEnd: number;
  nominationOver: number | null;
  targetRuns: number;
  successMultiplier: number;
  failureMultiplier: number;
  bowlerSelectionAuthority: 'fielding_captain' | 'batting_team';
  countExtrasTowardTarget: DoubleTroubleExtrasPolicy;
  countPenaltyRunsTowardTarget: boolean;
  allowChangeAfterNomination: boolean;
  requireOverCompletionBeforeResolution: boolean;
  roundingPolicy: 'nearest' | 'floor' | 'ceil' | 'exact';
  wicketPenalty: WicketPenaltyConfig;
}

export interface DoubleTroubleNomination {
  id: string;
  idempotencyKey: string;
  matchId: string;
  inningsNumber: number;
  overNumber: number; // 1-indexed over number
  battingSide: TeamSide;
  bowlingSide: TeamSide;
  selectedBowlerId: string;
  bowlerSelectionAuthority: 'fielding_captain' | 'batting_team';
  nominatedAt: string;
  deviceId?: string;
  configSnapshot: DoubleTroubleConfig;
}

export interface DoubleTroubleOverResult {
  nominationId: string;
  overNumber: number;
  selectedBowlerId: string;
  selectedBowlerName: string;
  status: 'scheduled' | 'in_progress' | 'completed';
  rawRuns: number;
  targetCountingRuns: number;
  targetRuns: number;
  targetAchieved: boolean;
  multiplier: number;
  baseAdjustedRuns: number;
  qualifyingWickets: number;
  wicketPenalty: number;
  finalContribution: number;
  scoreAdjustment: number;
  roundingPolicy: DoubleTroubleConfig['roundingPolicy'];
  isProvisional: boolean;
}

export interface MatchConfig {
  formatLabel: string;
  category: string;
  ballType: BallType;
  playersPerTeam: number;
  inningsPerTeam: number;
  oversPerInnings: number | null; // null = unlimited overs
  ballsPerOver: number;
  inningsDurationMinutes: number | null;
  allowFollowOn: boolean;
  followOnDeficit: number;
  allowDeclaration: boolean;
  allowSuperOver: boolean;
  enabledDismissals: DismissalType[];
  batting: BattingRulesConfig;
  bowling: BowlingRulesConfig;
  extras: ExtrasConfig;
  groundRules: GroundRulesConfig;
  doubleTrouble?: DoubleTroubleConfig;
  tvDisplayPrefs?: TvDisplayPrefs;
  customTargets?: Record<number, number>;
}

export interface MatchPreset {
  id: string;
  name: string;
  category: string;
  description: string;
  isDefault: boolean;
  config: MatchConfig;
  createdAt?: string;
  updatedAt?: string;
}

export interface Player {
  id: string;
  name: string;
  photoUrl?: string;
  jerseyNumber?: number | null;
  battingStyle?: string;
  bowlingStyle?: string;
  playingRole?: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  logoUrl?: string;
  primaryColor?: string;
  players?: Array<Player & { isCaptain?: boolean; isWicketkeeper?: boolean }>;
}

export interface Venue {
  id: string;
  name: string;
  city?: string;
  country?: string;
  surfaceType?: string;
  notes?: string;
}

export interface MatchPlayer {
  id: string;
  playerId?: string;
  side: TeamSide;
  name: string;
  jerseyNumber?: number | null;
  battingStyle?: string;
  bowlingStyle?: string;
  playingRole?: string;
  isPlayingXI: boolean;
  isSubstitute: boolean;
  isCaptain: boolean;
  isWicketkeeper: boolean;
  battingPosition?: number;
}

export interface MatchTeam {
  id: string;
  teamId?: string;
  side: TeamSide;
  name: string;
  shortName: string;
  logoUrl?: string;
  players: MatchPlayer[];
}

export interface WicketInfo {
  dismissalType: DismissalType;
  dismissedPlayerId: string;
  bowlerId?: string;
  fielderId?: string;
  additionalRuns?: number;
  isRetiredHurt?: boolean;
  incomingBatterId?: string;
}

export interface DeliveryEvent {
  id: string;
  idempotencyKey: string;
  matchId: string;
  inningsNumber: number;
  sequenceNo: number;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  runsOffBat: number;
  extraType: ExtraType | null;
  extraRuns: number;
  isBoundaryFour?: boolean;
  isBoundarySix?: boolean;
  isDeadBall?: boolean;
  wicket?: WicketInfo | null;
  groundRuleEvent?: string | null;
  commentary?: string;
  isVoided?: boolean;
  correctedById?: string;
  correctionReason?: string;
  clientTimestamp: string;
}

export interface MatchEventLog {
  id: string;
  matchId: string;
  inningsNumber?: number;
  eventType: 'commentary' | 'milestone' | 'correction' | 'status_change' | 'ground_rule';
  title?: string;
  description: string;
  createdAt: string;
}

export interface BatterInningsStats {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  isRetiredHurt: boolean;
  dismissalText: string;
  battingOrder: number;
}

export interface BowlerInningsStats {
  playerId: string;
  name: string;
  legalBalls: number;
  oversDisplay: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  runs: number;
  oversDisplay: string;
  dismissedPlayerId: string;
  dismissedPlayerName: string;
  dismissalText: string;
}

export interface Partnership {
  batter1Id: string;
  batter1Name: string;
  batter2Id: string;
  batter2Name: string;
  runs: number;
  balls: number;
  batter1Runs: number;
  batter2Runs: number;
}

export interface BallSummary {
  deliveryId: string;
  label: string; // e.g. '0', '4', '6', 'W', '1wd', '2nb', '1b'
  runsTotal: number;
  isWicket: boolean;
  isBoundary: boolean;
  isLegal: boolean;
  isExtra: boolean;
}

export interface OverSummary {
  overNumber: number; // 1-indexed
  bowlerId: string;
  bowlerName: string;
  runsInOver: number;
  wicketsInOver: number;
  isMaiden: boolean;
  balls: BallSummary[];
}

export interface InningsState {
  inningsNumber: number;
  battingSide: TeamSide;
  bowlingSide: TeamSide;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  oversDisplay: string; // e.g. "12.4"
  currentRunRate: number;
  targetRuns: number | null;
  requiredRuns: number | null;
  requiredRunRate: number | null;
  ballsRemaining: number | null;
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    penalty: number;
    custom: number;
  };
  strikerId: string | null;
  nonStrikerId: string | null;
  currentBowlerId: string | null;
  lastBowlerId: string | null;
  isFreeHit: boolean;
  isCompleted: boolean;
  isDeclared: boolean;
  isSuperOver?: boolean;
  closureReason: string | null;
  needsNewBowler: boolean;
  needsNewBatter: boolean;
  incomingBatterId?: string | null;
  batters: Record<string, BatterInningsStats>;
  battingOrder: string[];
  bowlers: Record<string, BowlerInningsStats>;
  bowlingOrder: string[];
  fallOfWickets: FallOfWicket[];
  partnerships: Partnership[];
  overs: OverSummary[];
  recentBalls: BallSummary[];
  doubleTrouble?: DoubleTroubleOverResult[];
  doubleTroubleAdjustment?: number;
}

export interface MatchState {
  matchId: string;
  publicId: string;
  name: string;
  status: MatchStatus;
  currentInningsNumber: number;
  innings: Record<number, InningsState>;
  resultSummary: string | null;
  winnerSide: TeamSide | null;
  lastSequenceNo: number;
}

export interface MatchRecord {
  id: string;
  publicId: string;
  name: string;
  formatLabel?: string;
  category: string;
  description?: string;
  ballType: BallType;
  venueName?: string;
  tournamentId?: string;
  scheduledAt?: string;
  status: MatchStatus;
  tossWinnerSide?: TeamSide;
  tossDecision?: 'bat' | 'bowl';
  currentInnings: number;
  resultSummary?: string;
  winnerSide?: TeamSide;
  config: MatchConfig;
  teams: {
    A: MatchTeam;
    B: MatchTeam;
  };
  deliveries: DeliveryEvent[];
  events: MatchEventLog[];
  doubleTroubleNominations?: DoubleTroubleNomination[];
  snapshotState?: MatchState;
  createdAt: string;
  updatedAt: string;
}

export interface Tournament {
  id: string;
  name: string;
  format: 'league' | 'round_robin' | 'knockout' | 'group_knockout';
  startDate?: string;
  endDate?: string;
  venueName?: string;
  defaultPresetId?: string;
  status: 'upcoming' | 'ongoing' | 'completed';
  teamIds: string[];
  pointsForWin: number;
  pointsForTie: number;
  pointsForNoResult: number;
}

export interface TournamentFixture {
  id: string;
  tournamentId: string;
  matchId?: string;
  stage: 'group' | 'league' | 'semi_final' | 'final';
  roundNumber: number;
  teamAId: string;
  teamBId: string;
  scheduledAt?: string;
  venueName?: string;
  status: 'scheduled' | 'live' | 'completed';
}

export interface TournamentStandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  netRunRate: number;
}
