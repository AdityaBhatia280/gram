import React, { useState, useEffect, useMemo } from 'react';
import { 
  Check, 
  X, 
  Star, 
  Send, 
  RotateCcw, 
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Lock,
  Crosshair,
  Layers,
  Box,
  Radio,
  ShieldAlert,
  ArrowRight,
  UserCheck
} from 'lucide-react';
import { 
  MatchScoutingState, 
  initialMatchState, 
  TBAMatch, 
  TBATeam, 
  ScoutingRecord,
  TeamAggregatedStats,
  AppUser,
  MovementOption,
  MOVEMENT_OPTIONS,
  RobotArchetype,
  ROBOT_ARCHETYPES,
  ScoutAssignment
} from '../types';
import { submitScoutingData, subscribeToAssignments, saveScoutAssignment } from '../lib/scoutingStore';
import { getActiveEventKey } from '../lib/tbaApi';

interface ScoutFormProps {
  matches: TBAMatch[];
  teams: TBATeam[];
  teamsData?: TeamAggregatedStats[];
  currentUser?: AppUser;
  onOpenQR?: (record: ScoutingRecord) => void;
  onRecordSaved: (record: ScoutingRecord) => void;
  onOpenEventSelector?: () => void;
  defaultScouterName?: string;
  activeEventKey?: string;
}

export const ScoutForm: React.FC<ScoutFormProps> = ({
  matches,
  teams,
  teamsData = [],
  currentUser,
  onRecordSaved,
  onOpenEventSelector,
  defaultScouterName,
  activeEventKey
}) => {
  const currentEventKey = activeEventKey || getActiveEventKey();

  // Read-only Scouter Name tied to logged-in user account
  const accountScouterName = useMemo(() => {
    if (currentUser?.displayName && currentUser.displayName.trim()) {
      return currentUser.displayName.trim();
    }
    if (currentUser?.email && currentUser.email.trim()) {
      return currentUser.email.split('@')[0];
    }
    return defaultScouterName || 'Radicubs Scouter';
  }, [currentUser, defaultScouterName]);

  const [formState, setFormState] = useState<MatchScoutingState>({ 
    ...initialMatchState,
    event_key: currentEventKey,
    auto_moved: true,
    movement_status: 'no_issues',
    movement_level: 1,
    robot_archetype: 'turret',
    bump_only: false,
    is_disabled: false,
    breakdown_status: 'none',
    driver_skill: 3,
    defense_rating: 1,
    no_defense_played: false,
    comments: ''
  });

  const [assignments, setAssignments] = useState<ScoutAssignment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; record: ScoutingRecord } | null>(null);

  // Subscribe to real-time team assignments for this event
  useEffect(() => {
    const unsub = subscribeToAssignments(currentEventKey, (list) => {
      setAssignments(list);
    });
    return () => unsub();
  }, [currentEventKey]);

  // All assignments assigned to this logged-in scouter
  const myAssignments = useMemo(() => {
    if (!currentUser?.uid) return [];
    return assignments.filter(a => a.user_uid === currentUser.uid);
  }, [assignments, currentUser?.uid]);

  // Next active uncompleted assignment
  const myActiveAssignment = useMemo(() => {
    return myAssignments.find(a => !a.completed) || myAssignments[0] || null;
  }, [myAssignments]);

  // Automatic match and team number logic
  useEffect(() => {
    // 1. If assigned by admin and current form is blank, auto-populate first pending assignment
    if (myActiveAssignment && !formState.match_number && !formState.team_number) {
      setFormState(prev => ({
        ...prev,
        match_number: myActiveAssignment.match_number,
        team_number: myActiveAssignment.team_number
      }));
      return;
    }

    // 2. If no assignment and match number is empty, auto-pick first scheduled qualification match
    if (!formState.match_number && matches.length > 0) {
      const qual = [...matches]
        .filter(m => m.comp_level === 'qm')
        .sort((a, b) => a.match_number - b.match_number);
      if (qual.length > 0) {
        setFormState(prev => ({ ...prev, match_number: `Q${qual[0].match_number}` }));
      }
    }
  }, [myActiveAssignment, matches, formState.match_number, formState.team_number]);

  useEffect(() => {
    setFormState(prev => ({ ...prev, event_key: currentEventKey }));
  }, [currentEventKey]);

  const matchMap = useMemo(() => {
    const map = new Map<number, TBAMatch>();
    const qualMatches = matches.filter(m => m.comp_level === 'qm');
    if (qualMatches.length > 0) {
      qualMatches.forEach(m => map.set(m.match_number, m));
    } else {
      matches.forEach(m => map.set(m.match_number, m));
    }
    return map;
  }, [matches]);

  const teamLookup = useMemo(() => {
    const map = new Map<string, TBATeam>();
    teams.forEach(t => map.set(String(t.team_number), t));
    return map;
  }, [teams]);

  const teamStatsLookup = useMemo(() => {
    const map = new Map<string, TeamAggregatedStats>();
    teamsData.forEach(t => map.set(t.team_number, t));
    return map;
  }, [teamsData]);

  const selectedTeamStats = useMemo(() => {
    const num = formState.team_number.trim();
    if (!num) return null;
    return teamStatsLookup.get(num) || null;
  }, [formState.team_number, teamStatsLookup]);

  // Teams playing in the currently entered match
  const matchAlliances = useMemo(() => {
    const cleanNum = parseInt(formState.match_number.replace(/\D/g, ''), 10);
    if (isNaN(cleanNum) || !matchMap.has(cleanNum)) return null;
    const matchObj = matchMap.get(cleanNum)!;
    const red = (matchObj.alliances.red.team_keys || []).map(k => k.replace(/^frc/, ''));
    const blue = (matchObj.alliances.blue.team_keys || []).map(k => k.replace(/^frc/, ''));
    return { red, blue };
  }, [formState.match_number, matchMap]);

  // If match is selected but team is empty, auto-pick first available team from alliance
  useEffect(() => {
    if (matchAlliances && !formState.team_number) {
      const firstTeam = matchAlliances.red[0] || matchAlliances.blue[0];
      if (firstTeam) {
        setFormState(prev => ({ ...prev, team_number: firstTeam }));
      }
    }
  }, [matchAlliances, formState.team_number]);

  const handleMovementChange = (option: MovementOption, level: number) => {
    setFormState(prev => ({
      ...prev,
      movement_status: option,
      movement_level: level,
      auto_moved: option !== 'didnt_move'
    }));
  };

  const handleBreakdownChange = (status: 'none' | 'partial' | 'dead') => {
    const isDead = status === 'dead';
    const rel = status === 'dead' ? 1 : status === 'partial' ? 3 : 5;
    setFormState(prev => ({
      ...prev,
      breakdown_status: status,
      is_disabled: isDead,
      reliability: rel
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.team_number.trim() || !formState.match_number.trim()) {
      alert('Please select or enter both Match Number and Team Number before submitting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const submissionData: MatchScoutingState = {
        ...formState,
        scouter_name: accountScouterName
      };

      const result = await submitScoutingData(
        submissionData, 
        accountScouterName
      );
      onRecordSaved(result.record);

      // Auto-complete matching assignment if exists
      const cleanMatch = formState.match_number.replace(/\s+/g, '').toUpperCase();
      const cleanTeam = formState.team_number.trim();
      const matchingAssignment = myAssignments.find(
        a => !a.completed &&
        a.team_number.trim() === cleanTeam &&
        a.match_number.replace(/\s+/g, '').toUpperCase() === cleanMatch
      );
      if (matchingAssignment) {
        saveScoutAssignment({
          ...matchingAssignment,
          completed: true
        }).catch(err => console.warn('Could not mark assignment completed:', err));
      }

      setFeedback({
        text: `Match ${formState.match_number} for Team #${formState.team_number} recorded successfully!`,
        record: result.record
      });
    } catch (err: any) {
      console.error('Submit error:', err);
      alert(`Submission notice: ${err?.message || 'Check connection'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNextMatch = () => {
    const currentNum = parseInt(formState.match_number.replace(/\D/g, ''), 10);
    const nextMatch = !isNaN(currentNum) ? `Q${currentNum + 1}` : '';
    
    setFeedback(null);
    setFormState({
      ...initialMatchState,
      event_key: currentEventKey,
      match_number: nextMatch,
      team_number: '',
      auto_moved: true,
      movement_status: 'no_issues',
      movement_level: 1,
      robot_archetype: 'turret',
      bump_only: false,
      is_disabled: false,
      breakdown_status: 'none',
      driver_skill: 3,
      defense_rating: 1,
      no_defense_played: false,
      comments: ''
    });
  };

  const selectedTeamObj = teamLookup.get(formState.team_number.trim());
  const teamNick = selectedTeamObj ? (selectedTeamObj.nickname || selectedTeamObj.name) : '';

  const driverDescriptions: Record<number, string> = {
    5: 'World class — Elite precision, fluid cycle paths, best on field',
    4: 'Strong driver — Fast, agile, experienced maneuvering',
    3: 'Competent — Solid & reliable (Radicubs 7503 standard)',
    2: 'Inconsistent — Hesitant lines, frequent pauses or collisions',
    1: 'Developing — Struggling with orientation or throttle control'
  };

  const defenseDescriptions: Record<number, string> = {
    5: 'Lockdown elite — Dominant pinning and cycle denial',
    4: 'Strong defense — Effective disruption and blocking',
    3: 'Positional — Stood ground and slowed opponent paths',
    2: 'Light pushing — Easily bypassed by good drivers',
    1: 'Light / Ineffective defense'
  };

  const currentBreakdown = formState.breakdown_status || (formState.is_disabled ? 'dead' : 'none');

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      
      {/* Top Banner: Event & Scouter Name (Read-Only Account Name) */}
      <div className="p-4 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] flex items-center justify-center font-mono font-bold text-xs">
            7503
          </div>
          <div>
            <div className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              Match Scouting
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#86868b]">
              <span>Event:</span>
              <button
                type="button"
                onClick={onOpenEventSelector}
                className="font-mono text-xs font-medium text-[#0071e3] hover:underline dark:text-[#3898ec] uppercase cursor-pointer"
              >
                {currentEventKey}
              </button>
            </div>
          </div>
        </div>

        {/* Read-Only Account Name */}
        <div className="flex items-center gap-2">
          <div 
            id="scouter-account-display"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 text-xs"
            title="Scouter identity is permanently locked to your authenticated account"
          >
            <Lock className="w-3.5 h-3.5 text-[#86868b]" />
            <span className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              {accountScouterName}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] font-mono">
              Account
            </span>
          </div>
        </div>
      </div>

      {/* Admin Assigned Tasks Notification & Queue */}
      {myAssignments.length > 0 && (
        <div className="p-4 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-2.5 text-xs shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#0071e3] dark:text-[#3898ec] shrink-0" />
              <span className="font-semibold font-mono uppercase text-[11px] text-[#1d1d1f] dark:text-[#f5f5f7]">
                Your Scouting Queue ({myAssignments.filter(a => a.completed).length}/{myAssignments.length} Done)
              </span>
            </div>
            <span className="text-[11px] text-[#86868b]">
              Click match to load:
            </span>
          </div>

          {/* Horizontal scrollable chips of assigned matches */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 scrollbar-thin">
            {myAssignments.map((a) => {
              const isSelected = formState.match_number.replace(/\s+/g, '').toUpperCase() === a.match_number.replace(/\s+/g, '').toUpperCase() &&
                formState.team_number.trim() === a.team_number.trim();

              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setFormState(prev => ({
                    ...prev,
                    match_number: a.match_number,
                    team_number: a.team_number
                  }))}
                  className={`px-3 py-1.5 rounded-full border text-xs font-mono font-medium flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0071e3] text-white border-[#0071e3] shadow-xs'
                      : a.completed
                      ? 'bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#86868b] border-[#d6d6d6]/40 dark:border-white/10 line-through opacity-75'
                      : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-[#f5f5f7] border-[#d6d6d6]/60 dark:border-white/10 hover:border-[#0071e3]'
                  }`}
                >
                  <span>{a.match_number}</span>
                  <span>•</span>
                  <span>#{a.team_number}</span>
                  {a.alliance_station && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${
                      a.alliance_station.startsWith('R') ? 'bg-rose-500/10 text-rose-600' : 'bg-[#0071e3]/10 text-[#0071e3]'
                    }`}>
                      {a.alliance_station}
                    </span>
                  )}
                  {a.completed && <Check className="w-3 h-3 text-emerald-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Submission Feedback Alert */}
      {feedback && (
        <div className="p-4 rounded-[28px] bg-emerald-500/10 border border-emerald-500/20 space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="flex-1">
              <span className="text-sm font-semibold text-emerald-900 dark:text-emerald-200 block">
                {feedback.text}
              </span>
              <span className="text-xs text-[#86868b]">
                Live cloud sync complete. Picklists and strategy models updated.
              </span>
            </div>
          </div>
          <button
            id="scout-next-match-btn"
            onClick={handleNextMatch}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#0071e3] text-xs font-medium text-white hover:bg-[#0077ed] transition-colors cursor-pointer shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Scout Next Match</span>
          </button>
        </div>
      )}

      {/* 1. TEAM & MATCH (AUTOMATIC & QUICK ALLIANCE SELECTION) */}
      <section className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-4 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#d6d6d6]/40 dark:border-white/10 pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-mono">
            1. Team & Match
          </h3>
          {teamNick ? (
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec]">
              {teamNick}
            </span>
          ) : (
            <span className="text-[11px] text-[#86868b]">
              {teams.length > 0 ? `${teams.length} teams registered` : 'Loading schedule...'}
            </span>
          )}
        </div>

        {/* Quick Match Picker from TBA Schedule */}
        {matches.length > 0 && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-[#86868b]">
              Select Scheduled Match:
            </label>
            <select
              id="scheduled-matches-dropdown"
              value={formState.match_number}
              onChange={(e) => {
                const matchVal = e.target.value;
                setFormState(prev => ({ ...prev, match_number: matchVal }));
              }}
              className="w-full py-2.5 px-4 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-xs font-medium text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] cursor-pointer font-mono"
            >
              <option value="">-- Choose Match ({matches.length} Scheduled) --</option>
              {[...matches]
                .filter(m => m.comp_level === 'qm')
                .sort((a, b) => a.match_number - b.match_number)
                .map(m => {
                  const redStr = m.alliances.red.team_keys.map(k => k.replace('frc', '')).join(', ');
                  const blueStr = m.alliances.blue.team_keys.map(k => k.replace('frc', '')).join(', ');
                  return (
                    <option key={m.key} value={`Q${m.match_number}`}>
                      Q{m.match_number} (Red: {redStr} vs Blue: {blueStr})
                    </option>
                  );
                })}
            </select>
          </div>
        )}

        {/* Match # and Team # Inputs */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#86868b]">Match Number</label>
            <input
              id="match-number-input"
              type="text"
              value={formState.match_number}
              onChange={(e) => setFormState(prev => ({ ...prev, match_number: e.target.value }))}
              placeholder="e.g. Q1, 14"
              className="w-full h-11 px-4 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-base font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] focus:border-[#0071e3] focus:ring-2 focus:ring-[#0071e3]/20 focus:outline-none font-mono transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#86868b]">Team Number</label>
            <input
              id="team-number-input"
              type="number"
              value={formState.team_number}
              onChange={(e) => setFormState(prev => ({ ...prev, team_number: e.target.value }))}
              placeholder="e.g. 7503"
              className="w-full h-11 px-4 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-base font-semibold text-[#0071e3] dark:text-[#3898ec] focus:border-[#0071e3] focus:ring-2 focus:ring-[#0071e3]/20 focus:outline-none font-mono transition-all"
            />
          </div>
        </div>

        {/* 6-Robot One-Tap Alliance Selector */}
        {matchAlliances && (
          <div className="pt-2 border-t border-[#d6d6d6]/40 dark:border-white/10 space-y-2.5">
            <span className="text-[11px] font-semibold text-[#86868b] uppercase font-mono">
              Quick One-Tap Selection (Match {formState.match_number}):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Red Alliance */}
              <div className="p-3 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/30 space-y-2">
                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase font-mono">
                  Red Alliance
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {matchAlliances.red.map((tNum, idx) => {
                    const isSelected = formState.team_number === tNum;
                    const nick = teamLookup.get(tNum)?.nickname || '';
                    return (
                      <button
                        key={tNum}
                        type="button"
                        onClick={() => setFormState(prev => ({ ...prev, team_number: tNum }))}
                        className={`p-2 rounded-xl text-center border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-rose-600 text-white border-rose-700 font-bold shadow-xs'
                            : 'bg-white dark:bg-[#2c2c2e] text-rose-800 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/40 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                        }`}
                      >
                        <div className="text-[9px] text-rose-500 font-mono">R{idx + 1}</div>
                        <div className="font-mono text-xs font-semibold">#{tNum}</div>
                        {nick && <div className="text-[9px] truncate opacity-90">{nick}</div>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Blue Alliance */}
              <div className="p-3 rounded-2xl bg-[#0071e3]/5 dark:bg-[#0071e3]/10 border border-[#0071e3]/20 dark:border-[#0071e3]/20 space-y-2">
                <span className="text-[10px] font-bold text-[#0071e3] dark:text-[#3898ec] uppercase font-mono">
                  Blue Alliance
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {matchAlliances.blue.map((tNum, idx) => {
                    const isSelected = formState.team_number === tNum;
                    const nick = teamLookup.get(tNum)?.nickname || '';
                    return (
                      <button
                        key={tNum}
                        type="button"
                        onClick={() => setFormState(prev => ({ ...prev, team_number: tNum }))}
                        className={`p-2 rounded-xl text-center border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#0071e3] text-white border-[#0071e3] font-bold shadow-xs'
                            : 'bg-white dark:bg-[#2c2c2e] text-[#0071e3] dark:text-[#3898ec] border-[#0071e3]/20 dark:border-[#0071e3]/30 hover:bg-[#0071e3]/10'
                        }`}
                      >
                        <div className="text-[9px] text-[#0071e3]/70 font-mono">B{idx + 1}</div>
                        <div className="font-mono text-xs font-semibold">#{tNum}</div>
                        {nick && <div className="text-[9px] truncate opacity-90">{nick}</div>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Selected Team Verified Badge & Live TBA Snapshot */}
        {selectedTeamStats && (
          <div className="p-3 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                #{selectedTeamStats.team_number} — {selectedTeamStats.team_name}
              </span>
              <span className="text-xs font-mono font-bold text-[#0071e3] dark:text-[#3898ec]">
                {selectedTeamStats.tba_rank ? `Rank #${selectedTeamStats.tba_rank}` : 'Unranked'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#86868b] font-mono">
              <span>Record: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{selectedTeamStats.tba_record || '0-0-0'}</strong></span>
              <span>OPR: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{selectedTeamStats.tba_opr ? selectedTeamStats.tba_opr.toFixed(1) : '—'}</strong></span>
              <span>Scouted: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{selectedTeamStats.matches_scouted}</strong></span>
            </div>
          </div>
        )}
      </section>

      {/* 2. ROBOT ARCHETYPE & SUBSYSTEMS */}
      <section className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-4 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#d6d6d6]/40 dark:border-white/10 pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-mono">
            2. Robot Archetype
          </h3>
          <span className="text-[11px] text-[#86868b]">Shooter & intake architecture</span>
        </div>

        {/* 4 Archetype Choices */}
        <div className="grid grid-cols-2 gap-2.5">
          {ROBOT_ARCHETYPES.map((arch) => {
            const isSelected = formState.robot_archetype === arch.id;
            return (
              <button
                key={arch.id}
                type="button"
                id={`archetype-btn-${arch.id}`}
                onClick={() => setFormState(prev => ({ ...prev, robot_archetype: arch.id }))}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0071e3]/10 dark:bg-[#0071e3]/20 border-[#0071e3] text-[#0071e3] dark:text-[#3898ec]'
                    : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{arch.label}</span>
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    isSelected ? 'border-[#0071e3] bg-[#0071e3] text-white' : 'border-[#86868b]/40'
                  }`}>
                    {isSelected && <Check className="w-2.5 h-2.5" />}
                  </div>
                </div>
                <p className="text-[10px] mt-1 text-[#86868b] leading-tight">
                  {arch.detail}
                </p>
              </button>
            );
          })}
        </div>

        {/* Bump-Only Robot Checkbox */}
        <div className="pt-2 border-t border-[#d6d6d6]/40 dark:border-white/10">
          <label 
            id="bump-only-toggle"
            className="flex items-start gap-3 p-3 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 cursor-pointer select-none hover:border-[#0071e3] transition-all"
          >
            <input
              type="checkbox"
              id="bump-only-checkbox"
              checked={Boolean(formState.bump_only)}
              onChange={(e) => setFormState(prev => ({ ...prev, bump_only: e.target.checked }))}
              className="mt-0.5 w-4 h-4 rounded text-[#0071e3] focus:ring-[#0071e3] accent-[#0071e3] cursor-pointer"
            />
            <div>
              <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] block">
                Bump Only Robot
              </span>
              <span className="text-[11px] text-[#86868b] leading-tight block">
                Robot is configured specifically for bump crossing.
              </span>
            </div>
          </label>
        </div>
      </section>

      {/* 3. DID THEY MOVE? (5 OPTIONS: NO ISSUES TO DIDN'T MOVE) */}
      <section className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#d6d6d6]/40 dark:border-white/10 pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-mono">
            3. Did They Move? (Autonomous)
          </h3>
          <span className="text-[11px] text-[#86868b]">5-Level Movement Scale</span>
        </div>

        <div className="space-y-2">
          {MOVEMENT_OPTIONS.map((opt) => {
            const isSelected = formState.movement_status === opt.id || formState.movement_level === opt.level;
            
            // Color accents by severity
            const getColors = () => {
              if (!isSelected) {
                return 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]';
              }
              if (opt.level === 1) return 'bg-[#0071e3]/10 dark:bg-[#0071e3]/20 border-[#0071e3] text-[#0071e3] dark:text-[#3898ec]';
              if (opt.level === 2) return 'bg-emerald-500/10 border-emerald-500 text-emerald-800 dark:text-emerald-300';
              if (opt.level === 3) return 'bg-amber-500/10 border-amber-500 text-amber-800 dark:text-amber-300';
              if (opt.level === 4) return 'bg-orange-500/10 border-orange-500 text-orange-800 dark:text-orange-300';
              return 'bg-rose-500/10 border-rose-500 text-rose-800 dark:text-rose-300';
            };

            return (
              <button
                key={opt.id}
                type="button"
                id={`movement-opt-${opt.id}`}
                onClick={() => handleMovementChange(opt.id, opt.level)}
                className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${getColors()}`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full flex items-center justify-center font-mono text-xs font-bold border shrink-0">
                    {opt.level}
                  </span>
                  <div>
                    <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] block">
                      {opt.label}
                    </span>
                    <span className="text-[11px] text-[#86868b]">
                      {opt.desc}
                    </span>
                  </div>
                </div>

                <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  isSelected ? 'border-current bg-current text-white dark:text-black' : 'border-[#86868b]/40'
                }`}>
                  {isSelected && <Check className="w-2.5 h-2.5" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. DID THE ROBOT BREAK? */}
      <section className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#d6d6d6]/40 dark:border-white/10 pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-mono">
            4. Did the Robot Break?
          </h3>
          <span className="text-[11px] text-[#86868b]">Mechanical / electrical status</span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {/* NO - RAN SMOOTHLY */}
          <button
            type="button"
            id="did-break-no-btn"
            onClick={() => handleBreakdownChange('none')}
            className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
              currentBreakdown === 'none'
                ? 'bg-[#0071e3]/10 dark:bg-[#0071e3]/20 border-[#0071e3] text-[#0071e3] dark:text-[#3898ec]'
                : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
            }`}
          >
            <div className={`w-6 h-6 rounded-full flex items-center justify-center border ${
              currentBreakdown === 'none' ? 'border-[#0071e3] bg-[#0071e3] text-white' : 'border-[#86868b]/40'
            }`}>
              {currentBreakdown === 'none' ? <Check className="w-3.5 h-3.5" /> : null}
            </div>
            <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">No</span>
            <span className="text-[10px] leading-tight text-[#86868b]">
              Ran smoothly
            </span>
          </button>

          {/* PARTIALLY */}
          <button
            type="button"
            id="did-break-partial-btn"
            onClick={() => handleBreakdownChange('partial')}
            className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
              currentBreakdown === 'partial'
                ? 'bg-amber-500/10 border-amber-500 text-amber-800 dark:text-amber-300'
                : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
            }`}
          >
            <div className={`w-6 h-6 rounded-full flex items-center justify-center border ${
              currentBreakdown === 'partial' ? 'border-amber-500 bg-amber-500 text-white' : 'border-[#86868b]/40'
            }`}>
              {currentBreakdown === 'partial' ? <AlertTriangle className="w-3.5 h-3.5" /> : null}
            </div>
            <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">Partially</span>
            <span className="text-[10px] leading-tight text-[#86868b]">
              Subsystem broken
            </span>
          </button>

          {/* YES - DEAD */}
          <button
            type="button"
            id="did-break-yes-btn"
            onClick={() => handleBreakdownChange('dead')}
            className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
              currentBreakdown === 'dead'
                ? 'bg-rose-500/10 border-rose-500 text-rose-800 dark:text-rose-300'
                : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
            }`}
          >
            <div className={`w-6 h-6 rounded-full flex items-center justify-center border ${
              currentBreakdown === 'dead' ? 'border-rose-500 bg-rose-500 text-white' : 'border-[#86868b]/40'
            }`}>
              {currentBreakdown === 'dead' ? <AlertOctagon className="w-3.5 h-3.5" /> : null}
            </div>
            <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">Yes</span>
            <span className="text-[10px] leading-tight text-[#86868b]">
              Dead on field
            </span>
          </button>
        </div>
      </section>

      {/* 5. DRIVER RATING (1-5 STARS) */}
      <section className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#d6d6d6]/40 dark:border-white/10 pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-mono">
            5. Driver Rating
          </h3>
          <span className="font-mono text-xs font-bold text-[#0071e3] dark:text-[#3898ec]">
            {formState.driver_skill} / 5 Stars
          </span>
        </div>

        <p className="text-xs text-[#86868b] min-h-[18px]">
          {driverDescriptions[formState.driver_skill]}
        </p>

        <div className="flex items-center justify-between pt-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              id={`driver-skill-star-${star}`}
              onClick={() => setFormState(prev => ({ ...prev, driver_skill: star }))}
              className="p-2.5 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] transition-colors cursor-pointer"
            >
              <Star
                className={`w-8 h-8 transition-colors ${
                  star <= formState.driver_skill
                    ? 'text-amber-400 fill-amber-400'
                    : 'text-[#d6d6d6] dark:text-[#3a3a3c]'
                }`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* 6. DEFENSE RATING (CHECKBOX: NO DEFENSE PLAYED) */}
      <section className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-4 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#d6d6d6]/40 dark:border-white/10 pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-mono">
            6. Defense Rating
          </h3>
          <span className="font-mono text-xs font-bold text-[#0071e3] dark:text-[#3898ec]">
            {formState.no_defense_played ? 'Excluded' : `${formState.defense_rating} / 5 Stars`}
          </span>
        </div>

        {/* "No defense was played" Checkbox Option */}
        <label 
          id="no-defense-played-toggle"
          className="flex items-center gap-3 p-3 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 cursor-pointer select-none hover:border-[#0071e3] transition-all"
        >
          <input
            type="checkbox"
            id="no-defense-played-checkbox"
            checked={Boolean(formState.no_defense_played)}
            onChange={(e) => {
              const checked = e.target.checked;
              setFormState(prev => ({
                ...prev,
                no_defense_played: checked,
                defense_rating: checked ? 0 : (prev.defense_rating > 0 ? prev.defense_rating : 1)
              }));
            }}
            className="w-4 h-4 rounded text-[#0071e3] focus:ring-[#0071e3] accent-[#0071e3] cursor-pointer"
          />
          <div>
            <span className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] block">
              No defense was played
            </span>
            <span className="text-[11px] text-[#86868b] block">
              Team solely played offense or cycles — does not count stars towards defense averages.
            </span>
          </div>
        </label>

        {/* 1-5 Star Defense Buttons (Disabled if No Defense Played) */}
        <div className={`space-y-3 transition-opacity ${formState.no_defense_played ? 'opacity-35 pointer-events-none' : 'opacity-100'}`}>
          <p className="text-xs text-[#86868b] min-h-[18px]">
            {formState.no_defense_played 
              ? 'Defense rating disabled because no defense was played.' 
              : defenseDescriptions[formState.defense_rating || 1]}
          </p>

          <div className="flex items-center justify-between pt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                id={`defense-rating-star-${star}`}
                disabled={formState.no_defense_played}
                onClick={() => setFormState(prev => ({ ...prev, defense_rating: star }))}
                className="p-2.5 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] transition-colors cursor-pointer"
              >
                <Star
                  className={`w-8 h-8 transition-colors ${
                    !formState.no_defense_played && star <= (formState.defense_rating || 0)
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-[#d6d6d6] dark:text-[#3a3a3c]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 7. NOTES */}
      <section className="p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#d6d6d6]/40 dark:border-white/10 pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7] uppercase font-mono">
            7. Notes & Observations
          </h3>
          <span className="text-[11px] text-[#86868b]">Optional insights</span>
        </div>

        <textarea
          id="scout-comments-input"
          rows={3}
          value={formState.comments}
          onChange={(e) => setFormState(prev => ({ ...prev, comments: e.target.value }))}
          placeholder="e.g. Quick swerve cycles, good intake from outpost, pinned opponent feeder..."
          className="w-full p-4 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-xs text-[#1d1d1f] dark:text-[#f5f5f7] focus:border-[#0071e3] focus:ring-2 focus:ring-[#0071e3]/20 focus:outline-none placeholder:text-[#86868b] resize-none transition-all"
        />
      </section>

      {/* SUBMIT BAR - Sleek floating dock */}
      <section className="sticky bottom-4 z-30 p-3.5 rounded-full bg-white/80 dark:bg-[#1d1d1f]/80 border border-[#d6d6d6]/60 dark:border-white/10 backdrop-blur-xl shadow-lg flex items-center justify-between gap-3">
        <div className="px-3 text-xs text-[#86868b] flex items-center gap-2">
          <span>Match <strong className="font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">{formState.match_number || '—'}</strong></span>
          <span>•</span>
          <span>Team <strong className="font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">{formState.team_number || '—'}</strong></span>
          {formState.team_number && teamNick && (
            <span className="hidden sm:inline text-[11px] text-[#0071e3] dark:text-[#3898ec]">({teamNick})</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            id="reset-form-btn"
            onClick={() => setFormState({
              ...initialMatchState,
              event_key: currentEventKey,
              auto_moved: true,
              movement_status: 'no_issues',
              movement_level: 1,
              robot_archetype: 'turret',
              bump_only: false,
              is_disabled: false,
              breakdown_status: 'none',
              driver_skill: 3,
              defense_rating: 1,
              no_defense_played: false,
              comments: ''
            })}
            className="py-2 px-4 rounded-full border border-[#d6d6d6]/60 dark:border-white/10 text-[#1d1d1f] dark:text-[#f5f5f7] text-xs font-medium hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] transition-colors cursor-pointer"
          >
            Reset
          </button>
          
          <button
            type="button"
            id="submit-scout-form-btn"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="h-10 px-5 flex items-center justify-center gap-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Recording...' : 'Submit to Cloud'}</span>
          </button>
        </div>
      </section>

    </div>
  );
};
