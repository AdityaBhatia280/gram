import React, { useState, useEffect, useMemo } from 'react';
import { 
  Check, 
  X,
  Minus,
  Star, 
  Send, 
  RotateCcw, 
  CheckCircle2,
  AlertTriangle,
  Activity,
  AlertOctagon
} from 'lucide-react';
import { 
  MatchScoutingState, 
  initialMatchState, 
  TBAMatch, 
  TBATeam, 
  ScoutingRecord,
  TeamAggregatedStats
} from '../types';
import { submitScoutingData } from '../lib/scoutingStore';
import { getActiveEventKey } from '../lib/tbaApi';

interface ScoutFormProps {
  matches: TBAMatch[];
  teams: TBATeam[];
  teamsData?: TeamAggregatedStats[];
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
  onRecordSaved,
  onOpenEventSelector,
  defaultScouterName,
  activeEventKey
}) => {
  const currentEventKey = activeEventKey || getActiveEventKey();
  const [formState, setFormState] = useState<MatchScoutingState>({ 
    ...initialMatchState,
    event_key: currentEventKey,
    auto_moved: true,
    movement_status: 'yes',
    is_disabled: false,
    breakdown_status: 'none',
    driver_skill: 3,
    defense_rating: 1,
    comments: ''
  });
  const [scouterName, setScouterName] = useState(defaultScouterName || 'Radicubs Scouter');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; record: ScoutingRecord } | null>(null);

  useEffect(() => {
    if (defaultScouterName) {
      setScouterName(defaultScouterName);
    }
  }, [defaultScouterName]);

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

  const handleMovementChange = (status: 'yes' | 'partial' | 'no') => {
    setFormState(prev => ({
      ...prev,
      movement_status: status,
      auto_moved: status !== 'no'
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
      alert('Please fill in both Match Number and Team Number before submitting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const submissionData: MatchScoutingState = {
        ...formState,
        scouter_name: scouterName.trim() || 'Radicubs Scouter'
      };

      const result = await submitScoutingData(
        submissionData, 
        scouterName.trim() || 'Radicubs Scouter'
      );
      onRecordSaved(result.record);

      setFeedback({
        text: `Match ${formState.match_number} for Team ${formState.team_number} recorded successfully!`,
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
      movement_status: 'yes',
      is_disabled: false,
      breakdown_status: 'none',
      driver_skill: 3,
      defense_rating: 1,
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
    1: 'No defense / Ineffective'
  };

  const currentMovement = formState.movement_status || (formState.auto_moved ? 'yes' : 'no');
  const currentBreakdown = formState.breakdown_status || (formState.is_disabled ? 'dead' : 'none');

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      
      {/* Top Banner: Event & Scouter Name */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex flex-wrap items-center justify-between gap-3">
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

        <div className="flex items-center gap-1.5">
          <label className="text-xs text-[#68736D] dark:text-[#8B9892] font-medium hidden sm:inline">Scouter:</label>
          <input
            id="scouter-name-input"
            type="text"
            value={scouterName}
            onChange={(e) => setScouterName(e.target.value)}
            placeholder="Scouter Name"
            className="px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:border-[#174A3A] focus:outline-none w-36"
          />
        </div>
      </div>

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
                Saved directly to team scouting database.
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

      {/* 1. WHAT TEAM IT IS */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3">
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
              {teams.length > 0 ? `${teams.length} teams at ${currentEventKey.toUpperCase()}` : 'Loading teams...'}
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
              className="w-full py-2 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A] cursor-pointer"
            >
              <option value="">-- Choose from {matches.length} Scheduled Matches --</option>
              {[...matches]
                .filter(m => m.comp_level === 'qm')
                .sort((a, b) => a.match_number - b.match_number)
                .map(m => {
                  const redStr = m.alliances.red.team_keys.map(k => k.replace('frc', '')).join(', ');
                  const blueStr = m.alliances.blue.team_keys.map(k => k.replace('frc', '')).join(', ');
                  return (
                    <option key={m.key} value={`Q${m.match_number}`}>
                      Qualification {m.match_number} (Red: {redStr} vs Blue: {blueStr})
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

        {/* Quick Team Picker from Competition Roster */}
        {teams.length > 0 && (
          <div className="space-y-1">
            <label className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
              Select from event roster:
            </label>
            <select
              id="event-teams-dropdown"
              value={formState.team_number}
              onChange={(e) => setFormState(prev => ({ ...prev, team_number: e.target.value }))}
              className="w-full py-2 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A] cursor-pointer"
            >
              <option value="">-- Choose team registered at {currentEventKey.toUpperCase()} ({teams.length} teams) --</option>
              {[...teams]
                .sort((a, b) => a.team_number - b.team_number)
                .map(t => (
                  <option key={t.team_number} value={String(t.team_number)}>
                    #{t.team_number} — {t.nickname || t.name} {t.city ? `(${t.city}, ${t.state_prov})` : ''}
                  </option>
                ))}
            </select>
          </div>
        )}

        {/* Selected Team Verified Badge & Live TBA Telemetry Snapshot */}
        {selectedTeamStats && (
          <div className="p-3 rounded-lg bg-[#E7F0EA]/70 dark:bg-[#1A2E26]/60 border border-[#174A3A]/20 dark:border-[#A8C7B8]/20 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-[#174A3A] text-white font-mono text-[10px] font-bold">
                  TBA TELEMETRY
                </span>
                <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                  #{selectedTeamStats.team_number} — {selectedTeamStats.team_name}
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                {selectedTeamStats.tba_rank ? `Rank #${selectedTeamStats.tba_rank}` : 'Unranked'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1 border-t border-[#174A3A]/10 dark:border-[#A8C7B8]/10 text-center">
              <div className="p-1.5 rounded bg-white/80 dark:bg-[#181D1B]/80">
                <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] block">TBA Record</span>
                <strong className="text-xs font-mono font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                  {selectedTeamStats.tba_record || '0-0-0'}
                </strong>
              </div>
              <div className="p-1.5 rounded bg-white/80 dark:bg-[#181D1B]/80">
                <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] block">OPR</span>
                <strong className="text-xs font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                  {selectedTeamStats.tba_opr ? selectedTeamStats.tba_opr.toFixed(1) : '—'}
                </strong>
              </div>
              <div className="p-1.5 rounded bg-white/80 dark:bg-[#181D1B]/80">
                <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] block">Matches Scouted</span>
                <strong className="text-xs font-mono font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                  {selectedTeamStats.matches_scouted}
                </strong>
              </div>
              <div className="p-1.5 rounded bg-white/80 dark:bg-[#181D1B]/80">
                <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] block">Driver Rating</span>
                <strong className="text-xs font-mono font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                  {selectedTeamStats.avg_driver_skill > 0 ? `${selectedTeamStats.avg_driver_skill.toFixed(1)}★` : '—'}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* Match Alliances Quick-Tap (Red vs Blue) */}
        {matchAlliances && (
          <div className="pt-2 border-t border-[#E3E4DF] dark:border-[#29312E] space-y-2">
            <span className="text-[11px] font-semibold text-[#68736D] dark:text-[#8B9892] uppercase font-mono">
              Teams on field in Match {formState.match_number}:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Red Alliance */}
              <div className="p-2 rounded-lg bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 space-y-1.5">
                <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase font-mono">
                  Red Alliance
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {matchAlliances.red.map(tNum => {
                    const isSelected = formState.team_number === tNum;
                    const nick = teamLookup.get(tNum)?.nickname || '';
                    const stats = teamStatsLookup.get(tNum);
                    return (
                      <button
                        key={tNum}
                        type="button"
                        onClick={() => setFormState(prev => ({ ...prev, team_number: tNum }))}
                        className={`p-1.5 rounded text-center border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-rose-600 text-white border-rose-700 font-bold shadow-sm'
                            : 'bg-white dark:bg-[#181D1B] text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-950/40'
                        }`}
                      >
                        <div className="font-mono text-xs font-semibold">#{tNum}</div>
                        {nick && <div className="text-[9px] truncate">{nick}</div>}
                        {stats?.tba_opr ? (
                          <div className="text-[8px] font-mono opacity-80">{stats.tba_opr.toFixed(0)} OPR</div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Blue Alliance */}
              <div className="p-2 rounded-lg bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/40 space-y-1.5">
                <span className="text-[10px] font-bold text-sky-700 dark:text-sky-400 uppercase font-mono">
                  Blue Alliance
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {matchAlliances.blue.map(tNum => {
                    const isSelected = formState.team_number === tNum;
                    const nick = teamLookup.get(tNum)?.nickname || '';
                    const stats = teamStatsLookup.get(tNum);
                    return (
                      <button
                        key={tNum}
                        type="button"
                        onClick={() => setFormState(prev => ({ ...prev, team_number: tNum }))}
                        className={`p-1.5 rounded text-center border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-sky-600 text-white border-sky-700 font-bold shadow-sm'
                            : 'bg-white dark:bg-[#181D1B] text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/60 hover:bg-sky-100 dark:hover:bg-sky-950/40'
                        }`}
                      >
                        <div className="font-mono text-xs font-semibold">#{tNum}</div>
                        {nick && <div className="text-[9px] truncate">{nick}</div>}
                        {stats?.tba_opr ? (
                          <div className="text-[8px] font-mono opacity-80">{stats.tba_opr.toFixed(0)} OPR</div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. DID THEY MOVE? (YES / PARTIAL / NO) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            2. Did They Move?
          </h3>
          <span className="text-[11px] text-[#68736D]">Autonomous movement</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* YES */}
          <button
            type="button"
            id="did-move-yes-btn"
            onClick={() => handleMovementChange('yes')}
            className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
              currentMovement === 'yes'
                ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
            }`}
          >
            <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
              currentMovement === 'yes' ? 'border-[#174A3A] bg-[#174A3A] text-white' : 'border-[#A0ABA5]'
            }`}>
              {currentMovement === 'yes' ? <Check className="w-3 h-3" /> : null}
            </div>
            <span className="text-xs font-semibold">Yes</span>
            <span className="text-[10px] leading-tight text-[#68736D] dark:text-[#8B9892]">
              Left line / Full auto
            </span>
          </button>

          {/* PARTIAL / SOMEWHERE IN THE MIDDLE */}
          <button
            type="button"
            id="did-move-partial-btn"
            onClick={() => handleMovementChange('partial')}
            className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
              currentMovement === 'partial'
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
            }`}
          >
            <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
              currentMovement === 'partial' ? 'border-amber-600 bg-amber-600 text-white' : 'border-[#A0ABA5]'
            }`}>
              {currentMovement === 'partial' ? <Activity className="w-3 h-3" /> : null}
            </div>
            <span className="text-xs font-semibold">A Little</span>
            <span className="text-[10px] leading-tight text-[#68736D] dark:text-[#8B9892]">
              Twitched / Stalled
            </span>
          </button>

          {/* NO */}
          <button
            type="button"
            id="did-move-no-btn"
            onClick={() => handleMovementChange('no')}
            className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
              currentMovement === 'no'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
            }`}
          >
            <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
              currentMovement === 'no' ? 'border-rose-600 bg-rose-600 text-white' : 'border-[#A0ABA5]'
            }`}>
              {currentMovement === 'no' ? <X className="w-3 h-3" /> : null}
            </div>
            <span className="text-xs font-semibold">No</span>
            <span className="text-[10px] leading-tight text-[#68736D] dark:text-[#8B9892]">
              Did not move
            </span>
          </button>
        </div>
      </section>

      {/* 3. DID THE ROBOT BREAK? (NO / PARTIAL / YES) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            3. Did the Robot Break?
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

          {/* PARTIAL / SOMEWHERE IN THE MIDDLE */}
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
              Impaired / Subsystem down
            </span>
          </button>

          {/* YES - BROKE DOWN / DEAD */}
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
              Dead / Stopped
            </span>
          </button>
        </div>
      </section>

      {/* 4. DRIVER RATING (1-5 STARS) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            4. Driver Rating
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

      {/* 5. DEFENSE RATING (1-5 STARS) */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            5. Defense Rating
          </h3>
          <span className="font-mono text-xs font-bold text-[#174A3A] dark:text-[#A8C7B8]">
            {formState.defense_rating} / 5 Stars
          </span>
        </div>

        <p className="text-[11px] text-[#68736D] dark:text-[#8B9892] min-h-[16px]">
          {defenseDescriptions[formState.defense_rating]}
        </p>

        <div className="flex items-center justify-between pt-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              id={`defense-rating-star-${star}`}
              onClick={() => setFormState(prev => ({ ...prev, defense_rating: star }))}
              className="p-2 rounded-lg hover:bg-[#EBEAE5] dark:hover:bg-[#222825] transition-colors cursor-pointer"
            >
              <Star
                className={`w-7 h-7 transition-colors ${
                  star <= formState.defense_rating
                    ? 'text-amber-500 fill-amber-500'
                    : 'text-[#D6D7D1] dark:text-[#333D39]'
                }`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* 6. NOTES */}
      <section className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            6. Notes & Observations
          </h3>
          <span className="text-[11px] text-[#68736D]">Optional insights</span>
        </div>

        <textarea
          id="scout-comments-input"
          rows={3}
          value={formState.comments}
          onChange={(e) => setFormState(prev => ({ ...prev, comments: e.target.value }))}
          placeholder="e.g. Smooth swerve drive, pinned opponent near feeder, intake jammed midway..."
          className="w-full p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:border-[#174A3A] focus:outline-none placeholder:text-[#68736D] resize-none"
        />
      </section>

      {/* SUBMIT BAR (NO SCORE SHOWN) */}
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
              movement_status: 'yes',
              is_disabled: false,
              breakdown_status: 'none',
              driver_skill: 3,
              defense_rating: 1,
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
            className="flex-1 h-10 flex items-center justify-center gap-2 rounded-lg bg-[#174A3A] hover:bg-[#133E31] disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Recording Match...' : 'Submit Match to Cloud'}</span>
          </button>
        </div>
      </section>

    </div>
  );
};
