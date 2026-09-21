import React, { useState, useMemo } from 'react';
import { DriverStationInfo, RobotStationKey, TBAMatch, TBATeam, TeamAggregatedStats } from '../../types';
import { 
  Users, 
  Zap, 
  ChevronDown, 
  ChevronUp, 
  Trophy,
  Crosshair,
  Shield,
  Target,
  Info,
  Layers,
  Sparkles,
  ArrowUpDown,
  Lock,
  GripVertical
} from 'lucide-react';
import { TeamAvatar } from './TeamAvatar';

interface DriverStationHeaderProps {
  eventKey: string;
  selectedMatch: string;
  matches: TBAMatch[];
  allianceColor: 'red' | 'blue';
  ourStations: DriverStationInfo[];
  opposingStations: DriverStationInfo[];
  activeStation: RobotStationKey;
  tbaTeams?: TBATeam[];
  teamsData?: TeamAggregatedStats[];
  onMatchChange: (matchNumber: string) => void;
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
  tbaTeams = [],
  teamsData = [],
  onMatchChange,
  onSelectStation,
  onSwapStations
}) => {
  const [showSwapMenu, setShowSwapMenu] = useState(false);
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});
  const [draggedStation, setDraggedStation] = useState<'DS1' | 'DS2' | 'DS3' | null>(null);
  const [dragOverStation, setDragOverStation] = useState<'DS1' | 'DS2' | 'DS3' | null>(null);

  // Determine if this match is a Qualification match (where station swapping is disallowed by FRC rules)
  // or a Playoff / Elimination / Semifinal / Custom match (where teams can swap stations freely)
  const isQualMatch = useMemo(() => {
    const matchStr = selectedMatch.toLowerCase().trim();
    return matchStr.startsWith('qual') || matchStr.startsWith('qm') || matchStr.includes('qualification');
  }, [selectedMatch]);

  const isPlayoffOrCustom = !isQualMatch;

  const toggleDetails = (stationKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedDetails(prev => ({
      ...prev,
      [stationKey]: !prev[stationKey]
    }));
  };

  // Filter matches to ONLY show matches that Team 7503 plays in
  const team7503Matches = useMemo(() => {
    if (!matches || matches.length === 0) return [];
    
    const filtered = matches.filter(m => {
      const redKeys = m.alliances?.red?.team_keys || [];
      const blueKeys = m.alliances?.blue?.team_keys || [];
      return redKeys.some(k => k.includes('7503')) || blueKeys.some(k => k.includes('7503'));
    });

    filtered.sort((a, b) => {
      if (a.comp_level === 'qm' && b.comp_level === 'qm') {
        return a.match_number - b.match_number;
      }
      return (a.time || 0) - (b.time || 0);
    });

    return filtered;
  }, [matches]);

  // Calculate alliance summary metrics
  const totalAlliancePoints = ourStations.reduce((acc, s) => acc + (s.xp_total ?? s.epa_total ?? 0), 0);
  const totalAutoPoints = ourStations.reduce((acc, s) => acc + (s.xp_auto ?? s.epa_auto ?? 0), 0);
  const totalTeleopPoints = ourStations.reduce((acc, s) => acc + (s.xp_teleop ?? s.epa_teleop ?? 0), 0);
  const totalEndgamePoints = ourStations.reduce((acc, s) => acc + (s.xp_endgame ?? s.epa_endgame ?? 0), 0);
  const metricLabel = 'xP';

  // Helper to resolve official TBA team info & description from scouting notes
  const getTeamInfo = (station: DriverStationInfo) => {
    const cleanNum = station.team_number;
    const tba = tbaTeams.find(t => String(t.team_number) === cleanNum || t.key === `frc${cleanNum}`);
    const scouted = teamsData.find(t => t.team_number === cleanNum);

    const displayName = tba?.nickname || station.nickname || (cleanNum === '7503' ? 'Radicubs' : `Team ${cleanNum}`);
    const fullName = tba?.name || station.name || displayName;

    // Real scouting comments / description (or N/A if none)
    const rawComments = (scouted?.scouting_data || scouted?.records)
      ?.map((s: any) => s.comments?.trim())
      ?.filter(Boolean)
      ?.join('; ');
    
    const description = rawComments && rawComments.length > 0
      ? rawComments
      : (scouted?.dominant_playstyle || (scouted as any)?.stats?.playstyle_summary ? `Playstyle: ${scouted?.dominant_playstyle || (scouted as any)?.stats?.playstyle_summary}` : 'N/A');

    return {
      cleanNum,
      displayName,
      fullName,
      scouted,
      description,
      playstyle: scouted?.dominant_playstyle || (scouted as any)?.stats?.playstyle_summary || 'N/A'
    };
  };

  return (
    <div className="bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-xl p-4 shadow-xs flex flex-col gap-4 text-[#1F2522] dark:text-[#E7ECE9]">
      
      {/* 1. Match & Alliance Selector Top Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
        
        {/* Match Picker (Filtered to 7503 matches) */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-bold text-[#174A3A] dark:text-[#A8C7B8]">
            <Trophy className="w-3.5 h-3.5" />
            <span>{eventKey.toUpperCase()}</span>
          </div>

          <div className="relative">
            <select
              value={selectedMatch}
              onChange={(e) => onMatchChange(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] font-bold text-xs sm:text-sm outline-none focus:border-[#174A3A] cursor-pointer appearance-none pr-8 shadow-xs"
            >
              {team7503Matches.length > 0 ? (
                <>
                  <optgroup label="Team 7503 Matches">
                    {team7503Matches.map((m) => {
                      const label = m.comp_level === 'qm' 
                        ? `Qual ${m.match_number}` 
                        : m.comp_level === 'sf' 
                        ? `Semi-Final ${m.set_number}-${m.match_number}` 
                        : `Playoff ${m.match_number}`;
                      const isRed = (m.alliances?.red?.team_keys || []).some(k => k.includes('7503'));
                      return (
                        <option key={m.key} value={label}>
                          {label} ({isRed ? 'Red Alliance' : 'Blue Alliance'})
                        </option>
                      );
                    })}
                  </optgroup>
                  <optgroup label="Playoff & Custom Matches">
                    <option value="Playoff 1">Playoff 1 (Lineup Swappable)</option>
                    <option value="Semi-Final 1-1">Semi-Final 1-1 (Lineup Swappable)</option>
                    <option value="Final 1">Final 1 (Lineup Swappable)</option>
                    <option value="Practice / Custom">Practice / Custom Scenario (Lineup Swappable)</option>
                  </optgroup>
                </>
              ) : (
                <>
                  <option value="Qual 1">Qual 1 (Team 7503)</option>
                  <option value="Qual 2">Qual 2 (Team 7503)</option>
                  <option value="Qual 3">Qual 3 (Team 7503)</option>
                  <option value="Playoff 1">Playoff 1 (Lineup Swappable)</option>
                  <option value="Semi-Final 1-1">Semi-Final 1-1 (Lineup Swappable)</option>
                  <option value="Practice / Custom">Practice / Custom Scenario</option>
                </>
              )}
            </select>
            <ChevronDown className="w-4 h-4 text-[#68736D] dark:text-[#8D9891] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Alliance Indicator Tag */}
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs border shadow-xs ${
            allianceColor === 'red'
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
              : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/60 text-sky-700 dark:text-sky-300'
          }`}>
            <span className={`w-2 h-2 rounded-full ${allianceColor === 'red' ? 'bg-rose-600' : 'bg-sky-600'}`} />
            <span>{allianceColor === 'red' ? 'RED ALLIANCE' : 'BLUE ALLIANCE'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/70 dark:bg-black/30 font-medium">OUR TEAM 7503</span>
          </div>
        </div>

        {/* Driver Station Position Swap Tool (Only available during Playoffs / Semis / Custom matches) */}
        <div className="flex items-center gap-2">
          {isPlayoffOrCustom ? (
            <div className="relative flex items-center gap-2">
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hidden lg:inline">
                ✨ Playoff Mode: Drag cards or use menu to swap driver positions
              </span>
              <button
                onClick={() => setShowSwapMenu(!showSwapMenu)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] hover:bg-[#EDECE6] dark:hover:bg-[#1E2422] text-[#1F2522] dark:text-[#E7ECE9] text-xs font-semibold border border-[#E3E4DF] dark:border-[#29312E] transition shadow-xs cursor-pointer"
                title="Swap our alliance driver station standing positions (DS1, DS2, DS3)"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
                <span>Swap Lineup</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#68736D]" />
              </button>

              {showSwapMenu && (
                <div className="absolute right-0 top-full mt-1.5 z-40 w-60 bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-xl p-2 shadow-xl flex flex-col gap-1 text-xs animate-in fade-in duration-100">
                  <span className="text-[10px] font-bold text-[#68736D] uppercase tracking-wider px-2 py-1">Swap Driver Station Positions:</span>
                  <button
                    onClick={() => { onSwapStations('DS1', 'DS2'); setShowSwapMenu(false); }}
                    className="px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#F7F6F2] dark:hover:bg-[#141816] flex items-center justify-between cursor-pointer"
                  >
                    <span>DS1 ↔ DS2</span>
                    <span className="text-[10px] text-[#68736D]">({ourStations[0]?.team_number} & {ourStations[1]?.team_number})</span>
                  </button>
                  <button
                    onClick={() => { onSwapStations('DS2', 'DS3'); setShowSwapMenu(false); }}
                    className="px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#F7F6F2] dark:hover:bg-[#141816] flex items-center justify-between cursor-pointer"
                  >
                    <span>DS2 ↔ DS3</span>
                    <span className="text-[10px] text-[#68736D]">({ourStations[1]?.team_number} & {ourStations[2]?.team_number})</span>
                  </button>
                  <button
                    onClick={() => { onSwapStations('DS1', 'DS3'); setShowSwapMenu(false); }}
                    className="px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#F7F6F2] dark:hover:bg-[#141816] flex items-center justify-between cursor-pointer"
                  >
                    <span>DS1 ↔ DS3</span>
                    <span className="text-[10px] text-[#68736D]">({ourStations[0]?.team_number} & {ourStations[2]?.team_number})</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] text-[#68736D] dark:text-[#8D9891] text-xs font-medium border border-[#E3E4DF] dark:border-[#29312E]" title="FRC Rules: Driver station positions are fixed during Qualification matches and cannot be swapped.">
              <Lock className="w-3.5 h-3.5" />
              <span>Fixed Positions (Quals)</span>
            </div>
          )}
        </div>

      </div>

      {/* 2. Our Alliance Driver Stations (DS1, DS2, DS3) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9]">
            <Users className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
            <span>OUR ALLIANCE DRIVER STATIONS</span>
            <span className="text-[#68736D] text-[11px] font-normal hidden sm:inline">
              • Click station to select drawing pen {isPlayoffOrCustom ? '• Drag to reorder positions' : ''}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium text-[#68736D] dark:text-[#8D9891] flex-wrap">
            <span>Auto: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{totalAutoPoints.toFixed(1)} pts</strong></span>
            <span>Tele: <strong className="text-sky-700 dark:text-sky-400 font-bold">{totalTeleopPoints.toFixed(1)} pts</strong></span>
            <span>Endgame: <strong className="text-amber-700 dark:text-amber-400 font-bold">{totalEndgamePoints.toFixed(1)} pts</strong></span>
            <span>Total {metricLabel}: <strong className="text-[#174A3A] dark:text-[#A8C7B8] font-bold">{totalAlliancePoints.toFixed(1)} pts</strong></span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {ourStations.map((station, idx) => {
            const isSelected = activeStation === station.station;
            const isOurTeam = station.team_number === '7503';
            const info = getTeamInfo(station);
            const isExpanded = !!expandedDetails[station.station];
            const isBeingDragged = draggedStation === station.station;
            const isTargetOver = dragOverStation === station.station && draggedStation !== station.station;

            return (
              <div
                key={station.station}
                draggable={isPlayoffOrCustom}
                onDragStart={(e) => {
                  if (!isPlayoffOrCustom) return;
                  e.dataTransfer.setData('text/plain', station.station);
                  setDraggedStation(station.station as any);
                }}
                onDragOver={(e) => {
                  if (!isPlayoffOrCustom) return;
                  e.preventDefault();
                  if (dragOverStation !== station.station) {
                    setDragOverStation(station.station as any);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverStation === station.station) {
                    setDragOverStation(null);
                  }
                }}
                onDrop={(e) => {
                  if (!isPlayoffOrCustom) return;
                  e.preventDefault();
                  if (draggedStation && draggedStation !== station.station) {
                    onSwapStations(draggedStation, station.station as any);
                  }
                  setDraggedStation(null);
                  setDragOverStation(null);
                }}
                onDragEnd={() => {
                  setDraggedStation(null);
                  setDragOverStation(null);
                }}
                onClick={() => onSelectStation(station.station)}
                className={`rounded-xl p-3 border transition-all flex flex-col justify-between gap-2.5 select-none ${
                  isPlayoffOrCustom ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                } ${
                  isBeingDragged
                    ? 'opacity-40 scale-95 border-[#174A3A] border-dashed'
                    : isTargetOver
                    ? 'ring-2 ring-[#174A3A] bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] scale-[1.02]'
                    : isSelected
                    ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] ring-1 ring-[#174A3A] shadow-md'
                    : 'bg-[#F7F6F2] dark:bg-[#141816] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#CBD0CC]'
                }`}
              >
                {/* Station Badge Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isPlayoffOrCustom && (
                      <GripVertical className="w-3.5 h-3.5 text-[#68736D] hover:text-[#1F2522] cursor-grab" />
                    )}
                    <span 
                      className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: station.color }}
                    />
                    <span className="text-[11px] font-black tracking-wider text-[#1F2522] dark:text-[#E7ECE9] uppercase">
                      DS{idx + 1}
                    </span>
                    {isOurTeam && (
                      <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-black text-[9px] border border-amber-300 dark:border-amber-800">
                        OUR TEAM
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isSelected ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-[#174A3A] text-white">
                        <Crosshair className="w-3 h-3" /> ACTIVE PEN
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#68736D] hover:text-[#1F2522]">Select Pen</span>
                    )}
                  </div>
                </div>

                {/* Team Unified Display: Logo + Number + Name */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamAvatar
                      teamNumber={info.cleanNum}
                      teamName={info.displayName}
                      size={32}
                      stationColor={station.color}
                    />
                    <div className="flex flex-col text-left leading-none min-w-0">
                      <span className="text-base font-black text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
                        {info.cleanNum}
                      </span>
                      <span className="text-xs font-medium text-[#68736D] dark:text-[#8D9891] truncate max-w-[150px] mt-0.5" title={info.fullName}>
                        {info.displayName}
                      </span>
                    </div>
                  </div>

                  {/* EPA / xP Total Badge */}
                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1 justify-end text-xs font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                      <Zap className="w-3.5 h-3.5" />
                      <span>
                        {(station.xp_total ?? station.epa_total) != null 
                          ? `${(station.xp_total ?? station.epa_total)!.toFixed(1)} xP` 
                          : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Metrics Strip (Auto, Tele-op, Endgame) */}
                <div className="pt-2 border-t border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between text-[11px] text-[#68736D]">
                  <span>Auto: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{(station.xp_auto ?? station.epa_auto) != null ? `${(station.xp_auto ?? station.epa_auto)!.toFixed(1)}` : '0'}</strong></span>
                  <span>Tele: <strong className="text-sky-700 dark:text-sky-400 font-bold">{(station.xp_teleop ?? station.epa_teleop) != null ? `${(station.xp_teleop ?? station.epa_teleop)!.toFixed(1)}` : '0'}</strong></span>
                  <span>Endgame: <strong className="text-amber-700 dark:text-amber-400 font-bold">{(station.xp_endgame ?? station.epa_endgame) != null ? `${(station.xp_endgame ?? station.epa_endgame)!.toFixed(1)}` : '0'}</strong></span>
                </div>

                {/* View Details / Hide Details Toggle Button */}
                <div className="pt-1.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={(e) => toggleDetails(station.station, e)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#174A3A] dark:text-[#A8C7B8] hover:underline cursor-pointer"
                  >
                    {isExpanded ? (
                      <>
                        <span>Hide Details</span>
                        <ChevronUp className="w-3 h-3" />
                      </>
                    ) : (
                      <>
                        <span>View More Details</span>
                        <ChevronDown className="w-3 h-3" />
                      </>
                    )}
                  </button>
                </div>

                {/* Collapsible Details Content */}
                {isExpanded && (
                  <div className="mt-1 pt-2 border-t border-[#E3E4DF] dark:border-[#29312E] flex flex-col gap-2 text-xs animate-in fade-in duration-150">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold text-[#68736D] uppercase">Official Name:</span>
                      <p className="text-[11px] text-[#1F2522] dark:text-[#E7ECE9] leading-tight">
                        {info.fullName || 'N/A'}
                      </p>
                    </div>

                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold text-[#68736D] uppercase">Scouting Notes / Description:</span>
                      <p className="text-[11px] text-[#1F2522] dark:text-[#E7ECE9] leading-relaxed italic bg-white/70 dark:bg-black/30 p-2 rounded-lg border border-[#E3E4DF] dark:border-[#29312E]">
                        {info.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#68736D]">Playstyle:</span>
                      <span className="font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                        {info.playstyle}
                      </span>
                    </div>
                  </div>
                )}

              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
};

