import React, { useState, useMemo } from 'react';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Search, 
  Download, 
  Trash2, 
  Users,
  Star
} from 'lucide-react';
import { TeamAggregatedStats } from '../types';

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
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(3);
  const [sortField, setSortField] = useState<SortField>('avg_overall_rating');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [playstyleFilter, setPlaystyleFilter] = useState<string>('ALL');
  
  // Alliance Picklist State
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

  // Leaders for KPI summary
  const leaderRating = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.avg_overall_rating || 0) - (a.avg_overall_rating || 0))[0];
  }, [teamsData]);

  const leaderFuel = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.total_fuel_scored || 0) - (a.total_fuel_scored || 0))[0];
  }, [teamsData]);

  const leaderAuto = useMemo(() => {
    return [...teamsData].sort((a, b) => (b.avg_auto_fuel || 0) - (a.avg_auto_fuel || 0))[0];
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

      {/* Clean Leader Highlights Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {leaderRating && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
                Highest Rating
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-mono font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                  #{leaderRating.team_number}
                </span>
                <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[120px]">
                  {leaderRating.team_name}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-mono font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                {leaderRating.avg_overall_rating}
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">pts / 100</span>
            </div>
          </div>
        )}

        {leaderFuel && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
                Fuel Volume Leader
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-mono font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                  #{leaderFuel.team_number}
                </span>
                <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[120px]">
                  {leaderFuel.team_name}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-mono font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                {leaderFuel.total_fuel_scored}
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">total pcs</span>
            </div>
          </div>
        )}

        {leaderAuto && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
                Top Autonomous
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-mono font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                  #{leaderAuto.team_number}
                </span>
                <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9] truncate max-w-[120px]">
                  {leaderAuto.team_name}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-mono font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                {leaderAuto.avg_auto_fuel}
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">avg auto</span>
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
                <th className="py-3 px-3 font-mono text-[11px] text-center w-10">#</th>
                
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

                {/* Overall Rating */}
                <th 
                  onClick={() => handleSort('avg_overall_rating')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>RATING</span>
                    {sortField === 'avg_overall_rating' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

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

                {/* Fuel Total */}
                <th 
                  onClick={() => handleSort('total_fuel_scored')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>TOTAL FUEL</span>
                    {sortField === 'total_fuel_scored' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Auto Fuel Avg */}
                <th 
                  onClick={() => handleSort('avg_auto_fuel')}
                  className="py-3 px-3 font-medium hover:text-[#1F2522] dark:hover:text-[#E7ECE9] cursor-pointer transition-colors hidden md:table-cell"
                >
                  <div className="flex items-center gap-1.5">
                    <span>AUTO FUEL</span>
                    {sortField === 'avg_auto_fuel' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" /> : <ArrowDown className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>

                {/* Climb % */}
                <th className="py-3 px-3 font-medium text-center hidden lg:table-cell">CLIMB %</th>

                {/* Playstyle */}
                <th className="py-3 px-3 font-medium hidden sm:table-cell">PLAYSTYLE</th>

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
                      isUnderThreshold ? 'opacity-50 hover:opacity-80' : 'opacity-100'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-2.5 px-3 text-center text-[#68736D] dark:text-[#8B9892] font-mono text-xs">
                      {idx + 1}
                    </td>

                    {/* Team Info */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-sm text-[#174A3A] dark:text-[#A8C7B8]">
                          {team.team_number}
                        </span>
                        <span className="text-[#1F2522] dark:text-[#E7ECE9] font-medium text-xs truncate max-w-[130px] sm:max-w-[180px]">
                          {team.team_name}
                        </span>
                        {team.team_number === '7503' && (
                          <span className="px-1.5 py-0.2 rounded bg-[#E7F0EA] text-[#174A3A] dark:bg-[#1A2E26] dark:text-[#A8C7B8] text-[10px] font-mono font-medium">
                            HOST
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Matches Scouted */}
                    <td className="py-2.5 px-3 text-center font-mono text-xs text-[#68736D] dark:text-[#8B9892]">
                      {team.matches_scouted}
                    </td>

                    {/* Rating Bar */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-xs text-[#1F2522] dark:text-[#E7ECE9] w-7">
                          {team.avg_overall_rating}
                        </span>
                        <div className="w-16 sm:w-24 h-1.5 rounded-full bg-[#EBEAE5] dark:bg-[#222825] overflow-hidden">
                          <div
                            className="h-full bg-[#174A3A] dark:bg-[#2F6B55] rounded-full"
                            style={{ width: `${Math.min(100, team.avg_overall_rating)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Driver Skill */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 text-[#1F2522] dark:text-[#E7ECE9] font-mono text-xs">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span>{team.avg_driver_skill}</span>
                      </div>
                    </td>

                    {/* Fuel Volume */}
                    <td className="py-2.5 px-3 font-mono text-xs text-[#1F2522] dark:text-[#E7ECE9]">
                      <span>{team.total_fuel_scored}</span>
                      <span className="text-[11px] text-[#68736D] ml-1">({team.avg_total_fuel})</span>
                    </td>

                    {/* Auto Fuel */}
                    <td className="py-2.5 px-3 text-[#68736D] dark:text-[#8B9892] hidden md:table-cell font-mono text-xs">
                      {team.avg_auto_fuel}
                    </td>

                    {/* Climb */}
                    <td className="py-2.5 px-3 text-center hidden lg:table-cell font-mono text-xs text-[#68736D] dark:text-[#8B9892]">
                      {team.teleop_climb_rate}%
                    </td>

                    {/* Playstyle */}
                    <td className="py-2.5 px-3 hidden sm:table-cell">
                      <span className="px-2 py-0.5 rounded bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-[11px] text-[#68736D] dark:text-[#8B9892]">
                        {team.dominant_playstyle}
                      </span>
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
                          title="Add to Picklist Target"
                          className="px-2 py-1 rounded-md bg-[#E7F0EA] hover:bg-[#174A3A] text-[#174A3A] hover:text-white dark:bg-[#1A2E26] dark:hover:bg-[#2F6B55] dark:text-[#A8C7B8] dark:hover:text-white text-[11px] font-mono font-medium transition-colors"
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
