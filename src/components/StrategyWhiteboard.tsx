import React, { useState, useEffect, useMemo } from 'react';
import { 
  AppUser, 
  TeamAggregatedStats, 
  TBAMatch, 
  StatboticsEventPayload, 
  DriverStationInfo, 
  RobotStationKey, 
  StrategyPhase, 
  WhiteboardStroke, 
  StrategyWaypoint, 
  PlacedRobotToken, 
  StrategyAnnotation, 
  StrategyBoardDoc, 
  AIStrategyAnalysis 
} from '../types';
import { 
  FieldCanvas 
} from './strategy/FieldCanvas';
import { 
  DriverStationHeader 
} from './strategy/DriverStationHeader';
import { 
  AIStrategyPanel 
} from './strategy/AIStrategyPanel';
import { 
  PlaybookArchiveModal 
} from './strategy/PlaybookArchiveModal';
import { 
  subscribeToEventStrategyBoards, 
  saveStrategyBoard, 
  deleteStrategyBoard 
} from '../lib/strategyStore';
import { 
  Pencil, 
  ArrowRight, 
  MoreHorizontal, 
  CircleDot, 
  Bot, 
  Type, 
  Eraser, 
  Undo2, 
  Redo2, 
  Trash2, 
  Save, 
  FolderArchive, 
  Download, 
  Sparkles, 
  Check, 
  Layers,
  HelpCircle,
  Share2
} from 'lucide-react';

interface StrategyWhiteboardProps {
  currentUser: AppUser | null;
  activeEventKey: string;
  matches: TBAMatch[];
  teamsData: TeamAggregatedStats[];
  statboticsData?: StatboticsEventPayload | null;
}

export const StrategyWhiteboard: React.FC<StrategyWhiteboardProps> = ({
  currentUser,
  activeEventKey,
  matches,
  teamsData,
  statboticsData
}) => {
  // 1. Match & Alliance Context
  const [selectedMatch, setSelectedMatch] = useState<string>('Qual 1');
  const [allianceColor, setAllianceColor] = useState<'red' | 'blue'>('red');
  const [activePhase, setActivePhase] = useState<StrategyPhase>('auto');
  const [activeStation, setActiveStation] = useState<RobotStationKey>('DS1');

  // 2. Whiteboard Drawing State
  const [activeTool, setActiveTool] = useState<'pen' | 'arrow' | 'dotted' | 'waypoint' | 'token' | 'text' | 'eraser'>('pen');
  const [activeColor, setActiveColor] = useState<string>('#ef4444');
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [strokes, setStrokes] = useState<WhiteboardStroke[]>([]);
  const [waypoints, setWaypoints] = useState<StrategyWaypoint[]>([]);
  const [tokens, setTokens] = useState<PlacedRobotToken[]>([]);
  const [annotations, setAnnotations] = useState<StrategyAnnotation[]>([]);
  const [customNotes, setCustomNotes] = useState<string>('');
  const [boardTitle, setBoardTitle] = useState<string>('');
  const [currentBoardId, setCurrentBoardId] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AIStrategyAnalysis | undefined>(undefined);

  // Undo / Redo history stacks
  const [history, setHistory] = useState<Array<{
    strokes: WhiteboardStroke[];
    waypoints: StrategyWaypoint[];
    tokens: PlacedRobotToken[];
    annotations: StrategyAnnotation[];
  }>>([]);
  const [futureHistory, setFutureHistory] = useState<Array<{
    strokes: WhiteboardStroke[];
    waypoints: StrategyWaypoint[];
    tokens: PlacedRobotToken[];
    annotations: StrategyAnnotation[];
  }>>([]);

  // 3. Playbook Archive & Modal State
  const [savedBoards, setSavedBoards] = useState<StrategyBoardDoc[]>([]);
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  // Subscribe to real-time strategy boards in Firestore
  useEffect(() => {
    const unsub = subscribeToEventStrategyBoards(activeEventKey, (boards) => {
      setSavedBoards(boards);
    });
    return () => unsub();
  }, [activeEventKey]);

  // Derive active match teams from TBA matches
  const currentTBAMatch = useMemo(() => {
    if (!matches || matches.length === 0) return null;
    const cleanMatch = selectedMatch.toLowerCase().trim();
    return matches.find(m => {
      const qmLabel = `qual ${m.match_number}`.toLowerCase();
      const sfLabel = `semi-final ${m.set_number}-${m.match_number}`.toLowerCase();
      const playoffLabel = `playoff ${m.match_number}`.toLowerCase();
      return cleanMatch === qmLabel || cleanMatch === sfLabel || cleanMatch === playoffLabel;
    });
  }, [matches, selectedMatch]);

  // Auto-detect if 7503 is in the match and set alliance color accordingly
  useEffect(() => {
    if (currentTBAMatch) {
      const redKeys = currentTBAMatch.alliances.red.team_keys || [];
      const blueKeys = currentTBAMatch.alliances.blue.team_keys || [];
      if (redKeys.some(k => k.includes('7503'))) {
        setAllianceColor('red');
      } else if (blueKeys.some(k => k.includes('7503'))) {
        setAllianceColor('blue');
      }
    }
  }, [currentTBAMatch]);

  // Build Driver Station Data for Our Alliance
  const [ourStations, setOurStations] = useState<DriverStationInfo[]>([
    { station: 'DS1', team_number: '7503', nickname: 'Radicubs', color: '#ef4444' },
    { station: 'DS2', team_number: '9182', nickname: 'Alliance 2', color: '#f59e0b' },
    { station: 'DS3', team_number: '6369', nickname: 'Alliance 3', color: '#a855f7' }
  ]);

  // Build Driver Station Data for Opposing Alliance
  const [opposingStations, setOpposingStations] = useState<DriverStationInfo[]>([
    { station: 'DS1', team_number: '254', nickname: 'The Cheesy Poofs', color: '#38bdf8' },
    { station: 'DS2', team_number: '1678', nickname: 'Citrus Circuits', color: '#6366f1' },
    { station: 'DS3', team_number: '118', nickname: 'Robonauts', color: '#10b981' }
  ]);

  // Sync driver stations with TBA match data and Statbotics EPAs
  useEffect(() => {
    if (currentTBAMatch) {
      const ourKeys = allianceColor === 'red' 
        ? currentTBAMatch.alliances.red.team_keys 
        : currentTBAMatch.alliances.blue.team_keys;
      const oppKeys = allianceColor === 'red' 
        ? currentTBAMatch.alliances.blue.team_keys 
        : currentTBAMatch.alliances.red.team_keys;

      const colors = allianceColor === 'red'
        ? ['#ef4444', '#f59e0b', '#a855f7']
        : ['#38bdf8', '#6366f1', '#10b981'];

      const oppColors = allianceColor === 'red'
        ? ['#38bdf8', '#6366f1', '#10b981']
        : ['#ef4444', '#f59e0b', '#a855f7'];

      const newOurStations: DriverStationInfo[] = ourKeys.map((key, idx) => {
        const teamNum = key.replace('frc', '');
        const scouted = teamsData?.find(t => t.team_number === teamNum);
        const epaData = statboticsData?.teamEvents?.find(te => te.team.toString() === teamNum);

        return {
          station: `DS${idx + 1}` as any,
          team_number: teamNum,
          nickname: epaData?.team_name || scouted?.scouting_data?.[0]?.comments || `Team ${teamNum}`,
          color: colors[idx] || '#ef4444',
          epa_total: epaData?.epa?.total_points?.mean ?? scouted?.stats?.avg_overall_rating ?? undefined,
          epa_auto: epaData?.epa?.breakdown?.auto_points ?? undefined,
          epa_teleop: epaData?.epa?.breakdown?.teleop_points ?? undefined,
          epa_endgame: epaData?.epa?.breakdown?.endgame_points ?? undefined,
          playstyle: scouted?.stats?.playstyle_summary ?? undefined
        };
      });

      const newOppStations: DriverStationInfo[] = oppKeys.map((key, idx) => {
        const teamNum = key.replace('frc', '');
        const scouted = teamsData?.find(t => t.team_number === teamNum);
        const epaData = statboticsData?.teamEvents?.find(te => te.team.toString() === teamNum);

        return {
          station: `DS${idx + 1}` as any,
          team_number: teamNum,
          nickname: epaData?.team_name || `Team ${teamNum}`,
          color: oppColors[idx] || '#38bdf8',
          epa_total: epaData?.epa?.total_points?.mean ?? scouted?.stats?.avg_overall_rating ?? undefined,
          epa_auto: epaData?.epa?.breakdown?.auto_points ?? undefined,
          epa_teleop: epaData?.epa?.breakdown?.teleop_points ?? undefined,
          epa_endgame: epaData?.epa?.breakdown?.endgame_points ?? undefined
        };
      });

      setOurStations(newOurStations);
      setOpposingStations(newOppStations);
    }
  }, [currentTBAMatch, allianceColor, teamsData, statboticsData]);

  // Update active color when active station changes
  const handleSelectStation = (station: RobotStationKey) => {
    setActiveStation(station);
    if (station === 'DS1') setActiveColor(ourStations[0]?.color || '#ef4444');
    else if (station === 'DS2') setActiveColor(ourStations[1]?.color || '#f59e0b');
    else if (station === 'DS3') setActiveColor(ourStations[2]?.color || '#a855f7');
    else if (station === 'OPP1') setActiveColor('#38bdf8');
    else if (station === 'OPP2') setActiveColor('#6366f1');
    else if (station === 'OPP3') setActiveColor('#10b981');
    else setActiveColor('#fbbf24');
  };

  // Swap Stations (e.g. DS1 <-> DS2)
  const handleSwapStations = (stationA: 'DS1' | 'DS2' | 'DS3', stationB: 'DS1' | 'DS2' | 'DS3') => {
    const idxA = parseInt(stationA.replace('DS', '')) - 1;
    const idxB = parseInt(stationB.replace('DS', '')) - 1;

    setOurStations(prev => {
      const next = [...prev];
      const temp = { ...next[idxA] };
      next[idxA] = { ...next[idxB], station: stationA, color: temp.color };
      next[idxB] = { ...temp, station: stationB, color: next[idxB].color };
      return next;
    });
  };

  // Save current whiteboard state to history for Undo
  const saveStateToHistory = () => {
    setHistory(prev => [
      ...prev.slice(-20), // Max 20 history states
      { strokes, waypoints, tokens, annotations }
    ]);
    setFutureHistory([]);
  };

  const handleStrokesChange = (newStrokes: WhiteboardStroke[]) => {
    saveStateToHistory();
    setStrokes(newStrokes);
  };

  const handleWaypointsChange = (newWaypoints: StrategyWaypoint[]) => {
    saveStateToHistory();
    setWaypoints(newWaypoints);
  };

  const handleTokensChange = (newTokens: PlacedRobotToken[]) => {
    saveStateToHistory();
    setTokens(newTokens);
  };

  const handleAnnotationsChange = (newAnnotations: StrategyAnnotation[]) => {
    saveStateToHistory();
    setAnnotations(newAnnotations);
  };

  // Undo & Redo Handlers
  const handleUndo = () => {
    if (history.length === 0) return;
    const prevState = history[history.length - 1];
    setFutureHistory(prev => [{ strokes, waypoints, tokens, annotations }, ...prev]);
    setHistory(prev => prev.slice(0, prev.length - 1));
    setStrokes(prevState.strokes);
    setWaypoints(prevState.waypoints);
    setTokens(prevState.tokens);
    setAnnotations(prevState.annotations);
  };

  const handleRedo = () => {
    if (futureHistory.length === 0) return;
    const nextState = futureHistory[0];
    setHistory(prev => [...prev, { strokes, waypoints, tokens, annotations }]);
    setFutureHistory(prev => prev.slice(1));
    setStrokes(nextState.strokes);
    setWaypoints(nextState.waypoints);
    setTokens(nextState.tokens);
    setAnnotations(nextState.annotations);
  };

  // Clear Canvas
  const handleClearCanvas = () => {
    if (window.confirm('Clear all drawings, waypoints, and tokens from this board?')) {
      saveStateToHistory();
      setStrokes([]);
      setWaypoints([]);
      setTokens([]);
      setAnnotations([]);
      setAiAnalysis(undefined);
    }
  };

  // Save Strategy Playbook to Firestore
  const handleSavePlaybook = async () => {
    setSaveStatus('saving');
    const title = boardTitle.trim() || `${selectedMatch} - ${ourStations.map(s => s.team_number).join('/')} Playbook`;
    const teamsInvolved = [
      ...ourStations.map(s => s.team_number),
      ...opposingStations.map(s => s.team_number)
    ];

    const boardDoc: StrategyBoardDoc = {
      id: currentBoardId || `strat_${activeEventKey}_${Date.now()}`,
      event_key: activeEventKey,
      match_number: selectedMatch,
      title,
      phase: activePhase,
      alliance_color: allianceColor,
      our_driver_stations: ourStations,
      opposing_driver_stations: opposingStations,
      strokes,
      waypoints,
      tokens,
      annotations,
      custom_notes: customNotes,
      ai_analysis: aiAnalysis,
      teams_involved: teamsInvolved,
      updated_at: Date.now(),
      updated_by: currentUser?.uid || 'offline_coach',
      updated_by_name: currentUser?.displayName || currentUser?.email || 'Strategy Coach'
    };

    const savedId = await saveStrategyBoard(boardDoc);
    setCurrentBoardId(savedId);
    setBoardTitle(title);
    setSaveStatus('saved');
    setTimeout(() => setSaveStatus('idle'), 2500);
  };

  // Load Saved Board from Archive
  const handleLoadBoard = (board: StrategyBoardDoc) => {
    setCurrentBoardId(board.id);
    setSelectedMatch(board.match_number);
    setBoardTitle(board.title);
    setActivePhase(board.phase);
    setAllianceColor(board.alliance_color);
    if (board.our_driver_stations) setOurStations(board.our_driver_stations);
    if (board.opposing_driver_stations) setOpposingStations(board.opposing_driver_stations);
    setStrokes(board.strokes || []);
    setWaypoints(board.waypoints || []);
    setTokens(board.tokens || []);
    setAnnotations(board.annotations || []);
    setCustomNotes(board.custom_notes || '');
    setAiAnalysis(board.ai_analysis);
    setHistory([]);
    setFutureHistory([]);
  };

  // Delete Board from Archive
  const handleDeleteBoard = async (boardId: string) => {
    if (window.confirm('Are you sure you want to permanently delete this saved playbook?')) {
      await deleteStrategyBoard(boardId, activeEventKey);
      if (currentBoardId === boardId) {
        setCurrentBoardId(null);
      }
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 pb-12">
      
      {/* 1. Header with Title & Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Layers className="w-5 h-5" />
            </span>
            <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
              Match Strategy & Autonomous Playbook Board
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Interactive REEFSCAPE field whiteboard for pre-match alliance planning, driver station coordination, and AI routine analysis
          </p>
        </div>

        {/* Action Buttons: Save, Archive, Export */}
        <div className="flex items-center gap-2 flex-wrap">
          
          {/* Saved Playbooks Archive Modal Trigger */}
          <button
            onClick={() => setIsArchiveModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 shadow transition"
          >
            <FolderArchive className="w-4 h-4 text-amber-400" />
            <span>Playbook Archive ({savedBoards.length})</span>
          </button>

          {/* Save Playbook Button */}
          <button
            onClick={handleSavePlaybook}
            disabled={saveStatus === 'saving'}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-black text-xs shadow-lg transition-all active:scale-95 ${
              saveStatus === 'saved'
                ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/20'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
            }`}
          >
            {saveStatus === 'saved' ? (
              <>
                <Check className="w-4 h-4" />
                <span>Playbook Saved!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{saveStatus === 'saving' ? 'Saving...' : 'Save Playbook'}</span>
              </>
            )}
          </button>

        </div>
      </div>

      {/* 2. Driver Station Header Bar */}
      <DriverStationHeader
        eventKey={activeEventKey}
        selectedMatch={selectedMatch}
        matches={matches}
        allianceColor={allianceColor}
        ourStations={ourStations}
        opposingStations={opposingStations}
        activeStation={activeStation}
        onMatchChange={(match) => {
          setSelectedMatch(match);
          setCurrentBoardId(null);
        }}
        onAllianceToggle={() => setAllianceColor(prev => prev === 'red' ? 'blue' : 'red')}
        onSelectStation={handleSelectStation}
        onSwapStations={handleSwapStations}
      />

      {/* 3. Phase Selector & Interactive Drawing Toolbar Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-3 shadow-lg">
        
        {/* Phase Tabs (Auto, Teleop, Endgame, All) */}
        <div className="flex items-center rounded-xl bg-slate-950 p-1 border border-slate-800">
          <button
            onClick={() => setActivePhase('auto')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition ${
              activePhase === 'auto'
                ? 'bg-emerald-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🚀 Auto (0:00-0:20)</span>
          </button>

          <button
            onClick={() => setActivePhase('teleop')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition ${
              activePhase === 'teleop'
                ? 'bg-blue-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>⚙️ Teleop (0:20-2:15)</span>
          </button>

          <button
            onClick={() => setActivePhase('endgame')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition ${
              activePhase === 'endgame'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🏆 Endgame (2:15-2:30)</span>
          </button>

          <button
            onClick={() => setActivePhase('all')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition ${
              activePhase === 'all'
                ? 'bg-purple-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🌐 Full Match</span>
          </button>
        </div>

        {/* Drawing Tools Palette */}
        <div className="flex items-center gap-1.5 flex-wrap">
          
          {/* Pen Tool */}
          <button
            onClick={() => setActiveTool('pen')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeTool === 'pen'
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Freehand Route Drawing"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Route</span>
          </button>

          {/* Arrow Tool */}
          <button
            onClick={() => setActiveTool('arrow')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeTool === 'arrow'
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Straight Arrow / Cycle Line"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Arrow</span>
          </button>

          {/* Dotted Tool */}
          <button
            onClick={() => setActiveTool('dotted')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeTool === 'dotted'
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Dotted Shooting / Passing Line"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dotted</span>
          </button>

          {/* Waypoint Tool */}
          <button
            onClick={() => setActiveTool('waypoint')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeTool === 'waypoint'
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Numbered Step Waypoint (1, 2, 3)"
          >
            <CircleDot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Waypoint</span>
          </button>

          {/* Robot Token Tool */}
          <button
            onClick={() => setActiveTool('token')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeTool === 'token'
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Place Robot Position Marker"
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Robot</span>
          </button>

          {/* Text Tool */}
          <button
            onClick={() => setActiveTool('text')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeTool === 'text'
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Add Strategy Text Note"
          >
            <Type className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Text</span>
          </button>

          {/* Eraser Tool */}
          <button
            onClick={() => setActiveTool('eraser')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
              activeTool === 'eraser'
                ? 'bg-rose-500 text-slate-950 border-rose-400 shadow'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Eraser (Click or drag over strokes/waypoints)"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Eraser</span>
          </button>

          <div className="w-[1px] h-6 bg-slate-800 mx-1" />

          {/* Undo / Redo */}
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 transition"
            title="Undo stroke"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleRedo}
            disabled={futureHistory.length === 0}
            className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 transition"
            title="Redo stroke"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {/* Clear Canvas */}
          <button
            onClick={handleClearCanvas}
            className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-rose-400 transition"
            title="Clear all whiteboard items"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

        </div>

      </div>

      {/* 4. The Interactive 2025 REEFSCAPE Field Whiteboard */}
      <div className="relative">
        <FieldCanvas
          phase={activePhase}
          activeStation={activeStation}
          activeColor={activeColor}
          activeTool={activeTool}
          strokeWidth={strokeWidth}
          strokes={strokes}
          waypoints={waypoints}
          tokens={tokens}
          annotations={annotations}
          ourStations={ourStations}
          opposingStations={opposingStations}
          allianceColor={allianceColor}
          onStrokesChange={handleStrokesChange}
          onWaypointsChange={handleWaypointsChange}
          onTokensChange={handleTokensChange}
          onAnnotationsChange={handleAnnotationsChange}
          onSelectStation={handleSelectStation}
        />
      </div>

      {/* 5. Pre-Match Alliance Discussion & Coach Scratchpad */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <span>Alliance Meeting Notes & Coach Scratchpad</span>
          </label>
          <span className="text-[11px] text-slate-500">
            Notes will be fed to Gemini AI for collision & synergy analysis
          </span>
        </div>

        <textarea
          value={customNotes}
          onChange={(e) => setCustomNotes(e.target.value)}
          placeholder="Enter notes from alliance partner discussion (e.g. 'Team 9182 starts left, runs 4-coral auto to Branch A/B. Team 6369 will play center defense and climb Deep Cage. Team 7503 focuses on L4 scoring.')"
          className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-amber-500 min-h-[70px] resize-y"
        />
      </div>

      {/* 6. Gemini AI Strategy & Pathing Analyzer Panel */}
      <AIStrategyPanel
        matchNumber={selectedMatch}
        eventKey={activeEventKey}
        allianceColor={allianceColor}
        phase={activePhase}
        ourStations={ourStations}
        opposingStations={opposingStations}
        strokes={strokes}
        waypoints={waypoints}
        tokens={tokens}
        annotations={annotations}
        customNotes={customNotes}
        savedAnalysis={aiAnalysis}
        onAnalysisGenerated={(analysis) => setAiAnalysis(analysis)}
      />

      {/* 7. Saved Playbook Archive Modal */}
      <PlaybookArchiveModal
        isOpen={isArchiveModalOpen}
        eventKey={activeEventKey}
        savedBoards={savedBoards}
        onClose={() => setIsArchiveModalOpen(false)}
        onLoadBoard={handleLoadBoard}
        onDeleteBoard={handleDeleteBoard}
      />

    </div>
  );
};
