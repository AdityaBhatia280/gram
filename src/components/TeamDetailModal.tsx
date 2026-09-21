import React from 'react';
import { X, ExternalLink, Activity, AlertTriangle } from 'lucide-react';
import { TeamAggregatedStats } from '../types';
import { TeamAvatar } from './strategy/TeamAvatar';

interface TeamDetailModalProps {
  team: TeamAggregatedStats | null;
  onClose: () => void;
  onScoutTeam?: (teamNumber: string) => void;
  onAddToPicklist?: (teamNumber: string) => void;
  match13Disabled?: boolean;
  statboticsDisabled?: boolean;
}

export const TeamDetailModal: React.FC<TeamDetailModalProps> = ({
  team,
  onClose,
  onScoutTeam,
  onAddToPicklist,
  match13Disabled,
  statboticsDisabled = false
}) => {
  if (!team) return null;
  const isFeatureDisabled = match13Disabled !== undefined ? match13Disabled : statboticsDisabled;

  const xpTotal = team.match13_xp ?? team.statbotics_epa;
  const xpAuto = team.match13_auto_xp ?? team.statbotics_auto_epa;
  const xpTele = team.match13_teleop_xp ?? team.statbotics_teleop_epa;
  const xpEnd = team.match13_endgame_xp ?? team.statbotics_endgame_epa;
  const source = team.match13_source ?? team.statbotics_source;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div 
        id="team-detail-modal"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shadow-xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between bg-[#F7F6F2] dark:bg-[#1E2422]">
          <div className="flex items-center gap-3">
            <TeamAvatar
              teamNumber={team.team_number}
              teamName={team.team_name}
              size={40}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                  #{team.team_number}
                </span>
                <h3 className="text-base font-semibold text-[#1F2522] dark:text-[#E7ECE9]">{team.team_name}</h3>
                {team.city && (
                  <span className="text-xs text-[#68736D] dark:text-[#8B9892]">
                    • {team.city}, {team.state_prov}
                  </span>
                )}
              </div>
              <span className="text-xs text-[#68736D] dark:text-[#8B9892]">
                {team.matches_scouted} match{team.matches_scouted === 1 ? '' : 'es'} scouted • Playstyle: {team.dominant_playstyle}
              </span>
            </div>
          </div>

          <button
            id="close-team-detail-modal-btn"
            onClick={onClose}
            className="p-1 rounded-md text-[#68736D] hover:text-[#1F2522] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          
          {/* TBA Official Standings Card */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#174A3A] dark:text-[#A8C7B8] flex items-center gap-1.5">
                <span>The Blue Alliance Official Telemetry</span>
              </h4>
              <span className="text-[10px] font-mono text-[#68736D]">Live TBA API</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">TBA Rank</span>
                <span className="text-lg font-semibold font-mono text-[#174A3A] dark:text-[#A8C7B8]">
                  {team.tba_rank ? `#${team.tba_rank}` : '—'}
                </span>
                {team.tba_record && (
                  <span className="text-[10px] text-[#68736D] block mt-0.5 font-mono">{team.tba_record}</span>
                )}
              </div>

              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">Offensive PR (OPR)</span>
                <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                  {team.tba_opr && team.tba_opr > 0 ? team.tba_opr.toFixed(1) : '—'}
                </span>
                <span className="text-[10px] text-[#68736D] block mt-0.5 font-mono">pts/match contribution</span>
              </div>

              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">Defensive PR (DPR)</span>
                <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                  {team.tba_dpr && team.tba_dpr > 0 ? team.tba_dpr.toFixed(1) : '—'}
                </span>
                <span className="text-[10px] text-[#68736D] block mt-0.5 font-mono">points allowed</span>
              </div>

              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">TBA Matches</span>
                <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                  {team.tba_matches_played ?? team.matches_scouted}
                </span>
                <span className="text-[10px] text-[#68736D] block mt-0.5 font-mono">
                  RP: {team.tba_ranking_points ?? '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Match 13 Expected Points (xP) Analytics */}
          {!isFeatureDisabled && (
            <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Match 13 Expected Points (xP)</span>
                  </h4>
                  {source && (
                    <span className={`text-[9px] uppercase px-1.5 py-0.2 rounded font-mono font-bold border ${
                      source === 'live'
                        ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800'
                        : 'text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-800'
                    }`}>
                      {source === 'live'
                        ? 'Live Match 13'
                        : `xP Offline (${source === 'opr' ? 'OPR Fallback' : source === 'archive' ? 'Historical Baseline' : 'Scout Fallback'})`}
                    </span>
                  )}
                </div>
                <a
                  href={`https://match13.com/team/${team.team_number}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <span>match13.com/#{team.team_number}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {source !== 'live' && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    <strong>xP Metrics Currently Offline:</strong> Live Match 13 data is unavailable or unpopulated for this event. 
                    Displaying calibrated {source === 'opr' ? 'TBA OPR contribution' : source === 'archive' ? 'historical archive baselines' : 'local scouted scoring'} as an analytical fallback.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
                  <span className="text-emerald-800 dark:text-emerald-400 block text-[10px] font-mono uppercase font-semibold">Total xP</span>
                  <span className="text-lg font-bold font-mono text-emerald-900 dark:text-emerald-200">
                    {xpTotal != null && !isNaN(Number(xpTotal)) ? Number(xpTotal).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] block mt-0.5 font-mono">
                    {team.match13_sim_rank != null 
                      ? `Sim Rank #${team.match13_sim_rank.toFixed(1)}`
                      : team.statbotics_winrate != null 
                      ? `${Math.round(team.statbotics_winrate * 100)}% winrate` 
                      : 'expected points'}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                  <span className="text-[#68736D] block text-[10px] font-mono uppercase">Auto xP</span>
                  <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                    {xpAuto != null && !isNaN(Number(xpAuto)) ? Number(xpAuto).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#68736D] block mt-0.5 font-mono">autonomous pts</span>
                </div>

                <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                  <span className="text-[#68736D] block text-[10px] font-mono uppercase">Teleop xP</span>
                  <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                    {xpTele != null && !isNaN(Number(xpTele)) ? Number(xpTele).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#68736D] block mt-0.5 font-mono">driver-controlled pts</span>
                </div>

                <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                  <span className="text-[#68736D] block text-[10px] font-mono uppercase">Endgame xP</span>
                  <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                    {xpEnd != null && !isNaN(Number(xpEnd)) ? Number(xpEnd).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#68736D] block mt-0.5 font-mono">climb / park pts</span>
                </div>
              </div>
            </div>
          )}

          {/* Radicubs Scouting Metrics */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1F2522] dark:text-[#E7ECE9]">
                Team 7503 Scouting Observation
              </h4>
              <span className="text-[10px] font-mono text-[#68736D]">{team.matches_scouted} match{team.matches_scouted === 1 ? '' : 'es'} logged</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">Driver Skill</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                    {team.matches_scouted > 0 ? team.avg_driver_skill.toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] font-mono text-[#68736D]">/ 5★</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">Defense Rating</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                    {team.matches_scouted > 0 ? team.avg_defense_rating.toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] font-mono text-[#68736D]">/ 5★</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">Auto Movement</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-lg font-semibold font-mono text-[#174A3A] dark:text-[#A8C7B8]">
                    {team.matches_scouted > 0 ? `${team.movement_rate ?? team.auto_move_rate}%` : '—'}
                  </span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                <span className="text-[#68736D] block text-[10px] font-mono uppercase">Breakdowns</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className={`text-lg font-semibold font-mono ${
                    (team.breakdowns_reported || 0) > 0 ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {team.matches_scouted > 0 ? `${team.breakdowns_reported ?? team.disabled_count}` : '—'}
                  </span>
                  {team.matches_scouted > 0 && (
                    <span className="text-[10px] font-mono text-[#68736D]">({team.breakdown_rate ?? 0}%)</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Match Logs */}
          <div className="space-y-2">
            <h4 className="text-xs font-mono font-medium tracking-wider uppercase text-[#68736D]">
              Scouted Match Records & Notes ({team.records.length})
            </h4>

            {team.records.length === 0 ? (
              <div className="p-5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-center text-xs text-[#68736D] font-mono">
                No scouting records for this team yet. Click "Scout This Team" to record observations.
              </div>
            ) : (
              <div className="space-y-2">
                {team.records.map((rec, idx) => (
                  <div 
                    key={rec.id || idx}
                    className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.2 rounded font-mono font-medium bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#174A3A] dark:text-[#A8C7B8]">
                          {rec.match_number}
                        </span>
                        {rec.alliance_color && (
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold ${
                            rec.alliance_color === 'red' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {rec.alliance_color.toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs font-mono">
                        <span className="text-[#1F2522] dark:text-[#E7ECE9]">Driver ★ {rec.driver_skill}</span>
                        <span className="text-[#68736D]">•</span>
                        <span className="text-[#68736D]">Defense {rec.defense_rating}/5</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#68736D]">
                      <span>Move: <strong className="font-mono font-medium text-[#1F2522] dark:text-[#E7ECE9]">{(rec as any).did_move || (rec.auto_moved ? 'YES' : 'NO')}</strong></span>
                      <span>•</span>
                      <span>Breakdown: <strong className={`font-mono font-medium ${
                        ((rec as any).did_break === 'YES' || (rec as any).did_break === true || rec.is_disabled) ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'
                      }`}>{(rec as any).did_break != null ? String((rec as any).did_break) : (rec.is_disabled ? 'YES' : 'NO')}</strong></span>
                    </div>

                    {rec.comments && (
                      <p className="text-xs text-[#1F2522] dark:text-[#E7ECE9] bg-white dark:bg-[#181D1B] p-2 rounded border border-[#E3E4DF] dark:border-[#29312E]">
                        "{rec.comments}"
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-[#68736D] font-mono pt-0.5">
                      <span>Scouter: {rec.scouted_by || 'Anonymous'}</span>
                      <span>{new Date(rec.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-3.5 border-t border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] flex items-center justify-end gap-2">
          {onAddToPicklist && (
            <button
              id="add-team-to-picklist-btn"
              onClick={() => {
                onAddToPicklist(team.team_number);
                onClose();
              }}
              className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#181D1B] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] border border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#EBEAE5] transition-colors"
            >
              + Add to Picklist
            </button>
          )}

          {onScoutTeam && (
            <button
              id="scout-this-team-btn"
              onClick={() => {
                onScoutTeam(team.team_number);
                onClose();
              }}
              className="px-3.5 py-2 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-xs font-medium text-white transition-colors"
            >
              Scout This Team
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
