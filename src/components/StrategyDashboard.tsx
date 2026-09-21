import React, { useState, useMemo } from 'react';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Search, 
  Download, 
  Trash2, 
  Users,
  Star,
  Shield,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Activity
} from 'lucide-react';
import { TeamAggregatedStats, StatboticsMatch } from '../types';
import { getActiveHomeTeam } from '../lib/scoutingStore';
import { TeamAvatar } from './strategy/TeamAvatar';
import { TeamBadge } from './ui/TeamBadge';

interface StrategyDashboardProps {
  teamsData: TeamAggregatedStats[];
  onSelectTeam: (team: TeamAggregatedStats) => void;
  onScoutTeam: (teamNumber: string) => void;
  onRefreshTBA?: () => void;
  isLoadingTBA?: boolean;
  activeEventKey?: string;
  matchesCount?: number;
  statboticsMatches?: Record<string, StatboticsMatch>;
  isStatboticsOffline?: boolean;
  isLoadingStatbotics?: boolean;
  statboticsDisabled?: boolean;
  isMatch13Offline?: boolean;
  isLoadingMatch13?: boolean;
  match13Disabled?: boolean;
}

type SortField = 'tba_rank' | 'tba_opr' | 'statbotics_epa' | 'match13_xp' | 'avg_driver_skill' | 'avg_defense_rating' | 'movement_rate' | 'breakdowns_reported' | 'matches_scouted' | 'team_number';
type SortOrder = 'asc' | 'desc';

export const StrategyDashboard: React.FC<StrategyDashboardProps> = ({
  teamsData,
  onSelectTeam,
  onScoutTeam,
  onRefreshTBA,
  isLoadingTBA = false,
  activeEventKey = '2026txfar',
  matchesCount = 0,
  isStatboticsOffline = false,
  isLoadingStatbotics = false,
  statboticsDisabled = false,
  isMatch13Offline,
  isLoadingMatch13,
  match13Disabled
}) => {
  const isFeatureDisabled = match13Disabled !== undefined ? match13Disabled : statboticsDisabled;
  const isFeatureOffline = isMatch13Offline !== undefined ? isMatch13Offline : isStatboticsOffline;
  const isFeatureLoading = isLoadingMatch13 !== undefined ? isLoadingMatch13 : isLoadingStatbotics;
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(1);
  const [sortField, setSortField] = useState<SortField>('tba_rank');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [playstyleFilter, setPlaystyleFilter] = useState<string>('ALL');
  
  // Alliance Picklist State
  const [showPicklistDrawer, setShowPicklistDrawer] = useState<boolean>(false);
  const [picklist, setPicklist] = useState<{
    round1: string[];
    round2: string[];
    backups: string[];
  }>({
    round1: [],
    round2: [],
    backups: []
  });

  const handleSort = (field: SortField) => {
    if (isFeatureDisabled && (field === 'statbotics_epa' || field === 'match13_xp')) return;
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      // For rank and team number, default to ascending (rank 1 at top)
      setSortOrder(field === 'tba_rank' || field === 'team_number' ? 'asc' : 'desc');
    }
  };

  // Filter and sort teams
  const processedTeams = useMemo(() => {
    let list = [...teamsData];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(t => 
        t.team_number.includes(q) || 
        t.team_name.toLowerCase().includes(q) ||
        (t.city && t.city.toLowerCase().includes(q))
      );
    }

    if (playstyleFilter !== 'ALL') {
      list = list.filter(t => t.dominant_playstyle === playstyleFilter);
    }

    const effectiveSortField = (isFeatureDisabled && (sortField === 'statbotics_epa' || sortField === 'match13_xp')) ? 'tba_opr' : sortField;

    list.sort((a, b) => {
      let valA: number = 0;
      let valB: number = 0;

      if (effectiveSortField === 'team_number') {
        valA = parseInt(a.team_number, 10) || 0;
        valB = parseInt(b.team_number, 10) || 0;
      } else if (effectiveSortField === 'tba_rank') {
        // Teams with no rank go to bottom
        valA = a.tba_rank && a.tba_rank > 0 ? a.tba_rank : 9999;
        valB = b.tba_rank && b.tba_rank > 0 ? b.tba_rank : 9999;
      } else if (effectiveSortField === 'match13_xp' || effectiveSortField === 'statbotics_epa') {
        valA = a.match13_xp ?? a.statbotics_epa ?? 0;
        valB = b.match13_xp ?? b.statbotics_epa ?? 0;
      } else {
        valA = Number((a as any)[effectiveSortField]) || 0;
        valB = Number((b as any)[effectiveSortField]) || 0;
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [teamsData, searchQuery, playstyleFilter, sortField, sortOrder, isFeatureDisabled]);

  // Leaders for KPI summary
  const leaderRank = useMemo(() => {
    const ranked = [...teamsData].filter(t => t.tba_rank && t.tba_rank > 0).sort((a, b) => (a.tba_rank || 999) - (b.tba_rank || 999));
    return ranked[0] || [...teamsData].sort((a, b) => (b.tba_opr || 0) - (a.tba_opr || 0))[0];
  }, [teamsData]);

  const leaderOPR = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.tba_opr || 0) - (a.tba_opr || 0))[0];
  }, [teamsData]);

  const leaderEPA = useMemo(() => {
    return [...teamsData]
      .filter(t => (t.match13_xp != null && t.match13_xp > 0) || (t.statbotics_epa != null && t.statbotics_epa > 0))
      .sort((a, b) => ((b.match13_xp ?? b.statbotics_epa) || 0) - ((a.match13_xp ?? a.statbotics_epa) || 0))[0];
  }, [teamsData]);

  const leaderDriver = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.avg_driver_skill || 0) - (a.avg_driver_skill || 0))[0];
  }, [teamsData]);

  const leaderDefense = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.avg_defense_rating || 0) - (a.avg_defense_rating || 0))[0];
  }, [teamsData]);

  const addToPicklist = (teamNum: string, category: 'round1' | 'round2' | 'backups' = 'round1') => {
    setPicklist(prev => {
      const cleanR1 = prev.round1.filter(t => t !== teamNum);
      const cleanR2 = prev.round2.filter(t => t !== teamNum);
      const cleanBk = prev.backups.filter(t => t !== teamNum);
      return {
        ...prev,
        [category]: [...(category === 'round1' ? cleanR1 : category === 'round2' ? cleanR2 : cleanBk), teamNum]
      };
    });
  };

  const removeFromPicklist = (teamNum: string) => {
    setPicklist(prev => ({
      round1: prev.round1.filter(t => t !== teamNum),
      round2: prev.round2.filter(t => t !== teamNum),
      backups: prev.backups.filter(t => t !== teamNum)
    }));
  };

  const exportToCSV = () => {
    const headers = [
      'Team Number',
      'Team Name',
      'City',
      'State',
      'TBA Rank',
      'TBA Record',
      'TBA OPR',
      'TBA DPR',
      ...(!isFeatureDisabled ? [
        'Match 13 Total xP',
        'Match 13 Auto xP',
        'Match 13 Teleop xP',
        'Match 13 Endgame xP',
        'Match 13 Sim Rank'
      ] : []),
      'Matches Scouted',
      'Avg Driver Skill',
      'Avg Defense Rating',
      'Auto Movement Rate',
      'Breakdown Rate',
      'Breakdowns Reported'
    ];

    const rows = processedTeams.map(t => [
      t.team_number,
      `"${t.team_name}"`,
      `"${t.city || ''}"`,
      `"${t.state_prov || ''}"`,
      t.tba_rank || '',
      `"${t.tba_record || ''}"`,
      t.tba_opr || '',
      t.tba_dpr || '',
      ...(!isFeatureDisabled ? [
        (t.match13_xp ?? t.statbotics_epa) ?? '',
        (t.match13_auto_xp ?? t.statbotics_auto_epa) ?? '',
        (t.match13_teleop_xp ?? t.statbotics_teleop_epa) ?? '',
        (t.match13_endgame_xp ?? t.statbotics_endgame_epa) ?? '',
        t.match13_sim_rank ?? ''
      ] : []),
      t.matches_scouted,
      t.avg_driver_skill,
      t.avg_defense_rating,
      `${t.movement_rate ?? t.auto_move_rate}%`,
      `${t.breakdown_rate ?? 0}%`,
      t.breakdowns_reported ?? t.disabled_count
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `FRC7503_Strategy_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      
      {/* Header & Page Title */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#d6d6d6]/60 dark:border-white/10 pb-6">
        <div>
          <h1 className="text-3xl sm:text-[32px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tracking-tight">
            Strategy & Team Telemetry
          </h1>
          <p className="text-sm text-[#86868b] mt-1">
            Aggregated match data and performance metrics for alliance evaluation
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <button
            id="toggle-picklist-drawer-btn"
            onClick={() => setShowPicklistDrawer(prev => !prev)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-all shadow-none cursor-pointer ${
              showPicklistDrawer
                ? 'bg-[#0071e3] text-white shadow-xs'
                : 'bg-white dark:bg-[#1d1d1f] text-[#1d1d1f] dark:text-[#f5f5f7] border border-[#d6d6d6]/60 dark:border-white/10 hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Target Board ({picklist.round1.length + picklist.round2.length + picklist.backups.length})</span>
          </button>

          <button
            id="export-csv-btn"
            onClick={exportToCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 text-xs font-medium text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] transition-all shadow-none cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#86868b]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* TBA Telemetry & Event Synchronization Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 rounded-full bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 text-xs shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-1.5 text-[#0071e3] dark:text-[#3898ec] font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#0071e3] dark:text-[#3898ec]" />
            <span>The Blue Alliance Live</span>
          </div>
          <span className="text-[#d6d6d6] dark:text-white/15">|</span>
          <span className="font-mono text-[#86868b]">
            Event: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-semibold">{activeEventKey}</strong>
          </span>
          <span className="text-[#d6d6d6] dark:text-white/15">|</span>
          <span className="font-mono text-[#86868b]">
            <strong className="text-[#1d1d1f] dark:text-[#f5f5f7] font-semibold">{teamsData.length}</strong> Registered Teams
          </span>
          {matchesCount > 0 && (
            <>
              <span className="text-[#d6d6d6] dark:text-white/15">|</span>
              <span className="font-mono text-[#86868b]">
                <strong className="text-[#1d1d1f] dark:text-[#f5f5f7] font-semibold">{matchesCount}</strong> Scheduled Matches
              </span>
            </>
          )}
          {!isFeatureDisabled && (
            <>
              <span className="text-[#d6d6d6] dark:text-white/15">|</span>
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className={`w-2 h-2 rounded-full shrink-0 ${isFeatureOffline ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                <span className="text-[#86868b]">
                  Match 13 xP:{' '}
                  <strong className={isFeatureOffline ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-emerald-600 dark:text-emerald-400 font-semibold'}>
                    {isFeatureOffline ? 'Offline (Fallbacks Active)' : 'Live Connected'}
                  </strong>
                </span>
              </div>
            </>
          )}
        </div>

        {onRefreshTBA && (
          <button
            id="refresh-tba-btn"
            type="button"
            onClick={onRefreshTBA}
            disabled={isLoadingTBA || isFeatureLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 font-medium text-xs text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-[#e8e8ed] dark:hover:bg-[#38383a] transition-all disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0071e3] dark:text-[#3898ec] ${isLoadingTBA || isFeatureLoading ? 'animate-spin' : ''}`} />
            <span>{isLoadingTBA || isFeatureLoading ? 'Syncing...' : 'Sync Data Sources'}</span>
          </button>
        )}
      </div>

      {/* Persistent Match 13 Offline Notification Banner */}
      {!isFeatureDisabled && isFeatureOffline && (
        <div 
          id="match13-offline-persistent-banner"
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-5 py-3.5 rounded-[20px] bg-amber-500/10 dark:bg-amber-500/10 border border-amber-500/25 text-amber-950 dark:text-amber-100 text-xs shadow-xs"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5 sm:mt-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <strong className="font-semibold text-amber-950 dark:text-amber-100 text-sm">
                  Match 13 xP Metrics Currently Offline
                </strong>
                <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase bg-amber-500/20 text-amber-950 dark:text-amber-200 border border-amber-500/30">
                  Match 13 Unavailable
                </span>
              </div>
              <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90 mt-0.5 leading-relaxed">
                Live Match 13 event data is currently unreachable or unpopulated for event <code className="font-mono font-bold uppercase bg-amber-500/20 px-1.5 py-0.5 rounded-full">{activeEventKey}</code>. 
                The system is actively utilizing calibrated fallback models (The Blue Alliance OPR, historical archive baselines, and local scouted points).
              </p>
            </div>
          </div>
          {onRefreshTBA && (
            <button
              type="button"
              onClick={onRefreshTBA}
              disabled={isLoadingTBA || isFeatureLoading}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#1d1d1f] border border-amber-500/30 hover:bg-amber-500/10 text-amber-950 dark:text-amber-100 font-medium text-xs transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
              title="Attempt to reconnect and fetch live Match 13 data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingTBA || isFeatureLoading ? 'animate-spin' : ''}`} />
              <span>{isLoadingTBA || isFeatureLoading ? 'Re-checking...' : 'Retry Match 13'}</span>
            </button>
          )}
        </div>
      )}

      {/* Clean Leader Highlights Banner */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${isFeatureDisabled ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-3.5`}>
        {leaderRank && (
          <div className="p-5 rounded-[24px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 flex items-center justify-between shadow-xs transition-all hover:border-[#0071e3]/40">
            <div>
              <span className="text-xs font-medium text-[#86868b]">
                TBA Event Leader
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xl font-mono font-bold text-[#0071e3] dark:text-[#3898ec]">
                  #{leaderRank.team_number}
                </span>
                <span className="text-xs text-[#1d1d1f] dark:text-[#f5f5f7] truncate max-w-[110px] font-medium">
                  {leaderRank.team_name}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-mono font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                {leaderRank.tba_rank ? `Rank #${leaderRank.tba_rank}` : (leaderRank.tba_opr ? `${leaderRank.tba_opr.toFixed(1)} OPR` : '—')}
              </span>
              <span className="text-[11px] text-[#86868b] block mt-0.5">
                {leaderRank.tba_record || 'official TBA'}
              </span>
            </div>
          </div>
        )}

        {!isFeatureDisabled && leaderEPA && (
          <div className="p-5 rounded-[24px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 flex items-center justify-between shadow-xs transition-all hover:border-[#0071e3]/40">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-[#86868b]">
                  Top Match 13 xP
                </span>
                {isFeatureOffline && (
                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                    Offline
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <TeamAvatar
                  teamNumber={leaderEPA.team_number}
                  teamName={leaderEPA.team_name}
                  size={26}
                />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    #{leaderEPA.team_number}
                  </span>
                  <span className="text-xs text-[#1d1d1f] dark:text-[#f5f5f7] truncate max-w-[110px] font-medium">
                    {leaderEPA.team_name}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {(leaderEPA.match13_xp ?? leaderEPA.statbotics_epa)?.toFixed(1)}
              </span>
              <span className="text-[11px] text-[#86868b] block mt-0.5">
                {isFeatureOffline
                  ? ((leaderEPA.match13_source ?? leaderEPA.statbotics_source) === 'opr' ? 'OPR calibrated' : 'archive baseline')
                  : 'live event xP'}
              </span>
            </div>
          </div>
        )}

        {leaderOPR && (
          <div className="p-5 rounded-[24px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 flex items-center justify-between shadow-xs transition-all hover:border-[#0071e3]/40">
            <div>
              <span className="text-xs font-medium text-[#86868b]">
                Highest TBA OPR
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <TeamAvatar
                  teamNumber={leaderOPR.team_number}
                  teamName={leaderOPR.team_name}
                  size={26}
                />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-mono font-bold text-[#0071e3] dark:text-[#3898ec]">
                    #{leaderOPR.team_number}
                  </span>
                  <span className="text-xs text-[#1d1d1f] dark:text-[#f5f5f7] truncate max-w-[110px] font-medium">
                    {leaderOPR.team_name}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-mono font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                {leaderOPR.tba_opr?.toFixed(1) || '—'}
              </span>
              <span className="text-[11px] text-[#86868b] block mt-0.5">official TBA OPR</span>
            </div>
          </div>
        )}

        {leaderDriver && (
          <div className="p-5 rounded-[24px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 flex items-center justify-between shadow-xs transition-all hover:border-[#0071e3]/40">
            <div>
              <span className="text-xs font-medium text-[#86868b]">
                Top Driver Rating
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <TeamAvatar
                  teamNumber={leaderDriver.team_number}
                  teamName={leaderDriver.team_name}
                  size={26}
                />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-mono font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                    #{leaderDriver.team_number}
                  </span>
                  <span className="text-xs text-[#1d1d1f] dark:text-[#f5f5f7] truncate max-w-[110px] font-medium">
                    {leaderDriver.team_name}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1 text-[#1d1d1f] dark:text-[#f5f5f7]">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span className="text-2xl font-mono font-semibold">
                  {leaderDriver.avg_driver_skill ? leaderDriver.avg_driver_skill.toFixed(1) : '—'}
                </span>
              </div>
              <span className="text-[11px] text-[#86868b] block mt-0.5">scouted driver avg</span>
            </div>
          </div>
        )}
      </div>

      {/* Target Board Drawer (Clean, Restrained) */}
      {showPicklistDrawer && (
        <div className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#d6d6d6]/60 dark:border-white/10 pb-3">
            <h3 className="text-base font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              Alliance Target Board
            </h3>
            <span className="text-xs text-[#86868b]">
              Quickly draft target teams for alliance selection
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1st Pick Targets */}
            <div className="p-4 rounded-[20px] bg-[#f5f5f7] dark:bg-[#2c2c2e]/60 border border-[#d6d6d6]/40 dark:border-white/5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0071e3] dark:text-[#3898ec]">
                  1st Pick Targets
                </span>
                <span className="text-[11px] font-mono text-[#86868b]">{picklist.round1.length}</span>
              </div>
              <div className="space-y-2 min-h-[50px]">
                {picklist.round1.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between px-3 py-2 rounded-full bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/50 dark:border-white/10 text-xs shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#0071e3] dark:text-[#3898ec]">#{tNum}</span>
                        <span className="text-[#1d1d1f] dark:text-[#f5f5f7] font-medium truncate max-w-[110px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#86868b] text-[11px]">{tObj?.avg_overall_rating || '—'}</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-[#86868b] hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2nd Pick Targets */}
            <div className="p-4 rounded-[20px] bg-[#f5f5f7] dark:bg-[#2c2c2e]/60 border border-[#d6d6d6]/40 dark:border-white/5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  2nd Pick Targets
                </span>
                <span className="text-[11px] font-mono text-[#86868b]">{picklist.round2.length}</span>
              </div>
              <div className="space-y-2 min-h-[50px]">
                {picklist.round2.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between px-3 py-2 rounded-full bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/50 dark:border-white/10 text-xs shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">#{tNum}</span>
                        <span className="text-[#1d1d1f] dark:text-[#f5f5f7] font-medium truncate max-w-[110px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#86868b] text-[11px]">{tObj?.avg_overall_rating || '—'}</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-[#86868b] hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Backups */}
            <div className="p-4 rounded-[20px] bg-[#f5f5f7] dark:bg-[#2c2c2e]/60 border border-[#d6d6d6]/40 dark:border-white/5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#86868b]">
                  Backups & Defense
                </span>
                <span className="text-[11px] font-mono text-[#86868b]">{picklist.backups.length}</span>
              </div>
              <div className="space-y-2 min-h-[50px]">
                {picklist.backups.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between px-3 py-2 rounded-full bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/50 dark:border-white/10 text-xs shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">#{tNum}</span>
                        <span className="text-[#1d1d1f] dark:text-[#f5f5f7] font-medium truncate max-w-[110px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#86868b] text-[11px]">{tObj?.avg_overall_rating || '—'}</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-[#86868b] hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[24px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 shadow-xs">
        
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#86868b]" />
          <input
            id="team-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search team #, nickname, city..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-xs text-[#1d1d1f] dark:text-[#f5f5f7] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none transition-all"
          />
        </div>

        {/* Controls: Confidence & Playstyle */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#86868b] whitespace-nowrap font-medium">
              Confidence:
            </label>
            <select
              id="confidence-threshold-select"
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(parseInt(e.target.value, 10))}
              className="px-3 py-1.5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-xs font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] cursor-pointer"
            >
              <option value={1}>≥1 Match</option>
              <option value={3}>≥3 Matches</option>
              <option value={5}>≥5 Matches</option>
            </select>
          </div>

          <div className="flex items-center gap-1 text-xs bg-[#f5f5f7] dark:bg-[#2c2c2e] p-1 rounded-full border border-[#d6d6d6]/40 dark:border-white/10">
            <span className="text-[#86868b] ml-2 mr-1 text-[11px] font-medium">Style:</span>
            {['ALL', 'Cycles', 'Feeds', 'Defense'].map((ps) => (
              <button
                key={ps}
                id={`filter-playstyle-${ps.toLowerCase()}`}
                onClick={() => setPlaystyleFilter(ps)}
                className={`px-3 py-1 rounded-full text-xs transition-all cursor-pointer ${
                  playstyleFilter === ps
                    ? 'bg-[#0071e3] text-white font-medium shadow-xs'
                    : 'text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                }`}
              >
                {ps}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Main Data Table */}
      <div className="rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table id="strategy-picklist-table" className="w-full text-left text-xs">
            
            {/* Header */}
            <thead className="bg-[#f5f5f7]/80 dark:bg-[#161617] border-b border-[#d6d6d6]/60 dark:border-white/10 text-[#86868b] select-none text-[11px] tracking-wider uppercase">
              <tr>
                {/* TBA Rank */}
                <th 
                  onClick={() => handleSort('tba_rank')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors text-center w-20"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>RANK</span>
                    {sortField === 'tba_rank' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>
                
                {/* Team Number */}
                <th 
                  onClick={() => handleSort('team_number')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>TEAM</span>
                    {sortField === 'team_number' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* TBA OPR */}
                <th 
                  onClick={() => handleSort('tba_opr')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>TBA OPR</span>
                    {sortField === 'tba_opr' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Match 13 xP */}
                {!isFeatureDisabled && (
                  <th 
                    onClick={() => handleSort('match13_xp')}
                    className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors text-center"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">MATCH 13 xP</span>
                      {isFeatureOffline && (
                        <span 
                          className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-500/30 uppercase"
                          title="Match 13 xP metrics are offline. Fallback values (OPR, archive, or scouting) are displayed."
                        >
                          OFFLINE
                        </span>
                      )}
                      {(sortField === 'match13_xp' || sortField === 'statbotics_epa') ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-30" />
                      )}
                    </div>
                  </th>
                )}

                {/* Driver Skill */}
                <th 
                  onClick={() => handleSort('avg_driver_skill')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>DRIVER</span>
                    {sortField === 'avg_driver_skill' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Defense Rating */}
                <th 
                  onClick={() => handleSort('avg_defense_rating')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>DEFENSE</span>
                    {sortField === 'avg_defense_rating' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Auto Move % */}
                <th 
                  onClick={() => handleSort('movement_rate')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>AUTO MOVE</span>
                    {sortField === 'movement_rate' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Breakdown Rate */}
                <th 
                  onClick={() => handleSort('breakdowns_reported')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors text-center hidden sm:table-cell"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>BREAKDOWNS</span>
                    {sortField === 'breakdowns_reported' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Matches Scouted */}
                <th 
                  onClick={() => handleSort('matches_scouted')}
                  className="py-3.5 px-3 font-semibold hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>SCOUTED</span>
                    {sortField === 'matches_scouted' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" /> : <ArrowDown className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Actions */}
                <th className="py-3.5 px-3 font-semibold text-right pr-5">ACTIONS</th>
              </tr>
            </thead>

            {/* Body */}
            <tbody className="divide-y divide-[#d6d6d6]/40 dark:divide-white/5">
              {processedTeams.map((team, idx) => {
                const isUnderThreshold = team.matches_scouted < confidenceThreshold;

                return (
                  <tr
                    key={team.team_number}
                    id={`team-row-${team.team_number}`}
                    onClick={() => onSelectTeam(team)}
                    className={`group cursor-pointer transition-colors hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e]/50 ${
                      isUnderThreshold ? 'opacity-85 hover:opacity-100' : 'opacity-100'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-3 px-3 text-center font-mono text-xs">
                      {team.tba_rank ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="font-semibold text-[#0071e3] dark:text-[#3898ec]">
                            #{team.tba_rank}
                          </span>
                          {team.tba_record && (
                            <span className="text-[10px] text-[#86868b]">
                              {team.tba_record}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#86868b]">#{idx + 1}</span>
                      )}
                    </td>

                    {/* Team Info */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <TeamAvatar
                          teamNumber={team.team_number}
                          teamName={team.team_name}
                          size={30}
                        />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-sm text-[#0071e3] dark:text-[#3898ec]">
                              {team.team_number}
                            </span>
                            {team.team_number === getActiveHomeTeam() && (
                              <span className="px-2 py-0.5 rounded-full bg-[#0071e3] text-white text-[9px] font-mono font-bold tracking-wider shadow-xs">
                                RADICUBS
                              </span>
                            )}
                          </div>
                          <span className="text-[#1d1d1f] dark:text-[#f5f5f7] font-medium text-xs truncate max-w-[140px] sm:max-w-[200px]">
                            {team.team_name}
                          </span>
                          {(team.city || team.state_prov) && (
                            <span className="text-[10px] text-[#86868b] truncate max-w-[140px]">
                              {[team.city, team.state_prov].filter(Boolean).join(', ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* TBA OPR */}
                    <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                      {team.tba_opr && team.tba_opr > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10">
                          {team.tba_opr.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-[#86868b]">—</span>
                      )}
                    </td>

                    {/* Match 13 xP */}
                    {!isFeatureDisabled && (
                      <td className="py-3 px-3 text-center font-mono text-xs">
                        {(team.match13_xp != null || team.statbotics_epa != null) ? (
                          <div 
                            className="inline-flex flex-col items-center"
                            title={
                              (team.match13_source ?? team.statbotics_source) === 'live' 
                                ? 'Live Match 13 event Expected Points (xP)' 
                                : (team.match13_source ?? team.statbotics_source) === 'opr' 
                                ? 'TBA Event OPR (Calibrated Offensive Points Added)' 
                                : (team.match13_source ?? team.statbotics_source) === 'archive'
                                ? 'Historical Baseline Points'
                                : 'Average points from scouted matches'
                            }
                          >
                            <div className="flex items-center gap-1">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                                {(() => {
                                  const val = team.match13_xp ?? team.statbotics_epa;
                                  return val != null && !isNaN(Number(val)) ? Number(val).toFixed(1) : '—';
                                })()}
                              </span>
                              {(team.match13_source ?? team.statbotics_source) && (team.match13_source ?? team.statbotics_source) !== 'live' && (
                                <span className="text-[9px] uppercase px-1.5 py-0.5 rounded-full font-sans font-medium text-[#86868b] bg-[#f5f5f7] dark:bg-[#2c2c2e]">
                                  {(team.match13_source ?? team.statbotics_source) === 'opr' ? 'OPR' : (team.match13_source ?? team.statbotics_source) === 'archive' ? 'HIST' : 'SCOUT'}
                                </span>
                              )}
                            </div>
                            {((team.match13_auto_xp ?? team.statbotics_auto_epa) != null || (team.match13_teleop_xp ?? team.statbotics_teleop_epa) != null) && (
                              <span className="text-[10px] text-[#86868b] mt-0.5">
                                A:{(() => {
                                  const a = team.match13_auto_xp ?? team.statbotics_auto_epa;
                                  return a != null && !isNaN(Number(a)) ? Number(a).toFixed(0) : 0;
                                })()} T:{(() => {
                                  const t = team.match13_teleop_xp ?? team.statbotics_teleop_epa;
                                  return t != null && !isNaN(Number(t)) ? Number(t).toFixed(0) : 0;
                                })()}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#86868b]">—</span>
                        )}
                      </td>
                    )}

                    {/* Driver Skill */}
                    <td className="py-3 px-3">
                      {team.matches_scouted > 0 && team.avg_driver_skill > 0 ? (
                        <div className="flex items-center gap-1 text-[#1d1d1f] dark:text-[#f5f5f7] font-mono text-xs">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span className="font-semibold">{team.avg_driver_skill.toFixed(1)}</span>
                          <span className="text-[10px] text-[#86868b]">/ 5</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#86868b] font-mono">Unscouted</span>
                      )}
                    </td>

                    {/* Defense Rating */}
                    <td className="py-3 px-3">
                      {team.matches_scouted > 0 && team.avg_defense_rating > 0 ? (
                        <div className="flex items-center gap-1 text-[#1d1d1f] dark:text-[#f5f5f7] font-mono text-xs">
                          <Shield className="w-3.5 h-3.5 text-[#0071e3]" />
                          <span className="font-semibold">{team.avg_defense_rating.toFixed(1)}</span>
                          <span className="text-[10px] text-[#86868b]">/ 5</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#86868b] font-mono">—</span>
                      )}
                    </td>

                    {/* Auto Move % */}
                    <td className="py-3 px-3 text-center font-mono text-xs">
                      {team.matches_scouted > 0 ? (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          (team.movement_rate ?? team.auto_move_rate) >= 75
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : (team.movement_rate ?? team.auto_move_rate) >= 40
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                        }`}>
                          {team.movement_rate ?? team.auto_move_rate}%
                        </span>
                      ) : (
                        <span className="text-[#86868b]">—</span>
                      )}
                    </td>

                    {/* Breakdowns */}
                    <td className="py-3 px-3 text-center font-mono text-xs hidden sm:table-cell">
                      {team.matches_scouted > 0 ? (
                        (team.breakdowns_reported ?? team.disabled_count) > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[11px] font-medium border border-rose-500/20">
                            {team.breakdowns_reported ?? team.disabled_count} reported
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                            None
                          </span>
                        )
                      ) : (
                        <span className="text-[#86868b]">—</span>
                      )}
                    </td>

                    {/* Matches Scouted */}
                    <td className="py-3 px-3 text-center font-mono text-xs text-[#86868b]">
                      {team.matches_scouted}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3 text-right pr-5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          id={`quick-scout-team-${team.team_number}`}
                          onClick={() => onScoutTeam(team.team_number)}
                          title="Scout match for team"
                          className="px-3 py-1 rounded-full border border-[#d6d6d6]/60 dark:border-white/10 hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] text-[11px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] transition-all cursor-pointer shadow-xs"
                        >
                          Scout
                        </button>
                        <button
                          id={`add-picklist-team-${team.team_number}`}
                          onClick={() => addToPicklist(team.team_number, 'round1')}
                          title="Add to Target Board"
                          className="px-3 py-1 rounded-full bg-[#0071e3]/10 hover:bg-[#0071e3] text-[#0071e3] hover:text-white dark:bg-[#0071e3]/20 dark:hover:bg-[#0071e3] dark:text-[#3898ec] dark:hover:text-white text-[11px] font-medium transition-all cursor-pointer shadow-xs"
                        >
                          +Target
                        </button>
                      </div>
                    </td>

                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer info summary */}
        <div className="px-5 py-3.5 bg-[#f5f5f7]/80 dark:bg-[#161617] border-t border-[#d6d6d6]/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#86868b]">
          <span className="font-mono text-[11px]">
            Showing {processedTeams.length} teams ({processedTeams.filter(t => t.matches_scouted >= confidenceThreshold).length} meet threshold of ≥{confidenceThreshold} matches)
          </span>
          <span className="text-[11px]">
            Click row for full team breakdown & match history
          </span>
        </div>
      </div>

    </div>
  );
};
