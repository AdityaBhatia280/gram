import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  WhiteboardStroke, 
  StrategyWaypoint, 
  PlacedRobotToken, 
  StrategyAnnotation, 
  RobotStationKey, 
  StrategyPhase,
  DriverStationInfo,
  TBATeam
} from '../../types';
import { TeamAvatar } from './TeamAvatar';
import { Palette, Check, ArrowRight, Pencil, X } from 'lucide-react';

export const STRATEGY_COLOR_PALETTE = [
  { label: 'Red (DS1 / Offense)', value: '#ef4444' },
  { label: 'Amber (DS2 / Support)', value: '#f59e0b' },
  { label: 'Yellow (L4 Reef / Scoring)', value: '#eab308' },
  { label: 'Emerald (DS3 / Defense)', value: '#10b981' },
  { label: 'Cyan (Algae / Cycling)', value: '#06b6d4' },
  { label: 'Sky Blue (Opp 1)', value: '#38bdf8' },
  { label: 'Royal Blue (Alliance Blue)', value: '#3b82f6' },
  { label: 'Purple (Endgame / Barge)', value: '#a855f7' },
  { label: 'Rose Pink', value: '#f43f5e' },
  { label: 'White (High Vis)', value: '#ffffff' },
];

interface FieldCanvasProps {
  phase: StrategyPhase;
  activeStation: RobotStationKey;
  activeColor: string;
  activeTool: 'pen' | 'arrow' | 'dotted' | 'waypoint' | 'token' | 'eraser';
  strokeWidth: number;
  strokes: WhiteboardStroke[];
  waypoints: StrategyWaypoint[];
  tokens: PlacedRobotToken[];
  annotations: StrategyAnnotation[];
  ourStations: DriverStationInfo[];
  opposingStations: DriverStationInfo[];
  allianceColor: 'red' | 'blue';
  tbaTeams?: TBATeam[];
  canEdit?: boolean;
  isFullscreen?: boolean;
  onStrokesChange: (strokes: WhiteboardStroke[]) => void;
  onWaypointsChange: (waypoints: StrategyWaypoint[]) => void;
  onTokensChange: (tokens: PlacedRobotToken[]) => void;
  onAnnotationsChange: (annotations: StrategyAnnotation[]) => void;
  onSelectStation?: (station: RobotStationKey) => void;
  onChangeActiveColor?: (color: string) => void;
  onUpdateStationColor?: (station: RobotStationKey, color: string) => void;
  onSelectTool?: (tool: 'pen' | 'arrow' | 'dotted' | 'waypoint' | 'token' | 'eraser') => void;
}

export const FieldCanvas: React.FC<FieldCanvasProps> = ({
  phase,
  activeStation,
  activeColor,
  activeTool,
  strokeWidth,
  strokes,
  waypoints,
  tokens,
  annotations,
  ourStations,
  opposingStations,
  allianceColor,
  tbaTeams = [],
  canEdit = true,
  isFullscreen = false,
  onStrokesChange,
  onWaypointsChange,
  onTokensChange,
  onAnnotationsChange,
  onSelectStation,
  onChangeActiveColor,
  onUpdateStationColor,
  onSelectTool
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<{ x: number; y: number }[]>([]);
  const [draggedTokenId, setDraggedTokenId] = useState<string | null>(null);
  const [draggedWaypointId, setDraggedWaypointId] = useState<string | null>(null);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const dragStartPosRef = useRef<{ x: number; y: number; moved: boolean }>({ x: 0, y: 0, moved: false });
  const [customFieldImage, setCustomFieldImage] = useState<string | null>('/field.png');

  // Check if user uploaded field exists or needs fallback
  useEffect(() => {
    const testImg = new Image();
    testImg.src = '/field.png';
    testImg.onload = () => setCustomFieldImage('/field.png');
    testImg.onerror = () => {
      const testImg2 = new Image();
      testImg2.src = '/reefscape_field.png';
      testImg2.onload = () => setCustomFieldImage('/reefscape_field.png');
      testImg2.onerror = () => setCustomFieldImage(null);
    };
  }, []);

  // Filter items by active phase
  const visibleStrokes = strokes.filter(s => phase === 'all' || s.phase === 'all' || s.phase === phase);
  const visibleWaypoints = waypoints.filter(w => phase === 'all' || w.phase === 'all' || w.phase === phase);
  const visibleTokens = tokens.filter(t => phase === 'all' || t.phase === phase);
  const visibleAnnotations = annotations.filter(a => phase === 'all' || a.phase === 'all' || a.phase === phase);

  // Redraw canvas strokes
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // High-DPI Canvas scaling
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Draw all confirmed strokes for this phase
    visibleStrokes.forEach((stroke) => {
      drawSingleStroke(ctx, stroke, rect.width, rect.height);
    });

    // Draw active drawing stroke in progress
    if (isDrawing && currentPoints.length > 0) {
      const liveStroke: WhiteboardStroke = {
        id: 'temp',
        robotStation: activeStation,
        color: activeColor,
        width: strokeWidth,
        tool: activeTool as any,
        phase: phase === 'all' ? 'auto' : phase,
        points: currentPoints
      };
      drawSingleStroke(ctx, liveStroke, rect.width, rect.height);
    }

    ctx.restore();
  }, [visibleStrokes, isDrawing, currentPoints, activeColor, strokeWidth, activeTool, activeStation, phase]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Handle container resizing for crisp vector resolution
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(() => {
      redrawCanvas();
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [redrawCanvas]);

  // Helper to render individual strokes
  const drawSingleStroke = (
    ctx: CanvasRenderingContext2D,
    stroke: WhiteboardStroke,
    width: number,
    height: number
  ) => {
    if (stroke.points.length === 0) return;

    ctx.beginPath();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === 'dotted') {
      ctx.setLineDash([stroke.width * 2, stroke.width * 2]);
    } else {
      ctx.setLineDash([]);
    }

    const start = stroke.points[0];
    ctx.moveTo(start.x * width, start.y * height);

    if (stroke.tool === 'arrow') {
      // Draw straight arrow line
      const end = stroke.points[stroke.points.length - 1];
      ctx.lineTo(end.x * width, end.y * height);
      ctx.stroke();

      // Draw arrowhead at end
      const headLength = Math.max(9, stroke.width * 3 + 6);
      const angle = Math.atan2((end.y - start.y) * height, (end.x - start.x) * width);
      ctx.beginPath();
      ctx.moveTo(end.x * width, end.y * height);
      ctx.lineTo(
        end.x * width - headLength * Math.cos(angle - Math.PI / 6),
        end.y * height - headLength * Math.sin(angle - Math.PI / 6)
      );
      ctx.moveTo(end.x * width, end.y * height);
      ctx.lineTo(
        end.x * width - headLength * Math.cos(angle + Math.PI / 6),
        end.y * height - headLength * Math.sin(angle + Math.PI / 6)
      );
      ctx.stroke();
      return;
    }

    // Freehand / Curved Route Smoothing (pen or dotted)
    for (let i = 1; i < stroke.points.length; i++) {
      const p = stroke.points[i];
      ctx.lineTo(p.x * width, p.y * height);
    }
    ctx.stroke();

    // If it's a route (pen), automatically draw a sharp directional arrow at the end!
    if (stroke.tool === 'pen' && stroke.points.length >= 2) {
      const last = stroke.points[stroke.points.length - 1];
      let prev = stroke.points[stroke.points.length - 2];
      // Search backwards for a point at least 8px away for stable angle
      for (let i = stroke.points.length - 2; i >= 0; i--) {
        const d = Math.hypot((last.x - stroke.points[i].x) * width, (last.y - stroke.points[i].y) * height);
        if (d >= 8) {
          prev = stroke.points[i];
          break;
        }
      }
      const angle = Math.atan2((last.y - prev.y) * height, (last.x - prev.x) * width);
      const headLength = Math.max(8, stroke.width * 2.5 + 4);

      ctx.save();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(last.x * width, last.y * height);
      ctx.lineTo(
        last.x * width - headLength * Math.cos(angle - Math.PI / 6),
        last.y * height - headLength * Math.sin(angle - Math.PI / 6)
      );
      ctx.moveTo(last.x * width, last.y * height);
      ctx.lineTo(
        last.x * width - headLength * Math.cos(angle + Math.PI / 6),
        last.y * height - headLength * Math.sin(angle + Math.PI / 6)
      );
      ctx.stroke();
      ctx.restore();
    }
  };

  // Distance from point p to line segment v->w
  const distToSegment = (
    p: { x: number; y: number },
    v: { x: number; y: number },
    w: { x: number; y: number }
  ) => {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
  };

  // Convert screen coordinates to normalized 0.0 - 1.0 field ratio
  const getNormalizedCoordinates = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current) return { x: 0.5, y: 0.5 };
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  // Mouse / Touch Start
  const handlePointerDown = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!canEdit) return;
    const pos = getNormalizedCoordinates(e);

    // If color picker on robot was open, clicking empty canvas closes it
    if (selectedTokenId) {
      setSelectedTokenId(null);
    }

    // Waypoint tool
    if (activeTool === 'waypoint') {
      const stationWaypoints = waypoints.filter(w => w.robotStation === activeStation && (phase === 'all' || w.phase === phase));
      const nextStep = stationWaypoints.length + 1;
      
      const newWp: StrategyWaypoint = {
        id: `wp_${Date.now()}`,
        robotStation: activeStation,
        stepNumber: nextStep,
        x: pos.x,
        y: pos.y,
        action: nextStep === 1 ? 'start' : 'score_coral',
        phase: phase === 'all' ? 'auto' : phase,
        targetLabel: nextStep === 1 ? 'Start Point' : `Waypoint ${nextStep}`
      };
      onWaypointsChange([...waypoints, newWp]);
      return;
    }

    // Token placing tool
    if (activeTool === 'token') {
      const teamNum = ourStations.find(s => s.station === activeStation)?.team_number || '7503';
      const newToken: PlacedRobotToken = {
        id: `tok_${Date.now()}`,
        robotStation: activeStation,
        team_number: teamNum,
        x: pos.x,
        y: pos.y,
        phase: phase === 'all' ? 'auto' : phase,
        color: activeColor
      };
      onTokensChange([...tokens, newToken]);
      return;
    }

    // Eraser Tool: start continuous drag erase immediately
    if (activeTool === 'eraser') {
      setIsDrawing(true);
      eraseAtPosition(pos);
      return;
    }

    // Drawing Tool (pen, arrow, dotted)
    setIsDrawing(true);
    setCurrentPoints([pos]);
  };

  // Mouse / Touch Move
  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    const pos = getNormalizedCoordinates(e);

    // If dragging a placed robot token
    if (draggedTokenId) {
      dragStartPosRef.current.moved = true;
      onTokensChange(
        tokens.map(t => t.id === draggedTokenId ? { ...t, x: pos.x, y: pos.y } : t)
      );
      return;
    }

    // If dragging a placed waypoint
    if (draggedWaypointId) {
      onWaypointsChange(
        waypoints.map(w => w.id === draggedWaypointId ? { ...w, x: pos.x, y: pos.y } : w)
      );
      return;
    }

    // Continuous Drag-To-Erase
    if (isDrawing && activeTool === 'eraser') {
      eraseAtPosition(pos);
      return;
    }

    if (isDrawing && (activeTool === 'pen' || activeTool === 'arrow' || activeTool === 'dotted')) {
      if (activeTool === 'arrow') {
        // For arrow, keep start point and update current end point
        setCurrentPoints([currentPoints[0], pos]);
      } else {
        setCurrentPoints(prev => [...prev, pos]);
      }
    }
  };

  // Mouse / Touch End
  const handlePointerUp = () => {
    if (draggedTokenId) {
      const moved = dragStartPosRef.current.moved;
      const tokId = draggedTokenId;
      setDraggedTokenId(null);

      // If user tapped/clicked the robot (did not drag it across the field)
      if (!moved) {
        const clickedToken = tokens.find(t => t.id === tokId);
        if (clickedToken) {
          const tokColor = clickedToken.color || getStationColor(clickedToken.robotStation);
          onSelectStation?.(clickedToken.robotStation);
          onChangeActiveColor?.(tokColor);
          setSelectedTokenId(prev => prev === tokId ? null : tokId);
        }
      }
      return;
    }

    if (draggedWaypointId) {
      setDraggedWaypointId(null);
      return;
    }

    if (isDrawing && activeTool !== 'eraser' && currentPoints.length > 1) {
      const newStroke: WhiteboardStroke = {
        id: `stroke_${Date.now()}`,
        robotStation: activeStation,
        color: activeColor,
        width: strokeWidth,
        tool: activeTool as any,
        phase: phase === 'all' ? 'auto' : phase,
        points: currentPoints
      };
      onStrokesChange([...strokes, newStroke]);
    }

    setIsDrawing(false);
    setCurrentPoints([]);
  };

  // Erase items near position (smooth continuous drag erasing)
  const eraseAtPosition = (pos: { x: number; y: number }) => {
    const radius = 0.04; // 4% field threshold

    // Remove near strokes by point or segment proximity
    const remainingStrokes = strokes.filter(s => {
      if (s.points.length === 0) return false;
      if (s.points.length === 1) {
        return Math.hypot(s.points[0].x - pos.x, s.points[0].y - pos.y) >= radius;
      }
      for (let i = 0; i < s.points.length - 1; i++) {
        if (distToSegment(pos, s.points[i], s.points[i + 1]) < radius) {
          return false; // Erase stroke!
        }
      }
      return true;
    });

    if (remainingStrokes.length !== strokes.length) {
      onStrokesChange(remainingStrokes);
    }

    // Remove near waypoints
    const remainingWaypoints = waypoints.filter(w => {
      const dist = Math.hypot(w.x - pos.x, w.y - pos.y);
      return dist >= radius;
    });
    if (remainingWaypoints.length !== waypoints.length) {
      onWaypointsChange(remainingWaypoints);
    }

    // Remove near tokens
    const remainingTokens = tokens.filter(t => {
      const dist = Math.hypot(t.x - pos.x, t.y - pos.y);
      return dist >= radius;
    });
    if (remainingTokens.length !== tokens.length) {
      onTokensChange(remainingTokens);
    }

    // Remove near annotations
    const remainingAnnotations = annotations.filter(a => {
      const dist = Math.hypot(a.x - pos.x, a.y - pos.y);
      return dist >= radius;
    });
    if (remainingAnnotations.length !== annotations.length) {
      onAnnotationsChange(remainingAnnotations);
    }
  };

  // Get color for waypoint or token based on station
  const getStationColor = (stationKey: RobotStationKey) => {
    const our = ourStations.find(s => s.station === stationKey);
    if (our) return our.color;
    if (stationKey === 'OPP1') return '#38bdf8';
    if (stationKey === 'OPP2') return '#6366f1';
    if (stationKey === 'OPP3') return '#10b981';
    return '#f59e0b';
  };

  // Map Driver Stations based on active alliance color
  // R1, R2, R3 (Red Driver Stations on Left, top to bottom: DS1, DS2, DS3)
  const redDS1 = allianceColor === 'red' ? ourStations.find(s => s.station === 'DS1') : opposingStations.find(s => s.station === 'DS1');
  const redDS2 = allianceColor === 'red' ? ourStations.find(s => s.station === 'DS2') : opposingStations.find(s => s.station === 'DS2');
  const redDS3 = allianceColor === 'red' ? ourStations.find(s => s.station === 'DS3') : opposingStations.find(s => s.station === 'DS3');

  // B1, B2, B3 (Blue Driver Stations on Right, top to bottom: DS1, DS2, DS3)
  const blueDS1 = allianceColor === 'blue' ? ourStations.find(s => s.station === 'DS1') : opposingStations.find(s => s.station === 'DS1');
  const blueDS2 = allianceColor === 'blue' ? ourStations.find(s => s.station === 'DS2') : opposingStations.find(s => s.station === 'DS2');
  const blueDS3 = allianceColor === 'blue' ? ourStations.find(s => s.station === 'DS3') : opposingStations.find(s => s.station === 'DS3');

  // Helper to extract official team names & details from TBA
  const getTeamDetails = (ds: DriverStationInfo | undefined) => {
    if (!ds) return { teamNumber: '', displayName: '', fullName: '' };
    const cleanNum = ds.team_number;
    const tba = tbaTeams.find(t => String(t.team_number) === cleanNum || t.key === `frc${cleanNum}`);
    const displayName = tba?.nickname || ds.nickname || (cleanNum === '7503' ? 'Radicubs' : `Team ${cleanNum}`);
    const fullName = tba?.name || ds.name || displayName;
    return {
      teamNumber: cleanNum,
      displayName,
      fullName
    };
  };

  return (
    <div className={`relative w-full flex flex-col items-center justify-center select-none ${isFullscreen ? 'h-full flex-1 p-2 sm:p-4 overflow-hidden' : ''}`}>
      
      {/* Interactive Field Stage Container */}
      <div 
        ref={containerRef}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onTouchStart={handlePointerDown}
        onTouchMove={handlePointerMove}
        onTouchEnd={handlePointerUp}
        style={{ 
          aspectRatio: '7992 / 3240',
          maxHeight: isFullscreen ? 'calc(100vh - 60px)' : undefined,
          maxWidth: isFullscreen ? 'calc((100vh - 60px) * (7992 / 3240))' : '100%',
          width: isFullscreen ? 'min(100%, calc((100vh - 60px) * (7992 / 3240)))' : '100%'
        }}
        className={`relative rounded-xl overflow-hidden border-2 border-[#29312E] bg-[#0E1210] shadow-2xl ${
          canEdit ? (activeTool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair') : 'cursor-default'
        }`}
      >
        
        {/* 1. Official 2026 FRC REBUILT Field Background */}
        {customFieldImage ? (
          <img 
            src={customFieldImage} 
            alt="FRC 2026 REBUILT Field"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none opacity-90"
          />
        ) : (
          /* High-Precision Procedural FRC 2026 Field SVG */
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1000 500" preserveAspectRatio="none">
            {/* Field Carpet */}
            <rect width="1000" height="500" fill="#1b2420" />

            {/* Midfield Line */}
            <line x1="500" y1="0" x2="500" y2="500" stroke="#4a5568" strokeWidth="3" strokeDasharray="6,6" />

            {/* Red Alliance Zone (Left) */}
            <rect x="0" y="0" width="120" height="500" fill="#dc2626" fillOpacity="0.12" />
            <line x1="120" y1="0" x2="120" y2="500" stroke="#dc2626" strokeWidth="3" />

            {/* Blue Alliance Zone (Right) */}
            <rect x="880" y="0" width="120" height="500" fill="#2563eb" fillOpacity="0.12" />
            <line x1="880" y1="0" x2="880" y2="500" stroke="#2563eb" strokeWidth="3" />

            {/* Left Hexagonal Reef Structure */}
            <g transform="translate(300, 250)">
              <polygon points="0,-75 65,-37 65,37 0,75 -65,37 -65,-37" fill="#dc2626" fillOpacity="0.25" stroke="#ef4444" strokeWidth="3" />
              <circle cx="0" cy="0" r="22" fill="#ef4444" fillOpacity="0.8" />
              <text x="0" y="4" fill="#ffffff" fontSize="11" fontWeight="bold" textAnchor="middle">REEF</text>
            </g>

            {/* Right Hexagonal Reef Structure */}
            <g transform="translate(700, 250)">
              <polygon points="0,-75 65,-37 65,37 0,75 -65,37 -65,-37" fill="#2563eb" fillOpacity="0.25" stroke="#3b82f6" strokeWidth="3" />
              <circle cx="0" cy="0" r="22" fill="#3b82f6" fillOpacity="0.8" />
              <text x="0" y="4" fill="#ffffff" fontSize="11" fontWeight="bold" textAnchor="middle">REEF</text>
            </g>

            {/* Center Barge & Cage Towers */}
            <g transform="translate(500, 250)">
              <rect x="-40" y="-120" width="80" height="240" rx="10" fill="#334155" fillOpacity="0.4" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4,4" />
              <rect x="-25" y="-90" width="50" height="180" rx="6" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2" />
              <text x="0" y="5" fill="#f8fafc" fontSize="12" fontWeight="900" textAnchor="middle">BARGE</text>
            </g>
          </svg>
        )}

        {/* 1.5 DYNAMIC DRIVER STATION TEAM BADGES */}
        {/* RED ALLIANCE (Left Side: DS1, DS2, DS3) */}
        {redDS1 && (() => {
          const details = getTeamDetails(redDS1);
          const stationKey = allianceColor === 'red' ? 'DS1' : 'OPP1';
          const isSelected = activeStation === stationKey;
          return (
            <div
              key={`red_ds1_${details.teamNumber}`}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-red-500 ring-2 ring-red-500/70 shadow-red-950/50'
                  : 'border-red-500/40 hover:border-red-400'
              }`}
              style={{ left: '6.4%', top: '18.0%' }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              title={`Driver Station 1 (Red): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
                key={`red_avatar_ds1_${details.teamNumber}`}
                teamNumber={details.teamNumber} 
                teamName={details.displayName} 
                size={28} 
                stationColor="#dc2626" 
              />
              <div className="flex flex-col text-left leading-none min-w-0">
                <span className="text-[12px] font-black text-white tracking-tight">
                  {details.teamNumber}
                </span>
                <span className="text-[9px] font-medium text-red-200 max-w-[85px] truncate mt-0.5" title={details.fullName}>
                  {details.displayName}
                </span>
              </div>
            </div>
          );
        })()}

        {redDS2 && (() => {
          const details = getTeamDetails(redDS2);
          const stationKey = allianceColor === 'red' ? 'DS2' : 'OPP2';
          const isSelected = activeStation === stationKey;
          return (
            <div
              key={`red_ds2_${details.teamNumber}`}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-red-500 ring-2 ring-red-500/70 shadow-red-950/50'
                  : 'border-red-500/40 hover:border-red-400'
              }`}
              style={{ left: '6.4%', top: '48.0%' }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              title={`Driver Station 2 (Red): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
                key={`red_avatar_ds2_${details.teamNumber}`}
                teamNumber={details.teamNumber} 
                teamName={details.displayName} 
                size={28} 
                stationColor="#dc2626" 
              />
              <div className="flex flex-col text-left leading-none min-w-0">
                <span className="text-[12px] font-black text-white tracking-tight">
                  {details.teamNumber}
                </span>
                <span className="text-[9px] font-medium text-red-200 max-w-[85px] truncate mt-0.5" title={details.fullName}>
                  {details.displayName}
                </span>
              </div>
            </div>
          );
        })()}

        {redDS3 && (() => {
          const details = getTeamDetails(redDS3);
          const stationKey = allianceColor === 'red' ? 'DS3' : 'OPP3';
          const isSelected = activeStation === stationKey;
          return (
            <div
              key={`red_ds3_${details.teamNumber}`}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-red-500 ring-2 ring-red-500/70 shadow-red-950/50'
                  : 'border-red-500/40 hover:border-red-400'
              }`}
              style={{ left: '6.4%', top: '78.0%' }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              title={`Driver Station 3 (Red): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
                key={`red_avatar_ds3_${details.teamNumber}`}
                teamNumber={details.teamNumber} 
                teamName={details.displayName} 
                size={28} 
                stationColor="#dc2626" 
              />
              <div className="flex flex-col text-left leading-none min-w-0">
                <span className="text-[12px] font-black text-white tracking-tight">
                  {details.teamNumber}
                </span>
                <span className="text-[9px] font-medium text-red-200 max-w-[85px] truncate mt-0.5" title={details.fullName}>
                  {details.displayName}
                </span>
              </div>
            </div>
          );
        })()}

        {/* BLUE ALLIANCE (Right Side: DS1, DS2, DS3) */}
        {blueDS1 && (() => {
          const details = getTeamDetails(blueDS1);
          const stationKey = allianceColor === 'blue' ? 'DS1' : 'OPP1';
          const isSelected = activeStation === stationKey;
          return (
            <div
              key={`blue_ds1_${details.teamNumber}`}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-blue-500 ring-2 ring-blue-500/70 shadow-blue-950/50'
                  : 'border-blue-500/40 hover:border-blue-400'
              }`}
              style={{ left: '93.6%', top: '18.0%' }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              title={`Driver Station 1 (Blue): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
                key={`blue_avatar_ds1_${details.teamNumber}`}
                teamNumber={details.teamNumber} 
                teamName={details.displayName} 
                size={28} 
                stationColor="#2563eb" 
              />
              <div className="flex flex-col text-left leading-none min-w-0">
                <span className="text-[12px] font-black text-white tracking-tight">
                  {details.teamNumber}
                </span>
                <span className="text-[9px] font-medium text-blue-200 max-w-[85px] truncate mt-0.5" title={details.fullName}>
                  {details.displayName}
                </span>
              </div>
            </div>
          );
        })()}

        {blueDS2 && (() => {
          const details = getTeamDetails(blueDS2);
          const stationKey = allianceColor === 'blue' ? 'DS2' : 'OPP2';
          const isSelected = activeStation === stationKey;
          return (
            <div
              key={`blue_ds2_${details.teamNumber}`}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-blue-500 ring-2 ring-blue-500/70 shadow-blue-950/50'
                  : 'border-blue-500/40 hover:border-blue-400'
              }`}
              style={{ left: '93.6%', top: '48.0%' }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              title={`Driver Station 2 (Blue): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
                key={`blue_avatar_ds2_${details.teamNumber}`}
                teamNumber={details.teamNumber} 
                teamName={details.displayName} 
                size={28} 
                stationColor="#2563eb" 
              />
              <div className="flex flex-col text-left leading-none min-w-0">
                <span className="text-[12px] font-black text-white tracking-tight">
                  {details.teamNumber}
                </span>
                <span className="text-[9px] font-medium text-blue-200 max-w-[85px] truncate mt-0.5" title={details.fullName}>
                  {details.displayName}
                </span>
              </div>
            </div>
          );
        })()}

        {blueDS3 && (() => {
          const details = getTeamDetails(blueDS3);
          const stationKey = allianceColor === 'blue' ? 'DS3' : 'OPP3';
          const isSelected = activeStation === stationKey;
          return (
            <div
              key={`blue_ds3_${details.teamNumber}`}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-blue-500 ring-2 ring-blue-500/70 shadow-blue-950/50'
                  : 'border-blue-500/40 hover:border-blue-400'
              }`}
              style={{ left: '93.6%', top: '78.0%' }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(stationKey);
              }}
              title={`Driver Station 3 (Blue): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
                key={`blue_avatar_ds3_${details.teamNumber}`}
                teamNumber={details.teamNumber} 
                teamName={details.displayName} 
                size={28} 
                stationColor="#2563eb" 
              />
              <div className="flex flex-col text-left leading-none min-w-0">
                <span className="text-[12px] font-black text-white tracking-tight">
                  {details.teamNumber}
                </span>
                <span className="text-[9px] font-medium text-blue-200 max-w-[85px] truncate mt-0.5" title={details.fullName}>
                  {details.displayName}
                </span>
              </div>
            </div>
          );
        })()}

        {/* 2. HTML5 Canvas Drawing Overlay */}
        <canvas 
          ref={canvasRef} 
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
        />

        {/* 3. Interactive Placed Waypoints Layer (Fully Draggable & Deletable) */}
        {visibleWaypoints.map((wp) => {
          const color = getStationColor(wp.robotStation);
          return (
            <div
              key={wp.id}
              className="absolute z-30 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center cursor-grab active:cursor-grabbing group touch-none"
              style={{
                left: `${wp.x * 100}%`,
                top: `${wp.y * 100}%`
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onWaypointsChange(waypoints.filter(w => w.id !== wp.id));
                } else {
                  setDraggedWaypointId(wp.id);
                }
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onWaypointsChange(waypoints.filter(w => w.id !== wp.id));
                } else {
                  setDraggedWaypointId(wp.id);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onWaypointsChange(waypoints.filter(w => w.id !== wp.id));
                }
              }}
            >
              <div 
                className="w-7 h-7 rounded-full flex items-center justify-center font-black text-xs text-white shadow-lg border-2 border-white ring-2 ring-black/40 transition-transform group-hover:scale-125"
                style={{ backgroundColor: color }}
              >
                {wp.stepNumber}
              </div>
              {wp.targetLabel && (
                <span className="absolute -bottom-5 px-1.5 py-0.5 rounded bg-slate-900/90 text-[10px] font-bold text-slate-200 border border-slate-700 whitespace-nowrap pointer-events-none shadow">
                  {wp.targetLabel}
                </span>
              )}
            </div>
          );
        })}

        {/* 4. Interactive Placed Robot Tokens Layer (Fully Draggable & Click to Change Color) */}
        {visibleTokens.map((tok) => {
          const color = tok.color || getStationColor(tok.robotStation);
          const isSelected = selectedTokenId === tok.id;
          return (
            <div
              key={tok.id}
              className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing group touch-none select-none ${
                isSelected ? 'z-40' : ''
              }`}
              style={{
                left: `${tok.x * 100}%`,
                top: `${tok.y * 100}%`
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onTokensChange(tokens.filter(t => t.id !== tok.id));
                  if (selectedTokenId === tok.id) setSelectedTokenId(null);
                } else {
                  dragStartPosRef.current = { x: e.clientX, y: e.clientY, moved: false };
                  setDraggedTokenId(tok.id);
                }
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onTokensChange(tokens.filter(t => t.id !== tok.id));
                  if (selectedTokenId === tok.id) setSelectedTokenId(null);
                } else {
                  const touch = e.touches[0];
                  dragStartPosRef.current = { x: touch.clientX, y: touch.clientY, moved: false };
                  setDraggedTokenId(tok.id);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onTokensChange(tokens.filter(t => t.id !== tok.id));
                  if (selectedTokenId === tok.id) setSelectedTokenId(null);
                } else {
                  // Select robot station and activate its route/arrow drawing color
                  const tokColor = tok.color || getStationColor(tok.robotStation);
                  onSelectStation?.(tok.robotStation);
                  onChangeActiveColor?.(tokColor);
                  setSelectedTokenId(prev => prev === tok.id ? null : tok.id);
                }
              }}
              title={`Robot ${tok.team_number} (${tok.robotStation}) • Drag to position on field • Click to select for path drawing`}
            >
              {/* Robot Token Box with Official Team Logo */}
              <div 
                className={`px-2 py-1.5 rounded-xl flex items-center gap-1.5 font-black text-xs text-white shadow-2xl border-2 border-white transition-all select-none ${
                  isSelected 
                    ? 'ring-4 ring-amber-400 ring-offset-2 ring-offset-black scale-110 shadow-amber-500/50' 
                    : 'ring-2 ring-black/70 hover:scale-105'
                }`}
                style={{ backgroundColor: color }}
              >
                <TeamAvatar 
                  key={`tok_avatar_${tok.team_number}`}
                  teamNumber={tok.team_number} 
                  size={20} 
                  stationColor={color} 
                />
                <div className="flex flex-col leading-none">
                  <span className="text-[9px] uppercase tracking-wider font-extrabold opacity-90">{tok.robotStation}</span>
                  <span className="text-[12px] font-black tracking-tight">{tok.team_number}</span>
                </div>
              </div>

              {/* Active Robot Indicator Badge */}
              {isSelected && (
                <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/90 border border-amber-400 text-[9px] font-extrabold text-amber-300 whitespace-nowrap shadow-xl flex items-center gap-1 pointer-events-none">
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: color }} />
                  <span>Station Active</span>
                </div>
              )}
            </div>
          );
        })}

        {/* 5. Existing Text Annotations Display */}
        {visibleAnnotations.map((ann) => (
          <div
            key={ann.id}
            className="absolute z-20 -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded bg-slate-900/95 text-xs font-semibold border shadow-md cursor-pointer hover:border-red-400"
            style={{
              left: `${ann.x * 100}%`,
              top: `${ann.y * 100}%`,
              borderColor: ann.color,
              color: ann.color
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (activeTool === 'eraser') {
                onAnnotationsChange(annotations.filter(a => a.id !== ann.id));
              }
            }}
          >
            {ann.text}
          </div>
        ))}

      </div>

      {/* Canvas Phase Watermark Badge (Hidden in Fullscreen mode) */}
      {!isFullscreen && (
        <div className="mt-2 flex items-center justify-between w-full px-1 text-xs text-[#68736D] dark:text-[#8B9892]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="uppercase font-bold text-[#174A3A] dark:text-[#A8C7B8]">{phase} PHASE STRATEGY</span>
          </div>
          <div className="text-[11px] font-mono">
            Drag waypoints & robots to reposition • Click eraser to delete
          </div>
        </div>
      )}

    </div>
  );
};
