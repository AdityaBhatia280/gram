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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div 
        id="team-detail-modal"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 text-[#1d1d1f] dark:text-[#f5f5f7] shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-[#d6d6d6]/40 dark:border-white/10 flex items-center justify-between bg-white dark:bg-[#1d1d1f]">
          <div className="flex items-center gap-3.5">
            <TeamAvatar
              teamNumber={team.team_number}
              teamName={team.team_name}
              size={44}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-mono font-bold text-[#0071e3] dark:text-[#3898ec]">
                  #{team.team_number}
                </span>
                <h3 className="text-base font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{team.team_name}</h3>
                {team.city && (
                  <span className="text-xs text-[#86868b]">
                    • {team.city}, {team.state_prov}
                  </span>
                )}
              </div>
              <span className="text-xs text-[#86868b]">
                {team.matches_scouted} match{team.matches_scouted === 1 ? '' : 'es'} scouted • Playstyle: {team.dominant_playstyle}
              </span>
            </div>
          </div>

          <button
            id="close-team-detail-modal-btn"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-5">
          
          {/* TBA Official Standings Card */}
          <div className="p-5 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#0071e3] dark:text-[#3898ec] flex items-center gap-1.5">
                <span>The Blue Alliance Official Telemetry</span>
              </h4>
              <span className="text-[10px] font-mono text-[#86868b]">Live TBA API</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">TBA Rank</span>
                <span className="text-lg font-semibold font-mono text-[#0071e3] dark:text-[#3898ec]">
                  {team.tba_rank ? `#${team.tba_rank}` : '—'}
                </span>
                {team.tba_record && (
                  <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">{team.tba_record}</span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">Offensive PR (OPR)</span>
                <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                  {team.tba_opr && team.tba_opr > 0 ? team.tba_opr.toFixed(1) : '—'}
                </span>
                <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">pts/match contribution</span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">Defensive PR (DPR)</span>
                <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                  {team.tba_dpr && team.tba_dpr > 0 ? team.tba_dpr.toFixed(1) : '—'}
                </span>
                <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">points allowed</span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">TBA Matches</span>
                <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                  {team.tba_matches_played ?? team.matches_scouted}
                </span>
                <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">
                  RP: {team.tba_ranking_points ?? '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Match 13 Expected Points (xP) Analytics */}
          {!isFeatureDisabled && (
            <div className="p-5 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Match 13 Expected Points (xP)</span>
                  </h4>
                  {source && (
                    <span className={`text-[9px] uppercase px-2 py-0.5 rounded-full font-mono font-bold border ${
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
                  className="text-[11px] font-mono text-[#0071e3] dark:text-[#3898ec] hover:underline flex items-center gap-1"
                >
                  <span>match13.com/#{team.team_number}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {source !== 'live' && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    <strong>xP Metrics Currently Offline:</strong> Live Match 13 data is unavailable or unpopulated for this event. 
                    Displaying calibrated {source === 'opr' ? 'TBA OPR contribution' : source === 'archive' ? 'historical archive baselines' : 'local scouted scoring'} as an analytical fallback.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-emerald-800 dark:text-emerald-400 block text-[10px] font-mono uppercase font-semibold">Total xP</span>
                  <span className="text-lg font-bold font-mono text-emerald-900 dark:text-emerald-200">
                    {xpTotal != null && !isNaN(Number(xpTotal)) ? Number(xpTotal).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">
                    {team.match13_sim_rank != null 
                      ? `Sim Rank #${team.match13_sim_rank.toFixed(1)}`
                      : team.statbotics_winrate != null 
                      ? `${Math.round(team.statbotics_winrate * 100)}% winrate` 
                      : 'expected points'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                  <span className="text-[#86868b] block text-[10px] font-mono uppercase">Auto xP</span>
                  <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {xpAuto != null && !isNaN(Number(xpAuto)) ? Number(xpAuto).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">autonomous pts</span>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                  <span className="text-[#86868b] block text-[10px] font-mono uppercase">Teleop xP</span>
                  <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {xpTele != null && !isNaN(Number(xpTele)) ? Number(xpTele).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">driver-controlled pts</span>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                  <span className="text-[#86868b] block text-[10px] font-mono uppercase">Endgame xP</span>
                  <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {xpEnd != null && !isNaN(Number(xpEnd)) ? Number(xpEnd).toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] text-[#86868b] block mt-0.5 font-mono">climb / park pts</span>
                </div>
              </div>
            </div>
          )}

          {/* Radicubs Scouting Metrics */}
          <div className="p-5 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7]">
                Team 7503 Scouting Observation
              </h4>
              <span className="text-[10px] font-mono text-[#86868b]">{team.matches_scouted} match{team.matches_scouted === 1 ? '' : 'es'} logged</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">Driver Skill</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {team.matches_scouted > 0 ? team.avg_driver_skill.toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] font-mono text-[#86868b]">/ 5★</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">Defense Rating</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {team.matches_scouted > 0 ? team.avg_defense_rating.toFixed(1) : '—'}
                  </span>
                  <span className="text-[10px] font-mono text-[#86868b]">/ 5★</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">Auto Movement</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-lg font-semibold font-mono text-[#0071e3] dark:text-[#3898ec]">
                    {team.matches_scouted > 0 ? `${team.movement_rate ?? team.auto_move_rate}%` : '—'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/30 dark:border-white/5">
                <span className="text-[#86868b] block text-[10px] font-mono uppercase">Breakdowns</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className={`text-lg font-semibold font-mono ${
                    (team.breakdowns_reported || 0) > 0 ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {team.matches_scouted > 0 ? `${team.breakdowns_reported ?? team.disabled_count}` : '—'}
                  </span>
                  {team.matches_scouted > 0 && (
                    <span className="text-[10px] font-mono text-[#86868b]">({team.breakdown_rate ?? 0}%)</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Match Logs */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-mono font-medium tracking-wider uppercase text-[#86868b]">
              Scouted Match Records & Notes ({team.records.length})
            </h4>

            {team.records.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 text-center text-xs text-[#86868b] font-mono">
                No scouting records for this team yet. Click "Scout This Team" to record observations.
              </div>
            ) : (
              <div className="space-y-2">
                {team.records.map((rec, idx) => (
                  <div 
                    key={rec.id || idx}
                    className="p-3.5 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full font-mono font-medium bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/40 dark:border-white/10 text-[#0071e3] dark:text-[#3898ec]">
                          {rec.match_number}
                        </span>
                        {rec.alliance_color && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                            rec.alliance_color === 'red' ? 'bg-rose-500/10 text-rose-600' : 'bg-[#0071e3]/10 text-[#0071e3]'
                          }`}>
                            {rec.alliance_color.toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs font-mono">
                        <span className="text-[#1d1d1f] dark:text-[#f5f5f7]">Driver ★ {rec.driver_skill}</span>
                        <span className="text-[#86868b]">•</span>
                        <span className="text-[#86868b]">Defense {rec.defense_rating}/5</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#86868b]">
                      <span>Move: <strong className="font-mono font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">{(rec as any).did_move || (rec.auto_moved ? 'YES' : 'NO')}</strong></span>
                      <span>•</span>
                      <span>Breakdown: <strong className={`font-mono font-medium ${
                        ((rec as any).did_break === 'YES' || (rec as any).did_break === true || rec.is_disabled) ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'
                      }`}>{(rec as any).did_break != null ? String((rec as any).did_break) : (rec.is_disabled ? 'YES' : 'NO')}</strong></span>
                    </div>

                    {rec.comments && (
                      <p className="text-xs text-[#1d1d1f] dark:text-[#f5f5f7] bg-white dark:bg-[#1d1d1f] p-3 rounded-xl border border-[#d6d6d6]/40 dark:border-white/10">
                        "{rec.comments}"
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-[#86868b] font-mono pt-0.5">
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
        <div className="px-6 py-4 border-t border-[#d6d6d6]/40 dark:border-white/10 bg-white dark:bg-[#1d1d1f] flex items-center justify-end gap-3">
          {onAddToPicklist && (
            <button
              id="add-team-to-picklist-btn"
              onClick={() => {
                onAddToPicklist(team.team_number);
                onClose();
              }}
              className="h-10 px-5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] text-xs font-medium text-[#1d1d1f] dark:text-[#f5f5f7] border border-[#d6d6d6]/50 dark:border-white/10 hover:bg-[#e8e8ed] dark:hover:bg-[#38383a] transition-colors cursor-pointer"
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
              className="h-10 px-5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-xs font-medium text-white transition-colors cursor-pointer shadow-xs"
            >
              Scout This Team
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
