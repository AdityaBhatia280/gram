import React, { useState } from 'react';
import { DriverStationInfo, RobotStationKey, TBAMatch } from '../../types';
import { 
  Users, 
  ArrowLeftRight, 
  ShieldAlert, 
  Zap, 
  Star, 
  ChevronDown, 
  ChevronUp, 
  Trophy,
  Swords,
  Crosshair
} from 'lucide-react';

interface DriverStationHeaderProps {
  eventKey: string;
  selectedMatch: string;
  matches: TBAMatch[];
  allianceColor: 'red' | 'blue';
  ourStations: DriverStationInfo[];
  opposingStations: DriverStationInfo[];
  activeStation: RobotStationKey;
  onMatchChange: (matchNumber: string) => void;
  onAllianceToggle: () => void;
  onSelectStation: (station: RobotStationKey) => void;
  onSwapStations: (stationA: 'DS1' | 'DS2' | 'DS3', stationB: 'DS1' | 'DS2' | 'DS3') => void;
}

export const DriverStationHeader: React.FC<DriverStationHeaderProps> = ({
  eventKey,
  selectedMatch,
  matches,
  allianceColor,
  ourStations,
  opposingStations,
  activeStation,
  onMatchChange,
  onAllianceToggle,
  onSelectStation,
  onSwapStations
}) => {
  const [showOpponents, setShowOpponents] = useState(true);
  const [showSwapMenu, setShowSwapMenu] = useState(false);

  // Calculate alliance summary metrics
  const totalAllianceEPA = ourStations.reduce((acc, s) => acc + (s.epa_total || 0), 0);
  const totalAutoEPA = ourStations.reduce((acc, s) => acc + (s.epa_auto || 0), 0);
  const totalOpponentEPA = opposingStations.reduce((acc, s) => acc + (s.epa_total || 0), 0);

  // Find opponent top scorer / highest EPA threat
  const highestOpponent = [...opposingStations].sort((a, b) => (b.epa_total || 0) - (a.epa_total || 0))[0];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col gap-4">
      
      {/* 1. Match & Alliance Selector Top Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        
        {/* Match Picker */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-bold text-amber-400">
            <Trophy className="w-3.5 h-3.5" />
            <span>{eventKey.toUpperCase()}</span>
          </div>

          <div className="relative">
            <select
              value={selectedMatch}
              onChange={(e) => onMatchChange(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-sm outline-none focus:border-amber-500 cursor-pointer appearance-none pr-8"
            >
              <option value="Practice / Custom">Practice / Custom Strategy</option>
              {matches && matches.length > 0 ? (
                matches.map((m) => {
                  const label = m.comp_level === 'qm' 
                    ? `Qual ${m.match_number}` 
                    : m.comp_level === 'sf' 
                    ? `Semi-Final ${m.set_number}-${m.match_number}` 
                    : `Playoff ${m.match_number}`;
                  return (
                    <option key={m.key} value={label}>
                      {label}
                    </option>
                  );
                })
              ) : (
                <>
                  <option value="Qual 1">Qual 1</option>
                  <option value="Qual 2">Qual 2</option>
                  <option value="Qual 3">Qual 3</option>
                  <option value="Qual 4">Qual 4</option>
                  <option value="Qual 5">Qual 5</option>
                  <option value="Qual 6">Qual 6</option>
                </>
              )}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Alliance Toggle & Reorder Tools */}
        <div className="flex items-center gap-2">
          {/* Alliance Perspective Toggle */}
          <button
            onClick={onAllianceToggle}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-bold text-xs border transition-all ${
              allianceColor === 'red'
                ? 'bg-red-950/70 border-red-500/80 text-red-300 shadow-[0_0_15px_rgba(239,68,68,0.25)]'
                : 'bg-blue-950/70 border-blue-500/80 text-blue-300 shadow-[0_0_15px_rgba(59,130,246,0.25)]'
            }`}
            title="Click to flip Alliance perspective (Red vs Blue)"
          >
            <span className={`w-2.5 h-2.5 rounded-full ${allianceColor === 'red' ? 'bg-red-500' : 'bg-blue-500'}`} />
            <span>{allianceColor === 'red' ? 'RED ALLIANCE' : 'BLUE ALLIANCE'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-slate-300">OUR SIDE</span>
            <ArrowLeftRight className="w-3.5 h-3.5 ml-1 text-slate-400" />
          </button>

          {/* Quick Swap Station Button */}
          <div className="relative">
            <button
              onClick={() => setShowSwapMenu(!showSwapMenu)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
              title="Swap driver station assignments (DS1, DS2, DS3)"
            >
              <span>Swap Stations</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {showSwapMenu && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-48 bg-slate-900 border border-slate-700 rounded-xl p-2 shadow-2xl flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">Swap Drivers:</span>
                <button
                  onClick={() => { onSwapStations('DS1', 'DS2'); setShowSwapMenu(false); }}
                  className="px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>DS1 ↔ DS2</span>
                  <span className="text-[10px] text-slate-400">({ourStations[0]?.team_number} & {ourStations[1]?.team_number})</span>
                </button>
                <button
                  onClick={() => { onSwapStations('DS2', 'DS3'); setShowSwapMenu(false); }}
                  className="px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>DS2 ↔ DS3</span>
                  <span className="text-[10px] text-slate-400">({ourStations[1]?.team_number} & {ourStations[2]?.team_number})</span>
                </button>
                <button
                  onClick={() => { onSwapStations('DS1', 'DS3'); setShowSwapMenu(false); }}
                  className="px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center justify-between"
                >
                  <span>DS1 ↔ DS3</span>
                  <span className="text-[10px] text-slate-400">({ourStations[0]?.team_number} & {ourStations[2]?.team_number})</span>
                </button>
              </div>
            )}
          </div>

          {/* Opponents Collapse Toggle */}
          <button
            onClick={() => setShowOpponents(!showOpponents)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700 transition"
            title={showOpponents ? "Collapse opposing alliance strip" : "Expand opposing alliance strip"}
          >
            {showOpponents ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

      </div>

      {/* 2. Our Alliance Driver Stations Strip (DS1, DS2, DS3) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Users className="w-3.5 h-3.5 text-amber-400" />
            <span>OUR ALLIANCE DRIVER STATIONS</span>
            <span className="text-slate-500 font-normal">| Click station card to select active drawing pen</span>
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="text-slate-400">Projected Auto: <strong className="text-emerald-400">{totalAutoEPA.toFixed(1)} pts</strong></span>
            <span className="text-slate-400">Total EPA: <strong className="text-amber-400">{totalAllianceEPA.toFixed(1)} pts</strong></span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {ourStations.map((station, idx) => {
            const isSelected = activeStation === station.station;
            const isOurTeam = station.team_number === '7503';

            return (
              <div
                key={station.station}
                onClick={() => onSelectStation(station.station)}
                className={`relative rounded-xl p-3 border transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-slate-800/90 border-amber-400 ring-2 ring-amber-400/30 shadow-lg scale-[1.01]'
                    : 'bg-slate-950/80 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'
                }`}
              >
                {/* Station Badge Header */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span 
                      className="w-3.5 h-3.5 rounded-full ring-2 ring-white/20"
                      style={{ backgroundColor: station.color }}
                    />
                    <span className="text-xs font-black tracking-wide text-slate-300 uppercase">
                      DRIVER STATION {idx + 1}
                    </span>
                    {isOurTeam && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black text-[10px] border border-amber-500/40">
                        OUR TEAM
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {isSelected ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                        <Crosshair className="w-3 h-3" /> ACTIVE PEN
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 hover:text-slate-300">Click to Draw</span>
                    )}
                  </div>
                </div>

                {/* Team Info Body */}
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-xl font-black text-white tracking-tight">
                      Team {station.team_number}
                    </span>
                    <p className="text-xs text-slate-400 truncate max-w-[140px]">
                      {station.nickname || 'Team'}
                    </p>
                  </div>

                  {/* Telemetry Chips */}
                  <div className="text-right">
                    <div className="flex items-center gap-1 justify-end text-xs font-bold text-amber-400">
                      <Zap className="w-3 h-3" />
                      <span>{station.epa_total ? `${station.epa_total.toFixed(1)} EPA` : 'N/A'}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium">
                      Auto: <span className="text-emerald-400 font-bold">{station.epa_auto ? `${station.epa_auto.toFixed(1)}` : '0'}</span> | Tele: <span className="text-blue-400 font-bold">{station.epa_teleop ? `${station.epa_teleop.toFixed(1)}` : '0'}</span>
                    </div>
                  </div>
                </div>

                {/* Scouter Playstyle & Notes Tag */}
                {station.playstyle && (
                  <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Playstyle:</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-semibold border border-slate-700">
                      {station.playstyle}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Opposing Alliance Strip (Expandable) */}
      {showOpponents && (
        <div className="flex flex-col gap-2 pt-2 border-t border-slate-800/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
              <Swords className="w-3.5 h-3.5 text-rose-400" />
              <span>OPPOSING ALLIANCE DRIVER STATIONS</span>
              <span className="text-slate-600 font-normal">({allianceColor === 'red' ? 'BLUE ALLIANCE' : 'RED ALLIANCE'})</span>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span>Opponent EPA: <strong className="text-rose-400">{totalOpponentEPA.toFixed(1)} pts</strong></span>
              {highestOpponent && (
                <span className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-rose-950/60 text-rose-300 border border-rose-500/40">
                  <ShieldAlert className="w-3 h-3 text-rose-400" />
                  Primary Threat: Team {highestOpponent.team_number} ({highestOpponent.epa_total ? highestOpponent.epa_total.toFixed(1) : '—'} EPA)
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {opposingStations.map((station, idx) => {
              const isSelected = activeStation === (`OPP${idx + 1}` as RobotStationKey);

              return (
                <div
                  key={station.station}
                  onClick={() => onSelectStation(`OPP${idx + 1}` as RobotStationKey)}
                  className={`rounded-lg p-2.5 border transition cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'bg-rose-950/30 border-rose-500 ring-2 ring-rose-500/30'
                      : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span 
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: station.color }}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-slate-200">
                          Team {station.team_number}
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold uppercase">
                          (OPP DS{idx + 1})
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 truncate block max-w-[110px]">
                        {station.nickname || 'Opponent'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-bold text-rose-300">
                      {station.epa_total ? `${station.epa_total.toFixed(1)} EPA` : 'N/A'}
                    </span>
                    <span className="text-[9px] text-slate-500 block">
                      Auto: {station.epa_auto?.toFixed(1) || '0'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
};
