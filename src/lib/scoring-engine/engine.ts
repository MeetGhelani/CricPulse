import type {
  BallSummary,
  BatterInningsStats,
  BowlerInningsStats,
  DeliveryEvent,
  DoubleTroubleNomination,
  FallOfWicket,
  InningsState,
  MatchConfig,
  MatchPlayer,
  MatchRecord,
  MatchState,
  OverSummary,
  Partnership,
  TeamSide,
} from '@/types/cricket';
import { formatDismissalLabel } from './commentary';
import { computeDoubleTroubleResults } from './double-trouble';

export function formatOvers(legalBalls: number, ballsPerOver: number): string {
  const safeBpo = Math.max(1, ballsPerOver);
  const completedOvers = Math.floor(legalBalls / safeBpo);
  const ballsInCurrentOver = legalBalls % safeBpo;
  return `${completedOvers}.${ballsInCurrentOver}`;
}

export function calculateRunRate(runs: number, legalBalls: number, ballsPerOver: number): number {
  if (legalBalls <= 0) return 0;
  const overs = legalBalls / Math.max(1, ballsPerOver);
  return Number((runs / overs).toFixed(2));
}

export function isLegalDelivery(delivery: DeliveryEvent, config: MatchConfig): boolean {
  if (delivery.isDeadBall) return false;
  if (delivery.extraType === 'wide') return config.bowling.wideCountsAsBall;
  if (delivery.extraType === 'no_ball') return config.bowling.noBallCountsAsBall;
  if (delivery.extraType === 'penalty') return false;
  return true;
}

export function isSuperOverInnings(inningsNumber: number, config: MatchConfig): boolean {
  return config.inningsPerTeam === 1 && inningsNumber > 2;
}

export function getInningsSides(
  inningsNumber: number,
  tossWinnerSide: TeamSide = 'A',
  tossDecision: 'bat' | 'bowl' = 'bat',
  config?: MatchConfig
): { battingSide: TeamSide; bowlingSide: TeamSide } {
  const firstBatting: TeamSide =
    tossDecision === 'bat' ? tossWinnerSide : tossWinnerSide === 'A' ? 'B' : 'A';
  const firstBowling: TeamSide = firstBatting === 'A' ? 'B' : 'A';
  if (config && isSuperOverInnings(inningsNumber, config)) {
    const soPair = Math.floor((inningsNumber - 3) / 2);
    const flip = soPair % 2 === 0;
    const isFirstOfPair = inningsNumber % 2 === 1;
    const firstBats = flip ? firstBowling : firstBatting;
    const secondBats = firstBats === 'A' ? 'B' : 'A';
    return isFirstOfPair
      ? { battingSide: firstBats, bowlingSide: secondBats }
      : { battingSide: secondBats, bowlingSide: firstBats };
  }
  if (inningsNumber % 2 === 1) {
    return { battingSide: firstBatting, bowlingSide: firstBowling };
  }
  return { battingSide: firstBowling, bowlingSide: firstBatting };
}

function getBallLabel(delivery: DeliveryEvent): string {
  if (delivery.isDeadBall) return 'DB';
  if (delivery.wicket && !delivery.wicket.isRetiredHurt) {
    const runs = delivery.runsOffBat + (delivery.wicket.additionalRuns ?? 0);
    return runs > 0 ? `W+${runs}` : 'W';
  }
  if (delivery.extraType === 'wide') {
    return delivery.extraRuns > 1 ? `${delivery.extraRuns}wd` : 'Wd';
  }
  if (delivery.extraType === 'no_ball') {
    const total = delivery.runsOffBat + delivery.extraRuns;
    return total > 1 ? `${total}nb` : 'NB';
  }
  if (delivery.extraType === 'bye') return `${delivery.extraRuns}b`;
  if (delivery.extraType === 'leg_bye') return `${delivery.extraRuns}lb`;
  if (delivery.extraType === 'penalty') return `${delivery.extraRuns}P`;
  if (delivery.extraType === 'custom') return `${delivery.extraRuns}ex`;
  return String(delivery.runsOffBat);
}

function buildDismissalText(
  delivery: DeliveryEvent,
  playerMap: Map<string, MatchPlayer>
): string {
  const w = delivery.wicket;
  if (!w) return 'not out';
  if (w.isRetiredHurt || w.dismissalType === 'retired_hurt') return 'retired hurt';
  const bowlerName = playerMap.get(w.bowlerId ?? delivery.bowlerId)?.name ?? 'Bowler';
  const fielderName = w.fielderId ? playerMap.get(w.fielderId)?.name ?? 'Fielder' : undefined;

  switch (w.dismissalType) {
    case 'bowled':
      return `b ${bowlerName}`;
    case 'caught':
      return fielderName ? `c ${fielderName} b ${bowlerName}` : `c & b ${bowlerName}`;
    case 'lbw':
      return `lbw b ${bowlerName}`;
    case 'stumped':
      return fielderName ? `st ${fielderName} b ${bowlerName}` : `st b ${bowlerName}`;
    case 'run_out':
      return fielderName ? `run out (${fielderName})` : 'run out';
    case 'hit_wicket':
      return `hit wicket b ${bowlerName}`;
    default:
      return formatDismissalLabel(w.dismissalType);
  }
}

export function validateBowlerSelection(
  innings: InningsState,
  bowlerId: string,
  config: MatchConfig
): { valid: boolean; reason?: string } {
  if (
    config.bowling.maxConsecutiveOvers === 1 &&
    innings.lastBowlerId &&
    innings.lastBowlerId === bowlerId &&
    innings.legalBalls > 0 &&
    innings.legalBalls % config.ballsPerOver === 0
  ) {
    return { valid: false, reason: 'Same bowler cannot bowl consecutive overs.' };
  }

  const bowlerStats = innings.bowlers[bowlerId];
  if (config.bowling.maxOversPerBowler !== null && bowlerStats) {
    const completedOvers = Math.floor(bowlerStats.legalBalls / config.ballsPerOver);
    if (completedOvers >= config.bowling.maxOversPerBowler) {
      return {
        valid: false,
        reason: `Bowler has reached maximum ${config.bowling.maxOversPerBowler} overs.`,
      };
    }
  }
  return { valid: true };
}

export function computeInningsState(
  inningsNumber: number,
  battingSide: TeamSide,
  bowlingSide: TeamSide,
  deliveries: DeliveryEvent[],
  config: MatchConfig,
  battingPlayers: MatchPlayer[],
  bowlingPlayers: MatchPlayer[],
  targetRuns: number | null,
  doubleTroubleNominations: DoubleTroubleNomination[] = []
): InningsState {
  const playerMap = new Map<string, MatchPlayer>();
  for (const p of [...battingPlayers, ...bowlingPlayers]) {
    playerMap.set(p.id, p);
  }

  const batters: Record<string, BatterInningsStats> = {};
  const battingOrder: string[] = [];
  const bowlers: Record<string, BowlerInningsStats> = {};
  const bowlingOrder: string[] = [];
  const fallOfWickets: FallOfWicket[] = [];
  const partnerships: Partnership[] = [];
  const overs: OverSummary[] = [];

  const ensureBatter = (playerId: string): BatterInningsStats => {
    if (!batters[playerId]) {
      battingOrder.push(playerId);
      batters[playerId] = {
        playerId,
        name: playerMap.get(playerId)?.name ?? 'Batter',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        isRetiredHurt: false,
        dismissalText: 'not out',
        battingOrder: battingOrder.length,
      };
    }
    return batters[playerId];
  };

  const ensureBowler = (playerId: string): BowlerInningsStats => {
    if (!bowlers[playerId]) {
      bowlingOrder.push(playerId);
      bowlers[playerId] = {
        playerId,
        name: playerMap.get(playerId)?.name ?? 'Bowler',
        legalBalls: 0,
        oversDisplay: '0.0',
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
      };
    }
    return bowlers[playerId];
  };

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  const extras = {
    total: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    penalty: 0,
    custom: 0,
  };

  let strikerId: string | null = null;
  let nonStrikerId: string | null = null;
  let currentBowlerId: string | null = null;
  let lastBowlerId: string | null = null;
  let isFreeHit = false;
  let needsNewBatter = false;
  let needsNewBowler = false;
  let incomingBatterId: string | null = null;

  let currentPartnership: Partnership | null = null;
  let currentOver: OverSummary | null = null;
  let overLegalBalls = 0;

  const activeDeliveries = deliveries
    .filter((d) => d.inningsNumber === inningsNumber && !d.isVoided)
    .sort((a, b) => a.sequenceNo - b.sequenceNo);

  const recentBalls: BallSummary[] = [];

  for (const d of activeDeliveries) {
    strikerId = d.strikerId;
    nonStrikerId = d.nonStrikerId;
    currentBowlerId = d.bowlerId;
    needsNewBatter = false;
    needsNewBowler = false;
    incomingBatterId = null;

    const striker = ensureBatter(d.strikerId);
    if (d.nonStrikerId && d.nonStrikerId !== d.strikerId) {
      ensureBatter(d.nonStrikerId);
    }
    const bowler = ensureBowler(d.bowlerId);

    if (!currentPartnership && d.strikerId && d.nonStrikerId) {
      currentPartnership = {
        batter1Id: d.strikerId,
        batter1Name: playerMap.get(d.strikerId)?.name ?? 'Batter 1',
        batter2Id: d.nonStrikerId,
        batter2Name: playerMap.get(d.nonStrikerId)?.name ?? 'Batter 2',
        runs: 0,
        balls: 0,
        batter1Runs: 0,
        batter2Runs: 0,
      };
    }

    if (!currentOver) {
      currentOver = {
        overNumber: overs.length + 1,
        bowlerId: d.bowlerId,
        bowlerName: bowler.name,
        runsInOver: 0,
        wicketsInOver: 0,
        isMaiden: false,
        balls: [],
      };
      overLegalBalls = 0;
    }

    if (d.isDeadBall) {
      const deadSummary: BallSummary = {
        deliveryId: d.id,
        label: 'DB',
        runsTotal: 0,
        isWicket: false,
        isBoundary: false,
        isLegal: false,
        isExtra: false,
      };
      currentOver.balls.push(deadSummary);
      recentBalls.push(deadSummary);
      continue;
    }

    const legal = isLegalDelivery(d, config);
    const additionalWicketRuns = d.wicket?.additionalRuns ?? 0;
    const totalDeliveryRuns = d.runsOffBat + d.extraRuns + additionalWicketRuns;

    totalRuns += totalDeliveryRuns;

    // Batter stats
    if (d.extraType !== 'wide') {
      striker.balls += 1;
    }
    striker.runs += d.runsOffBat;
    if (d.isBoundaryFour || d.runsOffBat === config.extras.boundaryFourRuns) {
      striker.fours += 1;
    }
    if (d.isBoundarySix || d.runsOffBat === config.extras.boundarySixRuns) {
      striker.sixes += 1;
    }

    // Extras accounting
    if (d.extraType) {
      extras.total += d.extraRuns;
      if (d.extraType === 'wide') {
        extras.wides += d.extraRuns;
        bowler.wides += 1;
      } else if (d.extraType === 'no_ball') {
        extras.noBalls += d.extraRuns;
        bowler.noBalls += 1;
      } else if (d.extraType === 'bye') {
        extras.byes += d.extraRuns;
      } else if (d.extraType === 'leg_bye') {
        extras.legByes += d.extraRuns;
      } else if (d.extraType === 'penalty') {
        extras.penalty += d.extraRuns;
      } else if (d.extraType === 'custom') {
        extras.custom += d.extraRuns;
      }
    }

    // Bowler runs conceded (byes & leg-byes & penalty don't count against bowler)
    const bowlerConceded =
      d.extraType === 'bye' || d.extraType === 'leg_bye' || d.extraType === 'penalty'
        ? 0
        : d.runsOffBat + d.extraRuns;
    bowler.runsConceded += bowlerConceded;

    if (legal) {
      legalBalls += 1;
      overLegalBalls += 1;
      bowler.legalBalls += 1;
    }

    // Partnership update
    if (currentPartnership) {
      currentPartnership.runs += totalDeliveryRuns;
      if (legal) currentPartnership.balls += 1;
      if (d.strikerId === currentPartnership.batter1Id) {
        currentPartnership.batter1Runs += d.runsOffBat;
      } else if (d.strikerId === currentPartnership.batter2Id) {
        currentPartnership.batter2Runs += d.runsOffBat;
      }
    }

    // Free hit state for next ball
    if (d.extraType === 'no_ball' && config.bowling.freeHitOnNoBall) {
      isFreeHit = true;
    } else if (legal) {
      isFreeHit = false;
    }

    // Ball summary
    const ballSummary: BallSummary = {
      deliveryId: d.id,
      label: getBallLabel(d),
      runsTotal: totalDeliveryRuns,
      isWicket: Boolean(d.wicket && !d.wicket.isRetiredHurt),
      isBoundary: Boolean(d.isBoundaryFour || d.isBoundarySix),
      isLegal: legal,
      isExtra: Boolean(d.extraType),
    };
    currentOver.balls.push(ballSummary);
    currentOver.runsInOver += totalDeliveryRuns;
    recentBalls.push(ballSummary);

    // Strike rotation for runs scored (exclude boundary 4/6 and penalty)
    const runningRuns =
      d.isBoundaryFour || d.isBoundarySix
        ? 0
        : d.extraType === 'wide'
          ? Math.max(0, d.extraRuns - config.extras.wideRuns)
          : d.extraType === 'no_ball'
            ? d.runsOffBat + Math.max(0, d.extraRuns - config.extras.noBallRuns)
            : d.extraType === 'bye' || d.extraType === 'leg_bye'
              ? d.extraRuns
              : d.runsOffBat;

    if (runningRuns % 2 === 1 && nonStrikerId && strikerId !== nonStrikerId) {
      const temp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = temp;
    }

    // Wicket handling
    if (d.wicket) {
      const w = d.wicket;
      const dismissedBatter = ensureBatter(w.dismissedPlayerId);
      const isRetiredHurt = Boolean(w.isRetiredHurt || w.dismissalType === 'retired_hurt');

      if (isRetiredHurt) {
        dismissedBatter.isRetiredHurt = true;
        dismissedBatter.dismissalText = 'retired hurt';
      } else {
        dismissedBatter.isOut = true;
        dismissedBatter.dismissalText = buildDismissalText(d, playerMap);
        totalWickets += 1;
        currentOver.wicketsInOver += 1;

        if (
          w.dismissalType !== 'run_out' &&
          w.dismissalType !== 'retired_out' &&
          w.dismissalType !== 'timed_out' &&
          w.dismissalType !== 'obstructing_field'
        ) {
          bowler.wickets += 1;
        }

        fallOfWickets.push({
          wicketNumber: totalWickets,
          runs: totalRuns,
          oversDisplay: formatOvers(legalBalls, config.ballsPerOver),
          dismissedPlayerId: w.dismissedPlayerId,
          dismissedPlayerName: dismissedBatter.name,
          dismissalText: dismissedBatter.dismissalText,
        });
      }

      if (currentPartnership) {
        partnerships.push(currentPartnership);
        currentPartnership = null;
      }

      if (w.incomingBatterId) {
        ensureBatter(w.incomingBatterId);
        incomingBatterId = w.incomingBatterId;
        if (w.dismissedPlayerId === strikerId) {
          strikerId = w.incomingBatterId;
        } else if (w.dismissedPlayerId === nonStrikerId) {
          nonStrikerId = w.incomingBatterId;
        }
        needsNewBatter = false;
      } else {
        if (w.dismissedPlayerId === strikerId) {
          strikerId = null;
        } else if (w.dismissedPlayerId === nonStrikerId) {
          nonStrikerId = null;
        }
        needsNewBatter = true;
      }
    }

    // End of over check
    if (legal && overLegalBalls >= config.ballsPerOver) {
      currentOver.isMaiden = currentOver.runsInOver === 0;
      if (currentOver.isMaiden) {
        bowler.maidens += 1;
      }
      overs.push(currentOver);
      currentOver = null;
      overLegalBalls = 0;
      lastBowlerId = d.bowlerId;
      needsNewBowler = true;

      // Rotate strike at end of over
      if (strikerId && nonStrikerId) {
        const temp = strikerId;
        strikerId = nonStrikerId;
        nonStrikerId = temp;
      }
    }
  }

  // Push partial over if in progress
  if (currentOver && currentOver.balls.length > 0) {
    overs.push(currentOver);
  }
  if (currentPartnership) {
    partnerships.push(currentPartnership);
  }

  // Finalize batter strike rates & bowler economies
  for (const b of Object.values(batters)) {
    b.strikeRate = b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(2)) : 0;
  }
  for (const bw of Object.values(bowlers)) {
    bw.oversDisplay = formatOvers(bw.legalBalls, config.ballsPerOver);
    bw.economy = calculateRunRate(bw.runsConceded, bw.legalBalls, config.ballsPerOver);
  }

  const superOver = isSuperOverInnings(inningsNumber, config);
  const playingCount = Math.max(
    2,
    battingPlayers.filter((p) => p.isPlayingXI).length || config.playersPerTeam
  );
  const lastManEnabled = config.batting.lastManBatting || config.groundRules.lastPlayerBatting;
  const maxWickets = superOver ? 2 : lastManEnabled ? playingCount : playingCount - 1;
  const maxLegalBalls = superOver
    ? config.ballsPerOver
    : config.oversPerInnings !== null
      ? config.oversPerInnings * config.ballsPerOver
      : null;

  const isAllOutOrOversDone =
    totalWickets >= maxWickets || (maxLegalBalls !== null && legalBalls >= maxLegalBalls);

  const dt = computeDoubleTroubleResults(
    inningsNumber,
    activeDeliveries,
    doubleTroubleNominations,
    config,
    bowlingPlayers,
    isLegalDelivery,
    isAllOutOrOversDone
  );

  totalRuns += dt.totalAdjustment;

  let isCompleted = false;
  let closureReason: string | null = null;

  if (targetRuns !== null && totalRuns >= targetRuns) {
    isCompleted = true;
    closureReason = 'Target chased';
  } else if (totalWickets >= maxWickets) {
    isCompleted = true;
    closureReason = 'All out';
  } else if (maxLegalBalls !== null && legalBalls >= maxLegalBalls) {
    isCompleted = true;
    closureReason = 'Overs completed';
  }

  const requiredRuns = targetRuns !== null ? Math.max(0, targetRuns - totalRuns) : null;
  const ballsRemaining =
    maxLegalBalls !== null ? Math.max(0, maxLegalBalls - legalBalls) : null;
  const requiredRunRate =
    requiredRuns !== null && ballsRemaining !== null && ballsRemaining > 0
      ? calculateRunRate(requiredRuns, ballsRemaining, config.ballsPerOver)
      : null;

  return {
    inningsNumber,
    battingSide,
    bowlingSide,
    totalRuns,
    totalWickets,
    legalBalls,
    oversDisplay: formatOvers(legalBalls, config.ballsPerOver),
    currentRunRate: calculateRunRate(totalRuns, legalBalls, config.ballsPerOver),
    targetRuns,
    requiredRuns,
    requiredRunRate,
    ballsRemaining,
    extras,
    strikerId,
    nonStrikerId,
    currentBowlerId,
    lastBowlerId,
    isFreeHit,
    isCompleted,
    isDeclared: false,
    isSuperOver: superOver,
    closureReason,
    needsNewBowler: isCompleted ? false : needsNewBowler,
    needsNewBatter: isCompleted ? false : needsNewBatter,
    incomingBatterId: isCompleted ? null : incomingBatterId,
    batters,
    battingOrder,
    bowlers,
    bowlingOrder,
    fallOfWickets,
    partnerships,
    overs,
    recentBalls: recentBalls.slice(-18),
    doubleTrouble: dt.results,
    doubleTroubleAdjustment: dt.totalAdjustment,
  };
}

export function recomputeMatchState(match: MatchRecord): MatchState {
  const totalInnings = match.config.inningsPerTeam * 2;
  const inningsMap: Record<number, InningsState> = {};

  let activeInningsNumber = 1;
  let resultSummary: string | null = match.resultSummary ?? null;
  let winnerSide: TeamSide | null = match.winnerSide ?? null;
  let status = match.status;

  const customTargets = match.config.customTargets ?? {};

  for (let inn = 1; inn <= totalInnings; inn++) {
    const { battingSide, bowlingSide } = getInningsSides(
      inn,
      match.tossWinnerSide ?? 'A',
      match.tossDecision ?? 'bat',
      match.config
    );

    const innDeliveries = match.deliveries.filter(
      (d) => d.inningsNumber === inn && !d.isVoided
    );

    if (inn > 1 && innDeliveries.length === 0 && !inningsMap[inn - 1]?.isCompleted) {
      break;
    }

    let targetRuns: number | null = customTargets[inn] ?? null;
    if (targetRuns === null && inn === 2 && match.config.inningsPerTeam === 1 && inningsMap[1]) {
      targetRuns = inningsMap[1].totalRuns + 1;
    }

    const battingPlayers = match.teams[battingSide].players;
    const bowlingPlayers = match.teams[bowlingSide].players;

    const innState = computeInningsState(
      inn,
      battingSide,
      bowlingSide,
      match.deliveries,
      match.config,
      battingPlayers,
      bowlingPlayers,
      targetRuns,
      match.doubleTroubleNominations ?? []
    );

    inningsMap[inn] = innState;
    activeInningsNumber = inn;

    if (innDeliveries.length > 0 && status === 'scheduled') {
      status = 'live';
    }
  }

  // Determine match result for single-innings-per-side matches (including custom 1st-innings target & Super Over)
  if (match.config.inningsPerTeam === 1 && inningsMap[1]) {
    const first = inningsMap[1];
    const second = inningsMap[2];

    if (first.targetRuns !== null && !second) {
      if (first.totalRuns >= first.targetRuns) {
        winnerSide = first.battingSide;
        resultSummary = `${match.teams[first.battingSide].name} chased target ${first.targetRuns}!`;
        status = 'completed';
      } else if (first.isCompleted) {
        const margin = first.targetRuns - 1 - first.totalRuns;
        winnerSide = first.bowlingSide;
        resultSummary =
          margin === 0
            ? 'Match Tied'
            : `${match.teams[first.bowlingSide].name} won by ${margin} run${margin === 1 ? '' : 's'}`;
        status = 'completed';
      }
    } else if (first.isCompleted && second) {
      const firstTeamName = match.teams[first.battingSide].name;
      const secondTeamName = match.teams[second.battingSide].name;
      const effectiveTarget = second.targetRuns ?? first.totalRuns + 1;

      if (second.totalRuns >= effectiveTarget) {
        const playingCount = Math.max(
          2,
          match.teams[second.battingSide].players.filter((p) => p.isPlayingXI).length ||
            match.config.playersPerTeam
        );
        const lastManEnabled =
          match.config.batting.lastManBatting || match.config.groundRules.lastPlayerBatting;
        const maxWickets = lastManEnabled ? playingCount : playingCount - 1;
        const wicketsRemaining = Math.max(1, maxWickets - second.totalWickets);
        winnerSide = second.battingSide;
        resultSummary = `${secondTeamName} won by ${wicketsRemaining} wicket${wicketsRemaining === 1 ? '' : 's'}`;
        status = 'completed';
      } else if (second.isCompleted) {
        if (second.totalRuns < effectiveTarget - 1) {
          const margin = effectiveTarget - 1 - second.totalRuns;
          winnerSide = first.battingSide;
          resultSummary = `${firstTeamName} won by ${margin} run${margin === 1 ? '' : 's'}`;
          status = 'completed';
        } else if (!match.config.allowSuperOver) {
          winnerSide = null;
          resultSummary = 'Match Tied';
          status = 'completed';
        } else {
          // Tie with Super Over enabled — compute Super Over innings (3/4, 5/6, ...)
          winnerSide = null;
          resultSummary = 'Match Tied — Super Over!';
          status = 'innings_break';

          for (let soFirst = 3; soFirst <= 9; soFirst += 2) {
            const soSecond = soFirst + 1;
            const dFirst = match.deliveries.filter(
              (d) => d.inningsNumber === soFirst && !d.isVoided
            );
            const dSecond = match.deliveries.filter(
              (d) => d.inningsNumber === soSecond && !d.isVoided
            );

            if (soFirst === 3 && dFirst.length === 0) {
              break;
            }
            if (soFirst > 3 && dFirst.length === 0 && !inningsMap[soFirst - 1]?.isCompleted) {
              break;
            }

            const sides1 = getInningsSides(
              soFirst,
              match.tossWinnerSide ?? 'A',
              match.tossDecision ?? 'bat',
              match.config
            );
            const so1State = computeInningsState(
              soFirst,
              sides1.battingSide,
              sides1.bowlingSide,
              match.deliveries,
              match.config,
              match.teams[sides1.battingSide].players,
              match.teams[sides1.bowlingSide].players,
              customTargets[soFirst] ?? null,
              match.doubleTroubleNominations ?? []
            );
            inningsMap[soFirst] = so1State;
            activeInningsNumber = soFirst;
            status = so1State.isCompleted ? 'innings_break' : 'live';

            if (!so1State.isCompleted && dSecond.length === 0) {
              break;
            }

            if (dSecond.length > 0 || so1State.isCompleted) {
              const sides2 = getInningsSides(
                soSecond,
                match.tossWinnerSide ?? 'A',
                match.tossDecision ?? 'bat',
                match.config
              );
              const soTarget = customTargets[soSecond] ?? so1State.totalRuns + 1;
              const so2State = computeInningsState(
                soSecond,
                sides2.battingSide,
                sides2.bowlingSide,
                match.deliveries,
                match.config,
                match.teams[sides2.battingSide].players,
                match.teams[sides2.bowlingSide].players,
                soTarget,
                match.doubleTroubleNominations ?? []
              );
              inningsMap[soSecond] = so2State;
              if (dSecond.length > 0) {
                activeInningsNumber = soSecond;
                status = 'live';
              }

              if (so2State.totalRuns >= soTarget) {
                winnerSide = so2State.battingSide;
                resultSummary = `${match.teams[so2State.battingSide].name} won in Super Over!`;
                status = 'completed';
                break;
              } else if (so2State.isCompleted) {
                if (so2State.totalRuns < soTarget - 1) {
                  winnerSide = so1State.battingSide;
                  resultSummary = `${match.teams[so1State.battingSide].name} won in Super Over!`;
                  status = 'completed';
                  break;
                } else {
                  resultSummary = 'Super Over Tied — Another Super Over!';
                  status = 'innings_break';
                }
              }
            }
          }
        }
      }
    }
  }

  const lastSequenceNo = match.deliveries.reduce(
    (max, d) => Math.max(max, d.sequenceNo),
    0
  );

  return {
    matchId: match.id,
    publicId: match.publicId,
    name: match.name,
    status,
    currentInningsNumber: activeInningsNumber,
    innings: inningsMap,
    resultSummary,
    winnerSide,
    lastSequenceNo,
  };
}
