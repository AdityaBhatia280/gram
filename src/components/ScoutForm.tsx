import React, { useState, useEffect, useMemo } from 'react';
import { 
  Check, 
  Minus, 
  Star, 
  Send, 
  RotateCcw, 
  CheckCircle2,
  AlertTriangle,
  Info,
  Calendar,
  X
} from 'lucide-react';
import { 
  MatchScoutingState, 
  initialMatchState, 
  calculateOverallRating, 
  TBAMatch, 
  TBATeam, 
  ScoutingRecord 
} from '../types';
import { submitScoutingData } from '../lib/scoutingStore';
import { getActiveEventKey } from '../lib/tbaApi';

interface ScoutFormProps {
  matches: TBAMatch[];
  teams: TBATeam[];
  onOpenQR?: (record: ScoutingRecord) => void;
  onRecordSaved: (record: ScoutingRecord) => void;
  onOpenEventSelector?: () => void;
  defaultScouterName?: string;
  activeEventKey?: string;
}

export const ScoutForm: React.FC<ScoutFormProps> = ({
  matches,
  teams,
  onRecordSaved,
  onOpenEventSelector,
  defaultScouterName,
  activeEventKey
}) => {
  const currentEventKey = activeEventKey || getActiveEventKey();
  const [formState, setFormState] = useState<MatchScoutingState>({ 
    ...initialMatchState,
    event_key: currentEventKey
  });
  const [scouterName, setScouterName] = useState(defaultScouterName || 'Radicubs Scouter');
  const [selectedStation, setSelectedStation] = useState<'Red 1' | 'Red 2' | 'Red 3' | 'Blue 1' | 'Blue 2' | 'Blue 3'>('Red 1');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; record: ScoutingRecord } | null>(null);
  const [showStationInfo, setShowStationInfo] = useState(false);

  useEffect(() => {
    if (defaultScouterName) {
      setScouterName(defaultScouterName);
    }
  }, [defaultScouterName]);

  useEffect(() => {
    setFormState(prev => ({ ...prev, event_key: currentEventKey }));
  }, [currentEventKey]);

  const currentOverallRating = useMemo(() => {
    return calculateOverallRating(formState);
  }, [formState]);

  const matchMap = useMemo(() => {
    const map = new Map<number, TBAMatch>();
    matches.forEach(m => map.set(m.match_number, m));
    return map;
  }, [matches]);

  const teamLookup = useMemo(() => {
    const map = new Map<string, string>();
    teams.forEach(t => map.set(String(t.team_number), t.nickname || t.name));
    return map;
  }, [teams]);

  const handleMatchChange = (matchVal: string, station = selectedStation) => {
    const cleanNum = parseInt(matchVal.replace(/\D/g, ''), 10);
    let autoFilledTeam = formState.team_number;

    if (!isNaN(cleanNum) && matchMap.has(cleanNum)) {
      const matchObj = matchMap.get(cleanNum)!;
      const isRed = station.startsWith('Red');
      const stationIndex = parseInt(station.slice(-1), 10) - 1;
      const allianceTeams = isRed ? matchObj.alliances.red.team_keys : matchObj.alliances.blue.team_keys;
      
      if (allianceTeams && allianceTeams[stationIndex]) {
        autoFilledTeam = allianceTeams[stationIndex].replace('frc', '');
      }
    }

    setFormState(prev => ({
      ...prev,
      match_number: matchVal,
      team_number: autoFilledTeam
    }));
  };

  const handleStationChange = (station: 'Red 1' | 'Red 2' | 'Red 3' | 'Blue 1' | 'Blue 2' | 'Blue 3') => {
    setSelectedStation(station);
    if (formState.match_number) {
      handleMatchChange(formState.match_number, station);
    }
  };

  const updateNumberField = (field: keyof MatchScoutingState, delta: number) => {
    setFormState(prev => {
      const current = typeof prev[field] === 'number' ? (prev[field] as number) : 0;
      const updated = Math.max(0, current + delta);
      return { ...prev, [field]: updated };
    });
  };

  const toggleBoolean = (field: keyof MatchScoutingState) => {
    setFormState(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.team_number || !formState.match_number) {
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
        text: `Match ${formState.match_number} for Team ${formState.team_number} successfully recorded!`,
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
      team_number: ''
    });

    if (nextMatch) {
      handleMatchChange(nextMatch, selectedStation);
    }
  };

  const teamNick = teamLookup.get(formState.team_number.trim());

  const reliabilityDescriptions: Record<number, string> = {
    5: 'Flawless — Perfectly tuned, full speed, continuous execution',
    4: 'Minor hiccup — Momentary pause or brief glitch, quickly recovered',
    3: 'Moderate issue — Mechanism jam, radio drop, or impaired intake',
    2: 'Severe impairment — Limited movement or unable to score',
    1: 'Disabled — Dead on field, disconnected, or zero gameplay'
  };

  const driverDescriptions: Record<number, string> = {
    5: 'World class — Best in field, precise pathing and fluid cycles',
    4: 'Strong driver — Fast, agile, experienced cycle maneuvers',
    3: 'Competent — Solid & reliable (Radicubs 7503 standard)',
    2: 'Inconsistent — Hesitant lines, occasional collisions',
    1: 'Developing — Struggling with robot orientation or throttle'
  };

  const defenseDescriptions: Record<number, string> = {
    5: 'Lockdown elite — Aggressive pinning and cycle denial',
    4: 'Strong defense — Effective blocking and disruption',
    3: 'Positional defense — Stood ground and slowed opponents',
    2: 'Light pushing — Easily bypassed by good drivers',
    1: 'No defense / Ineffective'
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      
      {/* Top Banner / Scouter Profile Card */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] flex items-center justify-center font-mono font-medium text-xs">
            7503
          </div>
          <div>
            <div className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              Match Scouting Console
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#68736D] dark:text-[#8B9892] mt-0.5">
              <span>Event:</span>
              <button
                type="button"
                onClick={onOpenEventSelector}
                className="font-mono text-xs font-medium text-[#174A3A] hover:underline dark:text-[#A8C7B8] uppercase"
              >
                {currentEventKey}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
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

      {/* Success Feedback Alert */}
      {feedback && (
        <div className="p-4 rounded-xl bg-[#E7F0EA] dark:bg-[#1A2E26] border border-[#A8C7B8]/40 space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#174A3A] dark:text-[#A8C7B8] shrink-0" />
            <div className="flex-1">
              <span className="text-sm font-semibold text-[#174A3A] dark:text-[#A8C7B8] block">
                {feedback.text}
              </span>
              <span className="text-xs text-[#1F2522] dark:text-[#E7ECE9]">
                Team {feedback.record.team_number} overall score:{' '}
                <strong className="font-mono">{feedback.record.overall_rating}/100</strong>
              </span>
            </div>
          </div>
          <button
            id="scout-next-match-btn"
            onClick={handleNextMatch}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#174A3A] text-xs font-medium text-white hover:bg-[#133E31] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Scout Next Match</span>
          </button>
        </div>
      )}

      {/* Driver Station Info Modal */}
      {showStationInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                <h3 className="font-semibold text-sm text-[#1F2522] dark:text-[#E7ECE9]">
                  Alliance Stations Reference
                </h3>
              </div>
              <button 
                onClick={() => setShowStationInfo(false)}
                className="p-1 rounded-md text-[#68736D] hover:text-[#1F2522]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-3 text-xs text-[#68736D] dark:text-[#8B9892]">
              <p>Each alliance driver station is arranged left-to-right along the scoring wall:</p>
              
              <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-1">
                <strong className="text-rose-700 dark:text-rose-400 block font-medium">Red Alliance (Red 1 – 3):</strong>
                <p>Red 1: Nearest scoring table | Red 2: Center | Red 3: Nearest human player chute</p>
              </div>

              <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-1">
                <strong className="text-blue-700 dark:text-blue-400 block font-medium">Blue Alliance (Blue 1 – 3):</strong>
                <p>Blue 1: Nearest scoring table | Blue 2: Center | Blue 3: Nearest human player chute</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowStationInfo(false)}
              className="w-full py-2 rounded-lg bg-[#174A3A] text-white text-xs font-medium hover:bg-[#133E31]"
            >
              Close Guide
            </button>
          </div>
        </div>
      )}

      {/* 1. MATCH & TEAM SETUP */}
      <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4">
        <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            1. Match & Team Setup
          </h3>
          {teamNick && (
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-[#E7F0EA] text-[#174A3A] dark:bg-[#1A2E26] dark:text-[#A8C7B8]">
              {teamNick}
            </span>
          )}
        </div>

        {/* Station Selector Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[#68736D] dark:text-[#8B9892] flex items-center gap-1">
              <span>Assigned Station</span>
              <button
                type="button"
                onClick={() => setShowStationInfo(true)}
                className="text-[#68736D] hover:text-[#174A3A]"
                title="Station guide"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </label>
            <span className="text-[11px] text-[#68736D]">Auto-fills team from TBA</span>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {(['Red 1', 'Red 2', 'Red 3', 'Blue 1', 'Blue 2', 'Blue 3'] as const).map((station) => {
              const isRed = station.startsWith('Red');
              const isSelected = selectedStation === station;
              return (
                <button
                  key={station}
                  type="button"
                  id={`station-btn-${station.replace(' ', '-').toLowerCase()}`}
                  onClick={() => handleStationChange(station)}
                  className={`py-1.5 px-1 rounded-lg text-xs font-medium transition-colors text-center border ${
                    isSelected
                      ? isRed 
                        ? 'bg-rose-700 text-white border-rose-700' 
                        : 'bg-blue-700 text-white border-blue-700'
                      : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
                  }`}
                >
                  {station}
                </button>
              );
            })}
          </div>
        </div>

        {/* Match # and Team # */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">Match Number</label>
            <input
              id="match-number-input"
              type="text"
              value={formState.match_number}
              onChange={(e) => handleMatchChange(e.target.value)}
              placeholder="e.g. Q1, 14"
              className="w-full h-10 px-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-base font-semibold text-[#1F2522] dark:text-[#E7ECE9] focus:border-[#174A3A] focus:outline-none font-mono"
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
              className="w-full h-10 px-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-base font-semibold text-[#174A3A] dark:text-[#A8C7B8] focus:border-[#174A3A] focus:outline-none font-mono"
            />
          </div>
        </div>
      </section>

      {/* 2. AUTONOMOUS PERIOD */}
      <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4">
        <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            2. Autonomous Period (0:00 – 0:15)
          </h3>
          <span className="text-[11px] text-[#68736D]">Objective actions</span>
        </div>

        {/* Autonomous Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {/* auto_moved */}
          <button
            type="button"
            id="toggle-auto-moved"
            onClick={() => toggleBoolean('auto_moved')}
            className={`p-2.5 rounded-lg border flex items-center justify-between transition-colors ${
              formState.auto_moved
                ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
            }`}
          >
            <span className="text-xs font-medium">Left Start Line</span>
            <div className={`w-5 h-5 rounded flex items-center justify-center border ${
              formState.auto_moved ? 'bg-[#174A3A] border-[#174A3A] text-white' : 'border-[#E3E4DF]'
            }`}>
              {formState.auto_moved && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>

          {/* auto_climbed_lvl1 */}
          <button
            type="button"
            id="toggle-auto-climbed"
            onClick={() => toggleBoolean('auto_climbed_lvl1')}
            className={`p-2.5 rounded-lg border flex items-center justify-between transition-colors ${
              formState.auto_climbed_lvl1
                ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
            }`}
          >
            <span className="text-xs font-medium">Auto L1 Latch</span>
            <div className={`w-5 h-5 rounded flex items-center justify-center border ${
              formState.auto_climbed_lvl1 ? 'bg-[#174A3A] border-[#174A3A] text-white' : 'border-[#E3E4DF]'
            }`}>
              {formState.auto_climbed_lvl1 && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>

          {/* auto_picked_up_fuel */}
          <button
            type="button"
            id="toggle-auto-pickup"
            onClick={() => toggleBoolean('auto_picked_up_fuel')}
            className={`p-2.5 rounded-lg border flex items-center justify-between transition-colors ${
              formState.auto_picked_up_fuel
                ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
            }`}
          >
            <span className="text-xs font-medium">Picked Up Fuel</span>
            <div className={`w-5 h-5 rounded flex items-center justify-center border ${
              formState.auto_picked_up_fuel ? 'bg-[#174A3A] border-[#174A3A] text-white' : 'border-[#E3E4DF]'
            }`}>
              {formState.auto_picked_up_fuel && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>
        </div>

        {/* Auto Fuel Count */}
        <div className="p-3.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] block">
                Auto Fuel Scored
              </span>
              <span className="text-[11px] text-[#68736D]">Estimated fuel into boiler/hub</span>
            </div>
            <span className="text-xl font-mono font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
              {formState.auto_fuel_scored} pcs
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              id="auto-fuel-minus-1"
              onClick={() => updateNumberField('auto_fuel_scored', -1)}
              className="h-10 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] flex items-center justify-center hover:bg-[#EBEAE5]"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              id="auto-fuel-plus-1"
              onClick={() => updateNumberField('auto_fuel_scored', 1)}
              className="h-10 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] font-medium text-sm flex items-center justify-center hover:bg-[#EBEAE5]"
            >
              +1
            </button>
            <button
              type="button"
              id="auto-fuel-plus-5"
              onClick={() => updateNumberField('auto_fuel_scored', 5)}
              className="h-10 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] border border-[#E3E4DF] dark:border-[#29312E] text-[#174A3A] dark:text-[#A8C7B8] font-medium text-sm flex items-center justify-center hover:bg-[#d8e6dc]"
            >
              +5
            </button>
            <button
              type="button"
              id="auto-fuel-plus-10"
              onClick={() => updateNumberField('auto_fuel_scored', 10)}
              className="h-10 rounded-lg bg-[#174A3A] text-white font-medium text-sm flex items-center justify-center hover:bg-[#133E31]"
            >
              +10
            </button>
          </div>
        </div>
      </section>

      {/* 3. TELEOPERATED PERIOD */}
      <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4">
        <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            3. Teleoperated Period (0:15 – 2:30)
          </h3>
          <span className="text-[11px] text-[#68736D]">Match cycles & endgame</span>
        </div>

        {/* Teleop Climb Level */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
            Endgame Tower Climb
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { lvl: 0, label: 'No Climb' },
              { lvl: 1, label: 'Level 1' },
              { lvl: 2, label: 'Level 2' },
              { lvl: 3, label: 'Level 3' }
            ].map((item) => {
              const isSelected = formState.teleop_climb_level === item.lvl;
              return (
                <button
                  key={item.lvl}
                  type="button"
                  id={`climb-level-${item.lvl}`}
                  onClick={() => setFormState(prev => ({
                    ...prev,
                    teleop_climb_level: item.lvl,
                    teleop_climbed: item.lvl > 0
                  }))}
                  className={`h-10 rounded-lg text-xs font-medium border transition-colors ${
                    isSelected
                      ? 'bg-[#174A3A] text-white border-[#174A3A]'
                      : 'bg-[#F7F6F2] dark:bg-[#1E2422] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#EBEAE5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Teleop Fuel Count */}
        <div className="p-3.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] block">
                Teleop Fuel Scored
              </span>
              <span className="text-[11px] text-[#68736D]">Cycle output volume</span>
            </div>
            <span className="text-xl font-mono font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
              {formState.teleop_fuel_scored} pcs
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              id="teleop-fuel-minus-1"
              onClick={() => updateNumberField('teleop_fuel_scored', -1)}
              className="h-10 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] flex items-center justify-center hover:bg-[#EBEAE5]"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              id="teleop-fuel-plus-1"
              onClick={() => updateNumberField('teleop_fuel_scored', 1)}
              className="h-10 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] font-medium text-sm flex items-center justify-center hover:bg-[#EBEAE5]"
            >
              +1
            </button>
            <button
              type="button"
              id="teleop-fuel-plus-5"
              onClick={() => updateNumberField('teleop_fuel_scored', 5)}
              className="h-10 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] border border-[#E3E4DF] dark:border-[#29312E] text-[#174A3A] dark:text-[#A8C7B8] font-medium text-sm flex items-center justify-center hover:bg-[#d8e6dc]"
            >
              +5
            </button>
            <button
              type="button"
              id="teleop-fuel-plus-10"
              onClick={() => updateNumberField('teleop_fuel_scored', 10)}
              className="h-10 rounded-lg bg-[#174A3A] text-white font-medium text-sm flex items-center justify-center hover:bg-[#133E31]"
            >
              +10
            </button>
          </div>
        </div>

        {/* Playstyle Segmented Control */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">
            Primary Playstyle
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['Cycles', 'Feeds', 'Defense'] as const).map((style) => (
              <button
                key={style}
                type="button"
                id={`playstyle-btn-${style.toLowerCase()}`}
                onClick={() => setFormState(prev => ({ ...prev, playstyle: style }))}
                className={`h-10 rounded-lg text-xs font-medium border transition-colors ${
                  formState.playstyle === style
                    ? 'bg-[#174A3A] text-white border-[#174A3A]'
                    : 'bg-[#F7F6F2] dark:bg-[#1E2422] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#EBEAE5]'
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        {/* Pickup Capabilities */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            id="toggle-ground-pickup"
            onClick={() => toggleBoolean('ground_pickup')}
            className={`p-2.5 rounded-lg border flex items-center justify-between transition-colors ${
              formState.ground_pickup
                ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
            }`}
          >
            <span className="text-xs font-medium">Ground Intake</span>
            <div className={`w-5 h-5 rounded flex items-center justify-center border ${
              formState.ground_pickup ? 'bg-[#174A3A] border-[#174A3A] text-white' : 'border-[#E3E4DF]'
            }`}>
              {formState.ground_pickup && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>

          <button
            type="button"
            id="toggle-outpost-pickup"
            onClick={() => toggleBoolean('outpost_pickup')}
            className={`p-2.5 rounded-lg border flex items-center justify-between transition-colors ${
              formState.outpost_pickup
                ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
            }`}
          >
            <span className="text-xs font-medium">Outpost / Chute</span>
            <div className={`w-5 h-5 rounded flex items-center justify-center border ${
              formState.outpost_pickup ? 'bg-[#174A3A] border-[#174A3A] text-white' : 'border-[#E3E4DF]'
            }`}>
              {formState.outpost_pickup && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>
        </div>
      </section>

      {/* 4. PERFORMANCE & RATINGS */}
      <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4">
        <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            4. Robot & Driver Evaluation (1 – 5 Stars)
          </h3>
        </div>

        {/* 1. Reliability */}
        <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              Robot Reliability
            </span>
            <span className="font-mono text-xs font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
              {formState.reliability} / 5
            </span>
          </div>
          <p className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
            {reliabilityDescriptions[formState.reliability]}
          </p>

          <div className="flex items-center justify-between pt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                id={`reliability-star-${star}`}
                onClick={() => setFormState(prev => ({ ...prev, reliability: star }))}
                className="p-1.5 rounded-md hover:bg-[#EBEAE5] transition-colors"
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    star <= formState.reliability
                      ? 'text-amber-500 fill-amber-500'
                      : 'text-[#D6D7D1] dark:text-[#333D39]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* 2. Driver Skill */}
        <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              Driver Skill
            </span>
            <span className="font-mono text-xs font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
              {formState.driver_skill} / 5
            </span>
          </div>
          <p className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
            {driverDescriptions[formState.driver_skill]}
          </p>

          <div className="flex items-center justify-between pt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                id={`driver-skill-star-${star}`}
                onClick={() => setFormState(prev => ({ ...prev, driver_skill: star }))}
                className="p-1.5 rounded-md hover:bg-[#EBEAE5] transition-colors"
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    star <= formState.driver_skill
                      ? 'text-amber-500 fill-amber-500'
                      : 'text-[#D6D7D1] dark:text-[#333D39]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* 3. Defense Rating */}
        <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              Defense Rating
            </span>
            <span className="font-mono text-xs font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
              {formState.defense_rating} / 5
            </span>
          </div>
          <p className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
            {defenseDescriptions[formState.defense_rating]}
          </p>

          <div className="flex items-center justify-between pt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                id={`defense-rating-star-${star}`}
                onClick={() => setFormState(prev => ({ ...prev, defense_rating: star }))}
                className="p-1.5 rounded-md hover:bg-[#EBEAE5] transition-colors"
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    star <= formState.defense_rating
                      ? 'text-amber-500 fill-amber-500'
                      : 'text-[#D6D7D1] dark:text-[#333D39]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FIELD STATUS & NOTES */}
      <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4">
        <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
          <h3 className="text-xs font-semibold tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
            5. Field Status & Scouter Notes
          </h3>
        </div>

        {/* Disabled Flag */}
        <button
          type="button"
          id="toggle-is-disabled"
          onClick={() => toggleBoolean('is_disabled')}
          className={`w-full p-3 rounded-lg border flex items-center justify-between transition-colors ${
            formState.is_disabled
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 text-rose-800 dark:text-rose-300'
              : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
          }`}
        >
          <div className="text-left flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 ${formState.is_disabled ? 'text-rose-600' : 'text-[#68736D]'}`} />
            <div>
              <span className="text-xs font-medium block text-[#1F2522] dark:text-[#E7ECE9]">
                Robot Disabled or Mechanically Damaged
              </span>
              <span className="text-[11px] text-[#68736D]">
                Robot suffered failure or stopped moving during the match
              </span>
            </div>
          </div>
          <div className={`w-5 h-5 rounded flex items-center justify-center border ${
            formState.is_disabled ? 'bg-rose-600 border-rose-600 text-white' : 'border-[#E3E4DF]'
          }`}>
            {formState.is_disabled && <Check className="w-3.5 h-3.5" />}
          </div>
        </button>

        {/* Comments Input */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-[#68736D] dark:text-[#8B9892]">Observations / Notes:</label>
          <textarea
            id="scout-comments-input"
            rows={2}
            value={formState.comments}
            onChange={(e) => setFormState(prev => ({ ...prev, comments: e.target.value }))}
            placeholder="e.g. Clean swerve cycles, good feeder partner, intake jammed at 1:15..."
            className="w-full p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:border-[#174A3A] focus:outline-none placeholder:text-[#68736D] resize-none"
          />
        </div>
      </section>

      {/* 6. SUBMIT STICKY BAR */}
      <section className="sticky bottom-3 z-30 p-3.5 rounded-xl bg-white/95 dark:bg-[#181D1B]/95 border border-[#E3E4DF] dark:border-[#29312E] backdrop-blur-md shadow-lg space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] text-[#68736D]">
              Calculated Match Score
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-mono font-semibold text-[#174A3A] dark:text-[#A8C7B8]">
                {currentOverallRating}
              </span>
              <span className="text-xs text-[#68736D]">/ 100</span>
              {formState.is_disabled && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 font-mono">
                  DISABLED
                </span>
              )}
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-[#68736D] block">
              Match {formState.match_number || '—'}
            </span>
            <span className="text-xs font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
              Team {formState.team_number || '—'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            id="reset-form-btn"
            onClick={() => setFormState({ ...initialMatchState, event_key: currentEventKey })}
            className="py-2.5 px-3 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] text-xs font-medium hover:bg-[#F2F1EC] dark:hover:bg-[#222825] transition-colors"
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
