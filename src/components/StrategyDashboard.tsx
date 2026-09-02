import React, { useState, useMemo } from 'react';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  AlertTriangle, 
  Search, 
  Download, 
  ListFilter, 
  Sparkles, 
  Plus, 
  Check, 
  Layers, 
  Trash2, 
  ExternalLink,
  Shield,
  Fuel,
  Star,
  Users,
  Trophy,
  Zap,
  TrendingUp,
  Activity
} from 'lucide-react';
import { TeamAggregatedStats, ScoutingRecord } from '../types';

interface StrategyDashboardProps {
  teamsData: TeamAggregatedStats[];
  onSelectTeam: (team: TeamAggregatedStats) => void;
  onScoutTeam: (teamNumber: string) => void;
}

type SortField = 'avg_overall_rating' | 'avg_driver_skill' | 'total_fuel_scored' | 'matches_scouted' | 'team_number' | 'avg_auto_fuel';
type SortOrder = 'asc' | 'desc';

export const StrategyDashboard: React.FC<StrategyDashboardProps> = ({
  teamsData,
  onSelectTeam,
  onScoutTeam
}) => {
  // Confidence threshold: 1, 3, 5, 9 matches
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(3);
  const [sortField, setSortField] = useState<SortField>('avg_overall_rating');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [playstyleFilter, setPlaystyleFilter] = useState<string>('ALL');
  
  // Alliance Picklist State (Pick 1, Pick 2, Backups)
  const [showPicklistDrawer, setShowPicklistDrawer] = useState<boolean>(false);
  const [picklist, setPicklist] = useState<{
    round1: string[];
    round2: string[];
    backups: string[];
  }>({
    round1: ['148', '118'],
    round2: ['3310', '5417'],
    backups: ['6357', '2714']
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Filter and sort teams
  const processedTeams = useMemo(() => {
    let list = [...teamsData];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(t => 
        t.team_number.includes(q) || 
        t.team_name.toLowerCase().includes(q) ||
        (t.city && t.city.toLowerCase().includes(q))
      );
    }

    // Playstyle filter
    if (playstyleFilter !== 'ALL') {
      list = list.filter(t => t.dominant_playstyle === playstyleFilter);
    }

    // Sorting
    list.sort((a, b) => {
      let valA: number = 0;
      let valB: number = 0;

      if (sortField === 'team_number') {
        valA = parseInt(a.team_number, 10) || 0;
        valB = parseInt(b.team_number, 10) || 0;
      } else {
        valA = a[sortField] || 0;
        valB = b[sortField] || 0;
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [teamsData, searchQuery, playstyleFilter, sortField, sortOrder]);

  // Leaders for KPI summary banner
  const leaderRating = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.avg_overall_rating || 0) - (a.avg_overall_rating || 0))[0];
  }, [teamsData]);

  const leaderFuel = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.total_fuel_scored || 0) - (a.total_fuel_scored || 0))[0];
  }, [teamsData]);

  const leaderAuto = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.avg_auto_fuel || 0) - (a.avg_auto_fuel || 0))[0];
  }, [teamsData]);

  // Picklist management helpers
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

  // CSV Export
  const exportToCSV = () => {
    const headers = [
      'Team Number',
      'Team Name',
      'Matches Scouted',
      'Overall Rating',
      'Driver Skill',
      'Defense Rating',
      'Total Fuel Scored',
      'Avg Fuel/Match',
      'Auto Fuel Avg',
      'Teleop Fuel Avg',
      'Auto Move %',
      'Climb %',
      'Disabled Count',
      'Playstyle'
    ];

    const rows = processedTeams.map(t => [
      t.team_number,
      `"${t.team_name}"`,
      t.matches_scouted,
      t.avg_overall_rating,
      t.avg_driver_skill,
      t.avg_defense_rating,
      t.total_fuel_scored,
      t.avg_total_fuel,
      t.avg_auto_fuel,
      t.avg_teleop_fuel,
      `${t.auto_move_rate}%`,
      `${t.teleop_climb_rate}%`,
      t.disabled_count,
      t.dominant_playstyle
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `FRC7503_Strategy_Picklist_Farmersville_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      
      {/* Top Header & Strategy Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-emerald-600 dark:text-emerald-400">
              ALLIANCE SELECTION BOARD
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Strategic Picklist & Team Telemetry
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time aggregate calculations from stand scouting submissions
          </p>
        </div>

        {/* Action Buttons: Picklist Drawer Toggle & Export */}
        <div className="flex items-center flex-wrap gap-2.5">
          <button
            id="toggle-picklist-drawer-btn"
            onClick={() => setShowPicklistDrawer(prev => !prev)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border shadow-xs ${
              showPicklistDrawer
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-600/25'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/60 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Alliance Picklist ({picklist.round1.length + picklist.round2.length + picklist.backups.length})</span>
          </button>

          <button
            id="export-csv-btn"
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors shadow-xs"
          >
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Top Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {leaderRating && (
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 flex items-center justify-between shadow-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Top Rated Team
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">#{leaderRating.team_number}</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-200 truncate max-w-[130px]">{leaderRating.team_name}</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">{leaderRating.avg_overall_rating}</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono block">pts / 100</span>
            </div>
          </div>
        )}

        {leaderFuel && (
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 flex items-center justify-between shadow-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Fuel Volume Leader
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-black font-mono text-blue-600 dark:text-blue-400">#{leaderFuel.team_number}</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-200 truncate max-w-[130px]">{leaderFuel.team_name}</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400">{leaderFuel.total_fuel_scored}</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono block">total pieces</span>
            </div>
          </div>
        )}

        {leaderAuto && (
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 flex items-center justify-between shadow-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Top Autonomous
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-black font-mono text-amber-600 dark:text-amber-400">#{leaderAuto.team_number}</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-200 truncate max-w-[130px]">{leaderAuto.team_name}</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">{leaderAuto.avg_auto_fuel}</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono block">avg auto pcs</span>
            </div>
          </div>
        )}
      </div>

      {/* Picklist Builder Panel (Collapsible) */}
      {showPicklistDrawer && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm font-bold tracking-wider text-slate-900 dark:text-slate-100 uppercase">
                FRC 7503 Official Alliance Target Board
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Click any team row or button to add/inspect
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1st Pick Targets */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  1st Pick Targets (Captain)
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{picklist.round1.length} teams</span>
              </div>
              <div className="space-y-1.5 min-h-[60px]">
                {picklist.round1.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">#{tNum}</span>
                        <span className="text-slate-900 dark:text-slate-200 font-medium truncate max-w-[120px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">{tObj?.avg_overall_rating || '—'} pts</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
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
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                  2nd Pick Targets (Specialist)
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{picklist.round2.length} teams</span>
              </div>
              <div className="space-y-1.5 min-h-[60px]">
                {picklist.round2.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">#{tNum}</span>
                        <span className="text-slate-900 dark:text-slate-200 font-medium truncate max-w-[120px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">{tObj?.avg_overall_rating || '—'} pts</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Backup / Defense Specialists */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Backups & Defense
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{picklist.backups.length} teams</span>
              </div>
              <div className="space-y-1.5 min-h-[60px]">
                {picklist.backups.map(tNum => {
                  const tObj = teamsData.find(t => t.team_number === tNum);
                  return (
                    <div key={tNum} className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">#{tNum}</span>
                        <span className="text-slate-900 dark:text-slate-200 font-medium truncate max-w-[120px]">{tObj?.team_name || 'Team'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">{tObj?.avg_overall_rating || '—'} pts</span>
                        <button 
                          onClick={() => removeFromPicklist(tNum)} 
                          className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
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

      {/* Filter and Confidence Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 shadow-xs">
        
        {/* Search Field */}
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="team-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search team #, nickname, city..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 transition-colors"
          />
        </div>

        {/* Confidence Threshold Requirement */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap font-medium">
            Confidence Threshold:
          </label>
          <select
            id="confidence-threshold-select"
            value={confidenceThreshold}
            onChange={(e) => setConfidenceThreshold(parseInt(e.target.value, 10))}
            className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs font-bold text-emerald-600 dark:text-emerald-400 focus:outline-none focus:border-emerald-500 cursor-pointer font-mono"
          >
            <option value={1}>1 Match Scouted</option>
            <option value={3}>3 Matches Scouted</option>
            <option value={5}>5 Matches Scouted</option>
            <option value={9}>9 Matches Scouted</option>
          </select>
        </div>

        {/* Playstyle Filter */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 dark:text-slate-400 uppercase font-medium text-[11px]">Style:</span>
          {['ALL', 'Cycles', 'Feeds', 'Defense'].map((ps) => (
            <button
              key={ps}
              id={`filter-playstyle-${ps.toLowerCase()}`}
              onClick={() => setPlaystyleFilter(ps)}
              className={`px-3 py-1 rounded-lg border text-xs transition-colors font-medium ${
                playstyleFilter === ps
                  ? 'bg-emerald-600 border-emerald-500 text-white font-bold shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/60 dark:hover:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {ps}
            </button>
          ))}
        </div>
      </div>

      {/* Main Data Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table id="strategy-picklist-table" className="w-full text-left text-xs">
            
            {/* Table Header */}
            <thead className="bg-slate-50 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800/80 text-slate-500 dark:text-slate-400 select-none">
              <tr>
                <th className="py-3.5 px-4 font-bold text-slate-400 dark:text-slate-500 w-12 text-center">#</th>
                
                {/* Team Number */}
                <th 
                  onClick={() => handleSort('team_number')}
                  className="py-3.5 px-4 font-bold hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>TEAM</span>
                    {sortField === 'team_number' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Matches Scouted */}
                <th 
                  onClick={() => handleSort('matches_scouted')}
                  className="py-3.5 px-4 font-bold hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>SCOUTED</span>
                    {sortField === 'matches_scouted' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Overall Rating */}
                <th 
                  onClick={() => handleSort('avg_overall_rating')}
                  className="py-3.5 px-4 font-bold hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>SCORE RATING</span>
                    {sortField === 'avg_overall_rating' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Driver Skill */}
                <th 
                  onClick={() => handleSort('avg_driver_skill')}
                  className="py-3.5 px-4 font-bold hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>DRIVER SKILL</span>
                    {sortField === 'avg_driver_skill' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Total Fuel Scored */}
                <th 
                  onClick={() => handleSort('total_fuel_scored')}
                  className="py-3.5 px-4 font-bold hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>FUEL VOLUME</span>
                    {sortField === 'total_fuel_scored' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Auto Fuel Avg */}
                <th 
                  onClick={() => handleSort('avg_auto_fuel')}
                  className="py-3.5 px-4 font-bold hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors hidden md:table-cell"
                >
                  <div className="flex items-center gap-1.5">
                    <span>AUTO FUEL</span>
                    {sortField === 'avg_auto_fuel' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Endgame Climb */}
                <th className="py-3.5 px-4 font-bold text-center hidden lg:table-cell">CLIMB %</th>

                {/* Playstyle */}
                <th className="py-3.5 px-4 font-bold hidden sm:table-cell">PLAYSTYLE</th>

                {/* Quick Actions */}
                <th className="py-3.5 px-4 font-bold text-right pr-6">ACTIONS</th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {processedTeams.map((team, idx) => {
                const isUnderThreshold = team.matches_scouted < confidenceThreshold;

                return (
                  <tr
                    key={team.team_number}
                    id={`team-row-${team.team_number}`}
                    onClick={() => onSelectTeam(team)}
                    className={`group cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      isUnderThreshold ? 'opacity-50 hover:opacity-80' : 'opacity-100'
                    }`}
                  >
                    {/* Rank / Index with Medals */}
                    <td className="py-3 px-4 text-center">
                      {idx === 0 ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400/10 text-amber-500 dark:text-amber-400 border border-amber-400/30 font-bold font-mono text-xs">
                          1
                        </span>
                      ) : idx === 1 ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-400/10 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-400/30 font-bold font-mono text-xs">
                          2
                        </span>
                      ) : idx === 2 ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-orange-400/10 text-orange-500 dark:text-orange-400 border border-orange-400/30 font-bold font-mono text-xs">
                          3
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 font-mono text-xs">
                          {idx + 1}
                        </span>
                      )}
                    </td>

                    {/* Team Info */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {/* Warning Icon if under confidence threshold */}
                        {isUnderThreshold && (
                          <span 
                            title={`Below confidence threshold (${team.matches_scouted}/${confidenceThreshold} matches)`}
                            className="text-amber-500 dark:text-amber-400 text-xs"
                          >
                            ⚠️
                          </span>
                        )}
                        <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400 font-mono">
                          {team.team_number}
                        </span>
                        <span className="text-slate-900 dark:text-slate-200 font-medium text-xs truncate max-w-[140px] sm:max-w-[200px]">
                          {team.team_name}
                        </span>
                        {team.team_number === '7503' && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                            HOST
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Matches Scouted */}
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2.5 py-0.5 rounded-lg font-mono font-bold text-xs ${
                        isUnderThreshold 
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20' 
                          : 'bg-slate-100 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300'
                      }`}>
                        {team.matches_scouted}
                      </span>
                    </td>

                    {/* Overall Rating (with visual progress bar) */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="font-black text-sm font-mono text-emerald-600 dark:text-emerald-400 w-8">
                          {team.avg_overall_rating}
                        </span>
                        <div className="w-20 sm:w-28 h-2 rounded-full bg-slate-200 dark:bg-slate-950 overflow-hidden border border-slate-300 dark:border-slate-800">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-600 to-teal-400 rounded-full transition-all"
                            style={{ width: `${Math.min(100, team.avg_overall_rating)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Driver Skill (Stars) */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1 text-amber-500 dark:text-amber-400 font-bold">
                        <span>★ {team.avg_driver_skill}</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono hidden xl:inline">
                          (Def {team.avg_defense_rating})
                        </span>
                      </div>
                    </td>

                    {/* Total Fuel */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-slate-100 font-mono text-sm">
                          {team.total_fuel_scored}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                          (avg {team.avg_total_fuel})
                        </span>
                      </div>
                    </td>

                    {/* Auto Fuel Avg */}
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 hidden md:table-cell font-mono">
                      {team.avg_auto_fuel} pcs
                    </td>

                    {/* Climb % */}
                    <td className="py-3 px-4 text-center hidden lg:table-cell">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-mono font-bold ${
                        team.teleop_climb_rate >= 70 ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' : 'text-slate-500 dark:text-slate-400'
                      }`}>
                        {team.teleop_climb_rate}%
                      </span>
                    </td>

                    {/* Dominant Playstyle */}
                    <td className="py-3 px-4 hidden sm:table-cell">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        {team.dominant_playstyle}
                      </span>
                    </td>

                    {/* Action buttons */}
                    <td className="py-3 px-4 text-right pr-6" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          id={`quick-scout-team-${team.team_number}`}
                          onClick={() => onScoutTeam(team.team_number)}
                          title="Scout next match for this team"
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-950/80 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/50 transition-colors"
                        >
                          Scout
                        </button>
                        <button
                          id={`add-picklist-team-${team.team_number}`}
                          onClick={() => addToPicklist(team.team_number, 'round1')}
                          title="Add to Picklist Target"
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white transition-all shadow-xs"
                        >
                          +Pick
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
        <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {processedTeams.length} event teams ({processedTeams.filter(t => t.matches_scouted >= confidenceThreshold).length} meet confidence threshold of ≥{confidenceThreshold} matches)
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Row opacity indicates sample size below confidence setting
          </span>
        </div>
      </div>

    </div>
  );
};

