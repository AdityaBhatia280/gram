import React from 'react';
import { X } from 'lucide-react';
import { TeamAggregatedStats } from '../types';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div 
        id="team-detail-modal"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shadow-xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between bg-[#F7F6F2] dark:bg-[#1E2422]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] flex items-center justify-center font-mono font-semibold text-sm">
              {team.team_number}
            </div>
            <div>
              <div className="flex items-center gap-2">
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
          
          {/* Top Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
              <span className="text-[10px] text-[#68736D] uppercase font-mono tracking-wider block">Rating</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-semibold font-mono text-[#174A3A] dark:text-[#A8C7B8]">{team.avg_overall_rating}</span>
                <span className="text-[11px] font-mono text-[#68736D]">/ 100</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
              <span className="text-[10px] text-[#68736D] uppercase font-mono tracking-wider block">Avg Fuel / Match</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">{team.avg_total_fuel}</span>
                <span className="text-[10px] font-mono text-[#68736D]">({team.total_fuel_scored} tot)</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
              <span className="text-[10px] text-[#68736D] uppercase font-mono tracking-wider block">Driver Skill</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">{team.avg_driver_skill}</span>
                <span className="text-[11px] font-mono text-[#68736D]">/ 5.0</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
              <span className="text-[10px] text-[#68736D] uppercase font-mono tracking-wider block">Teleop Climb %</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-semibold font-mono text-[#174A3A] dark:text-[#A8C7B8]">{team.teleop_climb_rate}%</span>
              </div>
            </div>
          </div>

          {/* Capabilities Breakdown */}
          <div className="p-3.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5">
            <h4 className="text-xs font-mono font-medium tracking-wider uppercase text-[#68736D]">
              Capabilities & Consistency
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[#68736D] block text-[11px]">Auto Fuel Avg:</span>
                <span className="text-[#1F2522] dark:text-[#E7ECE9] font-medium font-mono">{team.avg_auto_fuel} pcs</span>
              </div>
              <div>
                <span className="text-[#68736D] block text-[11px]">Auto Move Rate:</span>
                <span className="text-[#174A3A] dark:text-[#A8C7B8] font-medium font-mono">{team.auto_move_rate}%</span>
              </div>
              <div>
                <span className="text-[#68736D] block text-[11px]">Ground Pickup:</span>
                <span className="text-[#1F2522] dark:text-[#E7ECE9] font-medium font-mono">{team.ground_pickup_rate}%</span>
              </div>
              <div>
                <span className="text-[#68736D] block text-[11px]">Breakdowns:</span>
                <span className={team.disabled_count > 0 ? 'text-rose-600 font-medium font-mono' : 'text-[#68736D] font-mono'}>
                  {team.disabled_count} match{team.disabled_count === 1 ? '' : 'es'}
                </span>
              </div>
            </div>
          </div>

          {/* Match Logs */}
          <div className="space-y-2">
            <h4 className="text-xs font-mono font-medium tracking-wider uppercase text-[#68736D]">
              Scouted Match Records ({team.records.length})
            </h4>

            {team.records.length === 0 ? (
              <div className="p-5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-center text-xs text-[#68736D] font-mono">
                No scouting records for this team yet.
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
                        {rec.alliance_station && (
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-medium ${
                            rec.alliance_color === 'red' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {rec.alliance_station}
                          </span>
                        )}
                        <span className="text-[#68736D] font-mono">
                          Score: <strong className="text-[#1F2522] dark:text-[#E7ECE9] font-medium">{rec.overall_rating}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-mono">
                        <span className="text-[#1F2522] dark:text-[#E7ECE9]">★ {rec.driver_skill}</span>
                        <span className="text-[#68736D]">•</span>
                        <span className="text-[#68736D]">Def {rec.defense_rating}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#68736D]">
                      <span>Auto Fuel: <strong className="text-[#1F2522] dark:text-[#E7ECE9] font-mono font-medium">{rec.auto_fuel_scored}</strong></span>
                      <span>•</span>
                      <span>Teleop Fuel: <strong className="text-[#1F2522] dark:text-[#E7ECE9] font-mono font-medium">{rec.teleop_fuel_scored}</strong></span>
                      <span>•</span>
                      <span>Climb: <strong className="font-mono font-medium">{rec.teleop_climbed ? 'YES' : 'NO'}</strong></span>
                      <span>•</span>
                      <span>Style: {rec.playstyle}</span>
                      {rec.is_disabled && (
                        <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 text-[10px] font-mono">
                          DISABLED
                        </span>
                      )}
                    </div>

                    {rec.comments && (
                      <p className="text-xs text-[#1F2522] dark:text-[#E7ECE9] italic bg-white dark:bg-[#181D1B] p-2 rounded border border-[#E3E4DF] dark:border-[#29312E]">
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
