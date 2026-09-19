import React, { useState, useMemo } from 'react';
import { StrategyBoardDoc } from '../../types';
import { 
  X, 
  Search, 
  FolderArchive, 
  Bot, 
  Clock, 
  Calendar, 
  Trash2, 
  ArrowRight, 
  Layers, 
  Download, 
  Filter,
  CheckCircle2,
  Users
} from 'lucide-react';

interface PlaybookArchiveModalProps {
  isOpen: boolean;
  eventKey: string;
  savedBoards: StrategyBoardDoc[];
  onClose: () => void;
  onLoadBoard: (board: StrategyBoardDoc) => void;
  onDeleteBoard: (boardId: string) => void;
}

export const PlaybookArchiveModal: React.FC<PlaybookArchiveModalProps> = ({
  isOpen,
  eventKey,
  savedBoards,
  onClose,
  onLoadBoard,
  onDeleteBoard
}) => {
  const [teamSearch, setTeamSearch] = useState('');
  const [matchSearch, setMatchSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<'all' | 'auto' | 'teleop' | 'endgame'>('all');

  const filteredBoards = useMemo(() => {
    return savedBoards.filter(board => {
      // 1. Team search
      if (teamSearch.trim()) {
        const query = teamSearch.trim().toLowerCase();
        const hasTeam = board.teams_involved?.some(t => t.toLowerCase().includes(query)) ||
          board.our_driver_stations?.some(s => s.team_number.toLowerCase().includes(query)) ||
          board.opposing_driver_stations?.some(s => s.team_number.toLowerCase().includes(query)) ||
          board.title.toLowerCase().includes(query);
        if (!hasTeam) return false;
      }

      // 2. Match search
      if (matchSearch.trim()) {
        const query = matchSearch.trim().toLowerCase();
        if (!board.match_number.toLowerCase().includes(query)) {
          return false;
        }
      }

      // 3. Phase filter
      if (phaseFilter !== 'all' && board.phase !== phaseFilter && board.phase !== 'all') {
        return false;
      }

      return true;
    });
  }, [savedBoards, teamSearch, matchSearch, phaseFilter]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                Alliance Strategy & Team Playbook Archive
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-bold border border-slate-700">
                  {savedBoards.length} Saved Plans
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Browse, search, and recall past auto routines & strategies for upcoming alliance partners or opponents
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex flex-wrap items-center gap-3">
          
          {/* Team Search */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
              placeholder="Search by Team # (e.g. 9182, 7503)..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 outline-none focus:border-amber-500"
            />
            {teamSearch && (
              <button
                onClick={() => setTeamSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Match Search */}
          <div className="relative w-40">
            <input
              type="text"
              value={matchSearch}
              onChange={(e) => setMatchSearch(e.target.value)}
              placeholder="Match # (e.g. Q14)..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 outline-none focus:border-amber-500"
            />
          </div>

          {/* Phase Filter Segment */}
          <div className="flex items-center rounded-xl bg-slate-950 p-1 border border-slate-800 text-xs">
            {(['all', 'auto', 'teleop', 'endgame'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPhaseFilter(p)}
                className={`px-3 py-1 rounded-lg font-bold capitalize transition ${
                  phaseFilter === p
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

        </div>

        {/* Playbook Cards List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {filteredBoards.length === 0 ? (
            <div className="text-center py-12 text-slate-500 flex flex-col items-center gap-2">
              <FolderArchive className="w-10 h-10 opacity-40 text-amber-500" />
              <p className="text-sm font-bold text-slate-400">No strategy playbooks found</p>
              <p className="text-xs text-slate-500 max-w-sm">
                Draw routes on the whiteboard and click "Save Playbook" to archive strategies for future matches!
              </p>
            </div>
          ) : (
            filteredBoards.map((board) => {
              const dateStr = new Date(board.updated_at).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              });

              return (
                <div
                  key={board.id}
                  className="rounded-xl p-4 bg-slate-950 border border-slate-800 hover:border-slate-700 transition flex flex-col gap-3 group shadow-md"
                >
                  {/* Top Row: Title, Match #, Phase, Alliance */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${
                        board.alliance_color === 'red' ? 'bg-red-500' : 'bg-blue-500'
                      }`} />
                      <h3 className="text-sm font-extrabold text-white">
                        {board.title}
                      </h3>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold text-xs border border-slate-700">
                        {board.match_number}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 font-bold text-[10px] uppercase border border-amber-500/30">
                        {board.phase} Phase
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{dateStr}</span>
                    </div>
                  </div>

                  {/* Driver Stations Strip */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-400 font-semibold flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-amber-400" />
                      Alliance:
                    </span>
                    {board.our_driver_stations?.map((s, idx) => (
                      <span 
                        key={idx}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 font-bold flex items-center gap-1"
                      >
                        <span 
                          className="w-2 h-2 rounded-full" 
                          style={{ backgroundColor: s.color }} 
                        />
                        <span>DS{idx + 1}: Team {s.team_number}</span>
                      </span>
                    ))}
                  </div>

                  {/* AI Autos Preview if available */}
                  {board.ai_analysis && board.ai_analysis.autoClassification && (
                    <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800/90 text-xs flex flex-col gap-1.5">
                      <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                        <Bot className="w-3 h-3 text-amber-400" />
                        AI Identified Autos & Strategies:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {board.ai_analysis.autoClassification.map((auto, i) => (
                          <div 
                            key={i} 
                            className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] text-slate-300 flex items-center gap-1"
                          >
                            <strong className="text-amber-300">{auto.station}:</strong>
                            <span>{auto.routineName}</span>
                            <span className="text-emerald-400 font-bold">(+{auto.expectedPoints} pts)</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Strategy Notes if any */}
                  {board.custom_notes && (
                    <p className="text-xs text-slate-400 italic line-clamp-2">
                      "{board.custom_notes}"
                    </p>
                  )}

                  {/* Footer Stats & Actions */}
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>{board.strokes?.length || 0} Strokes</span>
                      <span>•</span>
                      <span>{board.waypoints?.length || 0} Waypoints</span>
                      <span>•</span>
                      <span>{board.tokens?.length || 0} Robot Marks</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onDeleteBoard(board.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition"
                        title="Delete this playbook"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => {
                          onLoadBoard(board);
                          onClose();
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition cursor-pointer shadow"
                      >
                        <span>Load onto Whiteboard</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
          <span>Viewing playbooks for event <strong className="text-amber-400">{eventKey.toUpperCase()}</strong></span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
