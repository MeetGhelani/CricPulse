import type { DeliveryEvent } from '@/types/cricket';

export function formatDismissalLabel(type: string): string {
  const labels: Record<string, string> = {
    bowled: 'b',
    caught: 'c',
    lbw: 'lbw b',
    run_out: 'run out',
    stumped: 'st',
    hit_wicket: 'hit wicket b',
    hit_ball_twice: 'hit ball twice',
    obstructing_field: 'obstructing field',
    timed_out: 'timed out',
    retired_out: 'retired out',
    retired_hurt: 'retired hurt',
  };
  return labels[type] ?? type;
}

export function generateDeliveryCommentary(
  delivery: DeliveryEvent,
  names: { striker: string; bowler: string; fielder?: string; dismissed?: string }
): string {
  if (delivery.commentary && delivery.commentary.trim().length > 0) {
    return delivery.commentary;
  }
  if (delivery.isDeadBall) {
    return `${names.bowler} to ${names.striker}: Dead ball.${delivery.groundRuleEvent ? ` (${delivery.groundRuleEvent})` : ''}`;
  }

  const prefix = `${names.bowler} to ${names.striker}`;

  if (delivery.wicket) {
    const w = delivery.wicket;
    const who = names.dismissed ?? names.striker;
    if (w.isRetiredHurt || w.dismissalType === 'retired_hurt') {
      return `${who} retires hurt.`;
    }
    const fielderText = names.fielder ? ` by ${names.fielder}` : '';
    return `${prefix}: WICKET! ${who} is ${w.dismissalType.replace(/_/g, ' ')}${fielderText}!`;
  }

  if (delivery.extraType === 'wide') {
    const total = delivery.extraRuns;
    return `${prefix}: Wide ball! ${total} extra${total === 1 ? '' : 's'}.`;
  }
  if (delivery.extraType === 'no_ball') {
    return `${prefix}: No ball! ${delivery.runsOffBat + delivery.extraRuns} run(s) added.`;
  }
  if (delivery.extraType === 'bye') {
    return `${prefix}: ${delivery.extraRuns} bye${delivery.extraRuns === 1 ? '' : 's'}.`;
  }
  if (delivery.extraType === 'leg_bye') {
    return `${prefix}: ${delivery.extraRuns} leg bye${delivery.extraRuns === 1 ? '' : 's'}.`;
  }
  if (delivery.extraType === 'penalty') {
    return `${prefix}: ${delivery.extraRuns} penalty runs awarded.`;
  }

  if (delivery.isBoundarySix) {
    return `${prefix}: SIX! Maximum over the ropes!`;
  }
  if (delivery.isBoundaryFour) {
    return `${prefix}: FOUR! Cracked away to the boundary.`;
  }
  if (delivery.runsOffBat === 0) {
    return `${prefix}: Dot ball, no run.`;
  }
  return `${prefix}: ${delivery.runsOffBat} run${delivery.runsOffBat === 1 ? '' : 's'}.`;
}
