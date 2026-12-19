'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Zap } from 'lucide-react';
import type { DismissalType, DoubleTroubleConfig, MatchConfig } from '@/types/cricket';
import { ALL_DISMISSALS, createDefaultDoubleTroubleConfig } from '@/lib/presets/default-presets';

interface Props {
  config: MatchConfig;
  onChange: (next: MatchConfig) => void;
}

export function MatchConfigEditor({ config, onChange }: Props) {
  const [specialOpen, setSpecialOpen] = useState(Boolean(config.doubleTrouble?.enabled));
  const dt: DoubleTroubleConfig = config.doubleTrouble ?? createDefaultDoubleTroubleConfig();
  const update = (patch: Partial<MatchConfig>) => onChange({ ...config, ...patch });
  const updateDT = (patch: Partial<DoubleTroubleConfig>) =>
    update({ doubleTrouble: { ...dt, ...patch } });

  const toggleDismissal = (d: DismissalType) => {
    const exists = config.enabledDismissals.includes(d);
    const next = exists
      ? config.enabledDismissals.filter((x) => x !== d)
      : [...config.enabledDismissals, d];
    if (next.length > 0) update({ enabledDismissals: next });
  };

  const inputCls =
    'w-full min-h-[42px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] focus:outline-none focus:border-[var(--cp-primary)]';

  return (
    <div className="space-y-5">
      <div className="cp-card p-4 sm:p-5 space-y-4">
        <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--cp-text)] border-b border-[var(--cp-border)] pb-2">
          Format, Innings & Overs
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Format Label (Optional)
            </span>
            <input
              type="text"
              value={config.formatLabel}
              onChange={(e) => update({ formatLabel: e.target.value })}
              placeholder="e.g. T20, Turf 8, Custom"
              className={inputCls}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Ball Type</span>
            <select
              value={config.ballType}
              onChange={(e) => update({ ballType: e.target.value as MatchConfig['ballType'] })}
              className={inputCls}
            >
              <option value="leather">Leather</option>
              <option value="tennis">Tennis Ball</option>
              <option value="soft_tennis">Soft Tennis</option>
              <option value="tape_ball">Tape Ball</option>
              <option value="rubber">Rubber</option>
              <option value="custom">Custom</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Players Per Team
            </span>
            <input
              type="number"
              min={2}
              max={20}
              value={config.playersPerTeam}
              onChange={(e) => update({ playersPerTeam: Math.max(2, Number(e.target.value) || 2) })}
              className={`${inputCls} tabular-nums`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Innings Per Team
            </span>
            <select
              value={config.inningsPerTeam}
              onChange={(e) => update({ inningsPerTeam: Number(e.target.value) })}
              className={inputCls}
            >
              <option value={1}>1 Innings</option>
              <option value={2}>2 Innings (Multi-day / Test)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Overs Per Innings (blank = unlimited)
            </span>
            <input
              type="number"
              min={1}
              max={500}
              value={config.oversPerInnings ?? ''}
              placeholder="Unlimited"
              onChange={(e) =>
                update({
                  oversPerInnings:
                    e.target.value === '' ? null : Math.max(1, Number(e.target.value)),
                })
              }
              className={`${inputCls} tabular-nums`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Balls Per Over
            </span>
            <input
              type="number"
              min={1}
              max={12}
              value={config.ballsPerOver}
              onChange={(e) => update({ ballsPerOver: Math.max(1, Number(e.target.value) || 6) })}
              className={`${inputCls} tabular-nums`}
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 pt-2 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.allowSuperOver}
              onChange={(e) => update({ allowSuperOver: e.target.checked })}
              className="accent-[var(--cp-primary)]"
            />
            <span>Super Over on Tie</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.allowDeclaration}
              onChange={(e) => update({ allowDeclaration: e.target.checked })}
              className="accent-[var(--cp-primary)]"
            />
            <span>Allow Declaration</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.allowFollowOn}
              onChange={(e) => update({ allowFollowOn: e.target.checked })}
              className="accent-[var(--cp-primary)]"
            />
            <span>Follow-on Rule</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="cp-card p-4 sm:p-5 space-y-3">
          <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--cp-text)] border-b border-[var(--cp-border)] pb-2">
            Batting Rules
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
            {[
              ['lastManBatting', 'Last-Man Batting'],
              ['allowRetiredHurt', 'Allow Retired Hurt'],
              ['allowRetiredOut', 'Allow Retired Out'],
              ['allowRunner', 'Allow Runner'],
              ['allowBatterSubstitution', 'Batter Substitution'],
            ].map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config.batting[key as keyof typeof config.batting])}
                  onChange={(e) =>
                    update({
                      batting: { ...config.batting, [key]: e.target.checked },
                    })
                  }
                  className="accent-[var(--cp-primary)]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="cp-card p-4 sm:p-5 space-y-3">
          <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--cp-text)] border-b border-[var(--cp-border)] pb-2">
            Bowling Rules
          </h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                Max Overs / Bowler
              </span>
              <input
                type="number"
                min={1}
                value={config.bowling.maxOversPerBowler ?? ''}
                placeholder="Unlimited"
                onChange={(e) =>
                  update({
                    bowling: {
                      ...config.bowling,
                      maxOversPerBowler: e.target.value === '' ? null : Number(e.target.value),
                    },
                  })
                }
                className={`${inputCls} tabular-nums`}
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                Max Consecutive
              </span>
              <input
                type="number"
                min={1}
                value={config.bowling.maxConsecutiveOvers ?? ''}
                placeholder="1"
                onChange={(e) =>
                  update({
                    bowling: {
                      ...config.bowling,
                      maxConsecutiveOvers: e.target.value === '' ? null : Number(e.target.value),
                    },
                  })
                }
                className={`${inputCls} tabular-nums`}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-4 text-sm pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.bowling.freeHitOnNoBall}
                onChange={(e) =>
                  update({ bowling: { ...config.bowling, freeHitOnNoBall: e.target.checked } })
                }
                className="accent-[var(--cp-primary)]"
              />
              <span>Free Hit on No-Ball</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.bowling.wideCountsAsBall}
                onChange={(e) =>
                  update({ bowling: { ...config.bowling, wideCountsAsBall: e.target.checked } })
                }
                className="accent-[var(--cp-primary)]"
              />
              <span>Wide Counts as Ball</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.bowling.noBallCountsAsBall}
                onChange={(e) =>
                  update({ bowling: { ...config.bowling, noBallCountsAsBall: e.target.checked } })
                }
                className="accent-[var(--cp-primary)]"
              />
              <span>No-Ball Counts as Ball</span>
            </label>
          </div>
        </div>
      </div>

      <div className="cp-card p-4 sm:p-5 space-y-3">
        <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--cp-text)] border-b border-[var(--cp-border)] pb-2">
          Extras & Boundary Scoring
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Wide Runs</span>
            <input
              type="number"
              min={0}
              value={config.extras.wideRuns}
              onChange={(e) =>
                update({ extras: { ...config.extras, wideRuns: Number(e.target.value) || 0 } })
              }
              className={`${inputCls} tabular-nums`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">No-Ball Runs</span>
            <input
              type="number"
              min={0}
              value={config.extras.noBallRuns}
              onChange={(e) =>
                update({ extras: { ...config.extras, noBallRuns: Number(e.target.value) || 0 } })
              }
              className={`${inputCls} tabular-nums`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Boundary Four</span>
            <input
              type="number"
              min={1}
              value={config.extras.boundaryFourRuns}
              onChange={(e) =>
                update({
                  extras: { ...config.extras, boundaryFourRuns: Number(e.target.value) || 4 },
                })
              }
              className={`${inputCls} tabular-nums`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Boundary Six</span>
            <input
              type="number"
              min={1}
              value={config.extras.boundarySixRuns}
              onChange={(e) =>
                update({
                  extras: { ...config.extras, boundarySixRuns: Number(e.target.value) || 6 },
                })
              }
              className={`${inputCls} tabular-nums`}
            />
          </label>
        </div>
      </div>

      <div className="cp-card p-4 sm:p-5 space-y-4">
        <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--cp-text)] border-b border-[var(--cp-border)] pb-2">
          Turf, Box & Ground-Specific Rules
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.groundRules.oneTipOneHand}
              onChange={(e) =>
                update({
                  groundRules: { ...config.groundRules, oneTipOneHand: e.target.checked },
                })
              }
              className="accent-[var(--cp-primary)]"
            />
            <span>One-Tip One-Hand Catch</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.groundRules.sideWallScoring}
              onChange={(e) =>
                update({
                  groundRules: { ...config.groundRules, sideWallScoring: e.target.checked },
                })
              }
              className="accent-[var(--cp-primary)]"
            />
            <span>Side-Wall Scoring ({config.groundRules.sideWallRuns} run)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.groundRules.runningBetweenWickets}
              onChange={(e) =>
                update({
                  groundRules: { ...config.groundRules, runningBetweenWickets: e.target.checked },
                })
              }
              className="accent-[var(--cp-primary)]"
            />
            <span>Running Between Wickets</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Roof Contact Rule
            </span>
            <select
              value={config.groundRules.roofContactRule}
              onChange={(e) =>
                update({
                  groundRules: {
                    ...config.groundRules,
                    roofContactRule: e.target.value as MatchConfig['groundRules']['roofContactRule'],
                  },
                })
              }
              className={inputCls}
            >
              <option value="none">None / Normal Play</option>
              <option value="dead_ball">Dead Ball</option>
              <option value="runs">Award Runs</option>
              <option value="out">Out</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Custom Ground Rule Notes
            </span>
            <input
              type="text"
              value={config.groundRules.customRulesNotes}
              onChange={(e) =>
                update({
                  groundRules: { ...config.groundRules, customRulesNotes: e.target.value },
                })
              }
              placeholder="e.g. Back net = 1 run, straight net = 4"
              className={inputCls}
            />
          </label>
        </div>
      </div>

      <div className="cp-card p-4 sm:p-5 space-y-3">
        <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--cp-text)] border-b border-[var(--cp-border)] pb-2">
          Enabled Dismissals
        </h3>
        <div className="flex flex-wrap gap-2">
          {ALL_DISMISSALS.map((d) => {
            const active = config.enabledDismissals.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleDismissal(d)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                    : 'bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)] border-[var(--cp-border)]'
                }`}
              >
                {d.replace(/_/g, ' ')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Special Over Rules: Optional Double Trouble Over */}
      <div className="cp-card p-4 sm:p-5 space-y-4">
        <button
          type="button"
          onClick={() => setSpecialOpen((v) => !v)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[var(--cp-primary)]" />
            <span className="font-bold text-xs uppercase tracking-wider text-[var(--cp-text)]">
              Special Over Rules (Double Trouble Over)
            </span>
            {dt.enabled && (
              <span className="px-2 py-0.5 rounded bg-[var(--cp-primary)]/15 text-[var(--cp-primary)] text-[10px] font-bold uppercase">
                Enabled
              </span>
            )}
          </div>
          {specialOpen ? (
            <ChevronUp className="w-4 h-4 text-[var(--cp-text-muted)]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--cp-text-muted)]" />
          )}
        </button>

        {specialOpen && (
          <div className="space-y-4 pt-2 border-t border-[var(--cp-border)] text-sm">
            <label className="inline-flex items-center gap-2.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={dt.enabled}
                onChange={(e) => updateDT({ enabled: e.target.checked })}
                className="accent-[var(--cp-primary)] w-4 h-4"
              />
              <span>Enable Double Trouble Over</span>
            </label>

            {dt.enabled && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'ispl_s4',
                        label: 'ISPL Season 4 Style',
                        desc: 'Fielding captain chooses bowler',
                        authority: 'fielding_captain' as const,
                      },
                      {
                        id: 'batter_challenge',
                        label: 'Batter Challenge',
                        desc: 'Batting team chooses bowler',
                        authority: 'batting_team' as const,
                      },
                      {
                        id: 'custom',
                        label: 'Custom Rules',
                        desc: 'Configure all options freely',
                        authority: dt.bowlerSelectionAuthority,
                      },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        updateDT({
                          mode: m.id,
                          bowlerSelectionAuthority: m.authority,
                        })
                      }
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        dt.mode === m.id
                          ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                          : 'bg-[var(--cp-surface-2)] border-[var(--cp-border)] text-[var(--cp-text)]'
                      }`}
                    >
                      <div className="font-bold text-xs">{m.label}</div>
                      <div className="text-[11px] opacity-80 mt-0.5">{m.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      DT Overs / Innings
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={dt.oversPerInnings}
                      onChange={(e) =>
                        updateDT({ oversPerInnings: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Eligible Over Start
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={dt.eligibleOverStart}
                      onChange={(e) =>
                        updateDT({ eligibleOverStart: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Eligible Over End
                    </span>
                    <input
                      type="number"
                      min={dt.eligibleOverStart}
                      value={dt.eligibleOverEnd}
                      onChange={(e) =>
                        updateDT({
                          eligibleOverEnd: Math.max(
                            dt.eligibleOverStart,
                            Number(e.target.value) || dt.eligibleOverStart
                          ),
                        })
                      }
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Nomination Over
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={dt.nominationOver ?? ''}
                      placeholder="Any before over"
                      onChange={(e) =>
                        updateDT({
                          nominationOver:
                            e.target.value === '' ? null : Math.max(1, Number(e.target.value)),
                        })
                      }
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Target Runs
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={dt.targetRuns}
                      onChange={(e) =>
                        updateDT({ targetRuns: Math.max(1, Number(e.target.value) || 10) })
                      }
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Success Multiplier
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min={0.5}
                      value={dt.successMultiplier}
                      onChange={(e) =>
                        updateDT({ successMultiplier: Number(e.target.value) || 2.0 })
                      }
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Failure Multiplier
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={dt.failureMultiplier}
                      onChange={(e) =>
                        updateDT({ failureMultiplier: Number(e.target.value) || 0.5 })
                      }
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Rounding Policy
                    </span>
                    <select
                      value={dt.roundingPolicy}
                      onChange={(e) =>
                        updateDT({
                          roundingPolicy: e.target.value as DoubleTroubleConfig['roundingPolicy'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="nearest">Nearest Integer</option>
                      <option value="floor">Round Down</option>
                      <option value="ceil">Round Up</option>
                      <option value="exact">Preserve Fractional</option>
                    </select>
                  </label>
                </div>

                {dt.mode === 'custom' && (
                  <label className="block max-w-xs space-y-1">
                    <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                      Bowler Selection Authority
                    </span>
                    <select
                      value={dt.bowlerSelectionAuthority}
                      onChange={(e) =>
                        updateDT({
                          bowlerSelectionAuthority: e.target
                            .value as DoubleTroubleConfig['bowlerSelectionAuthority'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="fielding_captain">Fielding Captain</option>
                      <option value="batting_team">Batting Team</option>
                    </select>
                  </label>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--cp-text-muted)]">
                    Extras Counted Toward Target
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs">
                    {(
                      [
                        ['wides', 'Wides'],
                        ['noBalls', 'No-Balls'],
                        ['byes', 'Byes'],
                        ['legByes', 'Leg Byes'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={dt.countExtrasTowardTarget[k]}
                          onChange={(e) =>
                            updateDT({
                              countExtrasTowardTarget: {
                                ...dt.countExtrasTowardTarget,
                                [k]: e.target.checked,
                              },
                            })
                          }
                          className="accent-[var(--cp-primary)]"
                        />
                        <span>{lbl}</span>
                      </label>
                    ))}
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dt.countPenaltyRunsTowardTarget}
                        onChange={(e) =>
                          updateDT({ countPenaltyRunsTowardTarget: e.target.checked })
                        }
                        className="accent-[var(--cp-primary)]"
                      />
                      <span>Penalty Runs</span>
                    </label>
                  </div>
                </div>

                {/* Wicket Penalty Subsection */}
                <div className="p-4 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] space-y-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-xs uppercase tracking-wider">
                    <input
                      type="checkbox"
                      checked={dt.wicketPenalty.enabled}
                      onChange={(e) =>
                        updateDT({
                          wicketPenalty: { ...dt.wicketPenalty, enabled: e.target.checked },
                        })
                      }
                      className="accent-[var(--cp-primary)] w-4 h-4"
                    />
                    <span>Enable Wicket Penalty</span>
                  </label>

                  {dt.wicketPenalty.enabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <label className="space-y-1">
                        <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                          Runs Deducted / Wicket
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={dt.wicketPenalty.runsPerWicket}
                          onChange={(e) =>
                            updateDT({
                              wicketPenalty: {
                                ...dt.wicketPenalty,
                                runsPerWicket: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className={`${inputCls} tabular-nums`}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                          Max Penalty / Over (optional)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={dt.wicketPenalty.maxPenaltyPerOver ?? ''}
                          placeholder="No cap"
                          onChange={(e) =>
                            updateDT({
                              wicketPenalty: {
                                ...dt.wicketPenalty,
                                maxPenaltyPerOver:
                                  e.target.value === ''
                                    ? null
                                    : Math.max(0, Number(e.target.value)),
                              },
                            })
                          }
                          className={`${inputCls} tabular-nums`}
                        />
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer text-xs pt-5">
                        <input
                          type="checkbox"
                          checked={dt.wicketPenalty.applyToEveryQualifyingWicket}
                          onChange={(e) =>
                            updateDT({
                              wicketPenalty: {
                                ...dt.wicketPenalty,
                                applyToEveryQualifyingWicket: e.target.checked,
                              },
                            })
                          }
                          className="accent-[var(--cp-primary)]"
                        />
                        <span>Apply to every qualifying wicket</span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
