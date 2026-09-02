import React from 'react';
import { X, Star, Shield, Fuel, AlertTriangle, CheckCircle2, User, Clock, ArrowUpRight } from 'lucide-react';
import { TeamAggregatedStats, ScoutingRecord } from '../types';

interface TeamDetailModalProps {
  team: TeamAggregatedStats | null;
  onClose: () => void;
  onScoutTeam?: (teamNumber: string) => void;
  onAddToPicklist?: (teamNumber: string) => void;
}

export const TeamDetailModal: React.FC<TeamDetailModalProps> = ({
  team,
  onClose,
  onScoutTeam,
  onAddToPicklist
}) => {
  if (!team) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
      <div 
        id="team-detail-modal"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-800 text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
              <span className="font-mono font-black text-base">
                {team.team_number}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-white">{team.team_name}</h3>
                {team.city && (
                  <span className="text-xs text-slate-400 font-medium">
                    • {team.city}, {team.state_prov}
                  </span>
                )}
              </div>
              <span className="text-xs text-indigo-400 font-medium">
                {team.matches_scouted} match{team.matches_scouted === 1 ? '' : 'es'} scouted • Style: {team.dominant_playstyle}
              </span>
            </div>
          </div>

          <button
            id="close-team-detail-modal-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content - Scrollable */}
        <div className="p-5 overflow-y-auto space-y-5">
          
          {/* Top High-level Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Overall Rating</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black font-mono text-emerald-400">{team.avg_overall_rating}</span>
                <span className="text-[11px] font-mono text-slate-500">/ 100</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Avg Fuel / Match</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black font-mono text-white">{team.avg_total_fuel}</span>
                <span className="text-[10px] font-mono text-slate-400">({team.total_fuel_scored} tot)</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Driver Skill</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black font-mono text-amber-400">{team.avg_driver_skill}</span>
                <span className="text-[11px] font-mono text-slate-500">/ 5.0</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Teleop Climb %</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black font-mono text-indigo-400">{team.teleop_climb_rate}%</span>
              </div>
            </div>
          </div>

          {/* Detailed Autonomous & Consistency Breakdown */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <h4 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
              Capabilities & Consistency
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Auto Fuel Avg:</span>
                <span className="text-white font-bold font-mono">{team.avg_auto_fuel} pcs</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Auto Move Rate:</span>
                <span className="text-emerald-400 font-bold font-mono">{team.auto_move_rate}%</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Ground Pickup:</span>
                <span className="text-white font-bold font-mono">{team.ground_pickup_rate}%</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Breakdowns:</span>
                <span className={team.disabled_count > 0 ? 'text-rose-400 font-bold font-mono' : 'text-slate-300 font-mono'}>
                  {team.disabled_count} match{team.disabled_count === 1 ? '' : 'es'}
                </span>
              </div>
            </div>
          </div>

          {/* Match Scouting Logs */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                Match Records ({team.records.length})
              </h4>
            </div>

            {team.records.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-950/80 border border-slate-800 text-center text-xs text-slate-500">
                No scouting records for this team yet.
              </div>
            ) : (
              <div className="space-y-2">
                {team.records.map((rec, idx) => (
                  <div 
                    key={rec.id || idx}
                    className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          {rec.match_number}
                        </span>
                        {rec.alliance_station && (
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            rec.alliance_color === 'red' ? 'bg-rose-950/80 text-rose-300 border border-rose-800/60' : 'bg-blue-950/80 text-blue-300 border border-blue-800/60'
                          }`}>
                            {rec.alliance_station}
                          </span>
                        )}
                        <span className="text-slate-400 font-mono">
                          Rating: <strong className="text-emerald-400">{rec.overall_rating}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-amber-400 text-xs font-bold">
                        <span>★ {rec.driver_skill}</span>
                        <span className="text-slate-600">•</span>
                        <span className="text-slate-400 text-[11px] font-normal">Def {rec.defense_rating}</span>
                      </div>
                    </div>

                    {/* Stats pill row */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span>Auto Fuel: <strong className="text-white font-mono">{rec.auto_fuel_scored}</strong></span>
                      <span>•</span>
                      <span>Teleop Fuel: <strong className="text-white font-mono">{rec.teleop_fuel_scored}</strong></span>
                      <span>•</span>
                      <span>Climb: <strong className={rec.teleop_climbed ? 'text-emerald-400' : 'text-slate-500'}>{rec.teleop_climbed ? 'YES' : 'NO'}</strong></span>
                      <span>•</span>
                      <span>Style: <strong className="text-slate-200">{rec.playstyle}</strong></span>
                      {rec.is_disabled && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-400 font-bold text-[10px] border border-rose-800/50">
                          ⚠️ DISABLED
                        </span>
                      )}
                    </div>

                    {rec.comments && (
                      <p className="text-xs text-slate-300 italic bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                        "{rec.comments}"
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                      <span>Scouter: {rec.scouted_by || 'Anonymous'}</span>
                      <span className="font-mono">{new Date(rec.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-end gap-2.5">
          {onAddToPicklist && (
            <button
              id="add-team-to-picklist-btn"
              onClick={() => {
                onAddToPicklist(team.team_number);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors border border-slate-700"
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
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition-colors shadow-sm"
            >
              Scout This Team
            </button>
          )}
        </div>

      </div>
    </div>
  );
};

