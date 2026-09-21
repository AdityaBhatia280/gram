import React, { useState, useEffect, useMemo } from 'react';
import { 
  Trophy, 
  Shield, 
  Compass, 
  ArrowRightLeft,
  ArrowUp, 
  ArrowDown, 
  Plus, 
  Trash2, 
  Check, 
  AlertTriangle, 
  Sparkles, 
  Search, 
  FileText,
  Calendar,
  Layers,
  Star
} from 'lucide-react';
import { 
  AppUser, 
  EventPickLists, 
  PickListItem, 
  TeamAggregatedStats, 
  TBATeam, 
  SUPER_ADMIN_EMAIL 
} from '../types';
import { getActiveEventKey } from '../lib/tbaApi';
import { 
  subscribeToEventPickLists, 
  saveEventPickLists 
} from '../lib/scoutingStore';
import { TeamAvatar } from './strategy/TeamAvatar';
import { TeamBadge } from './ui/TeamBadge';

interface AlliancePickListsProps {
  currentUser: AppUser | null;
  aggregatedStats?: TeamAggregatedStats[];
  teamsData?: TeamAggregatedStats[];
  teams?: TBATeam[];
  tbaTeams?: TBATeam[];
  onSelectTeam?: (team: TeamAggregatedStats) => void;
  onOpenEventSelector?: () => void;
  activeEventKey?: string;
}

type ListCategory = 'scoring' | 'defense' | 'pathing';

export const AlliancePickLists: React.FC<AlliancePickListsProps> = ({
  currentUser,
  aggregatedStats,
  teamsData,
  teams,
  tbaTeams,
  onSelectTeam,
  onOpenEventSelector,
  activeEventKey: propEventKey
}) => {
  const resolvedStats = useMemo(() => aggregatedStats || teamsData || [], [aggregatedStats, teamsData]);
  const resolvedTeams = useMemo(() => teams || tbaTeams || [], [teams, tbaTeams]);

  const activeEventKey = propEventKey || getActiveEventKey();
  const [activeTab, setActiveTab] = useState<ListCategory>('scoring');
  const [pickLists, setPickLists] = useState<EventPickLists>({
    event_key: activeEventKey,
    scoring: [],
    defense: [],
    pathing: []
  });
  const [selectedTeamToAdd, setSelectedTeamToAdd] = useState('');
  const [editingNotesTeam, setEditingNotesTeam] = useState<string | null>(null);
  const [tempNotes, setTempNotes] = useState('');
  const [searchFilter, setSearchFilter] = useState('');

  // Check if current user has edit and auto-rank rights
  const isAdmin = useMemo(() => {
    if (!currentUser) return false;
    const email = currentUser.email.toLowerCase().trim();
    return (
      email === SUPER_ADMIN_EMAIL.toLowerCase().trim() || 
      currentUser.role === 'captain' || 
      currentUser.role === 'admin' || 
      currentUser.role === 'strategist'
    );
  }, [currentUser]);

  // Subscribe to real-time picklists for the current active event
  useEffect(() => {
    const unsub = subscribeToEventPickLists(activeEventKey, (data) => {
      setPickLists(data);
    });
    return () => unsub();
  }, [activeEventKey]);

  // Map of team number to aggregated stats for fast lookup
  const statsMap = useMemo(() => {
    const map = new Map<string, TeamAggregatedStats>();
    resolvedStats.forEach(s => map.set(s.team_number, s));
    return map;
  }, [resolvedStats]);

  // Team lookup for nickname
  const teamNameLookup = useMemo(() => {
    const map = new Map<string, string>();
    resolvedTeams.forEach(t => map.set(String(t.team_number), t.nickname || t.name));
    return map;
  }, [resolvedTeams]);

  const currentList = useMemo(() => {
    return pickLists[activeTab] || [];
  }, [pickLists, activeTab]);

  const handleSaveLists = async (updated: EventPickLists) => {
    setPickLists(updated);
    try {
      await saveEventPickLists(activeEventKey, updated, currentUser?.email || 'admin');
    } catch (err) {
      console.error('Failed to save pick lists:', err);
    }
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const list = [...currentList];
    const temp = list[index];
    list[index] = list[index - 1];
    list[index - 1] = temp;
    list.forEach((item, idx) => {
      item.rank = idx + 1;
    });
    handleSaveLists({ ...pickLists, [activeTab]: list });
  };

  const handleMoveDown = (index: number) => {
    if (index === currentList.length - 1) return;
    const list = [...currentList];
    const temp = list[index];
    list[index] = list[index + 1];
    list[index + 1] = temp;
    list.forEach((item, idx) => {
      item.rank = idx + 1;
    });
    handleSaveLists({ ...pickLists, [activeTab]: list });
  };

  const handleRemove = (teamNumber: string) => {
    const list = currentList.filter(item => item.team_number !== teamNumber);
    list.forEach((item, idx) => {
      item.rank = idx + 1;
    });
    handleSaveLists({ ...pickLists, [activeTab]: list });
  };

  const handleTogglePicked = (teamNumber: string) => {
    const list = currentList.map(item => {
      if (item.team_number === teamNumber) {
        return {
          ...item,
          status: (item.status === 'picked' ? 'available' : 'picked') as 'available' | 'picked'
        };
      }
      return item;
    });
    handleSaveLists({ ...pickLists, [activeTab]: list });
  };

  const handleTierChange = (teamNumber: string, tier: 'Tier 1' | 'Tier 2' | 'Tier 3' | 'DNP') => {
    const list = currentList.map(item => {
      if (item.team_number === teamNumber) {
        return { ...item, tier };
      }
      return item;
    });
    handleSaveLists({ ...pickLists, [activeTab]: list });
  };

  const handleAddTeam = (teamNum: string) => {
    const cleanNum = teamNum.trim();
    if (!cleanNum) return;
    if (currentList.some(item => item.team_number === cleanNum)) {
      alert(`Team ${cleanNum} is already on the ${activeTab} pick list.`);
      return;
    }

    const teamNick = teamNameLookup.get(cleanNum) || `Team ${cleanNum}`;
    const newItem: PickListItem = {
      team_number: cleanNum,
      team_name: teamNick,
      rank: currentList.length + 1,
      tier: 'Tier 1',
      status: 'available',
      notes: ''
    };

    const updatedList = [...currentList, newItem];
    handleSaveLists({ ...pickLists, [activeTab]: updatedList });
    setSelectedTeamToAdd('');
  };

  const handleAutoGenerate = () => {
    if (resolvedStats.length === 0) {
      alert('No scouting data available yet for this event.');
      return;
    }

    if (currentList.length > 0) {
      if (!confirm(`This will re-order the ${activeTab} pick list based on scouting data. Proceed?`)) {
        return;
      }
    }

    const sortedStats = [...resolvedStats];

    if (activeTab === 'scoring') {
      // Prioritize TBA OPR, then TBA Rank, then scouted driver skill
      sortedStats.sort((a, b) => {
        const oprA = a.tba_opr || 0;
        const oprB = b.tba_opr || 0;
        if (oprB !== oprA) return oprB - oprA;
        const rankA = a.tba_rank && a.tba_rank > 0 ? a.tba_rank : 999;
        const rankB = b.tba_rank && b.tba_rank > 0 ? b.tba_rank : 999;
        return rankA - rankB;
      });
    } else if (activeTab === 'defense') {
      // Prioritize Scouted Defense rating, then TBA DPR (lower DPR = allows fewer points)
      sortedStats.sort((a, b) => {
        const defA = a.avg_defense_rating || 0;
        const defB = b.avg_defense_rating || 0;
        if (defB !== defA) return defB - defA;
        const dprA = a.tba_dpr && a.tba_dpr > 0 ? a.tba_dpr : 999;
        const dprB = b.tba_dpr && b.tba_dpr > 0 ? b.tba_dpr : 999;
        return dprA - dprB;
      });
    } else if (activeTab === 'pathing') {
      // Prioritize Scouted Passing / Feeding rate, then Driver Skill
      sortedStats.sort((a, b) => {
        const feedScoreA = ((a.feed_rate || 0) * 10) + (a.avg_driver_skill || 0);
        const feedScoreB = ((b.feed_rate || 0) * 10) + (b.avg_driver_skill || 0);
        if (feedScoreB !== feedScoreA) return feedScoreB - feedScoreA;
        const driverA = a.avg_driver_skill || 0;
        const driverB = b.avg_driver_skill || 0;
        if (driverB !== driverA) return driverB - driverA;
        const moveA = a.movement_rate ?? a.auto_move_rate ?? 0;
        const moveB = b.movement_rate ?? b.auto_move_rate ?? 0;
        return moveB - moveA;
      });
    }

    const newList: PickListItem[] = sortedStats.map((s, idx) => {
      const existing = currentList.find(c => c.team_number === s.team_number);
      const notesParts: string[] = [];
      if (s.tba_rank) notesParts.push(`TBA Rank #${s.tba_rank}`);
      if (s.tba_opr) notesParts.push(`OPR: ${s.tba_opr.toFixed(1)}`);
      if (s.matches_scouted > 0) {
        notesParts.push(`Driver ★${s.avg_driver_skill.toFixed(1)}`);
        notesParts.push(`Def ${s.avg_defense_rating.toFixed(1)}/5`);
      }
      return {
        team_number: s.team_number,
        team_name: s.team_name,
        rank: idx + 1,
        tier: existing?.tier || (idx < 4 ? 'Tier 1' : idx < 10 ? 'Tier 2' : 'Tier 3'),
        status: existing?.status || 'available',
        notes: existing?.notes || notesParts.join(' • ')
      };
    });

    handleSaveLists({ ...pickLists, [activeTab]: newList });
  };

  const handleSaveNotes = (teamNum: string) => {
    const list = currentList.map(item => {
      if (item.team_number === teamNum) {
        return { ...item, notes: tempNotes };
      }
      return item;
    });
    handleSaveLists({ ...pickLists, [activeTab]: list });
    setEditingNotesTeam(null);
  };

  const filteredList = currentList.filter(item => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      item.team_number.includes(q) ||
      (item.team_name && item.team_name.toLowerCase().includes(q)) ||
      (item.notes && item.notes.toLowerCase().includes(q)) ||
      (item.tier && item.tier.toLowerCase().includes(q))
    );
  });

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      
      {/* Header Banner */}
      <div className="p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider">
                  ALLIANCE SELECTION
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#E7F0EA] text-[#174A3A] dark:bg-[#1A2E26] dark:text-[#A8C7B8]">
                  STRATEGY
                </span>
              </div>
              <h1 className="text-lg font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                Alliance Pick Lists
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenEventSelector}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#EBEAE5] transition-colors"
            >
              <Calendar className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
              <span>{activeEventKey.toUpperCase()}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={handleAutoGenerate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#174A3A] text-white text-xs font-medium hover:bg-[#133E31] transition-colors"
                title="Auto-rank list based on scouting data"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Rank</span>
              </button>
            )}
          </div>
        </div>

        {/* Reliability Note */}
        <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] flex items-start gap-2 text-xs text-[#68736D]">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <strong>Reliability Priority:</strong> Teams with low reliability (&lt; 3 stars) carry high breakdown risk and are flagged in the list.
          </div>
        </div>
      </div>

      {/* Tabs: Scoring, Defense, Pathing */}
      <div className="flex items-center gap-2 p-1 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
        {[
          { key: 'scoring', label: 'Scoring Robots', icon: Trophy },
          { key: 'defense', label: 'Defensive Bots', icon: Shield },
          { key: 'pathing', label: 'Passing Only', icon: ArrowRightLeft }
        ].map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.key;
          const count = (pickLists[tab.key as ListCategory] || []).length;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as ListCategory)}
              className={`flex-1 py-2 px-3 rounded-md text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
                isSelected
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Controls Bar: Search & Add Team */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#68736D] absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Search teams on list..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] focus:outline-none focus:border-[#174A3A]"
          />
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={selectedTeamToAdd}
              onChange={(e) => setSelectedTeamToAdd(e.target.value)}
              className="py-1.5 px-3 text-xs rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] focus:outline-none focus:border-[#174A3A]"
            >
              <option value="">Select team to add...</option>
              {resolvedTeams.map((t) => (
                <option key={t.key} value={String(t.team_number)}>
                  Team {t.team_number} – {t.nickname || t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleAddTeam(selectedTeamToAdd)}
              disabled={!selectedTeamToAdd}
              className="px-3 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#133E31] disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        )}
      </div>

      {/* Pick List Table */}
      <div className="rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Layers className="w-8 h-8 mx-auto text-[#68736D]" />
            <p className="text-xs text-[#68736D] font-mono">
              No teams on the {activeTab} list yet.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={handleAutoGenerate}
                className="mt-2 px-3 py-1.5 rounded-lg bg-[#174A3A] text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Populate {activeTab} List</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E3E4DF] dark:divide-[#29312E]">
            {filteredList.map((item, index) => {
              const isPicked = item.status === 'picked';
              const teamStats = statsMap.get(item.team_number);
              const breakdownsCount = teamStats ? (teamStats.breakdowns_reported ?? teamStats.disabled_count ?? 0) : 0;
              const isUnreliable = teamStats && teamStats.matches_scouted > 0 && breakdownsCount > 0;

              return (
                <div
                  key={item.team_number}
                  className={`p-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isPicked
                      ? 'bg-[#F7F6F2] dark:bg-[#1E2422] opacity-50'
                      : 'hover:bg-[#F7F6F2] dark:hover:bg-[#1E2422]'
                  }`}
                >
                  {/* Left: Rank & Team Info */}
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-md flex items-center justify-center font-mono font-medium text-xs bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shrink-0">
                      #{item.rank}
                    </div>

                    <TeamAvatar
                      teamNumber={item.team_number}
                      teamName={item.team_name || teamNameLookup.get(item.team_number)}
                      size={28}
                    />

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => teamStats && onSelectTeam?.(teamStats)}
                          className={`text-xs font-semibold font-mono hover:underline ${
                            isPicked ? 'line-through text-[#68736D]' : 'text-[#174A3A] dark:text-[#A8C7B8]'
                          }`}
                        >
                          #{item.team_number}
                        </button>
                        <span className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9]">
                          {item.team_name || teamNameLookup.get(item.team_number)}
                        </span>

                        {/* Tier Badge */}
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]">
                          {item.tier || 'Tier 1'}
                        </span>

                        {isUnreliable && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>{breakdownsCount} Breakdown{breakdownsCount === 1 ? '' : 's'}</span>
                          </span>
                        )}

                        {isPicked && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#E3E4DF] dark:bg-[#29312E] text-[#68736D]">
                            PICKED
                          </span>
                        )}
                      </div>

                      {/* Telemetry Stats: Always populate TBA data and scouting stats if available */}
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#68736D] flex-wrap pt-0.5">
                        {teamStats?.tba_rank ? (
                          <span className="font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                            Rank #{teamStats.tba_rank}
                          </span>
                        ) : null}

                        {teamStats?.tba_opr && teamStats.tba_opr > 0 ? (
                          <>
                            <span>•</span>
                            <span>{teamStats.tba_opr.toFixed(1)} OPR</span>
                          </>
                        ) : null}

                        {(teamStats?.match13_xp ?? teamStats?.statbotics_epa) != null ? (
                          <>
                            <span>•</span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                              {((teamStats.match13_xp ?? teamStats.statbotics_epa) as number).toFixed(1)} xP
                            </span>
                          </>
                        ) : null}

                        {teamStats && teamStats.matches_scouted > 0 ? (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 text-[#1F2522] dark:text-[#E7ECE9]">
                              <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                              <span>{teamStats.avg_driver_skill.toFixed(1)}</span>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5">
                              <Shield className="w-3 h-3 text-blue-500" />
                              <span>{teamStats.avg_defense_rating.toFixed(1)}/5</span>
                            </span>
                            <span>•</span>
                            <span>{teamStats.matches_scouted} scouted</span>
                          </>
                        ) : (
                          <>
                            <span>•</span>
                            <span className="italic">Unscouted</span>
                          </>
                        )}
                      </div>

                      {item.notes && (
                        <p className="text-xs text-[#68736D] italic pt-0.5">
                          "{item.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePicked(item.team_number)}
                      className={`px-2 py-1 rounded-md text-xs font-mono border transition-colors ${
                        isPicked
                          ? 'bg-white dark:bg-[#181D1B] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
                          : 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                      }`}
                    >
                      <Check className="w-3 h-3 inline mr-1" />
                      <span>{isPicked ? 'Picked' : 'Available'}</span>
                    </button>

                    {isAdmin && (
                      <select
                        value={item.tier || 'Tier 1'}
                        onChange={(e) => handleTierChange(item.team_number, e.target.value as any)}
                        className="py-1 px-1.5 text-xs rounded-md border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] font-mono text-xs"
                      >
                        <option value="Tier 1">Tier 1</option>
                        <option value="Tier 2">Tier 2</option>
                        <option value="Tier 3">Tier 3</option>
                        <option value="DNP">DNP</option>
                      </select>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNotesTeam(item.team_number);
                          setTempNotes(item.notes || '');
                        }}
                        className="p-1.5 rounded-md text-[#68736D] hover:text-[#1F2522] transition-colors"
                        title="Edit Strategy Notes"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {isAdmin && (
                      <div className="flex items-center">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveUp(index)}
                          className="p-1 rounded text-[#68736D] hover:text-[#1F2522] disabled:opacity-30 transition-colors"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === currentList.length - 1}
                          onClick={() => handleMoveDown(index)}
                          className="p-1 rounded text-[#68736D] hover:text-[#1F2522] disabled:opacity-30 transition-colors"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemove(item.team_number)}
                        className="p-1 rounded text-[#68736D] hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Notes Editing Modal */}
      {editingNotesTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-5 shadow-xl space-y-3">
            <h3 className="font-semibold text-sm text-[#1F2522] dark:text-[#E7ECE9]">
              Strategy Notes: Team {editingNotesTeam}
            </h3>
            <textarea
              rows={3}
              value={tempNotes}
              onChange={(e) => setTempNotes(e.target.value)}
              placeholder="Enter strategy notes..."
              className="w-full p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs focus:outline-none focus:border-[#174A3A]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingNotesTeam(null)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#68736D] hover:bg-[#F7F6F2] dark:hover:bg-[#1E2422]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveNotes(editingNotesTeam)}
                className="px-3.5 py-1.5 rounded-lg bg-[#174A3A] text-white text-xs font-medium"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
