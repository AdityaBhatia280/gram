import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  AppUser, 
  TeamAggregatedStats, 
  TBAMatch, 
  TBATeam,
  StatboticsEventPayload, 
  Match13EventPayload,
  DriverStationInfo, 
  RobotStationKey, 
  StrategyPhase, 
  WhiteboardStroke, 
  StrategyWaypoint, 
  PlacedRobotToken, 
  StrategyAnnotation, 
  StrategyBoardDoc, 
  AIStrategyAnalysis,
  SUPER_ADMIN_EMAIL 
} from '../types';
import { 
  FieldCanvas,
  STRATEGY_COLOR_PALETTE
} from './strategy/FieldCanvas';

// Helper to default place 3 alliance robots in front of driver stations 1, 2, and 3
export const createDefaultAllianceTokens = (
  alliance: 'red' | 'blue',
  stations: DriverStationInfo[]
): PlacedRobotToken[] => {
  const isRed = alliance === 'red';
  return [
    {
      id: 'tok_ds1',
      robotStation: 'DS1',
      team_number: stations[0]?.team_number || '7503',
      // In front of Driver Station 1 (top on red, bottom on blue)
      x: isRed ? 0.16 : 0.84,
      y: isRed ? 0.22 : 0.78,
      phase: 'all',
      color: stations[0]?.color || (isRed ? '#ef4444' : '#38bdf8')
    },
    {
      id: 'tok_ds2',
      robotStation: 'DS2',
      team_number: stations[1]?.team_number || '9182',
      // In front of Driver Station 2 (center)
      x: isRed ? 0.16 : 0.84,
      y: isRed ? 0.42 : 0.55,
      phase: 'all',
      color: stations[1]?.color || (isRed ? '#f59e0b' : '#6366f1')
    },
    {
      id: 'tok_ds3',
      robotStation: 'DS3',
      team_number: stations[2]?.team_number || '6369',
      // In front of Driver Station 3 (bottom on red, top on blue)
      x: isRed ? 0.16 : 0.84,
      y: isRed ? 0.68 : 0.32,
      phase: 'all',
      color: stations[2]?.color || (isRed ? '#a855f7' : '#10b981')
    }
  ];
};
import { 
  DriverStationHeader 
} from './strategy/DriverStationHeader';
import { 
  AIStrategyPanel 
} from './strategy/AIStrategyPanel';
import { 
  OpposingTeamInsights 
} from './strategy/OpposingTeamInsights';
import { 
  PlaybookArchiveModal 
} from './strategy/PlaybookArchiveModal';
import { 
  StrategyAudioRecorder 
} from './strategy/StrategyAudioRecorder';
import { 
  StrategyAudioListModal 
} from './strategy/StrategyAudioListModal';
import { 
  subscribeToEventStrategyBoards, 
  saveStrategyBoard, 
  deleteStrategyBoard 
} from '../lib/strategyStore';
import { 
  getLocalRecordingsForEvent, 
  saveLocalRecordingMetadata 
} from '../lib/audioRecordingStore';
import { StrategyAudioRecording } from '../types';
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
  Check, 
  Layers,
  Mic,
  MicOff,
  Maximize2,
  Minimize2,
  Info,
  HelpCircle,
  FileText,
  Sliders,
  ChevronUp,
  ChevronDown,
  EyeOff,
  Smartphone,
  Tablet,
  Monitor,
  RefreshCw,
  ListMusic
} from 'lucide-react';

interface StrategyWhiteboardProps {
  currentUser: AppUser | null;
  activeEventKey: string;
  matches: TBAMatch[];
  teamsData: TeamAggregatedStats[];
  tbaTeams?: TBATeam[];
  statboticsData?: StatboticsEventPayload | null;
  match13Data?: Match13EventPayload | null;
  match13Disabled?: boolean;
  statboticsDisabled?: boolean;
}

export const StrategyWhiteboard: React.FC<StrategyWhiteboardProps> = ({
  currentUser,
  activeEventKey,
  matches,
  teamsData,
  tbaTeams = [],
  statboticsData,
  match13Data,
  match13Disabled,
  statboticsDisabled = false
}) => {
  // 1. Match & Alliance Context
  // Filter matches to find Team 7503 qualification matches first
  const team7503Matches = useMemo(() => {
    if (!matches || matches.length === 0) return [];
    return matches.filter(m => {
      const redKeys = m.alliances?.red?.team_keys || [];
      const blueKeys = m.alliances?.blue?.team_keys || [];
      return redKeys.some(k => k.includes('7503')) || blueKeys.some(k => k.includes('7503'));
    }).sort((a, b) => {
      if (a.comp_level === 'qm' && b.comp_level === 'qm') {
        return a.match_number - b.match_number;
      }
      return (a.time || 0) - (b.time || 0);
    });
  }, [matches]);

  const defaultMatchLabel = useMemo(() => {
    if (team7503Matches.length > 0) {
      const first = team7503Matches[0];
      return first.comp_level === 'qm' 
        ? `Qual ${first.match_number}` 
        : first.comp_level === 'sf' 
        ? `Semi-Final ${first.set_number}-${first.match_number}` 
        : `Playoff ${first.match_number}`;
    }
    return 'Qual 1';
  }, [team7503Matches]);

  const [selectedMatch, setSelectedMatch] = useState<string>(defaultMatchLabel);
  const [allianceColor, setAllianceColor] = useState<'red' | 'blue'>('red');
  const [activePhase, setActivePhase] = useState<StrategyPhase>('auto');
  const [activeStation, setActiveStation] = useState<RobotStationKey>('DS1');

  // Fullscreen map mode for tablets, phones, and drive team review
  const [isFullscreenMap, setIsFullscreenMap] = useState<boolean>(false);
  const [isFullscreenToolsVisible, setIsFullscreenToolsVisible] = useState<boolean>(false);
  const [screenInfo, setScreenInfo] = useState<{
    width: number;
    height: number;
    isPortrait: boolean;
    deviceType: 'phone' | 'tablet' | 'desktop';
  }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
    isPortrait: typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
    deviceType: 'desktop'
  });

  // Automatically detect screen size and device profile for intelligent responsive field auto-fitting
  useEffect(() => {
    const handleScreenResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isPortrait = h > w;
      let deviceType: 'phone' | 'tablet' | 'desktop' = 'desktop';
      if (w < 640 || (isPortrait && w < 768)) {
        deviceType = 'phone';
      } else if (w <= 1024) {
        deviceType = 'tablet';
      }
      setScreenInfo({ width: w, height: h, isPortrait, deviceType });
    };

    handleScreenResize();
    window.addEventListener('resize', handleScreenResize);
    window.addEventListener('orientationchange', handleScreenResize);
    return () => {
      window.removeEventListener('resize', handleScreenResize);
      window.removeEventListener('orientationchange', handleScreenResize);
    };
  }, []);

  // Keyboard shortcut listener while in fullscreen: Esc to exit, T to toggle tools
  useEffect(() => {
    if (!isFullscreenMap) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreenMap(false);
      } else if (e.key === 't' || e.key === 'T') {
        if (!e.ctrlKey && !e.metaKey) {
          setIsFullscreenToolsVisible(prev => !prev);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenMap]);

  // 2. Whiteboard Drawing State
  const [activeTool, setActiveTool] = useState<'pen' | 'arrow' | 'dotted' | 'waypoint' | 'token' | 'eraser'>('pen');
  const [activeColor, setActiveColor] = useState<string>('#ef4444');
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [strokes, setStrokes] = useState<WhiteboardStroke[]>([]);
  const [waypoints, setWaypoints] = useState<StrategyWaypoint[]>([]);
  const [tokens, setTokens] = useState<PlacedRobotToken[]>(() =>
    createDefaultAllianceTokens('red', [
      { station: 'DS1', team_number: '7503', nickname: 'Radicubs', color: '#ef4444' },
      { station: 'DS2', team_number: '9182', nickname: 'Alliance 2', color: '#f59e0b' },
      { station: 'DS3', team_number: '6369', nickname: 'Alliance 3', color: '#a855f7' }
    ])
  );
  const [annotations, setAnnotations] = useState<StrategyAnnotation[]>([]);
  const [customNotes, setCustomNotes] = useState<string>('');
  const [boardTitle, setBoardTitle] = useState<string>('');
  const [currentBoardId, setCurrentBoardId] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AIStrategyAnalysis | undefined>(undefined);

  // Authority check for editing strategy board
  const canEdit = useMemo(() => {
    if (!currentUser) return false;
    const email = (currentUser.email || '').toLowerCase().trim();
    return (
      email === SUPER_ADMIN_EMAIL.toLowerCase().trim() ||
      currentUser.role === 'captain' ||
      currentUser.role === 'admin' ||
      currentUser.role === 'strategist'
    );
  }, [currentUser]);

  // Voice-to-Text State
  const [isRecordingVoice, setIsRecordingVoice] = useState<boolean>(false);
  const [voiceSupported, setVoiceSupported] = useState<boolean>(true);
  const recognitionRef = useRef<any>(null);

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

  // 4. Strategy Audio Discussions & Playbook Recordings State
  const [recordings, setRecordings] = useState<StrategyAudioRecording[]>([]);
  const [isAudioListModalOpen, setIsAudioListModalOpen] = useState<boolean>(false);

  // Load recordings for event on mount or event switch
  useEffect(() => {
    const local = getLocalRecordingsForEvent(activeEventKey);
    setRecordings(local);
  }, [activeEventKey]);

  // Setup Web Speech API for voice dictation
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceSupported(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const current = event.resultIndex;
        const transcript = event.results[current][0].transcript;
        if (transcript) {
          setCustomNotes(prev => prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsRecordingVoice(false);
      };

      recognition.onend = () => {
        setIsRecordingVoice(false);
      };

      recognitionRef.current = recognition;
    } catch (e) {
      console.warn('Speech recognition setup error:', e);
      setVoiceSupported(false);
    }
  }, []);

  const toggleVoiceRecording = () => {
    if (!recognitionRef.current) return;
    if (isRecordingVoice) {
      recognitionRef.current.stop();
      setIsRecordingVoice(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsRecordingVoice(true);
      } catch (err) {
        console.warn('Could not start speech recognition:', err);
      }
    }
  };

  // Keyboard shortcut: ESC exits full screen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreenMap) {
        setIsFullscreenMap(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenMap]);

  // Subscribe to real-time strategy boards in Firestore
  useEffect(() => {
    const unsub = subscribeToEventStrategyBoards(activeEventKey, (boards) => {
      setSavedBoards(boards);
    });
    return () => unsub();
  }, [activeEventKey]);

  // Derive active match from TBA matches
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

  // Auto-detect whether Team 7503 is Red or Blue alliance in this match and lock alliance
  useEffect(() => {
    if (currentTBAMatch) {
      const redKeys = currentTBAMatch.alliances?.red?.team_keys || [];
      const blueKeys = currentTBAMatch.alliances?.blue?.team_keys || [];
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
        ? (currentTBAMatch.alliances?.red?.team_keys || [])
        : (currentTBAMatch.alliances?.blue?.team_keys || []);
      const oppKeys = allianceColor === 'red' 
        ? (currentTBAMatch.alliances?.blue?.team_keys || [])
        : (currentTBAMatch.alliances?.red?.team_keys || []);

      const colors = allianceColor === 'red'
        ? ['#ef4444', '#f59e0b', '#a855f7']
        : ['#38bdf8', '#6366f1', '#10b981'];

      const oppColors = allianceColor === 'red'
        ? ['#38bdf8', '#6366f1', '#10b981']
        : ['#ef4444', '#f59e0b', '#a855f7'];

      const newOurStations: DriverStationInfo[] = ourKeys.map((key, idx) => {
        const teamNum = key.replace('frc', '');
        const scouted = teamsData?.find(t => t.team_number === teamNum);
        const m13Team = !match13Disabled 
          ? match13Data?.teams?.find(te => String(te.teamNumber ?? (te as any).team_number ?? (te as any).team ?? '') === teamNum) 
          : undefined;
        const epaData = !statboticsDisabled 
          ? statboticsData?.teamEvents?.find(te => String((te as any).team ?? (te as any).team_number ?? '') === teamNum) 
          : undefined;
        const tbaInfo = tbaTeams?.find(t => String(t.team_number) === teamNum || t.key === `frc${teamNum}`);

        const xpTotal = m13Team?.xpMean ?? m13Team?.xpEnd ?? (m13Team as any)?.xp ?? (m13Team as any)?.xp?.total_points?.mean ?? scouted?.match13_xp ?? undefined;
        const xpAuto = m13Team?.xAuto ?? (m13Team as any)?.xp?.breakdown?.auto_points ?? scouted?.match13_auto_xp ?? undefined;
        const xpTele = m13Team?.xTele ?? (m13Team as any)?.xp?.breakdown?.teleop_points ?? scouted?.match13_teleop_xp ?? undefined;
        const xpEnd = m13Team?.xEnd ?? (m13Team as any)?.xp?.breakdown?.endgame_points ?? scouted?.match13_endgame_xp ?? undefined;

        return {
          station: `DS${idx + 1}` as any,
          team_number: teamNum,
          nickname: tbaInfo?.nickname || (m13Team as any)?.team_name || epaData?.team_name || (teamNum === '7503' ? 'Radicubs' : `Team ${teamNum}`),
          name: tbaInfo?.name || tbaInfo?.nickname || (m13Team as any)?.team_name || epaData?.team_name || `Team ${teamNum}`,
          color: colors[idx] || '#ef4444',
          epa_total: epaData?.epa?.total_points?.mean ?? scouted?.avg_overall_rating ?? (scouted as any)?.stats?.avg_overall_rating ?? undefined,
          epa_auto: epaData?.epa?.breakdown?.auto_points ?? undefined,
          epa_teleop: epaData?.epa?.breakdown?.teleop_points ?? undefined,
          epa_endgame: epaData?.epa?.breakdown?.endgame_points ?? undefined,
          xp_total: xpTotal != null && !isNaN(Number(xpTotal)) ? Number(xpTotal) : undefined,
          xp_auto: xpAuto != null && !isNaN(Number(xpAuto)) ? Number(xpAuto) : undefined,
          xp_teleop: xpTele != null && !isNaN(Number(xpTele)) ? Number(xpTele) : undefined,
          xp_endgame: xpEnd != null && !isNaN(Number(xpEnd)) ? Number(xpEnd) : undefined,
          xp_source: m13Team ? 'Match 13 API' : (scouted?.match13_xp ? 'Scouted / Cache' : undefined),
          playstyle: scouted?.dominant_playstyle ?? (scouted as any)?.stats?.playstyle_summary ?? undefined
        };
      });

      const newOppStations: DriverStationInfo[] = oppKeys.map((key, idx) => {
        const teamNum = key.replace('frc', '');
        const scouted = teamsData?.find(t => t.team_number === teamNum);
        const m13Team = !match13Disabled 
          ? match13Data?.teams?.find(te => String(te.teamNumber ?? (te as any).team_number ?? (te as any).team ?? '') === teamNum) 
          : undefined;
        const epaData = !statboticsDisabled 
          ? statboticsData?.teamEvents?.find(te => String((te as any).team ?? (te as any).team_number ?? '') === teamNum) 
          : undefined;
        const tbaInfo = tbaTeams?.find(t => String(t.team_number) === teamNum || t.key === `frc${teamNum}`);

        const xpTotal = m13Team?.xpMean ?? m13Team?.xpEnd ?? (m13Team as any)?.xp ?? (m13Team as any)?.xp?.total_points?.mean ?? scouted?.match13_xp ?? undefined;
        const xpAuto = m13Team?.xAuto ?? (m13Team as any)?.xp?.breakdown?.auto_points ?? scouted?.match13_auto_xp ?? undefined;
        const xpTele = m13Team?.xTele ?? (m13Team as any)?.xp?.breakdown?.teleop_points ?? scouted?.match13_teleop_xp ?? undefined;
        const xpEnd = m13Team?.xEnd ?? (m13Team as any)?.xp?.breakdown?.endgame_points ?? scouted?.match13_endgame_xp ?? undefined;

        return {
          station: `DS${idx + 1}` as any,
          team_number: teamNum,
          nickname: tbaInfo?.nickname || (m13Team as any)?.team_name || epaData?.team_name || `Team ${teamNum}`,
          name: tbaInfo?.name || tbaInfo?.nickname || (m13Team as any)?.team_name || epaData?.team_name || `Team ${teamNum}`,
          color: oppColors[idx] || '#38bdf8',
          epa_total: epaData?.epa?.total_points?.mean ?? scouted?.avg_overall_rating ?? (scouted as any)?.stats?.avg_overall_rating ?? undefined,
          epa_auto: epaData?.epa?.breakdown?.auto_points ?? undefined,
          epa_teleop: epaData?.epa?.breakdown?.teleop_points ?? undefined,
          epa_endgame: epaData?.epa?.breakdown?.endgame_points ?? undefined,
          xp_total: xpTotal != null && !isNaN(Number(xpTotal)) ? Number(xpTotal) : undefined,
          xp_auto: xpAuto != null && !isNaN(Number(xpAuto)) ? Number(xpAuto) : undefined,
          xp_teleop: xpTele != null && !isNaN(Number(xpTele)) ? Number(xpTele) : undefined,
          xp_endgame: xpEnd != null && !isNaN(Number(xpEnd)) ? Number(xpEnd) : undefined,
          xp_source: m13Team ? 'Match 13 API' : (scouted?.match13_xp ? 'Scouted / Cache' : undefined)
        };
      });

      setOurStations(newOurStations);
      setOpposingStations(newOppStations);

      // Keep default placed robots synced with updated driver stations and alliance
      setTokens(prev => {
        if (prev.length === 0) {
          return createDefaultAllianceTokens(allianceColor, newOurStations);
        }
        // If tokens are the standard 3 default station robots, reposition and recolor for this alliance
        const isDefaultTokens = prev.length === 3 && prev.every(t => t.id.startsWith('tok_ds'));
        if (isDefaultTokens) {
          return createDefaultAllianceTokens(allianceColor, newOurStations);
        }
        // Otherwise update team numbers and colors on matching stations
        return prev.map(t => {
          const matchStation = newOurStations.find(s => s.station === t.robotStation);
          if (matchStation) {
            return {
              ...t,
              team_number: matchStation.team_number,
              color: t.color || matchStation.color
            };
          }
          return t;
        });
      });
    }
  }, [currentTBAMatch, allianceColor, teamsData, statboticsData, match13Data, tbaTeams, match13Disabled, statboticsDisabled]);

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

  // Update a driver station's color and whiteboard arrow color when robot token color changes
  const handleUpdateStationColor = (station: RobotStationKey, newColor: string) => {
    setOurStations(prev => prev.map(s => s.station === station ? { ...s, color: newColor } : s));
    setActiveColor(newColor);
  };

  // Reset 3 alliance robots in front of their stations
  const handleResetAllianceRobots = () => {
    saveStateToHistory();
    setTokens(createDefaultAllianceTokens(allianceColor, ourStations));
  };

  // Swap Stations (e.g. DS1 <-> DS2 within our alliance)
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
      ...prev.slice(-20),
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
    if (window.confirm('Clear all drawings, waypoints, and reset 3 alliance robots to driver stations?')) {
      saveStateToHistory();
      setStrokes([]);
      setWaypoints([]);
      setTokens(createDefaultAllianceTokens(allianceColor, ourStations));
      setAnnotations([]);
      setAiAnalysis(undefined);
    }
  };

  // Save Strategy Playbook to Firestore
  const handleSavePlaybook = async () => {
    setSaveStatus('saving');
    const title = boardTitle.trim() || `${selectedMatch} Strategy Plan (${ourStations.map(s => s.team_number).join('/')})`;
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
      recordings: recordings.map(r => ({ ...r, audioBase64: undefined })),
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

  // Auto-load matching board when match or savedBoards change if whiteboard is uninitialized
  useEffect(() => {
    if (!currentBoardId && savedBoards.length > 0) {
      const matchBoard = savedBoards.find(b => b.match_number.toLowerCase().trim() === selectedMatch.toLowerCase().trim());
      if (matchBoard) {
        handleLoadBoard(matchBoard);
      }
    }
  }, [selectedMatch, savedBoards, currentBoardId]);

  // Debounced Auto-Save for Playbooks (Realtime Cloud & Local Storage sync)
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoad = useRef<boolean>(true);

  useEffect(() => {
    // Skip on initial mount
    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }

    // Only auto-save if user has edit rights and there is strategy content
    if (!canEdit) return;
    const hasContent = strokes.length > 0 || waypoints.length > 0 || tokens.length > 0 || annotations.length > 0 || customNotes.trim().length > 0;
    if (!hasContent) return;

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    setSaveStatus('saving');

    autoSaveTimeoutRef.current = setTimeout(async () => {
      try {
        const title = boardTitle.trim() || `${selectedMatch} Strategy Plan (${ourStations.map(s => s.team_number).join('/')})`;
        const teamsInvolved = [
          ...ourStations.map(s => s.team_number),
          ...opposingStations.map(s => s.team_number)
        ];

        const boardDoc: StrategyBoardDoc = {
          id: currentBoardId || `strat_${activeEventKey}_${selectedMatch.toLowerCase().replace(/\s+/g, '_')}`,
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
          recordings: recordings.map(r => ({ ...r, audioBase64: undefined })),
          updated_at: Date.now(),
          updated_by: currentUser?.uid || 'offline_coach',
          updated_by_name: currentUser?.displayName || currentUser?.email || 'Strategy Coach'
        };

        const savedId = await saveStrategyBoard(boardDoc);
        setCurrentBoardId(savedId);
        setBoardTitle(title);
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2500);
      } catch (err) {
        console.warn('Auto-save playbook error:', err);
        setSaveStatus('idle');
      }
    }, 1000);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [strokes, waypoints, tokens, annotations, customNotes, activePhase, allianceColor, ourStations, opposingStations, selectedMatch, recordings, canEdit]);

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
    const loadedTokens = (board.tokens && board.tokens.length > 0)
      ? board.tokens
      : createDefaultAllianceTokens(board.alliance_color, board.our_driver_stations || ourStations);
    setTokens(loadedTokens);
    setAnnotations(board.annotations || []);
    setCustomNotes(board.custom_notes || '');
    setAiAnalysis(board.ai_analysis);
    if (board.recordings && board.recordings.length > 0) {
      setRecordings(prev => {
        const map = new Map<string, StrategyAudioRecording>();
        prev.forEach(r => map.set(r.id, r));
        board.recordings!.forEach(r => map.set(r.id, r));
        return Array.from(map.values());
      });
    }
    setHistory([]);
    setFutureHistory([]);
  };

  // Delete Board from Archive
  const handleDeleteBoard = async (boardId: string) => {
    if (window.confirm('Are you sure you want to delete this saved playbook?')) {
      await deleteStrategyBoard(boardId, activeEventKey);
      if (currentBoardId === boardId) {
        setCurrentBoardId(null);
      }
    }
  };

  // Common Toolbar JSX for normal board view
  const renderToolbar = () => (
    <div className="bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
      
      {/* 1. Clean Phase Tabs (Auto, Teleop, End Game, Full Match) */}
      <div className="flex items-center rounded-lg bg-[#F7F6F2] dark:bg-[#141816] p-1 border border-[#E3E4DF] dark:border-[#29312E]">
        <button
          onClick={() => setActivePhase('auto')}
          className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
            activePhase === 'auto'
              ? 'bg-[#174A3A] text-white shadow-xs'
              : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
          }`}
        >
          Auto
        </button>

        <button
          onClick={() => setActivePhase('teleop')}
          className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
            activePhase === 'teleop'
              ? 'bg-[#174A3A] text-white shadow-xs'
              : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
          }`}
        >
          Teleop
        </button>

        <button
          onClick={() => setActivePhase('endgame')}
          className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
            activePhase === 'endgame'
              ? 'bg-[#174A3A] text-white shadow-xs'
              : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
          }`}
        >
          End Game
        </button>

        <button
          onClick={() => setActivePhase('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
            activePhase === 'all'
              ? 'bg-[#174A3A] text-white shadow-xs'
              : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
          }`}
        >
          Full Match
        </button>
      </div>

      {/* 2. Drawing Tools Palette or Viewer Mode Badge */}
      {canEdit ? (
        <div className="flex items-center gap-1.5 flex-wrap">
          
          {/* Pen / Route Tool */}
          <button
            onClick={() => setActiveTool('pen')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              activeTool === 'pen'
                ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                : 'bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#CBD0CC]'
            }`}
            title="Freehand Route Drawing"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Route</span>
          </button>

          {/* Arrow Tool */}
          <button
            onClick={() => setActiveTool('arrow')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              activeTool === 'arrow'
                ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                : 'bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#CBD0CC]'
            }`}
            title="Straight Arrow / Cycle Line"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Arrow</span>
          </button>

          {/* Dotted Tool */}
          <button
            onClick={() => setActiveTool('dotted')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              activeTool === 'dotted'
                ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                : 'bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#CBD0CC]'
            }`}
            title="Dotted Shooting / Passing Line"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dotted</span>
          </button>

          {/* Waypoint Tool */}
          <button
            onClick={() => setActiveTool('waypoint')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              activeTool === 'waypoint'
                ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                : 'bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#CBD0CC]'
            }`}
            title="Numbered Step Waypoint (1, 2, 3)"
          >
            <CircleDot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Waypoint</span>
          </button>

          {/* Robot Token Tool */}
          <button
            onClick={() => setActiveTool('token')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              activeTool === 'token'
                ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                : 'bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#CBD0CC]'
            }`}
            title="Place Robot Position Marker"
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Robot</span>
          </button>

          {/* Default Place / Reset 3 Alliance Robots */}
          <button
            type="button"
            onClick={handleResetAllianceRobots}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-bold border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] hover:border-[#174A3A] hover:text-[#174A3A] dark:hover:text-[#A8C7B8] transition cursor-pointer"
            title="Default place 3 alliance robots in front of their drive stations"
          >
            <RefreshCw className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
            <span className="hidden md:inline">Reset 3 Robots</span>
          </button>

          {/* Eraser Tool */}
          <button
            onClick={() => setActiveTool('eraser')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              activeTool === 'eraser'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#CBD0CC]'
            }`}
            title="Eraser (Click or drag over strokes/waypoints)"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Eraser</span>
          </button>

          <div className="w-[1px] h-6 bg-[#E3E4DF] dark:bg-[#29312E] mx-1" />

          {/* Arrow / Line Color Palette */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#68736D] dark:text-[#8D9891] hidden lg:inline">
              Arrow Color:
            </span>
            <div className="flex items-center gap-1 p-1 bg-[#F7F6F2] dark:bg-[#141816] rounded-lg border border-[#E3E4DF] dark:border-[#29312E]">
              {STRATEGY_COLOR_PALETTE.slice(0, 8).map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setActiveColor(c.value)}
                  className={`w-4 h-4 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                    activeColor.toLowerCase() === c.value.toLowerCase()
                      ? 'scale-125 ring-2 ring-black/70 dark:ring-white/80 shadow-xs'
                      : 'hover:scale-110 opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.value }}
                  title={`${c.label} (${c.value})`}
                >
                  {activeColor.toLowerCase() === c.value.toLowerCase() && (
                    <Check className="w-2 h-2 text-white stroke-[3]" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="w-[1px] h-6 bg-[#E3E4DF] dark:bg-[#29312E] mx-1" />

          {/* Undo / Redo */}
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className="p-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9] disabled:opacity-30 transition cursor-pointer"
            title="Undo stroke"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleRedo}
            disabled={futureHistory.length === 0}
            className="p-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9] disabled:opacity-30 transition cursor-pointer"
            title="Redo stroke"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {/* Delete / Clear Canvas */}
          <button
            onClick={handleClearCanvas}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer text-xs font-bold"
            title="Delete all whiteboard drawings"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>

          <div className="w-[1px] h-6 bg-[#E3E4DF] dark:bg-[#29312E] mx-1" />

          {/* View Full Screen Toggle Button */}
          <button
            onClick={() => setIsFullscreenMap(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/30 text-xs font-bold hover:bg-[#174A3A] hover:text-white transition cursor-pointer shadow-xs"
            title="View Full Screen for tablet whiteboard drawing"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>View Full Screen</span>
          </button>

        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-md text-xs font-mono font-medium bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30">
            Playbook Viewer (Read-Only)
          </span>
          <button
            onClick={() => setIsFullscreenMap(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/30 text-xs font-bold hover:bg-[#174A3A] hover:text-white transition cursor-pointer shadow-xs"
            title="View Full Screen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>View Full Screen</span>
          </button>
        </div>
      )}

    </div>
  );

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 pb-12 text-[#1F2522] dark:text-[#E7ECE9]">
      
      {/* 1. Header with Title & Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-xl p-4 sm:p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/20">
              <Layers className="w-5 h-5" />
            </span>
            <h1 className="text-base sm:text-lg font-bold text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
              Match Strategy & Autonomous Playbook Board
            </h1>
          </div>
          <p className="text-xs text-[#68736D] dark:text-[#8D9891]">
            Interactive 2026 REBUILT field whiteboard for Team 7503 pre-match alliance planning, driver station coordination, and AI strategy
          </p>
        </div>

        {/* Action Buttons: Save & Archive */}
        <div className="flex items-center gap-2 flex-wrap">
          
          {/* Live Auto-save status feedback */}
          {saveStatus === 'saving' && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-xs font-semibold animate-pulse">
              <RefreshCw className="w-3 h-3 animate-spin" />
              <span>Auto-saving...</span>
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
              <Check className="w-3 h-3" />
              <span>Auto-saved</span>
            </span>
          )}

          {/* Strategy Audio Recordings Modal Trigger */}
          <button
            onClick={() => setIsAudioListModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] hover:bg-[#EDECE6] dark:hover:bg-[#1E2422] text-[#1F2522] dark:text-[#E7ECE9] text-xs font-semibold border border-[#E3E4DF] dark:border-[#29312E] shadow-xs transition cursor-pointer"
            title="Browse recorded audio strategy discussions and AI transcripts"
          >
            <Mic className="w-4 h-4 text-rose-500" />
            <span>Strategy Audio ({recordings.length})</span>
          </button>

          {/* Saved Playbooks Archive Modal Trigger */}
          <button
            onClick={() => setIsArchiveModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#141816] hover:bg-[#EDECE6] dark:hover:bg-[#1E2422] text-[#1F2522] dark:text-[#E7ECE9] text-xs font-semibold border border-[#E3E4DF] dark:border-[#29312E] shadow-xs transition cursor-pointer"
            title="Browse and load saved strategy playbooks from previous matches"
          >
            <FolderArchive className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
            <span>Playbook Archive ({savedBoards.length})</span>
          </button>

          {/* Save Playbook Button (Only for Roles with Edit Permission) */}
          {canEdit && (
            <button
              onClick={handleSavePlaybook}
              disabled={saveStatus === 'saving'}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer ${
                saveStatus === 'saved'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#174A3A] hover:bg-[#133E31] text-white'
              }`}
              title="Save this match's drawings, waypoints, robot tokens, and alliance notes to the cloud"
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
          )}

        </div>
      </div>

      {/* 2. Driver Station Header Bar (Our Alliance Driver Stations) */}
      <DriverStationHeader
        eventKey={activeEventKey}
        selectedMatch={selectedMatch}
        matches={matches}
        allianceColor={allianceColor}
        ourStations={ourStations}
        opposingStations={opposingStations}
        activeStation={activeStation}
        tbaTeams={tbaTeams}
        teamsData={teamsData}
        onMatchChange={(match) => {
          setSelectedMatch(match);
          setCurrentBoardId(null);
        }}
        onSelectStation={handleSelectStation}
        onSwapStations={handleSwapStations}
      />

      {/* 3. Phase Selector & Interactive Drawing Toolbar Strip */}
      {renderToolbar()}

      {/* 4. The Interactive 2026 REBUILT Field Whiteboard */}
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
          tbaTeams={tbaTeams}
          canEdit={canEdit}
          onStrokesChange={handleStrokesChange}
          onWaypointsChange={handleWaypointsChange}
          onTokensChange={handleTokensChange}
          onAnnotationsChange={handleAnnotationsChange}
          onSelectStation={handleSelectStation}
          onChangeActiveColor={setActiveColor}
          onUpdateStationColor={handleUpdateStationColor}
          onSelectTool={setActiveTool}
        />
      </div>

      {/* 5. Opposing Alliance Insights (Positioned Below the Field Canvas) */}
      <OpposingTeamInsights
        opposingStations={opposingStations}
        allianceColor={allianceColor}
        teamsData={teamsData}
        tbaTeams={tbaTeams}
      />

      {/* 6. SIDE-BY-SIDE LAYOUT: Alliance Strategy Notes & Voice Dictation (Left) + AI Strategy Analyzer (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        
        {/* Left Column: Alliance Notes with Voice Dictation */}
        <div className="space-y-4">
          
          {/* Alliance Meeting Notes & Voice Scratchpad Card */}
          <div className="bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-xl p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-2.5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/20">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] uppercase tracking-wide">
                    Alliance Meeting Notes & Voice Scratchpad
                  </h3>
                  <p className="text-[11px] text-[#68736D] dark:text-[#8D9891]">
                    Pre-match partner coordination & notes for AI routine analysis
                  </p>
                </div>
              </div>

              {/* Voice-to-Text Dictation Button */}
              {voiceSupported && canEdit && (
                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer shadow-xs ${
                    isRecordingVoice
                      ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                      : 'bg-[#F7F6F2] dark:bg-[#141816] text-[#1F2522] dark:text-[#E7ECE9] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#174A3A]'
                  }`}
                  title={isRecordingVoice ? "Stop voice dictation" : "Click to dictate notes with your microphone"}
                >
                  {isRecordingVoice ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      <span>Listening...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
                      <span>Voice Notes</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <textarea
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              readOnly={!canEdit}
              placeholder={
                canEdit 
                  ? "Dictate or type notes from alliance discussions (e.g. 'Team 9182 starts left, runs 4-coral auto to Branch A/B. Team 6369 plays center defense and climbs Deep Cage. Team 7503 focuses on L4 scoring.')"
                  : "Strategy playbook notes are read-only for Strategy & Picklist Viewers."
              }
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] placeholder-[#68736D] outline-none focus:border-[#174A3A] min-h-[140px] resize-y disabled:opacity-75"
            />
          </div>

        </div>

        {/* Right Column: Gemini AI Match Strategy & Pathing Analyzer Panel */}
        <div>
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
            recordings={recordings}
            onOpenRecordingsList={() => setIsAudioListModalOpen(true)}
            onAnalysisGenerated={(analysis) => setAiAnalysis(analysis)}
          />
        </div>

      </div>

      {/* 6. Saved Playbook Archive Modal */}
      <PlaybookArchiveModal
        isOpen={isArchiveModalOpen}
        eventKey={activeEventKey}
        savedBoards={savedBoards}
        onClose={() => setIsArchiveModalOpen(false)}
        onLoadBoard={handleLoadBoard}
        onDeleteBoard={handleDeleteBoard}
      />

      {/* 7. Strategy Audio Discussions & Playbook Recordings Modal */}
      <StrategyAudioListModal
        isOpen={isAudioListModalOpen}
        onClose={() => setIsAudioListModalOpen(false)}
        recordings={recordings}
        onRecordingsChange={(updatedRecs) => {
          setRecordings(updatedRecs);
        }}
        currentMatchNumber={selectedMatch}
        eventKey={activeEventKey}
        allianceColor={allianceColor}
        teamsInvolved={[
          ...ourStations.map(s => s.team_number),
          ...opposingStations.map(s => s.team_number)
        ]}
        currentWhiteboardNotes={customNotes}
        onAppendNotesToWhiteboard={(notes) => {
          setCustomNotes(prev => prev ? `${prev.trim()}\n\n${notes}` : notes);
        }}
      />

      {/* 8. Live Strategy Audio Recorder (Bottom Left Floating Button & Recording Console - Fullscreen & Standard) */}
      <StrategyAudioRecorder
        matchNumber={selectedMatch}
        eventKey={activeEventKey}
        allianceColor={allianceColor}
        teamsInvolved={ourStations.map(s => s.team_number)}
        currentNotes={customNotes}
        isFullscreen={isFullscreenMap}
        recordings={recordings}
        onRecordingsChange={(updatedRecs) => {
          setRecordings(updatedRecs);
        }}
        onOpenRecordingsList={() => setIsAudioListModalOpen(true)}
        onAppendNotesToWhiteboard={(notes) => {
          setCustomNotes(prev => prev ? `${prev.trim()}\n\n${notes}` : notes);
        }}
      />

      {/* 7. FULLSCREEN TABLET & PHONE DRAWING OVERLAY (Auto-Fit Screen Engine with Collapsible Floating Controls) */}
      {isFullscreenMap && (
        <div className="fixed inset-0 z-50 bg-[#070908] text-[#E7ECE9] flex flex-col w-screen h-screen overflow-hidden select-none animate-in fade-in duration-150">
          
          {/* Top Subtle Info Overlay (Station / Auto-Fit Status) */}
          <div className="absolute top-2 left-3 right-3 z-30 flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto bg-[#111614]/80 backdrop-blur-md border border-[#29312E] px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#8D9891] shadow-lg">
              {screenInfo.deviceType === 'phone' ? (
                <Smartphone className="w-3.5 h-3.5 text-[#48C78E]" />
              ) : screenInfo.deviceType === 'tablet' ? (
                <Tablet className="w-3.5 h-3.5 text-[#48C78E]" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-[#48C78E]" />
              )}
              <span className="text-[#E7ECE9] capitalize">{screenInfo.deviceType} Auto-Fit</span>
              <span className="text-[#55605B]">•</span>
              <span className="uppercase text-[#48C78E]">{activePhase} Phase</span>
              {saveStatus === 'saving' && (
                <>
                  <span className="text-[#55605B]">•</span>
                  <span className="flex items-center gap-1 text-amber-400 font-semibold animate-pulse">
                    <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                    <span>Saving...</span>
                  </span>
                </>
              )}
              {saveStatus === 'saved' && (
                <>
                  <span className="text-[#55605B]">•</span>
                  <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                    <Check className="w-2.5 h-2.5" />
                    <span>Auto-saved</span>
                  </span>
                </>
              )}
            </div>

            {/* Quick Exit Floating Icon in Top Corner */}
            <button
              onClick={() => setIsFullscreenMap(false)}
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111614]/90 hover:bg-rose-950/60 border border-[#29312E] hover:border-rose-500/50 text-[#E7ECE9] hover:text-rose-300 text-xs font-bold backdrop-blur-md shadow-lg transition cursor-pointer"
              title="Exit Full Screen (Esc)"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit Full Screen</span>
            </button>
          </div>

          {/* Maximized Field Canvas auto-adjusting to 100% of the screen */}
          <div 
            className="flex-1 w-full h-full relative overflow-hidden flex items-center justify-center p-1 sm:p-3 bg-[#070908]"
            onClick={() => {
              // Clicking empty background or field can keep toolbar clean
            }}
          >
            <div className="w-full h-full flex items-center justify-center">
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
                tbaTeams={tbaTeams}
                canEdit={canEdit}
                isFullscreen={true}
                onStrokesChange={handleStrokesChange}
                onWaypointsChange={handleWaypointsChange}
                onTokensChange={handleTokensChange}
                onAnnotationsChange={handleAnnotationsChange}
                onSelectStation={handleSelectStation}
                onChangeActiveColor={setActiveColor}
                onUpdateStationColor={handleUpdateStationColor}
                onSelectTool={setActiveTool}
              />
            </div>
          </div>

          {/* Collapsed Minimal Floating Trigger (When Buttons are Hidden) */}
          {!isFullscreenToolsVisible && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2">
              <button
                onClick={() => setIsFullscreenToolsVisible(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#111614]/90 hover:bg-[#181E1B] text-[#E7ECE9] border border-[#29312E] hover:border-[#174A3A] shadow-2xl backdrop-blur-md cursor-pointer transition hover:scale-105 active:scale-95 group"
                title="Show Tools Bar (Press T)"
              >
                <Sliders className="w-4 h-4 text-[#48C78E] group-hover:rotate-45 transition-transform" />
                <span className="text-xs font-bold">
                  Tools ({activePhase.toUpperCase()} • {activeTool.toUpperCase()})
                </span>
                <ChevronUp className="w-4 h-4 text-[#8D9891]" />
              </button>

              <button
                onClick={() => setIsFullscreenMap(false)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#111614]/90 hover:bg-rose-950/60 text-[#8D9891] hover:text-rose-300 border border-[#29312E] hover:border-rose-500/50 shadow-2xl backdrop-blur-md cursor-pointer transition text-xs font-bold"
                title="Exit Full Screen"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Clean Sliding Bottom Toolbar (Visible when toggled on) */}
          {isFullscreenToolsVisible && (
            <div className="shrink-0 w-full bg-[#111614]/95 border-t border-[#29312E] py-2.5 px-3 sm:px-6 flex items-center justify-center gap-2 sm:gap-4 flex-wrap z-30 backdrop-blur-md shadow-2xl animate-in slide-in-from-bottom-3 duration-150">
              
              {/* 1. Phase Selector Buttons: Auto, Teleop, End Game, Full Match */}
              <div className="flex items-center rounded-lg bg-[#0A0D0C] p-1 border border-[#29312E]">
                <button
                  onClick={() => setActivePhase('auto')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                    activePhase === 'auto'
                      ? 'bg-[#174A3A] text-white shadow-xs'
                      : 'text-[#8D9891] hover:text-[#E7ECE9]'
                  }`}
                >
                  Auto
                </button>

                <button
                  onClick={() => setActivePhase('teleop')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                    activePhase === 'teleop'
                      ? 'bg-[#174A3A] text-white shadow-xs'
                      : 'text-[#8D9891] hover:text-[#E7ECE9]'
                  }`}
                >
                  Teleop
                </button>

                <button
                  onClick={() => setActivePhase('endgame')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                    activePhase === 'endgame'
                      ? 'bg-[#174A3A] text-white shadow-xs'
                      : 'text-[#8D9891] hover:text-[#E7ECE9]'
                  }`}
                >
                  End Game
                </button>

                <button
                  onClick={() => setActivePhase('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                    activePhase === 'all'
                      ? 'bg-[#174A3A] text-white shadow-xs'
                      : 'text-[#8D9891] hover:text-[#E7ECE9]'
                  }`}
                >
                  Full Match
                </button>
              </div>

              <div className="w-[1px] h-6 bg-[#29312E] hidden md:block" />

              {/* 2. Drawing Tools: Route, Arrow, Dotted, Waypoint, Robot, Eraser */}
              {canEdit && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={() => setActiveTool('pen')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      activeTool === 'pen'
                        ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                        : 'bg-[#0A0D0C] text-[#E7ECE9] border-[#29312E] hover:border-[#174A3A]'
                    }`}
                    title="Route Drawing"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Route</span>
                  </button>

                  <button
                    onClick={() => setActiveTool('arrow')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      activeTool === 'arrow'
                        ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                        : 'bg-[#0A0D0C] text-[#E7ECE9] border-[#29312E] hover:border-[#174A3A]'
                    }`}
                    title="Straight Arrow"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Arrow</span>
                  </button>

                  <button
                    onClick={() => setActiveTool('dotted')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      activeTool === 'dotted'
                        ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                        : 'bg-[#0A0D0C] text-[#E7ECE9] border-[#29312E] hover:border-[#174A3A]'
                    }`}
                    title="Dotted Line"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                    <span>Dotted</span>
                  </button>

                  <button
                    onClick={() => setActiveTool('waypoint')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      activeTool === 'waypoint'
                        ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                        : 'bg-[#0A0D0C] text-[#E7ECE9] border-[#29312E] hover:border-[#174A3A]'
                    }`}
                    title="Waypoint Marker"
                  >
                    <CircleDot className="w-3.5 h-3.5" />
                    <span>Waypoint</span>
                  </button>

                  <button
                    onClick={() => setActiveTool('token')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      activeTool === 'token'
                        ? 'bg-[#174A3A] text-white border-[#174A3A] shadow-xs'
                        : 'bg-[#0A0D0C] text-[#E7ECE9] border-[#29312E] hover:border-[#174A3A]'
                    }`}
                    title="Robot Marker"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Robot</span>
                  </button>

                  {/* Reset 3 Alliance Robots (Fullscreen) */}
                  <button
                    type="button"
                    onClick={handleResetAllianceRobots}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-[#29312E] bg-[#0A0D0C] text-[#E7ECE9] hover:border-[#174A3A] hover:text-[#48C78E] transition cursor-pointer"
                    title="Default place 3 alliance robots in front of their drive stations"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#48C78E]" />
                    <span className="hidden lg:inline">Reset 3 Robots</span>
                  </button>

                  <button
                    onClick={() => setActiveTool('eraser')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      activeTool === 'eraser'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-[#0A0D0C] text-[#E7ECE9] border-[#29312E] hover:border-[#174A3A]'
                    }`}
                    title="Eraser"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Eraser</span>
                  </button>

                  <div className="w-[1px] h-6 bg-[#29312E] hidden md:block" />

                  {/* Arrow / Line Color Quick Palette (Fullscreen) */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#8D9891] hidden xl:inline">
                      Arrow Color:
                    </span>
                    <div className="flex items-center gap-1 p-1 bg-[#0A0D0C] rounded-lg border border-[#29312E]">
                      {STRATEGY_COLOR_PALETTE.slice(0, 8).map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => setActiveColor(c.value)}
                          className={`w-4 h-4 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                            activeColor.toLowerCase() === c.value.toLowerCase()
                              ? 'scale-125 ring-2 ring-white shadow-xs'
                              : 'hover:scale-110 opacity-75 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c.value }}
                          title={`${c.label} (${c.value})`}
                        >
                          {activeColor.toLowerCase() === c.value.toLowerCase() && (
                            <Check className="w-2 h-2 text-white stroke-[3]" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="w-[1px] h-6 bg-[#29312E] hidden md:block" />

              {/* 3. Action Buttons: Undo, Redo, Delete, Hide Buttons, Exit Full Screen */}
              <div className="flex items-center gap-1.5">
                {canEdit && (
                  <>
                    <button
                      onClick={handleUndo}
                      disabled={history.length === 0}
                      className="p-1.5 rounded-lg bg-[#0A0D0C] border border-[#29312E] text-[#8D9891] hover:text-[#E7ECE9] disabled:opacity-30 transition cursor-pointer"
                      title="Undo"
                    >
                      <Undo2 className="w-4 h-4" />
                      <span className="sr-only">Undo</span>
                    </button>

                    <button
                      onClick={handleRedo}
                      disabled={futureHistory.length === 0}
                      className="p-1.5 rounded-lg bg-[#0A0D0C] border border-[#29312E] text-[#8D9891] hover:text-[#E7ECE9] disabled:opacity-30 transition cursor-pointer"
                      title="Redo"
                    >
                      <Redo2 className="w-4 h-4" />
                      <span className="sr-only">Redo</span>
                    </button>

                    <button
                      onClick={handleClearCanvas}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0A0D0C] border border-[#29312E] text-[#8D9891] hover:text-rose-400 hover:bg-rose-950/40 text-xs font-bold transition cursor-pointer"
                      title="Delete all drawings"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}

                {/* Hide Buttons (Collapse Toolbar) */}
                <button
                  onClick={() => setIsFullscreenToolsVisible(false)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0A0D0C] hover:bg-[#181E1B] text-[#8D9891] hover:text-[#E7ECE9] border border-[#29312E] text-xs font-bold transition cursor-pointer"
                  title="Hide Buttons (Press T to show)"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Hide Buttons</span>
                </button>

                {/* Exit Full Screen */}
                <button
                  onClick={() => setIsFullscreenMap(false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-bold border border-[#174A3A] transition cursor-pointer shadow-xs ml-1"
                  title="Exit Full Screen (Esc)"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Exit Full Screen</span>
                </button>
              </div>

            </div>
          )}

        </div>
      )}

    </div>
  );
};
