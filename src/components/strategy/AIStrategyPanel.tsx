import React, { useState } from 'react';
import { 
  AIStrategyAnalysis, 
  DriverStationInfo, 
  RobotStationKey, 
  StrategyPhase, 
  WhiteboardStroke, 
  StrategyWaypoint, 
  PlacedRobotToken, 
  StrategyAnnotation 
} from '../../types';
import { 
  Sparkles, 
  AlertTriangle, 
  CheckCircle2, 
  TrendingUp, 
  Bot, 
  ShieldCheck, 
  MessageSquare, 
  Send, 
  RefreshCw, 
  ChevronRight,
  Flame,
  Zap,
  Info
} from 'lucide-react';
import { analyzeStrategyWithAI, askStrategyAICoach } from '../../lib/strategyStore';

interface AIStrategyPanelProps {
  matchNumber: string;
  eventKey: string;
  allianceColor: 'red' | 'blue';
  phase: StrategyPhase;
  ourStations: DriverStationInfo[];
  opposingStations: DriverStationInfo[];
  strokes: WhiteboardStroke[];
  waypoints: StrategyWaypoint[];
  tokens: PlacedRobotToken[];
  annotations: StrategyAnnotation[];
  customNotes: string;
  savedAnalysis?: AIStrategyAnalysis;
  onAnalysisGenerated: (analysis: AIStrategyAnalysis) => void;
}

export const AIStrategyPanel: React.FC<AIStrategyPanelProps> = ({
  matchNumber,
  eventKey,
  allianceColor,
  phase,
  ourStations,
  opposingStations,
  strokes,
  waypoints,
  tokens,
  annotations,
  customNotes,
  savedAnalysis,
  onAnalysisGenerated
}) => {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AIStrategyAnalysis | undefined>(savedAnalysis);
  const [error, setError] = useState<string | null>(null);

  // Chat state
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string }>>([
    {
      sender: 'ai',
      text: 'Hello Drive Team! I am your REEFSCAPE Strategy AI Coach. Draw your autonomous paths or match routes on the whiteboard and click "Run AI Match Analysis", or ask me any tactical question!'
    }
  ]);

  // Sync savedAnalysis when props change
  React.useEffect(() => {
    if (savedAnalysis) {
      setAnalysis(savedAnalysis);
    }
  }, [savedAnalysis]);

  const handleRunAnalysis = async () => {
    setLoading(true);
    setError(null);

    const strokesSummary = strokes.map(s => ({
      robotStation: s.robotStation,
      color: s.color,
      tool: s.tool,
      phase: s.phase,
      pointsCount: s.points?.length || 0,
      startPoint: s.points?.[0] || { x: 0, y: 0 },
      endPoint: s.points?.[(s.points?.length || 1) - 1] || { x: 0, y: 0 }
    }));

    const result = await analyzeStrategyWithAI({
      matchNumber,
      eventKey,
      allianceColor,
      driverStations: ourStations,
      opposingStations,
      phase,
      strokesSummary,
      waypoints,
      tokens,
      annotations,
      customNotes
    });

    setLoading(false);

    if (result.success && result.analysis) {
      setAnalysis(result.analysis);
      onAnalysisGenerated(result.analysis);
    } else {
      setError(result.error || 'Failed to analyze strategy. Make sure GEMINI_API_KEY is configured.');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatQuestion.trim() || chatLoading) return;

    const userText = chatQuestion.trim();
    setChatQuestion('');
    setChatMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setChatLoading(true);

    const context = {
      matchNumber,
      allianceColor,
      ourStations,
      opposingStations,
      analysis,
      customNotes,
      waypointsCount: waypoints.length,
      strokesCount: strokes.length
    };

    const res = await askStrategyAICoach(userText, context);
    setChatLoading(false);

    if (res.success && res.answer) {
      setChatMessages(prev => [...prev, { sender: 'ai', text: res.answer! }]);
    } else {
      setChatMessages(prev => [
        ...prev, 
        { sender: 'ai', text: res.error || 'Unable to connect to AI Coach. Please check your network or API key.' }
      ]);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col gap-4">
      
      {/* Header with Run Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              Gemini AI Strategy & Auto Path Analyzer
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                gemini-3.8-flash
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Autonomous routine classification, collision detection, and match playbook generator
            </p>
          </div>
        </div>

        <button
          onClick={handleRunAnalysis}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
        >
          {loading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Analyzing Field & Routes...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Run AI Match Analysis</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Analysis Results */}
      {analysis && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-300">
          
          {/* 1. Executive Summary */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-amber-500/30">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400 mb-1.5">
              <Zap className="w-3.5 h-3.5" />
              <span>EXECUTIVE GAME PLAN SUMMARY</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed font-medium">
              {analysis.summary}
            </p>
          </div>

          {/* 2. Auto Routine Breakdown & Classification */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-blue-400" />
                AUTONOMOUS ROUTINE CLASSIFICATION
              </span>
              <span className="text-[11px] text-slate-400">
                Projected Auto: <strong className="text-emerald-400">{analysis.scoringProjection.autoPoints} pts</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {analysis.autoClassification.map((auto, idx) => (
                <div 
                  key={idx}
                  className="rounded-xl p-3 bg-slate-950 border border-slate-800 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider">
                        {auto.station}
                      </span>
                      <h4 className="text-xs font-bold text-white leading-snug">
                        {auto.routineName}
                      </h4>
                    </div>

                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase border ${
                      auto.riskFactor === 'High' 
                        ? 'bg-rose-950 text-rose-300 border-rose-600' 
                        : auto.riskFactor === 'Moderate'
                        ? 'bg-amber-950 text-amber-300 border-amber-600'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-600'
                    }`}>
                      {auto.riskFactor} Risk
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-normal">
                    {auto.description}
                  </p>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Expected:</span>
                    <span className="font-extrabold text-emerald-400">+{auto.expectedPoints} pts</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Collision & Path Interference Warning */}
          {analysis.collisionWarnings && analysis.collisionWarnings.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                PATH COLLISION & BOTTLENECK ALERTS
              </span>

              <div className="flex flex-col gap-2">
                {analysis.collisionWarnings.map((warn, idx) => (
                  <div 
                    key={idx}
                    className={`rounded-xl p-3 border flex flex-col gap-1.5 ${
                      warn.severity === 'high'
                        ? 'bg-rose-950/40 border-rose-500/60 text-rose-200'
                        : warn.severity === 'medium'
                        ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                          warn.severity === 'high' ? 'bg-rose-500 text-slate-950' : 'bg-amber-500 text-slate-950'
                        }`}>
                          {warn.severity} Alert
                        </span>
                        <strong className="text-xs font-bold text-white">{warn.location}</strong>
                      </div>
                      <span className="text-xs font-bold text-slate-300">{warn.teamsInvolved}</span>
                    </div>

                    <p className="text-xs">{warn.issue}</p>

                    <div className="mt-1 pt-1.5 border-t border-white/10 text-xs font-medium text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                      <span><strong>Fix:</strong> {warn.recommendation}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Scoring Projections & Win Probability Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800">
            <div className="text-center p-2 rounded-lg bg-slate-900/60">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Auto Pts</span>
              <strong className="text-base font-black text-emerald-400">
                {analysis.scoringProjection.autoPoints}
              </strong>
            </div>

            <div className="text-center p-2 rounded-lg bg-slate-900/60">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Teleop Coral Cycles</span>
              <strong className="text-base font-black text-blue-400">
                {analysis.scoringProjection.teleopCoralCycles}
              </strong>
            </div>

            <div className="text-center p-2 rounded-lg bg-slate-900/60">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Endgame Cage</span>
              <strong className="text-base font-black text-amber-400">
                {analysis.scoringProjection.endgamePoints} pts
              </strong>
            </div>

            <div className="text-center p-2 rounded-lg bg-slate-900/60">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Projected Total</span>
              <strong className="text-base font-black text-white">
                {analysis.scoringProjection.totalProjected} pts
              </strong>
            </div>

            <div className="col-span-2 md:col-span-1 text-center p-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
              <span className="text-[10px] uppercase font-bold text-amber-400 block">Win Likelihood</span>
              <strong className="text-base font-black text-amber-300">
                {analysis.scoringProjection.winProbability}
              </strong>
            </div>
          </div>

          {/* 5. Teleop Roles & Counter Strategy Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Roles */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col gap-2">
              <span className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                TELEOP ROLES & TRAFFIC MANAGEMENT
              </span>

              <div className="flex flex-col gap-2">
                {analysis.teleopStrategy.roleAssignments?.map((role, idx) => (
                  <div key={idx} className="text-xs">
                    <span className="font-extrabold text-white">{role.station}: </span>
                    <span className="text-amber-300 font-semibold">{role.primaryRole}</span>
                    {role.lane && <span className="text-slate-400"> ({role.lane})</span>}
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-300 pt-2 border-t border-slate-800">
                <strong>Traffic Note:</strong> {analysis.teleopStrategy.trafficManagement}
              </p>
            </div>

            {/* Counter Tactics */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col gap-2">
              <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                COUNTER STRATEGY VS OPPONENTS
              </span>

              <div className="text-xs text-slate-200">
                <strong className="text-rose-300">Opponent Threat: </strong>
                {analysis.counterStrategy.primaryOpponentThreat}
              </div>

              <div className="text-xs text-slate-200">
                <strong className="text-amber-300">Tactical Counter: </strong>
                {analysis.counterStrategy.tacticalCounter}
              </div>

              {analysis.contingencies && analysis.contingencies.length > 0 && (
                <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                  <strong className="text-slate-300">Contingency: </strong>
                  {analysis.contingencies[0]}
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* 6. Interactive Strategy Coach Q&A Drawer */}
      <div className="mt-2 pt-3 border-t border-slate-800 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
          <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
          <span>ASK STRATEGY COACH (AI Q&A)</span>
        </div>

        {/* Chat History Box */}
        <div className="max-h-48 overflow-y-auto space-y-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
          {chatMessages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-3 py-2 ${
                  msg.sender === 'user'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-900 border border-slate-800 text-slate-200 font-medium'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {chatLoading && (
            <div className="flex items-center gap-2 text-slate-400 text-xs italic">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" />
              <span>AI Coach is strategizing...</span>
            </div>
          )}
        </div>

        {/* Question Input */}
        <form onSubmit={handleSendChat} className="flex items-center gap-2">
          <input
            type="text"
            value={chatQuestion}
            onChange={(e) => setChatQuestion(e.target.value)}
            placeholder="Ask AI Coach (e.g. 'What if DS2 auto fails?', 'How to counter Blue 1?')"
            className="flex-1 px-3 py-2 text-xs rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={!chatQuestion.trim() || chatLoading}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>

    </div>
  );
};
