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
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      
      {/* Top Banner: Event & Scouter Name (Read-Only Account Name) */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] flex items-center justify-center font-mono font-bold text-xs">
            7503
          </div>
          <div>
            <div className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              Match Scouting
            </div>
            <div className="flex items-center gap-1 text-xs text-[#68736D] dark:text-[#8B9892]">
              <span>Event:</span>
              <button
                type="button"
                onClick={onOpenEventSelector}
                className="font-mono text-xs font-medium text-[#174A3A] hover:underline dark:text-[#A8C7B8] uppercase cursor-pointer"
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
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs"
            title="Scouter identity is permanently locked to your authenticated account"
          >
            <Lock className="w-3.5 h-3.5 text-[#68736D] dark:text-[#8B9892]" />
            <span className="font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              {accountScouterName}
            </span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-mono">
              Account
            </span>
          </div>
        </div>
      </div>

      {/* Admin Assigned Tasks Notification & Queue */}
      {myAssignments.length > 0 && (
        <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 space-y-2 text-xs text-sky-950 dark:text-sky-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="font-semibold font-mono uppercase">
                Your Scouting Queue Today ({myAssignments.filter(a => a.completed).length}/{myAssignments.length} Done)
              </span>
            </div>
            <span className="text-[11px] text-sky-700 dark:text-sky-300">
              Click any match to load into form:
            </span>
          </div>

          {/* Horizontal scrollable chips of assigned matches */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5">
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
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-600 text-white border-sky-700 shadow-xs ring-2 ring-sky-300 dark:ring-sky-700'
                      : a.completed
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-300 line-through opacity-75'
                      : 'bg-white dark:bg-[#181D1B] text-sky-950 dark:text-sky-200 border-sky-200 dark:border-sky-800 hover:border-sky-400'
                  }`}
                >
                  <span>{a.match_number}</span>
                  <span>•</span>
                  <span>#{a.team_number}</span>
                  {a.alliance_station && (
                    <span className={`text-[9px] px-1 rounded ${
                      a.alliance_station.startsWith('R') ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'
                    }`}>
                      {a.alliance_station}
                    </span>
                  )}
                  {a.completed && <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Submission Feedback Alert */}
      {feedback && (
        <div className="p-4 rounded-xl bg-[#E7F0EA] dark:bg-[#1A2E26] border border-[#A8C7B8]/40 space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#174A3A] dark:text-[#A8C7B8] shrink-0" />
            <div className="flex-1">
              <span className="text-sm font-semibold text-[#174A3A] dark:text-[#A8C7B8] block">
                {feedback.text}
              </span>
              <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9]">
                Live cloud sync complete. Picklists and strategy models updated.
              </span>
            </div>
          </div>
          <button
            id="scout-next-match-btn"
            onClick={handleNextMatch}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#174A3A] text-xs font-medium text-white hover:bg-[#133E31] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Scout Next Match</span>
          </button>
        </div>
      )}

      {/* 1. TEAM & MATCH (AUTOMATIC & QUICK ALLIANCE SELECTION) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-2">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            1. Team & Match
          </h3>
          {teamNick ? (
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-[#E7F0EA] text-[#174A3A] dark:bg-[#1A2E26] dark:text-[#A8C7B8]">
              {teamNick}
            </span>
          ) : (
            <span className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
              {teams.length > 0 ? `${teams.length} teams registered` : 'Loading schedule...'}
            </span>
          )}
        </div>

        {/* Quick Match Picker from TBA Schedule */}
        {matches.length > 0 && (
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892]">
              Select Scheduled Match:
            </label>
            <select
              id="scheduled-matches-dropdown"
              value={formState.match_number}
              onChange={(e) => {
                const matchVal = e.target.value;
                setFormState(prev => ({ ...prev, match_number: matchVal }));
              }}
              className="w-full py-2 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A] cursor-pointer font-mono"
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
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">Match Number</label>
            <input
              id="match-number-input"
              type="text"
              value={formState.match_number}
              onChange={(e) => setFormState(prev => ({ ...prev, match_number: e.target.value }))}
              placeholder="e.g. Q1, 14"
              className="w-full h-11 px-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-base font-semibold text-[#1F2522] dark:text-[#E7ECE9] focus:border-[#174A3A] focus:outline-none font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">Team Number</label>
            <input
              id="team-number-input"
              type="number"
              value={formState.team_number}
              onChange={(e) => setFormState(prev => ({ ...prev, team_number: e.target.value }))}
              placeholder="e.g. 7503"
              className="w-full h-11 px-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-base font-semibold text-[#174A3A] dark:text-[#A8C7B8] focus:border-[#174A3A] focus:outline-none font-mono"
            />
          </div>
        </div>

        {/* 6-Robot One-Tap Alliance Selector */}
        {matchAlliances && (
          <div className="pt-2 border-t border-[#E3E4DF] dark:border-[#29312E] space-y-2">
            <span className="text-[11px] font-semibold text-[#68736D] dark:text-[#8B9892] uppercase font-mono">
              Quick One-Tap Selection (Match {formState.match_number}):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Red Alliance */}
              <div className="p-2 rounded-lg bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 space-y-1.5">
                <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase font-mono">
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
                        className={`p-1.5 rounded text-center border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-rose-600 text-white border-rose-700 font-bold shadow-xs'
                            : 'bg-white dark:bg-[#181D1B] text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-950/40'
                        }`}
                      >
                        <div className="text-[9px] text-rose-400 dark:text-rose-400/80 font-mono">R{idx + 1}</div>
                        <div className="font-mono text-xs font-semibold">#{tNum}</div>
                        {nick && <div className="text-[9px] truncate opacity-90">{nick}</div>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Blue Alliance */}
              <div className="p-2 rounded-lg bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/40 space-y-1.5">
                <span className="text-[10px] font-bold text-sky-700 dark:text-sky-400 uppercase font-mono">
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
                        className={`p-1.5 rounded text-center border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-sky-600 text-white border-sky-700 font-bold shadow-xs'
                            : 'bg-white dark:bg-[#181D1B] text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/60 hover:bg-sky-100 dark:hover:bg-sky-950/40'
                        }`}
                      >
                        <div className="text-[9px] text-sky-400 dark:text-sky-400/80 font-mono">B{idx + 1}</div>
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
          <div className="p-2.5 rounded-lg bg-[#E7F0EA]/70 dark:bg-[#1A2E26]/60 border border-[#174A3A]/20 dark:border-[#A8C7B8]/20 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                #{selectedTeamStats.team_number} — {selectedTeamStats.team_name}
              </span>
              <span className="text-xs font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                {selectedTeamStats.tba_rank ? `Rank #${selectedTeamStats.tba_rank}` : 'Unranked'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#68736D] dark:text-[#8B9892] font-mono">
              <span>Record: <strong>{selectedTeamStats.tba_record || '0-0-0'}</strong></span>
              <span>OPR: <strong>{selectedTeamStats.tba_opr ? selectedTeamStats.tba_opr.toFixed(1) : '—'}</strong></span>
              <span>Scouted: <strong>{selectedTeamStats.matches_scouted}</strong></span>
            </div>
          </div>
        )}
      </section>

      {/* 2. ROBOT ARCHETYPE & SUBSYSTEMS */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            2. Robot Archetype
          </h3>
          <span className="text-[11px] text-[#68736D] dark:text-[#8B9892]">Shooter & intake architecture</span>
        </div>

        {/* 4 Archetype Choices */}
        <div className="grid grid-cols-2 gap-2">
          {ROBOT_ARCHETYPES.map((arch) => {
            const isSelected = formState.robot_archetype === arch.id;
            return (
              <button
                key={arch.id}
                type="button"
                id={`archetype-btn-${arch.id}`}
                onClick={() => setFormState(prev => ({ ...prev, robot_archetype: arch.id }))}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] dark:border-[#A8C7B8] text-[#174A3A] dark:text-[#A8C7B8]'
                    : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] dark:text-[#8B9892] hover:text-[#1F2522]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9]">{arch.label}</span>
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    isSelected ? 'border-[#174A3A] bg-[#174A3A] text-white' : 'border-[#A0ABA5]'
                  }`}>
                    {isSelected && <Check className="w-2.5 h-2.5" />}
                  </div>
                </div>
                <p className="text-[10px] mt-1 text-[#68736D] dark:text-[#8B9892] leading-tight">
                  {arch.detail}
                </p>
              </button>
            );
          })}
        </div>

        {/* Bump-Only Robot Checkbox */}
        <div className="pt-2 border-t border-[#E3E4DF] dark:border-[#29312E]">
          <label 
            id="bump-only-toggle"
            className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] cursor-pointer select-none hover:border-[#174A3A] transition-colors"
          >
            <input
              type="checkbox"
              id="bump-only-checkbox"
              checked={Boolean(formState.bump_only)}
              onChange={(e) => setFormState(prev => ({ ...prev, bump_only: e.target.checked }))}
              className="mt-0.5 w-4 h-4 rounded text-[#174A3A] focus:ring-[#174A3A] accent-[#174A3A] cursor-pointer"
            />
            <div>
              <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9] block">
                Bump Only Robot
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] leading-tight block">
                Robot is configured specifically for bump crossing.
              </span>
            </div>
          </label>
        </div>
      </section>

      {/* 3. DID THEY MOVE? (5 OPTIONS: NO ISSUES TO DIDN'T MOVE) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            3. Did They Move? (Autonomous)
          </h3>
          <span className="text-[11px] text-[#68736D] dark:text-[#8B9892]">5-Level Movement Scale</span>
        </div>

        <div className="space-y-1.5">
          {MOVEMENT_OPTIONS.map((opt) => {
            const isSelected = formState.movement_status === opt.id || formState.movement_level === opt.level;
            
            // Color accents by severity
            const getColors = () => {
              if (!isSelected) {
                return 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]';
              }
              if (opt.level === 1) return 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]';
              if (opt.level === 2) return 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200';
              if (opt.level === 3) return 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200';
              if (opt.level === 4) return 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-900 dark:text-orange-200';
              return 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-200';
            };

            return (
              <button
                key={opt.id}
                type="button"
                id={`movement-opt-${opt.id}`}
                onClick={() => handleMovementChange(opt.id, opt.level)}
                className={`w-full p-2.5 rounded-lg border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${getColors()}`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center font-mono text-[11px] font-bold border shrink-0">
                    {opt.level}
                  </span>
                  <div>
                    <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9] block">
                      {opt.label}
                    </span>
                    <span className="text-[10px] text-[#68736D] dark:text-[#8B9892]">
                      {opt.desc}
                    </span>
                  </div>
                </div>

                <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  isSelected ? 'border-current bg-current text-white dark:text-black' : 'border-[#A0ABA5]'
                }`}>
                  {isSelected && <Check className="w-2.5 h-2.5" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. DID THE ROBOT BREAK? */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            4. Did the Robot Break?
          </h3>
          <span className="text-[11px] text-[#68736D]">Mechanical / electrical status</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* NO - RAN SMOOTHLY */}
          <button
            type="button"
            id="did-break-no-btn"
            onClick={() => handleBreakdownChange('none')}
            className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
              currentBreakdown === 'none'
                ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
            }`}
          >
            <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
              currentBreakdown === 'none' ? 'border-[#174A3A] bg-[#174A3A] text-white' : 'border-[#A0ABA5]'
            }`}>
              {currentBreakdown === 'none' ? <Check className="w-3 h-3" /> : null}
            </div>
            <span className="text-xs font-semibold">No</span>
            <span className="text-[10px] leading-tight text-[#68736D] dark:text-[#8B9892]">
              Ran smoothly
            </span>
          </button>

          {/* PARTIALLY */}
          <button
            type="button"
            id="did-break-partial-btn"
            onClick={() => handleBreakdownChange('partial')}
            className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
              currentBreakdown === 'partial'
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
            }`}
          >
            <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
              currentBreakdown === 'partial' ? 'border-amber-600 bg-amber-600 text-white' : 'border-[#A0ABA5]'
            }`}>
              {currentBreakdown === 'partial' ? <AlertTriangle className="w-3 h-3" /> : null}
            </div>
            <span className="text-xs font-semibold">Partially</span>
            <span className="text-[10px] leading-tight text-[#68736D] dark:text-[#8B9892]">
              Subsystem broken
            </span>
          </button>

          {/* YES - DEAD */}
          <button
            type="button"
            id="did-break-yes-btn"
            onClick={() => handleBreakdownChange('dead')}
            className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
              currentBreakdown === 'dead'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
            }`}
          >
            <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
              currentBreakdown === 'dead' ? 'border-rose-600 bg-rose-600 text-white' : 'border-[#A0ABA5]'
            }`}>
              {currentBreakdown === 'dead' ? <AlertOctagon className="w-3 h-3" /> : null}
            </div>
            <span className="text-xs font-semibold">Yes</span>
            <span className="text-[10px] leading-tight text-[#68736D] dark:text-[#8B9892]">
              Dead on field
            </span>
          </button>
        </div>
      </section>

      {/* 5. DRIVER RATING (1-5 STARS) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            5. Driver Rating
          </h3>
          <span className="font-mono text-xs font-bold text-[#174A3A] dark:text-[#A8C7B8]">
            {formState.driver_skill} / 5 Stars
          </span>
        </div>

        <p className="text-[11px] text-[#68736D] dark:text-[#8B9892] min-h-[16px]">
          {driverDescriptions[formState.driver_skill]}
        </p>

        <div className="flex items-center justify-between pt-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              id={`driver-skill-star-${star}`}
              onClick={() => setFormState(prev => ({ ...prev, driver_skill: star }))}
              className="p-2 rounded-lg hover:bg-[#EBEAE5] dark:hover:bg-[#222825] transition-colors cursor-pointer"
            >
              <Star
                className={`w-7 h-7 transition-colors ${
                  star <= formState.driver_skill
                    ? 'text-amber-500 fill-amber-500'
                    : 'text-[#D6D7D1] dark:text-[#333D39]'
                }`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* 6. DEFENSE RATING (CHECKBOX: NO DEFENSE PLAYED) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            6. Defense Rating
          </h3>
          <span className="font-mono text-xs font-bold text-[#174A3A] dark:text-[#A8C7B8]">
            {formState.no_defense_played ? 'Excluded' : `${formState.defense_rating} / 5 Stars`}
          </span>
        </div>

        {/* "No defense was played" Checkbox Option */}
        <label 
          id="no-defense-played-toggle"
          className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] cursor-pointer select-none hover:border-[#174A3A] transition-colors"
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
            className="w-4 h-4 rounded text-[#174A3A] focus:ring-[#174A3A] accent-[#174A3A] cursor-pointer"
          />
          <div>
            <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9] block">
              No defense was played
            </span>
            <span className="text-[11px] text-[#68736D] dark:text-[#8B9892] block">
              Team solely played offense or cycles — does not count stars towards defense averages.
            </span>
          </div>
        </label>

        {/* 1-5 Star Defense Buttons (Disabled if No Defense Played) */}
        <div className={`space-y-2 transition-opacity ${formState.no_defense_played ? 'opacity-35 pointer-events-none' : 'opacity-100'}`}>
          <p className="text-[11px] text-[#68736D] dark:text-[#8B9892] min-h-[16px]">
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
                className="p-2 rounded-lg hover:bg-[#EBEAE5] dark:hover:bg-[#222825] transition-colors cursor-pointer"
              >
                <Star
                  className={`w-7 h-7 transition-colors ${
                    !formState.no_defense_played && star <= (formState.defense_rating || 0)
                      ? 'text-amber-500 fill-amber-500'
                      : 'text-[#D6D7D1] dark:text-[#333D39]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 7. NOTES */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            7. Notes & Observations
          </h3>
          <span className="text-[11px] text-[#68736D]">Optional insights</span>
        </div>

        <textarea
          id="scout-comments-input"
          rows={3}
          value={formState.comments}
          onChange={(e) => setFormState(prev => ({ ...prev, comments: e.target.value }))}
          placeholder="e.g. Quick swerve cycles, good intake from outpost, pinned opponent feeder..."
          className="w-full p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:border-[#174A3A] focus:outline-none placeholder:text-[#68736D] resize-none"
        />
      </section>

      {/* SUBMIT BAR */}
      <section className="sticky bottom-3 z-30 p-3.5 rounded-xl bg-white/95 dark:bg-[#181D1B]/95 border border-[#E3E4DF] dark:border-[#29312E] backdrop-blur-md shadow-lg space-y-2.5">
        <div className="flex items-center justify-between text-xs text-[#68736D] dark:text-[#8B9892]">
          <div>
            Match <strong className="font-mono text-[#1F2522] dark:text-[#E7ECE9]">{formState.match_number || '—'}</strong>
            {' • '}
            Team <strong className="font-mono text-[#1F2522] dark:text-[#E7ECE9]">{formState.team_number || '—'}</strong>
          </div>
          <div className="text-[11px]">
            {formState.team_number && teamNick ? teamNick : 'Ready to submit'}
          </div>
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
            className="py-2.5 px-3 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] text-xs font-medium hover:bg-[#F2F1EC] dark:hover:bg-[#222825] transition-colors cursor-pointer"
          >
            Reset
          </button>
          
          <button
            type="button"
            id="submit-scout-form-btn"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="flex-1 h-10 flex items-center justify-center gap-2 rounded-lg bg-[#174A3A] hover:bg-[#133E31] disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Recording Match...' : 'Submit Match to Cloud'}</span>
          </button>
        </div>
      </section>

    </div>
  );
};
