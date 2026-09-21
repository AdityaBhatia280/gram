import React, { useState } from 'react';
import { DriverStationInfo, TeamAggregatedStats, TBATeam } from '../../types';
import { 
  Swords, 
  Zap, 
  ChevronDown, 
  ChevronUp, 
  ShieldAlert, 
  ShieldCheck,
  Info
} from 'lucide-react';
import { TeamAvatar } from './TeamAvatar';

interface OpposingTeamInsightsProps {
  opposingStations: DriverStationInfo[];
  allianceColor: 'red' | 'blue';
  teamsData?: TeamAggregatedStats[];
  tbaTeams?: TBATeam[];
}

export const OpposingTeamInsights: React.FC<OpposingTeamInsightsProps> = ({
  opposingStations,
  allianceColor,
  teamsData = [],
  tbaTeams = []
}) => {
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});

  const toggleDetails = (stationKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedDetails(prev => ({
      ...prev,
      [stationKey]: !prev[stationKey]
    }));
  };

  // Sort opponents by total points descending to identify primary threat
  const sortedOpponents = [...opposingStations].sort((a, b) => ((b.xp_total ?? b.epa_total) || 0) - ((a.xp_total ?? a.epa_total) || 0));
  const highestPoints = (sortedOpponents[0]?.xp_total ?? sortedOpponents[0]?.epa_total) || 0;
  const totalOpponentPoints = opposingStations.reduce((acc, s) => acc + (s.xp_total ?? s.epa_total ?? 0), 0);
  const totalOpponentAutoPoints = opposingStations.reduce((acc, s) => acc + (s.xp_auto ?? s.epa_auto ?? 0), 0);
  const totalOpponentTeleopPoints = opposingStations.reduce((acc, s) => acc + (s.xp_teleop ?? s.epa_teleop ?? 0), 0);
  const totalOpponentEndgamePoints = opposingStations.reduce((acc, s) => acc + (s.xp_endgame ?? s.epa_endgame ?? 0), 0);
  const metricLabel = 'xP';

  // Helper to resolve official TBA team info & real scouting description (no fabricated filler)
  const getTeamInfo = (station: DriverStationInfo) => {
    const cleanNum = station.team_number;
    const tba = tbaTeams.find(t => String(t.team_number) === cleanNum || t.key === `frc${cleanNum}`);
    const scouted = teamsData.find(t => t.team_number === cleanNum);

    const displayName = tba?.nickname || station.nickname || `Team ${cleanNum}`;
    const fullName = tba?.name || station.name || displayName;

    // Real scouting comments / description (strictly N/A if no data, never fabricated)
    const rawComments = (scouted?.scouting_data || scouted?.records)
      ?.map((s: any) => s.comments?.trim())
      ?.filter(Boolean)
      ?.join('; ');
    
    const description = rawComments && rawComments.length > 0
      ? rawComments
      : (scouted?.dominant_playstyle || (scouted as any)?.stats?.playstyle_summary ? `Playstyle: ${scouted?.dominant_playstyle || (scouted as any)?.stats?.playstyle_summary}` : 'N/A');

    const points = (station.xp_total ?? station.epa_total) || 0;
    const autoPoints = (station.xp_auto ?? station.epa_auto) || 0;
    const telePoints = (station.xp_teleop ?? station.epa_teleop) || 0;
    const isPrimaryThreat = points === highestPoints && points > 20;

    let roleTag = 'Scouted Opponent';
    let roleColor = 'bg-slate-100 dark:bg-[#1E2422] text-[#68736D] dark:text-[#8D9891] border-[#E3E4DF] dark:border-[#29312E]';

    if (isPrimaryThreat) {
      roleTag = 'Primary Threat';
      roleColor = 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/60 font-bold';
    } else if (points >= 26) {
      roleTag = 'High Scorer';
      roleColor = 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900/60 font-bold';
    } else if (autoPoints >= 8) {
      roleTag = 'Auto Specialist';
      roleColor = 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/60 font-bold';
    }

    return {
      cleanNum,
      displayName,
      fullName,
      description,
      isPrimaryThreat,
      roleTag,
      roleColor,
      playstyle: scouted?.dominant_playstyle || (scouted as any)?.stats?.playstyle_summary || 'N/A'
    };
  };

  return (
    <div className="bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-xl p-4 shadow-xs flex flex-col gap-3 text-[#1F2522] dark:text-[#E7ECE9]">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-2.5 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
            <Swords className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] uppercase tracking-wide">
              Opposing Alliance Insights ({allianceColor === 'red' ? 'Blue Alliance' : 'Red Alliance'})
            </h3>
            <p className="text-[11px] text-[#68736D] dark:text-[#8D9891]">
              Scouting telemetry & driver station matchup analysis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#68736D] dark:text-[#8D9891] flex-wrap">
          <span>Auto: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{totalOpponentAutoPoints.toFixed(1)} pts</strong></span>
          <span>Tele: <strong className="text-sky-700 dark:text-sky-400 font-bold">{totalOpponentTeleopPoints.toFixed(1)} pts</strong></span>
          <span>Endgame: <strong className="text-amber-700 dark:text-amber-400 font-bold">{totalOpponentEndgamePoints.toFixed(1)} pts</strong></span>
          <span>Total {metricLabel}: <strong className="font-bold text-rose-700 dark:text-rose-400">{totalOpponentPoints.toFixed(1)} pts</strong></span>
        </div>
      </div>

      {/* Opposing Team Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {opposingStations.map((station, idx) => {
          const info = getTeamInfo(station);
          const isExpanded = !!expandedDetails[station.station];
          const pts = (station.xp_total ?? station.epa_total);

          return (
            <div
              key={station.station}
              className={`rounded-xl p-3 border transition-all flex flex-col justify-between gap-2.5 ${
                info.isPrimaryThreat
                  ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
                  : 'bg-[#F7F6F2] dark:bg-[#141816] border-[#E3E4DF] dark:border-[#29312E]'
              }`}
            >
              {/* Station + Role Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span 
                    className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: station.color }}
                  />
                  <span className="text-[11px] font-black text-[#1F2522] dark:text-[#E7ECE9] uppercase tracking-wider">
                    OPP DS{idx + 1}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${info.roleColor}`}>
                    {info.roleTag}
                  </span>
                  <div className="flex items-center gap-1 text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                    <Zap className="w-3 h-3 text-amber-600" />
                    <span>{pts != null ? `${pts.toFixed(1)} xP` : 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Team Unified Display: Logo + Number + Name */}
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

              {/* Stats Breakdown Strip */}
              <div className="pt-2 border-t border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between text-[11px] text-[#68736D]">
                <span>Auto: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{(station.xp_auto ?? station.epa_auto) ? `${(station.xp_auto ?? station.epa_auto)!.toFixed(1)}` : '0'}</strong></span>
                <span>Teleop: <strong className="text-sky-700 dark:text-sky-400 font-bold">{(station.xp_teleop ?? station.epa_teleop) ? `${(station.xp_teleop ?? station.epa_teleop)!.toFixed(1)}` : '0'}</strong></span>
                <span>Endgame: <strong className="text-amber-700 dark:text-amber-400 font-bold">{(station.xp_endgame ?? station.epa_endgame) ? `${(station.xp_endgame ?? station.epa_endgame)!.toFixed(1)}` : '0'}</strong></span>
              </div>

              {/* View Details / Hide Details Toggle */}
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

              {/* Collapsible Details */}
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
  );
};
