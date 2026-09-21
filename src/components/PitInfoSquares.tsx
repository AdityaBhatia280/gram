import React, { useState, useEffect, useMemo } from 'react';
import { 
  Pin, 
  PinOff, 
  RotateCw, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Flame, 
  Trophy, 
  CheckCircle2, 
  Calendar, 
  Zap, 
  Users, 
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { 
  TBAMatch, 
  TeamAggregatedStats, 
  TBATeamStatus, 
  PitWidgetType, 
  PitDisplayConfig,
  StatboticsMatch,
  Match13Match
} from '../types';
import { getPitDisplayConfig, savePitDisplayConfig } from '../lib/scoutingStore';

interface PitInfoSquaresProps {
  matches: TBAMatch[];
  teamsData: TeamAggregatedStats[];
  teamStatus: TBATeamStatus | null;
  currentEventKey: string;
  activeHomeTeam: string;
  activeHomeTeamName: string;
  onSelectTeam?: (team: TeamAggregatedStats) => void;
  nowTimestamp: number;
  statboticsMatches?: Record<string, StatboticsMatch>;
  match13Matches?: Record<string, Match13Match>;
  match13Disabled?: boolean;
  statboticsDisabled?: boolean;
}

const ALL_WIDGET_TYPES: { type: PitWidgetType; label: string; icon: React.FC<{ className?: string }> }[] = [
  { type: 'current_qual_match', label: 'Current Match', icon: Zap },
  { type: 'next_qual_match', label: 'Next Qual Match', icon: Clock },
  { type: 'our_next_match', label: 'Our Next Match', icon: Users },
  { type: 'our_team_status', label: 'Team Standing', icon: Trophy },
  { type: 'event_progress', label: 'Event Progress', icon: Calendar },
  { type: 'top_scorer_snapshot', label: 'Scoring Leader', icon: Flame },
  { type: 'playoff_alliance_alert', label: 'Playoff Outlook', icon: ShieldAlert },
];

export const PitInfoSquares: React.FC<PitInfoSquaresProps> = ({
  matches,
  teamsData,
  teamStatus,
  currentEventKey,
  activeHomeTeam,
  activeHomeTeamName,
  onSelectTeam,
  nowTimestamp,
  statboticsMatches,
  match13Matches,
  match13Disabled,
  statboticsDisabled = false
}) => {
  const isFeatureDisabled = match13Disabled !== undefined ? match13Disabled : statboticsDisabled;
  const [displayConfig, setDisplayConfig] = useState<PitDisplayConfig>(getPitDisplayConfig());

  // Listen for config changes from admin modal
  useEffect(() => {
    const handleConfigChanged = (e: Event) => {
      const custom = e as CustomEvent<PitDisplayConfig>;
      if (custom.detail) {
        setDisplayConfig(custom.detail);
      } else {
        setDisplayConfig(getPitDisplayConfig());
      }
    };
    window.addEventListener('pitDisplayConfigChanged', handleConfigChanged);
    return () => window.removeEventListener('pitDisplayConfigChanged', handleConfigChanged);
  }, []);

  // Internal active widget states for each slot (allows independent rotation)
  const [slot1Widget, setSlot1Widget] = useState<PitWidgetType>(displayConfig.slot1.widget);
  const [slot2Widget, setSlot2Widget] = useState<PitWidgetType>(displayConfig.slot2.widget);
  const [slot3Widget, setSlot3Widget] = useState<PitWidgetType>(displayConfig.slot3.widget);

  // Sync when config changes
  useEffect(() => {
    setSlot1Widget(displayConfig.slot1.widget);
    setSlot2Widget(displayConfig.slot2.widget);
    setSlot3Widget(displayConfig.slot3.widget);
  }, [displayConfig]);

  // Auto-cycle logic for unpinned slots
  useEffect(() => {
    const cycleSec = Math.max(displayConfig.cycleIntervalSeconds || 8, 4);
    const interval = setInterval(() => {
      const widgetKeys = ALL_WIDGET_TYPES.map(w => w.type);

      if (!displayConfig.slot1.isPinned) {
        setSlot1Widget(prev => {
          const idx = widgetKeys.indexOf(prev);
          return widgetKeys[(idx + 1) % widgetKeys.length];
        });
      }

      if (!displayConfig.slot2.isPinned) {
        setSlot2Widget(prev => {
          const idx = widgetKeys.indexOf(prev);
          return widgetKeys[(idx + 1) % widgetKeys.length];
        });
      }

      if (!displayConfig.slot3.isPinned) {
        setSlot3Widget(prev => {
          const idx = widgetKeys.indexOf(prev);
          return widgetKeys[(idx + 1) % widgetKeys.length];
        });
      }
    }, cycleSec * 1000);

    return () => clearInterval(interval);
  }, [displayConfig]);

  // Helper to toggle pin for a slot
  const handleTogglePin = (slotKey: 'slot1' | 'slot2' | 'slot3', currentWidget: PitWidgetType) => {
    const updated: PitDisplayConfig = {
      ...displayConfig,
      [slotKey]: {
        widget: currentWidget,
        isPinned: !displayConfig[slotKey].isPinned
      }
    };
    setDisplayConfig(updated);
    savePitDisplayConfig(updated);
  };

  // Helper to manually switch widget for a slot
  const handleStepWidget = (
    slotKey: 'slot1' | 'slot2' | 'slot3', 
    direction: 'next' | 'prev', 
    currentWidget: PitWidgetType,
    setSlot: React.Dispatch<React.SetStateAction<PitWidgetType>>
  ) => {
    const widgetKeys = ALL_WIDGET_TYPES.map(w => w.type);
    const idx = widgetKeys.indexOf(currentWidget);
    const newIdx = direction === 'next'
      ? (idx + 1) % widgetKeys.length
      : (idx - 1 + widgetKeys.length) % widgetKeys.length;
    const nextWidget = widgetKeys[newIdx];
    setSlot(nextWidget);

    // If slot is pinned, update the stored pinned widget
    if (displayConfig[slotKey].isPinned) {
      const updated: PitDisplayConfig = {
        ...displayConfig,
        [slotKey]: {
          ...displayConfig[slotKey],
          widget: nextWidget
        }
      };
      setDisplayConfig(updated);
      savePitDisplayConfig(updated);
    }
  };

  // --- DERIVED COMPETITION DATA ---

  // Sort qualification matches by match number
  const qualMatches = useMemo(() => {
    return matches
      .filter(m => m.comp_level === 'qm')
      .sort((a, b) => (a.match_number || 0) - (b.match_number || 0));
  }, [matches]);

  // Current or latest played match
  const currentOrLatestMatch = useMemo(() => {
    if (qualMatches.length === 0) return null;
    // Look for match with scores completed
    const completed = qualMatches.filter(m => m.alliances.red.score !== null && m.alliances.red.score >= 0);
    if (completed.length > 0) {
      return completed[completed.length - 1];
    }
    return qualMatches[0];
  }, [qualMatches]);

  // Next upcoming qual match in general
  const nextGeneralQualMatch = useMemo(() => {
    return qualMatches.find(m => m.alliances.red.score === null || m.alliances.red.score === -1) || null;
  }, [qualMatches]);

  // Next match for our team (US)
  const ourNextMatch = useMemo(() => {
    const targetKey = `frc${activeHomeTeam}`;
    return qualMatches.find(m => {
      const hasUs = m.alliances.red.team_keys.includes(targetKey) || m.alliances.blue.team_keys.includes(targetKey);
      return hasUs && (m.alliances.red.score === null || m.alliances.red.score === -1);
    }) || null;
  }, [qualMatches, activeHomeTeam]);

  // Our team aggregated stats or TBA rank
  const ourStats = useMemo(() => {
    return teamsData.find(t => t.team_number === activeHomeTeam) || null;
  }, [teamsData, activeHomeTeam]);

  // Event progress statistics
  const eventProgress = useMemo(() => {
    const total = qualMatches.length;
    const played = qualMatches.filter(m => m.alliances.red.score !== null && m.alliances.red.score >= 0).length;
    const pct = total > 0 ? Math.round((played / total) * 100) : 0;
    return { total, played, pct, remaining: Math.max(0, total - played) };
  }, [qualMatches]);

  // Top offensive scoring team
  const topScorer = useMemo(() => {
    if (teamsData.length === 0) return null;
    return [...teamsData].sort((a, b) => {
      const oprA = a.tba_opr || 0;
      const oprB = b.tba_opr || 0;
      if (oprB !== oprA) return oprB - oprA;
      return (b.avg_fuel_scored || 0) - (a.avg_fuel_scored || 0);
    })[0];
  }, [teamsData]);

  // Helper to format countdown
  const getCountdownText = (match: TBAMatch | null) => {
    if (!match) return 'Complete';
    const matchTime = (match.predicted_time || match.time || 0) * 1000;
    if (matchTime <= 0) return 'On Schedule';
    const diff = matchTime - nowTimestamp;
    if (diff <= 0) return 'Queuing on Field';
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `In ~${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  // --- RENDER WIDGET CONTENT ---
  const renderWidgetContent = (type: PitWidgetType) => {
    switch (type) {
      case 'current_qual_match': {
        if (!currentOrLatestMatch) {
          return (
            <div className="flex flex-col items-center justify-center flex-1 text-center py-4 text-[#86868b] text-xs font-mono">
              <span>No match schedule loaded</span>
            </div>
          );
        }
        const m = currentOrLatestMatch;
        const isFinished = m.alliances.red.score !== null && m.alliances.red.score >= 0;
        const redScore = m.alliances.red.score ?? 0;
        const blueScore = m.alliances.blue.score ?? 0;
        const redWon = isFinished && redScore > blueScore;
        const blueWon = isFinished && blueScore > redScore;

        return (
          <div className="flex flex-col justify-between flex-1 gap-2 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                QUAL {m.match_number}
              </span>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold uppercase ${
                isFinished 
                  ? 'bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#86868b]' 
                  : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 animate-pulse'
              }`}>
                {isFinished ? 'FINAL SCORE' : 'LIVE ON FIELD'}
              </span>
            </div>

            {/* Red Alliance */}
            <div className={`p-2.5 rounded-2xl border flex items-center justify-between text-xs font-mono transition-colors ${
              redWon ? 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200' : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10'
            }`}>
              <div className="flex items-center gap-1.5 overflow-hidden">
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-bold">RED</span>
                <span className="truncate text-[11px] font-medium">
                  {m.alliances.red.team_keys.map(k => k.replace('frc', '')).join(', ')}
                </span>
              </div>
              <span className="font-bold text-sm ml-2">{isFinished ? redScore : '—'}</span>
            </div>

            {/* Blue Alliance */}
            <div className={`p-2.5 rounded-2xl border flex items-center justify-between text-xs font-mono transition-colors ${
              blueWon ? 'bg-[#0071e3]/10 border-[#0071e3]/30 text-[#0071e3] dark:text-[#3898ec]' : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10'
            }`}>
              <div className="flex items-center gap-1.5 overflow-hidden">
                <span className="px-2 py-0.5 rounded-full bg-[#0071e3] text-white text-[9px] font-bold">BLUE</span>
                <span className="truncate text-[11px] font-medium">
                  {m.alliances.blue.team_keys.map(k => k.replace('frc', '')).join(', ')}
                </span>
              </div>
              <span className="font-bold text-sm ml-2">{isFinished ? blueScore : '—'}</span>
            </div>
          </div>
        );
      }

      case 'next_qual_match': {
        const m = nextGeneralQualMatch;
        if (!m) {
          return (
            <div className="flex flex-col items-center justify-center flex-1 text-center py-4 text-[#86868b] text-xs font-mono">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mb-1" />
              <span>All scheduled quals complete</span>
            </div>
          );
        }

        return (
          <div className="flex flex-col justify-between flex-1 gap-2 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                QUAL {m.match_number}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                {getCountdownText(m)}
              </span>
            </div>

            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="p-2 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between">
                <span className="text-[9px] font-bold text-rose-700 dark:text-rose-300">RED ALLIANCE</span>
                <span className="font-medium text-rose-800 dark:text-rose-200">
                  {m.alliances.red.team_keys.map(k => k.replace('frc', '')).join(' • ')}
                </span>
              </div>
              <div className="p-2 rounded-2xl bg-[#0071e3]/10 border border-[#0071e3]/20 flex items-center justify-between">
                <span className="text-[9px] font-bold text-[#0071e3] dark:text-[#3898ec]">BLUE ALLIANCE</span>
                <span className="font-medium text-[#0071e3] dark:text-[#3898ec]">
                  {m.alliances.blue.team_keys.map(k => k.replace('frc', '')).join(' • ')}
                </span>
              </div>
            </div>

            {(() => {
              if (isFeatureDisabled) return null;
              const m13 = match13Matches?.[m.key];
              const sb = statboticsMatches?.[m.key];
              if (!m13 && !sb?.pred) {
                return (
                  <div className="text-[10px] text-[#86868b] font-mono text-center">
                    Next on field queue
                  </div>
                );
              }

              let isRedWin = false;
              let winProb = 50;
              let redScore = 0;
              let blueScore = 0;
              let sourceLabel = 'Match 13';

              if (m13) {
                const m13Any = m13 as any;
                const rProb = m13Any.red_win_prob ?? m13Any.pred?.red_win_prob ?? (m13Any.winner === 'red' ? (m13Any.win_prob ?? 0.5) : 1 - (m13Any.win_prob ?? 0.5));
                const bProb = m13Any.blue_win_prob ?? m13Any.pred?.blue_win_prob ?? (1 - rProb);
                isRedWin = (m13Any.winner ?? m13Any.pred?.winner) === 'red' || rProb >= bProb;
                winProb = Math.round((isRedWin ? rProb : bProb) * 100);
                redScore = m13Any.red_score_pred ?? m13Any.pred?.red_score ?? m13Any.pred?.redScore ?? 0;
                blueScore = m13Any.blue_score_pred ?? m13Any.pred?.blue_score ?? m13Any.pred?.blueScore ?? 0;
                sourceLabel = 'Match 13';
              } else if (sb?.pred) {
                const sbPred = sb.pred as any;
                isRedWin = sbPred.winner === 'red';
                winProb = Math.round(((isRedWin ? sbPred.red_win_prob : sbPred.blue_win_prob) || 0.5) * 100);
                redScore = sbPred.red_score ?? sbPred.redScore ?? 0;
                blueScore = sbPred.blue_score ?? sbPred.blueScore ?? 0;
                sourceLabel = 'Match 13';
              }

              return (
                <div className="flex items-center justify-between text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                  <span className="font-semibold">{sourceLabel}: {isRedWin ? 'RED' : 'BLUE'} {winProb}%</span>
                  <span>{redScore > 0 || blueScore > 0 ? `${redScore.toFixed(0)} - ${blueScore.toFixed(0)}` : 'Projected'}</span>
                </div>
              );
            })()}
          </div>
        );
      }

      case 'our_next_match': {
        const m = ourNextMatch;
        if (!m) {
          return (
            <div className="flex flex-col items-center justify-center flex-1 text-center py-4 text-[#86868b] text-xs font-mono">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mb-1" />
              <span>No more quals for Team #{activeHomeTeam}</span>
            </div>
          );
        }

        const isRed = m.alliances.red.team_keys.includes(`frc${activeHomeTeam}`);
        const allianceColor = isRed ? 'RED' : 'BLUE';
        const partners = (isRed ? m.alliances.red.team_keys : m.alliances.blue.team_keys)
          .filter(k => k !== `frc${activeHomeTeam}`)
          .map(k => k.replace('frc', ''));
        const opponents = (isRed ? m.alliances.blue.team_keys : m.alliances.red.team_keys)
          .map(k => k.replace('frc', ''));

        const m13Match = !isFeatureDisabled ? match13Matches?.[m.key] : undefined;
        const sbMatch = !isFeatureDisabled ? statboticsMatches?.[m.key] : undefined;
        let myProb: number | null = null;
        let projText = '';
        let predSource = 'Match 13';

        if (m13Match) {
          const m13Any = m13Match as any;
          const rProb = m13Any.red_win_prob ?? m13Any.pred?.red_win_prob ?? (m13Any.winner === 'red' ? (m13Any.win_prob ?? 0.5) : 1 - (m13Any.win_prob ?? 0.5));
          const bProb = m13Any.blue_win_prob ?? m13Any.pred?.blue_win_prob ?? (1 - rProb);
          myProb = Math.round((isRed ? rProb : bProb) * 100);
          const rScore = m13Any.red_score_pred ?? m13Any.pred?.red_score ?? m13Any.pred?.redScore;
          const bScore = m13Any.blue_score_pred ?? m13Any.pred?.blue_score ?? m13Any.pred?.blueScore;
          if (rScore != null && bScore != null) {
            projText = `Proj: ${Number(rScore).toFixed(0)} - ${Number(bScore).toFixed(0)}`;
          }
          predSource = 'Match 13';
        } else if (sbMatch?.pred) {
          const sbPred = sbMatch.pred as any;
          myProb = Math.round((isRed ? (sbPred.red_win_prob || 0.5) : (sbPred.blue_win_prob || 0.5)) * 100);
          projText = `Proj: ${(sbPred.red_score ?? sbPred.redScore)?.toFixed(0) || 0} - ${(sbPred.blue_score ?? sbPred.blueScore)?.toFixed(0) || 0}`;
          predSource = 'Match 13';
        }

        return (
          <div className="flex flex-col justify-between flex-1 gap-2 pt-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[#0071e3] text-white text-[10px] font-mono font-bold tracking-wider">
                  RADICUBS!
                </span>
                <span className="text-xs font-mono font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                  MATCH Q{m.match_number}
                </span>
              </div>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                isRed ? 'bg-rose-500 text-white' : 'bg-[#0071e3] text-white'
              }`}>
                {allianceColor} STATION
              </span>
            </div>

            <div className="p-2.5 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 space-y-1 text-[11px] font-mono">
              <div className="flex items-center justify-between text-[#1d1d1f] dark:text-[#f5f5f7]">
                <span className="text-[#86868b] text-[10px]">PARTNERS:</span>
                <span className="font-semibold">{partners.join(', ')}</span>
              </div>
              <div className="flex items-center justify-between text-[#86868b]">
                <span className="text-[10px]">OPPONENTS:</span>
                <span>{opponents.join(', ')}</span>
              </div>
            </div>

            {myProb != null && (
              <div className="flex items-center justify-between text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                <span>{predSource} Win Prob: <strong>{myProb}%</strong></span>
                {projText && <span>{projText}</span>}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] font-mono px-1">
              <span className="text-[#86868b]">Countdown:</span>
              <strong className="text-[#0071e3] dark:text-[#3898ec] font-semibold">
                {getCountdownText(m)}
              </strong>
            </div>
          </div>
        );
      }

      case 'our_team_status': {
        const rankNum = teamStatus?.qual?.ranking?.rank ?? ourStats?.tba_rank ?? '—';
        const record = teamStatus?.qual?.ranking?.record
          ? `${teamStatus.qual.ranking.record.wins}-${teamStatus.qual.ranking.record.losses}-${teamStatus.qual.ranking.record.ties}`
          : (ourStats?.tba_record || '—');
        const opr = ourStats?.tba_opr ? ourStats.tba_opr.toFixed(1) : '—';
        const dpr = ourStats?.tba_dpr ? ourStats.tba_dpr.toFixed(1) : '—';

        return (
          <div className="flex flex-col justify-between flex-1 gap-2 pt-2 font-mono">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[#0071e3] text-white text-[10px] font-bold">
                  RADICUBS!
                </span>
                <span className="text-xs font-bold text-[#1d1d1f] dark:text-[#f5f5f7] truncate max-w-[110px]">
                  #{activeHomeTeam} {activeHomeTeamName}
                </span>
              </div>
              <div className="text-right">
                <span className="text-base font-extrabold text-[#0071e3] dark:text-[#3898ec]">
                  #{rankNum}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10">
                <div className="text-[9px] text-[#86868b] uppercase">Record</div>
                <div className="text-xs font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">{record}</div>
              </div>
              <div className="p-2 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10">
                <div className="text-[9px] text-[#86868b] uppercase">TBA OPR</div>
                <div className="text-xs font-bold text-[#0071e3] dark:text-[#3898ec]">{opr}</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#86868b] border-t border-[#d6d6d6]/40 dark:border-white/10 pt-1.5">
              <span>DPR: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{dpr}</strong></span>
              {!isFeatureDisabled && (ourStats?.match13_xp != null || ourStats?.statbotics_epa != null) ? (
                <span>xP: <strong className="text-emerald-700 dark:text-emerald-400">{(ourStats.match13_xp ?? ourStats.statbotics_epa)?.toFixed(1)}</strong></span>
              ) : (
                <span>RPs: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{(teamStatus?.qual?.ranking as any)?.extra_stats?.[0] ?? '—'}</strong></span>
              )}
            </div>
          </div>
        );
      }

      case 'event_progress': {
        const { total, played, pct, remaining } = eventProgress;
        return (
          <div className="flex flex-col justify-between flex-1 gap-2 pt-2 font-mono">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                EVENT PROGRESS
              </span>
              <span className="text-xs font-bold text-[#0071e3] dark:text-[#3898ec]">
                {pct}%
              </span>
            </div>

            {/* Visual Progress Bar */}
            <div className="w-full bg-[#f5f5f7] dark:bg-[#2c2c2e] h-2.5 rounded-full overflow-hidden border border-[#d6d6d6]/40 dark:border-white/10">
              <div 
                className="bg-[#0071e3] h-full rounded-full transition-all duration-500" 
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="p-2 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10">
                <div className="text-[9px] text-[#86868b]">PLAYED</div>
                <div className="font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">{played} / {total}</div>
              </div>
              <div className="p-2 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10">
                <div className="text-[9px] text-[#86868b]">REMAINING</div>
                <div className="font-bold text-amber-600 dark:text-amber-400">{remaining}</div>
              </div>
            </div>

            <div className="text-[10px] text-[#86868b] text-center">
              Pacing ~7.5 mins / cycle
            </div>
          </div>
        );
      }

      case 'top_scorer_snapshot': {
        if (!topScorer) {
          return (
            <div className="flex flex-col items-center justify-center flex-1 text-center py-4 text-[#86868b] text-xs font-mono">
              <span>No team stats recorded</span>
            </div>
          );
        }

        return (
          <div className="flex flex-col justify-between flex-1 gap-2 pt-2 font-mono">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span className="text-xs font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                  #{topScorer.team_number}
                </span>
              </div>
              <span className="text-[10px] text-[#86868b] truncate max-w-[90px]">
                {topScorer.team_name}
              </span>
            </div>

            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center">
              <div className="text-[9px] text-amber-800 dark:text-amber-300 uppercase font-semibold">TBA OPR</div>
              <div className="text-base font-extrabold text-[#0071e3] dark:text-[#3898ec]">
                {topScorer.tba_opr ? topScorer.tba_opr.toFixed(1) : '—'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px] text-[#86868b] border-t border-[#d6d6d6]/40 dark:border-white/10 pt-1.5">
              <div>Driver: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{topScorer.avg_driver_skill ? `${topScorer.avg_driver_skill.toFixed(1)}★` : '—'}</strong></div>
              <div>Defense: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{topScorer.avg_defense_rating ? `${topScorer.avg_defense_rating.toFixed(1)}★` : '—'}</strong></div>
            </div>
          </div>
        );
      }

      case 'playoff_alliance_alert': {
        const allianceName = teamStatus?.alliance?.name || 'Alliance Hunting';
        const pickNum = teamStatus?.alliance?.pick;

        return (
          <div className="flex flex-col justify-between flex-1 gap-2 pt-2 font-mono">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                PLAYOFF OUTLOOK
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] font-semibold">
                ELIMS
              </span>
            </div>

            <div className="p-2.5 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 space-y-1">
              <div className="text-[10px] text-[#86868b] uppercase">Status</div>
              <div className="text-xs font-bold text-[#0071e3] dark:text-[#3898ec] truncate">
                {allianceName} {pickNum !== undefined ? `(Pick ${pickNum})` : ''}
              </div>
            </div>

            <div className="text-[10px] text-[#86868b] text-center">
              Strategy Picklists Active
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  // Render a single square container
  const renderSquare = (
    slotKey: 'slot1' | 'slot2' | 'slot3',
    currentWidget: PitWidgetType,
    setSlot: React.Dispatch<React.SetStateAction<PitWidgetType>>
  ) => {
    const isPinned = displayConfig[slotKey].isPinned;
    const widgetDef = ALL_WIDGET_TYPES.find(w => w.type === currentWidget) || ALL_WIDGET_TYPES[0];
    const Icon = widgetDef.icon;

    return (
      <div 
        id={`pit-info-square-${slotKey}`}
        className="flex flex-col justify-between p-4 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 shadow-xs hover:border-[#0071e3]/50 transition-all min-h-[200px] group relative"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[#d6d6d6]/40 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Icon className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#3898ec]" />
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7]">
              {widgetDef.label}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* Step Left / Right */}
            <button
              onClick={() => handleStepWidget(slotKey, 'prev', currentWidget, setSlot)}
              className="p-1.5 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
              title="Previous Widget"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <button
              onClick={() => handleStepWidget(slotKey, 'next', currentWidget, setSlot)}
              className="p-1.5 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
              title="Next Widget"
            >
              <ChevronRight className="w-3 h-3" />
            </button>

            {/* Pin Button */}
            <button
              onClick={() => handleTogglePin(slotKey, currentWidget)}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                isPinned 
                  ? 'text-[#0071e3] dark:text-[#3898ec] bg-[#0071e3]/10 dark:bg-[#0071e3]/20' 
                  : 'text-[#86868b] hover:text-[#1d1d1f] hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e]'
              }`}
              title={isPinned ? "Pinned (click to unpin & auto-cycle)" : "Unpinned (click to pin this view)"}
            >
              {isPinned ? <Pin className="w-3 h-3 fill-current" /> : <PinOff className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {/* Dynamic Body */}
        {renderWidgetContent(currentWidget)}

        {/* Bottom Status Bar: Cycling or Pinned Indicator */}
        <div className="mt-2.5 pt-2 border-t border-[#d6d6d6]/40 dark:border-white/10 flex items-center justify-between text-[9px] font-mono text-[#86868b]">
          {isPinned ? (
            <span className="flex items-center gap-1.5 text-[#0071e3] dark:text-[#3898ec] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0071e3] dark:bg-[#3898ec]" />
              PINNED
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <RotateCw className="w-2.5 h-2.5 animate-spin" />
              CYCLE ({displayConfig.cycleIntervalSeconds || 8}s)
            </span>
          )}

          <span className="text-[#86868b]">
            {ALL_WIDGET_TYPES.findIndex(w => w.type === currentWidget) + 1}/{ALL_WIDGET_TYPES.length}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
      {renderSquare('slot1', slot1Widget, setSlot1Widget)}
      {renderSquare('slot2', slot2Widget, setSlot2Widget)}
      {renderSquare('slot3', slot3Widget, setSlot3Widget)}
    </div>
  );
};
