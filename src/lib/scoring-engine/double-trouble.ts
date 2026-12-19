import type {
  DeliveryEvent,
  DoubleTroubleConfig,
  DoubleTroubleNomination,
  DoubleTroubleOverResult,
  MatchConfig,
  MatchPlayer,
} from '@/types/cricket';

export function applyRoundingPolicy(
  value: number,
  policy: DoubleTroubleConfig['roundingPolicy']
): number {
  switch (policy) {
    case 'nearest':
      return Math.round(value);
    case 'floor':
      return Math.floor(value);
    case 'ceil':
      return Math.ceil(value);
    case 'exact':
      return Number(value.toFixed(2));
  }
}

export function isQualifyingDoubleTroubleWicket(
  delivery: DeliveryEvent,
  config: MatchConfig
): boolean {
  if (delivery.isVoided || delivery.isDeadBall || !delivery.wicket) return false;
  const w = delivery.wicket;
  if (w.isRetiredHurt || w.dismissalType === 'retired_hurt') return false;
  return config.enabledDismissals.includes(w.dismissalType);
}

export function countsTowardDoubleTroubleTarget(
  delivery: DeliveryEvent,
  dtConfig: DoubleTroubleConfig
): number {
  if (delivery.isVoided || delivery.isDeadBall) return 0;
  let runs = delivery.runsOffBat + (delivery.wicket?.additionalRuns ?? 0);

  if (delivery.extraType === 'wide' && dtConfig.countExtrasTowardTarget.wides) {
    runs += delivery.extraRuns;
  } else if (delivery.extraType === 'no_ball' && dtConfig.countExtrasTowardTarget.noBalls) {
    runs += delivery.extraRuns;
  } else if (delivery.extraType === 'bye' && dtConfig.countExtrasTowardTarget.byes) {
    runs += delivery.extraRuns;
  } else if (delivery.extraType === 'leg_bye' && dtConfig.countExtrasTowardTarget.legByes) {
    runs += delivery.extraRuns;
  } else if (delivery.extraType === 'penalty' && dtConfig.countPenaltyRunsTowardTarget) {
    runs += delivery.extraRuns;
  } else if (delivery.extraType === 'custom') {
    runs += delivery.extraRuns;
  }

  return runs;
}

export function validateDoubleTroubleNomination(
  nomination: {
    inningsNumber: number;
    overNumber: number;
    selectedBowlerId: string;
  },
  existingNominations: DoubleTroubleNomination[],
  config: MatchConfig,
  currentLegalBalls: number
): { valid: boolean; reason?: string } {
  const dt = config.doubleTrouble;
  if (!dt?.enabled) {
    return { valid: false, reason: 'Double Trouble Over is not enabled for this match.' };
  }

  const inningsNominations = existingNominations.filter(
    (n) => n.inningsNumber === nomination.inningsNumber
  );

  if (inningsNominations.length >= dt.oversPerInnings && !dt.allowChangeAfterNomination) {
    return {
      valid: false,
      reason: `Maximum ${dt.oversPerInnings} Double Trouble over(s) already nominated for this innings.`,
    };
  }

  if (inningsNominations.some((n) => n.overNumber === nomination.overNumber)) {
    return {
      valid: false,
      reason: `Over ${nomination.overNumber} is already nominated as a Double Trouble over.`,
    };
  }

  if (
    nomination.overNumber < dt.eligibleOverStart ||
    nomination.overNumber > dt.eligibleOverEnd
  ) {
    return {
      valid: false,
      reason: `Over ${nomination.overNumber} is outside the eligible range (${dt.eligibleOverStart}–${dt.eligibleOverEnd}).`,
    };
  }

  const currentOverNumber = Math.floor(currentLegalBalls / Math.max(1, config.ballsPerOver)) + 1;
  if (nomination.overNumber < currentOverNumber) {
    return {
      valid: false,
      reason: `Over ${nomination.overNumber} has already started or completed.`,
    };
  }

  if (!nomination.selectedBowlerId) {
    return { valid: false, reason: 'A bowler must be selected for the Double Trouble over.' };
  }

  return { valid: true };
}

/**
 * Deterministic calculation of all Double Trouble overs in an innings.
 * Maps each delivery to its 1-indexed over number using the same legal-ball progression
 * as computeInningsState, then computes raw runs, target achievement, multiplier,
 * wicket penalty, and the net scoreAdjustment = finalContribution - rawRuns.
 */
export function computeDoubleTroubleResults(
  inningsNumber: number,
  activeDeliveries: DeliveryEvent[],
  nominations: DoubleTroubleNomination[],
  config: MatchConfig,
  bowlingPlayers: MatchPlayer[],
  isLegalFn: (d: DeliveryEvent, cfg: MatchConfig) => boolean,
  isInningsAllOutOrDone: boolean
): { results: DoubleTroubleOverResult[]; totalAdjustment: number } {
  const dtDefault = config.doubleTrouble;
  const innNominations = nominations.filter((n) => n.inningsNumber === inningsNumber);

  if (!dtDefault?.enabled && innNominations.length === 0) {
    return { results: [], totalAdjustment: 0 };
  }

  const bowlerMap = new Map(bowlingPlayers.map((p) => [p.id, p.name]));
  const ballsPerOver = Math.max(1, config.ballsPerOver);

  // Assign each active delivery to its 1-indexed over number
  const deliveriesByOver = new Map<number, DeliveryEvent[]>();
  const legalBallsByOver = new Map<number, number>();
  let legalCount = 0;

  for (const d of activeDeliveries) {
    const overNum = Math.floor(legalCount / ballsPerOver) + 1;
    const list = deliveriesByOver.get(overNum) ?? [];
    list.push(d);
    deliveriesByOver.set(overNum, list);

    if (isLegalFn(d, config)) {
      legalCount += 1;
      legalBallsByOver.set(overNum, (legalBallsByOver.get(overNum) ?? 0) + 1);
    }
  }

  const results: DoubleTroubleOverResult[] = [];
  let totalAdjustment = 0;

  for (const nom of innNominations) {
    const dtCfg = nom.configSnapshot ?? dtDefault;
    if (!dtCfg) continue;

    const overDeliveries = deliveriesByOver.get(nom.overNumber) ?? [];
    const overLegalBalls = legalBallsByOver.get(nom.overNumber) ?? 0;

    let rawRuns = 0;
    let targetCountingRuns = 0;
    const seenWicketDeliveryIds = new Set<string>();

    for (const d of overDeliveries) {
      if (d.isDeadBall || d.isVoided) continue;
      rawRuns += d.runsOffBat + d.extraRuns + (d.wicket?.additionalRuns ?? 0);
      targetCountingRuns += countsTowardDoubleTroubleTarget(d, dtCfg);

      if (isQualifyingDoubleTroubleWicket(d, config)) {
        seenWicketDeliveryIds.add(d.id);
      }
    }

    const qualifyingWickets = seenWicketDeliveryIds.size;
    const isOverCompleted =
      overLegalBalls >= ballsPerOver || (overDeliveries.length > 0 && isInningsAllOutOrDone);
    const status: DoubleTroubleOverResult['status'] =
      overDeliveries.length === 0
        ? 'scheduled'
        : isOverCompleted
          ? 'completed'
          : 'in_progress';

    const targetAchieved = targetCountingRuns >= dtCfg.targetRuns;
    const multiplier = targetAchieved ? dtCfg.successMultiplier : dtCfg.failureMultiplier;
    const baseAdjustedRuns = applyRoundingPolicy(rawRuns * multiplier, dtCfg.roundingPolicy);

    let wicketPenalty = 0;
    if (dtCfg.wicketPenalty.enabled && qualifyingWickets > 0) {
      const count = dtCfg.wicketPenalty.applyToEveryQualifyingWicket ? qualifyingWickets : 1;
      const rawPenalty = count * dtCfg.wicketPenalty.runsPerWicket;
      wicketPenalty =
        dtCfg.wicketPenalty.maxPenaltyPerOver !== null
          ? Math.min(rawPenalty, dtCfg.wicketPenalty.maxPenaltyPerOver)
          : rawPenalty;
    }

    const finalContribution = baseAdjustedRuns - wicketPenalty;
    const shouldApplyAdjustment =
      status === 'completed' ||
      (!dtCfg.requireOverCompletionBeforeResolution && status === 'in_progress');
    const scoreAdjustment = shouldApplyAdjustment ? finalContribution - rawRuns : 0;

    if (shouldApplyAdjustment) {
      totalAdjustment += scoreAdjustment;
    }

    results.push({
      nominationId: nom.id,
      overNumber: nom.overNumber,
      selectedBowlerId: nom.selectedBowlerId,
      selectedBowlerName: bowlerMap.get(nom.selectedBowlerId) ?? 'Bowler',
      status,
      rawRuns,
      targetCountingRuns,
      targetRuns: dtCfg.targetRuns,
      targetAchieved,
      multiplier,
      baseAdjustedRuns,
      qualifyingWickets,
      wicketPenalty,
      finalContribution,
      scoreAdjustment,
      roundingPolicy: dtCfg.roundingPolicy,
      isProvisional: status !== 'completed',
    });
  }

  return { results, totalAdjustment };
}
