import React, { useState, useEffect, useMemo } from 'react';
import { 
  Check, 
  Plus, 
  Minus, 
  Star, 
  QrCode, 
  Send, 
  RotateCcw, 
  ShieldAlert, 
  Layers, 
  Zap, 
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Info,
  Flame,
  Activity,
  Award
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

interface ScoutFormProps {
  matches: TBAMatch[];
  teams: TBATeam[];
  onOpenQR: (record: ScoutingRecord) => void;
  onRecordSaved: (record: ScoutingRecord) => void;
  defaultScouterName?: string;
}

export const ScoutForm: React.FC<ScoutFormProps> = ({
  matches,
  teams,
  onOpenQR,
  onRecordSaved,
  defaultScouterName
}) => {
  const [formState, setFormState] = useState<MatchScoutingState>({ ...initialMatchState });
  const [scouterName, setScouterName] = useState(defaultScouterName || 'Radicubs Scouter');

  useEffect(() => {
    if (defaultScouterName) {
      setScouterName(defaultScouterName);
    }
  }, [defaultScouterName]);
  const [selectedStation, setSelectedStation] = useState<'Red 1' | 'Red 2' | 'Red 3' | 'Blue 1' | 'Blue 2' | 'Blue 3'>('Red 1');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'offline'; text: string; record: ScoutingRecord } | null>(null);

  // Compute live rating reactively
  const currentOverallRating = useMemo(() => {
    return calculateOverallRating(formState);
  }, [formState]);

  // Match lookup map for rapid autofill
  const matchMap = useMemo(() => {
    const map = new Map<number, TBAMatch>();
    matches.forEach(m => map.set(m.match_number, m));
    return map;
  }, [matches]);

  // Team lookup map for friendly name preview
  const teamLookup = useMemo(() => {
    const map = new Map<string, string>();
    teams.forEach(t => map.set(String(t.team_number), t.nickname || t.name));
    return map;
  }, [teams]);

  // Handle Match selection and auto-fill team from TBA
  const handleMatchChange = (matchVal: string, station = selectedStation) => {
    const cleanNum = parseInt(matchVal.replace(/\D/g, ''), 10);
    let autoFilledTeam = formState.team_number;

    if (!isNaN(cleanNum) && matchMap.has(cleanNum)) {
      const matchObj = matchMap.get(cleanNum)!;
      const isRed = station.startsWith('Red');
      const stationIndex = parseInt(station.slice(-1), 10) - 1; // 0, 1, or 2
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

  const handleStationChange = (st: 'Red 1' | 'Red 2' | 'Red 3' | 'Blue 1' | 'Blue 2' | 'Blue 3') => {
    setSelectedStation(st);
    handleMatchChange(formState.match_number, st);
  };

  // Generic field updates
  const updateNumberField = (field: 'auto_fuel_scored' | 'teleop_fuel_scored', delta: number) => {
    setFormState(prev => {
      const current = Number(prev[field]) || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [field]: next };
    });
  };

  const toggleBoolean = (field: keyof MatchScoutingState) => {
    setFormState(prev => ({ ...prev, [field]: !prev[field] }));
  };

  const handleSubmit = async (forceOfflineQR = false) => {
    if (!formState.match_number.trim()) {
      alert('Please provide a Match Number (e.g., Q1 or 1).');
      return;
    }
    if (!formState.team_number.trim()) {
      alert('Please enter or select a Team Number (e.g., 7503).');
      return;
    }

    setIsSubmitting(true);
    const stationColor = selectedStation.startsWith('Red') ? 'red' : 'blue';

    try {
      const result = await submitScoutingData(formState, scouterName, {
        color: stationColor,
        station: selectedStation
      });

      onRecordSaved(result.record);

      if (forceOfflineQR || result.mode === 'offline') {
        onOpenQR(result.record);
      }

      setFeedback({
        type: result.mode === 'cloud' ? 'success' : 'offline',
        text: result.mode === 'cloud' 
          ? `Match ${formState.match_number} (Team ${formState.team_number}) submitted directly to Firestore!`
          : `Saved locally! QR Code ready for offline transfer.`,
        record: result.record
      });
    } catch (err: any) {
      console.error('Submit error:', err);
      // Fallback: trigger QR code directly
      const rating = calculateOverallRating(formState);
      const fallbackRecord: ScoutingRecord = {
        ...formState,
        overall_rating: rating,
        scouted_by: scouterName,
        timestamp: Date.now()
      };
      onOpenQR(fallbackRecord);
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
      match_number: nextMatch,
      team_number: ''
    });

    if (nextMatch) {
      handleMatchChange(nextMatch, selectedStation);
    }
  };

  const teamNick = teamLookup.get(formState.team_number.trim());

  return (
    <div className="max-w-2xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4">
      
      {/* Top Banner / Scouter Profile Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                MATCH SCOUTING CONSOLE
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
              FIT Farmersville 2026
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">Scouter:</label>
          <input
            id="scouter-name-input"
            type="text"
            value={scouterName}
            onChange={(e) => setScouterName(e.target.value)}
            placeholder="Scouter Name"
            className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-200 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 w-36 font-medium"
          />
        </div>
      </div>

      {/* Success Feedback Alert */}
      {feedback && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-emerald-500/40 space-y-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100 block">
                {feedback.text}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Team {feedback.record.team_number} recorded an algorithm score of{' '}
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">{feedback.record.overall_rating}/100</strong>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              id="view-qr-feedback-btn"
              onClick={() => onOpenQR(feedback.record)}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors shadow-xs"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Show QR Code</span>
            </button>
            <button
              id="scout-next-match-btn"
              onClick={handleNextMatch}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-sm shadow-emerald-500/25 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Scout Next Match</span>
            </button>
          </div>
        </div>
      )}

      {/* 1. MATCH & TEAM SELECTION */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <h3 className="text-xs font-bold tracking-wider text-slate-900 dark:text-slate-200 uppercase">
              Match Setup
            </h3>
          </div>
          {teamNick && (
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400">
              {teamNick}
            </span>
          )}
        </div>

        {/* Station Selector Bar */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Assigned Station
          </label>
          <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
            {(['Red 1', 'Red 2', 'Red 3', 'Blue 1', 'Blue 2', 'Blue 3'] as const).map((station) => {
              const isRed = station.startsWith('Red');
              const isSelected = selectedStation === station;
              return (
                <button
                  key={station}
                  type="button"
                  id={`station-btn-${station.replace(' ', '-').toLowerCase()}`}
                  onClick={() => handleStationChange(station)}
                  className={`py-2 px-1 rounded-xl text-xs font-bold transition-all text-center ${
                    isSelected
                      ? isRed 
                        ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30 ring-2 ring-rose-400' 
                        : 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-2 ring-blue-400'
                      : isRed
                        ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20 dark:hover:bg-rose-500/20'
                        : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20 dark:hover:bg-blue-500/20'
                  }`}
                >
                  {station}
                </button>
              );
            })}
          </div>
        </div>

        {/* Match # and Team # Inputs */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Match Number</label>
            <input
              id="match-number-input"
              type="text"
              value={formState.match_number}
              onChange={(e) => handleMatchChange(e.target.value)}
              placeholder="e.g. Q3"
              className="w-full h-12 px-3 sm:px-4 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-lg font-bold text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 font-mono transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Team Number</label>
              {matches.length > 0 && (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">TBA Auto-fill</span>
              )}
            </div>
            <input
              id="team-number-input"
              type="number"
              value={formState.team_number}
              onChange={(e) => setFormState(prev => ({ ...prev, team_number: e.target.value }))}
              placeholder="e.g. 7503"
              className="w-full h-12 px-3 sm:px-4 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-lg font-bold text-emerald-600 dark:text-emerald-400 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 font-mono transition-colors"
            />
          </div>
        </div>

        {/* Quick Match Selection Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs scrollbar-none">
          <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase shrink-0 font-medium">Quick:</span>
          {Array.from({ length: 12 }, (_, i) => `Q${i + 1}`).map((m) => (
            <button
              key={m}
              type="button"
              id={`quick-match-${m.toLowerCase()}`}
              onClick={() => handleMatchChange(m)}
              className={`px-2.5 py-1 rounded-lg border text-xs shrink-0 transition-colors font-mono font-medium ${
                formState.match_number === m
                  ? 'bg-emerald-600 border-emerald-500 text-white font-bold shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </section>

      {/* 2. AUTONOMOUS PERIOD */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <h3 className="text-xs font-bold tracking-wider text-slate-900 dark:text-slate-200 uppercase">
              Autonomous Period
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">0:00 – 0:15</span>
        </div>

        {/* Auton Checkboxes / Toggles with Modern Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
          {/* auto_moved */}
          <button
            type="button"
            id="toggle-auto-moved"
            onClick={() => toggleBoolean('auto_moved')}
            className={`min-h-[56px] p-3 rounded-xl border flex items-center justify-between transition-all ${
              formState.auto_moved
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-slate-100 ring-1 ring-emerald-500/30'
                : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-left">
              <span className="text-xs font-bold block">Left Start Line</span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">+5 pts</span>
            </div>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors ${
              formState.auto_moved
                ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
            }`}>
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
          </button>

          {/* auto_climbed_lvl1 */}
          <button
            type="button"
            id="toggle-auto-climbed"
            onClick={() => toggleBoolean('auto_climbed_lvl1')}
            className={`min-h-[56px] p-3 rounded-xl border flex items-center justify-between transition-all ${
              formState.auto_climbed_lvl1
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-slate-100 ring-1 ring-emerald-500/30'
                : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-left">
              <span className="text-xs font-bold block">Auto Level 1 Climb</span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">+5 pts</span>
            </div>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors ${
              formState.auto_climbed_lvl1
                ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
            }`}>
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
          </button>

          {/* auto_picked_up_fuel */}
          <button
            type="button"
            id="toggle-auto-pickup"
            onClick={() => toggleBoolean('auto_picked_up_fuel')}
            className={`min-h-[56px] p-3 rounded-xl border flex items-center justify-between transition-all ${
              formState.auto_picked_up_fuel
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-slate-100 ring-1 ring-emerald-500/30'
                : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-left">
              <span className="text-xs font-bold block">Picked Up Fuel</span>
              <span className="text-[10px] text-slate-500 font-medium">Auton ground intake</span>
            </div>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors ${
              formState.auto_picked_up_fuel
                ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
            }`}>
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
          </button>
        </div>

        {/* Numerical Auton Fuel with +1, +5, +10 modifier buttons */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Auto Fuel Scored
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">+2 pts per fuel piece</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {formState.auto_fuel_scored}
              </span>
              <span className="text-xs font-mono text-slate-500">
                ({formState.auto_fuel_scored * 2} pts)
              </span>
            </div>
          </div>

          {/* Modifier Touch Targets */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              id="auto-fuel-minus-1"
              onClick={() => updateNumberField('auto_fuel_scored', -1)}
              className="h-12 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-sm shadow-xs active:scale-95 transition-all"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              id="auto-fuel-plus-1"
              onClick={() => updateNumberField('auto_fuel_scored', 1)}
              className="h-12 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-center font-mono font-bold text-base shadow-xs active:scale-95 transition-all"
            >
              +1
            </button>
            <button
              type="button"
              id="auto-fuel-plus-5"
              onClick={() => updateNumberField('auto_fuel_scored', 5)}
              className="h-12 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-mono font-bold text-base shadow-xs active:scale-95 transition-all"
            >
              +5
            </button>
            <button
              type="button"
              id="auto-fuel-plus-10"
              onClick={() => updateNumberField('auto_fuel_scored', 10)}
              className="h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center font-mono font-bold text-base shadow-sm shadow-emerald-600/30 active:scale-95 transition-all"
            >
              +10
            </button>
          </div>
        </div>
      </section>

      {/* 3. TELEOPERATED PERIOD */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-500 dark:text-blue-400" />
            <h3 className="text-xs font-bold tracking-wider text-slate-900 dark:text-slate-200 uppercase">
              Teleoperated Period
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">0:15 – 2:30</span>
        </div>

        {/* Teleop Climbed Toggle */}
        <button
          type="button"
          id="toggle-teleop-climbed"
          onClick={() => toggleBoolean('teleop_climbed')}
          className={`w-full min-h-[58px] p-3.5 rounded-xl border flex items-center justify-between transition-all ${
            formState.teleop_climbed
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-slate-100 ring-1 ring-emerald-500/30'
              : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="text-left">
            <span className="text-xs sm:text-sm font-bold block text-slate-900 dark:text-slate-100">
              Teleop Endgame Climb
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">Successfully latched onto rung (+15 pts)</span>
          </div>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors ${
            formState.teleop_climbed
              ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
          }`}>
            <Check className="w-5 h-5 stroke-[3]" />
          </div>
        </button>

        {/* Numerical Teleop Fuel with +1, +5, +10 modifier buttons */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Teleop Fuel Scored
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">+1 pt per fuel piece</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {formState.teleop_fuel_scored}
              </span>
              <span className="text-xs font-mono text-slate-500">
                ({formState.teleop_fuel_scored * 1} pts)
              </span>
            </div>
          </div>

          {/* Modifier Touch Targets */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              id="teleop-fuel-minus-1"
              onClick={() => updateNumberField('teleop_fuel_scored', -1)}
              className="h-12 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-sm shadow-xs active:scale-95 transition-all"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              id="teleop-fuel-plus-1"
              onClick={() => updateNumberField('teleop_fuel_scored', 1)}
              className="h-12 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-center font-mono font-bold text-base shadow-xs active:scale-95 transition-all"
            >
              +1
            </button>
            <button
              type="button"
              id="teleop-fuel-plus-5"
              onClick={() => updateNumberField('teleop_fuel_scored', 5)}
              className="h-12 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-mono font-bold text-base shadow-xs active:scale-95 transition-all"
            >
              +5
            </button>
            <button
              type="button"
              id="teleop-fuel-plus-10"
              onClick={() => updateNumberField('teleop_fuel_scored', 10)}
              className="h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center font-mono font-bold text-base shadow-sm shadow-emerald-600/30 active:scale-95 transition-all"
            >
              +10
            </button>
          </div>
        </div>
      </section>

      {/* 4. SUBJECTIVE RATINGS & PLAYSTYLE */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <h3 className="text-xs font-bold tracking-wider text-slate-900 dark:text-slate-200 uppercase">
              Subjective Evaluation
            </h3>
          </div>
        </div>

        {/* Driver Skill: 5-Star Rating (stars * 6 pts, max 30) */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Driver Skill
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Maneuvers & cycle speed ({formState.driver_skill * 6} / 30 pts)
              </span>
            </div>
            <span className="font-mono font-black text-amber-600 dark:text-amber-400 text-sm">{formState.driver_skill} / 5</span>
          </div>

          <div className="flex items-center justify-between pt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                id={`driver-skill-star-${star}`}
                onClick={() => setFormState(prev => ({ ...prev, driver_skill: star }))}
                className="p-2 sm:p-3 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-transform active:scale-95"
              >
                <Star
                  className={`w-7 h-7 sm:w-8 sm:h-8 transition-colors ${
                    star <= formState.driver_skill
                      ? 'text-amber-400 fill-amber-400 filter drop-shadow-[0_0_8px_rgba(251,191,36,0.3)]'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Defense Rating: 5-Star Rating (stars * 4 pts, max 20) */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Defense Rating
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Disruption & positioning ({formState.defense_rating * 4} / 20 pts)
              </span>
            </div>
            <span className="font-mono font-black text-blue-600 dark:text-blue-400 text-sm">{formState.defense_rating} / 5</span>
          </div>

          <div className="flex items-center justify-between pt-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                id={`defense-rating-star-${star}`}
                onClick={() => setFormState(prev => ({ ...prev, defense_rating: star }))}
                className="p-2 sm:p-3 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-transform active:scale-95"
              >
                <Star
                  className={`w-7 h-7 sm:w-8 sm:h-8 transition-colors ${
                    star <= formState.defense_rating
                      ? 'text-blue-500 fill-blue-500 filter drop-shadow-[0_0_8px_rgba(96,165,250,0.3)]'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Playstyle Segmented Control: 'Cycles', 'Feeds', 'Defense' */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Primary Playstyle
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['Cycles', 'Feeds', 'Defense'] as const).map((style) => (
              <button
                key={style}
                type="button"
                id={`playstyle-btn-${style.toLowerCase()}`}
                onClick={() => setFormState(prev => ({ ...prev, playstyle: style }))}
                className={`h-12 rounded-xl text-xs sm:text-sm font-bold transition-all border ${
                  formState.playstyle === style
                    ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/30 font-black'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        {/* Pickup Capabilities */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            id="toggle-ground-pickup"
            onClick={() => toggleBoolean('ground_pickup')}
            className={`min-h-[52px] p-3 rounded-xl border flex items-center justify-between transition-all ${
              formState.ground_pickup
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-white ring-1 ring-emerald-500/30'
                : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <span className="text-xs font-semibold">Ground Intake</span>
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center border ${
              formState.ground_pickup ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
            }`}>
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </button>

          <button
            type="button"
            id="toggle-outpost-pickup"
            onClick={() => toggleBoolean('outpost_pickup')}
            className={`min-h-[52px] p-3 rounded-xl border flex items-center justify-between transition-all ${
              formState.outpost_pickup
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-white ring-1 ring-emerald-500/30'
                : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <span className="text-xs font-semibold">Outpost / Chute</span>
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center border ${
              formState.outpost_pickup ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
            }`}>
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </button>
        </div>
      </section>

      {/* 5. BREAKDOWN & SCOUTER COMMENTS */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <h3 className="text-xs font-bold tracking-wider text-slate-900 dark:text-slate-200 uppercase">
              Match Reliability & Notes
            </h3>
          </div>
        </div>

        {/* Disabled / Broken Flag (-25 pts) */}
        <button
          type="button"
          id="toggle-is-disabled"
          onClick={() => toggleBoolean('is_disabled')}
          className={`w-full min-h-[56px] p-3.5 rounded-xl border flex items-center justify-between transition-all ${
            formState.is_disabled
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-900 dark:text-white ring-1 ring-rose-500/50'
              : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="text-left flex items-center gap-2.5">
            <AlertTriangle className={`w-5 h-5 ${formState.is_disabled ? 'text-rose-500' : 'text-slate-400 dark:text-slate-600'}`} />
            <div>
              <span className="text-xs sm:text-sm font-bold block text-slate-900 dark:text-slate-100">
                Robot Disabled / Mechanically Damaged
              </span>
              <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                Applies -25 pt deduction to overall score
              </span>
            </div>
          </div>
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
            formState.is_disabled ? 'bg-rose-600 border-rose-600 text-white shadow-sm' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-transparent'
          }`}>
            <Check className="w-4 h-4 stroke-[3]" />
          </div>
        </button>

        {/* Comments Input */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Scouter Observations / Drive Team Notes:</label>
          <textarea
            id="scout-comments-input"
            rows={3}
            value={formState.comments}
            onChange={(e) => setFormState(prev => ({ ...prev, comments: e.target.value }))}
            placeholder="e.g. Swerve drive very nimble, took heavy hits on red alliance wall, intake flap stuck at 1:10..."
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-200 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 placeholder:text-slate-400 dark:placeholder:text-slate-600 resize-none transition-colors"
          />
        </div>
      </section>

      {/* 6. OVERALL SCORE CARD & SUBMIT ACTION */}
      <section className="sticky bottom-3 z-30 p-4 rounded-2xl bg-white/95 dark:bg-[#0B0E14]/95 border border-slate-200/90 dark:border-slate-800 backdrop-blur-xl shadow-xl space-y-3">
        {/* Rating Breakdown Bar */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
              Algorithm Score Preview
            </span>
            <div className="flex items-center gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {currentOverallRating}
              </span>
              <span className="text-xs font-mono text-slate-500">/ 100</span>
              {formState.is_disabled && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/20 dark:border-rose-500/40 dark:text-rose-300">
                  -25 DISABLED
                </span>
              )}
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block">
              Match {formState.match_number || '—'}
            </span>
            <span className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
              Team {formState.team_number || '—'}
            </span>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            id="generate-qr-btn"
            onClick={() => handleSubmit(true)}
            className="h-12 flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-bold transition-all shadow-xs"
          >
            <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Generate Offline QR</span>
          </button>

          <button
            type="button"
            id="submit-scout-form-btn"
            disabled={isSubmitting}
            onClick={() => handleSubmit(false)}
            className="h-12 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-all shadow-lg shadow-emerald-600/30 active:scale-[0.98]"
          >
            <Send className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving...' : 'Submit Scout Data'}</span>
          </button>
        </div>
      </section>

    </div>
  );
};

