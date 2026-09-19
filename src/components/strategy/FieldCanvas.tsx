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
import { 
  Move, 
  Type, 
  CircleDot, 
  Eraser, 
  RotateCcw, 
  Download, 
  Sparkles,
  Layers,
  Info
} from 'lucide-react';
import { TeamAvatar } from './TeamAvatar';

interface FieldCanvasProps {
  phase: StrategyPhase;
  activeStation: RobotStationKey;
  activeColor: string;
  activeTool: 'pen' | 'arrow' | 'dotted' | 'waypoint' | 'token' | 'text' | 'eraser';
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
  onStrokesChange: (strokes: WhiteboardStroke[]) => void;
  onWaypointsChange: (waypoints: StrategyWaypoint[]) => void;
  onTokensChange: (tokens: PlacedRobotToken[]) => void;
  onAnnotationsChange: (annotations: StrategyAnnotation[]) => void;
  onSelectStation?: (station: RobotStationKey) => void;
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
  onStrokesChange,
  onWaypointsChange,
  onTokensChange,
  onAnnotationsChange,
  onSelectStation
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<{ x: number; y: number }[]>([]);
  const [draggedTokenId, setDraggedTokenId] = useState<string | null>(null);
  const [activeTextPrompt, setActiveTextPrompt] = useState<{ x: number; y: number } | null>(null);
  const [tempText, setTempText] = useState('');
  const [customFieldImage, setCustomFieldImage] = useState<string | null>('/field.png');
  const [showCoordinates, setShowCoordinates] = useState(false);

  // Check if user uploaded field exists or needs fallback
  useEffect(() => {
    const testImg = new Image();
    testImg.src = '/field.png';
    testImg.onload = () => setCustomFieldImage('/field.png');
    testImg.onerror = () => {
      // Check secondary name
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

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw completed strokes
    visibleStrokes.forEach(stroke => {
      if (!stroke?.points || stroke.points.length < 2) return;
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.tool === 'dotted') {
        ctx.setLineDash([8, 8]);
      } else if (stroke.tool === 'highlighter') {
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = stroke.width * 2.2;
      }

      const p0 = stroke.points[0];
      if (!p0) {
        ctx.restore();
        return;
      }
      ctx.moveTo(p0.x * canvas.width, p0.y * canvas.height);

      for (let i = 1; i < stroke.points.length; i++) {
        const pt = stroke.points[i];
        ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
      }
      ctx.stroke();

      // If arrow tool or pen stroke has points, draw arrowhead at end point
      if (stroke.tool === 'arrow' || (stroke.points.length > 5 && stroke.tool === 'pen')) {
        const len = stroke.points.length;
        const pEnd = stroke.points[len - 1];
        const pPrev = stroke.points[Math.max(0, len - 3)];
        const dx = (pEnd.x - pPrev.x) * canvas.width;
        const dy = (pEnd.y - pPrev.y) * canvas.height;
        const angle = Math.atan2(dy, dx);
        const headlen = Math.max(10, stroke.width * 2.8);

        ctx.beginPath();
        ctx.setLineDash([]);
        ctx.fillStyle = stroke.color;
        ctx.moveTo(pEnd.x * canvas.width, pEnd.y * canvas.height);
        ctx.lineTo(
          pEnd.x * canvas.width - headlen * Math.cos(angle - Math.PI / 6),
          pEnd.y * canvas.height - headlen * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          pEnd.x * canvas.width - headlen * Math.cos(angle + Math.PI / 6),
          pEnd.y * canvas.height - headlen * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    });

    // 2. Draw current active stroke being drawn
    if (isDrawing && currentPoints.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (activeTool === 'dotted') {
        ctx.setLineDash([8, 8]);
      } else if (activeTool === 'highlighter') {
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = strokeWidth * 2.2;
      }

      const p0 = currentPoints[0];
      ctx.moveTo(p0.x * canvas.width, p0.y * canvas.height);

      for (let i = 1; i < currentPoints.length; i++) {
        const pt = currentPoints[i];
        ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, [visibleStrokes, isDrawing, currentPoints, activeColor, strokeWidth, activeTool]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Handle ResizeObserver for high DPI canvas
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        const height = entry.contentRect.height;
        if (width > 0 && height > 0) {
          canvas.width = width;
          canvas.height = height;
          redrawCanvas();
        }
      }
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [redrawCanvas]);

  // Coordinate normalizer
  const getNormalizedCoordinates = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return { x: 0, y: 0 };
    const rect = container.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches && e.touches.length > 0 && e.touches[0]) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else if (e.changedTouches && e.changedTouches.length > 0 && e.changedTouches[0]) {
        clientX = e.changedTouches[0].clientX;
        clientY = e.changedTouches[0].clientY;
      }
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  // Mouse / Touch Start
  const handlePointerDown = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!canEdit) return;
    const pos = getNormalizedCoordinates(e);

    // Text tool
    if (activeTool === 'text') {
      setActiveTextPrompt(pos);
      setTempText('');
      return;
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
        phase: phase === 'all' ? 'auto' : phase
      };
      onTokensChange([...tokens, newToken]);
      return;
    }

    // Eraser Tool
    if (activeTool === 'eraser') {
      eraseAtPosition(pos);
      return;
    }

    // Drawing Tool (pen, arrow, dotted, highlighter)
    setIsDrawing(true);
    setCurrentPoints([pos]);
  };

  // Mouse / Touch Move
  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    const pos = getNormalizedCoordinates(e);

    // If dragging a placed robot token
    if (draggedTokenId) {
      onTokensChange(
        tokens.map(t => t.id === draggedTokenId ? { ...t, x: pos.x, y: pos.y } : t)
      );
      return;
    }

    if (isDrawing && (activeTool === 'pen' || activeTool === 'arrow' || activeTool === 'dotted' || activeTool === 'highlighter')) {
      if (activeTool === 'arrow') {
        // For arrow, keep start point and update current end point
        setCurrentPoints([currentPoints[0], pos]);
      } else {
        setCurrentPoints(prev => [...prev, pos]);
      }
    } else if (isDrawing && activeTool === 'eraser') {
      eraseAtPosition(pos);
    }
  };

  // Mouse / Touch End
  const handlePointerUp = () => {
    if (draggedTokenId) {
      setDraggedTokenId(null);
      return;
    }

    if (isDrawing && currentPoints.length > 1) {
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

  // Erase items near position
  const eraseAtPosition = (pos: { x: number; y: number }) => {
    const radius = 0.035; // 3.5% field threshold

    // Remove near strokes
    const remainingStrokes = strokes.filter(s => {
      const hasClosePoint = s.points.some(pt => {
        const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
        return dist < radius;
      });
      return !hasClosePoint;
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

  // Add text annotation
  const handleAddAnnotation = () => {
    if (!activeTextPrompt || !tempText.trim()) {
      setActiveTextPrompt(null);
      return;
    }

    const newAnnotation: StrategyAnnotation = {
      id: `ann_${Date.now()}`,
      x: activeTextPrompt.x,
      y: activeTextPrompt.y,
      text: tempText.trim(),
      color: activeColor,
      phase: phase === 'all' ? 'auto' : phase
    };

    onAnnotationsChange([...annotations, newAnnotation]);
    setActiveTextPrompt(null);
    setTempText('');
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
  // R1, R2, R3 (Red Driver Stations on Left)
  const redDS1 = allianceColor === 'red' ? ourStations.find(s => s.station === 'DS1') : opposingStations.find(s => s.station === 'DS1');
  const redDS2 = allianceColor === 'red' ? ourStations.find(s => s.station === 'DS2') : opposingStations.find(s => s.station === 'DS2');
  const redDS3 = allianceColor === 'red' ? ourStations.find(s => s.station === 'DS3') : opposingStations.find(s => s.station === 'DS3');

  // B3, B2, B1 (Blue Driver Stations on Right)
  const blueDS3 = allianceColor === 'blue' ? ourStations.find(s => s.station === 'DS3') : opposingStations.find(s => s.station === 'DS3');
  const blueDS2 = allianceColor === 'blue' ? ourStations.find(s => s.station === 'DS2') : opposingStations.find(s => s.station === 'DS2');
  const blueDS1 = allianceColor === 'blue' ? ourStations.find(s => s.station === 'DS1') : opposingStations.find(s => s.station === 'DS1');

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
    <div 
      className="relative w-full rounded-xl overflow-hidden border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#141816] shadow-xl select-none"
      style={{ aspectRatio: '7992 / 3240' }}
    >
      
      {/* 1. Base Field Graphic Layer (Vector SVG or Custom Image) */}
      <div 
        ref={containerRef}
        className="relative w-full h-full cursor-crosshair overflow-hidden"
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onTouchStart={handlePointerDown}
        onTouchMove={handlePointerMove}
        onTouchEnd={handlePointerUp}
      >
        {customFieldImage ? (
          <img 
            src={customFieldImage} 
            alt="2026 REBUILT Competition Field" 
            className="w-full h-full object-fill pointer-events-none"
            referrerPolicy="no-referrer"
          />
        ) : (
          /* High-Fidelity 2026 REBUILT Vector Field */
          <svg 
            className="w-full h-full pointer-events-none" 
            viewBox="0 0 1000 562.5" 
            preserveAspectRatio="none"
          >
            {/* Field Carpet Background */}
            <rect width="1000" height="562.5" fill="#0f172a" />
            
            {/* Carpet Grid texture lines */}
            <g stroke="#1e293b" strokeWidth="1" strokeDasharray="5,10">
              <line x1="100" y1="0" x2="100" y2="562.5" />
              <line x1="250" y1="0" x2="250" y2="562.5" />
              <line x1="380" y1="0" x2="380" y2="562.5" />
              <line x1="620" y1="0" x2="620" y2="562.5" />
              <line x1="750" y1="0" x2="750" y2="562.5" />
              <line x1="900" y1="0" x2="900" y2="562.5" />
              <line x1="0" y1="140" x2="1000" y2="140" />
              <line x1="0" y1="281.25" x2="1000" y2="281.25" />
              <line x1="0" y1="422" x2="1000" y2="422" />
            </g>

            {/* Field Perimeter Border */}
            <rect x="25" y="20" width="950" height="522.5" fill="none" stroke="#334155" strokeWidth="4" rx="12" />

            {/* RED ALLIANCE AREA (Left Side) */}
            <g id="red-alliance-zone">
              {/* Driver Station Wall & Stations 1, 2, 3 */}
              <rect x="25" y="60" width="16" height="442.5" fill="#ef4444" fillOpacity="0.25" stroke="#ef4444" strokeWidth="3" />
              <text x="33" y="130" fill="#ef4444" fontSize="13" fontWeight="bold" textAnchor="middle" transform="rotate(-90 33 130)">RED DS 1</text>
              <text x="33" y="281" fill="#ef4444" fontSize="13" fontWeight="bold" textAnchor="middle" transform="rotate(-90 33 281)">RED DS 2</text>
              <text x="33" y="430" fill="#ef4444" fontSize="13" fontWeight="bold" textAnchor="middle" transform="rotate(-90 33 430)">RED DS 3</text>

              {/* Red Coral Station (Source / Human Player loading chutes) */}
              <path d="M 41 20 L 95 20 L 41 74 Z" fill="#ef4444" fillOpacity="0.3" stroke="#ef4444" strokeWidth="2" />
              <text x="56" y="42" fill="#fca5a5" fontSize="10" fontWeight="bold">SOURCE L</text>
              
              <path d="M 41 542.5 L 95 542.5 L 41 488.5 Z" fill="#ef4444" fillOpacity="0.3" stroke="#ef4444" strokeWidth="2" />
              <text x="56" y="528" fill="#fca5a5" fontSize="10" fontWeight="bold">SOURCE R</text>

              {/* Red Auto Starting Line (White line ~25% field) */}
              <line x1="245" y1="20" x2="245" y2="542.5" stroke="#f8fafc" strokeWidth="3" strokeDasharray="8,6" />
              <text x="248" y="40" fill="#94a3b8" fontSize="10" fontWeight="bold">RED AUTO LINE</text>

              {/* RED REEF (Hexagonal scoring branches A-L) */}
              <g transform="translate(230, 281.25)">
                {/* Hexagon Structure */}
                <polygon 
                  points="0,-75 65,-37.5 65,37.5 0,75 -65,37.5 -65,-37.5" 
                  fill="#1e1b4b" 
                  fillOpacity="0.6" 
                  stroke="#ef4444" 
                  strokeWidth="3" 
                />
                {/* Inner Reef core */}
                <circle cx="0" cy="0" r="30" fill="#0f172a" stroke="#ef4444" strokeWidth="2" />
                <text x="0" y="4" fill="#ef4444" fontSize="11" fontWeight="bold" textAnchor="middle">RED REEF</text>
                
                {/* Branch Indicators A-L */}
                <circle cx="-50" cy="-55" r="7" fill="#ef4444" />
                <text x="-50" y="-52" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">A/B</text>

                <circle cx="0" cy="-75" r="7" fill="#ef4444" />
                <text x="0" y="-72" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">C/D</text>

                <circle cx="50" cy="-55" r="7" fill="#ef4444" />
                <text x="50" y="-52" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">E/F</text>

                <circle cx="50" cy="55" r="7" fill="#ef4444" />
                <text x="50" y="58" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">G/H</text>

                <circle cx="0" cy="75" r="7" fill="#ef4444" />
                <text x="0" y="78" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">I/J</text>

                <circle cx="-50" cy="55" r="7" fill="#ef4444" />
                <text x="-50" y="58" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">K/L</text>
              </g>
            </g>

            {/* CENTER FIELD (Barge, Cages, Net, Processor) */}
            <g id="center-field">
              {/* Center Line */}
              <line x1="500" y1="20" x2="500" y2="542.5" stroke="#475569" strokeWidth="2" strokeDasharray="4,4" />
              <text x="500" y="35" fill="#64748b" fontSize="10" fontWeight="bold" textAnchor="middle">CENTER LINE</text>

              {/* The Barge & Cage Climbing Structure */}
              <g transform="translate(500, 281.25)">
                <rect x="-85" y="-120" width="170" height="240" fill="#1e293b" fillOpacity="0.4" stroke="#e2e8f0" strokeWidth="2" rx="8" />
                <rect x="-70" y="-100" width="140" height="40" fill="#3b82f6" fillOpacity="0.2" stroke="#3b82f6" strokeWidth="2" />
                <text x="0" y="-75" fill="#93c5fd" fontSize="11" fontWeight="bold" textAnchor="middle">DEEP / SHALLOW CAGE</text>
                
                <rect x="-70" y="60" width="140" height="40" fill="#ef4444" fillOpacity="0.2" stroke="#ef4444" strokeWidth="2" />
                <text x="0" y="85" fill="#fca5a5" fontSize="11" fontWeight="bold" textAnchor="middle">DEEP / SHALLOW CAGE</text>

                {/* Barge Center text */}
                <text x="0" y="5" fill="#f8fafc" fontSize="13" fontWeight="900" textAnchor="middle">THE BARGE</text>
              </g>

              {/* Processor & Net Areas */}
              <rect x="420" y="20" width="160" height="30" fill="#10b981" fillOpacity="0.2" stroke="#10b981" strokeWidth="2" rx="4" />
              <text x="500" y="40" fill="#6ee7b7" fontSize="10" fontWeight="bold" textAnchor="middle">PROCESSOR ZONE (ALGAE)</text>
            </g>

            {/* BLUE ALLIANCE AREA (Right Side) */}
            <g id="blue-alliance-zone">
              {/* Driver Station Wall & Stations 1, 2, 3 */}
              <rect x="959" y="60" width="16" height="442.5" fill="#3b82f6" fillOpacity="0.25" stroke="#3b82f6" strokeWidth="3" />
              <text x="967" y="130" fill="#3b82f6" fontSize="13" fontWeight="bold" textAnchor="middle" transform="rotate(90 967 130)">BLUE DS 1</text>
              <text x="967" y="281" fill="#3b82f6" fontSize="13" fontWeight="bold" textAnchor="middle" transform="rotate(90 967 281)">BLUE DS 2</text>
              <text x="967" y="430" fill="#3b82f6" fontSize="13" fontWeight="bold" textAnchor="middle" transform="rotate(90 967 430)">BLUE DS 3</text>

              {/* Blue Coral Station (Source / Human Player loading chutes) */}
              <path d="M 959 20 L 905 20 L 959 74 Z" fill="#3b82f6" fillOpacity="0.3" stroke="#3b82f6" strokeWidth="2" />
              <text x="920" y="42" fill="#bfdbfe" fontSize="10" fontWeight="bold">SOURCE L</text>
              
              <path d="M 959 542.5 L 905 542.5 L 959 488.5 Z" fill="#3b82f6" fillOpacity="0.3" stroke="#3b82f6" strokeWidth="2" />
              <text x="920" y="528" fill="#bfdbfe" fontSize="10" fontWeight="bold">SOURCE R</text>

              {/* Blue Auto Starting Line (White line ~75% field) */}
              <line x1="755" y1="20" x2="755" y2="542.5" stroke="#f8fafc" strokeWidth="3" strokeDasharray="8,6" />
              <text x="758" y="40" fill="#94a3b8" fontSize="10" fontWeight="bold">BLUE AUTO LINE</text>

              {/* BLUE REEF (Hexagonal scoring branches A-L) */}
              <g transform="translate(770, 281.25)">
                {/* Hexagon Structure */}
                <polygon 
                  points="0,-75 65,-37.5 65,37.5 0,75 -65,37.5 -65,-37.5" 
                  fill="#1e1b4b" 
                  fillOpacity="0.6" 
                  stroke="#3b82f6" 
                  strokeWidth="3" 
                />
                {/* Inner Reef core */}
                <circle cx="0" cy="0" r="30" fill="#0f172a" stroke="#3b82f6" strokeWidth="2" />
                <text x="0" y="4" fill="#3b82f6" fontSize="11" fontWeight="bold" textAnchor="middle">BLUE REEF</text>
                
                {/* Branch Indicators A-L */}
                <circle cx="-50" cy="-55" r="7" fill="#3b82f6" />
                <text x="-50" y="-52" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">E/F</text>

                <circle cx="0" cy="-75" r="7" fill="#3b82f6" />
                <text x="0" y="-72" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">C/D</text>

                <circle cx="50" cy="-55" r="7" fill="#3b82f6" />
                <text x="50" y="-52" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">A/B</text>

                <circle cx="50" cy="55" r="7" fill="#3b82f6" />
                <text x="50" y="58" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">K/L</text>

                <circle cx="0" cy="75" r="7" fill="#3b82f6" />
                <text x="0" y="78" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">I/J</text>

                <circle cx="-50" cy="55" r="7" fill="#3b82f6" />
                <text x="-50" y="58" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">G/H</text>
              </g>
            </g>
          </svg>
        )}

        {/* 1.5 DYNAMIC AUTO-UPDATING DRIVER STATION TEAM BADGES */}
        {/* RED ALLIANCE (Left Side: DS1, DS2, DS3) */}
        {redDS1 && (() => {
          const details = getTeamDetails(redDS1);
          const isSelected = activeStation === (allianceColor === 'red' ? 'DS1' : 'OPP1');
          return (
            <div
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-red-500 ring-2 ring-red-500/70 shadow-red-950/50'
                  : 'border-red-500/40 hover:border-red-400'
              }`}
              style={{ left: '6.4%', top: '16.5%' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(allianceColor === 'red' ? 'DS1' : 'OPP1');
              }}
              title={`Driver Station 1 (Red Alliance): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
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
          const isSelected = activeStation === (allianceColor === 'red' ? 'DS2' : 'OPP2');
          return (
            <div
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-red-500 ring-2 ring-red-500/70 shadow-red-950/50'
                  : 'border-red-500/40 hover:border-red-400'
              }`}
              style={{ left: '6.4%', top: '38.0%' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(allianceColor === 'red' ? 'DS2' : 'OPP2');
              }}
              title={`Driver Station 2 (Red Alliance): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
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
          const isSelected = activeStation === (allianceColor === 'red' ? 'DS3' : 'OPP3');
          return (
            <div
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-red-500 ring-2 ring-red-500/70 shadow-red-950/50'
                  : 'border-red-500/40 hover:border-red-400'
              }`}
              style={{ left: '6.4%', top: '70.0%' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(allianceColor === 'red' ? 'DS3' : 'OPP3');
              }}
              title={`Driver Station 3 (Red Alliance): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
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

        {/* BLUE ALLIANCE (Right Side: DS3, DS2, DS1) */}
        {blueDS3 && (() => {
          const details = getTeamDetails(blueDS3);
          const isSelected = activeStation === (allianceColor === 'blue' ? 'DS3' : 'OPP3');
          return (
            <div
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-blue-500 ring-2 ring-blue-500/70 shadow-blue-950/50'
                  : 'border-blue-500/40 hover:border-blue-400'
              }`}
              style={{ left: '93.6%', top: '30.0%' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(allianceColor === 'blue' ? 'DS3' : 'OPP3');
              }}
              title={`Driver Station 3 (Blue Alliance): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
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
          const isSelected = activeStation === (allianceColor === 'blue' ? 'DS2' : 'OPP2');
          return (
            <div
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-blue-500 ring-2 ring-blue-500/70 shadow-blue-950/50'
                  : 'border-blue-500/40 hover:border-blue-400'
              }`}
              style={{ left: '93.6%', top: '64.0%' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(allianceColor === 'blue' ? 'DS2' : 'OPP2');
              }}
              title={`Driver Station 2 (Blue Alliance): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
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

        {blueDS1 && (() => {
          const details = getTeamDetails(blueDS1);
          const isSelected = activeStation === (allianceColor === 'blue' ? 'DS1' : 'OPP1');
          return (
            <div
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer transition-all hover:scale-105 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#181D1B]/95 text-white border shadow-xl backdrop-blur-xs ${
                isSelected
                  ? 'border-blue-500 ring-2 ring-blue-500/70 shadow-blue-950/50'
                  : 'border-blue-500/40 hover:border-blue-400'
              }`}
              style={{ left: '93.6%', top: '83.5%' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStation?.(allianceColor === 'blue' ? 'DS1' : 'OPP1');
              }}
              title={`Driver Station 1 (Blue Alliance): ${details.teamNumber} - ${details.fullName}`}
            >
              <TeamAvatar 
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

        {/* 3. Interactive Placed Waypoints Layer */}
        {visibleWaypoints.map((wp) => {
          const color = getStationColor(wp.robotStation);
          return (
            <div
              key={wp.id}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center cursor-pointer group"
              style={{
                left: `${wp.x * 100}%`,
                top: `${wp.y * 100}%`
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onWaypointsChange(waypoints.filter(w => w.id !== wp.id));
                }
              }}
            >
              <div 
                className="w-7 h-7 rounded-full flex items-center justify-center font-black text-xs text-white shadow-lg border-2 border-white ring-2 ring-black/40 transition-transform hover:scale-125"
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

        {/* 4. Interactive Placed Robot Tokens Layer */}
        {visibleTokens.map((tok) => {
          const color = getStationColor(tok.robotStation);
          return (
            <div
              key={tok.id}
              className="absolute z-30 -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing group"
              style={{
                left: `${tok.x * 100}%`,
                top: `${tok.y * 100}%`
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onTokensChange(tokens.filter(t => t.id !== tok.id));
                } else {
                  setDraggedTokenId(tok.id);
                }
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (activeTool === 'eraser') {
                  onTokensChange(tokens.filter(t => t.id !== tok.id));
                } else {
                  setDraggedTokenId(tok.id);
                }
              }}
            >
              <div 
                className="w-10 h-10 rounded-lg flex flex-col items-center justify-center font-black text-xs text-white shadow-xl border-2 border-white ring-4 ring-black/60 transition-transform group-hover:scale-110"
                style={{ backgroundColor: color }}
              >
                <span className="text-[9px] uppercase tracking-tighter opacity-90">{tok.robotStation}</span>
                <span className="text-xs leading-none font-extrabold">{tok.team_number}</span>
              </div>
            </div>
          );
        })}

        {/* 5. Interactive Text Annotations Layer */}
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

        {/* 6. Active Text Input Prompt Popover */}
        {activeTextPrompt && (
          <div 
            className="absolute z-40 -translate-x-1/2 -translate-y-1/2 p-2 rounded-lg bg-slate-900 border border-amber-500/80 shadow-2xl flex items-center gap-1.5"
            style={{
              left: `${activeTextPrompt.x * 100}%`,
              top: `${activeTextPrompt.y * 100}%`
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <input 
              type="text"
              value={tempText}
              onChange={(e) => setTempText(e.target.value)}
              placeholder="Enter strategy note..."
              className="px-2 py-1 text-xs rounded bg-slate-950 border border-slate-700 text-white outline-none focus:border-amber-400 w-44"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddAnnotation();
                if (e.key === 'Escape') setActiveTextPrompt(null);
              }}
            />
            <button 
              onClick={handleAddAnnotation}
              className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              Add
            </button>
            <button 
              onClick={() => setActiveTextPrompt(null)}
              className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs"
            >
              ✕
            </button>
          </div>
        )}

      </div>

      {/* Canvas Watermark Badge */}
      <div className="absolute bottom-2 right-3 z-30 pointer-events-none flex items-center gap-2 bg-[#181D1B]/85 backdrop-blur px-2.5 py-1 rounded-md border border-[#29312E] text-[11px] text-[#A8C7B8] font-medium">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="font-bold">2026 REBUILT STRATEGY BOARD</span>
        <span className="text-[#68736D]">|</span>
        <span className="uppercase text-[#174A3A] dark:text-[#A8C7B8] font-extrabold">{phase} PHASE</span>
      </div>

    </div>
  );
};
