import React, { useState, useMemo } from 'react';
import { StrategyBoardDoc } from '../../types';
import { 
  X, 
  Search, 
  FolderArchive, 
  Clock, 
  Trash2, 
  Check, 
  Users,
  Layers,
  Sparkles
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
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-[#1F2522] dark:text-[#E7ECE9]">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between bg-[#F7F6F2] dark:bg-[#141816]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/20">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-2">
                Alliance Strategy & Playbook Archive
                <span className="text-xs px-2 py-0.5 rounded-full bg-white dark:bg-[#1E2422] text-[#68736D] dark:text-[#8D9891] font-bold border border-[#E3E4DF] dark:border-[#29312E]">
                  {savedBoards.length} Saved Playbooks
                </span>
              </h2>
              <p className="text-xs text-[#68736D] dark:text-[#8D9891]">
                Recall and load saved match plans, whiteboard diagrams, and autonomous routines for your qualification matches
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E3E4DF] dark:hover:bg-[#29312E] text-[#68736D] hover:text-[#1F2522] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="p-3 sm:p-4 border-b border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] flex flex-wrap items-center gap-2.5">
          
          {/* Team Search */}
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-4 h-4 text-[#68736D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
              placeholder="Search by Team # (e.g. 7503)..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] placeholder-[#68736D] outline-none focus:border-[#174A3A]"
            />
            {teamSearch && (
              <button
                onClick={() => setTeamSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#68736D] hover:text-[#1F2522] text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Match Search */}
          <div className="relative w-36">
            <input
              type="text"
              value={matchSearch}
              onChange={(e) => setMatchSearch(e.target.value)}
              placeholder="Match (e.g. Qual 3)..."
              className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] placeholder-[#68736D] outline-none focus:border-[#174A3A]"
            />
          </div>

          {/* Phase Filter */}
          <div className="flex items-center rounded-lg bg-[#F7F6F2] dark:bg-[#141816] p-1 border border-[#E3E4DF] dark:border-[#29312E] text-xs">
            {(['all', 'auto', 'teleop', 'endgame'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPhaseFilter(p)}
                className={`px-2.5 py-1 rounded-md font-bold capitalize transition cursor-pointer ${
                  phaseFilter === p
                    ? 'bg-[#174A3A] text-white shadow-xs'
                    : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
                }`}
              >
                {p === 'all' ? 'All' : p}
              </button>
            ))}
          </div>

        </div>

        {/* Playbook Cards List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F7F6F2] dark:bg-[#141816]">
          {filteredBoards.length === 0 ? (
            <div className="text-center py-12 text-[#68736D] flex flex-col items-center gap-2">
              <FolderArchive className="w-8 h-8 opacity-40 text-[#174A3A]" />
              <p className="text-sm font-bold text-[#1F2522] dark:text-[#E7ECE9]">No saved playbooks found</p>
              <p className="text-xs">Draw your match plan on the whiteboard and click "Save Playbook" to store it here.</p>
            </div>
          ) : (
            filteredBoards.map((board) => (
              <div
                key={board.id}
                className="rounded-xl p-4 bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#174A3A]/40 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded text-xs font-black bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/20">
                      {board.match_number}
                    </span>
                    <span className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                      {board.title}
                    </span>
                    <span className={`px-2 py-0.2 rounded text-[10px] font-bold border ${
                      board.alliance_color === 'red'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-sky-50 text-sky-700 border-sky-200'
                    }`}>
                      {board.alliance_color.toUpperCase()} ALLIANCE
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[#68736D] flex-wrap">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      Our: {board.our_driver_stations?.map(s => s.team_number).join(', ') || 'N/A'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5" />
                      {board.strokes?.length || 0} paths • {board.waypoints?.length || 0} waypoints
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(board.updated_at).toLocaleDateString()} {new Date(board.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {board.custom_notes && (
                    <p className="text-xs text-[#68736D] dark:text-[#8D9891] line-clamp-1 italic">
                      "{board.custom_notes}"
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => {
                      onLoadBoard(board);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white font-bold text-xs shadow-xs transition cursor-pointer"
                  >
                    Load Playbook
                  </button>
                  <button
                    onClick={() => onDeleteBoard(board.id)}
                    className="p-1.5 rounded-lg text-[#68736D] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                    title="Delete saved playbook"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

      </div>
    </div>
  );
};
