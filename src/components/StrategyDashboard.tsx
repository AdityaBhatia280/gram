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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3E4DF] dark:border-[#29312E] pb-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
            Strategy & Team Telemetry
          </h1>
          <p className="text-sm text-[#68736D] dark:text-[#8B9892] mt-1">
            Aggregated match data and performance metrics for alliance evaluation
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <button
            id="toggle-picklist-drawer-btn"
            onClick={() => setShowPicklistDrawer(prev => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
              showPicklistDrawer
                ? 'bg-[#174A3A] text-white border-[#174A3A]'
                : 'bg-white dark:bg-[#181D1B] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#F2F1EC] dark:hover:bg-[#222825]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Target Board ({picklist.round1.length + picklist.round2.length + picklist.backups.length})</span>
          </button>

          <button
            id="export-csv-btn"
            onClick={exportToCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#F2F1EC] dark:hover:bg-[#222825] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#68736D] dark:text-[#8B9892]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* TBA Telemetry & Event Synchronization Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-1.5 text-[#174A3A] dark:text-[#A8C7B8] font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
            <span>The Blue Alliance Telemetry Live</span>
          </div>
          <span className="text-[#E3E4DF] dark:text-[#29312E]">|</span>
          <span className="font-mono text-[#68736D] dark:text-[#8B9892]">
            Event: <strong className="text-[#1F2522] dark:text-[#E7ECE9] uppercase">{activeEventKey}</strong>
          </span>
          <span className="text-[#E3E4DF] dark:text-[#29312E]">|</span>
          <span className="font-mono text-[#68736D] dark:text-[#8B9892]">
            <strong className="text-[#1F2522] dark:text-[#E7ECE9]">{teamsData.length}</strong> Registered Teams
          </span>
          {matchesCount > 0 && (
            <>
              <span className="text-[#E3E4DF] dark:text-[#29312E]">|</span>
              <span className="font-mono text-[#68736D] dark:text-[#8B9892]">
                <strong className="text-[#1F2522] dark:text-[#E7ECE9]">{matchesCount}</strong> Scheduled Matches
              </span>
            </>
          )}
          {!isFeatureDisabled && (
            <>
              <span className="text-[#E3E4DF] dark:text-[#29312E]">|</span>
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className={`w-2 h-2 rounded-full shrink-0 ${isFeatureOffline ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                <span className="text-[#68736D] dark:text-[#8B9892]">
                  Match 13 xP:{' '}
                  <strong className={isFeatureOffline ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'text-emerald-700 dark:text-emerald-400 font-semibold'}>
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] font-medium text-xs text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#EBEAE5] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8] ${isLoadingTBA || isFeatureLoading ? 'animate-spin' : ''}`} />
            <span>{isLoadingTBA || isFeatureLoading ? 'Syncing...' : 'Sync Data Sources'}</span>
          </button>
        )}
      </div>

      {/* Persistent Match 13 Offline Notification Banner */}
      {!isFeatureDisabled && isFeatureOffline && (
        <div 
          id="match13-offline-persistent-banner"
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 text-amber-950 dark:text-amber-100 text-xs shadow-xs"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/70 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5 sm:mt-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <strong className="font-semibold text-amber-950 dark:text-amber-100 text-sm">
                  Match 13 xP Metrics Currently Offline
                </strong>
                <span className="px-1.5 py-0.2 rounded font-mono text-[10px] font-bold uppercase bg-amber-200/90 dark:bg-amber-900 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                  Match 13 Unavailable
                </span>
              </div>
              <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90 mt-0.5 leading-relaxed">
                Live Match 13 event data is currently unreachable or unpopulated for event <code className="font-mono font-bold uppercase bg-amber-200/60 dark:bg-amber-900/60 px-1 py-0.2 rounded">{activeEventKey}</code>. 
                The system is actively utilizing calibrated fallback models (The Blue Alliance OPR, historical archive baselines, and local scouted points).
              </p>
            </div>
          </div>
          {onRefreshTBA && (
            <button
              type="button"
              onClick={onRefreshTBA}
              disabled={isLoadingTBA || isFeatureLoading}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#181D1B] border border-amber-300 dark:border-amber-700 hover:bg-amber-100/60 dark:hover:bg-amber-900/50 text-amber-950 dark:text-amber-100 font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
              title="Attempt to reconnect and fetch live Match 13 data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingTBA || isFeatureLoading ? 'animate-spin' : ''}`} />
              <span>{isLoadingTBA || isFeatureLoading ? 'Re-checking...' : 'Retry Match 13'}</span>
            </button>
          )}
        </div>
      )}

      {/* Clean Leader Highlights Banner */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${isFeatureDisabled ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-3`}>
        {leaderRank && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
                TBA Event Leader
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-mono font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                  #{leaderRank.team_number}
                </span>
                <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[100px]">
                  {leaderRank.team_name}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-mono font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                {leaderRank.tba_rank ? `Rank #${leaderRank.tba_rank}` : (leaderRank.tba_opr ? `${leaderRank.tba_opr.toFixed(1)} OPR` : '—')}
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">
                {leaderRank.tba_record || 'official TBA'}
              </span>
            </div>
          </div>
        )}

        {!isFeatureDisabled && leaderEPA && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
                  Top Match 13 xP
                </span>
                {isFeatureOffline && (
                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                    Offline
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <TeamAvatar
                  teamNumber={leaderEPA.team_number}
                  teamName={leaderEPA.team_name}
                  size={24}
                />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-base font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    #{leaderEPA.team_number}
                  </span>
                  <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[100px]">
                    {leaderEPA.team_name}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                {(leaderEPA.match13_xp ?? leaderEPA.statbotics_epa)?.toFixed(1)}
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">
                {isFeatureOffline
                  ? ((leaderEPA.match13_source ?? leaderEPA.statbotics_source) === 'opr' ? 'OPR calibrated' : 'archive baseline')
                  : 'live event xP'}
              </span>
            </div>
          </div>
        )}

        {leaderOPR && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
                Highest TBA OPR
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <TeamAvatar
                  teamNumber={leaderOPR.team_number}
                  teamName={leaderOPR.team_name}
                  size={24}
                />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-base font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                    #{leaderOPR.team_number}
                  </span>
                  <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[100px]">
                    {leaderOPR.team_name}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-mono font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                {leaderOPR.tba_opr ? leaderOPR.tba_opr.toFixed(1) : '—'}
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">offensive power</span>
            </div>
          </div>
        )}

        {leaderDriver && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
                Top Driver Rating
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <TeamAvatar
                  teamNumber={leaderDriver.team_number}
                  teamName={leaderDriver.team_name}
                  size={24}
                />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-base font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                    #{leaderDriver.team_number}
                  </span>
                  <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[100px]">
                    {leaderDriver.team_name}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1 text-[#1F2522] dark:text-[#E7ECE9]">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span className="text-xl font-mono font-semibold">
                  {leaderDriver.avg_driver_skill ? leaderDriver.avg_driver_skill.toFixed(1) : '—'}
                </span>
              </div>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">scouted driver avg</span>
            </div>
          </div>
        )}
      </div>

      {/* Target Board Drawer (Clean, Restrained) */}
      {showPicklistDrawer && (
        <div className="p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4">
          <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
            <h3 className="text-sm font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              Alliance Target Board
            </h3>
            <span className="text-xs text-[#68736D] dark:text-[#8B9892]">
              Quickly draft target teams for alliance selection
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1st Pick Targets */}
            <div className="p-3.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                  1st Pick Targets
                </span>
                <span className="text-[11px] font-mono text-[#68736D] dark:text-[#8B9892]">{picklist.round1.length}</span>
              </div>
              <div className="space-y-1.5 min-h-[50px]">
                {picklist.round1.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-medium text-[#174A3A] dark:text-[#A8C7B8]">#{tNum}</span>
                        <span className="text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[110px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#68736D] text-[11px]">{tObj?.avg_overall_rating || '—'}</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-[#68736D] hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2nd Pick Targets */}
            <div className="p-3.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#2F6B55] dark:text-[#A8C7B8]">
                  2nd Pick Targets
                </span>
                <span className="text-[11px] font-mono text-[#68736D] dark:text-[#8B9892]">{picklist.round2.length}</span>
              </div>
              <div className="space-y-1.5 min-h-[50px]">
                {picklist.round2.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-medium text-[#2F6B55] dark:text-[#A8C7B8]">#{tNum}</span>
                        <span className="text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[110px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#68736D] text-[11px]">{tObj?.avg_overall_rating || '—'}</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-[#68736D] hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Backups */}
            <div className="p-3.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#68736D] dark:text-[#8B9892]">
                  Backups & Defense
                </span>
                <span className="text-[11px] font-mono text-[#68736D] dark:text-[#8B9892]">{picklist.backups.length}</span>
              </div>
              <div className="space-y-1.5 min-h-[50px]">
                {picklist.backups.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-medium text-[#1F2522] dark:text-[#E7ECE9]">#{tNum}</span>
                        <span className="text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[110px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#68736D] text-[11px]">{tObj?.avg_overall_rating || '—'}</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-[#68736D] hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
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
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E]">
        
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#68736D]" />
          <input
            id="team-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search team #, nickname, city..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] placeholder:text-[#68736D] focus:border-[#174A3A] focus:outline-none transition-colors"
          />
        </div>

        {/* Controls: Confidence & Playstyle */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#68736D] dark:text-[#8B9892] whitespace-nowrap font-medium">
              Confidence:
            </label>
            <select
              id="confidence-threshold-select"
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(parseInt(e.target.value, 10))}
              className="px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A] cursor-pointer"
            >
              <option value={1}>≥1 Match</option>
              <option value={3}>≥3 Matches</option>
              <option value={5}>≥5 Matches</option>
            </select>
          </div>

          <div className="flex items-center gap-1 text-xs">
            <span className="text-[#68736D] dark:text-[#8B9892] mr-1">Style:</span>
            {['ALL', 'Cycles', 'Feeds', 'Defense'].map((ps) => (
              <button
                key={ps}
                id={`filter-playstyle-${ps.toLowerCase()}`}
                onClick={() => setPlaystyleFilter(ps)}
                className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                  playstyleFilter === ps
                    ? 'bg-[#174A3A] text-white font-medium'
                    : 'bg-[#F7F6F2] dark:bg-[#1E2422] text-[#68736D] dark:text-[#8B9892] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
                }`}
              >
                {ps}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Main Data Table */}
      <div className="rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] overflow-hidden">
        <div className="overflow-x-auto">
          <table id="strategy-picklist-table" className="w-full text-left text-xs">
            
            {/* Header */}
            <thead className="bg-[#F7F6F2] dark:bg-[#1E2422] border-b border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] dark:text-[#8B9892] select-none">
              <tr>
                {/* TBA Rank */}
                <th 
                  onClick={() => handleSort('tba_rank')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors text-center w-20"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>RANK</span>
                    {sortField === 'tba_rank' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>
                
                {/* Team Number */}
                <th 
                  onClick={() => handleSort('team_number')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>TEAM</span>
                    {sortField === 'team_number' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* TBA OPR */}
                <th 
                  onClick={() => handleSort('tba_opr')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>TBA OPR</span>
                    {sortField === 'tba_opr' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Match 13 xP */}
                {!isFeatureDisabled && (
                  <th 
                    onClick={() => handleSort('match13_xp')}
                    className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors text-center"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">MATCH 13 xP</span>
                      {isFeatureOffline && (
                        <span 
                          className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 uppercase"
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
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>DRIVER</span>
                    {sortField === 'avg_driver_skill' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Defense Rating */}
                <th 
                  onClick={() => handleSort('avg_defense_rating')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>DEFENSE</span>
                    {sortField === 'avg_defense_rating' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Auto Move % */}
                <th 
                  onClick={() => handleSort('movement_rate')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>AUTO MOVE</span>
                    {sortField === 'movement_rate' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Breakdown Rate */}
                <th 
                  onClick={() => handleSort('breakdowns_reported')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors text-center hidden sm:table-cell"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>BREAKDOWNS</span>
                    {sortField === 'breakdowns_reported' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Matches Scouted */}
                <th 
                  onClick={() => handleSort('matches_scouted')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>SCOUTED</span>
                    {sortField === 'matches_scouted' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Actions */}
                <th className="py-3 px-3 font-medium text-right pr-4">ACTIONS</th>
              </tr>
            </thead>

            {/* Body */}
            <tbody className="divide-y divide-[#E3E4DF] dark:divide-[#29312E]">
              {processedTeams.map((team, idx) => {
                const isUnderThreshold = team.matches_scouted < confidenceThreshold;

                return (
                  <tr
                    key={team.team_number}
                    id={`team-row-${team.team_number}`}
                    onClick={() => onSelectTeam(team)}
                    className={`group cursor-pointer transition-colors hover:bg-[#F7F6F2] dark:hover:bg-[#1E2422] ${
                      isUnderThreshold ? 'opacity-85 hover:opacity-100' : 'opacity-100'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-2.5 px-3 text-center font-mono text-xs">
                      {team.tba_rank ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                            #{team.tba_rank}
                          </span>
                          {team.tba_record && (
                            <span className="text-[10px] text-[#68736D] dark:text-[#8B9892]">
                              {team.tba_record}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#8B9892]">#{idx + 1}</span>
                      )}
                    </td>

                    {/* Team Info */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <TeamAvatar
                          teamNumber={team.team_number}
                          teamName={team.team_name}
                          size={28}
                        />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-sm text-[#174A3A] dark:text-[#A8C7B8]">
                              {team.team_number}
                            </span>
                            {team.team_number === getActiveHomeTeam() && (
                              <span className="px-1.5 py-0.2 rounded bg-[#174A3A] text-white dark:bg-[#A8C7B8] dark:text-[#121715] text-[9px] font-mono font-bold tracking-wider">
                                RADICUBS!
                              </span>
                            )}
                          </div>
                          <span className="text-[#1F2522] dark:text-[#E7ECE9] font-medium text-xs truncate max-w-[140px] sm:max-w-[200px]">
                            {team.team_name}
                          </span>
                          {(team.city || team.state_prov) && (
                            <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] truncate max-w-[140px]">
                              {[team.city, team.state_prov].filter(Boolean).join(', ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* TBA OPR */}
                    <td className="py-2.5 px-3 text-center font-mono text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                      {team.tba_opr && team.tba_opr > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-[#F2F1EC] dark:bg-[#222825] border border-[#E3E4DF] dark:border-[#29312E]">
                          {team.tba_opr.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-[#8B9892]">—</span>
                      )}
                    </td>

                    {/* Match 13 xP */}
                    {!isFeatureDisabled && (
                      <td className="py-2.5 px-3 text-center font-mono text-xs">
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
                              <span className="font-bold text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60">
                                {(() => {
                                  const val = team.match13_xp ?? team.statbotics_epa;
                                  return val != null && !isNaN(Number(val)) ? Number(val).toFixed(1) : '—';
                                })()}
                              </span>
                              {(team.match13_source ?? team.statbotics_source) && (team.match13_source ?? team.statbotics_source) !== 'live' && (
                                <span className="text-[9px] uppercase px-1 py-0.2 rounded font-sans font-medium text-[#68736D] dark:text-[#8B9892] bg-[#E3E4DF]/60 dark:bg-[#29312E]">
                                  {(team.match13_source ?? team.statbotics_source) === 'opr' ? 'OPR' : (team.match13_source ?? team.statbotics_source) === 'archive' ? 'HIST' : 'SCOUT'}
                                </span>
                              )}
                            </div>
                            {((team.match13_auto_xp ?? team.statbotics_auto_epa) != null || (team.match13_teleop_xp ?? team.statbotics_teleop_epa) != null) && (
                              <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] mt-0.5">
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
                          <span className="text-[#8B9892]">—</span>
                        )}
                      </td>
                    )}

                    {/* Driver Skill */}
                    <td className="py-2.5 px-3">
                      {team.matches_scouted > 0 && team.avg_driver_skill > 0 ? (
                        <div className="flex items-center gap-1 text-[#1F2522] dark:text-[#E7ECE9] font-mono text-xs">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          <span className="font-semibold">{team.avg_driver_skill.toFixed(1)}</span>
                          <span className="text-[10px] text-[#8B9892]">/ 5</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#8B9892] font-mono">Unscouted</span>
                      )}
                    </td>

                    {/* Defense Rating */}
                    <td className="py-2.5 px-3">
                      {team.matches_scouted > 0 && team.avg_defense_rating > 0 ? (
                        <div className="flex items-center gap-1 text-[#1F2522] dark:text-[#E7ECE9] font-mono text-xs">
                          <Shield className="w-3 h-3 text-blue-500" />
                          <span className="font-semibold">{team.avg_defense_rating.toFixed(1)}</span>
                          <span className="text-[10px] text-[#8B9892]">/ 5</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#8B9892] font-mono">—</span>
                      )}
                    </td>

                    {/* Auto Move % */}
                    <td className="py-2.5 px-3 text-center font-mono text-xs">
                      {team.matches_scouted > 0 ? (
                        <span className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                          (team.movement_rate ?? team.auto_move_rate) >= 75
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : (team.movement_rate ?? team.auto_move_rate) >= 40
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        }`}>
                          {team.movement_rate ?? team.auto_move_rate}%
                        </span>
                      ) : (
                        <span className="text-[#8B9892]">—</span>
                      )}
                    </td>

                    {/* Breakdowns */}
                    <td className="py-2.5 px-3 text-center font-mono text-xs hidden sm:table-cell">
                      {team.matches_scouted > 0 ? (
                        (team.breakdowns_reported ?? team.disabled_count) > 0 ? (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-[11px] font-medium">
                            {team.breakdowns_reported ?? team.disabled_count} reported
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                            None
                          </span>
                        )
                      ) : (
                        <span className="text-[#8B9892]">—</span>
                      )}
                    </td>

                    {/* Matches Scouted */}
                    <td className="py-2.5 px-3 text-center font-mono text-xs text-[#68736D] dark:text-[#8B9892]">
                      {team.matches_scouted}
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-3 text-right pr-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          id={`quick-scout-team-${team.team_number}`}
                          onClick={() => onScoutTeam(team.team_number)}
                          title="Scout match for team"
                          className="px-2 py-1 rounded-md border border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#F2F1EC] dark:hover:bg-[#222825] text-[11px] font-medium text-[#1F2522] dark:text-[#E7ECE9] transition-colors"
                        >
                          Scout
                        </button>
                        <button
                          id={`add-picklist-team-${team.team_number}`}
                          onClick={() => addToPicklist(team.team_number, 'round1')}
                          title="Add to Target Board"
                          className="px-2 py-1 rounded-md bg-[#E7F0EA] hover:bg-[#174A3A] text-[#174A3A] hover:text-white dark:bg-[#1A2E26] dark:hover:bg-[#2F6B55] dark:text-[#A8C7B8] dark:hover:text-white text-[11px] font-mono font-medium transition-colors"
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
        <div className="p-3 bg-[#F7F6F2] dark:bg-[#1E2422] border-t border-[#E3E4DF] dark:border-[#29312E] flex flex-wrap items-center justify-between gap-2 text-xs text-[#68736D] dark:text-[#8B9892]">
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
